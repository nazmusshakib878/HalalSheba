export interface ComboCartLineInput {
  productId: number;
  variantId?: number;
  comboOfferId?: number;
  quantity: number;
}

export type OrderItemPayload =
  | { combo_offer_id: number; quantity: number }
  | { variant_id: number; quantity: number };

export function toOrderItemPayload(item: ComboCartLineInput): OrderItemPayload;
export function cartLineId(item: ComboCartLineInput): number;
