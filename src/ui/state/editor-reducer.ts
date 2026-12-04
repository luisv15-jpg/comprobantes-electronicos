import type { DocumentType, IdentityDocType } from '../../core/catalogs';
import type { Customer, Installment, InvoiceDraft, Item, PaymentMethod } from '../../core/schemas';

export interface EditorState {
  readonly draft: InvoiceDraft;
  /** Campos que el usuario ya dejó (blur): solo esos muestran error. */
  readonly touched: Readonly<Record<string, true>>;
  /** Tras intentar emitir, se muestran todos los errores. */
  readonly showAllErrors: boolean;
}

type TextCustomerField = Exclude<keyof Customer, 'docType'>;
type ItemPatch = Partial<Omit<Item, 'key'>>;
type InstallmentPatch = Partial<Omit<Installment, 'key'>>;

export type EditorAction =
  | { readonly type: 'setDocumentType'; readonly value: DocumentType }
  | { readonly type: 'setIssueDate'; readonly value: string }
  | { readonly type: 'setCustomerDocType'; readonly value: IdentityDocType }
  | { readonly type: 'setCustomerField'; readonly field: TextCustomerField; readonly value: string }
  | { readonly type: 'setPricesIncludeIgv'; readonly value: boolean }
  | { readonly type: 'addItem'; readonly item: Item }
  | { readonly type: 'updateItem'; readonly key: string; readonly patch: ItemPatch }
  | { readonly type: 'removeItem'; readonly key: string }
  | { readonly type: 'setPaymentMethod'; readonly value: PaymentMethod; readonly firstInstallment: Installment }
  | { readonly type: 'addInstallment'; readonly installment: Installment }
  | { readonly type: 'updateInstallment'; readonly key: string; readonly patch: InstallmentPatch }
  | { readonly type: 'removeInstallment'; readonly key: string }
  | { readonly type: 'setInstallmentAmounts'; readonly amounts: readonly string[] }
  | { readonly type: 'touch'; readonly field: string }
  | { readonly type: 'showAllErrors' }
  | { readonly type: 'load'; readonly draft: InvoiceDraft };

export function initialEditorState(draft: InvoiceDraft): EditorState {
  return { draft, touched: {}, showAllErrors: false };
}

function withDraft(state: EditorState, draft: InvoiceDraft): EditorState {
  return { ...state, draft };
}

function updateItem(item: Item, patch: ItemPatch): Item {
  const next = { ...item, ...patch };
  // ICBPER se cobra por bolsa: la unidad tiene que ser NIU.
  return patch.plasticBag ? { ...next, unit: 'NIU' } : next;
}

function paymentReducer(draft: InvoiceDraft, action: EditorAction): InvoiceDraft | null {
  const { payment } = draft;
  switch (action.type) {
    case 'setPaymentMethod': {
      const installments =
        action.value === 'credito' && payment.installments.length === 0 ? [action.firstInstallment] : payment.installments;
      return { ...draft, payment: { method: action.value, installments } };
    }
    case 'addInstallment':
      return { ...draft, payment: { ...payment, installments: [...payment.installments, action.installment] } };
    case 'updateInstallment':
      return {
        ...draft,
        payment: {
          ...payment,
          installments: payment.installments.map((installment) =>
            installment.key === action.key ? { ...installment, ...action.patch } : installment,
          ),
        },
      };
    case 'removeInstallment':
      return {
        ...draft,
        payment: { ...payment, installments: payment.installments.filter((installment) => installment.key !== action.key) },
      };
    case 'setInstallmentAmounts':
      return {
        ...draft,
        payment: {
          ...payment,
          installments: payment.installments.map((installment, index) => ({
            ...installment,
            amount: action.amounts[index] ?? installment.amount,
          })),
        },
      };
    default:
      return null;
  }
}

function draftReducer(draft: InvoiceDraft, action: EditorAction): InvoiceDraft | null {
  switch (action.type) {
    case 'setIssueDate':
      return { ...draft, issueDate: action.value };
    case 'setCustomerDocType':
      return {
        ...draft,
        customer: { ...draft.customer, docType: action.value, docNumber: action.value === '0' ? '' : draft.customer.docNumber },
      };
    case 'setCustomerField':
      return { ...draft, customer: { ...draft.customer, [action.field]: action.value } };
    case 'setPricesIncludeIgv':
      return { ...draft, pricesIncludeIgv: action.value };
    case 'addItem':
      return { ...draft, items: [...draft.items, action.item] };
    case 'updateItem':
      return { ...draft, items: draft.items.map((item) => (item.key === action.key ? updateItem(item, action.patch) : item)) };
    case 'removeItem':
      return { ...draft, items: draft.items.filter((item) => item.key !== action.key) };
    default:
      return paymentReducer(draft, action);
  }
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'touch':
      return state.touched[action.field] ? state : { ...state, touched: { ...state.touched, [action.field]: true } };
    case 'showAllErrors':
      return { ...state, showAllErrors: true };
    case 'load':
      return initialEditorState(action.draft);
    case 'setDocumentType':
      // La regla del tipo de documento del cliente cambia con el comprobante: se muestra de inmediato.
      return {
        ...state,
        draft: { ...state.draft, type: action.value },
        touched: { ...state.touched, 'customer.docType': true },
      };
    default: {
      const draft = draftReducer(state.draft, action);
      return draft ? withDraft(state, draft) : state;
    }
  }
}
