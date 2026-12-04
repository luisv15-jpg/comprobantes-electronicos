let sequence = 0;

/** Clave estable para ítems y cuotas (sirve de key de React y de id de campo). */
export function makeKey(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${sequence}`;
}
