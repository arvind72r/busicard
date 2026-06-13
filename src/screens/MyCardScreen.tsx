import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Image, StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useContactStore } from '../store/useContactStore';
import { RootStackParamList } from '../navigation';
import { emptyContact, APP_FIELDS } from '../utils/contact';
import { recognizeCardText } from '../services/ocr';
import SocialLinksEditor from '../components/SocialLinksEditor';
import PhoneNumbersEditor from '../components/PhoneNumbersEditor';
import { AppContact } from '../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function MyCardScreen() {
  const navigation = useNavigation<Nav>();
  const { myCard, setMyCard } = useContactStore();
  const [card, setCard] = useState<AppContact>(myCard ?? emptyContact());
  const [editing, setEditing] = useState(!myCard);
  const [scanning, setScanning] = useState(false);

  function update(key: keyof AppContact, value: string) {
    setCard(prev => ({ ...prev, [key]: value, updatedAt: new Date().toISOString() }));
  }

  // Run OCR on the chosen image and REPLACE the card fields with what was
  // detected. A scan represents a fresh card, so fields the OCR didn't find are
  // cleared rather than left over from a previous scan.
  async function scanImage(uri: string) {
    setScanning(true);
    try {
      const parsed = await recognizeCardText(uri);
      setCard(prev => ({
        ...prev, // keep id / createdAt
        firstName: parsed.firstName ?? '',
        lastName: parsed.lastName ?? '',
        company: parsed.company ?? '',
        jobTitle: parsed.jobTitle ?? '',
        email: parsed.email ?? '',
        website: parsed.website ?? '',
        address: parsed.address ?? '',
        phones: parsed.phones ?? [],
        socials: parsed.socials ?? [],
        notes: '',
        rawText: parsed.rawText ?? '',
        cardImageUri: uri,
        updatedAt: new Date().toISOString(),
      }));
      setEditing(true);
      Alert.alert('Card scanned', 'Review the detected details below and edit as needed before saving.');
    } catch (e: any) {
      // Still keep the image even if OCR failed
      update('cardImageUri', uri);
      Alert.alert('Could not read text', e?.message ?? 'The image was added, but no text could be detected. Enter details manually.');
    } finally {
      setScanning(false);
    }
  }

  function addImage() {
    Alert.alert('Add Card Image', 'Choose a source', [
      { text: 'Take Photo', onPress: takePhoto },
      { text: 'Choose from Gallery', onPress: pickFromGallery },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function takePhoto() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera permission needed', 'Please allow camera access to capture your card.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.9 });
    if (!result.canceled && result.assets[0]) {
      await scanImage(result.assets[0].uri);
    }
  }

  async function pickFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.9,
    });
    if (!result.canceled && result.assets[0]) {
      await scanImage(result.assets[0].uri);
    }
  }

  function save() {
    if (!card.firstName && !card.company) {
      Alert.alert('Missing info', 'Please enter at least a name or company.');
      return;
    }
    setMyCard(card);
    setEditing(false);
    Alert.alert('Saved', 'Your card has been saved.');
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>My Business Card</Text>

      {/* Card image */}
      <TouchableOpacity
        style={styles.imageBox}
        onPress={editing && !scanning ? addImage : undefined}
        activeOpacity={editing ? 0.7 : 1}
      >
        {scanning ? (
          <View style={styles.scanningOverlay}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.scanningText}>Reading card…</Text>
          </View>
        ) : card.cardImageUri ? (
          <Image source={{ uri: card.cardImageUri }} style={styles.cardImage} resizeMode="contain" />
        ) : (
          <Text style={styles.imagePlaceholder}>{editing ? '+ Add Card Image' : 'No card image'}</Text>
        )}
      </TouchableOpacity>
      {editing && card.cardImageUri && !scanning && (
        <TouchableOpacity style={styles.rescanBtn} onPress={addImage}>
          <Text style={styles.rescanText}>↻  Replace / Re-scan image</Text>
        </TouchableOpacity>
      )}

      {/* Fields */}
      {APP_FIELDS.map(({ key, label }) => (
        <View key={key} style={styles.fieldRow}>
          <Text style={styles.label}>{label}</Text>
          {editing ? (
            <TextInput
              style={styles.input}
              value={card[key] as string}
              onChangeText={v => update(key, v)}
              placeholder={label}
              autoCapitalize="none"
            />
          ) : (
            <Text style={styles.value}>{(card[key] as string) || '—'}</Text>
          )}
        </View>
      ))}

      {/* Phone numbers (multiple) */}
      <PhoneNumbersEditor
        phones={card.phones}
        editing={editing}
        onChange={phones => setCard(prev => ({ ...prev, phones, updatedAt: new Date().toISOString() }))}
      />

      {/* Social media links */}
      <SocialLinksEditor
        socials={card.socials}
        editing={editing}
        onChange={socials => setCard(prev => ({ ...prev, socials, updatedAt: new Date().toISOString() }))}
      />

      {/* Detected text from OCR — useful for verifying what the scanner read */}
      {card.rawText ? (
        <View style={styles.rawBox}>
          <Text style={styles.label}>Detected Text (from scan)</Text>
          <Text style={styles.rawText}>{card.rawText}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        {editing ? (
          <TouchableOpacity style={styles.btnPrimary} onPress={save}>
            <Text style={styles.btnText}>Save My Card</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.btnSecondary} onPress={() => setEditing(true)}>
            <Text style={styles.btnText}>Edit</Text>
          </TouchableOpacity>
        )}
        {myCard && (
          <TouchableOpacity style={styles.btnBeam} onPress={() => navigation.navigate('Beam')}>
            <Text style={styles.btnText}>📡  Beam My Card</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 16, color: '#1a1a2e' },
  imageBox: {
    width: '100%', height: 180, backgroundColor: '#dde',
    borderRadius: 12, justifyContent: 'center', alignItems: 'center',
    marginBottom: 8, overflow: 'hidden',
  },
  cardImage: { width: '100%', height: '100%' },
  imagePlaceholder: { color: '#888', fontSize: 16 },
  scanningOverlay: { justifyContent: 'center', alignItems: 'center', gap: 10 },
  scanningText: { color: '#555', fontSize: 14, fontWeight: '500' },
  rescanBtn: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 12, marginBottom: 16 },
  rescanText: { color: '#2563eb', fontSize: 13, fontWeight: '600' },
  fieldRow: { marginBottom: 12 },
  label: { fontSize: 12, color: '#666', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: '#fff', borderRadius: 8, borderWidth: 1,
    borderColor: '#ddd', padding: 10, fontSize: 15,
  },
  value: { fontSize: 15, color: '#222', paddingVertical: 6 },
  rawBox: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginTop: 12, marginBottom: 4 },
  rawText: { fontSize: 13, color: '#555', lineHeight: 20 },
  actions: { marginTop: 20, gap: 10 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnSecondary: { backgroundColor: '#555', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnBeam: { backgroundColor: '#7c3aed', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
