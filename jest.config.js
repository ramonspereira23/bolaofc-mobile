/**
 * Configuração mínima do Jest usando o preset oficial do Expo.
 * Testes completos (UI + E2E) serão acrescentados na fase 08.
 */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/__tests__/**/*.test.ts?(x)', '**/?(*.)+(spec|test).ts?(x)'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native|expo(nent)?|@expo(nent)?/.*|react-clone-referenced-element|@react-navigation|zod|@sentry)',
  ],
  setupFiles: ['<rootDir>/jest.setup.js'],
};
