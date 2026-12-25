import { useCallback, useEffect, useState } from 'react';
import { useUi } from '../../store/uiStore';
import { PrintAssembly } from '../Assembly';
import { PrintClient } from '../PrintClient';
import { PrintSheet } from '../PrintSheet';

/** Render the print sheet, open the print dialog, then remove it again (ADR-020). */
export function PrintHost() {
  const printing = useUi((s) => s.printing);
  const printMode = useUi((s) => s.printMode);
  const setPrinting = useUi((s) => s.setPrinting);
  // The client sheet says when its prices and sheet layout are in (audit P1-12).
  const [clientReady, setClientReady] = useState(false);
  const onClientReady = useCallback(() => setClientReady(true), []);
  const waiting = printMode === 'client' && !clientReady;
  useEffect(() => {
    if (!printing || waiting) return;
    const done = () => {
      setClientReady(false);
      setPrinting(false);
    };
    window.addEventListener('afterprint', done, { once: true });
    // Wait for fonts: the Romanian glyphs (ș, ț, ă) load on first use, i.e. only when the print sheet appears.
    const glyphs = ['400', '500', '600'].map((w) =>
      document.fonts.load(`${w} 1em Barlow`, 'șțăîâȘȚĂÎÂ'),
    );
    const t = setTimeout(() => {
      // A font that does not load is printed in the fallback face.
      void Promise.all(glyphs)
        .then(() => document.fonts.ready)
        .catch(() => undefined)
        .finally(() => window.print());
    }, 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [printing, waiting, setPrinting]);
  if (!printing) return null;
  return printMode === 'assembly' ? (
    <PrintAssembly />
  ) : printMode === 'client' ? (
    <PrintClient onReady={onClientReady} />
  ) : (
    <PrintSheet />
  );
}
