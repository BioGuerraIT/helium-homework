'use client';

import { useEffect, useRef, useState } from 'react';

interface NewComponentModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (name: string) => void;
}

export default function NewComponentModal({ open, onClose, onConfirm }: NewComponentModalProps) {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setName('');
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  if (!open) return null;

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl p-0 overflow-hidden">
        <div className="px-6 py-5 bg-gradient-to-r from-blue-600 to-indigo-600">
          <h3 className="text-lg font-semibold text-white">New Component</h3>
          <p className="text-sm text-blue-100 mt-1">Name your component to start a new session.</p>
        </div>
        <div className="px-6 py-5">
          <label className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Name</label>
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. PricingCard, Navbar, UserAvatar"
            className="w-full px-3 py-2 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="px-6 py-4 bg-gray-50 dark:bg-gray-800 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-900">Cancel</button>
          <button onClick={submit} disabled={!name.trim()} className="px-3 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed">Create</button>
        </div>
      </div>
    </div>
  );
}


