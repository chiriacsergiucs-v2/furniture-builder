// ADR-326: one request at a time from a screen, with its failure said in plain words.
import { plainError } from '@furniture-builder/core/account';
import { useRef, useState } from 'react';

export function useRequest() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  return {
    busy,
    message,
    say: (text: string, error?: boolean) => setMessage({ text, error }),
    /** Refused while another runs, so a second tap does nothing. */
    async run(task: () => Promise<void>) {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      setMessage(undefined);
      try {
        await task();
      } catch (e) {
        setMessage({ text: plainError(e), error: true });
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
  };
}
