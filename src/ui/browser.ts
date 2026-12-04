import type { XmlTools } from '../core/xml/xml-tree';

/** API XML del navegador para el núcleo (en las pruebas se usa la de jsdom). */
export const browserXmlTools: XmlTools = {
  implementation: document.implementation,
  serialize: (doc) => new XMLSerializer().serializeToString(doc),
};

/** Descarga un texto como archivo sin pasar por un servidor. */
export function downloadText(content: string, fileName: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revocar en el mismo tick cancela la descarga en algunos navegadores.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copia al portapapeles; false si el navegador no lo permite (p. ej. sin HTTPS). */
export async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
