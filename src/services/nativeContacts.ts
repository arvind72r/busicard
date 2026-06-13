import Contacts from 'react-native-contacts';
import { AppContact } from '../types';

export async function saveToNativeContacts(c: AppContact): Promise<void> {
  const contact: Contacts.Contact = {
    recordID: '',
    backTitle: '',
    company: c.company,
    displayName: `${c.firstName} ${c.lastName}`.trim(),
    familyName: c.lastName,
    givenName: c.firstName,
    middleName: '',
    jobTitle: c.jobTitle,
    department: '',
    emailAddresses: c.email ? [{ label: 'work', email: c.email }] : [],
    phoneNumbers: (c.phones ?? []).filter(p => p.number.trim()).map(p => ({
      label: p.label.toLowerCase(), number: p.number,
    })),
    // Website plus every social link become native URL entries (labeled by platform)
    urlAddresses: [
      ...(c.website ? [{ label: 'work', url: c.website }] : []),
      ...(c.socials ?? []).filter(s => s.url.trim()).map(s => ({ label: s.platform, url: s.url })),
    ],
    postalAddresses: c.address ? [{
      label: 'work', street: c.address,
      city: '', state: '', region: '', postCode: '', country: '',
      formattedAddress: c.address, pobox: '', neighborhood: '',
    }] : [],
    hasThumbnail: false,
    thumbnailPath: '',
    isStarred: false,
    note: c.notes,
    birthday: undefined,
    imAddresses: [],
    prefix: '',
    suffix: '',
  };
  await Contacts.addContact(contact);
}

// Build a human-readable preview of how native contact fields will be filled
export function buildNativeFieldPreview(c: Partial<AppContact>): Array<{ nativeField: string; value: string }> {
  return [
    { nativeField: 'First Name', value: c.firstName ?? '' },
    { nativeField: 'Last Name', value: c.lastName ?? '' },
    { nativeField: 'Company', value: c.company ?? '' },
    { nativeField: 'Job Title', value: c.jobTitle ?? '' },
    { nativeField: 'Email (work)', value: c.email ?? '' },
    // One native phone row per number, labeled (Mobile/Work/etc.)
    ...(c.phones ?? []).filter(p => p.number.trim()).map(p => ({
      nativeField: `Phone (${p.label})`, value: p.number,
    })),
    { nativeField: 'Website', value: c.website ?? '' },
    // One native URL row per social link, labeled by platform
    ...(c.socials ?? []).filter(s => s.url.trim()).map(s => ({
      nativeField: `URL (${s.platform})`, value: s.url,
    })),
    { nativeField: 'Address', value: c.address ?? '' },
    { nativeField: 'Notes', value: c.notes ?? '' },
  ].filter(f => f.value.trim() !== '');
}
