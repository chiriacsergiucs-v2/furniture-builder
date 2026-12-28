// The backend this build talks to (ADR-126, ADR-127): public values only, put into the bundle from .env.android by
// metro.config.cjs. No request is made here; without the values no online place is listed.
import { isHttpsOrigin } from '@furniture-builder/core/origin';

declare const process: { env: Record<string, string | undefined> };

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** The same rule as `src/online/origins.ts` (ADR-233), which Metro cannot load. */
export const onlineConfigured = isHttpsOrigin(SUPABASE_URL) && !!SUPABASE_KEY;

/** The published web app: share links open there. It is text in a link, never asked for by this app. */
export const WEB_APP_URL = 'https://chiriacsergiucs-v2.github.io/furniture-builder/';
