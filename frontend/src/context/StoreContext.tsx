"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Product, ComboOffer } from "@/data/catalog";
import {useCatalog} from "@/context/CatalogContext";
import {api} from "@/lib/api";
import { cartLineId, toOrderItemPayload } from "@/lib/combo-cart.mjs";
import { flexibleComboState, formatKg, isFlexibleComboOffer } from "@/lib/flexible-combo.mjs";

/** One component of a flexible weight-based combo line, as chosen by the
 * customer in the combo builder. Kept on the cart line so the selection
 * survives a page refresh and is sent to the server at checkout (which
 * re-validates everything). */
export interface ComboSelection {
  variantId: number;
  productId: number;
  productName: string;
  variantName: string;
  quantity: number;
  price: number;
  weightKg: number;
}

export interface CartItem {
  productId: number;
  variantId?: number;
  slug: string;
  name: string;
  price: number;
  regularPrice?: number;
  freeDelivery?: boolean;
  freeDeliveryMinQuantity?: number;
  image: string;
  weight?: string;
  quantity: number;
  comboOfferId?: number;
  /** Flexible weight-based combo line: quantity is always 1 (one combo)
   * and the components live in comboSelections. */
  flexibleCombo?: boolean;
  comboSelections?: ComboSelection[];
  comboTotalWeightKg?: number;
  comboTargetWeightKg?: number;
}

export interface CustomerOrder {
  orderId: string;
  customerName: string;
  phone: string;
  area: "inside-dhaka" | "outside-dhaka";
  address: string;
  district?: string;
  note?: string;
  // Who the order is for (reference design): "self", or "someone-else"
  // with a recipient name + phone. Stored as proper order columns.
  orderFor?: "self" | "someone-else";
  recipientName?: string;
  recipientPhone?: string;
  coupon?: string;
  paymentMethod: "cod" | "bkash" | "nagad" | "sslcommerz";
  bkashSenderNumber?: string;
  bkashTrxId?: string;
  // Amount already paid in advance via bKash (taka). 0 for COD; equals total
  // for a full bKash payment, half the total for a 50% Pay order.
  advanceAmount?: number;
  items: CartItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  total: number;
  status: "Order Placed" | "Confirmed" | "Packed" | "Out for Delivery" | "Delivered";
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productSlug: string;
  author: string;
  rating: number;
  comment: string;
  images?: string[];
  createdAt: string;
}

interface ToastMessage {
  id: number;
  text: string;
  type: "success" | "info" | "error";
}

interface StoreContextValue {
  cart: CartItem[];
  totalItems: number;
  subtotal: number;
  hydrated: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addToCart: (product: Product, quantity?: number, openDrawer?: boolean) => void;
  addComboOfferToCart: (offer: ComboOffer, quantity?: number, openDrawer?: boolean) => void;
  addFlexibleComboToCart: (offer: ComboOffer, selections: Record<number, number>, openDrawer?: boolean) => void;
  removeFromCart: (variantId: number) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  clearCart: () => void;
  wishlist: number[];
  toggleWishlist: (product: Product) => void;
  isWishlisted: (productId: number) => boolean;
  orders: CustomerOrder[];
  placeOrder: (order: Omit<CustomerOrder, "orderId" | "status" | "createdAt">) => Promise<CustomerOrder>;
  findOrder: (query: string) => CustomerOrder | undefined;
  reviews: ProductReview[];
  addReview: (review: Omit<ProductReview, "id" | "createdAt">) => void;
  user: { name: string; phone: string; email?: string; address?: string } | null;
  signIn: (name: string, phone: string, email?: string, address?: string) => void;
  signOut: () => void;
  showToast: (text: string, type?: "success" | "info" | "error") => void;
}

