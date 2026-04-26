import { fmt, t } from '../pt-BR';

describe('i18n fmt', () => {
  it('substitui placeholders presentes', () => {
    expect(fmt('Olá, {name}!', { name: 'Ana' })).toBe('Olá, Ana!');
    expect(fmt(t.home.greetingTemplate, { name: 'Bruno' })).toBe('Olá, Bruno!');
  });

  it('suporta múltiplos placeholders e tipos numéricos', () => {
    const out = fmt('{home} × {away}', { home: 2, away: 1 });
    expect(out).toBe('2 × 1');
  });

  it('omite placeholder ausente e não substitui chaves estranhas', () => {
    expect(fmt('Oi {name}', {})).toBe('Oi ');
    expect(fmt('{foo} {bar}', { foo: 'x' })).toBe('x ');
  });

  it('não explode em template sem placeholders', () => {
    expect(fmt('texto simples', { name: 'ignored' })).toBe('texto simples');
  });
});
