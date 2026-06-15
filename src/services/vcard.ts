/**
 * vCard (RFC 6350 / 2.1-compatible) encode + parse.
 *
 * vCard is the universal contact format. A vCard inside a QR code is recognized
 * by any phone's camera app, and a vCard over NFC by most OSes — so this is what
 * lets a phone WITHOUT BusiCard still receive and save a contact natively.
 */
import { AppContact, PhoneNumber, SocialLink } from '../types';

function esc(v: string): string {
  // Escape per vCard rules: backslash, comma, semicolon, newline
  return (v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function unesc(v: string): string {
  return (v ?? '')
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

const PHONE_TYPE: Record<string, string> = {
  Mobile: 'CELL', Work: 'WORK', Home: 'HOME', Fax: 'FAX', Other: 'VOICE',
};

export function contactToVCard(c: Partial<AppContact>): string {
  const lines: string[] = ['BEGIN:VCARD', 'VERSION:3.0'];
  const first = c.firstName ?? '';
  const last = c.lastName ?? '';
  const full = `${first} ${last}`.trim() || c.company || 'Contact';

  // N: Family;Given;Middle;Prefix;Suffix    FN: formatted name
  lines.push(`N:${esc(last)};${esc(first)};;;`);
  lines.push(`FN:${esc(full)}`);
  if (c.company) lines.push(`ORG:${esc(c.company)}`);
  if (c.jobTitle) lines.push(`TITLE:${esc(c.jobTitle)}`);

  (c.phones ?? []).filter(p => p.number.trim()).forEach(p => {
    lines.push(`TEL;TYPE=${PHONE_TYPE[p.label] ?? 'VOICE'}:${esc(p.number)}`);
  });

  if (c.email) lines.push(`EMAIL;TYPE=WORK:${esc(c.email)}`);
  if (c.website) lines.push(`URL:${esc(c.website)}`);
  (c.socials ?? []).filter(s => s.url.trim()).forEach(s => {
    lines.push(`URL;TYPE=${esc(s.platform)}:${esc(s.url)}`);
  });

  if (c.address) {
    // ADR: pobox;ext;street;city;region;postal;country — put it all in street.
    lines.push(`ADR;TYPE=WORK:;;${esc(c.address)};;;;`);
  }
  if (c.notes) lines.push(`NOTE:${esc(c.notes)}`);

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

// Parse a vCard string back into our contact fields.
export function parseVCard(text: string): Partial<AppContact> {
  const out: Partial<AppContact> = {
    firstName: '', lastName: '', company: '', jobTitle: '',
    email: '', website: '', address: '', notes: '',
    phones: [], socials: [],
  };
  const phones: PhoneNumber[] = [];
  const socials: SocialLink[] = [];

  // Unfold folded lines (continuation lines start with space/tab), then split.
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  for (const rawLine of unfolded.split(/\r\n|\n|\r/)) {
    const line = rawLine.trim();
    if (!line || /^(BEGIN|END|VERSION)/i.test(line)) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const left = line.slice(0, colon);
    const value = unesc(line.slice(colon + 1));
    const [nameRaw, ...paramParts] = left.split(';');
    const name = nameRaw.toUpperCase();
    const params = paramParts.join(';').toUpperCase();

    switch (name) {
      case 'N': {
        const parts = value.split(';');
        out.lastName = parts[0] ?? '';
        out.firstName = parts[1] ?? '';
        break;
      }
      case 'FN':
        if (!out.firstName && !out.lastName) {
          const sp = value.split(/\s+/);
          out.firstName = sp[0] ?? '';
          out.lastName = sp.slice(1).join(' ');
        }
        break;
      case 'ORG': out.company = value.split(';')[0]; break;
      case 'TITLE': out.jobTitle = value; break;
      case 'TEL': {
        let label: PhoneNumber['label'] = 'Other';
        if (params.includes('CELL')) label = 'Mobile';
        else if (params.includes('FAX')) label = 'Fax';
        else if (params.includes('HOME')) label = 'Home';
        else if (params.includes('WORK') || params.includes('VOICE')) label = 'Work';
        phones.push({ label, number: value });
        break;
      }
      case 'EMAIL': if (!out.email) out.email = value; break;
      case 'URL': {
        // A social platform is carried in the TYPE param; a plain URL is the website.
        const PLATFORMS: Record<string, SocialLink['platform']> = {
          LINKEDIN: 'LinkedIn', X: 'X', TWITTER: 'X', INSTAGRAM: 'Instagram',
          FACEBOOK: 'Facebook', GITHUB: 'GitHub', YOUTUBE: 'YouTube', WHATSAPP: 'WhatsApp',
        };
        const key = Object.keys(PLATFORMS).find(p => params.includes(p));
        if (key) {
          socials.push({ platform: PLATFORMS[key], url: value });
        } else if (!out.website) {
          out.website = value;
        }
        break;
      }
      case 'ADR': {
        const parts = value.split(';');
        out.address = parts.filter(Boolean).join(', ');
        break;
      }
      case 'NOTE': out.notes = value; break;
      default: break;
    }
  }

  out.phones = phones;
  out.socials = socials;
  return out;
}

// Quick check that a scanned string is a vCard.
export function isVCard(text: string): boolean {
  return /BEGIN:VCARD/i.test(text);
}