const STORAGE_KEY = "halalsheba_store_v1";

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const {PRODUCTS,comboOffers}=useCatalog();
  const [hydrated, setHydrated] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [user, setUser] = useState<{
    name: string;
    phone: string;
    email?: string;
    address?: string;
  } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.cart)) setCart(parsed.cart);
        if (Array.isArray(parsed.wishlist)) setWishlist(parsed.wishlist);
        if (parsed.user && parsed.user.phone) setUser(parsed.user);
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ cart, wishlist, user })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [cart, wishlist, orders, reviews, user, hydrated]);

  // Synchronize cart item prices and details with latest catalog
  useEffect(() => {
    if (!hydrated || !PRODUCTS || PRODUCTS.length === 0) return;
    setCart((prevCart) => {
      let changed = false;
      const updated = prevCart.map((item) => {
        if (item.comboOfferId) {
          const offer = comboOffers.find((entry) => entry.id === item.comboOfferId);
          if (!offer) return item;
          if (item.flexibleCombo) {
            // Refresh the line's pricing from the customer's saved
            // selections and the current offer data. The selections
            // themselves are never silently changed; if a chosen variant
            // is no longer eligible the stored line is left untouched and
            // the server will explain at checkout.
            if (!isFlexibleComboOffer(offer)) return item;
            const selections: Record<number, number> = {};
            for (const selection of item.comboSelections ?? []) selections[selection.variantId] = selection.quantity;
            const state = flexibleComboState(offer, selections);
            const stillEligible = (item.comboSelections ?? []).every((selection) => state.lines.some((line) => line.variantId === selection.variantId));
            if (!stillEligible || !state.canAdd) return item;
            if (state.payable === item.price && state.subtotal === item.regularPrice && offer.name === item.name && offer.image === item.image && Boolean(offer.freeDelivery) === Boolean(item.freeDelivery)) return item;
            changed = true;
            return { ...item, price: state.payable, regularPrice: state.subtotal, name: offer.name, image: offer.image, freeDelivery: Boolean(offer.freeDelivery), comboTotalWeightKg: state.totalWeightKg, comboTargetWeightKg: state.target };
          }
          const freeDelivery = Boolean(offer.freeDelivery) || offer.items.some((entry) => (entry.freeDeliveryMinQuantity ?? 0) > 0 && entry.quantity * item.quantity >= (entry.freeDeliveryMinQuantity ?? 0));
          if (offer.price === item.price && offer.regularPrice === item.regularPrice && offer.name === item.name && offer.image === item.image && freeDelivery === Boolean(item.freeDelivery)) return item;
          changed = true;
          return { ...item, price: offer.price, regularPrice: offer.regularPrice, name: offer.name, image: offer.image, freeDelivery };
        }
        const product = PRODUCTS.find((p) => p.id === item.productId || p.slug === item.slug);
        if (!product) return item;
        const variant = product.variants?.find((v) => v.id === item.variantId) || product.variants?.[0];
        const newPrice = variant?.price ?? product.price;
        const newRegularPrice = variant?.regularPrice ?? product.regularPrice;
        const newName = product.name;
        const newWeight = variant?.name || product.weight || item.weight;
        const newImage = variant?.image || product.image || item.image;
        const newFreeDeliveryMinQuantity = Number(variant?.freeDeliveryMinQuantity ?? product.freeDeliveryMinQuantity ?? ((variant?.freeDelivery ?? product.freeDelivery) ? 1 : 0));
        const newFreeDelivery = newFreeDeliveryMinQuantity > 0 && item.quantity >= newFreeDeliveryMinQuantity;
        if (
          newPrice !== item.price ||
          newRegularPrice !== item.regularPrice ||
          newName !== item.name ||
          newWeight !== item.weight ||
          newImage !== item.image ||
          newFreeDeliveryMinQuantity !== Number(item.freeDeliveryMinQuantity ?? 0) ||
          newFreeDelivery !== Boolean(item.freeDelivery)
        ) {
          changed = true;
          return {
            ...item,
            price: newPrice,
            regularPrice: newRegularPrice,
            name: newName,
            weight: newWeight,
            image: newImage,
            freeDeliveryMinQuantity: newFreeDeliveryMinQuantity,
            freeDelivery: newFreeDelivery,
          };
        }
        return item;
      });
      return changed ? updated : prevCart;
    });
  }, [hydrated, PRODUCTS, comboOffers]);

  const showToast = useCallback(
    (text: string, type: "success" | "info" | "error" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);

  const addToCart = useCallback(
    (product: Product, quantity = 1, openDrawer = true) => {
      const minimum = product.slug === "satkhira-aam" ? 5 : 1;
      if (quantity < minimum) { showToast(`Minimum order quantity is ${minimum} kg.`, "error"); return; }
      const variant =
        product.variants?.find((v) => v.id === product.variantId) ||
        product.variants?.[0] || {
          id: product.variantId || product.id,
          name: product.weight || "Standard",
          price: product.price,
          regularPrice: product.regularPrice,
          image: product.image,
          freeDelivery: product.freeDelivery,
          freeDeliveryMinQuantity: product.freeDeliveryMinQuantity,
          available: 100,
        };

      const variantId = variant.id || product.id;
      const variantPrice = variant.price || product.price;
      const freeDeliveryMinQuantity = Number(variant.freeDeliveryMinQuantity ?? product.freeDeliveryMinQuantity ?? ((variant.freeDelivery ?? product.freeDelivery) ? 1 : 0));

      setCart((prev) => {
        const existing = prev.find(
          (item) => (item.variantId || item.productId) === (variantId || product.id)
        );
        if (existing) {
          return prev.map((item) =>
            (item.variantId || item.productId) === (variantId || product.id)
              ? { ...item, quantity: item.quantity + quantity, freeDeliveryMinQuantity, freeDelivery: freeDeliveryMinQuantity > 0 && item.quantity + quantity >= freeDeliveryMinQuantity }
              : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variantId,
            slug: product.slug,
            name: product.name,
            price: variantPrice,
            regularPrice: product.regularPrice,
            freeDelivery: freeDeliveryMinQuantity > 0 && quantity >= freeDeliveryMinQuantity,
            freeDeliveryMinQuantity,
            image: variant.image || product.image,
            weight: variant.name || product.weight || "Standard",
            quantity,
          },
        ];
      });
      showToast("Added to cart");
      if (openDrawer) setIsCartOpen(true);
    },
    [showToast]
  );

  const addComboOfferToCart = useCallback((offer: ComboOffer, quantity = 1, openDrawer = true) => {
    if (!offer.inStock) { showToast('This combo is currently out of stock.', 'error'); return; }
    if (quantity < 1) return;
    const id = -offer.id;
    const qualifiesForFreeDelivery = (comboQuantity: number) => Boolean(offer.freeDelivery) || offer.items.some((item) => (item.freeDeliveryMinQuantity ?? 0) > 0 && item.quantity * comboQuantity >= (item.freeDeliveryMinQuantity ?? 0));
    setCart((prev) => {
      const existing = prev.find((item) => item.comboOfferId === offer.id);
      if (existing) return prev.map((item) => item.comboOfferId === offer.id ? { ...item, quantity: item.quantity + quantity, freeDelivery: qualifiesForFreeDelivery(item.quantity + quantity) } : item);
      return [...prev, {
        productId: id,
        comboOfferId: offer.id,
        slug: offer.slug,
        name: offer.name,
        price: offer.price,
        regularPrice: offer.regularPrice,
        freeDelivery: qualifiesForFreeDelivery(quantity),
        image: offer.image,
        weight: `${offer.items.length} products`,
        quantity,
      }];
    });
    showToast('Combo added to cart.');
    if (openDrawer) setIsCartOpen(true);
  }, [showToast]);

  const addFlexibleComboToCart = useCallback((offer: ComboOffer, selections: Record<number, number>, openDrawer = true) => {
    const state = flexibleComboState(offer, selections);
    if (!state.canAdd) { showToast(state.message, 'error'); return; }
    const comboSelections: ComboSelection[] = state.lines.map((line) => ({
      variantId: line.variantId,
      productId: line.productId,
      productName: line.productName,
      variantName: line.variantName,
      quantity: line.quantity,
      price: line.price,
      weightKg: line.weightKg ?? 0,
    }));
    const line: CartItem = {
      productId: -offer.id,
      comboOfferId: offer.id,
      flexibleCombo: true,
      comboSelections,
      comboTotalWeightKg: state.totalWeightKg,
      comboTargetWeightKg: state.target,
      slug: offer.slug,
      name: offer.name,
      price: state.payable,
      regularPrice: state.subtotal,
      freeDelivery: Boolean(offer.freeDelivery),
      image: offer.image,
      weight: `${formatKg(state.totalWeightKg)} KG`,
      quantity: 1,
    };
    setCart((prev) => {
      const existing = prev.find((item) => item.comboOfferId === offer.id && item.flexibleCombo);
      // Rebuilding the same offer replaces its previous selection, so the
      // cart always holds one valid combo line per flexible offer.
      if (existing) return prev.map((item) => (item.comboOfferId === offer.id && item.flexibleCombo) ? line : item);
      return [...prev, line];
    });
    showToast('Combo added to cart.');
    if (openDrawer) setIsCartOpen(true);
  }, [showToast]);

  const removeFromCart = useCallback((id: number) => {
    setCart((prev) => prev.filter((item) => cartLineId(item) !== id));
  }, []);

  const updateQuantity = useCallback((id: number, quantity: number) => {
    const item = cart.find((entry) => cartLineId(entry) === id);
    if (item?.flexibleCombo) {
      // A flexible combo is only valid at exactly its target weight, so its
      // quantity can never be edited in the cart — warn instead of letting
      // the line drift into an invalid total.
      showToast(`This combo is fixed at exactly ${formatKg(item.comboTargetWeightKg ?? 3)} KG. Remove it and build a new selection from the combo section to change it.`, "error");
      return;
    }
    const minimum = item?.slug === "satkhira-aam" ? 5 : 1;
    if (quantity > 0 && quantity < minimum) { showToast(`Minimum order quantity is ${minimum} kg.`, "error"); return; }
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => (item.variantId || item.productId) !== id));
      return;
    }
    setCart((prev) => prev.map((entry) => {
      if (cartLineId(entry) !== id) return entry;
      if (entry.comboOfferId) {
        const offer = comboOffers.find((candidate) => candidate.id === entry.comboOfferId);
        const freeDelivery = offer ? Boolean(offer.freeDelivery) || offer.items.some((component) => (component.freeDeliveryMinQuantity ?? 0) > 0 && component.quantity * quantity >= (component.freeDeliveryMinQuantity ?? 0)) : entry.freeDelivery;
        return { ...entry, quantity, freeDelivery };
      }
      const threshold = Number(entry.freeDeliveryMinQuantity ?? 0);
      return { ...entry, quantity, freeDelivery: threshold > 0 && quantity >= threshold };
    }));
  }, [cart, comboOffers, showToast]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (product: Product) => {
      setWishlist((prev) => {
        const exists = prev.includes(product.id);
        if (exists) {
          showToast(`Removed ${product.name} from wishlist`, "info");
          return prev.filter((id) => id !== product.id);
        }
        showToast(`Saved ${product.name} to wishlist`);
        return [...prev, product.id];
      });
    },
    [showToast]
  );

  const isWishlisted = useCallback(
    (productId: number) => wishlist.includes(productId),
    [wishlist]
  );

  const placeOrder = useCallback(async (orderData: Omit<CustomerOrder, "orderId" | "status" | "createdAt">) => {
    if (orderData.paymentMethod !== 'cod' && orderData.paymentMethod !== 'bkash') throw new Error('Online payments are not configured. Please select Cash on Delivery or bKash.');
    const fingerprint=JSON.stringify(orderData);
    if(sessionStorage.getItem('checkout-request-data')!==fingerprint){sessionStorage.removeItem('checkout-request-key');sessionStorage.setItem('checkout-request-data',fingerprint);}
    let key=sessionStorage.getItem('checkout-request-key');
    if(!key){key=crypto.randomUUID();sessionStorage.setItem('checkout-request-key',key);}
    try {
      const result=await api<{reference:string;subtotal:number;discount:number;delivery_charge:number;total:number;advance_amount?:number;created_at:string}>('orders',{method:'POST',body:JSON.stringify({
        idempotency_key:key,name:orderData.customerName,phone:orderData.phone,address:orderData.address,
        district:orderData.district || (orderData.area==='inside-dhaka'?'Dhaka':orderData.address.split(',').at(-1)?.trim()||'Outside Dhaka'),
        order_for:orderData.orderFor ?? 'self',recipient_name:orderData.recipientName,recipient_phone:orderData.recipientPhone,
        source:'web',payment_method:orderData.paymentMethod,bkash_sender_number:orderData.bkashSenderNumber,bkash_trxid:orderData.bkashTrxId,advance_amount:Math.round((orderData.advanceAmount ?? 0)*100),note:orderData.note,coupon:orderData.coupon,items:orderData.items.map(toOrderItemPayload)
      })});
      sessionStorage.removeItem('checkout-request-key');
      sessionStorage.removeItem('checkout-request-data');
      const order:CustomerOrder={...orderData,orderId:result.reference,status:'Order Placed',subtotal:result.subtotal/100,discount:result.discount/100,deliveryCharge:result.delivery_charge/100,total:result.total/100,advanceAmount:(result.advance_amount ?? 0)/100,createdAt:result.created_at};
      setOrders(prev=>[order,...prev]);return order;
    } catch (err) {
      throw err;
    }
  }, []);

  const findOrder = useCallback(
    (query: string) => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return undefined;
      return orders.find(
        (o) =>
          o.orderId.toLowerCase() === normalized ||
          o.phone.toLowerCase().includes(normalized)
      );
    },
    [orders]
  );

  const addReview = useCallback(() => { showToast('Please submit a review from the product page with your order reference.', 'info'); }, [showToast]);

  const signIn = useCallback(
    (name: string, phone: string, email?: string, address?: string) => {
      setUser({
        name: name.trim() || "Halal Sheba Customer",
        phone: phone.trim(),
        email: email?.trim() || undefined,
        address: address?.trim() || undefined,
      });
      showToast("Signed in successfully");
    },
    [showToast]
  );

  const signOut = useCallback(() => {
    setUser(null);
    showToast("Signed out", "info");
  }, [showToast]);

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const value = useMemo(
    () => ({
      cart,
      totalItems,
      subtotal,
      hydrated,
      isCartOpen,
      openCart,
      closeCart,
      addToCart,
      addComboOfferToCart,
      addFlexibleComboToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      wishlist,
      toggleWishlist,
      isWishlisted,
      orders,
      placeOrder,
      findOrder,
      reviews,
      addReview,
      user,
      signIn,
      signOut,
      showToast,
    }),
    [
      cart,
      totalItems,
      subtotal,
      hydrated,
      isCartOpen,
      openCart,
      closeCart,
      addToCart,
      addComboOfferToCart,
      addFlexibleComboToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      wishlist,
      toggleWishlist,
      isWishlisted,
      orders,
      placeOrder,
      findOrder,
      reviews,
      addReview,
      user,
      signIn,
      signOut,
      showToast,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      {/* Responsive Toast Notifications with Type Support */}
      <div
        aria-live="polite"
        className="fixed top-16 sm:top-20 right-3 sm:right-6 z-[1300] flex flex-col gap-2.5 pointer-events-none"
      >
        {toasts.map((t) => {
          const isError = t.type === "error" || /error|failed|ব্যর্থ|ত্রুটি|সমস্যা/i.test(t.text);
          const isInfo = t.type === "info" && !isError;
          const bgClass = isError
            ? "bg-[#dc2626] hover:bg-[#b91c1c] shadow-[0_8px_25px_rgba(220,38,38,0.4)]"
            : isInfo
            ? "bg-[#1e293b] hover:bg-[#0f172a] shadow-[0_8px_25px_rgba(30,41,59,0.4)]"
            : "bg-[#4ea84b] hover:bg-[#439640] shadow-[0_8px_25px_rgba(78,168,75,0.4)]";

          return (
            <div
              key={t.id}
              onClick={isError ? undefined : openCart}
              title={isError ? undefined : "Click to view cart"}
              className={`pointer-events-auto flex items-center gap-2.5 sm:gap-3 rounded-lg ${bgClass} text-white px-4 sm:px-5 py-3 sm:py-3.5 transition-all animate-in slide-in-from-top-2 duration-200 cursor-pointer select-none`}
            >
              {isError ? (
                <svg
                  className="h-6 w-6 shrink-0 text-white stroke-[2.5]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              ) : isInfo ? (
                <svg
                  className="h-6 w-6 shrink-0 text-white stroke-[2.5]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              ) : (
                <svg
                  className="h-6 w-6 shrink-0 text-white stroke-[3.2]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              <span className="text-[15px] sm:text-[16px] font-semibold text-white tracking-tight">
                {t.text}
              </span>
            </div>
          );
        })}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
