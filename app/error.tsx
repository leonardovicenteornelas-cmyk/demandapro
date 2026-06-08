'use client';

import { useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('DemandaPro Error:', error);
  }, [error]);

  return (
    <div
      className="min-h-[60vh] flex items-center justify-center p-6"
      style={{ background: '#F8FAFC' }}
    >
      <div className="dp-card p-8 max-w-md w-full text-center animate-fade-in">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ background: '#FEE2E2' }}
        >
          <AlertTriangle className="w-8 h-8" style={{ color: '#DC2626' }} />
        </div>
        <h2
          className="text-xl font-bold mb-2"
          style={{ color: '#0F172A' }}
        >
          Algo deu errado
        </h2>
        <p className="text-sm mb-6" style={{ color: '#64748B' }}>
          Ocorreu um erro inesperado. Tente novamente ou entre em contato com o
          suporte se o problema persistir.
        </p>
        {error.message && (
          <div
            className="p-3 rounded-lg text-left text-xs font-mono mb-6 overflow-auto max-h-24"
            style={{
              background: '#FEF2F2',
              color: '#991B1B',
              border: '1px solid #FECACA',
            }}
          >
            {error.message}
          </div>
        )}
        <button
          onClick={reset}
          className="dp-btn dp-btn-primary dp-btn-lg w-full"
          style={{
            background: 'linear-gradient(135deg, #1A3C6B, #2A5A9B)',
          }}
        >
          <RefreshCw className="w-5 h-5" />
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
