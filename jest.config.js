/**
 * Jest config for the React Native (Expo) app.
 * Uses the jest-expo preset so Expo/React Native modules transform & mock correctly.
 */
module.exports = {
  preset: 'jest-expo',
  // Mocks native modules (AsyncStorage, SecureStore, Toast) before tests run.
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Map the "@/..." path alias (mirrors tsconfig.json paths).
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  // RN / Expo / navigation / redux ship untranspiled ESM — let Babel transform them.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|react-native-toast-message|@reduxjs/toolkit|redux|react-redux|immer))',
  ],
  testMatch: ['**/__tests__/**/*.test.[jt]s?(x)', '**/*.test.[jt]s?(x)'],
  clearMocks: true,
  // A cold run (always the case in CI) transforms React Native and Expo inside the first test of
  // each suite, which can pass Jest's 5 s default on its own. Slow tests still fail at 20 s.
  testTimeout: 20000,
  // Coverage counts every source file, tested or not. The floor is a ratchet (ADR-0013):
  // raise it when coverage rises, never lower it. Measured at S5: lines 49.94%, statements 47.65%,
  // branches 36.91%, functions 33.00%.
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/__tests__/**',
    '!src/**/*.d.ts',
    '!src/api/types/**',
  ],
  coverageThreshold: {
    global: { lines: 58, statements: 56, branches: 46, functions: 41 },
  },
};
