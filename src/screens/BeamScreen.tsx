import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Alert, FlatList, ScrollView, Platform,
} from 'react-native';

// iOS Core NFC needs a paid-account entitlement and can't do phone-to-phone NFC,
// so NFC is only offered on Android.
const NFC_AVAILABLE = Platform.OS === 'android';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation';
import { useContactStore } from '../store/useContactStore';
import { beamViaNfc, stopNfc } from '../services/nfcService';
import {
  waitForBleReady, scanForSenders, startAdvertising, stopAdvertising,
  ensureBlePermissions, DiscoveredSender,
} from '../services/bleService';

type BeamMode = 'idle' | 'nfc_waiting' | 'ble_advertising' | 'ble_scanning';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function BeamScreen() {
  const navigation = useNavigation<Nav>();
  const { myCard } = useContactStore();
  const [mode, setMode] = useState<BeamMode>('idle');
  const [bleDevices, setBleDevices] = useState<DiscoveredSender[]>([]);
  let stopScan: (() => void) | null = null;

  if (!myCard) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Set up your card first in "My Card" tab.</Text>
      </View>
    );
  }

  async function startNfc() {
    setMode('nfc_waiting');
    Alert.alert('NFC Ready', 'Hold your phone near another BusiCard phone to beam your card.');
    try {
      await beamViaNfc(myCard!);
      Alert.alert('Sent!', 'Your card was beamed via NFC.');
    } catch (e: any) {
      if (e?.message !== 'cancelled') Alert.alert('NFC Error', e?.message ?? 'Failed to beam.');
    } finally {
      setMode('idle');
    }
  }

  function cancelNfc() {
    stopNfc();
    setMode('idle');
  }

  async function startBle() {
    const granted = await ensureBlePermissions();
    if (!granted) {
      Alert.alert('Permission needed', 'Bluetooth permissions are required to beam your card. Please allow them in Settings.');
      return;
    }
    const ready = await waitForBleReady();
    if (!ready) {
      Alert.alert('Bluetooth unavailable', 'Please enable Bluetooth and grant permissions.');
      return;
    }
    try {
      await startAdvertising(myCard!);
      setMode('ble_advertising');
      Alert.alert('Bluetooth Beam Active', 'Other BusiCard users can now discover and receive your card.');
    } catch (e: any) {
      Alert.alert('BLE Error', e?.message ?? 'Could not start advertising.');
    }
  }

  async function stopBle() {
    await stopAdvertising().catch(() => {});
    setMode('idle');
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
      <Text style={styles.title}>Beam My Card</Text>
      <Text style={styles.sub}>Send your business card to nearby BusiCard users.</Text>

      {/* NFC section (Android only) */}
      {NFC_AVAILABLE && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📶  NFC</Text>
          <Text style={styles.cardDesc}>Tap phones together. Both must have BusiCard open.</Text>
          {mode === 'nfc_waiting' ? (
            <View style={styles.waiting}>
              <ActivityIndicator color="#2563eb" />
              <Text style={styles.waitingText}>Waiting for tap…</Text>
              <TouchableOpacity style={styles.btnCancel} onPress={cancelNfc}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.btnPrimary, mode !== 'idle' && styles.btnDisabled]}
              disabled={mode !== 'idle'}
              onPress={startNfc}
            >
              <Text style={styles.btnText}>Start NFC Beam</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* BLE section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔵  Bluetooth</Text>
        <Text style={styles.cardDesc}>Advertise your card so nearby BusiCard users can find and receive it.</Text>
        {mode === 'ble_advertising' ? (
          <View style={styles.waiting}>
            <ActivityIndicator color="#7c3aed" />
            <Text style={styles.waitingText}>Broadcasting…</Text>
            <TouchableOpacity style={[styles.btnCancel, { borderColor: '#7c3aed' }]} onPress={stopBle}>
              <Text style={[styles.btnCancelText, { color: '#7c3aed' }]}>Stop</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.btnBle, mode !== 'idle' && styles.btnDisabled]}
            disabled={mode !== 'idle'}
            onPress={startBle}
          >
            <Text style={styles.btnText}>Start BLE Beam</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* QR section */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔳  QR Code</Text>
        <Text style={styles.cardDesc}>Show a QR code anyone can scan with their phone camera — no BusiCard needed.</Text>
        <TouchableOpacity
          style={[styles.btnQr, mode !== 'idle' && styles.btnDisabled]}
          disabled={mode !== 'idle'}
          onPress={() => navigation.navigate('QrShow')}
        >
          <Text style={styles.btnText}>Show QR Code</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 16, color: '#666', textAlign: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#1a1a2e', marginTop: 16, marginBottom: 6 },
  sub: { fontSize: 14, color: '#666', marginBottom: 20 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 3 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#1a1a2e', marginBottom: 4 },
  cardDesc: { fontSize: 13, color: '#777', marginBottom: 14 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnBle: { backgroundColor: '#7c3aed', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnQr: { backgroundColor: '#0f766e', borderRadius: 10, padding: 13, alignItems: 'center' },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  waiting: { alignItems: 'center', gap: 8 },
  waitingText: { fontSize: 14, color: '#555' },
  btnCancel: { borderWidth: 1, borderColor: '#2563eb', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 8 },
  btnCancelText: { color: '#2563eb', fontWeight: '600' },
});
