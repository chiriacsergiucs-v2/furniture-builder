// The web copy of the core's seller sources imports its file with `?raw`; Metro takes `sources.native.ts` instead.
declare module '*?raw' {
  const text: string;
  export default text;
}

// Markdown read as text by `markdownTransformer.cjs` (the gaps ledger).
declare module '*.md' {
  const text: string;
  export default text;
}
