// Pure business-card text parser. NO native/runtime dependencies — it takes the
// raw OCR string and returns structured fields. This is what makes it unit
// testable in plain Node (see cardParser.test.ts). The on-device OCR call lives
// in ocr.ts, which just hands the recognized text to parseCardText().
import type { AppContact, SocialLink, SocialPlatform, PhoneNumber, PhoneLabel } from '../types';

// Parse raw OCR text (newline-separated) into structured contact fields.
export function parseCardText(rawText: string): Partial<AppContact> {
  const lines = rawText.split('\n').map(l => repairContactLine(l.trim())).filter(Boolean);
  return parseLines(lines, rawText);
}

// On-device OCR frequently injects stray spaces inside emails and URLs, e.g.
// "arvind@freeminds. in", "www.freeminds . in", or even mid-word splits like
// "http://linke din.com/in/...". Since URLs and email addresses never contain
// whitespace, we strip ALL internal spaces from lines that clearly hold one.
// Lines without an email/URL marker (names, titles, company) are left untouched
// so we never merge words in ordinary text.
export function repairContactLine(line: string): string {
  if (!/@|https?:|www\./i.test(line)) return line;
  return line.replace(/\s+/g, '');
}

// ── Regexes ──────────────────────────────────────────────────────────────────
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[\w-]+\.[a-z]{2,}(?:\/[^\s]*)?/i;

// Known TLDs, so an initial-plus-surname like "A.Jahufar" isn't mistaken for a
// domain. A token only counts as a URL if it has http/www OR ends in one of these.
const KNOWN_TLDS = [
  'com', 'net', 'org', 'in', 'co', 'io', 'info', 'biz', 'edu', 'gov',
  'us', 'uk', 'ai', 'app', 'dev', 'me', 'tv', 'xyz', 'online', 'site',
];

function isLikelyUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (/^https?:\/\//.test(lower) || /^www\./.test(lower)) return true;
  const host = lower.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  const tld = host.split('.').pop() ?? '';
  return KNOWN_TLDS.includes(tld);
}
// Phone: at least 7 digits, allows +, spaces, dashes, parens, dots.
// The optional space after the sign handles "+ 91 98765 43210". OCR commonly
// misreads the leading "+" as "*", so we accept either as the country-code sign.
const PHONE_RE_G = /[+*]?\s?\d[\d\s\-().]{6,}\d/g;

// Tidy a captured phone string: turn a leading "+"/"*" (with optional space)
// into a clean "+", and collapse whitespace, keeping intentional grouping.
function normalizePhone(raw: string): string {
  return raw.replace(/^\s*[+*]\s*/, '+').replace(/\s{2,}/g, ' ').trim();
}

// Guess a phone's label from explicit keywords on the line, else by number shape.
function labelPhone(line: string, raw: string): PhoneLabel {
  const lo = line.toLowerCase();
  if (/\bfax\b/.test(lo)) return 'Fax';
  if (/\b(mob|mobile|cell|m:)\b/.test(lo) || /\bm\s*[:.]/.test(lo)) return 'Mobile';
  if (/\b(tel|office|work|landline|ph|phone|o:|t:)\b/.test(lo)) return 'Work';
  // Heuristic: strip country code; a 10-digit number starting 6-9 is an
  // Indian mobile, otherwise treat as a work/landline number.
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  if (digits.length === 10 && /^[6-9]/.test(digits)) return 'Mobile';
  return 'Work';
}

// OCR often misreads digits inside phone numbers as look-alike letters
// (o→0, g→9, l/I→1, S→5, B→8, z→2). Repair this ONLY within tokens that are
// already mostly digits, so ordinary words (names, companies) are never altered.
function deGarblePhoneDigits(s: string): string {
  return s.replace(/[A-Za-z0-9]+/g, tok => {
    const digitCount = (tok.match(/\d/g) ?? []).length;
    if (tok.length >= 5 && digitCount >= Math.ceil(tok.length / 2)) {
      return tok
        .replace(/[oO]/g, '0').replace(/[lI]/g, '1').replace(/g/g, '9')
        .replace(/S/g, '5').replace(/B/g, '8').replace(/[zZ]/g, '2');
    }
    return tok;
  });
}

// Normalize to digits only, for de-duplicating the same number.
function phoneDigits(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('91') && d.length > 10) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d;
}

