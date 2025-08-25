"use client";

import { create } from 'zustand';
import type { MessageEntry } from '../lib/database';
import { qk } from '../queries/queryKeys';
import { getQueryClient } from '../services/queryClient';
import { listMessagesForComponent, createMessageRecord } from '../services/messages';

type MessagesState = {
  byComponent: Record<string, MessageEntry[]>;
  fetchForComponent: (componentId: string) => Promise<void>;
  append: (entry: Omit<MessageEntry, 'created_at'>) => Promise<void>;
};

export const useMessagesStore = create<MessagesState>((set, get) => ({
  byComponent: {},

  fetchForComponent: async (componentId: string) => {
    const qc = getQueryClient();
    const list = await qc.fetchQuery({ queryKey: qk.messagesForComponent(componentId), queryFn: () => listMessagesForComponent(componentId) });
    set((s) => ({ byComponent: { ...s.byComponent, [componentId]: list } }));
  },

  append: async (entry) => {
    await createMessageRecord(entry);
    await get().fetchForComponent(entry.component_id);
  },
}));


