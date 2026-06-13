import uuid from 'react-native-uuid';
import { AppContact } from '../types';

export function emptyContact(): AppContact {
  const now = new Date().toISOString();
  return {
    id: uuid.v4() as string,
    firstName: '', lastName: '', company: '', jobTitle: '',
    email: '', phones: [], website: '', address: '',
    notes: '', socials: [], rawText: '', cardImageUri: null,
    createdAt: now, updatedAt: now,
  };
}

export function contactDisplayName(c: Pick<AppContact, 'firstName' | 'lastName' | 'company'>): string {
  const name = `${c.firstName} ${c.lastName}`.trim();
  return name || c.company || 'Unknown';
}

// Simple single-value text fields. Phones and socials are multi-entry and
// rendered separately via their own editor components.
export const APP_FIELDS: Array<{ key: keyof AppContact; label: string }> = [
  { key: 'firstName', label: 'First Name' },
  { key: 'lastName', label: 'Last Name' },
  { key: 'company', label: 'Company' },
  { key: 'jobTitle', label: 'Job Title' },
  { key: 'email', label: 'Email' },
  { key: 'website', label: 'Website' },
  { key: 'address', label: 'Address' },
  { key: 'notes', label: 'Notes' },
];
