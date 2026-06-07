import NfcManager, { NfcTech, Ndef } from 'react-native-nfc-manager';
import { AppContact, BeamPayload, InboxContact } from '../types';
import { encodePayload, decodePayload } from './beamPayload';
import uuid from 'react-native-uuid';

export async function initNfc(): Promise<boolean> {
  const supported = await NfcManager.isSupported();
if (!supported) return false;
  await NfcManager.start();
  return true;
}

export async function beamViaNfc(myCard: AppContact): Promise<void> {
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const bytes = Ndef.encodeMessage([
      Ndef.textRecord(encodePayload(myCard)),
    ]);
    if (bytes) {
      await NfcManager.ndefHandler.writeNdefMessage(bytes);
    }
  } finally {
    NfcManager.cancelTechnologyRequest();
  }
}

// Listen for an incoming NFC beam. Returns an InboxContact or null if malformed.
export async function listenForNfcBeam(): Promise<InboxContact | null> {
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef);
    const tag = await NfcManager.getTag();
    if (!tag?.ndefMessage) return null;
    const text = Ndef.text.decodePayload(
      tag.ndefMessage[0].payload as unknown as Uint8Array
    );
    const payload: BeamPayload | null = decodePayload(text);
    if (!payload) return null;
    return {
      id: uuid.v4() as string,
      source: 'nfc',
      receivedAt: new Date().toISOString(),
      contact: payload.contact,
    };
  } finally {
    NfcManager.cancelTechnologyRequest();
  }
}

export function stopNfc() {
  NfcManager.cancelTechnologyRequest();
}
