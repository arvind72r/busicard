import * as SQLite from 'expo-sqlite';
import { AppContact, InboxContact, SocialLink, PhoneNumber } from '../types';

let db: SQLite.SQLiteDatabase;

export async function initDatabase() {
  db = await SQLite.openDatabaseAsync('busicard.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      firstName TEXT DEFAULT '',
      lastName TEXT DEFAULT '',
      company TEXT DEFAULT '',
      jobTitle TEXT DEFAULT '',
      email TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      phonesJson TEXT DEFAULT '[]',
      website TEXT DEFAULT '',
      address TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      socialsJson TEXT DEFAULT '[]',
      rawText TEXT DEFAULT '',
      cardImageUri TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inbox (
      id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      senderDeviceName TEXT,
      receivedAt TEXT NOT NULL,
      contactJson TEXT NOT NULL
    );
  `);

  // Migrations: add JSON columns to pre-existing databases
  const cols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(contacts)`);
  if (!cols.some(c => c.name === 'socialsJson')) {
    await db.execAsync(`ALTER TABLE contacts ADD COLUMN socialsJson TEXT DEFAULT '[]'`);
  }
  if (!cols.some(c => c.name === 'phonesJson')) {
    await db.execAsync(`ALTER TABLE contacts ADD COLUMN phonesJson TEXT DEFAULT '[]'`);
    // Backfill: move any single legacy phone value into the new phones array
    await db.execAsync(
      `UPDATE contacts SET phonesJson = '[{"label":"Mobile","number":"' || replace(phone, '"', '') || '"}]'
       WHERE phone IS NOT NULL AND phone != '' AND (phonesJson IS NULL OR phonesJson = '[]')`
    );
  }
}

function parseJsonArray<T>(json: string | null | undefined): T[] {
  if (!json) return [];
  try { return JSON.parse(json) as T[]; } catch { return []; }
}

// Maps a raw DB row (with JSON columns) into a fully-typed AppContact
function rowToContact(row: any): AppContact {
  return {
    ...row,
    socials: parseJsonArray<SocialLink>(row.socialsJson),
    phones: parseJsonArray<PhoneNumber>(row.phonesJson),
  };
}

// Contacts

export async function getAllContacts(): Promise<AppContact[]> {
  const rows = await db.getAllAsync<any>('SELECT * FROM contacts ORDER BY firstName, lastName');
  return rows.map(rowToContact);
}

export async function getContact(id: string): Promise<AppContact | null> {
  const row = await db.getFirstAsync<any>('SELECT * FROM contacts WHERE id = ?', [id]);
  return row ? rowToContact(row) : null;
}

export async function upsertContact(c: AppContact): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO contacts
     (id,firstName,lastName,company,jobTitle,email,phone,phonesJson,website,address,notes,socialsJson,rawText,cardImageUri,createdAt,updatedAt)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [c.id, c.firstName, c.lastName, c.company, c.jobTitle, c.email,
     // Keep legacy `phone` column populated with the primary number for safety
     c.phones?.[0]?.number ?? '', JSON.stringify(c.phones ?? []),
     c.website, c.address, c.notes, JSON.stringify(c.socials ?? []), c.rawText,
     c.cardImageUri ?? null, c.createdAt, c.updatedAt]
  );
}

export async function deleteContact(id: string): Promise<void> {
  await db.runAsync('DELETE FROM contacts WHERE id = ?', [id]);
}

// Inbox

export async function getAllInbox(): Promise<InboxContact[]> {
  const rows = await db.getAllAsync<{ id: string; source: string; senderDeviceName: string | null; receivedAt: string; contactJson: string }>(
    'SELECT * FROM inbox ORDER BY receivedAt DESC'
  );
  return rows.map(r => ({
    id: r.id,
    source: r.source as 'nfc' | 'bluetooth' | 'qr',
    senderDeviceName: r.senderDeviceName ?? undefined,
    receivedAt: r.receivedAt,
    contact: JSON.parse(r.contactJson),
  }));
}

export async function addToInbox(item: InboxContact): Promise<void> {
  await db.runAsync(
    `INSERT INTO inbox (id, source, senderDeviceName, receivedAt, contactJson) VALUES (?,?,?,?,?)`,
    [item.id, item.source, item.senderDeviceName ?? null, item.receivedAt, JSON.stringify(item.contact)]
  );
}

export async function removeFromInbox(id: string): Promise<void> {
  await db.runAsync('DELETE FROM inbox WHERE id = ?', [id]);
}