const TITLE_KEYWORDS = [
  'ceo', 'cto', 'cfo', 'coo', 'cmo', 'vp', 'director', 'manager', 'engineer',
  'developer', 'consultant', 'president', 'founder', 'co-founder', 'head',
  'lead', 'officer', 'coach', 'architect', 'analyst', 'specialist', 'advisor',
  'partner', 'associate', 'owner', 'principal', 'evangelist', 'strategist',
  'designer', 'scientist', 'administrator', 'executive', 'supervisor', 'agile',
];

const COMPANY_HINTS = [
  'inc', 'llc', 'ltd', 'limited', 'corp', 'gmbh', 'pvt', 'co.', 'company',
  'technologies', 'solutions', 'systems', 'labs', 'group', 'consulting',
  'services', 'studio', 'ventures', 'partners', 'enterprises',
  'institute', 'university', 'laboratory', 'academy', 'foundation',
  'college', 'school', 'centre', 'center', 'association', 'society',
  'bank', 'insurance', 'finance', 'capital', 'hospital', 'clinic',
  'pharma', 'motors', 'industries', 'exports', 'imports', 'trading',
  'hotel', 'realty', 'properties', 'builders', 'media', 'productions',
];

// Loose domain match: exact substring, or shares a 4-char prefix AND suffix
// (so "cityjnidnbank" still matches the "cityunionbank" domain when OCR
// garbles the middle of the word).
function domainMatch(compact: string, root: string): boolean {
  if (!root || root.length < 6 || compact.length < 5) return false;
  if (compact.includes(root)) return true;
  // Company text is a substring of the domain, e.g. "mobiles" within
  // "izonmobiles", or "zonmobiles" within "izonmobiles".
  if (compact.length >= 5 && root.includes(compact)) return true;
  return compact.slice(0, 4) === root.slice(0, 4) && compact.slice(-4) === root.slice(-4);
}

// Lines that look like a postal address (routed before company detection).
const ADDRESS_HINTS = [
  'p.o', 'po box', 'p o box', 'campus', 'road', 'street', ' st ', 'avenue',
  'lane', 'nagar', 'block', 'sector', 'floor', 'suite', 'building', 'tower',
  'district', 'kerala', 'karnataka', 'pradesh', 'nadu', 'maharashtra',
  'gujarat', 'delhi', 'mumbai', 'bangalore', 'bengaluru', 'chennai',
];
// Indian 6-digit PIN (e.g. "673 570" or "673570") and US-style ZIP.
const POSTAL_RE = /\b\d{3}\s?\d{3}\b|\b\d{5}(?:-\d{4})?\b/;

function isAddressLine(line: string): boolean {
  const lo = ` ${line.toLowerCase()} `;
  return POSTAL_RE.test(line) || ADDRESS_HINTS.some(h => lo.includes(h));
}

// Social platforms keyed by the domain fragment that identifies them.
const SOCIAL_DOMAINS: Array<{ frag: string; platform: SocialPlatform }> = [
  { frag: 'linkedin.com', platform: 'LinkedIn' },
  { frag: 'twitter.com', platform: 'X' },
  { frag: 'x.com', platform: 'X' },
  { frag: 'instagram.com', platform: 'Instagram' },
  { frag: 'facebook.com', platform: 'Facebook' },
  { frag: 'fb.com', platform: 'Facebook' },
  { frag: 'github.com', platform: 'GitHub' },
  { frag: 'youtube.com', platform: 'YouTube' },
  { frag: 'youtu.be', platform: 'YouTube' },
  { frag: 'wa.me', platform: 'WhatsApp' },
];

function classifySocial(url: string): SocialPlatform | null {
  const lower = url.toLowerCase();
  for (const { frag, platform } of SOCIAL_DOMAINS) {
    if (lower.includes(frag)) return platform;
  }
  return null;
}

// "freeminds.in" -> "freeminds"; used to match a company name to its website.
function domainRoot(url: string): string {
  const cleaned = url.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
  const host = cleaned.split('/')[0];
  const parts = host.split('.');
  return parts.length >= 2 ? parts[parts.length - 2] : parts[0];
}

function isTitleLine(line: string): boolean {
  const words = line.toLowerCase().split(/[\s,/|]+/);
  return TITLE_KEYWORDS.some(k => words.includes(k) || line.toLowerCase().includes(k));
}

