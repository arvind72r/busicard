import React, { useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useContactStore } from '../store/useContactStore';
import { InboxContact } from '../types';
import { RootStackParamList } from '../navigation';
import { format } from 'date-fns';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function InboxScreen() {
  const navigation = useNavigation<Nav>();
  const { inbox, loadInbox, removeFromInbox } = useContactStore();

  useEffect(() => { loadInbox(); }, []);

  function confirmDiscard(item: InboxContact) {
    Alert.alert('Discard?', 'Remove this card from the inbox?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => removeFromInbox(item.id) },
    ]);
  }

  const renderItem = ({ item }: { item: InboxContact }) => {
    const name = [item.contact.firstName, item.contact.lastName].filter(Boolean).join(' ')
      || item.contact.company || 'Unknown';
    const when = format(new Date(item.receivedAt), 'MMM d, h:mm a');
    const via = item.source === 'nfc' ? '📶 NFC'
      : item.source === 'qr' ? '🔳 QR Code'
      : `🔵 ${item.senderDeviceName ?? 'Bluetooth'}`;

    return (
      <View style={styles.row}>
        <View style={styles.info}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>{via}  ·  {when}</Text>
          {item.contact.company ? <Text style={styles.company}>{item.contact.company}</Text> : null}
        </View>
        <View style={styles.rowActions}>
          <TouchableOpacity
            style={styles.viewBtn}
            onPress={() => navigation.navigate('ConfirmContact', { inboxId: item.id })}
          >
            <Text style={styles.viewBtnText}>Review</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.discardBtn} onPress={() => confirmDiscard(item)}>
            <Text style={styles.discardBtnText}>✕</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Inbox</Text>
        {inbox.length > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{inbox.length}</Text>
          </View>
        )}
      </View>
      <View style={styles.receiveBar}>
        <TouchableOpacity style={styles.receiveBtn} onPress={() => navigation.navigate('Receive')}>
          <Text style={styles.receiveBtnText}>+ Receive a Card</Text>
        </TouchableOpacity>
      </View>

      {inbox.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>📥</Text>
          <Text style={styles.emptyText}>Inbox is empty</Text>
          <Text style={styles.emptyHint}>Cards received via NFC or Bluetooth will appear here until you process them.</Text>
        </View>
      ) : (
        <FlatList
          data={inbox}
          keyExtractor={i => i.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 12, paddingBottom: 30 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 56, gap: 10 },
  title: { fontSize: 26, fontWeight: '800', color: '#1a1a2e' },
  badge: { backgroundColor: '#dc2626', borderRadius: 12, minWidth: 24, paddingHorizontal: 6, height: 24, justifyContent: 'center', alignItems: 'center' },
  badgeText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  receiveBar: { paddingHorizontal: 16, paddingBottom: 10 },
  receiveBtn: { backgroundColor: '#7c3aed', borderRadius: 10, padding: 12, alignItems: 'center' },
  receiveBtnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  row: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#1a1a2e' },
  meta: { fontSize: 12, color: '#888', marginTop: 2 },
  company: { fontSize: 13, color: '#555', marginTop: 2 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  viewBtn: { backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  viewBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  discardBtn: { padding: 8 },
  discardBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 16 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#555' },
  emptyHint: { fontSize: 14, color: '#999', textAlign: 'center', marginTop: 8, lineHeight: 20 },
});
