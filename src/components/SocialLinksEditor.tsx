import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { SocialLink, SocialPlatform } from '../types';

const PLATFORMS: SocialPlatform[] =
  ['LinkedIn', 'X', 'Instagram', 'Facebook', 'GitHub', 'YouTube', 'WhatsApp', 'Other'];

const ICONS: Record<SocialPlatform, string> = {
  LinkedIn: 'in', X: '𝕏', Instagram: 'IG', Facebook: 'f',
  GitHub: 'GH', YouTube: '▶', WhatsApp: 'WA', Other: '🔗',
};

interface Props {
  socials: SocialLink[];
  editing: boolean;
  onChange: (socials: SocialLink[]) => void;
}

// Editable / read-only list of social media links.
export default function SocialLinksEditor({ socials, editing, onChange }: Props) {
  function updateLink(idx: number, patch: Partial<SocialLink>) {
    onChange(socials.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }
  function removeLink(idx: number) {
    onChange(socials.filter((_, i) => i !== idx));
  }
  function addLink() {
    onChange([...socials, { platform: 'LinkedIn', url: '' }]);
  }
  function cyclePlatform(idx: number) {
    const cur = socials[idx].platform;
    const next = PLATFORMS[(PLATFORMS.indexOf(cur) + 1) % PLATFORMS.length];
    updateLink(idx, { platform: next });
  }

  if (!editing && socials.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Social Media</Text>

      {socials.map((s, idx) => (
        <View key={idx} style={styles.row}>
          {editing ? (
            <>
              <TouchableOpacity style={styles.platformChip} onPress={() => cyclePlatform(idx)}>
                <Text style={styles.platformChipText}>{s.platform}</Text>
                <Text style={styles.platformChipHint}>▾</Text>
              </TouchableOpacity>
              <TextInput
                style={styles.urlInput}
                value={s.url}
                onChangeText={v => updateLink(idx, { url: v })}
                placeholder="URL or handle"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TouchableOpacity style={styles.removeBtn} onPress={() => removeLink(idx)}>
                <Text style={styles.removeBtnText}>✕</Text>
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.readRow}>
              <View style={styles.iconBadge}><Text style={styles.iconText}>{ICONS[s.platform]}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.readPlatform}>{s.platform}</Text>
                <Text style={styles.readUrl} numberOfLines={1}>{s.url}</Text>
              </View>
            </View>
          )}
        </View>
      ))}

      {editing && (
        <TouchableOpacity style={styles.addBtn} onPress={addLink}>
          <Text style={styles.addBtnText}>+ Add social link</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 12, marginTop: 4 },
  sectionLabel: { fontSize: 12, color: '#666', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  platformChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#eef2ff', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10, borderWidth: 1, borderColor: '#c7d2fe', gap: 4 },
  platformChipText: { fontSize: 13, fontWeight: '600', color: '#4338ca' },
  platformChipHint: { fontSize: 10, color: '#6366f1' },
  urlInput: { flex: 1, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#ddd', padding: 10, fontSize: 14 },
  removeBtn: { padding: 8 },
  removeBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 16 },
  readRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 8, padding: 10, gap: 10 },
  iconBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#4338ca', justifyContent: 'center', alignItems: 'center' },
  iconText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  readPlatform: { fontSize: 13, fontWeight: '600', color: '#1a1a2e' },
  readUrl: { fontSize: 12, color: '#666' },
  addBtn: { paddingVertical: 8 },
  addBtnText: { color: '#2563eb', fontWeight: '600', fontSize: 14 },
});
