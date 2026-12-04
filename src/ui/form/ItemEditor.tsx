import { Trash2 } from 'lucide-react';
import type { Dispatch, ReactNode } from 'react';
import { IGV_AFFECTATIONS, IGV_AFFECTATION_CODES, UNIT_CODES, UNIT_CODE_LIST } from '../../core/catalogs';
import type { ComputedLine } from '../../core/document';
import { formatMoney } from '../../core/money';
import { itemField } from '../../core/validation';
import { fieldId } from '../field-ids';
import type { EditorAction } from '../state/editor-reducer';
import { SelectField, TextField } from './Field';

interface ItemEditorProps {
  readonly line: ComputedLine;
  readonly index: number;
  readonly pricesIncludeIgv: boolean;
  readonly dispatch: Dispatch<EditorAction>;
  readonly onRemove: (key: string) => void;
}

type ItemPatch = Extract<EditorAction, { type: 'updateItem' }>['patch'];

const UNIT_OPTIONS = UNIT_CODE_LIST.map((code) => ({ value: code, label: `${code} · ${UNIT_CODES[code]}` }));
const AFFECTATION_OPTIONS = IGV_AFFECTATION_CODES.map((code) => ({ value: code, label: `${code} · ${IGV_AFFECTATIONS[code]}` }));

function priceLabel(pricesIncludeIgv: boolean, taxed: boolean): string {
  if (!taxed) return 'Precio unitario';
  return pricesIncludeIgv ? 'Precio unit. con IGV' : 'Valor unit. sin IGV';
}

export function ItemEditor({ line, index, pricesIncludeIgv, dispatch, onRemove }: ItemEditorProps): ReactNode {
  const { item, amounts } = line;
  const number = index + 1;
  const update = (patch: ItemPatch): void => dispatch({ type: 'updateItem', key: item.key, patch });
  const taxed = item.affectation === '10';
  const bagId = fieldId(`items.${item.key}.plasticBag`);

  return (
    <div className="item-editor" role="group" aria-labelledby={`item-title-${item.key}`}>
      <div className="item-head">
        <h3 className="item-title" id={`item-title-${item.key}`}>
          Ítem {number}
        </h3>
        <button
          type="button"
          className="icon-button"
          aria-label={`Quitar ítem ${number}${item.description ? `: ${item.description}` : ''}`}
          title="Quitar ítem"
          onClick={() => onRemove(item.key)}
        >
          <Trash2 aria-hidden="true" size={18} strokeWidth={1.75} />
        </button>
      </div>
      <div className="grid grid--item">
        <TextField
          path={itemField(item.key, 'description')}
          className="item-description"
          label="Descripción"
          required
          maxLength={500}
          value={item.description}
          onChange={(description) => update({ description })}
        />
        <TextField
          path={itemField(item.key, 'code')}
          className="item-code"
          label="Código"
          maxLength={30}
          value={item.code}
          onChange={(code) => update({ code })}
        />
        <SelectField
          path={`items.${item.key}.unit`}
          label="Unidad"
          value={item.unit}
          options={UNIT_OPTIONS}
          onChange={(unit) => update({ unit })}
        />
        <TextField
          path={itemField(item.key, 'quantity')}
          label="Cantidad"
          required
          numeric
          inputMode="decimal"
          maxLength={20}
          value={item.quantity}
          onChange={(quantity) => update({ quantity })}
        />
        <TextField
          path={itemField(item.key, 'unitPrice')}
          label={priceLabel(pricesIncludeIgv, taxed)}
          required
          numeric
          inputMode="decimal"
          maxLength={20}
          value={item.unitPrice}
          onChange={(unitPrice) => update({ unitPrice })}
        />
        <SelectField
          path={`items.${item.key}.affectation`}
          className="item-affectation"
          label="Afectación IGV"
          value={item.affectation}
          options={AFFECTATION_OPTIONS}
          onChange={(affectation) => update({ affectation })}
        />
      </div>
      <div className="item-foot">
        <label className="checkbox" htmlFor={bagId}>
          <input
            id={bagId}
            type="checkbox"
            checked={item.plasticBag}
            onChange={(event) => update({ plasticBag: event.target.checked })}
          />
          <span>Bolsa plástica (ICBPER S/ 0.50 c/u)</span>
        </label>
        <p className="item-amount tabular">
          <span className="item-amount-detail">
            Valor {formatMoney(amounts.value)} · IGV {formatMoney(amounts.igv)}
            {item.plasticBag ? ` · ICBPER ${formatMoney(amounts.icbper)}` : ''}
          </span>
          <span className="item-amount-total">
            <span className="visually-hidden">Importe del ítem {number}: </span>
            {formatMoney(amounts.total)}
          </span>
        </p>
      </div>
    </div>
  );
}
