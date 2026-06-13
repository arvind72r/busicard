import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { PhoneNumber, PhoneLabel } from '../types';

const LABELS: PhoneLabel[] = ['Mobile', 'Work', 'Home', 'Fax', 'Other'];

interface Props {
  phones: PhoneNumber[];
  editing: boolean;
  onChange: (phones: PhoneNumber[]) => void;
}

// Editable / read-only list of phone numbers, each with a label.
export default function PhoneNumbersEditor({ phones, editing, onChange }: Props) {
  function updatePhone(idx: number, patch: Partial<PhoneNumber>) {
    onChange(phones.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  }
  function removePhone(idx: number) {
    onChange(phones.filter((_, i) => i !== idx));
  }
  function addPhone() {
    onChange([...phones, { label: 'Mobile', number: '' }]);
  }
  function cycleLabel(idx: number) {
    const cur = phones[idx].label;
    const next = LABELS[(LABELS.indexOf(cur) + 1) % LABELS.length];
    updatePhone(idx, { label: next });
  }

  if (!editing && phones.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Phone Numbers</Text>

      {phones.map((p, idx) => (
        <View key={idx} style={styles.row}>
          {editing ? (
            <>
              <TouchableOpacity style={styles.labelChip} onPress={() => cycleLabel(idx)}>
                <Text style={styles.labelChipText}>{p.label}</Text>
                <Text style={styles.labelChipHint}>▾</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.numberInput}
                value={p.number}
                onChangeText={v => updatePhone(idx, { number: v })}
                placeholder="Phone number"
                keyboardType="phone-pad"
              />
              <TouchableOpacity style={styles.removeBtn} onPress={() => removePhone(idx)}>
                <Text style={styles.removeBtnText}>✕</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.readRow}>
              <View style={styles.labelBadge}><Text style={styles.labelBadgeText}>{p.label}</Text></View>
              <Text style={styles.readNumber}>{p.number}</Text>
            </View>
          )}
        </View>
      ))}

      {editing && (
        <TouchableOpacity style={styles.addBtn} onPress={addPhone}>
          <Text style={styles.addBtnText}>+ Add phone number</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 12, marginTop: 4 },
  sectionLabel: { fontSize: 12, color: '#666', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  labelChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ecfdf5', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, borderWidth: 1, borderColor: '#a7f3d0', gap: 4, minWidth: 76 },
  labelChipText: { fontSize: 13, fontWeight: '600', color: '#047857' },
  labelChipHint: { fontSize: 10, color: '#059669' },
  numberInput: { flex: 1, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', padding: 10, fontSize: 14 },
  removeBtn: { padding: 8 },
  removeBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 16 },
  readRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 10, gap: 10 },
  labelBadge: { backgroundColor: '#047857', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, minWidth: 56, alignItems: 'center' },
  labelBadgeText: { color: '#fff', fontWeight: '700', fontSize: 11 },
  readNumber: { flex: 1, fontSize: 15, color: '#1a1a2e' },
  addBtn: { paddingVertical: 8 },
  addBtnText: { color: '#2563eb', fontWeight: '600', fontSize: 14 },
});
