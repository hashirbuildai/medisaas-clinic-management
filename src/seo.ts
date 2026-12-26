import { useEffect } from 'react';
// MediSaaS SEO helper: per-route title/meta, image alt + lazy loading, internal links.
// SITE_URL future switch: devwithhash.site (see SEO-README.md)
const SITE = 'https://devwithhash.site';
export const DEMO_CLINIC_URL = 'https://shifa-care-clinic.pages.dev/';
export const YOUTUBE_DEMO_URL = 'https://youtu.be/lV6UpIgz8mk';
const routes: Record<string, {title: string; desc: string; index: boolean}> = {
  '': {title: 'MediSaaS — Clinic Management Software in Pakistan | Patients, Tokens, Billing & AI Booking', desc: 'MediSaaS is clinic management software for Pakistani clinics: patient records, live token queue, appointments, PKR billing, doctor logins, notifications and AI booking. Plans from Rs 2,999/month.', index: true},
  pricing: {title: 'Clinic Software Pricing in Pakistan — Rs 2,999/month | MediSaaS', desc: 'MediSaaS pricing: Starter Rs 2,999, Growth Rs 6,999, Pro Rs 15,000 per month. Pay by Bank, JazzCash or EasyPaisa, no card needed.', index: true},
  checkout: {title: 'Activate Your Clinic Software | MediSaaS', desc: 'Choose a MediSaaS plan, pay by Bank Transfer, JazzCash or EasyPaisa, upload the screenshot and get your clinic Super Admin login after approval.', index: true},
};
function setMeta(name: string, content: string) {
  let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el); }
  el.content = content;
}
function enhanceImages() {
  document.querySelectorAll('img').forEach((img, i) => {
    const alt = (img.getAttribute('alt') || '').trim();
    if (!alt || /^(doctor|image|photo|clinic)$/i.test(alt)) img.setAttribute('alt', 'MediSaaS clinic management software for Pakistani doctors and clinics');
    if (!img.getAttribute('loading')) img.setAttribute('loading', i === 0 ? 'eager' : 'lazy');
    img.setAttribute('decoding', 'async');
    if (!img.getAttribute('width') && img.naturalWidth) img.setAttribute('width', String(img.naturalWidth));
    if (!img.getAttribute('height') && img.naturalHeight) img.setAttribute('height', String(img.naturalHeight));
  });
  document.querySelectorAll('a[target="_blank"]').forEach(a => a.setAttribute('rel', 'noopener noreferrer'));
}
function addSeoLinks() {
  const hash = (location.hash.startsWith('#/') ? location.hash.replace('#/', '') : location.pathname.replace(/^\//, '')).split('/')[0];
  const existing = document.getElementById('medisaas-seo-links');
  if (hash && !routes[hash]) { existing?.remove(); return; }
  if (existing) return;
  const nav = document.createElement('nav');
  nav.id = 'medisaas-seo-links';
  nav.setAttribute('aria-label', 'MediSaaS clinic software links');
  nav.style.cssText = 'padding:20px;text-align:center;font-size:14px;line-height:2;background:#0b2530;color:#cbd5e1';
  nav.innerHTML = '<h2 style="font-size:16px;color:#fff;margin:0 0 6px">Clinic Management Software in Pakistan</h2>' +
    '<p style="max-width:760px;margin:0 auto 8px">MediSaaS helps clinics and doctors manage patient records, live token queues, appointments, PKR billing, prescriptions, staff roles, notifications and AI booking from one mobile-friendly dashboard.</p>' +
    '<a style="color:#5eead4" href="/pricing">Clinic software pricing plans</a> · ' +
    '<a style="color:#5eead4" href="/checkout">Activate your clinic</a> · ' +
    '<a style="color:#5eead4" href="https://shifa-care-clinic.pages.dev/" target="_blank" rel="noopener noreferrer">Demo clinic website with AI booking</a> · ' +
    '<a style="color:#5eead4" href="https://youtu.be/lV6UpIgz8mk" target="_blank" rel="noopener noreferrer">Watch MediSaaS live demo</a>';
  document.body.appendChild(nav);
}
function applySeo() {
  const hash = (location.hash.startsWith('#/') ? location.hash.replace('#/', '') : location.pathname.replace(/^\//, '')).split('/')[0];
  const r = routes[hash];
  if (r) {
    document.title = r.title;
    setMeta('description', r.desc);
    setMeta('robots', 'index, follow, max-image-preview:large');
    const c = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (c) c.href = SITE + '/' + hash;
  } else {
    document.title = 'MediSaaS — Clinic Software';
    setMeta('robots', 'noindex, nofollow');
  }
  enhanceImages();
  addSeoLinks();
}
window.addEventListener('hashchange', () => setTimeout(applySeo, 300));window.addEventListener('popstate', () => setTimeout(applySeo, 300));window.addEventListener('medisaas:navigate', () => setTimeout(applySeo, 300));
new MutationObserver(() => enhanceImages()).observe(document.documentElement, {childList: true, subtree: true});
setTimeout(applySeo, 500);

export function useRouteSeo(routePath?: string) {
  useEffect(() => {
    applySeo();
  }, [routePath]);
}
