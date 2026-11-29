"use client";
import {api} from "@/lib/api";
import {useCatalog} from "@/context/CatalogContext";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { formatTakaDecimals } from "@/data/catalog";
import { CustomerOrder, useStore } from "@/context/StoreContext";
import { SafeImage } from "@/components/SafeImage";

// Manual bKash (Send Money) receiving number — the shop's confirmed bKash number (same as the hotline).
const BKASH_RECEIVE_NUMBER = "01313-946402";

// Bangladesh Districts (all 64)
const DISTRICTS = [
  "Dhaka",
  "Satkhira",
  "Chattogram",
  "Gazipur",
  "Narayanganj",
  "Khulna",
  "Rajshahi",
  "Sylhet",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Bogura",
  "Jessore",
  "Kushtia",
  "Faridpur",
  "Pabna",
  "Tangail",
  "Cox's Bazar",
  "Feni",
  "Noakhali",
  "Brahmanbaria",
  "Dinajpur",
  "Jamalpur",
  "Sirajganj",
  "Naogaon",
  "Manikganj",
  "Munshiganj",
  "Narsingdi",
  "Bagerhat",
  "Chuadanga",
  "Jhenaidah",
  "Magura",
  "Meherpur",
  "Narail",
  "Barguna",
  "Bhola",
  "Patuakhali",
  "Pirojpur",
  "Jhalokati",
  "Chandpur",
  "Lakshmipur",
  "Habiganj",
  "Moulvibazar",
  "Sunamganj",
  "Netrokona",
  "Sherpur",
  "Kishoreganj",
  "Gopalganj",
  "Madaripur",
  "Shariatpur",
  "Rajbari",
  "Natore",
  "Chapainawabganj",
  "Joypurhat",
  "Gaibandha",
  "Kurigram",
  "Lalmonirhat",
  "Nilphamari",
  "Panchagarh",
  "Thakurgaon",
  "Rangamati",
  "Bandarban",
  "Khagrachhari",
  "Other Districts",
];

