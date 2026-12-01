import type { ComboOffer } from '@/data/catalog';
export function buildComboOfferPayload(form: { name: string; description: string; price: string; image: string; active: boolean; featured: boolean; freeCombo: boolean; freeDelivery: boolean; items: { variant_id: number | ''; quantity: number }[] }): { name: string; description: string | null; price: number | null; image: string | null; active: boolean; featured: boolean; free_delivery: boolean; items: { variant_id: number; quantity: number }[] };
export function getFeaturedComboOffer(offers: ComboOffer[]): ComboOffer | null;
export function getHeaderComboOffers(offers: ComboOffer[]): ComboOffer[];
export function getOtherAvailableComboOffers(offers: ComboOffer[]): ComboOffer[];
