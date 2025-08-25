"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MessageEntry } from '../lib/database';
import { qk } from './queryKeys';
import { listMessagesForComponent, createMessageRecord } from '../services/messages';

export function useMessagesForComponent(componentId: string | null) {
  return useQuery({
    queryKey: componentId ? qk.messagesForComponent(componentId) : ['messages', 'nil'],
    enabled: !!componentId,
    queryFn: () => listMessagesForComponent(componentId!),
    staleTime: 0,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useCreateMessageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entry: Omit<MessageEntry, 'created_at'>) => createMessageRecord(entry),
    onSuccess: async (_data, entry) => {
      await qc.invalidateQueries({ queryKey: qk.messagesForComponent(entry.component_id) });
    },
    onError: (e) => {
      console.error('Failed to create message', e);
    },
  });
}