// District Thanas / Upazilas (all 64 districts; districts not listed fall back to a free-text field)
const THANAS: Record<string, string[]> = {
  Dhaka: ["Dhanmondi", "Gulshan", "Banani", "Mirpur", "Uttara", "Mohammadpur", "Badda", "Motijheel", "Rampura", "Khilgaon", "Jatrabari", "Mohakhali", "Tejgaon", "Old Dhaka"],
  Satkhira: ["Satkhira Sadar", "Kalaroa", "Tala", "Debhata", "Kaliganj", "Assasuni", "Shyamnagar"],
  Chattogram: ["Kotwali", "Panchlaish", "Halishahar", "Pahartali", "Bakalia", "Double Mooring", "Hathazari", "Sitakunda"],
  Khulna: ["Khulna Sadar", "Sonadanga", "Khalishpur", "Daulatpur", "Khan Jahan Ali", "Rupsha", "Dumuria"],
  Gazipur: ["Gazipur Sadar", "Tongi", "Kaliakair", "Kapasia", "Sreepur", "Kaliganj"],
  Narayanganj: ["Narayanganj Sadar", "Araihazar", "Bandar", "Rupganj", "Sonargaon"],
  Rajshahi: ["Boalia", "Paba", "Bagha", "Bagmara", "Charghat", "Durgapur", "Godagari", "Mohanpur", "Puthia", "Tanore"],
  Sylhet: ["Sylhet Sadar", "Balaganj", "Beanibazar", "Bishwanath", "Companiganj", "Dakshin Surma", "Fenchuganj", "Golapganj", "Gowainghat", "Jaintiapur", "Kanaighat", "Osmaninagar", "Zakiganj"],
  Barishal: ["Barishal Sadar", "Agailjhara", "Babuganj", "Bakerganj", "Banaripara", "Gournadi", "Hizla", "Mehendiganj", "Muladi", "Wazirpur"],
  Rangpur: ["Rangpur Sadar", "Badarganj", "Gangachara", "Kaunia", "Mithapukur", "Pirgachha", "Pirganj", "Taraganj"],
  Mymensingh: ["Mymensingh Sadar", "Bhaluka", "Dhobaura", "Fulbaria", "Gaffargaon", "Gauripur", "Haluaghat", "Ishwarganj", "Muktagachha", "Nandail", "Phulpur", "Tarakanda", "Trishal"],
  Cumilla: ["Cumilla Sadar", "Cumilla Sadar Dakshin", "Barura", "Brahmanpara", "Burichang", "Chandina", "Chauddagram", "Daudkandi", "Debidwar", "Homna", "Laksam", "Lalmai", "Meghna", "Monoharganj", "Muradnagar", "Nangalkot", "Titas"],
  Bogura: ["Bogura Sadar", "Adamdighi", "Dhunat", "Dupchanchia", "Gabtali", "Kahaloo", "Nandigram", "Sariakandi", "Shajahanpur", "Sherpur", "Shibganj", "Sonatala"],
  Jessore: ["Jessore Sadar", "Abhaynagar", "Bagherpara", "Chaugachha", "Jhikargachha", "Keshabpur", "Manirampur", "Sharsha"],
  Kushtia: ["Kushtia Sadar", "Bheramara", "Daulatpur", "Khoksa", "Kumarkhali", "Mirpur"],
  Faridpur: ["Faridpur Sadar", "Alfadanga", "Bhanga", "Boalmari", "Charbhadrasan", "Madhukhali", "Nagarkanda", "Sadarpur", "Saltha"],
  Pabna: ["Pabna Sadar", "Atgharia", "Bera", "Bhangura", "Chatmohar", "Faridpur", "Ishwardi", "Santhia", "Sujanagar"],
  Tangail: ["Tangail Sadar", "Basail", "Bhuapur", "Delduar", "Dhanbari", "Ghatail", "Gopalpur", "Kalihati", "Madhupur", "Mirzapur", "Nagarpur", "Sakhipur"],
  "Cox's Bazar": ["Cox's Bazar Sadar", "Chakaria", "Eidgaon", "Kutubdia", "Maheshkhali", "Pekua", "Ramu", "Teknaf", "Ukhia"],
  Feni: ["Feni Sadar", "Chhagalnaiya", "Daganbhuiyan", "Fulgazi", "Parshuram", "Sonagazi"],
  Noakhali: ["Noakhali Sadar", "Begumganj", "Chatkhil", "Companiganj", "Hatiya", "Kabirhat", "Senbagh", "Sonaimuri", "Subarnachar"],
  Brahmanbaria: ["Brahmanbaria Sadar", "Akhaura", "Ashuganj", "Bancharampur", "Bijoynagar", "Kasba", "Nabinagar", "Nasirnagar", "Sarail"],
  Dinajpur: ["Dinajpur Sadar", "Birampur", "Birganj", "Birol", "Bochaganj", "Chirirbandar", "Ghoraghat", "Hakimpur", "Kaharole", "Khansama", "Nawabganj", "Parbatipur", "Phulbari"],
  Jamalpur: ["Jamalpur Sadar", "Bakshiganj", "Dewanganj", "Islampur", "Madarganj", "Melandaha", "Sarishabari"],
  Sirajganj: ["Sirajganj Sadar", "Belkuchi", "Chauhali", "Kamarkhanda", "Kazipur", "Raiganj", "Shahjadpur", "Tarash", "Ullahpara"],
  Naogaon: ["Naogaon Sadar", "Atrai", "Badalgachhi", "Dhamoirhat", "Manda", "Mohadevpur", "Niamatpur", "Patnitala", "Porsha", "Raninagar", "Sapahar"],
  Manikganj: ["Manikganj Sadar", "Daulatpur", "Ghior", "Harirampur", "Saturia", "Shivalaya", "Singair"],
  Munshiganj: ["Munshiganj Sadar", "Gazaria", "Lohajang", "Sirajdikhan", "Sreenagar", "Tongibari"],
  Narsingdi: ["Narsingdi Sadar", "Belabo", "Monohardi", "Palash", "Raipura", "Shibpur"],
  Bagerhat: ["Bagerhat Sadar", "Chitalmari", "Fakirhat", "Kachua", "Mollahat", "Mongla", "Morrelganj", "Rampal", "Sarankhola"],
  Chuadanga: ["Chuadanga Sadar", "Alamdanga", "Damurhuda", "Jibannagar"],
  Jhenaidah: ["Jhenaidah Sadar", "Harinakunda", "Kaliganj", "Kotchandpur", "Maheshpur", "Shailkupa"],
  Magura: ["Magura Sadar", "Mohammadpur", "Shalikha", "Sreepur"],
  Meherpur: ["Meherpur Sadar", "Gangni", "Mujibnagar"],
  Narail: ["Narail Sadar", "Kalia", "Lohagara"],
  Barguna: ["Barguna Sadar", "Amtali", "Bamna", "Betagi", "Patharghata", "Taltali"],
  Bhola: ["Bhola Sadar", "Borhanuddin", "Char Fasson", "Daulatkhan", "Lalmohan", "Manpura", "Tazumuddin"],
  Patuakhali: ["Patuakhali Sadar", "Bauphal", "Dashmina", "Dumki", "Galachipa", "Kalapara", "Mirzaganj", "Rangabali"],
  Pirojpur: ["Pirojpur Sadar", "Bhandaria", "Kawkhali", "Mathbaria", "Nazirpur", "Nesarabad", "Zianagar"],
  Jhalokati: ["Jhalokati Sadar", "Kathalia", "Nalchity", "Rajapur"],
  Chandpur: ["Chandpur Sadar", "Faridganj", "Haimchar", "Hajiganj", "Kachua", "Matlab Dakshin", "Matlab Uttar", "Shahrasti"],
  Lakshmipur: ["Lakshmipur Sadar", "Kamalnagar", "Raipur", "Ramganj", "Ramgati"],
  Habiganj: ["Habiganj Sadar", "Ajmiriganj", "Bahubal", "Baniachang", "Chunarughat", "Lakhai", "Madhabpur", "Nabiganj", "Shayestaganj"],
  Moulvibazar: ["Moulvibazar Sadar", "Barlekha", "Juri", "Kamalganj", "Kulaura", "Rajnagar", "Sreemangal"],
  Sunamganj: ["Sunamganj Sadar", "Bishwambharpur", "Chhatak", "Derai", "Dharampasha", "Dowarabazar", "Jagannathpur", "Jamalganj", "Shalla", "Tahirpur", "Dirai"],
  Netrokona: ["Netrokona Sadar", "Atpara", "Barhatta", "Durgapur", "Kalmakanda", "Kendua", "Khaliajuri", "Madan", "Mohanganj", "Purbadhala"],
  Sherpur: ["Sherpur Sadar", "Jhenaigati", "Nakla", "Nalitabari", "Sreebardi"],
  Kishoreganj: ["Kishoreganj Sadar", "Austagram", "Bajitpur", "Bhairab", "Hossainpur", "Itna", "Karimganj", "Katiadi", "Kuliarchar", "Mithamoin", "Nikli", "Pakundia", "Tarail"],
  Gopalganj: ["Gopalganj Sadar", "Kashiani", "Kotalipara", "Muksudpur", "Tungipara"],
  Madaripur: ["Madaripur Sadar", "Dasar", "Kalkini", "Rajoir", "Shibchar"],
  Shariatpur: ["Shariatpur Sadar", "Bhedarganj", "Damudya", "Gosairhat", "Naria", "Zajira"],
  Rajbari: ["Rajbari Sadar", "Baliakandi", "Goalandaghat", "Kalukhali", "Pangsha"],
  Natore: ["Natore Sadar", "Bagatipara", "Baraigram", "Gurudaspur", "Lalpur", "Naldanga", "Singra"],
  Chapainawabganj: ["Chapainawabganj Sadar", "Bholahat", "Gomastapur", "Nachole", "Shibganj"],
  Joypurhat: ["Joypurhat Sadar", "Akkelpur", "Kalai", "Khetlal", "Panchbibi"],
  Gaibandha: ["Gaibandha Sadar", "Fulchhari", "Gobindaganj", "Palashbari", "Sadullapur", "Saghata", "Sundarganj"],
  Kurigram: ["Kurigram Sadar", "Bhurungamari", "Char Rajibpur", "Chilmari", "Nageshwari", "Phulbari", "Rajarhat", "Roumari", "Ulipur"],
  Lalmonirhat: ["Lalmonirhat Sadar", "Aditmari", "Hatibandha", "Kaliganj", "Patgram"],
  Nilphamari: ["Nilphamari Sadar", "Dimla", "Domar", "Jaldhaka", "Kishoreganj", "Saidpur"],
  Panchagarh: ["Panchagarh Sadar", "Atwari", "Boda", "Debiganj", "Tetulia"],
  Thakurgaon: ["Thakurgaon Sadar", "Baliadangi", "Haripur", "Pirganj", "Ranisankail"],
  Rangamati: ["Rangamati Sadar", "Baghaichhari", "Barkal", "Belaichhari", "Juraichhari", "Kaptai", "Kawkhali", "Langadu", "Naniarchar", "Rajasthali"],
  Bandarban: ["Bandarban Sadar", "Alikadam", "Lama", "Naikhongchhari", "Rowangchhari", "Ruma", "Thanchi"],
  Khagrachhari: ["Khagrachhari Sadar", "Dighinala", "Guimara", "Laxmichhari", "Mahalchhari", "Manikchhari", "Matiranga", "Panchhari", "Ramgarh"],
};

function TrashIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}

function CashIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <rect x="2" y="6" width="20" height="12" rx="2" stroke="currentColor" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" />
      <path d="M6 12h.01M18 12h.01" strokeWidth={2.5} strokeLinecap="round" />
    </svg>
  );
}

function CardPaymentIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" />
      <line x1="2" y1="10" x2="22" y2="10" stroke="currentColor" />
      <circle cx="6" cy="15" r="1" fill="currentColor" />
      <circle cx="9" cy="15" r="1" fill="currentColor" />
    </svg>
  );
}

function BagIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
    </svg>
  );
}

// Real bKash bird icon — Arcticons "Bkash" by Donnnno (CC BY-SA 4.0), drawn on a
// 48x48 grid. Rendered in bKash pink so it reads as the brand mark at small sizes.
// (The previous hand-drawn pink blob did not look like the bKash logo.)
function BkashIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" stroke="#E2136E" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22.981 8.632s-4.163 14.704-3.809 14.704s16.476 2.923 16.476 2.923Z" />
      <path d="M22.981 8.632L6.329 6.152l12.843 17.184l2.215 10.186l14.261-7.263l3.72-8.814l-8.975 1.501m7.536 1.909H43l-3.632-3.41" />
      <path d="m21.387 33.522l.354 1.905l-8.016 6.421l5.447-18.512m16.476 2.923l-.531 2.879l-12.269 3.64M8.455 8.997H5L16.044 19.15" />
    </svg>
  );
}

