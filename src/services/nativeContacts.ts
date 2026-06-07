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
    phoneNumbers: c.phone ? [{ label: 'work', number: c.phone }] : [],
    urlAddresses: c.website ? [{ label: 'work', url: c.website }] : [],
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
    { nativeField: 'Phone (work)', value: c.phone ?? '' },
    { nativeField: 'Website', value: c.website ?? '' },
    { nativeField: 'Address', value: c.address ?? '' },
    { nativeField: 'Notes', value: c.notes ?? '' },
  ].filter(f => f.value.trim() !== '');
}
