'use client';

type Item = { id: string; name: string; updated_at?: string };

interface Props {
  items: Item[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddClick: () => void;
  onDelete: (id: string) => void;
}

export default function ComponentList({ items, selectedId, onSelect, onAddClick, onDelete }: Props) {
  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800">
      <div className="p-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Components</h2>
        <button
          onClick={onAddClick}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md bg-blue-600 text-white hover:bg-blue-700"
        >
          New
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {items.length === 0 ? (
          <div className="h-full flex items-center justify-center text-gray-500 text-sm px-3 text-center">
            No components yet. Click New to create your first one.
          </div>
        ) : (
          items.map((c) => {
            const selected = c.id === selectedId;
            return (
              <div
                key={c.id}
                onClick={() => onSelect(c.id)}
                className={`group flex items-center justify-between px-3 py-2 rounded-md border text-sm cursor-pointer transition ${
                  selected
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300'
                    : 'border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800'
                }`}
              >
                <div className="min-w-0">
                  <div className={`truncate font-medium ${selected ? '' : 'text-gray-900 dark:text-gray-100'}`}>{c.name}</div>
                  {c.updated_at && (
                    <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{new Date(c.updated_at).toLocaleString()}</div>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm('Delete this component?')) onDelete(c.id);
                  }}
                  className={`p-2 rounded hover:bg-red-50 dark:hover:bg-red-900/20 ${selected ? 'text-red-600' : 'text-gray-400 hover:text-red-600'}`}
                  aria-label="Delete component"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}


