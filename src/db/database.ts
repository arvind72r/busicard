import * as SQLite from 'expo-sqlite';
import { AppContact, InboxContact } from '../types';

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
      website TEXT DEFAULT '',
      address TEXT DEFAULT '',
      notes TEXT DEFAULT '',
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
}

// Contacts

export async function getAllContacts(): Promise<AppContact[]> {
  return db.getAllAsync<AppContact>('SELECT * FROM contacts ORDER BY firstName, lastName');
}

export async function getContact(id: string): Promise<AppContact | null> {
  return db.getFirstAsync<AppContact>('SELECT * FROM contacts WHERE id = ?', [id]);
}

export async function upsertContact(c: AppContact): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO contacts
     (id,firstName,lastName,company,jobTitle,email,phone,website,address,notes,rawText,cardImageUri,createdAt,updatedAt)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [c.id, c.firstName, c.lastName, c.company, c.jobTitle, c.email, c.phone,
     c.website, c.address, c.notes, c.rawText, c.cardImageUri ?? null, c.createdAt, c.updatedAt]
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
    source: r.source as 'nfc' | 'bluetooth',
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