// Honorifics stripped from the start of a detected name.
const HONORIFICS = new Set([
  'dr', 'mr', 'mrs', 'ms', 'miss', 'prof', 'mx', 'er', 'sir',
  'capt', 'col', 'rev', 'hon', 'sri', 'smt',
]);

function looksLikeName(line: string): boolean {
  if (/[@\d/]/.test(line)) return false;            // no digits, @, or slashes
  const words = line.split(/\s+/);
  if (words.length < 1 || words.length > 4) return false;
  // Most words start with an uppercase letter
  const capCount = words.filter(w => /^[A-Z]/.test(w)).length;
  return capCount >= Math.ceil(words.length / 2);
}

// Does a name word correspond to the email's local part? Uses token matching
// (john.doe -> [john, doe]) so a company email like "izonmobiles" doesn't match
// the company word "mobiles". For separator-less locals, only a prefix match
// counts (a person's email usually starts with their name).
function nameWordMatchesEmail(word: string, emailLocal: string): boolean {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!emailLocal || w.length < 2) return false;
  const tokens = emailLocal.split(/[._\-+]+/).filter(Boolean);
  if (tokens.includes(w)) return true;
  if (tokens.length === 1 && w.length >= 3 && emailLocal.startsWith(w)) return true;
  return false;
}

