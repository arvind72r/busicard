import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import { AppContact, BeamPayload, InboxContact } from '../types';
import { encodePayload, decodePayload } from './beamPayload';
import { contactToVCard, parseVCard, isVCard } from './vcard';
import uuid from 'react-native-uuid';

export async function initNfc(): Promise<boolean> {
  const supported = await NfcManager.isSupported();
  if (!supported) return false;
  await NfcManager.start();
  return true;
}

// Beam the card over NFC. We write TWO NDEF records:
//   1. a vCard (MIME text/vcard) FIRST, so a phone WITHOUT BusiCard recognizes
//      it as a contact and can save it natively;
//   2. our JSON payload, so BusiCard receivers get full-fidelity data.
export async function beamViaNfc(myCard: AppContact): Promise<void> {
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const vcard = contactToVCard(myCard);
    const bytes = Ndef.encodeMessage([
      Ndef.record(Ndef.TNF_MIME_MEDIA, 'text/vcard', [], vcard),
      Ndef.textRecord(encodePayload(myCard)),
    ]);
    if (bytes) {
      await NfcManager.ndefHandler.writeNdefMessage(bytes);
    }
  } finally {
    NfcManager.cancelTechnologyRequest();
  }
}

// Decode a record's payload bytes to a UTF-8 string.
function bytesToUtf8(bytes: number[] | Uint8Array): string {
  const arr = Array.from(bytes as ArrayLike<number>);
  let s = '';
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  try { return decodeURIComponent(escape(s)); } catch { return s; }
}

// Listen for an incoming NFC beam. Handles both our JSON payload (preferred,
// full fidelity) and a plain vCard (from BusiCard or any other contact NFC tag).
export async function listenForNfcBeam(): Promise<InboxContact | null> {
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const tag = await NfcManager.getTag();
    const records = tag?.ndefMessage ?? [];

    let jsonPayload: BeamPayload | null = null;
    let vcardText: string | null = null;

    for (const rec of records) {
      const payload = rec.payload as unknown as number[];
      const typeStr = bytesToUtf8((rec.type as unknown as number[]) ?? []);

      if (typeStr === 'T') {
        // Well-known text record — strip the language header, then try JSON.
        const text = Ndef.text.decodePayload(payload as unknown as Uint8Array);
        const decoded = decodePayload(text);
        if (decoded) jsonPayload = decoded;
        else if (isVCard(text)) vcardText = text;
      } else if (typeStr.includes('vcard') || typeStr.includes('x-vcard')) {
        const text = bytesToUtf8(payload);
        if (isVCard(text)) vcardText = text;
      }
    }

    let contact: InboxContact['contact'] | null = null;
    if (jsonPayload) {
      contact = jsonPayload.contact;
    } else if (vcardText) {
      const p = parseVCard(vcardText);
      contact = {
        firstName: p.firstName ?? '', lastName: p.lastName ?? '',
        company: p.company ?? '', jobTitle: p.jobTitle ?? '',
        email: p.email ?? '', phones: p.phones ?? [],
        website: p.website ?? '', address: p.address ?? '',
        notes: p.notes ?? '', socials: p.socials ?? [],
        rawText: vcardText, cardImageUri: null,
      };
    }
    if (!contact) return null;

    return {
      id: uuid.v4() as string,
      source: 'nfc',
      receivedAt: new Date().toISOString(),
      contact,
    };
  } finally {
    NfcManager.cancelTechnologyRequest();
  }
}

export function stopNfc() {
  NfcManager.cancelTechnologyRequest();
}
