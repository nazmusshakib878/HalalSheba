"use client";

import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { notifyCatalogUpdated } from '@/context/CatalogContext';
import { buildComboOfferPayload } from '@/lib/combo-promotion.mjs';
import { money, Notice, Table, useData } from './shared';
import type { Row } from './Products';

type ComboItemForm = { variant_id: number | ''; quantity: number };
type ComboForm = {
  name: string; description: string; price: string; image: string; active: boolean; featured: boolean; freeDelivery: boolean;
  items: ComboItemForm[];
  type: 'fixed' | 'flexible_weight';
  targetWeightKg: string;
  pricingMethod: 'item_total' | 'fixed_price' | 'discount_amount' | 'discount_percent';
  discountValue: string;
};

const blankForm = (): ComboForm => ({
  name: '', description: '', price: '', image: '', active: true, featured: true, freeDelivery: false,
  items: [{ variant_id: '', quantity: 1 }, { variant_id: '', quantity: 1 }],
  type: 'fixed', targetWeightKg: '3', pricingMethod: 'item_total', discountValue: '',
});

export function ComboOffers() {
  const offers = useData<Row[]>('admin/combo-offers');
  const products = useData<Row[]>('admin/products');
  const [form, setForm] = useState<ComboForm>(blankForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [imageBusy, setImageBusy] = useState(false);

  const variants = useMemo(() => (products.data ?? []).filter((product) => product.active && !product.deleted_at)
    .flatMap((product) => (product.variants ?? []).filter((variant: Row) => variant.active).map((variant: Row) => ({
      id: Number(variant.id),
      productName: String(product.name),
      name: String(variant.name),
      price: Number(variant.price),
      weightKg: variant.weight_kg != null && Number(variant.weight_kg) > 0 ? Number(variant.weight_kg) : null,
      available: Math.max(0, Number(variant.physical ?? 0) - Number(variant.reserved ?? 0)),
      label: `${product.name} · ${variant.name} — ${money(Number(variant.price))}`,
    }))), [products.data]);

  const componentTotal = form.items.reduce((sum, item) => {
    const variant = variants.find((entry) => entry.id === Number(item.variant_id));
    return sum + (variant?.price ?? 0) * Math.max(0, Number(item.quantity) || 0);
  }, 0);
  const savings = componentTotal - Math.round((Number(form.price) || 0) * 100);

  const resetForm = () => { setEditingId(null); setForm(blankForm()); };
  const editOffer = (offer: Row) => {
    const freeDelivery = Boolean(offer.free_delivery ?? offer.freeDelivery);
    const pricingMethod = (offer.pricing_method ?? 'item_total') as ComboForm['pricingMethod'];
    setEditingId(Number(offer.id));
    setForm({
      name: offer.name,
      description: offer.description ?? '',
      price: String(Number(offer.price) / 100),
      image: offer.image ?? '',
      active: Boolean(offer.active),
      featured: Boolean(offer.featured),
      freeDelivery,
      items: offer.items.map((item: Row) => ({ variant_id: Number(item.variant_id), quantity: Number(item.quantity) })),
      type: offer.type === 'flexible_weight' ? 'flexible_weight' : 'fixed',
      targetWeightKg: String(offer.target_weight_kg ?? 3),
      pricingMethod,
      // Discount amounts are stored in paisa; percentages as a plain number.
      discountValue: offer.discount_value == null ? '' : pricingMethod === 'discount_amount' ? String(Number(offer.discount_value) / 100) : String(offer.discount_value),
    });
    setMessage('');
  };

  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setIsError(true); setMessage('Choose a JPG, PNG or WebP image.'); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setIsError(true); setMessage('Combo image must be 5 MB or smaller.'); return;
    }
    setImageBusy(true); setMessage('');
    try {
      const body = new FormData();
      body.append('image', file);
      const result = await api<{ url: string }>('admin/images', { method: 'POST', body });
      setForm((current) => ({ ...current, image: result.url }));
      setIsError(false); setMessage('Campaign image uploaded. Save the combo to publish it.');
    } catch (error) {
      setIsError(true); setMessage((error as Error).message);
    } finally { setImageBusy(false); }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage('');
    const ids = form.items.map((item) => Number(item.variant_id));
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
      setIsError(true); setMessage('Choose a different active product variant for each combo item.'); return;
    }
    if (form.type === 'flexible_weight') {
      if (!(Number(form.targetWeightKg) > 0)) {
        setIsError(true); setMessage('Enter a target total weight above 0 KG.'); return;
      }
      if (form.pricingMethod === 'fixed_price' && (form.price.trim() === '' || Number(form.price) < 0)) {
        setIsError(true); setMessage('Enter the fixed combo price (৳) for this flexible combo.'); return;
      }
      if (form.pricingMethod === 'discount_percent' && (!(Number(form.discountValue) >= 1) || Number(form.discountValue) > 100)) {
        setIsError(true); setMessage('Enter a discount percentage between 1 and 100.'); return;
      }
      if (form.pricingMethod === 'discount_amount' && !(Number(form.discountValue) >= 0)) {
        setIsError(true); setMessage('Enter a discount amount of ৳0 or more.'); return;
      }
    } else if (form.price.trim() !== '' && (Number(form.price) < 0 || Math.round(Number(form.price) * 100) > componentTotal)) {
      setIsError(true); setMessage('Enter a combo price from ৳0 up to the current item total.'); return;
    }
    setBusy(true);
    try {
      await api(`admin/combo-offers${editingId ? `/${editingId}` : ''}`, {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(buildComboOfferPayload(form)),
      });
      notifyCatalogUpdated();
      await offers.reload();
      setIsError(false); setMessage(editingId ? 'Combo offer updated.' : 'Combo offer created.');
      resetForm();
    } catch (error) {
      setIsError(true); setMessage((error as Error).message);
    } finally { setBusy(false); }
  };

  const updateItem = (index: number, patch: Partial<ComboItemForm>) => setForm((current) => ({
    ...current,
    items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
  }));

  const deleteOffer = async (offer: Row) => {
    if (!window.confirm(`Permanently delete ${offer.name}? This cannot be undone.`)) return;
    setDeletingId(Number(offer.id)); setMessage('');
    try {
      await api(`admin/combo-offers/${offer.id}`, { method: 'DELETE' });
      if (editingId === Number(offer.id)) resetForm();
      notifyCatalogUpdated();
      await offers.reload();
      setIsError(false); setMessage('Combo offer permanently deleted. Existing order history was kept.');
    } catch (error) {
      setIsError(true); setMessage((error as Error).message);
    } finally { setDeletingId(null); }
  };

  const toggleOfferActive = async (offer: Row) => {
    setBusy(true); setMessage('');
    try {
      const result = await api<{ active: boolean }>(`admin/combo-offers/${offer.id}/toggle-active`, { method: 'POST' });
      notifyCatalogUpdated();
      await offers.reload();
      setIsError(false); setMessage(result.active ? 'Combo offer is now live.' : 'Combo offer is now inactive.');
    } catch (error) {
      setIsError(true); setMessage((error as Error).message);
    } finally { setBusy(false); }
  };

  return <>
    <div className="toolbar">
      <div><h1>Combo Offers</h1><p className="muted">Build multi-product bundles, set the bundle price, and choose when each offer is live.</p></div>
      {!editingId && <button type="button" onClick={() => { resetForm(); document.getElementById('combo-offer-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>+ Create combo</button>}
    </div>
    <Notice text={message || offers.error || products.error} error={isError || Boolean(offers.error || products.error)} />

    <section className="combo-offer-editor panel" id="combo-offer-editor">
      <div className="toolbar" style={{ marginTop: 0 }}>
        <div><h2>{editingId ? 'Edit combo offer' : 'Create a combo offer'}</h2><p className="muted">Choose one or more distinct variants — a combo can be built on a single product too. Customer orders reserve every item in the bundle.</p></div>
        {editingId && <button type="button" className="secondary" disabled={imageBusy || busy} onClick={resetForm}>Cancel edit</button>}
      </div>
      <form onSubmit={submit}>
        <div className="grid">
          <label>Offer name<input required maxLength={255} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Honey & Ghee Family Combo" /></label>
          <label>Combo type<select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as ComboForm['type'], freeDelivery: event.target.value === 'flexible_weight' ? true : current.freeDelivery }))}>
            <option value="fixed">Fixed Product Combo</option>
            <option value="flexible_weight">Flexible Weight-Based Combo</option>
          </select></label>
          <label className="span-2">Short description<textarea maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="A short description customers will see" /></label>
          {form.type === 'flexible_weight' ? (
            <div className="combo-price-choice span-2">
              <label>Target total weight (KG)<input type="number" min="0.001" step="0.001" required value={form.targetWeightKg} onChange={(event) => setForm((current) => ({ ...current, targetWeightKg: event.target.value }))} /></label>
              <label>Pricing method<select value={form.pricingMethod} onChange={(event) => setForm((current) => ({ ...current, pricingMethod: event.target.value as ComboForm['pricingMethod'] }))}>
                <option value="item_total">Current item total</option>
                <option value="fixed_price">Fixed combo price</option>
                <option value="discount_amount">Discount amount (৳)</option>
                <option value="discount_percent">Discount percentage (%)</option>
              </select></label>
              {form.pricingMethod === 'fixed_price' && (
                <label>Fixed combo price (৳)<input type="number" min="0" step="0.01" required value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} /></label>
              )}
              {form.pricingMethod === 'discount_amount' && (
                <label>Discount amount (৳)<input type="number" min="0" step="0.01" required value={form.discountValue} onChange={(event) => setForm((current) => ({ ...current, discountValue: event.target.value }))} /></label>
              )}
              {form.pricingMethod === 'discount_percent' && (
                <label>Discount percentage (%)<input type="number" min="1" max="100" step="1" required value={form.discountValue} onChange={(event) => setForm((current) => ({ ...current, discountValue: event.target.value }))} /></label>
              )}
              <label className="check"><input type="checkbox" checked={Boolean(form.freeDelivery)} onChange={(event) => setForm((current) => ({ ...current, freeDelivery: event.target.checked }))} />Free delivery when the selection totals exactly the target weight</label>
              <p className="muted">Customers pick any of the eligible variants below until the total weight matches the target exactly. The server re-checks the weight, prices and stock on every order.</p>
            </div>
          ) : (
            <div className="combo-price-choice span-2">
              <label>Combo price (৳)<input type="number" min="0" step="0.01" placeholder="Optional — blank uses current item total" value={form.price} onChange={(event) => setForm((current) => ({ ...current, price: event.target.value }))} /></label>
              <label className="check"><input type="checkbox" checked={Boolean(form.freeDelivery)} onChange={(event) => setForm((current) => ({ ...current, freeDelivery: event.target.checked }))} />Free delivery with this combo</label>
              <p className="muted">Free delivery is optional. Enter a discounted price or leave it blank for the current item total.</p>
            </div>
          )}
        </div>

        <div className="combo-campaign-upload">
          <div>
            <h3>Advertisement image</h3>
            <p className="muted">Use a clear landscape product or combo photo (JPG, PNG or WebP, up to 5 MB).</p>
            <label className="button secondary combo-image-picker">{imageBusy ? 'Uploading image…' : form.image ? 'Change image' : 'Upload combo image'}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={imageBusy} onChange={(event) => { uploadImage(event.target.files?.[0]); event.currentTarget.value = ''; }} />
            </label>
            {form.image && <button type="button" className="danger" onClick={() => setForm({ ...form, image: '' })}>Remove image</button>}
          </div>
          <div className="combo-campaign-preview">
            {form.image ? <img src={form.image} alt="Combo advertisement preview" /> : <span>Preview<br />Your product photo will appear here</span>}
          </div>
        </div>

        <div className="combo-item-heading"><h3>{form.type === 'flexible_weight' ? 'Eligible products / variants' : 'Products in this combo'}</h3><button type="button" className="secondary" onClick={() => setForm({ ...form, items: [...form.items, { variant_id: '', quantity: 1 }] })}>+ Add product</button></div>
        {form.type === 'flexible_weight' && <p className="muted">Customers choose the quantity of each eligible variant themselves. Every eligible variant needs a known weight — set it on the variant, or use a variant name that states it (e.g. “1 KG”, “৫০০ গ্রাম”). Variants without a known weight are rejected when saving.</p>}
        <div className="combo-item-list">
          {form.items.map((item, index) => {
            const chosen = variants.find((variant) => variant.id === Number(item.variant_id));
            const alreadyChosen = new Set(form.items.filter((_, otherIndex) => otherIndex !== index).map((entry) => Number(entry.variant_id)));
            return <div className="combo-item-row" key={index}>
              <label>Product / variant<select required value={item.variant_id} onChange={(event) => updateItem(index, { variant_id: event.target.value ? Number(event.target.value) : '' })}>
                <option value="">Select a product</option>
                {variants.map((variant) => <option key={variant.id} value={variant.id} disabled={alreadyChosen.has(variant.id)}>{variant.label}</option>)}
              </select></label>
              {form.type === 'flexible_weight'
                ? <div className="combo-item-current">Eligible{chosen?.weightKg ? ` · ${chosen.weightKg} KG each` : ''}</div>
                : <label>Quantity<input required type="number" min="1" max="100" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })} /></label>}
              <div className="combo-item-current">{chosen ? `${money(chosen.price)} each` : 'Current price'}</div>
              {form.items.length > 1 && <button type="button" className="secondary combo-remove-item" onClick={() => setForm({ ...form, items: form.items.filter((_, itemIndex) => itemIndex !== index) })} aria-label="Remove combo product">Remove</button>}
            </div>;
          })}
        </div>

        <div className="combo-price-preview">
          {form.type === 'flexible_weight' ? (
            <>
              <span>Target weight <strong>{form.targetWeightKg || '3'} KG</strong></span>
              <span>Eligible variants <strong>{form.items.filter((item) => Number(item.variant_id)).length}</strong></span>
              {form.freeDelivery && <p className="muted">Delivery is free when a customer&apos;s selection totals exactly the target weight.</p>}
            </>
          ) : (
            <>
              <span>Current item total <strong>{money(componentTotal)}</strong></span>
              <span>Customer saves <strong className={savings < 0 ? 'is-invalid' : ''}>{money(Math.max(0, savings))}</strong></span>
              {form.freeDelivery && <p className="muted">Delivery charge is waived at checkout for this combo.</p>}
            </>
          )}
          <div className="combo-publish-controls">
            <label className="check"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />Publish this combo on the website</label>
            <label className="check"><input type="checkbox" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} />Advertise this combo below the header</label>
          </div>
        </div>
        <div className="row" style={{ marginTop: 18 }}><button disabled={busy || imageBusy || (form.type === 'flexible_weight' ? variants.length < 1 : variants.length < 2)}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create combo offer'}</button></div>
      </form>
    </section>

    <section className="panel">
      <div className="toolbar" style={{ marginTop: 0 }}><div><h2>Saved offers</h2><p className="muted">Inactive offers stay saved and can be turned on later.</p></div></div>
      {!offers.data ? <div className="skeleton" /> : <Table headers={['Offer','Included products','Bundle price','Savings','Status','']} empty={offers.data.length === 0}>
        {offers.data.map((offer) => {
          const currentTotal = offer.items.reduce((sum: number, item: Row) => sum + Number(item.price) * Number(item.quantity), 0);
          const saved = currentTotal - Number(offer.price);
          const isFlexible = offer.type === 'flexible_weight';
          const pricingLabel = !isFlexible ? null
            : offer.pricing_method === 'fixed_price' ? `Fixed ${money(Number(offer.price))}`
            : offer.pricing_method === 'discount_amount' ? `Item total − ${money(Number(offer.discount_value ?? 0))}`
            : offer.pricing_method === 'discount_percent' ? `Item total − ${Number(offer.discount_value ?? 0)}%`
            : 'Current item total';
          return <tr key={offer.id}>
            <td><strong>{offer.name}</strong>{isFlexible && <div className="badge">Flexible · {Number(offer.target_weight_kg ?? 3)} KG</div>}{offer.free_delivery && <div className="badge">Free delivery</div>}{offer.description && <div className="muted">{offer.description}</div>}</td>
            <td>{offer.items.map((item: Row) => <div key={item.variant_id}>{item.product_name} · {item.variant_name}{isFlexible ? (item.weight_kg ? ` (${item.weight_kg} KG)` : '') : ` × ${item.quantity}`}</div>)}</td>
            <td>{isFlexible ? pricingLabel : money(Number(offer.price))}</td>
            <td>{isFlexible ? '—' : money(Math.max(0, saved))}</td>
            <td><button type="button" className={'combo-status-toggle '+(offer.active ? 'on' : '')} disabled={busy || imageBusy || deletingId !== null} onClick={() => toggleOfferActive(offer)} aria-pressed={Boolean(offer.active)} title={offer.active ? 'Turn off this combo offer' : 'Turn on this combo offer'}><span aria-hidden="true" />{offer.active ? 'On' : 'Off'}</button></td>
            <td><div className="row"><button type="button" className="secondary" disabled={imageBusy || busy || deletingId !== null} onClick={() => editOffer(offer)}>Edit</button><button type="button" className="danger" disabled={imageBusy || busy || deletingId !== null} onClick={() => deleteOffer(offer)}>{deletingId === Number(offer.id) ? 'Deleting…' : 'Delete'}</button></div></td>
          </tr>;
        })}
      </Table>}
    </section>
  </>;
}
