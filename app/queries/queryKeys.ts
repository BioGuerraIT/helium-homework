export const qk = {
  components: ['components'] as const,
  component: (id: string) => ['components', id] as const,
  messagesForComponent: (componentId: string) => ['messages', componentId] as const,
  versionsForComponent: (componentId: string) => ['versions', componentId] as const,
};


