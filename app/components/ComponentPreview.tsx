'use client';

import { useEffect, useState } from 'react';
import { SandpackProvider, SandpackPreview } from '@codesandbox/sandpack-react';
import LocaleSelector from './LocaleSelector';
import { getTranslations as loadDbTranslations } from '../lib/translations';

export interface ComponentPreviewProps {
  componentCode: string;
}

export default function ComponentPreview({ componentCode }: ComponentPreviewProps) {
  const [processedCode, setProcessedCode] = useState<string>('');
  const [currentLocale, setCurrentLocale] = useState<string>('en');
  const [i18nMap, setI18nMap] = useState<Record<string, string>>({});
  const [bundlerStatus, setBundlerStatus] = useState<'unknown' | 'iframe-missing' | 'waiting' | 'ready'>('unknown');

  useEffect(() => {
    if (!componentCode.trim()) {
      setProcessedCode('');
      console.log('[Preview] componentCode empty');
      return;
    }

    let code = componentCode.trim();
    if (code) {
      if (!code.includes('import React') && !code.includes('import * as React')) {
        code = `import React from 'react';\n${code}`;
      }

      const needsHooks: string[] = [];
      if (code.includes('useState') && !code.includes('{ useState')) needsHooks.push('useState');
      if (code.includes('useEffect') && !code.includes('{ useEffect')) needsHooks.push('useEffect');
      if (needsHooks.length > 0) {
        code = code.replace(
          `import React from 'react';`,
          `import React, { ${needsHooks.join(', ')} } from 'react';`
        );
      }
    }

    console.log('[Preview] processedCode length', code.length);
    setProcessedCode(code);
  }, [componentCode]);

  useEffect(() => {
    let mounted = true;
    const fetchTranslations = async () => {
      try {
        const map = await loadDbTranslations(currentLocale);
        if (mounted) {
          setI18nMap(map);
          console.log('[Preview] translations loaded', currentLocale, Object.keys(map || {}).length);
        }
      } catch (e) {
        console.error('[Preview] translations load failed', e);
      }
    };
    fetchTranslations();
    const onMsg = (e: MessageEvent) => {
      if (e.data?.type === 'LOCALIZATION_DB_CHANGED') fetchTranslations();
      if (typeof e.data?.type === 'string' && e.origin.includes('codesandbox.io')) {
        console.log('[Preview] message from sandpack', e.data?.type);
        if (['ready', 'success', 'done', 'state', 'test'].includes(e.data?.type)) {
          setBundlerStatus('ready');
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => { mounted = false; window.removeEventListener('message', onMsg); };
  }, [currentLocale]);

  useEffect(() => {
    const iframe = document.querySelector('iframe[title="Sandpack Preview"]') as HTMLIFrameElement | null;
    if (!iframe) {
      if (bundlerStatus !== 'iframe-missing') {
        setBundlerStatus('iframe-missing');
        console.warn('[Preview] sandpack iframe not found');
      }
      return;
    }
    if (bundlerStatus !== 'waiting' && bundlerStatus !== 'ready') {
      setBundlerStatus('waiting');
    }
    console.log('[Preview] sandpack iframe src', iframe.src || '(not yet)');
  }, [processedCode, currentLocale, bundlerStatus]);

  const displayCode = processedCode || `import React from 'react';\nexport default function EmptyState(){return <div />}`;

  const appCode = `import React from 'react';
import Component from './Component';

export default function App(){
  const demoProps = {
    locale: '${currentLocale}',
    children: 'Click me',
    title: 'Sample Title',
    description: 'This is a sample description',
    price: '$29.99/month',
    features: ['Feature A', 'Feature B', 'Feature C'],
    name: 'User',
    onClick: () => console.log('demo onClick')
  };
  try { return (<div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif' }}><Component {...demoProps} /></div>);} 
  catch (error){ return (<div style={{ padding: 20, color: 'red' }}><h3>Component Error</h3><pre>{String(error)}</pre></div>); }
}`;

  const i18nFile = `
export const currentLocale = '${currentLocale}';
const TRANSLATIONS = ${JSON.stringify(i18nMap || {})};
export function t(key, fallback){ return (TRANSLATIONS?.[key] ?? fallback ?? key); }
`.trim();

  return (
    <div className="h-full flex flex-col">
      <div className="border-b border-gray-200 dark:border-gray-700 p-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Live Preview</h2>
          <LocaleSelector currentLocale={currentLocale} onLocaleChange={setCurrentLocale} />
        </div>
      </div>
      <div className="flex-1 min-h-0 relative bg-gray-50" style={{ height: '100%', width: '100%', minHeight: '400px' }}>
        <SandpackProvider
          template="react-ts"
          theme="light"
          customSetup={{
            dependencies: {
              "react": "^18.0.0",
              "react-dom": "^18.0.0"
            }
          }}
          files={{
            '/index.html': `
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Preview</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>
`.trim(),
            '/index.tsx': `
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const el = document.getElementById('root');
if (el) {
  const root = createRoot(el);
  root.render(<App />);
}
`.trim(),
            '/App.tsx': appCode,
            '/Component.tsx': displayCode,
            '/i18n.ts': `export const currentLocale: string = '${currentLocale}';\nexport const TRANSLATIONS: Record<string, string> = ${JSON.stringify(i18nMap || {})};\nexport function t(key: string, fallback?: string){ return (TRANSLATIONS?.[key] ?? (fallback ?? key)); }\nexport default { t, currentLocale };`,
            '/i18n.js': `export const currentLocale = '${currentLocale}';\nexport const TRANSLATIONS = ${JSON.stringify(i18nMap || {})};\nexport function t(key, fallback){ return (TRANSLATIONS?.[key] ?? (fallback ?? key)); }\nexport default { t, currentLocale };`,
            '/styles.css': `@tailwind base;@tailwind components;@tailwind utilities;`,
            'postcss.config.js': `module.exports={plugins:{tailwindcss:{},autoprefixer:{}}}`,
            'tailwind.config.js': `module.exports={content:['./**/*.{js,ts,jsx,tsx}'],theme:{extend:{}},plugins:[]}`,
          }}
          style={{ height: '100%', width: '100%', border: 'none', borderRadius: 0 }}
          options={{ autorun: true, externalResources: ['https://cdn.tailwindcss.com'] }}
        >
          <div style={{ height: '100%', width: '100%', minHeight: '400px', border: '1px solid #e5e7eb' }}>
            <SandpackPreview 
              style={{ 
                height: '100%', 
                width: '100%', 
                border: 'none', 
                borderRadius: 0
              }} 
              showOpenInCodeSandbox={false} 
              showRefreshButton={true} 
            />
          </div>
        </SandpackProvider>
        {bundlerStatus !== 'ready' && (
          <div className="absolute inset-0 pointer-events-none flex items-start justify-end p-2 z-10">
            <div className="text-xs text-gray-500 bg-white/80 dark:bg-black/60 px-2 py-1 rounded border border-gray-200 dark:border-gray-700">
              Preview status: {bundlerStatus}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}



