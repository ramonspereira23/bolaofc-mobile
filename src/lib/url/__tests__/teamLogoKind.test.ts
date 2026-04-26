import { isSvgLogoUrl } from '../teamLogoKind';

describe('isSvgLogoUrl', () => {
  it('returns false for empty / null', () => {
    expect(isSvgLogoUrl(undefined)).toBe(false);
    expect(isSvgLogoUrl(null)).toBe(false);
    expect(isSvgLogoUrl('')).toBe(false);
    expect(isSvgLogoUrl('   ')).toBe(false);
  });

  it('detects .svg in plain URL', () => {
    expect(isSvgLogoUrl('https://cdn.example.com/teams/a.svg')).toBe(true);
    expect(isSvgLogoUrl('https://cdn.example.com/a.svg?v=1')).toBe(true);
    expect(isSvgLogoUrl('https://cdn.example.com/a.svg#id')).toBe(true);
  });

  it('detects .svg inside proxy src param', () => {
    const proxy =
      'http://10.0.2.2:3010/api/public/team-logo?src=' +
      encodeURIComponent('https://cdn.api-futebol.com.br/times/escudos/abc.svg');
    expect(isSvgLogoUrl(proxy)).toBe(true);
  });

  it('detects data URL SVG', () => {
    expect(
      isSvgLogoUrl('data:image/svg+xml;base64,PHN2ZyB4bWxucz0i...'),
    ).toBe(true);
  });

  it('returns false for PNG / WebP', () => {
    expect(isSvgLogoUrl('https://cdn.example.com/a.png')).toBe(false);
    expect(isSvgLogoUrl('https://cdn.example.com/a.webp')).toBe(false);
  });

  it('returns false for proxy with non-svg src', () => {
    const proxy =
      'http://10.0.2.2:3010/api/public/team-logo?src=' +
      encodeURIComponent('https://cdn.example.com/a.png');
    expect(isSvgLogoUrl(proxy)).toBe(false);
  });
});
