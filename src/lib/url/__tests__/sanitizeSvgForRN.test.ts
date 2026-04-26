import { sanitizeSvgForRN } from '../sanitizeSvgForRN';

describe('sanitizeSvgForRN', () => {
  it('removes XML prolog', () => {
    const input = '<?xml version="1.0" encoding="utf-8"?>\n<svg><path d="M0 0"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg><path d="M0 0"/></svg>');
  });

  it('removes single-line DOCTYPE', () => {
    const input =
      '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg></svg>');
  });

  it('removes multi-line DOCTYPE with internal subset', () => {
    const input = `<!DOCTYPE svg [\n  <!ENTITY foo "bar">\n]>\n<svg></svg>`;
    expect(sanitizeSvgForRN(input)).toBe('<svg></svg>');
  });

  it('removes HTML comments', () => {
    const input = '<!-- Generator: Adobe Illustrator -->\n<svg><!-- inner --></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg></svg>');
  });

  it('inlines <style> class rules as style="" attributes on matching elements', () => {
    const input = '<svg><style>.a{fill:red}</style><path class="a"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg><path style="fill:red"/></svg>');
  });

  it('supports multiple selectors sharing declarations', () => {
    const input =
      '<svg><style>.a, .b { fill: #fff; } .b { stroke: #000; }</style>' +
      '<path class="a"/><path class="b"/></svg>';
    const output = sanitizeSvgForRN(input);
    expect(output).toContain('<path style="fill:#fff"/>');
    expect(output).toContain('<path style="fill:#fff;stroke:#000"/>');
  });

  it('merges declarations from multiple classes on the same element (last wins)', () => {
    const input =
      '<svg><style>.a{fill:red;opacity:.5}.b{fill:#00f}</style>' +
      '<path class="a b"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe(
      '<svg><path style="fill:#00f;opacity:.5"/></svg>',
    );
  });

  it('strips CSS comments inside <style>', () => {
    const input = '<svg><style>/* note */.a{fill:red}</style><path class="a"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg><path style="fill:red"/></svg>');
  });

  it('removes orphan class attributes when no rules apply', () => {
    const input = '<svg><path class="nope"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg><path/></svg>');
  });

  it('strips unsupported attributes (enable-background, xml:space, xmlns:xlink)', () => {
    const input =
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" enable-background="new 0 0 10 10" xml:space="preserve"><path/></svg>';
    const output = sanitizeSvgForRN(input);
    expect(output).not.toContain('enable-background');
    expect(output).not.toContain('xml:space');
    expect(output).not.toContain('xmlns:xlink');
    expect(output).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
  });

  it('remaps xlink:href to href', () => {
    const input = '<svg><use xlink:href="#id"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe('<svg><use href="#id"/></svg>');
  });

  it('preserves path geometry and fills', () => {
    const input =
      '<?xml version="1.0"?><svg viewBox="0 0 10 10"><path fill="#231F20" d="M0 0L10 10"/></svg>';
    expect(sanitizeSvgForRN(input)).toBe(
      '<svg viewBox="0 0 10 10"><path fill="#231F20" d="M0 0L10 10"/></svg>',
    );
  });

  it('returns empty string untouched', () => {
    expect(sanitizeSvgForRN('')).toBe('');
  });

  it('is idempotent', () => {
    const input =
      '<?xml version="1.0"?>\n<!-- hi -->\n<svg enable-background="new"><style>.a{fill:red}</style><path class="a"/></svg>';
    const once = sanitizeSvgForRN(input);
    const twice = sanitizeSvgForRN(once);
    expect(twice).toBe(once);
    expect(once).toContain('<path style="fill:red"/>');
  });

  it('sanitizes a realistic Adobe Illustrator SVG inlining class styles', () => {
    const input = `<?xml version="1.0" encoding="utf-8"?>
<!-- Generator: Adobe Illustrator 23.0.1 -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  viewBox="0 0 600 600" enable-background="new 0 0 600 600" xml:space="preserve">
<style type="text/css">
  .st0{fill-rule:evenodd;clip-rule:evenodd;}
  .st1{fill-rule:evenodd;clip-rule:evenodd;fill:#FFFFFF;}
</style>
<g>
  <path class="st0" d="M179 46"/>
  <path class="st1" d="M100 100"/>
</g>
</svg>`;
    const output = sanitizeSvgForRN(input);
    expect(output).not.toContain('<?xml');
    expect(output).not.toContain('<!DOCTYPE');
    expect(output).not.toContain('<!--');
    expect(output).not.toContain('<style');
    expect(output).not.toContain('enable-background');
    expect(output).not.toContain('xml:space');
    expect(output).not.toContain('xmlns:xlink');
    expect(output).toContain(
      '<path style="fill-rule:evenodd;clip-rule:evenodd" d="M179 46"/>',
    );
    expect(output).toContain(
      '<path style="fill-rule:evenodd;clip-rule:evenodd;fill:#FFFFFF" d="M100 100"/>',
    );
    expect(output).toMatch(/^<svg /);
  });
});
