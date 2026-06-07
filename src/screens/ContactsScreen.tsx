import React, { useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useContactStore } from '../store/useContactStore';
import { contactDisplayName } from '../utils/contact';
import { RootStackParamList } from '../navigation';
import { AppContact } from '../types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function ContactsScreen() {
  const navigation = useNavigation<Nav>();
  const { contacts, loadContacts } = useContactStore();

  useEffect(() => { loadContacts(); }, []);

  function renderItem({ item }: { item: AppContact }) {
    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => navigation.navigate('ContactDetail', { contactId: item.id })}
      >
        {item.cardImageUri ? (
          <Image source={{ uri: item.cardImageUri }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>
              {(item.firstName?.[0] ?? item.company?.[0] ?? '?').toUpperCase()}
            </Text>
          </View>
        )}
        <View style={styles.info}>
          <Text style={styles.name}>{contactDisplayName(item)}</Text>
          {item.jobTitle || item.company ? (
            <Text style={styles.sub}>{[item.jobTitle, item.company].filter(Boolean).join(' · ')}</Text>
          ) : null}
          {item.email ? <Text style={styles.detail}>{item.email}</Text> : null}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Contacts</Text>
        <TouchableOpacity style={styles.scanBtn} onPress={() => navigation.navigate('ScanCard')}>
          <Text style={styles.scanBtnText}>+ Scan Card</Text>
        </TouchableOpacity>
      </View>

      {contacts.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No contacts yet.</Text>
          <Text style={styles.emptyHint}>Scan a business card or receive one via NFC / Bluetooth.</Text>
        </View>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={c => c.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, paddingTop: 56 },
  title: { fontSize: 26, fontWeight: '800', color: '#1a1a2e' },
  scanBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  scanBtnText: { color: '#fff', fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginVertical: 5, borderRadius: 12, padding: 12, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  avatar: { width: 48, height: 48, borderRadius: 8, marginRight: 12 },
  avatarPlaceholder: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#2563eb', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 20 },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#1a1a2e' },
  sub: { fontSize: 13, color: '#555', marginTop: 1 },
  detail: { fontSize: 12, color: '#888', marginTop: 1 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#555' },
  emptyHint: { fontSize: 14, color: '#999', textAlign: 'center', marginTop: 8 },
});
