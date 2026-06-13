/**
 * Fixture-based tests for the business-card parser.
 *
 * Each fixture holds the RAW OCR text (exactly as the on-device engine produced
 * it, including its quirks) plus the fields we expect to parse out of it. Run
 * with `npm run test:parser`. Add new cards by pasting their "Detected Text"
 * (from the My Card screen) into a new fixture and filling in `expect`.
 *
 * `expect` only lists the fields we assert; phones/socials assert on a subset.
 */
import { parseCardText } from './cardParser';

interface Fixture {
  name: string;
  raw: string;
  expect: {
    firstName?: string;
    lastName?: string;
    company?: string;
    jobTitle?: string;
    email?: string;
    website?: string;
    addressIncludes?: string;       // address should contain this substring
    phones?: Array<{ label: string; number: string }>;
    socialsInclude?: Array<{ platform: string; urlIncludes: string }>;
  };
}

const fixtures: Fixture[] = [
  {
    name: 'freeminds (Arvind) — clean, with LinkedIn',
    raw: [
      'Arvind Ramachandran',
      'Agile Coach',
      'Business Transformation Consultant',
      'freeminds',
      'http://www.freeminds.in',
      '+91 9900156484',
      'arvind@freeminds.in',
      'http://linkedin.com/in/arvind-agile',
    ].join('\n'),
    expect: {
      firstName: 'Arvind',
      lastName: 'Ramachandran',
      company: 'freeminds',
      jobTitle: 'Agile Coach, Business Transformation Consultant',
      email: 'arvind@freeminds.in',
      website: 'http://www.freeminds.in',
      socialsInclude: [{ platform: 'LinkedIn', urlIncludes: 'linkedin.com/in/arvind-agile' }],
    },
  },
  {
    name: 'freeminds — OCR splits "linkedin" and adds TLD spaces',
    raw: [
      'freeminds',
      'http://www.freeminds. in',
      'Arvind Ramachandran',
      'Agile Coach',
      'Business Transformation Consultant',
      '+91 9900156484',
      'arvind@freeminds. in',
      'http://linke din.com/in/arvind-agile',
    ].join('\n'),
    expect: {
      firstName: 'Arvind',
      lastName: 'Ramachandran',
      email: 'arvind@freeminds.in',
      website: 'http://www.freeminds.in',
      socialsInclude: [{ platform: 'LinkedIn', urlIncludes: 'linkedin.com/in/arvind-agile' }],
    },
  },
  {
    name: 'IIMK LIVE (Lijo) — garbled phone + "*" for "+"',
    raw: [
      'Lijo P Jose',
      'General Manager',
      '*91 9895233311',
      'IIM KOZHIKODE',
      'LIVE, Indian Institute of Management Kozhikode',
      'IIMK Campus P.O, Kozhikode 673 570, Kerala',
      '+ 91 495 28og669 | lijo@iimklive.org',
    ].join('\n'),
    expect: {
      firstName: 'Lijo',
      lastName: 'P Jose',
      company: 'LIVE, Indian Institute of Management Kozhikode',
      jobTitle: 'General Manager',
      email: 'lijo@iimklive.org',
      addressIncludes: 'Kozhikode 673 570',
      phones: [
        { label: 'Mobile', number: '+91 9895233311' },
        { label: 'Work', number: '+914952809669' },
      ],
    },
  },
  {
    name: 'City Union Bank (Vinoth) — "UNION" misread as "JNIDN"',
    raw: [
      'VINOTH',
      'Senior Branch Manager',
      'Mob : 9362910347',
      'CUB',
      'Trust and Excellence',
      'SINCE 1904',
      'CITY JNIDN BANK',
      'DOOR NO. 3, SOUTH OTHAVADAI STREET',
      'TIRUVANNAMALAI - 606 601.',
      'Phone : 04175-223456',
      'E-mail : vinoth.v@cityunionbank.in',
      'Website : www.cityunionbank.com',
    ].join('\n'),
    expect: {
      firstName: 'VINOTH',
      company: 'CITY JNIDN BANK',
      jobTitle: 'Senior Branch Manager',
      email: 'vinoth.v@cityunionbank.in',
      website: 'www.cityunionbank.com',
      addressIncludes: 'OTHAVADAI STREET',
      phones: [
        { label: 'Mobile', number: '9362910347' },
        { label: 'Work', number: '04175-223456' },
      ],
    },
  },
  {
    name: 'iZON Mobiles (Jahufar) — clean (upright) OCR',
    raw: [
      'IZON',
      'MOBILES',
      'A.Jahufar Sadiq',
      'M: 7299934445',
      'P: 044-48522121',
      'email : izonmobiles@gmail.com',
      'www.izonmobiles.com',
      'Old No - 17B, New No - 53A,',
      'Duraisamy Road, Vadapalani,',
      'Chennai - 600026.',
    ].join('\n'),
    expect: {
      email: 'izonmobiles@gmail.com',
      website: 'www.izonmobiles.com',
      addressIncludes: 'Duraisamy Road',
      phones: [
        { label: 'Mobile', number: '7299934445' },
        { label: 'Work', number: '044-48522121' },
      ],
    },
  },
  // ── Cards sourced from real-world examples online (US formats, taglines,
  //    honorifics, "Founder & CEO" titles) — blog.lipsumhub.com/business-card-text-examples
  {
    name: 'Online: Entrepreneur with tagline',
    raw: [
      'John Doe',
      'Founder & CEO',
      'Doe Innovations',
      'Phone: (123) 456-7890',
      'Email: john.doe@doeinnovations.com',
      'www.doeinnovations.com',
      '"Innovating Tomorrow, Today"',
    ].join('\n'),
    expect: {
      firstName: 'John',
      lastName: 'Doe',
      company: 'Doe Innovations',
      jobTitle: 'Founder & CEO',
      email: 'john.doe@doeinnovations.com',
      website: 'www.doeinnovations.com',
    },
  },
  {
    name: 'Online: Corporate, title with comma',
    raw: [
      'John Doe',
      'Senior Vice President, Marketing',
      'XYZ Corporation',
      'Phone: (123) 456-7890',
      'Email: john.doe@xyzcorp.com',
      'www.xyzcorp.com',
      '"Driving Growth Through Innovation"',
    ].join('\n'),
    expect: {
      firstName: 'John',
      lastName: 'Doe',
      company: 'XYZ Corporation',
      jobTitle: 'Senior Vice President, Marketing',
      email: 'john.doe@xyzcorp.com',
      website: 'www.xyzcorp.com',
    },
  },
  {
    name: 'Online: Tech developer',
    raw: [
      'John Smith',
      'Senior Software Developer',
      'TechWare Solutions',
      'Phone: (123) 456-7890',
      'Email: john.smith@techware.com',
      'www.techware.com',
      '"Building Tomorrow\'s Software Today"',
    ].join('\n'),
    expect: {
      firstName: 'John',
      lastName: 'Smith',
      company: 'TechWare Solutions',
      jobTitle: 'Senior Software Developer',
      email: 'john.smith@techware.com',
      website: 'www.techware.com',
    },
  },
  {
    name: 'Online: Hotel GM',
    raw: [
      'Michael Stevens',
      'General Manager',
      'Grandview Hotel',
      'Phone: (123) 456-7890',
      'Email: m.stevens@grandviewhotel.com',
      'www.grandviewhotel.com',
      '"Your Home Away from Home"',
    ].join('\n'),
    expect: {
      firstName: 'Michael',
      lastName: 'Stevens',
      company: 'Grandview Hotel',
      jobTitle: 'General Manager',
      email: 'm.stevens@grandviewhotel.com',
      website: 'www.grandviewhotel.com',
    },
  },
  {
    name: 'iZON Mobiles — company email, logo split across two lines',
    raw: [
      'zON',
      'MOBILES',
      'A.Jahufar Sadiq',
      'M: 7299934445',
      'P: 044-48522121',
      'email : izonmobiles@gmail.com',
      'www.izonmobiles.com',
      'Old No - 17B, New No - 53A,',
      'Duraisamy Road, Vadapalani,',
      'Chennai - 600026.',
    ].join('\n'),
    expect: {
      firstName: 'A.Jahufar',
      lastName: 'Sadiq',
      company: 'zON MOBILES',
      email: 'izonmobiles@gmail.com',
      website: 'www.izonmobiles.com',
      addressIncludes: 'Duraisamy Road',
      phones: [
        { label: 'Mobile', number: '7299934445' },
        { label: 'Work', number: '044-48522121' },
      ],
    },
  },
  {
    name: 'Online: Doctor with honorific, no company',
    raw: [
      'Dr. Emily Carter',
      'Board-Certified Family Physician',
      'Phone: (123) 456-7890',
      'Email: dr.carter@healthclinic.com',
      'www.healthclinic.com',
      '"Caring for You and Your Family\'s Health"',
    ].join('\n'),
    expect: {
      firstName: 'Emily',
      lastName: 'Carter',
      email: 'dr.carter@healthclinic.com',
      website: 'www.healthclinic.com',
    },
  },
];

