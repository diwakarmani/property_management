// ESLint flat config (ADR-0013). Expo's rules, with formatting left to Prettier.
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettier,
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      'ios/**',
      'android/**',
      'coverage/**',
      'dist/**',
      'scripts/**',
      'src/api/generated/**',
    ],
  },
  {
    rules: {
      // Guards HTML text; React Native <Text> renders ' and " literally.
      'react/no-unescaped-entities': 'off',
      // Flags axios.create(), axios's documented usage.
      'import/no-named-as-default-member': 'off',
      // New in eslint-config-expo 56 (S6). The 13 hits are load-on-open, params-to-state and
      // fill-form-from-data effects: not bugs, and S7/S8 rework those screens. Warn until then;
      // react-hooks/refs and react-hooks/static-components stay errors (those were real).
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}', 'jest.setup.js'],
    languageOptions: {
      globals: {
        jest: 'readonly',
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
        test: 'readonly',
      },
    },
    rules: {
      // jest.mock factories return anonymous stand-in components.
      'react/display-name': 'off',
      // jest.mock factories are hoisted above imports, so they must require() (S7).
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
]);
