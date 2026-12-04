import { describe, expect, it } from 'vitest';
import {
  identityNumberForDocument,
  rucCheckDigit,
  validateDni,
  validateForeignerCard,
  validateIdentityNumber,
  validateRuc,
} from '../identity';

describe('validateRuc', () => {
  it.each([
    ['20000000001', 'RUC de pruebas de SUNAT'],
    ['20948173566', 'cliente ficticio del ejemplo'],
    ['10456789019', 'persona natural'],
    ['15000000008', 'prefijo 15'],
    ['17000000001', 'verificador 11 que se escribe 1'],
    ['20999999990', 'verificador 10 que se escribe 0'],
  ])('acepta %s (%s)', (ruc) => {
    expect(validateRuc(ruc)).toBeNull();
  });

  it('ignora espacios alrededor del número', () => {
    expect(validateRuc(' 20000000001 ')).toBeNull();
  });

  it('rechaza un dígito verificador incorrecto', () => {
    expect(validateRuc('20948173567')).toMatch(/verificador/);
  });

  it.each(['30000000001', '12000000001', '21000000006'])('rechaza el prefijo de %s', (ruc) => {
    expect(validateRuc(ruc)).toMatch(/10, 15, 17 o 20/);
  });

  it('indica cuántos dígitos se escribieron cuando la longitud no es 11', () => {
    expect(validateRuc('2000000000')).toBe('El RUC tiene 11 dígitos; escribiste 10.');
    expect(validateRuc('200000000011')).toMatch(/escribiste 12/);
  });

  it('rechaza letras y el campo vacío', () => {
    expect(validateRuc('2000000000A')).toMatch(/solo lleva números/);
    expect(validateRuc('')).toMatch(/Ingresa/);
  });
});

describe('rucCheckDigit', () => {
  it('calcula el módulo 11 con los pesos 5432765432', () => {
    expect(rucCheckDigit('2000000000')).toBe(1);
    expect(rucCheckDigit('2094817356')).toBe(6);
  });

  it('falla si no recibe exactamente 10 dígitos', () => {
    expect(() => rucCheckDigit('123')).toThrow(RangeError);
    expect(() => rucCheckDigit('20000000AB')).toThrow(RangeError);
  });
});

describe('validateDni', () => {
  it('acepta 8 dígitos', () => {
    expect(validateDni('45678912')).toBeNull();
    expect(validateDni('01234567')).toBeNull();
  });

  it.each(['4567891', '456789123', 'ABCDEFGH', '4567 912'])('rechaza %s', (dni) => {
    expect(validateDni(dni)).toBe('El DNI tiene 8 dígitos.');
  });

  it('pide el número si está vacío', () => {
    expect(validateDni('  ')).toMatch(/Ingresa/);
  });
});

describe('validateForeignerCard', () => {
  it('acepta hasta 12 caracteres alfanuméricos', () => {
    expect(validateForeignerCard('001234567')).toBeNull();
    expect(validateForeignerCard('AB12345678CD')).toBeNull();
  });

  it('rechaza más de 12 caracteres, espacios o símbolos', () => {
    expect(validateForeignerCard('AB12345678CDE')).toMatch(/hasta 12/);
    expect(validateForeignerCard('AB 123')).toMatch(/hasta 12/);
    expect(validateForeignerCard('AB-123')).toMatch(/hasta 12/);
  });

  it('pide el número si está vacío', () => {
    expect(validateForeignerCard('')).toMatch(/Ingresa/);
  });
});

describe('validateIdentityNumber', () => {
  it('delega según el tipo de documento del catálogo 06', () => {
    expect(validateIdentityNumber('6', '20000000001')).toBeNull();
    expect(validateIdentityNumber('1', '123')).toMatch(/DNI/);
    expect(validateIdentityNumber('4', '')).toMatch(/carné/);
  });

  it('no exige número cuando el cliente no tiene documento', () => {
    expect(validateIdentityNumber('0', '')).toBeNull();
  });
});

describe('identityNumberForDocument', () => {
  it('usa un guion para el cliente sin documento', () => {
    expect(identityNumberForDocument('0', '')).toBe('-');
  });

  it('normaliza espacios y mayúsculas del carné', () => {
    expect(identityNumberForDocument('4', ' ab123 ')).toBe('AB123');
  });
});