// ── Tiny assertion runner (no test framework needed) ─────────────────────────
let passed = 0;
let failed = 0;
const failures: string[] = [];

function check(fixtureName: string, field: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { passed++; }
  else {
    failed++;
    failures.push(`  ✗ [${fixtureName}] ${field}\n      expected: ${JSON.stringify(expected)}\n      actual:   ${JSON.stringify(actual)}`);
  }
}

for (const fx of fixtures) {
  const r = parseCardText(fx.raw);
  const e = fx.expect;
  if (e.firstName !== undefined) check(fx.name, 'firstName', r.firstName, e.firstName);
  if (e.lastName !== undefined) check(fx.name, 'lastName', r.lastName, e.lastName);
  if (e.company !== undefined) check(fx.name, 'company', r.company, e.company);
  if (e.jobTitle !== undefined) check(fx.name, 'jobTitle', r.jobTitle, e.jobTitle);
  if (e.email !== undefined) check(fx.name, 'email', r.email, e.email);
  if (e.website !== undefined) check(fx.name, 'website', r.website, e.website);
  if (e.addressIncludes !== undefined) {
    check(fx.name, 'address~', (r.address ?? '').includes(e.addressIncludes), true);
  }
  if (e.phones !== undefined) {
    check(fx.name, 'phones', (r.phones ?? []).map(p => ({ label: p.label, number: p.number })), e.phones);
  }
  if (e.socialsInclude !== undefined) {
    for (const s of e.socialsInclude) {
      const found = (r.socials ?? []).some(x => x.platform === s.platform && x.url.includes(s.urlIncludes));
      check(fx.name, `social ${s.platform}`, found, true);
    }
  }
}

console.log(`\nCard parser tests: ${passed} passed, ${failed} failed\n`);
if (failures.length) {
  console.log(failures.join('\n\n'));
  process.exit(1);
} else {
  console.log('All fixtures pass ✅\n');
}
