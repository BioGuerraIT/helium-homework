"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ComponentEntry } from '../lib/database';
import { qk } from './queryKeys';
import {
  listComponents,
  fetchComponent,
  createComponentRecord,
  updateComponentRecord,
  deleteComponentRecord,
  listComponentVersions,
  createVersionSnapshot,
  restoreToVersion,
} from '../services/components';

// Read: all components (stale for 1 min; cache forever until invalidated)
export function useComponentsQuery() {
  return useQuery({
    queryKey: qk.components,
    queryFn: listComponents,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

// Read: single component (selective fetch)
export function useComponentQuery(id: string | null) {
  return useQuery({
    queryKey: id ? qk.component(id) : ['components', 'nil'],
    enabled: !!id,
    queryFn: () => fetchComponent(id!),
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

// Mutations
export function useCreateComponentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: Omit<ComponentEntry, 'created_at' | 'updated_at'>) => createComponentRecord(entry),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.components });
    },
    onError: (e) => {
      console.error('Failed to create component', e);
    },
  });
}

export function useUpdateComponentMutation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (fields: Partial<Pick<ComponentEntry, 'name' | 'code'>>) => updateComponentRecord(id, fields),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.components }),
        qc.invalidateQueries({ queryKey: qk.component(id) }),
      ]);
    },
    onError: (e) => {
      console.error('Failed to update component', e);
    },
  });
}

export function useDeleteComponentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteComponentRecord(id),
    onSuccess: async (_data, id) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.components }),
        qc.removeQueries({ queryKey: qk.component(id) }),
        qc.removeQueries({ queryKey: qk.messagesForComponent(id) }),
        qc.removeQueries({ queryKey: qk.versionsForComponent(id) }),
      ]);
    },
    onError: (e) => {
      console.error('Failed to delete component', e);
    },
  });
}

// Versions
export function useVersionsQuery(componentId: string | null) {
  return useQuery({
    queryKey: componentId ? qk.versionsForComponent(componentId) : ['versions', 'nil'],
    enabled: !!componentId,
    queryFn: () => listComponentVersions(componentId!),
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useCreateVersionSnapshotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createVersionSnapshot,
    onSuccess: async (_d, payload) => {
      await qc.invalidateQueries({ queryKey: qk.versionsForComponent(payload.component_id) });
    },
    onError: (e) => {
      console.error('Failed to create version snapshot', e);
    },
  });
}

export function useRestoreToVersionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ componentId, versionId }: { componentId: string; versionId: string }) =>
      restoreToVersion(componentId, versionId),
    onSuccess: async (_d, { componentId }) => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: qk.component(componentId) }),
        qc.invalidateQueries({ queryKey: qk.components }),
      ]);
    },
    onError: (e) => {
      console.error('Failed to restore version', e);
    },
  });
}


