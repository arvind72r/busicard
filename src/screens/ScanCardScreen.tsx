import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Image,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { recognizeCardText } from '../services/ocr';
import { useContactStore } from '../store/useContactStore';
import { emptyContact } from '../utils/contact';
import { RootStackParamList } from '../navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function ScanCardScreen() {
  const navigation = useNavigation<Nav>();
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { addToInbox } = useContactStore();

  async function pickAndScan(fromCamera: boolean) {
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.9 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.9 });

    if (result.canceled || !result.assets[0]) return;
    const uri = result.assets[0].uri;
    setImageUri(uri);
    setLoading(true);
    try {
      const parsed = await recognizeCardText(uri);
      const base = emptyContact();
      const contact = { ...base, ...parsed, cardImageUri: uri };
      // Drop into inbox so ConfirmContactScreen can process it
      const inboxItem = {
        id: base.id,
        source: 'nfc' as const, // reuse type; scanned cards come via this path
        receivedAt: new Date().toISOString(),
        contact: {
          firstName: contact.firstName ?? '',
          lastName: contact.lastName ?? '',
          company: contact.company ?? '',
          jobTitle: contact.jobTitle ?? '',
          email: contact.email ?? '',
          phones: contact.phones ?? [],
          website: contact.website ?? '',
          address: contact.address ?? '',
          notes: contact.notes ?? '',
          socials: contact.socials ?? [],
          rawText: contact.rawText ?? '',
          cardImageUri: uri,
        },
      };
      await addToInbox(inboxItem);
      navigation.replace('ConfirmContact', { inboxId: inboxItem.id, scanned: true });
    } catch (e: any) {
      Alert.alert('OCR failed', e?.message ?? 'Could not read text from the image.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan Business Card</Text>
      <Text style={styles.sub}>Take a photo or pick an image of a business card. The app will read the text automatically.</Text>

      {imageUri ? (
        <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText}>📷</Text>
          <Text style={styles.placeholderHint}>No image selected</Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.buttons}>
          <TouchableOpacity style={styles.btnPrimary} onPress={() => pickAndScan(true)}>
            <Text style={styles.btnText}>📷  Take Photo</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSecondary} onPress={() => pickAndScan(false)}>
            <Text style={styles.btnText}>🖼  Choose from Gallery</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 20 },
  title: { fontSize: 22, fontWeight: '700', color: '#1a1a2e', marginTop: 20 },
  sub: { fontSize: 14, color: '#666', marginTop: 8, marginBottom: 20, lineHeight: 20 },
  preview: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#ddd' },
  placeholder: { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#ddd', justifyContent: 'center', alignItems: 'center' },
  placeholderText: { fontSize: 48 },
  placeholderHint: { fontSize: 14, color: '#888', marginTop: 8 },
  buttons: { marginTop: 24, gap: 12 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 16, alignItems: 'center' },
  btnSecondary: { backgroundColor: '#555', borderRadius: 10, padding: 16, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
