import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type Dispatch, type ReactNode } from 'react';
import type { ComputedLine } from '../../core/document';
import { blankItem } from '../../core/sample';
import { ITEMS_FIELD, itemField } from '../../core/validation';
import { fieldId } from '../field-ids';
import { makeKey } from '../keys';
import type { EditorAction } from '../state/editor-reducer';
import { FieldError } from './Field';
import { useFormErrors } from './form-context';
import { ItemEditor } from './ItemEditor';

const ADD_BUTTON = '__agregar__';

interface ItemsSectionProps {
  readonly lines: readonly ComputedLine[];
  readonly pricesIncludeIgv: boolean;
  readonly dispatch: Dispatch<EditorAction>;
}

export function ItemsSection({ lines, pricesIncludeIgv, dispatch }: ItemsSectionProps): ReactNode {
  const { errorFor } = useFormErrors();
  const listError = errorFor(ITEMS_FIELD);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  // Tras agregar o quitar, el foco va a una descripción (o al botón Agregar) para no caer en <body>.
  const [focusKey, setFocusKey] = useState<string | null>(null);

  useEffect(() => {
    if (focusKey === null) return;
    const target = focusKey === ADD_BUTTON ? addButtonRef.current : document.getElementById(fieldId(itemField(focusKey, 'description')));
    target?.focus();
    setFocusKey(null);
  }, [focusKey]);

  const removeItem = (key: string): void => {
    const index = lines.findIndex((line) => line.item.key === key);
    const neighbour = lines[index + 1] ?? lines[index - 1];
    dispatch({ type: 'removeItem', key });
    setFocusKey(neighbour ? neighbour.item.key : ADD_BUTTON);
  };

  const addItem = (): void => {
    const key = makeKey('item');
    dispatch({ type: 'addItem', item: blankItem(key) });
    setFocusKey(key);
  };

  return (
    <section className="form-section" aria-labelledby="sec-detalle">
      <div className="section-head">
        <h2 id="sec-detalle" className="section-title">
          Detalle
        </h2>
        <label className="checkbox checkbox--switch">
          <input
            type="checkbox"
            checked={pricesIncludeIgv}
            onChange={(event) => dispatch({ type: 'setPricesIncludeIgv', value: event.target.checked })}
          />
          <span>Los precios incluyen IGV</span>
        </label>
      </div>
      <div id={fieldId(ITEMS_FIELD)} tabIndex={-1} className="items-anchor">
        {lines.length === 0 ? (
          <p className="empty-inline">Sin ítems. Agrega al menos uno para emitir.</p>
        ) : (
          <div className="item-list">
            {lines.map((line, index) => (
              <ItemEditor
                key={line.item.key}
                line={line}
                index={index}
                pricesIncludeIgv={pricesIncludeIgv}
                dispatch={dispatch}
                onRemove={removeItem}
              />
            ))}
          </div>
        )}
        {listError ? <FieldError path={ITEMS_FIELD} message={listError} /> : null}
      </div>
      <button type="button" className="button button--secondary" onClick={addItem} ref={addButtonRef}>
        <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
        Agregar ítem
      </button>
    </section>
  );
}
