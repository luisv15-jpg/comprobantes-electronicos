import { describe, expect, it } from 'vitest';
import { tokenizeXml } from '../xml/highlight';

describe('tokenizeXml', () => {
  it('no pierde ni agrega caracteres', () => {
    const xml = '<?xml version="1.0"?>\n<a x="1" y=\'2\'>\n  <b:c/>texto &amp; más<!-- nota --></a>\n';
    expect(tokenizeXml(xml).map((token) => token.text).join('')).toBe(xml);
  });

  it('distingue etiquetas, atributos, valores y texto', () => {
    const tokens = tokenizeXml('<cbc:ID schemeID="6">20000000001</cbc:ID>');
    expect(tokens).toEqual([
      { kind: 'punct', text: '<' },
      { kind: 'tag', text: 'cbc:ID' },
      { kind: 'text', text: ' ' },
      { kind: 'attr', text: 'schemeID' },
      { kind: 'punct', text: '=' },
      { kind: 'value', text: '"6"' },
      { kind: 'punct', text: '>' },
      { kind: 'text', text: '20000000001' },
      { kind: 'punct', text: '</' },
      { kind: 'tag', text: 'cbc:ID' },
      { kind: 'punct', text: '>' },
    ]);
  });

  it('reconoce declaración, comentarios y etiquetas vacías', () => {
    const kinds = tokenizeXml('<?xml version="1.0"?><!-- c --><ext:ExtensionContent/>').map((token) => token.kind);
    expect(kinds).toEqual(['decl', 'comment', 'punct', 'tag', 'punct']);
  });

  it('tolera un documento truncado', () => {
    const tokens = tokenizeXml('<a>sin cerrar <b');
    expect(tokens.map((token) => token.text).join('')).toBe('<a>sin cerrar <b');
  });
});
