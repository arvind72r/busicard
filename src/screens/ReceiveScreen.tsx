import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, FlatList, Platform,
} from 'react-native';

// NFC is Android-only here (iOS Core NFC needs a paid entitlement).
const NFC_AVAILABLE = Platform.OS === 'android';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { listenForNfcBeam } from '../services/nfcService';
import {
  waitForBleReady, scanForSenders, receiveFromDevice, ensureBlePermissions, DiscoveredSender,
} from '../services/bleService';
import { useContactStore } from '../store/useContactStore';
import { RootStackParamList } from '../navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type ReceiveMode = 'idle' | 'nfc_listening' | 'ble_scanning';

export default function ReceiveScreen() {
  const navigation = useNavigation<Nav>();
  const { addToInbox } = useContactStore();
  const [mode, setMode] = useState<ReceiveMode>('idle');
  const [senders, setSenders] = useState<DiscoveredSender[]>([]);
  const [receiving, setReceiving] = useState<Set<string>>(new Set());
  const stopScanRef = useRef<(() => void) | null>(null);

  useEffect(() => () => { stopScanRef.current?.(); }, []);

  // ── NFC ──────────────────────────────────────────────────────────────────
  async function startNfcListen() {
    setMode('nfc_listening');
    try {
      const item = await listenForNfcBeam();
      if (!item) throw new Error('No valid BusiCard data received.');
      await addToInbox(item);
      Alert.alert(
        'Card Received!',
        `Business card from ${item.contact.firstName || 'someone'} received. View now?`,
        [
          { text: 'Later', style: 'cancel' },
          { text: 'View', onPress: () => navigation.navigate('ConfirmContact', { inboxId: item.id }) },
        ]
      );
    } catch (e: any) {
      if (e?.message !== 'cancelled') Alert.alert('NFC Error', e?.message ?? 'Failed to receive.');
    } finally {
      setMode('idle');
    }
  }

  // ── BLE ──────────────────────────────────────────────────────────────────
  async function startBleScan() {
    const granted = await ensureBlePermissions();
    if (!granted) {
      Alert.alert('Permission needed', 'Bluetooth permissions are required to scan for nearby cards. Please allow them in Settings.');
      return;
    }
    const ready = await waitForBleReady();
    if (!ready) { Alert.alert('Bluetooth unavailable'); return; }
    setSenders([]);
    setMode('ble_scanning');
    stopScanRef.current = scanForSenders(
      (sender) => setSenders(prev => {
        if (prev.find(s => s.deviceId === sender.deviceId)) return prev;
        return [...prev, sender];
      }),
      (e) => Alert.alert('BLE Scan Error', e.message)
    );
  }

  function stopBleScan() {
    stopScanRef.current?.();
    stopScanRef.current = null;
    setMode('idle');
  }

  async function receiveFrom(sender: DiscoveredSender) {
    setReceiving(prev => new Set(prev).add(sender.deviceId));
    try {
      const item = await receiveFromDevice(sender.deviceId, sender.deviceName);
      if (!item) throw new Error('No valid card data from device.');
      await addToInbox(item);
      Alert.alert(
        'Card Received!',
        `"${item.contact.firstName} ${item.contact.lastName}" from ${sender.deviceName}. View now?`,
        [
          { text: 'Later', style: 'cancel' },
          { text: 'View', onPress: () => navigation.navigate('ConfirmContact', { inboxId: item.id }) },
        ]
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not receive card.');
    } finally {
      setReceiving(prev => { const s = new Set(prev); s.delete(sender.deviceId); return s; });
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Receive a Card</Text>
      <Text style={styles.sub}>Receive business cards via NFC tap or Bluetooth scan.</Text>

      {/* NFC (Android only) */}
      {NFC_AVAILABLE && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📶  NFC — Tap to Receive</Text>
          <Text style={styles.cardDesc}>Ask the sender to tap their phone to yours while they have BusiCard open in Beam mode.</Text>
          {mode === 'nfc_listening' ? (
            <View style={styles.waiting}>
              <ActivityIndicator color="#2563eb" />
              <Text style={styles.waitingText}>Waiting for NFC tap…</Text>
              <TouchableOpacity style={styles.btnCancel} onPress={() => setMode('idle')}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.btnPrimary, mode !== 'idle' && styles.btnDisabled]}
              disabled={mode !== 'idle'}
              onPress={startNfcListen}
            >
              <Text style={styles.btnText}>Listen via NFC</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* QR */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔳  QR Code — Scan to Receive</Text>
        <Text style={styles.cardDesc}>Scan a BusiCard QR (or any contact QR) with your camera.</Text>
        <TouchableOpacity
          style={[styles.btnQr, mode !== 'idle' && styles.btnDisabled]}
          disabled={mode !== 'idle'}
          onPress={() => navigation.navigate('QrScan')}
        >
          <Text style={styles.btnText}>Scan QR Code</Text>
        </TouchableOpacity>
      </View>

      {/* BLE */}
      <View style={[styles.card, { flex: mode === 'ble_scanning' ? 1 : 0 }]}>
        <Text style={styles.cardTitle}>🔵  Bluetooth — Scan & Pick</Text>
        <Text style={styles.cardDesc}>Find nearby BusiCard users who are beaming their card via Bluetooth.</Text>
        {mode === 'ble_scanning' ? (
          <View style={{ flex: 1 }}>
            <View style={styles.scanHeader}>
              <ActivityIndicator color="#7c3aed" size="small" />
              <Text style={styles.scanningText}>Scanning…</Text>
              <TouchableOpacity style={[styles.btnCancel, { borderColor: '#7c3aed' }]} onPress={stopBleScan}>
                <Text style={[styles.btnCancelText, { color: '#7c3aed' }]}>Stop</Text>
              </TouchableOpacity>
            </View>
            {senders.length === 0 ? (
              <Text style={styles.hint}>No BusiCard senders found yet…</Text>
            ) : (
              <FlatList
                data={senders}
                keyExtractor={s => s.deviceId}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.senderRow}
                    onPress={() => receiveFrom(item)}
                    disabled={receiving.has(item.deviceId)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.senderCard}>{item.cardName}</Text>
                      <Text style={styles.senderDevice}>{item.deviceName}</Text>
                    </View>
                    {receiving.has(item.deviceId) ? (
                      <ActivityIndicator size="small" color="#7c3aed" />
                    ) : (
                      <Text style={styles.receiveBtn}>Receive</Text>
                    )}
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.btnBle, mode !== 'idle' && styles.btnDisabled]}
            disabled={mode !== 'idle'}
            onPress={startBleScan}
          >
            <Text style={styles.btnText}>Scan for Senders</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#1a1a2e', marginTop: 16, marginBottom: 6 },
  sub: { fontSize: 14, color: '#666', marginBottom: 20 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 3 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  cardDesc: { fontSize: 13, color: '#777', marginBottom: 14 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnQr: { backgroundColor: '#0f766e', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnBle: { backgroundColor: '#7c3aed', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  waiting: { alignItems: 'center', gap: 8 },
  waitingText: { fontSize: 14, color: '#555' },
  btnCancel: { borderWidth: 1, borderColor: '#2563eb', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 8 },
  btnCancelText: { color: '#2563eb', fontWeight: '600' },
  scanHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  scanningText: { flex: 1, fontSize: 14, color: '#555' },
  hint: { fontSize: 13, color: '#999', textAlign: 'center', marginTop: 12 },
  senderRow: { flexDirection: 'row', alignItems: 'center', padding: 12, backgroundColor: '#f8f8ff', borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: '#e0d8ff' },
  senderCard: { fontSize: 15, fontWeight: '600', color: '#1a1a2e' },
  senderDevice: { fontSize: 12, color: '#888', marginTop: 2 },
  receiveBtn: { color: '#7c3aed', fontWeight: '600', fontSize: 14 },
});
