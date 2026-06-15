export interface ContactField {
  label: string;
  value: string;
}

export type SocialPlatform =
  | 'LinkedIn' | 'X' | 'Instagram' | 'Facebook'
  | 'GitHub' | 'YouTube' | 'WhatsApp' | 'Other';

export interface SocialLink {
  platform: SocialPlatform;
  url: string;
}

export type PhoneLabel = 'Mobile' | 'Work' | 'Home' | 'Fax' | 'Other';

export interface PhoneNumber {
  label: PhoneLabel;
  number: string;
}

export interface AppContact {
  id: string;
  // Text fields
  firstName: string;
  lastName: string;
  company: string;
  jobTitle: string;
  email: string;
  // Phone numbers (mobile, work, etc.) — can be multiple
  phones: PhoneNumber[];
  website: string;
  address: string;
  notes: string;
  // Social media links (LinkedIn, X, Instagram, etc.) — can be multiple
  socials: SocialLink[];
  // Raw OCR text (full text of card)
  rawText: string;
  // URI to the stored card image
  cardImageUri: string | null;
  createdAt: string;
  updatedAt: string;
}

// A contact pending user review (received via NFC or BLE, not yet saved)
export interface InboxContact {
  id: string;
  source: 'nfc' | 'bluetooth' | 'qr';
  senderDeviceName?: string;
  receivedAt: string;
  contact: Omit<AppContact, 'id' | 'createdAt' | 'updatedAt'>;
}

// What we beam over NFC/BLE
export interface BeamPayload {
  version: 1;
  contact: Omit<AppContact, 'id' | 'createdAt' | 'updatedAt'>;
}

export type ConfirmField = {
  key: keyof AppContact;
  label: string;
  appValue: string;
  nativeValue: string;
};
