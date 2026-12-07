import type { ComboOffer } from '@/data/catalog';

export interface ComboOfferForm {
  name: string;
  description: string;
  price: string;
  image: string;
  active: boolean;
  featured: boolean;
  freeDelivery: boolean;
  items: { variant_id: number | ''; quantity: number }[];
  type?: 'fixed' | 'flexible_weight';
  targetWeightKg?: string;
  pricingMethod?: 'item_total' | 'fixed_price' | 'discount_amount' | 'discount_percent';
  discountValue?: string;
}

export function buildComboOfferPayload(form: ComboOfferForm): {
  name: string;
  description: string | null;
  price: number | null;
  image: string | null;
  active: boolean;
  featured: boolean;
  free_delivery: boolean;
  items: { variant_id: number; quantity: number }[];
  type?: 'flexible_weight';
  target_weight_kg?: number;
  pricing_method?: string;
  discount_value?: number | null;
};
export function getFeaturedComboOffer(offers: ComboOffer[]): ComboOffer | null;
export function getHeaderComboOffers(offers: ComboOffer[]): ComboOffer[];
export function getOtherAvailableComboOffers(offers: ComboOffer[]): ComboOffer[];
export function getFlexibleComboOffers(offers: ComboOffer[]): ComboOffer[];
export function isFlexibleComboOffer(offer: ComboOffer | null | undefined): boolean;
