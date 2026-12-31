// src/hooks/useEscapeKey.js
import { useEffect } from 'react';

export function useEscapeKey(ativo, onEscape) {
  useEffect(() => {
    if (!ativo) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onEscape?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ativo, onEscape]);
}
