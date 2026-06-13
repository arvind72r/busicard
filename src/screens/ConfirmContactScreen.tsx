/**
 * 3-pane swipeable review screen shown before saving a received/scanned contact.
 *
 * Pane 0 – Card Image visual
 * Pane 1 – App contact fields (editable) with store/discard radio
 * Pane 2 – Native contacts field mapping with store/discard radio
 *
 * "Save Contact" button saves to both app DB and native contacts app.
 */

import React, { useState, useRef } from 'react';
import {
  View, Text, ScrollView, Image, TextInput, TouchableOpacity,
  StyleSheet, Alert, Dimensions, FlatList,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useContactStore } from '../store/useContactStore';
import { APP_FIELDS, emptyContact } from '../utils/contact';
import { buildNativeFieldPreview, saveToNativeContacts } from '../services/nativeContacts';
import SocialLinksEditor from '../components/SocialLinksEditor';
import PhoneNumbersEditor from '../components/PhoneNumbersEditor';
import { RootStackParamList } from '../navigation';
import { AppContact } from '../types';
import uuid from 'react-native-uuid';

type Route = RouteProp<RootStackParamList, 'ConfirmContact'>;
type Nav = NativeStackNavigationProp<RootStackParamList>;

const { width: SCREEN_W } = Dimensions.get('window');

