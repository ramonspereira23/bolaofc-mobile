/**
 * Setup global do Jest.
 *
 * Mock do SDK nativo do Sentry para evitar precisarmos transformar o pacote
 * inteiro (ESM + bindings nativos) nos testes. Nas suites que importam
 * `src/lib/errorReporting` o SDK fica no-op — exatamente como gostaríamos.
 */
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  wrap: (component) => component,
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
  setTags: jest.fn(),
  getGlobalScope: () => ({
    setTag: jest.fn(),
    setUser: jest.fn(),
  }),
}));
