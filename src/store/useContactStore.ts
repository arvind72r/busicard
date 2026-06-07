import { create } from 'zustand';
import { AppContact, InboxContact } from '../types';
import * as DB from '../db/database';

interface ContactStore {
  contacts: AppContact[];
  inbox: InboxContact[];
  myCard: AppContact | null;

  loadContacts: () => Promise<void>;
  loadInbox: () => Promise<void>;
  saveContact: (c: AppContact) => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  addToInbox: (item: InboxContact) => Promise<void>;
  removeFromInbox: (id: string) => Promise<void>;
  setMyCard: (c: AppContact) => void;
}

export const useContactStore = create<ContactStore>((set, get) => ({
  contacts: [],
  inbox: [],
  myCard: null,

  loadContacts: async () => {
    const contacts = await DB.getAllContacts();
    set({ contacts });
  },

  loadInbox: async () => {
    const inbox = await DB.getAllInbox();
    set({ inbox });
  },

  saveContact: async (c) => {
    await DB.upsertContact(c);
    await get().loadContacts();
  },

  deleteContact: async (id) => {
    await DB.deleteContact(id);
    set(s => ({ contacts: s.contacts.filter(c => c.id !== id) }));
  },

  addToInbox: async (item) => {
    await DB.addToInbox(item);
    set(s => ({ inbox: [item, ...s.inbox] }));
  },

  removeFromInbox: async (id) => {
    await DB.removeFromInbox(id);
    set(s => ({ inbox: s.inbox.filter(i => i.id !== id) }));
  },

  setMyCard: (c) => set({ myCard: c }),
}));
