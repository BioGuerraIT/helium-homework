'use client';

import { useChat } from '@ai-sdk/react';
import ComponentPreview from '@/app/components/ComponentPreview';
import ComponentList from './ComponentList';
import NewComponentModal from './NewComponentModal';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useComponentsStore } from '../stores/componentsStore';
import { useMessagesStore } from '../stores/messagesStore';
import { createVersionSnapshot } from '../services/components';

export default function Editor() {
  const [input, setInput] = useState('');
  const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

  const ensureDefaultExport = (source: string): string => {
    let code = source || '';
    if (/export\s+default\s+/m.test(code)) return code;

    // Try to convert `export function Name` -> `export default function Name`
    if (/export\s+function\s+\w+\s*\(/m.test(code)) {
      return code.replace(/export\s+function\s+(\w+)\s*\(/m, 'export default function $1(');
    }

    // If there's an exported const component, append default export
    const exportConstMatch = code.match(/export\s+const\s+(\w+)\s*=\s*\(/m);
    if (exportConstMatch) {
      return code + `\nexport default ${exportConstMatch[1]};`;
    }

    // Plain function component
    const funcMatches = [...code.matchAll(/\bfunction\s+(\w+)\s*\(/g)];
    if (funcMatches.length > 0) {
      const name = funcMatches[funcMatches.length - 1][1];
      return code.replace(new RegExp(`\\bfunction\\s+${name}\\s*\\(`), `export default function ${name}(`);
    }

    // Arrow function component const Name = (props) => ...
    const constMatches = [...code.matchAll(/\bconst\s+(\w+)\s*=\s*\(/g)];
    if (constMatches.length > 0) {
      const name = constMatches[constMatches.length - 1][1];
      return code + `\nexport default ${name};`;
    }

    // Last resort: provide a no-op default to avoid preview crash
    return `${code}\nexport default function Component(){ return null }`;
  };

  const extractLastCodeBlock = (text: string): string | null => {
    if (!text) return null;
    const fenceRegex = /```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```\s*/g;
    const matches = [...text.matchAll(fenceRegex)];
    if (matches.length === 0) return null;
    const candidates = matches.map((m) => (m[1] || '').trim());
    const looksReact = (code: string) => /export\s+default|return\s*\(|<\w+[\s>]/.test(code);
    const filtered = candidates.filter(looksReact);
    const chosen = (filtered.length > 0 ? filtered : candidates)[candidates.length - 1];
    return chosen || null;
  };

  const handleAssistantFinish = async (msg: any) => {
    if (!selectedId) return;
    // Get full assistant text
    const text = typeof msg?.content === 'string'
      ? msg.content
      : Array.isArray(msg?.parts)
        ? msg.parts.map((p: any) => p?.text ?? '').join('')
        : '';

    const assistantId = genId();
    await appendMessage({ id: assistantId, component_id: selectedId, role: 'assistant', content: text });
    console.log('[Editor] assistant finished, message length', text.length);

    // Extract last code block and snapshot
    const componentCode = extractLastCodeBlock(text);
    if (componentCode) {
      console.log('[Editor] extracted code block length', componentCode.length);
      if (
        componentCode.includes('export default') ||
        componentCode.includes('function') ||
        componentCode.includes('const')
      ) {
        const versionId = genId();
        createVersionSnapshot({ id: versionId, component_id: selectedId, message_id: assistantId, code: componentCode })
          .catch((e) => console.error('Failed to create version snapshot', e));
        await updateComponent(selectedId, { code: componentCode });
        setCurrentComponent(ensureDefaultExport(componentCode));
        console.log('[Editor] preview updated');
      }
    }
  };

  const { messages, sendMessage } = useChat({ onFinish: handleAssistantFinish });
  const [currentComponent, setCurrentComponent] = useState<string>('');
  const lastProcessedAssistantIdRef = useRef<string | null>(null);
  const streamIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const STREAM_IDLE_MS = 1000;

  const fetchAll = useComponentsStore((s) => s.fetchAll);
  const byId = useComponentsStore((s) => s.byId);
  const allIds = useComponentsStore((s) => s.allIds);
  const components = useMemo(() => allIds.map((id) => byId[id]).filter(Boolean), [allIds, byId]);
  const selectedId = useComponentsStore((s) => s.selectedId);
  const select = useComponentsStore((s) => s.select);
  const create = useComponentsStore((s) => s.create);
  const remove = useComponentsStore((s) => s.remove);
  const updateComponent = useComponentsStore((s) => s.update);

  const fetchMessages = useMessagesStore((s) => s.fetchForComponent);
  const appendMessage = useMessagesStore((s) => s.append);
  const messagesByComponent = useMessagesStore((s) => s.byComponent);
  const persistedMessages = useMemo(
    () => (selectedId ? (messagesByComponent[selectedId] || []) : []),
    [messagesByComponent, selectedId]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (selectedId) {
      fetchMessages(selectedId);
    }
  }, [selectedId, fetchMessages]);

  const [openNewModal, setOpenNewModal] = useState(false);
  const handleNewComponent = async (name?: string) => {
    if (!name) { setOpenNewModal(true); return; }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
    await create({ id, name, code: '' });
    select(id);
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    if (input.trim()) {
      // Persist user message immediately
      const userId = genId();
      appendMessage({ id: userId, component_id: selectedId, role: 'user', content: input });

      sendMessage({ 
        text: `${input}` 
      });
      setInput('');
    }
  };

  // streaming UI still renders via messages; persistence handled in onFinish
  // Fallback: if onFinish does not fire, detect the latest assistant message and update preview
  useEffect(() => {
    if (!selectedId || messages.length === 0) return;
    const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
    if (!lastAssistant) return;
    if (streamIdleTimerRef.current) clearTimeout(streamIdleTimerRef.current);
    streamIdleTimerRef.current = setTimeout(() => {
      const text = typeof (lastAssistant as any)?.content === 'string'
        ? (lastAssistant as any).content
        : Array.isArray((lastAssistant as any)?.parts)
          ? (lastAssistant as any).parts.map((p: any) => p?.text ?? '').join('')
          : '';
      if (!text) return;

      // Only process once per assistant message id after we've observed some idle time
      if (lastAssistant.id === lastProcessedAssistantIdRef.current) return;
      console.log('[Editor] assistant stream idle, length', text.length);

      const componentCode = extractLastCodeBlock(text);
      if (!componentCode) return;
      if (
        componentCode.includes('export default') ||
        componentCode.includes('function') ||
        componentCode.includes('const')
      ) {
        lastProcessedAssistantIdRef.current = lastAssistant.id as string;
        updateComponent(selectedId, { code: componentCode }).catch(() => {});
        setCurrentComponent(ensureDefaultExport(componentCode));
        console.log('[Editor] preview updated via stream idle parse');
      }
    }, STREAM_IDLE_MS);
  }, [messages, selectedId, updateComponent]);

  const hasComponents = components.length > 0;

  return (
    <div className="flex h-full">
      {/* Left rail: component selector */}
      <div className="w-64 border-r border-gray-200 dark:border-gray-800 flex-shrink-0">
        <ComponentList
          items={components}
          selectedId={selectedId}
          onSelect={(id) => select(id)}
          onAddClick={() => setOpenNewModal(true)}
          onDelete={(id) => remove(id)}
        />
      </div>

      {/* Main area */}
      {!hasComponents ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="max-w-md text-center">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Create your first component</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Start a session by creating a component. You can iterate with the chat to refine it and preview changes live.</p>
            <button onClick={() => setOpenNewModal(true)} className="px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700">New Component</button>
          </div>
        </div>
      ) : !selectedId ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="max-w-md text-center">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Select a component</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">Choose a component from the list to start chatting and previewing.</p>
          </div>
        </div>
      ) : (
        <>
          {/* Chat Section */}
          <div className="w-1/2 flex flex-col relative">
        {/* Scrollable Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 pb-32">
          <div className="max-w-2xl mx-auto">
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                React Component Creator
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Describe the React component you want to create, and I&apos;ll build it for you with a live preview. (Beta - may take a tries to get a successful preview.)
              </p>
            </div>
            
            {messages.length === 0 && (
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6 mb-6">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Try these examples:</h3>
                <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                  <div>• &quot;Create a modern button component with hover effects&quot;</div>
                  <div>• &quot;Build a user profile card with avatar and social links&quot;</div>
                  <div>• &quot;Make a responsive navigation menu&quot;</div>
                  <div>• &quot;Design a pricing card component&quot;</div>
                </div>
              </div>
            )}
            
            {/* Persisted history */}
            {persistedMessages.map((m) => (
              <div key={m.id} className="mb-6">
                <div className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-3xl rounded-lg px-4 py-3 ${
                    m.role === 'user'
                      ? 'bg-blue-500 text-white ml-12'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white mr-12'
                  }`}>
                    <div className="text-sm font-medium mb-1">
                      {m.role === 'user' ? 'You' : 'AI Assistant'}
                    </div>
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                </div>
              </div>
            ))}

            {/* Current turn (streaming) – render assistant only to avoid duplicate user bubbles */}
            {messages.filter((m) => m.role === 'assistant').map(message => (
              <div key={message.id} className="mb-6">
                <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-3xl rounded-lg px-4 py-3 ${
                    message.role === 'user' 
                      ? 'bg-blue-500 text-white ml-12' 
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white mr-12'
                  }`}>
                    <div className="text-sm font-medium mb-1">
                      {message.role === 'user' ? 'You' : 'AI Assistant'}
                    </div>
                    {message.parts.map((part, i) => {
                      switch (part.type) {
                        case 'text':
                          return (
                            <div key={`${message.id}-${i}`} className="whitespace-pre-wrap">
                              {part.text}
                            </div>
                          );
                      }
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        {/* Fixed Chat Input */}
        <div className="absolute bottom-0 left-0 right-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-6">
          <div className="max-w-2xl mx-auto">
            <form onSubmit={handleSubmit}>
              <div className="relative flex items-end bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl shadow-lg hover:shadow-xl transition-shadow duration-200">
                <textarea
                  className="flex-1 px-6 py-4 bg-transparent text-lg placeholder-zinc-500 dark:placeholder-zinc-400 focus:outline-none resize-none min-h-[56px] max-h-32 overflow-y-auto"
                  value={input}
                  placeholder="Describe the React component you want to create..."
                  onChange={e => setInput(e.currentTarget.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                  rows={1}
                  style={{
                    height: 'auto',
                    minHeight: '56px',
                  }}
                  onInput={e => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = Math.min(target.scrollHeight, 128) + 'px';
                  }}
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="mr-2 mb-2 p-3 bg-blue-500 hover:bg-blue-600 disabled:bg-zinc-300 dark:disabled:bg-zinc-600 text-white rounded-xl transition-colors duration-200 disabled:cursor-not-allowed"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m22 2-7 20-4-9-9-4Z"/>
                    <path d="M22 2 11 13"/>
                  </svg>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

          {/* Preview Section */}
          <div className="w-1/2 border-l border-gray-200 dark:border-gray-700">
            <ComponentPreview componentCode={currentComponent} />
          </div>
        </>
      )}

      <NewComponentModal
        open={openNewModal}
        onClose={() => setOpenNewModal(false)}
        onConfirm={(name) => handleNewComponent(name)}
      />
    </div>
  );
}