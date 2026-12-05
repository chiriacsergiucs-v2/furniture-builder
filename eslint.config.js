import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// Layer boundaries (ADR-219). `tests/core-boundary.test.ts` scans src/ for the same rules, so CI fails even if this
// file changes. ESLint gives one file the last matching block's `no-restricted-imports`, so each block repeats the
// patterns of the blocks it narrows.
// Workspace packages (ADR-279): code reaches a package only through its `exports`, never its files.
const DEEP = {
  regex: '^@furniture-builder/[^/]+/(src|tests)(/|$)|(^|/)packages/',
  message: 'Import a workspace package by its name and exports, not its files (ADR-279).',
};
const CORE = [
  {
    regex: '^(\\.\\./)+(store|ui|persist|viewer|online)(/|$)',
    message: 'src/core imports nothing from the app layers (ADR-004, ADR-219).',
  },
  {
    regex: '^(react|react-dom|three|dexie|zustand)(/|$)|^@react-three/|^@supabase/',
    message: 'src/core imports no framework, 3D, storage or online package (ADR-219).',
  },
  DEEP,
];
// prettier-ignore
const MODEL = ['geometry', 'cabinet', 'build', 'panel', 'panelset', 'frame', 'shape', 'corner', 'desk', 'rules', 'clearance', 'cutlist', 'materials'];
const MODEL_UP = (design) => ({
  regex: `^\\./(project\\w*|room${design ? '|design' : ''})$|^\\./(catalog|nesting|wizard|sellers)(/|$)|^@furniture-builder/(nesting(/|$)|i18n/print$)`,
  message: 'The model files import only the document, i18n and each other (ADR-219).',
});
// @furniture-builder/nesting declares no dependencies: its files import only each other (ADR-219, ADR-279).
const NESTING = {
  regex: '^(?!\\./)',
  message: 'The nesting package imports nothing outside its own files (ADR-219, ADR-279).',
};
// @furniture-builder/i18n is the bottom package: its files import only each other (ADR-279, ADR-280).
const I18N = {
  regex: '^(?!\\./)',
  message: 'The i18n package imports nothing outside its own files (ADR-279, ADR-280).',
};
const APP = [DEEP];
// The 3D viewer imports nothing from src/ui (ADR-230): ui pieces come in as render props.
const VIEWER = {
  regex: '^(\\.\\./)+ui(/|$)',
  message: 'The 3D viewer imports nothing from src/ui (ADR-014, ADR-219, ADR-230).',
};
// The lower app layers (AD-01 of the 2026-12-04 architecture audit, AUD-009): directions that held unenforced.
const down = (layer, banned) => ({
  regex: `^(\\.\\./)+(${banned})(/|$)`,
  message: `src/${layer} imports nothing from src/${banned.replaceAll('|', ', src/')} (ADR-219, AD-01).`,
});
const STORE = down('store', 'ui|viewer');
const PERSIST = down('persist', 'store|ui|viewer|online');
const ONLINE = down('online', 'store|ui|viewer');
const SHARED = down('shared', 'store|ui|persist|viewer|online');
const restrict = (patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  { files: ['src/core/**/*.{ts,tsx}'], rules: restrict(CORE) },
  {
    files: MODEL.filter((m) => m !== 'desk').map((m) => `src/core/${m}.ts`),
    rules: restrict([...CORE, MODEL_UP(true)]),
  },
  // Allowance: desk.ts → ./design until diagnostics leave the model (G-491).
  { files: ['src/core/desk.ts'], rules: restrict([...CORE, MODEL_UP(false)]) },
  { files: ['packages/nesting/src/**/*.ts'], rules: restrict([NESTING]) },
  { files: ['packages/i18n/src/**/*.ts'], rules: restrict([I18N]) },
  // The app outside core, including src/main.tsx and src/langInit.ts (ADR-228).
  {
    files: ['src/*.{ts,tsx}', 'src/{ui,store,persist,viewer,online}/**/*.{ts,tsx}'],
    rules: restrict(APP),
  },
  { files: ['src/viewer/**/*.{ts,tsx}'], rules: restrict([...APP, VIEWER]) },
  { files: ['src/store/**/*.{ts,tsx}'], rules: restrict([...APP, STORE]) },
  { files: ['src/persist/**/*.{ts,tsx}'], rules: restrict([...APP, PERSIST]) },
  { files: ['src/online/**/*.{ts,tsx}'], rules: restrict([...APP, ONLINE]) },
  { files: ['src/shared/**/*.{ts,tsx}'], rules: restrict([...APP, SHARED]) },
  // Vite-only module syntax stays in the data loaders (ADR-219). Allowance: src/ui/Gaps.tsx reads the gaps ledger
  // as text (G-503).
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/core/catalog/brands/**', 'src/core/sellers/**', 'src/ui/Gaps.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.type='MetaProperty'][property.name='glob']",
          message: 'import.meta.glob only in catalog/brands and sellers (ADR-219).',
        },
        {
          selector: 'ImportDeclaration[source.value=/\\?raw$/]',
          message: '?raw imports only in catalog/brands and sellers (ADR-219).',
        },
        {
          selector: 'ImportExpression[source.value=/\\?raw$/]',
          message: '?raw imports only in catalog/brands and sellers (ADR-219).',
        },
      ],
    },
  },
  {
    // Find-it tests find by role and visible text, never by class name (CLAUDE.md R3, ADR-224).
    files: ['tests/find-it/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.property.name=/^querySelector(All)?$/]',
          message:
            'Find-it tests find by role and visible text (getByRole, within), not querySelector (ADR-224).',
        },
      ],
    },
  },
);
