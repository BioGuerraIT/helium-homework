"use client";

import { create } from 'zustand';
import type { ComponentEntry } from '../lib/database';
import { qk } from '../queries/queryKeys';
import { getQueryClient } from '../services/queryClient';
import {
  listComponents,
  createComponentRecord,
  updateComponentRecord,
  deleteComponentRecord,
  listComponentVersions,
  restoreToVersion,
} from '../services/components';

type ComponentsState = {
  byId: Record<string, ComponentEntry>;
  allIds: string[];
  selectedId: string | null;

  // actions
  select: (id: string | null) => void;
  fetchAll: () => Promise<void>;
  create: (payload: { id: string; name: string; code?: string }) => Promise<void>;
  update: (id: string, fields: Partial<Pick<ComponentEntry, 'name' | 'code'>>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  listVersions: (componentId: string) => Promise<Awaited<ReturnType<typeof listComponentVersions>>>;
  restoreVersion: (componentId: string, versionId: string) => Promise<void>;
};

export const useComponentsStore = create<ComponentsState>((set, get) => ({
  byId: {},
  allIds: [],
  selectedId: null,

  select: (id) => set({ selectedId: id }),

  fetchAll: async () => {
    const qc = getQueryClient();
    const list = await qc.fetchQuery({ queryKey: qk.components, queryFn: listComponents });
    set({ byId: Object.fromEntries(list.map((c: ComponentEntry) => [c.id, c])), allIds: list.map((c: ComponentEntry) => c.id) });
  },

  create: async ({ id, name, code = '' }) => {
    await createComponentRecord({ id, name, code });
    // refresh cache and local store
    await get().fetchAll();
  },

  update: async (id, fields) => {
    await updateComponentRecord(id, fields);
    await get().fetchAll();
  },

  remove: async (id) => {
    await deleteComponentRecord(id);
    const state = get();
    if (state.selectedId === id) set({ selectedId: null });
    await state.fetchAll();
  },

  listVersions: async (componentId) => {
    return listComponentVersions(componentId);
  },

  restoreVersion: async (componentId, versionId) => {
    await restoreToVersion(componentId, versionId);
    await get().fetchAll();
  },
}));


