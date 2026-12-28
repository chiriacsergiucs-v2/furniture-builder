// Everything that talks to the network (ADR-126, ADR-239). Imported only with `import()`, from a place the person
// opened. The backend is the web app's own (`src/online/supabase.ts`), so both send the same requests.
import { getRandomValues } from 'expo-crypto';
import { newShareId, type Backend } from '@furniture-builder/core/account';
import { supabaseBackend } from '../../../../src/online/supabase';
import { phone } from '../device';
import { onlineConfigured, SUPABASE_KEY, SUPABASE_URL, WEB_APP_URL } from '../onlineConfig';

// The web backend limits each request with `AbortSignal.timeout`, which React Native may not have.
if (typeof AbortSignal.timeout !== 'function')
  AbortSignal.timeout = (ms: number) => {
    const control = new AbortController();
    setTimeout(() => control.abort(), ms);
    return control.signal;
  };

/** The sign-in session, in the app's own SQLite database. */
const sessionStore = {
  getItem: (key: string) => phone.setting(`auth:${key}`) ?? null,
  setItem: (key: string, value: string) => void phone.saveSetting(`auth:${key}`, value),
  removeItem: (key: string) => void phone.saveSetting(`auth:${key}`, null),
};

let made: Backend | undefined;

export function backend(): Backend {
  if (!onlineConfigured) throw new Error('not configured');
  return (made ??= supabaseBackend(
    SUPABASE_URL!,
    SUPABASE_KEY!,
    WEB_APP_URL,
    undefined,
    sessionStore,
  ));
}

export const shareId = () => newShareId((bytes) => getRandomValues(bytes));
