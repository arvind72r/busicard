import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import uuid from 'react-native-uuid';
import { useContactStore } from '../store/useContactStore';
import { parseVCard, isVCard } from '../services/vcard';
import { emptyContact } from '../utils/contact';
import { RootStackParamList } from '../navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// Receiver screen: scans a QR code. If it's a vCard (from BusiCard or any other
// contact QR), parse it into the inbox and open the review screen.
export default function QrScanScreen() {
  const navigation = useNavigation<Nav>();
  const [permission, requestPermission] = useCameraPermissions();
  const { addToInbox } = useContactStore();
  const [handled, setHandled] = useState(false);
  const lock = useRef(false);

  if (!permission) {
    return <View style={styles.center}><Text>Requesting camera…</Text></View>;
  }
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.info}>Camera access is needed to scan QR codes.</Text>
        <TouchableOpacity style={styles.btn} onPress={requestPermission}>
          <Text style={styles.btnText}>Grant Camera Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  async function onScanned(data: string) {
    if (lock.current || handled) return;
    lock.current = true;

    if (!isVCard(data)) {
      Alert.alert('Not a contact code', 'This QR code does not contain a contact (vCard).', [
        { text: 'OK', onPress: () => { lock.current = false; } },
      ]);
      return;
    }

    setHandled(true);
    try {
      const parsed = parseVCard(data);
      const base = emptyContact();
      const item = {
        id: base.id,
        source: 'qr' as const,
        receivedAt: new Date().toISOString(),
        contact: {
          firstName: parsed.firstName ?? '',
          lastName: parsed.lastName ?? '',
          company: parsed.company ?? '',
          jobTitle: parsed.jobTitle ?? '',
          email: parsed.email ?? '',
          phones: parsed.phones ?? [],
          website: parsed.website ?? '',
          address: parsed.address ?? '',
          notes: parsed.notes ?? '',
          socials: parsed.socials ?? [],
          rawText: data,
          cardImageUri: null,
        },
      };
      await addToInbox(item);
      const name = `${item.contact.firstName} ${item.contact.lastName}`.trim() || 'contact';
      Alert.alert('Card Received!', `Scanned ${name}. View now?`, [
        { text: 'Later', style: 'cancel', onPress: () => navigation.goBack() },
        { text: 'View', onPress: () => navigation.replace('ConfirmContact', { inboxId: item.id }) },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not read the contact.', [
        { text: 'OK', onPress: () => { setHandled(false); lock.current = false; } },
      ]);
    }
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={handled ? undefined : ({ data }) => onScanned(data)}
      />
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.frame} />
        <Text style={styles.hint}>Point at a BusiCard QR (or any contact QR)</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: '#f5f5f5' },
  info: { fontSize: 16, color: '#444', textAlign: 'center', marginBottom: 20 },
  btn: { backgroundColor: '#2563eb', borderRadius: 10, paddingHorizontal: 20, paddingVertical: 12 },
  btnText: { color: '#fff', fontWeight: '600' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  frame: { width: 240, height: 240, borderWidth: 3, borderColor: '#fff', borderRadius: 20, backgroundColor: 'transparent' },
  hint: { color: '#fff', fontSize: 15, marginTop: 24, backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
});
