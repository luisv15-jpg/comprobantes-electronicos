import { createContext, useContext } from 'react';

export interface FormErrors {
  /** Error visible del campo: solo si el usuario ya salió de él o intentó emitir. */
  readonly errorFor: (path: string) => string | undefined;
  readonly touch: (path: string) => void;
}

export const FormErrorsContext = createContext<FormErrors>({
  errorFor: () => undefined,
  touch: () => undefined,
});

export function useFormErrors(): FormErrors {
  return useContext(FormErrorsContext);
}
