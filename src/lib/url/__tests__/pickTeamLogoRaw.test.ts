import { pickTeamLogoRaw } from '../pickTeamLogoRaw';

describe('pickTeamLogoRaw', () => {
  it('prefers logoUrl', () => {
    expect(pickTeamLogoRaw({ logoUrl: '/a.png', logo: '/b.png' })).toBe('/a.png');
  });

  it('falls back to logo', () => {
    expect(pickTeamLogoRaw({ logo: '/z.png' })).toBe('/z.png');
  });

  it('reads crest object url', () => {
    expect(pickTeamLogoRaw({ crest: { url: '/c.png' } })).toBe('/c.png');
  });

  it('supports image/shield/badge keys', () => {
    expect(pickTeamLogoRaw({ image: '/i.png' })).toBe('/i.png');
    expect(pickTeamLogoRaw({ shield: '/s.png' })).toBe('/s.png');
    expect(pickTeamLogoRaw({ badge: '/b.png' })).toBe('/b.png');
  });

  it('reads nested team object', () => {
    expect(pickTeamLogoRaw({ team: { image: '/nested.png' } })).toBe('/nested.png');
  });

  it('finds deeply nested logo-like keys', () => {
    expect(
      pickTeamLogoRaw({
        meta: {
          assets: {
            badgeImage: {
              dark: '/deep-dark.png',
            },
          },
        },
      }),
    ).toBe('/deep-dark.png');
  });

  it('returns undefined when empty', () => {
    expect(pickTeamLogoRaw({ name: 'X' })).toBeUndefined();
  });
});
