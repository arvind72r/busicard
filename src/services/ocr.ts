import TextRecognition from '@react-native-ml-kit/text-recognition';
import { AppContact } from '../types';

// Heuristics to parse raw OCR text into structured fields
export async function recognizeCardText(imageUri: string): Promise<Partial<AppContact>> {
  const result = await TextRecognition.recognize(imageUri);
  const raw = result.text;
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  return parseLines(lines, raw);
}

function parseLines(lines: string[], rawText: string): Partial<AppContact> {
  const emailRe = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
  const phoneRe = /(\+?\d[\d\s\-().]{7,}\d)/;
  const urlRe = /(?:https?:\/\/)?(?:www\.)?[\w-]+\.[a-z]{2,}(?:\/\S*)?/i;

  let email = '';
  let phone = '';
  let website = '';
  let firstName = '';
  let lastName = '';
  let company = '';
  let jobTitle = '';
  let address = '';
  const usedLines = new Set<number>();

  lines.forEach((line, i) => {
    if (!email) {
      const m = line.match(emailRe);
      if (m) { email = m[0]; usedLines.add(i); }
    }
    if (!phone) {
      const m = line.match(phoneRe);
      if (m && !emailRe.test(line)) { phone = m[1].trim(); usedLines.add(i); }
    }
    if (!website) {
      const m = line.match(urlRe);
      if (m && !emailRe.test(line) && !phoneRe.test(line)) {
        website = m[0]; usedLines.add(i);
      }
    }
  });

  const titleWords = ['ceo', 'cto', 'cfo', 'vp', 'director', 'manager', 'engineer',
    'developer', 'consultant', 'president', 'founder', 'head', 'lead', 'officer'];
  const remaining = lines.filter((_, i) => !usedLines.has(i));

  remaining.forEach((line, i) => {
    const lower = line.toLowerCase();
    if (!jobTitle && titleWords.some(t => lower.includes(t))) {
      jobTitle = line;
    } else if (!firstName && i === 0) {
      const parts = line.split(/\s+/);
      firstName = parts[0] ?? '';
      lastName = parts.slice(1).join(' ');
    } else if (!company && i <= 2) {
      company = line;
    } else if (!address && /\d/.test(line) && line.length > 8) {
      address = line;
    }
  });

  return { firstName, lastName, company, jobTitle, email, phone, website, address, rawText };
}
