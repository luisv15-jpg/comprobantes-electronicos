import type Big from 'big.js';
import type { Dispatch, ReactNode } from 'react';
import { IDENTITY_DOC_TYPES, IDENTITY_DOC_TYPE_CODES, type IdentityDocType } from '../../core/catalogs';
import type { InvoiceDraft } from '../../core/schemas';
import { receiptNeedsIdentification } from '../../core/validation';
import type { EditorAction } from '../state/editor-reducer';
import { SelectField, TextField } from './Field';

interface CustomerSectionProps {
  readonly draft: InvoiceDraft;
  readonly total: Big;
  readonly dispatch: Dispatch<EditorAction>;
}

const DOC_TYPE_OPTIONS = IDENTITY_DOC_TYPE_CODES.map((code) => ({ value: code, label: `${code} · ${IDENTITY_DOC_TYPES[code]}` }));

const NUMBER_HINTS: Readonly<Record<IdentityDocType, string>> = {
  '6': '11 dígitos; se comprueba el dígito verificador.',
  '1': '8 dígitos.',
  '4': 'Hasta 12 letras o números.',
  '0': 'Sin documento: solo en boletas de hasta S/ 700.00.',
};

const NUMBER_LENGTH: Readonly<Record<IdentityDocType, number>> = { '6': 11, '1': 8, '4': 12, '0': 0 };

function nameHint(draft: InvoiceDraft): string | undefined {
  if (draft.customer.docType === '0') return 'Opcional. Si queda vacío se imprime CLIENTES VARIOS.';
  return undefined;
}

export function CustomerSection({ draft, total, dispatch }: CustomerSectionProps): ReactNode {
  const { customer } = draft;
  const isInvoice = draft.type === '01';
  const noDocument = customer.docType === '0';
  const setField = (field: 'docNumber' | 'name' | 'address') => (value: string) =>
    dispatch({ type: 'setCustomerField', field, value });

  const needsId = !isInvoice && receiptNeedsIdentification(total);
  return (
    <section className="form-section" aria-labelledby="sec-cliente">
      <h2 id="sec-cliente" className="section-title">
        Cliente
      </h2>
      {needsId ? (
        <p className="section-note">La boleta supera S/ 700.00: identifica al cliente con su documento y nombre.</p>
      ) : null}
      <div className="grid grid--customer">
        <SelectField
          path="customer.docType"
          label="Tipo de documento"
          value={customer.docType}
          options={DOC_TYPE_OPTIONS}
          onChange={(value) => dispatch({ type: 'setCustomerDocType', value })}
        />
        <TextField
          path="customer.docNumber"
          label="Número de documento"
          required={!noDocument}
          disabled={noDocument}
          inputMode={customer.docType === '4' ? 'text' : 'numeric'}
          maxLength={NUMBER_LENGTH[customer.docType] || undefined}
          hint={NUMBER_HINTS[customer.docType]}
          value={customer.docNumber}
          onChange={setField('docNumber')}
        />
        <TextField
          path="customer.name"
          className="span-2"
          label={isInvoice ? 'Razón social' : 'Nombre o razón social'}
          required={!noDocument}
          maxLength={200}
          hint={nameHint(draft)}
          value={customer.name}
          onChange={setField('name')}
        />
        <TextField
          path="customer.address"
          className="span-2"
          label="Dirección"
          required={isInvoice}
          maxLength={200}
          hint={isInvoice ? 'Dirección fiscal; obligatoria en facturas.' : 'Opcional en boletas.'}
          value={customer.address}
          onChange={setField('address')}
        />
      </div>
    </section>
  );
}
