import {
  type MessageEntry,
  getMessagesByComponent,
  createMessage,
} from '../lib/database';

export const listMessagesForComponent = async (componentId: string): Promise<MessageEntry[]> => {
  return getMessagesByComponent(componentId);
};

export const createMessageRecord = async (
  entry: Omit<MessageEntry, 'created_at'>,
): Promise<void> => {
  return createMessage(entry);
};