function parseLines(lines: string[], rawText: string): Partial<AppContact> {
  const used = new Set<number>();

  // 1. Emails
  const emails: string[] = [];
  lines.forEach((line, i) => {
    const m = line.match(EMAIL_RE);
    if (m) { emails.push(m[0]); used.add(i); }
  });
  // Fallback: search the whole repaired text in case the email landed oddly.
  if (emails.length === 0) {
    const m = repairContactLine(lines.join(' ')).match(EMAIL_RE);
    if (m) emails.push(m[0]);
  }
  const email = emails[0] ?? '';

  // 2. URLs (collect all, then classify into website vs socials)
  const socials: SocialLink[] = [];
  let website = '';
  lines.forEach((line, i) => {
    if (EMAIL_RE.test(line)) return; // emails handled above
    const matches = line.match(new RegExp(URL_RE, 'gi'));
    if (!matches) return;
    matches.forEach(url => {
      if (!isLikelyUrl(url)) return; // skip "A.Jahufar"-style false positives
      const platform = classifySocial(url);
      if (platform) {
        const norm = url.startsWith('http') ? url : `https://${url}`;
        if (!socials.some(s => s.url === norm)) socials.push({ platform, url: norm });
      } else if (!website) {
        website = url;
      }
      used.add(i);
    });
  });

  // 3. Phones — collect ALL numbers (a card often has mobile + office), even
  // when a number shares a line with the email. Strip email/URL tokens first so
  // their digits aren't mistaken for phone numbers, then label each number.
  const phones: PhoneNumber[] = [];
  lines.forEach((line, i) => {
    const cleaned = deGarblePhoneDigits(
      line
        .replace(new RegExp(EMAIL_RE, 'gi'), ' ')
        .replace(new RegExp(URL_RE, 'gi'), ' ')
    );
    const matches = cleaned.match(PHONE_RE_G);
    if (!matches) return;
    let matched = false;
    matches.forEach(num => {
      const digits = phoneDigits(num);
      if (digits.length < 7) return; // too short to be a real phone
      if (phones.some(p => phoneDigits(p.number) === digits)) return; // dedupe
      phones.push({ label: labelPhone(line, num), number: normalizePhone(num) });
      matched = true;
    });
    // A line that yielded a phone is no longer a name/company/address candidate.
    if (matched) used.add(i);
  });

  // Remaining text lines (candidates for name / company / title / address)
  const textLines = lines
    .map((line, i) => ({ line, i }))
    .filter(({ i }) => !used.has(i));

  // 4. Job title — collect ALL title-ish lines, in order, joined.
  // A line containing a title keyword is treated as a title even if it's
  // Title Case (people's names rarely contain role keywords).
  const titleIdx = new Set<number>();
  const titleParts: string[] = [];
  textLines.forEach(({ line, i }) => {
    if (isTitleLine(line)) {
      titleParts.push(line);
      titleIdx.add(i);
    }
  });
  const jobTitle = titleParts.join(', ');

  // 5. Name — prefer a line whose word matches the email local-part.
  const emailLocal = email.split('@')[0]?.toLowerCase() ?? '';
  const nameCandidates = textLines.filter(({ i }) => !titleIdx.has(i));
  let nameIdx = -1;
  let bestNameScore = -1;
  nameCandidates.forEach(({ line, i }) => {
    if (!looksLikeName(line)) return;
    let score = 0;
    const words = line.toLowerCase().split(/\s+/);
    if (words.some(w => nameWordMatchesEmail(w, emailLocal))) score += 5;
    if (words.length >= 2 && words.length <= 3) score += 2;
    if (line.split(/\s+/).every(w => /^[A-Z]/.test(w))) score += 1;
    // earlier lines slightly preferred (names usually near top)
    score += Math.max(0, 3 - i) * 0.1;
    if (score > bestNameScore) { bestNameScore = score; nameIdx = i; }
  });

  let firstName = '';
  let lastName = '';
  if (nameIdx >= 0) {
    let parts = lines[nameIdx].split(/\s+/);
    // Drop a leading honorific ("Dr.", "Mr", "Prof.", etc.) so it doesn't
    // become the first name.
    if (parts.length > 1 && HONORIFICS.has(parts[0].replace(/\.$/, '').toLowerCase())) {
      parts = parts.slice(1);
    }
    firstName = parts[0] ?? '';
    lastName = parts.slice(1).join(' ');
    used.add(nameIdx);
  }

  // 6. Address — detect BEFORE company so a postal line isn't mistaken for it.
  // Prefer keyword/PIN matches; collect contiguous address lines together.
  const addressIdx = new Set<number>();
  const addressParts: string[] = [];
  textLines.forEach(({ line, i }) => {
    if (titleIdx.has(i) || i === nameIdx) return;
    if (isAddressLine(line)) {
      addressParts.push(line);
      addressIdx.add(i);
    }
  });
  const address = addressParts.join(', ');

  // 7. Company — match the website's domain root or the email's domain, then hints.
  const webRoot = website ? domainRoot(website) : '';
  const mailRoot = email ? email.split('@')[1]?.split('.')[0]?.toLowerCase() ?? '' : '';
  const companyCandidates = textLines.filter(
    ({ i }) => !titleIdx.has(i) && i !== nameIdx && !addressIdx.has(i)
  );

  const scoreCompany = (text: string): number => {
    let score = 0;
    const compact = text.toLowerCase().replace(/[^a-z]/g, '');
    if (domainMatch(compact, webRoot)) score += 5;
    if (domainMatch(compact, mailRoot)) score += 4;
    // Match hints as whole words so "inc" doesn't match "Since", etc.
    if (COMPANY_HINTS.some(h => new RegExp(`\\b${h.replace(/\./g, '\\.')}\\b`, 'i').test(text))) score += 3;
    if (!/\d/.test(text)) score += 0.5;
    // Longer org names are more likely the company than a short tagline
    score += Math.min(text.length / 40, 1) * 0.5;
    return score;
  };

  // Consider each candidate line on its own, plus adjacent pairs joined — so a
  // company name split across two lines (a logo like "zON" + "MOBILES") can be
  // recombined when the joined text matches the domain better.
  type CompCand = { text: string; idxs: number[] };
  const compCands: CompCand[] = companyCandidates.map(({ line, i }) => ({ text: line, idxs: [i] }));
  for (let k = 0; k < companyCandidates.length - 1; k++) {
    const a = companyCandidates[k];
    const b = companyCandidates[k + 1];
    if (b.i === a.i + 1) {
      compCands.push({ text: `${a.line} ${b.line}`, idxs: [a.i, b.i] });
    }
  }

  let bestCand: CompCand | null = null;
  let bestCompanyScore = -1;
  compCands.forEach(cand => {
    const score = scoreCompany(cand.text);
    if (score > bestCompanyScore) { bestCompanyScore = score; bestCand = cand; }
  });

  let company = '';
  if (bestCand && bestCompanyScore >= 3) {
    company = (bestCand as CompCand).text;
    (bestCand as CompCand).idxs.forEach(i => used.add(i));
  } else if (companyCandidates.length > 0) {
    company = companyCandidates[0].line;
    used.add(companyCandidates[0].i);
  }

  return { firstName, lastName, company, jobTitle, email, phones, website, address, socials, rawText };
}
