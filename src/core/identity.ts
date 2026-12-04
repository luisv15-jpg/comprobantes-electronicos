import type { IdentityDocType } from './catalogs';

const RUC_WEIGHTS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;

/**
 * Prefijos de RUC vigentes: 10 persona natural, 15 y 17 casos especiales de
 * personas naturales (no domiciliados, sucesiones), 20 persona jurídica.
 */
export const RUC_PREFIXES = ['10', '15', '17', '20'] as const;

/**
 * Dígito verificador módulo 11 sobre los 10 primeros dígitos del RUC.
 * 11 - (suma ponderada mod 11); un resultado de 10 se escribe 0 y uno de 11, 1.
 */
export function rucCheckDigit(firstTen: string): number {
  if (!/^\d{10}$/.test(firstTen)) {
    throw new RangeError('Se esperaban 10 dígitos para calcular el verificador');
  }
  const weighted = RUC_WEIGHTS.reduce((acc, weight, index) => acc + weight * Number(firstTen[index]), 0);
  const digit = 11 - (weighted % 11);
  return digit % 10;
}

/** Devuelve el mensaje de error o null si el RUC es válido. */
export function validateRuc(value: string): string | null {
  const ruc = value.trim();
  if (ruc === '') return 'Ingresa el número de RUC.';
  if (!/^\d+$/.test(ruc)) return 'El RUC solo lleva números.';
  if (ruc.length !== 11) return `El RUC tiene 11 dígitos; escribiste ${ruc.length}.`;
  if (!RUC_PREFIXES.some((prefix) => ruc.startsWith(prefix))) {
    return 'El RUC empieza con 10, 15, 17 o 20.';
  }
  if (rucCheckDigit(ruc.slice(0, 10)) !== Number(ruc[10])) {
    return 'El dígito verificador no coincide; revisa el número.';
  }
  return null;
}

export function validateDni(value: string): string | null {
  const dni = value.trim();
  if (dni === '') return 'Ingresa el número de DNI.';
  if (!/^\d{8}$/.test(dni)) return 'El DNI tiene 8 dígitos.';
  return null;
}

export function validateForeignerCard(value: string): string | null {
  const card = value.trim();
  if (card === '') return 'Ingresa el número de carné de extranjería.';
  if (!/^[A-Za-z0-9]{1,12}$/.test(card)) {
    return 'El carné de extranjería admite hasta 12 letras o números, sin espacios.';
  }
  return null;
}

/** Valida el número según el tipo de documento del catálogo 06. */
export function validateIdentityNumber(docType: IdentityDocType, value: string): string | null {
  switch (docType) {
    case '6':
      return validateRuc(value);
    case '1':
      return validateDni(value);
    case '4':
      return validateForeignerCard(value);
    case '0':
      return null;
  }
}

/** Número que va al XML y al QR: sin documento se informa con un guion. */
export function identityNumberForDocument(docType: IdentityDocType, value: string): string {
  if (docType === '0') return '-';
  return value.trim().toUpperCase();
}
