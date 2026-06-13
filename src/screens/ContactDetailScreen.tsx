import React, { useState } from 'react';
import {
  View, Text, ScrollView, Image, TouchableOpacity,
  TextInput, StyleSheet, Alert,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useContactStore } from '../store/useContactStore';
import { APP_FIELDS } from '../utils/contact';
import SocialLinksEditor from '../components/SocialLinksEditor';
import PhoneNumbersEditor from '../components/PhoneNumbersEditor';
import { RootStackParamList } from '../navigation';
import { AppContact } from '../types';

type Route = RouteProp<RootStackParamList, 'ContactDetail'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function ContactDetailScreen() {
  const { contactId } = useRoute<Route>().params;
  const navigation = useNavigation<Nav>();
  const { contacts, saveContact, deleteContact } = useContactStore();
  const original = contacts.find(c => c.id === contactId);
  const [contact, setContact] = useState<AppContact | null>(original ?? null);
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  const [editing, setEditing] = useState(false);

  if (!contact) {
    return <View style={styles.center}><Text>Contact not found.</Text></View>;
  }

  function update(key: keyof AppContact, value: string) {
    setContact(prev => prev ? { ...prev, [key]: value, updatedAt: new Date().toISOString() } : null);
  }

  async function save() {
    if (!contact) return;
    await saveContact(contact);
    setEditing(false);
  }

  function confirmDelete() {
    Alert.alert('Delete Contact', 'Remove this contact?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteContact(contact!.id);
          navigation.goBack();
        },
      },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {contact.cardImageUri && (
        <Image source={{ uri: contact.cardImageUri }} style={styles.cardImage} resizeMode="contain" />
      )}

      {APP_FIELDS.map(({ key, label }) => (
        <View key={key} style={styles.fieldRow}>
          <Text style={styles.label}>{label}</Text>
          {editing ? (
            <TextInput
              style={styles.input}
              value={contact[key] as string}
              onChangeText={v => update(key, v)}
              autoCapitalize="none"
            />
          ) : (
            <Text style={styles.value}>{(contact[key] as string) || '—'}</Text>
          )}
        </View>
      ))}

      <PhoneNumbersEditor
        phones={contact.phones}
        editing={editing}
        onChange={phones => setContact(prev => prev ? { ...prev, phones, updatedAt: new Date().toISOString() } : null)}
      />

      <SocialLinksEditor
        socials={contact.socials}
        editing={editing}
        onChange={socials => setContact(prev => prev ? { ...prev, socials, updatedAt: new Date().toISOString() } : null)}
      />

      {contact.rawText ? (
        <View style={styles.rawBox}>
          <Text style={styles.label}>Raw Card Text</Text>
          <Text style={styles.rawText}>{contact.rawText}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        {editing ? (
          <TouchableOpacity style={styles.btnPrimary} onPress={save}>
            <Text style={styles.btnText}>Save Changes</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.btnSecondary} onPress={() => setEditing(true)}>
            <Text style={styles.btnText}>Edit</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.btnDanger} onPress={confirmDelete}>
          <Text style={styles.btnText}>Delete Contact</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cardImage: { width: '100%', height: 180, borderRadius: 12, marginBottom: 20, backgroundColor: '#ddd' },
  fieldRow: { marginBottom: 12 },
  label: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  input: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', padding: 10, fontSize: 15 },
  value: { fontSize: 15, color: '#222', paddingVertical: 4 },
  rawBox: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginTop: 8 },
  rawText: { fontSize: 13, color: '#555', lineHeight: 20 },
  actions: { marginTop: 24, gap: 10 },
  btnPrimary: { backgroundColor: '#2563eb', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnSecondary: { backgroundColor: '#555', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnDanger: { backgroundColor: '#dc2626', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
});
