'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global error:', error);
  }, [error]);

  return (
    <html lang="ru">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', background: '#f5f5f5' }}>
        <div style={{ maxWidth: '28rem', margin: '0 auto', background: '#fff', padding: '2rem', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem' }}>Ошибка приложения</h1>
          <p style={{ color: '#666', marginBottom: '1.5rem' }}>
            Не удалось отобразить страницу. Обновите страницу или перейдите на страницу входа.
          </p>
          {error?.message && (
            <pre style={{ background: '#f0f0f0', padding: '0.75rem', borderRadius: '4px', fontSize: '0.875rem', overflow: 'auto' }}>
              {error.message}
            </pre>
          )}
          <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{ padding: '0.5rem 1rem', background: '#2962FF', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
            >
              Попробовать снова
            </button>
            <a
              href="/"
              style={{ padding: '0.5rem 1rem', background: '#eee', color: '#333', borderRadius: '6px', textDecoration: 'none' }}
            >
              На главную
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
