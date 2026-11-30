"use client";
import {useEffect} from 'react';
import {useCatalog} from '@/context/CatalogContext';

// WhatsApp/tel links need the international format (8801XXXXXXXXX).
// Admin settings may store the number in local format (01313...), so
// normalise here instead of trusting the stored value — otherwise wa.me
// gets "01313946402" and WhatsApp shows "missing a country code".
function toIntlBD(raw: unknown): string {
  const d = String(raw ?? '').replace(/[^0-9]/g, '');
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return '880' + d.slice(1);
  if (d.startsWith('1') && d.length === 10) return '880' + d;
  return d;
}

export function StoreAppearance(){const {settings}=useCatalog();useEffect(()=>{const a=settings.appearance||{},c=settings.contact||{};
 if(typeof a.primary==='string')document.documentElement.style.setProperty('--store-green',a.primary);
 if(typeof a.accent==='string')document.documentElement.style.setProperty('--store-orange',a.accent);
 if(a.favicon && a.favicon !== '/favicon.ico' && a.favicon !== '/icon.png'){let link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(!link){link=document.createElement('link');link.rel='icon';document.head.appendChild(link);}link.href=String(a.favicon);}
 if(a.logo && a.logo !== '/images/halal-sheba-logo.png' && a.logo !== '/images/halal-sheba-logo-framed.jpeg')document.querySelectorAll<HTMLImageElement>('img[src*="halal-sheba-logo"]').forEach(img=>{img.src=String(a.logo);});
 if(c.phone)document.querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]').forEach(link=>{link.href='tel:+'+toIntlBD(c.phone);});
 if(c.whatsapp){const wa=toIntlBD(c.whatsapp);document.querySelectorAll<HTMLAnchorElement>('a[href*="whatsapp.com"],a[href*="wa.me"]').forEach(link=>{const u=new URL(link.href);if(u.hostname==='wa.me')u.pathname='/'+wa;else u.searchParams.set('phone',wa);link.href=u.toString();});}
},[settings]);const primary=String(settings.appearance?.primary||'');const accent=String(settings.appearance?.accent||'');return <style>{`${/^#[0-9a-f]{6}$/i.test(primary)?`.store-primary-link{background:${primary}!important}.store-hero h1,.store-section-heading h2{color:${primary}!important}`:''}${/^#[0-9a-f]{6}$/i.test(accent)?`.store-slide-dots button .is-active{background:${accent}!important}`:''}`}</style>;}
