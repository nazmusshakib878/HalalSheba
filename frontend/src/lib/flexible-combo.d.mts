import type { ComboOffer, ComboOfferItem } from '@/data/catalog';

export interface FlexibleComboLine extends ComboOfferItem {
  quantity: number;
  lineWeightKg: number;
}

export interface FlexibleComboTotals {
  totalWeightKg: number;
  subtotal: number;
  payable: number;
  savings: number;
  lines: FlexibleComboLine[];
}

export interface FlexibleComboState extends FlexibleComboTotals {
  status: 'below' | 'above' | 'exact';
  target: number;
  message: string;
  canAdd: boolean;
}

export function isFlexibleComboOffer(offer: ComboOffer | null | undefined): boolean;
export function formatKg(value: number): string;
export function flexibleComboTotals(offer: ComboOffer, selections: Record<number, number>): FlexibleComboTotals;
export function flexibleComboState(offer: ComboOffer, selections: Record<number, number>): FlexibleComboState;
