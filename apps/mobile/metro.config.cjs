// Expo's defaults, plus one rule (ADR-326): `three` is bundled once. @react-three/fiber/native requires it and the
// app imports it, which would take its CommonJS and its ES build both; the 3D view would then hold two copies.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

// The backend's public address and publishable key, from the one committed copy (.env.android). Expo puts
// `EXPO_PUBLIC_*` values into the bundle. A value already set wins.
for (const line of readFileSync(join(__dirname, '../../.env.android'), 'utf8').split('\n')) {
  const found = /^VITE_(SUPABASE_[A-Z_]+)=(.+)$/.exec(line.trim());
  if (found) process.env[`EXPO_PUBLIC_${found[1]}`] ??= found[2];
}

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    moduleName === 'three' ? { ...context, isESMImport: true } : context,
    moduleName,
    platform,
  );

module.exports = config;
