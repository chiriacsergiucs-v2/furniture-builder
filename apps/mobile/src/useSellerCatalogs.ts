// ADR-161, ADR-326: the bundled seller catalogs, read on first use. Offline: they are part of the app.
import { loadSellerCatalogs, type SellerCatalog } from '@furniture-builder/core/sellers';
import { useEffect, useState } from 'react';

export function useSellerCatalogs(enabled: boolean) {
  const [cats, setCats] = useState<SellerCatalog[] | null | 'error'>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadSellerCatalogs()
      .then((c) => live && setCats(c))
      .catch(() => live && setCats('error'));
    return () => {
      live = false;
    };
  }, [enabled, attempt]);
  const retry = () => {
    setCats(null);
    setAttempt((n) => n + 1);
  };
  return { cats, retry };
}
