import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

// Layer boundaries (ADR-219). `tests/core-boundary.test.ts` scans src/ and packages/core/src/ for the same rules, so CI
// fails even if this file changes. ESLint gives one file the last matching block's `no-restricted-imports`, so each
// block repeats the patterns of the blocks it narrows.
// Workspace packages (ADR-279): code reaches a package only through its `exports`, never its files.
const DEEP = {
  regex: '^@furniture-builder/[^/]+/(src|tests)(/|$)|(^|/)packages/',
  message: 'Import a workspace package by its name and exports, not its files (ADR-279).',
};
// The web build ships none of the Android app's code (ADR-322): outside src/android nothing imports it or its bridge
// statically. src/main.tsx loads it with a dynamic import, which this rule does not cover.
const NO_ANDROID = {
  regex: '^(\\.\\.?/)+android(/|$)|^@furniture-builder/android-bridge(/|$)',
  message:
    'Only src/android imports the Android app and its bridge; src/main.tsx loads it dynamically (ADR-322).',
};
// @furniture-builder/core (ADR-326): its own files and the two packages it declares, so no framework, 3D, storage or
// online package and nothing of the app.
const CORE = [
  {
    regex: '^(\\.\\./)+(src|apps|tests|tools)(/|$)',
    message: 'packages/core imports nothing from the app (ADR-004, ADR-219, ADR-326).',
  },
  {
    regex: '^(?!\\.\\.?(/|$)|@furniture-builder/(i18n|nesting)(/|$))',
    message:
      'packages/core imports only its own files, i18n and nesting: no framework, 3D, storage or online package (ADR-219, ADR-326).',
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
// @furniture-builder/android-bridge is the only code that knows Capacitor: its own files and @capacitor/core.
const ANDROID_BRIDGE = {
  regex: '^(?!\\./|@capacitor/core$)',
  message: 'The Android bridge imports only its own files and @capacitor/core (ADR-279, ADR-322).',
};
const APP = [DEEP, NO_ANDROID];
// The 3D viewer imports nothing from src/ui (ADR-230): ui pieces come in as render props.
const VIEWER = {
  regex: '^(\\.\\./)+ui(/|$)',
  message: 'The 3D viewer imports nothing from src/ui (ADR-014, ADR-219, ADR-230).',
};
// src/shared imports nothing from the app; persist sits below the store, the store below the screens (ADR-219).
const SHARED = {
  regex: '^\\.\\./|^@furniture-builder/core(/|$)',
  message: 'src/shared imports nothing from the app (ADR-219).',
};
const PERSIST = {
  regex: '^(\\.\\./)+(store|ui|viewer)(/|$)',
  message: 'src/persist imports nothing from the store, src/ui or the viewer (ADR-219, ADR-223).',
};
const STORE = {
  regex: '^(\\.\\./)+(ui|viewer)(/|$)',
  message: 'src/store imports nothing from src/ui or the viewer (ADR-219).',
};
// The native app (ADR-326) reaches shared code only through the workspace packages, never by a relative path into the
// web app or a package, and it makes no request (ADR-002, ADR-126).
const NATIVE = {
  regex: '^(\\.\\./){3,}(src|tests|tools)(/|$)',
  message: 'The native app imports nothing from the web app, tests or tools (ADR-326).',
};
const NO_REQUEST = 'The native app makes no request (ADR-002, ADR-126).';
const restrict = (patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

export default tseslint.config(
  { ignores: ['dist', 'dist-android', 'dev-dist', 'node_modules', 'android'] },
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
  { files: ['packages/core/src/**/*.{ts,tsx}'], rules: restrict(CORE) },
  {
    files: MODEL.filter((m) => m !== 'desk').map((m) => `packages/core/src/${m}.ts`),
    rules: restrict([...CORE, MODEL_UP(true)]),
  },
  // Allowance: desk.ts → ./design until diagnostics leave the model (G-491).
  { files: ['packages/core/src/desk.ts'], rules: restrict([...CORE, MODEL_UP(false)]) },
  { files: ['packages/nesting/src/**/*.ts'], rules: restrict([NESTING]) },
  { files: ['packages/i18n/src/**/*.ts'], rules: restrict([I18N]) },
  { files: ['packages/android-bridge/src/**/*.ts'], rules: restrict([ANDROID_BRIDGE]) },
  // The app outside core, including src/main.tsx and src/langInit.ts (ADR-228).
  {
    files: ['src/*.{ts,tsx}', 'src/{ui,store,persist,viewer,online,android}/**/*.{ts,tsx}'],
    rules: restrict(APP),
  },
  { files: ['src/android/**/*.{ts,tsx}'], rules: restrict([DEEP]) },
  { files: ['src/viewer/**/*.{ts,tsx}'], rules: restrict([...APP, VIEWER]) },
  { files: ['src/shared/**/*.{ts,tsx}'], rules: restrict([...APP, SHARED]) },
  { files: ['src/persist/**/*.{ts,tsx}'], rules: restrict([...APP, PERSIST]) },
  { files: ['src/store/**/*.{ts,tsx}'], rules: restrict([...APP, STORE]) },
  {
    files: ['apps/*/src/**/*.{ts,tsx}'],
    rules: {
      ...restrict([...APP, NATIVE]),
      'no-restricted-globals': [
        'error',
        ...['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({
          name,
          message: NO_REQUEST,
        })),
      ],
      'no-restricted-properties': [
        'error',
        { object: 'navigator', property: 'sendBeacon', message: NO_REQUEST },
        ...['globalThis', 'window'].map((object) => ({
          object,
          property: 'fetch',
          message: NO_REQUEST,
        })),
      ],
    },
  },
  // Vite-only module syntax stays in the data loaders (ADR-219). Allowance: src/ui/Gaps.tsx reads the gaps ledger
  // as text (G-503).
  {
    files: ['src/**/*.{ts,tsx}', 'packages/core/src/**/*.{ts,tsx}'],
    ignores: [
      'packages/core/src/catalog/brands/**',
      'packages/core/src/sellers/**',
      'src/ui/Gaps.tsx',
    ],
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