function CheckoutInner() {
  const {PRODUCTS,settings}=useCatalog();
  const [submitting,setSubmitting]=useState(false);
  const [quote,setQuote]=useState<{discount:number;delivery_charge:number;total:number}|null>(null);
  const searchParams = useSearchParams();
  const buyNowSlug = searchParams.get("buyNow");
  const buyNowSize = searchParams.get("size");
  const buyNowQty = Math.max(1, Number(searchParams.get("qty") || "1") || 1);

  const { cart, clearCart, placeOrder, user, showToast, updateQuantity, removeFromCart } = useStore();

  const buyNowProduct = useMemo(()=>{
    const p=PRODUCTS.find(p=>p.slug===(buyNowSlug==='sorishar-tel-5-liter'?'sorishar-tel':buyNowSlug));
    if(!p)return undefined;
    const v=p.variants?.find(v=>String(v.id)===searchParams.get('variant')) || p.variants?.[buyNowSlug==='sorishar-tel-5-liter'?1:0];
    if(!v)return undefined;
    return {...p,variantId:v.id,price:v.price,weight:v.name,image:v.image||p.image,inStock:v.available>0};
  },[PRODUCTS,buyNowSlug,searchParams]);

  const [buyNowCount, setBuyNowCount] = useState(buyNowQty);

  const checkoutItems = useMemo(() => {
    if (buyNowProduct) {
      return [
        {
          productId: buyNowProduct.variantId!,
          variantId: buyNowProduct.variantId,
          slug: buyNowProduct.slug,
          name: buyNowProduct.name,
          price: buyNowProduct.price,
          regularPrice: buyNowProduct.regularPrice,
          image: buyNowProduct.image,
          weight: buyNowProduct.weight,
          quantity: buyNowCount,
        },
      ];
    }
    return cart;
  }, [buyNowProduct, buyNowCount, cart]);

  // Form State
  const [customerName, setCustomerName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [address, setAddress] = useState(user?.address || "");
  const [district, setDistrict] = useState("Dhaka");
  const [thana, setThana] = useState("");
  const [note, setNote] = useState("");
  // Payment plan (reference design): Full Pay / 50% Pay via manual bKash, or
  // Cash on Delivery. Full and half both pay through bKash (Send Money +
  // TrxID) — there is no SSLCommerz/card gateway on this store.
  const [payPlan, setPayPlan] = useState<"full" | "half" | "cod">("full");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bkash">("bkash");
  const selectPlan = (plan: "full" | "half" | "cod") => {
    setPayPlan(plan);
    setPaymentMethod(plan === "cod" ? "cod" : "bkash");
  };

  // Manual bKash (Send Money) fields
  const [bkashSenderNumber, setBkashSenderNumber] = useState("");
  const [bkashTrxId, setBkashTrxId] = useState("");

  // Coupon Accordion
  const [couponOpen, setCouponOpen] = useState(true);
  const [couponCode, setCouponCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);

  // Terms agreement checkbox
  const [agreedTerms, setAgreedTerms] = useState(false);

  // Completed Order state
  const [completedOrder, setCompletedOrder] = useState<CustomerOrder | null>(null);

  // Delivery Charge calculation
  const subtotal = checkoutItems.reduce((sum,item)=>sum+item.price*item.quantity,0);
  const delivery = settings.delivery || {};
  const districtFees = (delivery.districts || {}) as Record<string,number>;
  const defaultFee=Number(districtFees[district]??(district==='Dhaka'?delivery.dhaka??0:delivery.outside??0))/100;
  const deliveryCost=quote?quote.delivery_charge/100:Number(delivery.free_above)>0 && subtotal>=Number(delivery.free_above)/100?0:defaultFee;
  const discount=quote?quote.discount/100:0;
  const total=quote?quote.total/100:subtotal+deliveryCost;
  // Amount to pay right now, and what stays due on delivery.
  const halfAmount = Math.round(total / 2);
  const payNow = payPlan === "full" ? total : payPlan === "half" ? halfAmount : 0;
  const dueOnDelivery = total - payNow;
  React.useEffect(()=>{setQuote(null);setAppliedPromo(null);},[subtotal,district]);
  const handleApplyCoupon=async(e:React.FormEvent)=>{
    e.preventDefault();
    try {const result=await api<{discount:number;delivery_charge:number;total:number}>('quote',{method:'POST',body:JSON.stringify({idempotency_key:crypto.randomUUID(),name:customerName||'Guest',phone:phone||'01000000000',address:address||'Checkout estimate',district,payment_method:'cod',coupon:couponCode.trim().toUpperCase(),items:checkoutItems.map(i=>({variant_id:i.variantId || i.productId,quantity:i.quantity}))})});setQuote(result);setAppliedPromo(couponCode.trim().toUpperCase());showToast('Coupon applied.');}catch(e){setQuote(null);setAppliedPromo(null);showToast((e as Error).message,'error');}
  };
  const handleItemQtyChange = (productId: number, newQty: number) => {
    if (buyNowProduct) {
      if (newQty <= 0) return;
      const min = buyNowProduct?.slug === "satkhira-aam" ? 5 : 1;
      if (newQty < min) { showToast(`সাতক্ষীরার আম কমপক্ষে ${min} কেজি নিতে হবে`, "error"); return; }
      setBuyNowCount(newQty);
    } else {
      updateQuantity(productId, newQty);
    }
  };

  const handleItemRemove = (productId: number) => {
    if (buyNowProduct) {
      window.location.href = "/";
    } else {
      removeFromCart(productId);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkoutItems.some((item) => item.slug === "satkhira-aam" && item.quantity < 5)) {
      showToast("সাতক্ষীরার আম অর্ডার করতে কমপক্ষে ৫ কেজি নিতে হবে", "error");
      return;
    }
    if (checkoutItems.length === 0) {
      showToast("Your cart is empty!", "info");
      return;
    }
    const trimmedName = customerName.trim();
    if (trimmedName.length < 2 || /^(asdf|test|fake|xxx|null|none)$/i.test(trimmedName)) {
      showToast("অনুগ্রহ করে আপনার সঠিক নাম লিখুন", "error");
      return;
    }
    const cleanPhone = phone.trim().replace(/[\s-]/g, "");
    const bdPhoneRegex = /^(?:\+?88)?(01[3-9]\d{8})$/;
    const phoneMatch = cleanPhone.match(bdPhoneRegex);
    if (!cleanPhone) {
      showToast("মোবাইল নম্বর দেওয়া বাধ্যতামূলক (Phone number is required)", "info");
      return;
    }
    if (!phoneMatch) {
      showToast("অনুগ্রহ করে সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 01712345678)", "info");
      return;
    }
    const validPhone = phoneMatch[1];
    if (/^01[3-9](\d)\1{7}$/.test(validPhone) || validPhone === '01712345678' || validPhone === '01234567890' || validPhone === '01700000000' || validPhone === '01711111111') {
      showToast("অনুগ্রহ করে আপনার সচল ও সঠিক মোবাইল নম্বর দিন (ভুয়া নম্বর গ্রহণযোগ্য নয়)", "error");
      return;
    }

    const trimmedAddress = address.trim();
    if (trimmedAddress.length < 8 || /^(asdf|test|dsadv|demo|xyz|none|na|dhaka)$/i.test(trimmedAddress)) {
      showToast("কুরিয়ারে ডেলিভারির জন্য সম্পূর্ণ ঠিকানা লিখুন (যেমন: বাড়ি/রোড/এলাকা/গ্রাম/থানা)", "error");
      return;
    }
    if (!agreedTerms) {
      showToast("Please agree to the terms and privacy policy", "info");
      return;
    }
    if (paymentMethod === "bkash" && !bkashTrxId.trim()) {
      showToast("অনুগ্রহ করে আপনার bKash Transaction ID (TrxID) দিন", "error");
      return;
    }

    const area = district.toLowerCase() === "dhaka" ? "inside-dhaka" : "outside-dhaka";

    setSubmitting(true);
    try {
    const order = await placeOrder({
      customerName: customerName.trim(),
      phone: validPhone,
      area,
      district,
      address: `${address.trim()}${thana ? ", " + thana : ""}, ${district}`,
      note: note.trim() || undefined,
      coupon: appliedPromo || undefined,
      paymentMethod,
      advanceAmount: paymentMethod === "bkash" ? payNow : 0,
      bkashSenderNumber: paymentMethod === "bkash" ? bkashSenderNumber.trim() || undefined : undefined,
      bkashTrxId: paymentMethod === "bkash" ? bkashTrxId.trim() : undefined,
      items: checkoutItems,
      subtotal,
      deliveryCharge: deliveryCost,
      discount,
      total,
    });

    if (!buyNowProduct) {
      clearCart();
    }
    setCompletedOrder(order);
    showToast(`Order ${order.orderId} placed successfully!`);
    } catch (e) { showToast((e as Error).message, "error"); } finally { setSubmitting(false); }
  };

  if (completedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-xl bg-white border border-gray-200 p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto h-16 w-16 rounded-full bg-[#e7f6ec] text-[#088d2d] flex items-center justify-center text-3xl font-bold">
            ✓
          </div>
          <h1 className="text-2xl font-bold text-[#222831]">
            Thank You! Your Order Has Been Placed
          </h1>
          <p className="text-sm text-gray-600">
            Your order reference is{" "}
            <span className="font-bold text-[#f48721] text-base">
              {completedOrder.orderId}
            </span>
            . Our team will verify and dispatch your parcel shortly.
          </p>

          <div className="rounded-lg bg-[#f8fafc] border border-gray-200 p-4 text-left text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-gray-500">Customer:</span>
              <span className="font-semibold text-[#222831]">
                {completedOrder.customerName} ({completedOrder.phone})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Delivery Address:</span>
              <span className="font-semibold text-[#222831] text-right">
                {completedOrder.address}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Payment:</span>
              <span className="font-semibold uppercase text-[#222831]">
                {completedOrder.paymentMethod === "cod"
                  ? "Cash on Delivery"
                  : completedOrder.paymentMethod === "bkash"
                    ? "bKash (Send Money)"
                    : completedOrder.paymentMethod}
              </span>
            </div>
            {completedOrder.paymentMethod === "bkash" && completedOrder.bkashTrxId && (
              <div className="flex justify-between">
                <span className="text-gray-500">bKash TrxID:</span>
                <span className="font-semibold text-[#222831]">
                  {completedOrder.bkashTrxId}
                </span>
              </div>
            )}
            {(completedOrder.advanceAmount ?? 0) > 0 && (completedOrder.advanceAmount ?? 0) < completedOrder.total && (
              <>
                <div className="flex justify-between">
                  <span className="text-gray-500">Advance Paid (bKash):</span>
                  <span className="font-semibold text-[#222831]">
                    {formatTakaDecimals(completedOrder.advanceAmount!)} BDT
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Due on Delivery:</span>
                  <span className="font-semibold text-[#222831]">
                    {formatTakaDecimals(completedOrder.total - (completedOrder.advanceAmount ?? 0))} BDT
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between border-t border-gray-200 pt-1.5">
              <span className="text-gray-500">{(completedOrder.advanceAmount ?? 0) > 0 && (completedOrder.advanceAmount ?? 0) < completedOrder.total ? "Due on Delivery:" : "Total Payable:"}</span>
              <span className="font-bold text-[#f48721]">
                {formatTakaDecimals((completedOrder.advanceAmount ?? 0) > 0 && (completedOrder.advanceAmount ?? 0) < completedOrder.total ? completedOrder.total - (completedOrder.advanceAmount ?? 0) : completedOrder.total)} BDT
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
            <Link
              href={`/track/order?id=${encodeURIComponent(completedOrder.orderId)}`}
              className="rounded-md bg-[#041f1e] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#08312f]"
            >
              Track This Order
            </Link>
            <Link
              href="/"
              className="rounded-md bg-[#f48721] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#df7412]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (checkoutItems.some((item) => item.slug === "satkhira-aam" && item.quantity < 5)) {
      showToast("সাতক্ষীরার আম অর্ডার করতে কমপক্ষে ৫ কেজি নিতে হবে", "error");
      return;
    }
    if (checkoutItems.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-14 text-center">
        <div className="rounded-xl bg-white border border-gray-200 p-8 shadow-xs">
          <h1 className="text-xl font-bold text-[#222831]">
            Your cart is empty
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Add pure honey, ghee, mustard oil, or dates before proceeding to checkout.
          </p>
          <Link
            href="/collections/all-products"
            className="mt-5 inline-block rounded-md bg-[#f48721] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#df7412]"
          >
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const availableThanas = THANAS[district] || [];

  return (
    <div className="mx-auto max-w-[1240px] px-3 sm:px-6 py-6 font-sans">
      {/* Centered Title & Breadcrumb */}
      <div className="text-center mb-6">
        <h1 className="text-[26px] sm:text-[28px] font-bold text-[#1f2937] tracking-tight">
          Checkout
        </h1>
        <nav className="text-xs text-gray-500 mt-1 flex items-center justify-center gap-1.5">
          <Link href="/" className="hover:text-[#f48721]">
            Home
          </Link>
          <span>&gt;</span>
          <span className="text-[#f48721] font-medium">Checkout</span>
        </nav>
      </div>

      {/* Top Banner: Login / Register Prompt */}
      <div className="mb-6 rounded-lg border border-gray-200 bg-white px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
        <span className="text-[13.5px] text-gray-700 font-medium">
          Have an account? Please log in or register
        </span>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded border border-gray-300 bg-white px-4 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-colors"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="rounded bg-[#f48721] hover:bg-[#df7412] px-4 py-1.5 text-xs font-semibold text-white transition-colors shadow-2xs"
          >
            Register
          </Link>
        </div>
      </div>

      {/* Main 2-Column Checkout Form */}
      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (col-span-7): Order Review, Shipping Address, Billing Address */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Order Review */}
          <div className="space-y-3">
            <h2 className="text-[15px] font-bold text-gray-800 flex items-center gap-2">
              <span className="text-[#f48721] font-black text-lg">|</span>
              <span>Order review</span>
            </h2>

            <div className="space-y-2.5">
              {checkoutItems.map((item) => (
                <div
                  key={item.variantId || item.productId}
                  className="rounded-lg border border-gray-200 bg-white p-3 sm:p-4 flex items-center justify-between gap-3 shadow-2xs"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-md border border-gray-200 bg-[#fef4ea] p-1 shrink-0 overflow-hidden">
                      <SafeImage
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-gray-800 truncate">
                        {item.name}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-xs text-gray-600">
                        <div className="flex items-center gap-1.5">
                          <span>{item.weight || "Variant"} • Qty:</span>
                          <div className="inline-flex items-center rounded border border-gray-200 bg-gray-50">
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item.variantId || item.productId, Math.max(item.slug === "satkhira-aam" ? 5 : 1, item.quantity - 1))}
                              className="h-6 w-6 flex items-center justify-center text-gray-600 hover:bg-gray-200 cursor-pointer text-xs"
                            >
                              -
                            </button>
                            <span className="px-2 font-bold text-gray-800 text-xs">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item.variantId || item.productId, item.quantity + 1)}
                              className="h-6 w-6 flex items-center justify-center text-gray-600 hover:bg-gray-200 cursor-pointer text-xs"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <span className="font-bold text-gray-800">
                          {formatTakaDecimals(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Red Delete Button */}
                  <button
                    type="button"
                    onClick={() => handleItemRemove(item.variantId || item.productId)}
                    aria-label={`Remove ${item.name}`}
                    className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer shrink-0"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Shipping Address */}
          <div className="space-y-3 pt-2">
            <h2 className="text-[15px] font-bold text-gray-800 flex items-center gap-2">
              <span className="text-[#f48721] font-black text-lg">|</span>
              <span>Shipping Address</span>
            </h2>

            <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5 space-y-3.5 shadow-2xs">
              {/* Row 1: Name and Phone with Bangladesh Prefix */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block text-xs font-medium text-gray-700">গ্রাহকের নাম<input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  aria-label="Customer name" placeholder="আপনার নিজের নাম লিখুন *"
                  className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721] transition-colors"
                /></label>

                <div>
                  <div className="relative flex items-center rounded-md border border-gray-300 bg-white focus-within:border-[#f48721] transition-colors">
                    <div className="flex items-center gap-1 px-3 border-r border-gray-200 text-xs font-semibold text-gray-600 shrink-0 select-none bg-gray-50/80 h-full rounded-l-md">
                      <span>🇧🇩</span>
                      <span>88</span>
                    </div>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017******** (১১ ডিজিটের মোবাইল নম্বর) *"
                      className="w-full px-3 py-2.5 text-sm outline-none bg-transparent"
                    />
                  </div>
                  <p className="text-[11.5px] text-[#065f46] font-medium mt-1 flex items-center gap-1">
                    <span>📞</span>
                    <span>অর্ডার কনফার্মেশনের জন্য এই নম্বরে সরাসরি কল করা হবে (বাধ্যতামূলক)।</span>
                  </p>
                </div>
              </div>

              {/* Row 2: Email (Optional) */}
              <div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@gmail.com (Optional)"
                  className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721] transition-colors"
                />
              </div>

              {/* Row 3: Street Address */}
              <div>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  aria-label="Full delivery address" placeholder="বাসার নং, রোড, এলাকা, থানা, জেলা ও পোস্টকোড লিখুন *"
                  className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721] transition-colors"
                />
              </div>

              {/* Row 4: Select District & Select Thana */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="relative">
                  <select
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setThana("");
                    }}
                    className="w-full appearance-none rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-700 outline-none focus:border-[#f48721] transition-colors cursor-pointer"
                  >
                    {DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d} (Delivery {formatTakaDecimals(Number(districtFees[d] ?? (d === "Dhaka" ? delivery.dhaka ?? 0 : delivery.outside ?? 0)) / 100)})
                      </option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                    ▼
                  </span>
                </div>

                <div className="relative">
                  {availableThanas.length > 0 ? (
                    <select
                      value={thana}
                      onChange={(e) => setThana(e.target.value)}
                      className="w-full appearance-none rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-700 outline-none focus:border-[#f48721] transition-colors cursor-pointer"
                    >
                      <option value="">Select Thana (Optional)</option>
                      {availableThanas.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={thana}
                      onChange={(e) => setThana(e.target.value)}
                      placeholder="Select Thana / Area (Optional)"
                      className="w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721]"
                    />
                  )}
                  {availableThanas.length > 0 && (
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                      ▼
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Billing Address */}
          <div className="space-y-3 pt-2">
            <div className="rounded-lg border border-gray-200 bg-white p-4 flex items-center justify-between shadow-2xs">
              <h2 className="text-[15px] font-bold text-gray-800 flex items-center gap-2">
                <span className="text-[#f48721] font-black text-lg">|</span>
                <span>Billing Address</span>
              </h2>
              <div className="flex items-center gap-2 text-xs text-gray-600 font-medium select-none">
                <span className="h-4 w-4 rounded-full border-2 border-[#f48721] flex items-center justify-center">
                  <span className="h-2 w-2 rounded-full bg-[#f48721]" />
                </span>
                <span>Same as shipping address</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (col-span-5): Payment Method, Coupon, Price Breakdown, Notes, Place Order */}
        <div className="lg:col-span-5 space-y-5">
          {/* 1. Payment Options — reference design (Premium Fruit BD):
              Full Pay / 50% Pay / Cash on Delivery cards, Pay With strip,
              current payment amount bar, and the manual bKash panel.
              No SSLCommerz/card gateway exists on this store, so the Pay With
              strip shows only bKash + Cash on Delivery. */}
          <div className="space-y-3">
            <h2 className="text-[15px] font-bold text-gray-800 flex items-center gap-2">
              <span className="text-[#157347] font-black text-lg">|</span>
              <span>Payment Options</span>
            </h2>

            <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
              {/* Plan cards: Full Pay / 50% Pay / Cash On Delivery */}
              <div className="grid grid-cols-3 gap-2">
                {/* Full Pay */}
                <button
                  type="button"
                  onClick={() => selectPlan("full")}
                  className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                    payPlan === "full"
                      ? "border-[#157347] bg-[#f0f9f3] shadow-xs ring-1 ring-[#157347]"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${payPlan === "full" ? "border-[#157347]" : "border-gray-300"}`}>
                    {payPlan === "full" && <span className="h-2 w-2 rounded-full bg-[#157347]" />}
                  </span>
                  <span className="mt-2 flex h-8 w-8 items-center justify-center rounded-md bg-emerald-50 text-[#157347]">
                    <CardPaymentIcon className="h-5 w-5" />
                  </span>
                  <span className="mt-1.5 block text-[12px] sm:text-[13px] font-bold text-gray-800">Full Pay</span>
                  <span className="block text-[11px] sm:text-xs font-semibold text-gray-500">{formatTakaDecimals(total)}</span>
                </button>

                {/* 50% Pay */}
                <button
                  type="button"
                  onClick={() => selectPlan("half")}
                  className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                    payPlan === "half"
                      ? "border-[#157347] bg-[#f0f9f3] shadow-xs ring-1 ring-[#157347]"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${payPlan === "half" ? "border-[#157347]" : "border-gray-300"}`}>
                    {payPlan === "half" && <span className="h-2 w-2 rounded-full bg-[#157347]" />}
                  </span>
                  <span className="mt-2 flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-[13px] font-black text-amber-600">
                    50%
                  </span>
                  <span className="mt-1.5 block text-[12px] sm:text-[13px] font-bold text-gray-800">50% Pay</span>
                  <span className="block text-[11px] sm:text-xs font-semibold text-gray-500">{formatTakaDecimals(halfAmount)}</span>
                </button>

                {/* Cash On Delivery */}
                <button
                  type="button"
                  onClick={() => selectPlan("cod")}
                  className={`rounded-lg border p-3 text-left transition-all cursor-pointer ${
                    payPlan === "cod"
                      ? "border-[#157347] bg-[#f0f9f3] shadow-xs ring-1 ring-[#157347]"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                >
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${payPlan === "cod" ? "border-[#157347]" : "border-gray-300"}`}>
                    {payPlan === "cod" && <span className="h-2 w-2 rounded-full bg-[#157347]" />}
                  </span>
                  <span className="mt-2 flex h-8 w-8 items-center justify-center rounded-md bg-amber-50 text-amber-600">
                    <CashIcon className="h-5 w-5" />
                  </span>
                  <span className="mt-1.5 block text-[12px] sm:text-[13px] font-bold text-gray-800">Cash On Delivery</span>
                  <span className="block text-[11px] sm:text-xs font-semibold text-gray-500">Pay at door</span>
                </button>
              </div>

              {/* COD availability note */}
              <p className="flex items-start gap-1.5 rounded-md border border-amber-100 bg-amber-50/60 px-3 py-2 text-[12px] leading-relaxed text-gray-600">
                <span className="text-amber-500">ⓘ</span>
                <span><strong className="text-gray-700">Cash on Delivery</strong> is available for all products and districts.</span>
              </p>

              {/* Pay With strip — only the methods this store actually accepts */}
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-gray-100 bg-gray-50/70 px-3 py-2.5">
                <span className="text-xs font-semibold text-gray-500">Pay With</span>
                <span className="flex items-center gap-1.5 rounded-md border border-pink-200 bg-white px-2.5 py-1.5">
                  <BkashIcon className="h-5 w-5" />
                  <span className="text-xs font-bold text-[#e2136e]">bKash</span>
                </span>
                <span className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-700">
                  <CashIcon className="h-4 w-4 text-amber-600" />
                  Cash on Delivery
                </span>
              </div>

              {/* Current payment amount + progress bar */}
              <div className="rounded-lg bg-[#eef7f0] px-3.5 py-3">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-gray-600">Your current payment amount</span>
                  <span className="font-bold text-gray-900">{formatTakaDecimals(payNow)}</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full rounded-full bg-[#157347] transition-all"
                    style={{ width: `${total > 0 ? Math.round((payNow / total) * 100) : 0}%` }}
                  />
                </div>
                {payPlan === "half" && (
                  <p className="mt-2 text-[11.5px] text-gray-500">বাকি {formatTakaDecimals(dueOnDelivery)} ডেলিভারির সময় দিতে হবে।</p>
                )}
                {payPlan === "cod" && (
                  <p className="mt-2 text-[11.5px] text-gray-500">এখন কিছু দিতে হবে না — সম্পূর্ণ টাকা ডেলিভারির সময় দিতে হবে।</p>
                )}
              </div>

              {/* Yellow notice — wording depends on the selected plan */}
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-gray-700">
                {payPlan === "half" ? (
                  <p><strong>Minimum 50% advance payment required to confirm the order.</strong></p>
                ) : payPlan === "full" ? (
                  <p><strong>Full payment via bKash</strong> — TrxID দিয়ে পেমেন্ট যাচাই করে অর্ডার কনফার্ম করা হবে।</p>
                ) : (
                  <p><strong>Cash on Delivery</strong> — কোনো অগ্রিম পেমেন্ট লাগবে না, ডেলিভারির সময় সম্পূর্ণ টাকা দিতে হবে।</p>
                )}
                <p className="mt-1 text-gray-600">
                  পেমেন্ট বা অর্ডার সংক্রান্ত হেল্পের জন্য ইনবক্স করুন{" "}
                  <a href="https://wa.me/8801313946402" target="_blank" rel="noreferrer" className="font-semibold text-[#157347] underline underline-offset-2">
                    এখানে
                  </a>
                </p>
              </div>

              {/* Manual bKash (Send Money) details — shown for Full / 50% Pay */}
              {paymentMethod === "bkash" && (
                <div className="rounded-lg border border-pink-200 bg-pink-50/60 p-4 space-y-3">
                  <p className="text-[13px] text-gray-800 leading-relaxed">
                    নিচের bKash নম্বরে <strong>{formatTakaDecimals(payNow)} Send Money</strong> করুন, তারপর আপনার Transaction ID (TrxID) এখানে লিখুন।
                    {payPlan === "half" && (
                      <> বাকি {formatTakaDecimals(dueOnDelivery)} ডেলিভারির সময় দিতে হবে।</>
                    )}
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-md bg-white border border-pink-200 px-3 py-2.5">
                    <span className="text-xs text-gray-500">bKash নম্বর (Send Money)</span>
                    <span className="text-sm font-bold text-[#e2136e] tracking-wide">{BKASH_RECEIVE_NUMBER}</span>
                  </div>
                  <label className="block text-xs font-medium text-gray-700">আপনার bKash নম্বর
                    <input
                      type="tel"
                      value={bkashSenderNumber}
                      onChange={(e) => setBkashSenderNumber(e.target.value)}
                      placeholder="যেমন: 01712345678"
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721] transition-colors"
                    />
                  </label>
                  <label className="block text-xs font-medium text-gray-700">Transaction ID (TrxID) *
                    <input
                      type="text"
                      value={bkashTrxId}
                      onChange={(e) => setBkashTrxId(e.target.value)}
                      placeholder="যেমন: 9HX7K2LMNP"
                      className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#f48721] transition-colors"
                    />
                  </label>
                  <p className="text-[11.5px] text-gray-500 leading-relaxed">
                    আমরা আপনার পেমেন্ট যাচাই করে অর্ডার কনফার্ম করব। TrxID ছাড়া অর্ডার দেওয়া যাবে না।
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 2. Coupon or Gift Voucher Accordion */}
          <div className="rounded-lg border border-gray-200 bg-white overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => setCouponOpen((v) => !v)}
              className="w-full flex items-center justify-between p-4 text-left font-medium text-xs sm:text-[13.5px] text-gray-800 hover:bg-gray-50/60 transition-colors cursor-pointer select-none"
            >
              <span>Have any coupon or gift voucher?</span>
              <span className="text-gray-400 text-xs font-bold">
                {couponOpen ? "▲" : "▼"}
              </span>
            </button>

            {couponOpen && (
              <div className="px-4 pb-4 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    aria-label="Coupon code" placeholder="কুপন কোড লিখুন"
                    className="flex-1 rounded-md border border-gray-300 px-3.5 py-2 text-sm outline-none focus:border-[#f48721]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="rounded-md bg-[#f48721] hover:bg-[#df7412] px-4 py-2 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer shrink-0"
                  >
                    Apply coupon
                  </button>
                </div>
                {appliedPromo && (
                  <p className="mt-2 text-xs font-semibold text-emerald-600">
                    ✓ Code &ldquo;{appliedPromo}&rdquo; active (-৳{discount})
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 3. Cost Breakdown Box */}
          <div className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5 space-y-2.5 shadow-2xs text-[13.5px]">
            <div className="flex items-center justify-between text-gray-700">
              <span>Sub total</span>
              <span className="font-medium text-gray-900">{formatTakaDecimals(subtotal)} BDT</span>
            </div>
            <div className="flex items-center justify-between text-gray-700">
              <span>Delivery cost</span>
              <span className="font-medium text-gray-900">{formatTakaDecimals(deliveryCost)} BDT</span>
            </div>
            {discount > 0 && (
              <div className="flex items-center justify-between text-emerald-700 font-semibold">
                <span>Discount</span>
                <span>-{formatTakaDecimals(discount)} BDT</span>
              </div>
            )}
            <div className="border-t border-gray-200 pt-3 flex items-center justify-between text-base font-bold text-gray-900">
              <span>Total</span>
              <span>{formatTakaDecimals(total)} BDT</span>
            </div>
          </div>

          {/* 4. Special Notes (Optional) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                <span className="text-[#f48721] font-bold">|</span>
                <span>Special notes (Optional)</span>
              </h3>
              <span className="text-[11px] text-gray-400">{note.length} / 50 characters</span>
            </div>
            <textarea
              rows={3}
              maxLength={50}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Call before delivery"
              className="w-full rounded-md border border-gray-300 bg-white p-3 text-xs sm:text-sm outline-none focus:border-[#f48721] transition-colors resize-none"
            />
          </div>

          {/* 5. Terms & Policy Checkbox */}
          <div className="flex items-start gap-2 pt-1">
            <input
              type="checkbox"
              id="terms-checkbox"
              checked={agreedTerms}
              onChange={(e) => setAgreedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 accent-[#f48721] cursor-pointer"
            />
            <label htmlFor="terms-checkbox" className="text-xs text-gray-600 cursor-pointer leading-relaxed">
              I have read and agree to the{" "}
              <Link href="/page/terms" className="text-[#f48721] hover:underline">
                Terms and Conditions
              </Link>
              ,{" "}
              <Link href="/page/privacy" className="text-[#f48721] hover:underline">
                Privacy Policy
              </Link>{" "}
              &amp;{" "}
              <Link href="/page/refund-policy" className="text-[#f48721] hover:underline">
                Refund and Return Policy
              </Link>
              .
            </label>
          </div>

          {/* 6. Big Full-Width PLACE ORDER Button (reference design: green, shows the amount to pay now; for COD it shows the order total) */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-[#157347] hover:bg-[#0f5c36] py-3.5 px-6 text-sm sm:text-base font-bold text-white shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <BagIcon className="h-5 w-5" />
            Place Order {formatTakaDecimals(payPlan === "cod" ? total : payNow)}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-[1240px] p-8 text-center">Loading checkout...</div>}>
      <CheckoutInner />
    </Suspense>
  );
}
