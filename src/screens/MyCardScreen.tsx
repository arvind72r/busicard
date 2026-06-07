import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  Image, StyleSheet, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { useContactStore } from '../store/useContactStore';
import { RootStackParamList } from '../navigation';
import { emptyContact, APP_FIELDS } from '../utils/contact';
import { AppContact } from '../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function MyCardScreen() {
  const navigation = useNavigation<Nav>();
  const { myCard, setMyCard } = useContactStore();
  const [card, setCard] = useState<AppContact>(myCard ?? emptyContact());
  const [editing, setEditing] = useState(!myCard);

  function update(key: keyof AppContact, value: string) {
    setCard(prev => ({ ...prev, [key]: value, updatedAt: new Date().toISOString() }));
  }

  async function pickImage() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      update('cardImageUri', result.assets[0].uri);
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
      <TouchableOpacity style={styles.imageBox} onPress={editing ? pickImage : undefined}>
        {card.cardImageUri ? (
          <Image source={{ uri: card.cardImageUri }} style={styles.cardImage} resizeMode="contain" />
        ) : (
          <Text style={styles.imagePlaceholder}>{editing ? '+ Add Card Image' : 'No card image'}</Text>
        )}
      </TouchableOpacity>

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
    marginBottom: 20, overflow: 'hidden',
  },
  cardImage: { width: '100%', height: '100%' },
  imagePlaceholder: { color: '#888', fontSize: 16 },
  fieldRow: { marginBottom: 12 },
  label: { fontSize: 12, color: '#666', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    backgroundColor: '#fff', borderRadius: 8, borderWidth: 1,
    borderColor: '#ddd', padding: 10, fontSize: 15,
  },
  value: { fontSize: 15, color: '#222', paddingVertical: 6 },
  actions: { marginTop: 20, gap: 10 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnSecondary: { backgroundColor: '#555', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnBeam: { backgroundColor: '#7c3aed', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
