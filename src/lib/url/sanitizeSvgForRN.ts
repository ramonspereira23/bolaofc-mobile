/**
 * Sanitiza texto SVG para consumo estável pelo `react-native-svg` (`SvgXml`).
 *
 * O parser do `react-native-svg` trata mal alguns elementos comuns em SVGs
 * reais — notavelmente os do CDN `cdn.api-futebol.com.br` gerados pelo Adobe
 * Illustrator. Os sintomas típicos são:
 *   - `TypeError: Cannot read property 'push' of null` durante o render
 *   - escudo renderizando como silhueta totalmente preta (sem cores)
 *
 * As fontes de problema que conseguimos reproduzir em dev:
 *   1. Prolog XML (`<?xml ... ?>`)
 *   2. `<!DOCTYPE ...>` (inclusive multi-linha com `[ ... ]`)
 *   3. Comentários HTML/XML (`<!-- ... -->`)
 *   4. Blocos `<style>` com CSS por classe (ex.: `.cls-1{fill:red}` +
 *      `<path class="cls-1"/>`) — o parser do RN-SVG não aplica o CSS de
 *      forma confiável; resultado: paths ficam com fill default (preto).
 *   5. Atributos raramente suportados: `enable-background`, `xml:space`,
 *      `xmlns:xlink` + uso de `xlink:href`.
 *
 * Estratégia:
 *   - Removemos prolog/DOCTYPE/comments.
 *   - **Inlinamos os `<style>`**: cada regra `.cls-x { ... }` vira `style=""`
 *     aplicado diretamente em todos os elementos com `class="cls-x"`. O parser
 *     entende `style` nativamente, então nada depende de CSS.
 *   - Removemos atributos problemáticos e remapeamos `xlink:href` → `href`.
 *
 * A função é pura e idempotente. `fetchSvgText` aplica antes de cachear.
 */

interface ClassDeclarations {
  /** Mapa de propriedade CSS → valor (última declaração vence, como em CSS). */
  decls: Map<string, string>;
}

const STYLE_BLOCK_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
/** `selectores { decls }`. Evita `{}` aninhados usando `[^{}]`. */
const CSS_RULE_RE = /([^{}]+)\{([^{}]*)\}/g;
/** `.name` (ex.: `.cls-1`, `.st0`). Ignora descendentes, pseudo, etc. */
const SIMPLE_CLASS_SELECTOR_RE = /^\.([A-Za-z_][\w-]*)$/;
/** Comentários CSS `/* ... *​/` (escapados aqui para não terminar este bloco). */
const CSS_COMMENT_RE = /\/\*[\s\S]*?\*\//g;

function parseAndRemoveStyleBlocks(svg: string): {
  remaining: string;
  classMap: Map<string, ClassDeclarations>;
} {
  const classMap = new Map<string, ClassDeclarations>();

  const remaining = svg.replace(STYLE_BLOCK_RE, (_full, rawBody: string) => {
    const body = rawBody.replace(CSS_COMMENT_RE, '');
    let rule: RegExpExecArray | null;
    while ((rule = CSS_RULE_RE.exec(body)) !== null) {
      const selectors = rule[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const declPairs: Array<[string, string]> = [];
      for (const piece of rule[2].split(';')) {
        const colon = piece.indexOf(':');
        if (colon < 0) continue;
        const prop = piece.slice(0, colon).trim();
        const value = piece.slice(colon + 1).trim();
        if (!prop || !value) continue;
        declPairs.push([prop, value]);
      }
      if (declPairs.length === 0) continue;

      for (const selector of selectors) {
        const simple = selector.match(SIMPLE_CLASS_SELECTOR_RE);
        if (!simple) continue; // só handleamos `.className` puros
        const className = simple[1];
        let entry = classMap.get(className);
        if (!entry) {
          entry = { decls: new Map() };
          classMap.set(className, entry);
        }
        for (const [prop, value] of declPairs) {
          entry.decls.set(prop, value);
        }
      }
    }
    // garante reset do índice global pro próximo bloco
    CSS_RULE_RE.lastIndex = 0;
    return '';
  });

  return { remaining, classMap };
}

function serializeDeclarations(decls: Map<string, string>): string {
  return Array.from(decls.entries())
    .map(([prop, value]) => `${prop}:${value}`)
    .join(';');
}

function applyClassStyles(svg: string, classMap: Map<string, ClassDeclarations>): string {
  if (classMap.size === 0) {
    // Sem estilos conhecidos, limpa atributos `class=""` órfãos para não
    // confundir o parser (que às vezes tenta aplicar CSS e erra).
    return svg.replace(/\sclass="[^"]*"/g, '');
  }

  return svg.replace(/\sclass="([^"]+)"/g, (_m, classes: string) => {
    const names = classes.split(/\s+/).filter(Boolean);
    const merged = new Map<string, string>();
    for (const name of names) {
      const entry = classMap.get(name);
      if (!entry) continue;
      for (const [prop, value] of entry.decls) {
        merged.set(prop, value);
      }
    }
    if (merged.size === 0) return '';
    return ` style="${serializeDeclarations(merged)}"`;
  });
}

export function sanitizeSvgForRN(input: string): string {
  if (!input) return input;
  let svg = input;

  svg = svg.replace(/<\?xml[\s\S]*?\?>/g, '');
  svg = svg.replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?[^>]*>/gi, '');
  svg = svg.replace(/<!--[\s\S]*?-->/g, '');

  const { remaining, classMap } = parseAndRemoveStyleBlocks(svg);
  svg = applyClassStyles(remaining, classMap);

  svg = svg.replace(/\s+enable-background\s*=\s*"[^"]*"/gi, '');
  svg = svg.replace(/\s+xml:space\s*=\s*"[^"]*"/gi, '');
  svg = svg.replace(/\s+xmlns:xlink\s*=\s*"[^"]*"/gi, '');
  svg = svg.replace(/\sxlink:href\s*=/gi, ' href=');

  return svg.trim();
}
