import type { ReactNode } from 'react';

interface SegmentedRadioProps<T extends string> {
  readonly name: string;
  readonly legend: string;
  readonly value: T;
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: string }>;
  readonly onChange: (value: T) => void;
  readonly id?: string;
  readonly legendHidden?: boolean;
}

/** Grupo de radios nativos con aspecto de selector: las flechas del teclado funcionan solas. */
export function SegmentedRadio<T extends string>(props: SegmentedRadioProps<T>): ReactNode {
  const { name, legend, value, options, onChange, id, legendHidden } = props;
  return (
    <fieldset className="segmented" id={id}>
      <legend className={legendHidden ? 'visually-hidden' : 'field-label'}>{legend}</legend>
      <div className="segmented-options">
        {options.map((option) => (
          <label key={option.value} className="segmented-option">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
