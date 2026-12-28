// Expo's defaults, plus one rule (ADR-326): `three` is bundled once. @react-three/fiber/native requires it and the
// app imports it, which would take its CommonJS and its ES build both; the 3D view would then hold two copies.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    moduleName === 'three' ? { ...context, isESMImport: true } : context,
    moduleName,
    platform,
  );

// The Gaps page reads the ledger itself (`docs/adr/GAPS.md`), bundled as text.
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../../docs/adr')];
config.resolver.sourceExts = [...config.resolver.sourceExts, 'md'];
config.transformer.babelTransformerPath = require.resolve('./markdownTransformer.cjs');

module.exports = config;
