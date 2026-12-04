// Tokenizador mínimo para resaltar el XML que genera la app. No es un parser
// general: asume XML bien formado (lo produce el serializador del navegador).
// Los tokens se pintan como <span> en React, sin innerHTML.

export type XmlTokenKind = 'punct' | 'tag' | 'attr' | 'value' | 'text' | 'decl' | 'comment';

export interface XmlToken {
  readonly kind: XmlTokenKind;
  readonly text: string;
}

const ATTRIBUTE = /^(\s+)([^\s=/>]+)(=)("[^"]*"|'[^']*')/;

function tokenizeTag(source: string, tokens: XmlToken[]): void {
  const closing = source.startsWith('</');
  const opener = closing ? '</' : '<';
  const closer = ['/>', '>'].find((end) => source.endsWith(end)) ?? '';
  const inner = source.slice(opener.length, source.length - closer.length);
  const nameMatch = /^[^\s/>]+/.exec(inner);
  const name = nameMatch ? nameMatch[0] : '';

  tokens.push({ kind: 'punct', text: opener }, { kind: 'tag', text: name });
  let rest = inner.slice(name.length);
  let match = ATTRIBUTE.exec(rest);
  while (match) {
    const [whole, space = '', attr = '', equals = '', value = ''] = match;
    tokens.push({ kind: 'text', text: space }, { kind: 'attr', text: attr }, { kind: 'punct', text: equals });
    tokens.push({ kind: 'value', text: value });
    rest = rest.slice(whole.length);
    match = ATTRIBUTE.exec(rest);
  }
  if (rest) tokens.push({ kind: 'text', text: rest });
  if (closer) tokens.push({ kind: 'punct', text: closer });
}

function endOf(xml: string, from: number, terminator: string): number {
  const index = xml.indexOf(terminator, from);
  return index === -1 ? xml.length : index + terminator.length;
}

export function tokenizeXml(xml: string): XmlToken[] {
  const tokens: XmlToken[] = [];
  let position = 0;
  while (position < xml.length) {
    const lt = xml.indexOf('<', position);
    if (lt === -1) {
      tokens.push({ kind: 'text', text: xml.slice(position) });
      break;
    }
    if (lt > position) tokens.push({ kind: 'text', text: xml.slice(position, lt) });

    let end: number;
    if (xml.startsWith('<?', lt)) {
      end = endOf(xml, lt, '?>');
      tokens.push({ kind: 'decl', text: xml.slice(lt, end) });
    } else if (xml.startsWith('<!--', lt)) {
      end = endOf(xml, lt, '-->');
      tokens.push({ kind: 'comment', text: xml.slice(lt, end) });
    } else {
      end = endOf(xml, lt, '>');
      tokenizeTag(xml.slice(lt, end), tokens);
    }
    position = end;
  }
  return tokens;
}