export default function ConfirmContactScreen() {
  const route = useRoute<Route>();
  const navigation = useNavigation<Nav>();
  const { inbox, removeFromInbox, saveContact } = useContactStore();

  const inboxItem = route.params.inboxId
    ? inbox.find(i => i.id === route.params.inboxId)
    : null;

  const [contact, setContact] = useState<AppContact>(() => {
    const base = emptyContact();
    if (inboxItem) {
      return { ...base, ...inboxItem.contact, id: base.id, createdAt: base.createdAt, updatedAt: base.updatedAt };
    }
    return base;
  });

  const [saveToApp, setSaveToApp] = useState(true);
  const [saveToNative, setSaveToNative] = useState(true);
  const [pane, setPane] = useState(0);
  const flatRef = useRef<FlatList>(null);

  function update(key: keyof AppContact, value: string) {
    setContact(prev => ({ ...prev, [key]: value, updatedAt: new Date().toISOString() }));
  }

  async function handleSave() {
    if (!saveToApp && !saveToNative) {
      Alert.alert('Nothing to save', 'Select at least one destination.');
      return;
    }
    try {
      if (saveToApp) await saveContact(contact);
      if (saveToNative) await saveToNativeContacts(contact);
      if (inboxItem) await removeFromInbox(inboxItem.id);
      Alert.alert('Saved!', 'Contact has been saved.', [
        { text: 'OK', onPress: () => navigation.popToTop() },
      ]);
    } catch (e: any) {
      Alert.alert('Error', e?.message ?? 'Could not save contact.');
    }
  }

  function goToPane(n: number) {
    setPane(n);
    flatRef.current?.scrollToIndex({ index: n, animated: true });
  }

  const nativePreview = buildNativeFieldPreview(contact);

  const panes = [
    // Pane 0: Card image
    <View key="img" style={styles.pane}>
      <Text style={styles.paneTitle}>Business Card Visual</Text>
      {contact.cardImageUri ? (
        <Image source={{ uri: contact.cardImageUri }} style={styles.cardImage} resizeMode="contain" />
      ) : (
        <View style={styles.noImage}><Text style={styles.noImageText}>No card image available</Text></View>
      )}
      {contact.rawText ? (
        <View style={styles.rawBox}>
          <Text style={styles.sectionLabel}>Extracted Text</Text>
          <Text style={styles.rawText}>{contact.rawText}</Text>
        </View>
      ) : null}
    </View>,

    // Pane 1: App fields
    <ScrollView key="app" style={styles.pane} contentContainerStyle={{ paddingBottom: 30 }}>
      <Text style={styles.paneTitle}>App Contact Fields</Text>
      <View style={styles.radioRow}>
        <TouchableOpacity style={styles.radio} onPress={() => setSaveToApp(v => !v)}>
          <View style={[styles.radioCircle, saveToApp && styles.radioSelected]} />
          <Text style={styles.radioLabel}>{saveToApp ? 'Save to App' : 'Discard (App)'}</Text>
        </TouchableOpacity>
      </View>
      {APP_FIELDS.map(({ key, label }) => (
        <View key={key} style={styles.fieldRow}>
          <Text style={styles.fieldLabel}>{label}</Text>
          <TextInput
            style={styles.fieldInput}
            value={contact[key] as string}
            onChangeText={v => update(key, v)}
            autoCapitalize="none"
            placeholder={`Enter ${label}`}
          />
        </View>
      ))}
      <PhoneNumbersEditor
        phones={contact.phones}
        editing
        onChange={phones => setContact(prev => ({ ...prev, phones }))}
      />
      <SocialLinksEditor
        socials={contact.socials}
        editing
        onChange={socials => setContact(prev => ({ ...prev, socials }))}
      />
    </ScrollView>,

    // Pane 2: Native contacts mapping
    <ScrollView key="native" style={styles.pane} contentContainerStyle={{ paddingBottom: 30 }}>
      <Text style={styles.paneTitle}>Native Contacts App</Text>
      <View style={styles.radioRow}>
        <TouchableOpacity style={styles.radio} onPress={() => setSaveToNative(v => !v)}>
          <View style={[styles.radioCircle, saveToNative && styles.radioSelected]} />
          <Text style={styles.radioLabel}>{saveToNative ? 'Save to Contacts App' : 'Discard (Native)'}</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.sectionLabel}>Field mapping</Text>
      {nativePreview.map(({ nativeField, value }) => (
        <View key={nativeField} style={styles.mappingRow}>
          <Text style={styles.mappingField}>{nativeField}</Text>
          <Text style={styles.mappingArrow}>→</Text>
          <Text style={styles.mappingValue}>{value}</Text>
        </View>
      ))}
      {nativePreview.length === 0 && (
        <Text style={styles.hint}>No fields to map yet. Fill in the App fields first.</Text>
      )}
    </ScrollView>,
  ];

  return (
    <View style={styles.container}>
      {/* Pane tabs */}
      <View style={styles.tabs}>
        {['Card Image', 'App Fields', 'Native Contacts'].map((t, i) => (
          <TouchableOpacity key={i} style={[styles.tab, pane === i && styles.tabActive]} onPress={() => goToPane(i)}>
            <Text style={[styles.tabText, pane === i && styles.tabTextActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Swipeable panes */}
      <FlatList
        ref={flatRef}
        data={panes}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => <View style={{ width: SCREEN_W }}>{item}</View>}
        onMomentumScrollEnd={e => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
          setPane(idx);
        }}
        style={{ flex: 1 }}
      />

      {/* Save button */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.btnSave} onPress={handleSave}>
          <Text style={styles.btnSaveText}>Save Contact</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnDiscard} onPress={async () => {
          if (inboxItem) await removeFromInbox(inboxItem.id);
          navigation.goBack();
        }}>
          <Text style={styles.btnDiscardText}>Discard</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#e5e5e5' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#2563eb' },
  tabText: { fontSize: 12, color: '#888' },
  tabTextActive: { color: '#2563eb', fontWeight: '600' },
  pane: { flex: 1, padding: 16 },
  paneTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a2e', marginBottom: 14 },
  cardImage: { width: '100%', height: 200, borderRadius: 12, backgroundColor: '#ddd' },
  noImage: { width: '100%', height: 160, borderRadius: 12, backgroundColor: '#ddd', justifyContent: 'center', alignItems: 'center' },
  noImageText: { color: '#888' },
  rawBox: { marginTop: 16, backgroundColor: '#fff', borderRadius: 10, padding: 12 },
  sectionLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  rawText: { fontSize: 13, color: '#444', lineHeight: 20 },
  radioRow: { marginBottom: 12 },
  radio: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#2563eb' },
  radioSelected: { backgroundColor: '#2563eb' },
  radioLabel: { fontSize: 14, color: '#333', fontWeight: '500' },
  fieldRow: { marginBottom: 10 },
  fieldLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  fieldInput: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', padding: 10, fontSize: 14 },
  mappingRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 10, marginBottom: 6 },
  mappingField: { width: 110, fontSize: 12, color: '#888', fontWeight: '500' },
  mappingArrow: { fontSize: 14, color: '#2563eb', marginHorizontal: 8 },
  mappingValue: { flex: 1, fontSize: 14, color: '#222' },
  hint: { fontSize: 13, color: '#999', marginTop: 8 },
  footer: { padding: 16, gap: 10, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e5e5e5' },
  btnSave: { backgroundColor: '#2563eb', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnSaveText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  btnDiscard: { padding: 10, alignItems: 'center' },
  btnDiscardText: { color: '#dc2626', fontSize: 14 },
});
