jest.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

jest.mock('../../env', () => ({
  env: {
    apiBase: 'http://10.0.2.2:3010',
    isDev: true,
  },
}));

import { resolvePublicAssetUrl } from '../resolvePublicAssetUrl';

describe('resolvePublicAssetUrl', () => {
  it('rewrites localhost absolute URLs on Android dev', () => {
    expect(resolvePublicAssetUrl('http://localhost:3010/uploads/botafogo.png')).toBe(
      'http://10.0.2.2:3010/uploads/botafogo.png',
    );
    expect(resolvePublicAssetUrl('http://127.0.0.1:3010/uploads/santos.png')).toBe(
      'http://10.0.2.2:3010/uploads/santos.png',
    );
  });

  it('keeps already public absolute URLs', () => {
    expect(resolvePublicAssetUrl('https://cdn.example.com/logo.png')).toBe(
      'https://cdn.example.com/logo.png',
    );
  });

  it('resolves relative paths against apiBase', () => {
    expect(resolvePublicAssetUrl('/uploads/team.png')).toBe('http://10.0.2.2:3010/uploads/team.png');
  });

  it('preserves already-encoded proxy URLs (%3A must not become %253A)', () => {
    const encoded =
      'http://10.0.2.2:3010/api/public/team-logo?src=https%3A%2F%2Fcdn.api-futebol.com.br%2Ftimes%2Fescudos%2F677fc743454d0.svg';
    expect(resolvePublicAssetUrl(encoded)).toBe(encoded);
  });

  it('is idempotent — calling twice yields the same value', () => {
    const inputs = [
      'http://localhost:3010/api/public/team-logo?src=https%3A%2F%2Fcdn.api-futebol.com.br%2Ftimes%2Fescudos%2Fabc.svg',
      'https://cdn.example.com/logo.png',
      '/uploads/team.png',
    ];
    for (const input of inputs) {
      const once = resolvePublicAssetUrl(input);
      const twice = resolvePublicAssetUrl(once);
      expect(twice).toBe(once);
    }
  });

  it('returns data: URLs untouched', () => {
    const data = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0i...';
    expect(resolvePublicAssetUrl(data)).toBe(data);
  });

  it('repairs double-encoded ?src= produced by a buggy backend', () => {
    // src vindo do backend como `https%253A%252F%252F...svg` (duplo-encoded)
    const bad =
      'http://10.0.2.2:3010/api/public/team-logo?src=https%253A%252F%252Fcdn.api-futebol.com.br%252Ftimes%252Fescudos%252Fabc.svg';
    const fixed =
      'http://10.0.2.2:3010/api/public/team-logo?src=https%3A%2F%2Fcdn.api-futebol.com.br%2Ftimes%2Fescudos%2Fabc.svg';
    expect(resolvePublicAssetUrl(bad)).toBe(fixed);
  });

  it('leaves single-encoded ?src= untouched (no triple-decode)', () => {
    const ok =
      'http://10.0.2.2:3010/api/public/team-logo?src=https%3A%2F%2Fcdn.api-futebol.com.br%2Ftimes%2Fescudos%2Fabc.svg';
    expect(resolvePublicAssetUrl(ok)).toBe(ok);
    // idempotência após o reparo
    expect(resolvePublicAssetUrl(resolvePublicAssetUrl(ok))).toBe(ok);
  });
});
