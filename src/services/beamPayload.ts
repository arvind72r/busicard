import { AppContact, BeamPayload } from '../types';

export function encodePayload(c: AppContact): string {
  const payload: BeamPayload = {
    version: 1,
    contact: {
      firstName: c.firstName,
      lastName: c.lastName,
      company: c.company,
      jobTitle: c.jobTitle,
      email: c.email,
      phones: c.phones,
      website: c.website,
      address: c.address,
      notes: c.notes,
      socials: c.socials,
      rawText: c.rawText,
      cardImageUri: c.cardImageUri,
    },
  };
  return JSON.stringify(payload);
}

export function decodePayload(raw: string): BeamPayload | null {
  try {
    const p = JSON.parse(raw) as BeamPayload;
    if (p.version !== 1 || !p.contact) return null;
    return p;
  } catch {
    return null;
  }
}
