// Árbol XML intermedio: el mapeo a UBL produce estos objetos planos (fáciles de
// probar) y `renderXml` los convierte con la API DOM que se le inyecte. Así el
// escape de &, < y comillas lo hace el serializador y no código propio.

export interface XmlNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly text: string | null;
  readonly children: readonly XmlNode[];
}

export type XmlContent = string | readonly (XmlNode | null | false)[];

export const NAMESPACES = {
  '': 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
} as const;

const XMLNS = 'http://www.w3.org/2000/xmlns/';

// Caracteres que XML 1.0 no admite ni escapados (controles que llegan al pegar desde Word o PDF).
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

/** Quita caracteres prohibidos en XML 1.0; el escape de &, < y comillas lo hace el serializador. */
export function sanitizeXmlText(value: string): string {
  return value.replace(INVALID_XML_CHARS, '');
}

const INDENT = '  ';

export const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';

/** Lo que el núcleo necesita del entorno: crear documentos y serializarlos. */
export interface XmlTools {
  readonly implementation: DOMImplementation;
  readonly serialize: (doc: Document) => string;
}

/**
 * Crea un nodo con atributos. `content` puede ser texto o una lista de hijos;
 * los null/false de la lista se descartan para escribir hijos opcionales en línea.
 */
export function elWith(name: string, attrs: Readonly<Record<string, string>>, content?: XmlContent): XmlNode {
  if (typeof content === 'string') return { name, attrs, text: content, children: [] };
  const children = (content ?? []).filter((child): child is XmlNode => Boolean(child));
  return { name, attrs, text: null, children };
}

/** Nodo sin atributos. */
export function el(name: string, content?: XmlContent): XmlNode {
  return elWith(name, {}, content);
}

function namespaceOf(qualifiedName: string): string {
  const separator = qualifiedName.indexOf(':');
  const prefix = separator === -1 ? '' : qualifiedName.slice(0, separator);
  const namespace = (NAMESPACES as Record<string, string>)[prefix];
  if (!namespace) throw new Error(`Prefijo sin namespace: ${qualifiedName}`);
  return namespace;
}

function appendNode(doc: Document, parent: Element, node: XmlNode, depth: number): void {
  const element = doc.createElementNS(namespaceOf(node.name), node.name);
  for (const [name, value] of Object.entries(node.attrs)) element.setAttribute(name, sanitizeXmlText(value));

  if (node.text !== null) {
    element.appendChild(doc.createTextNode(sanitizeXmlText(node.text)));
  } else if (node.children.length > 0) {
    appendChildren(doc, element, node.children, depth + 1);
  }
  parent.appendChild(element);
}

// La sangría se agrega como nodos de texto: el serializador la respeta y el
// archivo descargado se puede leer sin un formateador aparte.
function appendChildren(doc: Document, parent: Element, children: readonly XmlNode[], depth: number): void {
  for (const child of children) {
    parent.appendChild(doc.createTextNode(`\n${INDENT.repeat(depth)}`));
    appendNode(doc, parent, child, depth);
  }
  parent.appendChild(doc.createTextNode(`\n${INDENT.repeat(depth - 1)}`));
}

/** Serializa el árbol con la raíz en el namespace por defecto y los prefijos declarados en ella. */
export function renderXml(root: XmlNode, tools: XmlTools): string {
  const doc = tools.implementation.createDocument(namespaceOf(root.name), root.name, null);
  const rootElement = doc.documentElement;
  for (const [prefix, namespace] of Object.entries(NAMESPACES)) {
    if (prefix !== '') rootElement.setAttributeNS(XMLNS, `xmlns:${prefix}`, namespace);
  }
  for (const [name, value] of Object.entries(root.attrs)) rootElement.setAttribute(name, value);
  appendChildren(doc, rootElement, root.children, 1);
  return `${XML_DECLARATION}\n${tools.serialize(doc)}\n`;
}
