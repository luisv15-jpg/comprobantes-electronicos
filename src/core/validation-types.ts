/** Error de validación ligado a un campo del formulario (p. ej. "customer.docNumber"). */
export interface ValidationIssue {
  readonly field: string;
  readonly message: string;
}
