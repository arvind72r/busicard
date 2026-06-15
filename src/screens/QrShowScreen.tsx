import React, { useMemo } from 'react';
import { View, Text, Image, StyleSheet, ScrollView } from 'react-native';
import { useContactStore } from '../store/useContactStore';
import { contactToVCard } from '../services/vcard';
import { qrDataUri } from '../services/qr';

// Sender screen: shows the user's card as a QR code (vCard). Any phone's camera
// can scan it and save the contact — the other phone does NOT need BusiCard.
export default function QrShowScreen() {
  const { myCard } = useContactStore();

  const uri = useMemo(() => {
    if (!myCard) return null;
    return qrDataUri(contactToVCard(myCard));
  }, [myCard]);

  if (!myCard) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Set up your card first in the "My Card" tab.</Text>
      </View>
    );
  }

  const name = `${myCard.firstName} ${myCard.lastName}`.trim() || myCard.company;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Scan to Save My Card</Text>
      <Text style={styles.sub}>
        Point any phone's camera at this code — it works even if they don't have BusiCard.
      </Text>

      <View style={styles.qrBox}>
        {uri ? (
          <Image source={{ uri }} style={styles.qr} resizeMode="contain" />
        ) : (
          <Text>Could not generate QR.</Text>
        )}
      </View>

      <Text style={styles.name}>{name}</Text>
      {myCard.jobTitle ? <Text style={styles.detail}>{myCard.jobTitle}</Text> : null}
      {myCard.company ? <Text style={styles.detail}>{myCard.company}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, alignItems: 'center', backgroundColor: '#f5f5f5', flexGrow: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  emptyText: { fontSize: 16, color: '#666', textAlign: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#1a1a2e', marginTop: 12, marginBottom: 8 },
  sub: { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  qrBox: { backgroundColor: '#fff', padding: 16, borderRadius: 16, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10, elevation: 4 },
  qr: { width: 260, height: 260 },
  name: { fontSize: 20, fontWeight: '700', color: '#1a1a2e', marginTop: 24 },
  detail: { fontSize: 14, color: '#555', marginTop: 2 },
});
