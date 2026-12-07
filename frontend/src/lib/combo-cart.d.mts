export interface ComboSelectionInput {
  variantId: number;
  quantity: number;
}

export interface ComboCartLineInput {
  productId: number;
  variantId?: number;
  comboOfferId?: number;
  quantity: number;
  flexibleCombo?: boolean;
  comboSelections?: ComboSelectionInput[];
}

export type OrderItemPayload =
  | { combo_offer_id: number; quantity: number }
  | { flexible_combo_offer_id: number; quantity: number; selections: { variant_id: number; quantity: number }[] }
  | { variant_id: number; quantity: number };

export function toOrderItemPayload(item: ComboCartLineInput): OrderItemPayload;
export function cartLineId(item: ComboCartLineInput): number;
