# UNIVERSAL MOBILE-FIRST UX PROMPT
## Compact Grids, Touch-Friendly Layouts, Sheets, Forms and Performance

This is a **change request to refine mobile UX only.** Do not change any business logic, API, routing, content or desktop design. Refine **how every page, component, product/item grid, button and link looks and behaves on phones** (and portrait tablets).

**Core principle:** do not just shrink the desktop layout. On phones, things that are big or spread out on desktop become **compact, scannable, thumb-friendly** patterns: small grids, horizontal swipe rows, accordions, bottom sheets, sticky action bars. Design mobile-first (base styles = phone; upgrade upward at standard breakpoints, e.g. 640px, 768px, 1024px). Desktop (1024px and up) must look exactly as it does now — this is a mobile-only refinement.

---

## 1. GLOBAL FOUNDATIONS

- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. Use `svh` / `dvh` units instead of `vh` where relevant. Respect safe areas with `env(safe-area-inset-*)` on any fixed header, sticky bars and floating buttons.
- **No horizontal scroll anywhere** at 320 to 430px widths. Wide content (tables, code blocks, image strips) scrolls inside its own container, never the page.
- Page side padding around 16px (12px at 360px and below). Consistent spacing scale (4/8/12/16/24). Section vertical spacing tighter on mobile than desktop (roughly half).
- **Type scale (mobile):** headings scaled down from desktop using `clamp()`, body text 15 to 16px, secondary/caption text 13 to 14px, nothing smaller than 12px except true captions. **All form inputs 16px or larger** so iOS never zooms in on focus.
- **Touch targets at least 44 x 44px** (add padding to icon-only buttons to reach this), with at least 8px between neighbouring tappable elements. Use `touch-action: manipulation`, visible `:active` press feedback, and apply hover-only styles inside `@media (hover: hover)` so they don't stick on touch devices.
- Images: responsive `srcset`/`sizes`, modern formats (WebP/AVIF), `loading="lazy"` below the fold, explicit `aspect-ratio` so nothing shifts as images load.
- Limit to two font families and a small set of weights, `font-display: swap`.

---

## 2. COMPACT COMPONENT RULES (the core of this request)

Apply this table to whatever this site's components actually are — the goal is the same shrink-to-compact treatment everywhere, not a specific set of named sections:

| Component type | Phone treatment |
|---|---|
| A row of highlight items/features/stats | 2 x 2 grid (or 2 x N), small icon/number + 1 to 2 line label, no long descriptions |
| Icon rows (features, amenities, categories) | Small icon grid, 3 to 4 per row, compact icon + short label |
| Product/item cards (catalog, menu, portfolio, listings) | Horizontal swipe row with scroll-snap and a dot indicator, OR a dense 2-column grid — pick whichever fits the content; cards themselves are compact (small thumbnail, 1 to 2 line title, price/meta on one line, single clear primary action) |
| Category/tag chips and filters | Horizontal scrollable chip row, not a wrapped block; active filters shown as small removable chips |
| Any grouped listing (locations, team members, FAQs, articles) | Compact rows or small cards; long lists get accordions or "show more" rather than everything expanded |
| Long-form content sections (about, policies, terms) | Collapsed into accordions with a short visible summary line |
| Tables and data grids | Convert to stacked label/value rows or small 2-column mini cards; never let a table force horizontal page scroll |
| Testimonials/reviews | Swipe carousel, one card visible at a time |
| Footer | Accordion link groups, a compact contact row, small copyright line |
| Buttons | Primary actions full width inside forms, dialogs and sheets; secondary actions compact and inline; icon-only buttons for simple actions (call, copy, share, map) |
| Navigation links (in a menu) | List rows at least 48px tall, generous tap area, no cramped multi-column nav on mobile |

General card rules on mobile: 12px padding, 10 to 12px radius, one clear primary action per card, no decorative extras that only make sense on a big desktop canvas. Never present more than the essential 2 to 3 pieces of information per compact card — anything else belongs behind a tap-through detail view.

---

## 3. HEADER, MENU AND FLOATING ELEMENTS

- Compact header (roughly 56px tall on mobile): logo scaled down, a 44px hamburger or menu control, and at most one small primary action button visible in the bar.
- If there's a slide-over or overlay menu, make its rows at least 48px tall, close it on route change and on the browser back button, trap focus while open, and support swipe-to-close where natural.
- Any floating action button (chat, WhatsApp, "back to top", etc.): 48px, positioned clear of any sticky bottom bar and the device's safe area; hide it while a text input is focused (so it doesn't sit on top of the keyboard) or on screens where it would collide with another sticky control.
- Toasts and notifications appear above sticky bars, never behind them. Add bottom padding to page content equal to the height of any sticky bar so nothing gets hidden behind it.

---

## 4. FORMS

- Single column everywhere on mobile. Labels sit above inputs (never rely on placeholder-only labels). Errors appear inline under the field with an icon and clear wording.
- Break long forms into logical, collapsible or steppable sections instead of one long scroll; show a compact progress indicator if there are multiple steps.
- Use the correct mobile keyboard and autofill for each field (`inputMode`, `type="email"`/`"tel"`, proper `autocomplete` values, `enterKeyHint`). Auto-format structured fields (phone numbers, card-like numeric fields) as the user types. Password fields get a show/hide toggle.
- File/image upload fields show a thumbnail preview after selection and support the camera or gallery on mobile (`accept="image/*"`), and should compress large images client-side before upload where practical.
- When a field is focused, make sure it scrolls into view above the on-screen keyboard; keep sticky action buttons positioned with the safe area in mind so the keyboard never covers them. Prevent double-submits with a disabled/loading state on the submit button.

---

## 5. STICKY ACTION BARS AND BOTTOM SHEETS

- Any multi-step or transactional flow (checkout, booking, a multi-field wizard) gets a **sticky bottom bar** on mobile showing the key running total/status plus the primary action button, respecting the safe area.
- Any picker that would be awkward as a full-page navigation or a cramped dropdown on mobile (long lists: locations, categories, dates, options) becomes a **bottom sheet**: drag handle, backdrop, a search field at the top if the list is long, rows at least 48px tall, `overscroll-behavior: contain`, body scroll locked while open, closes on swipe-down, tap-outside, or the browser back button.

---

## 6. INTERACTION POLISH

- Every tappable element gets consistent, fast press feedback (roughly 150ms), never relies on a hover-only state.
- Provide sensible empty, loading, offline and error states for every data-driven view, each with one clear next action (not just a blank screen or a spinner forever).
- Use skeleton placeholders instead of bare spinners for content that takes a moment to load.
- Keep animations short (150 to 250ms), animate only `transform` and `opacity` for performance, and respect `prefers-reduced-motion` by disabling or shortening non-essential motion.

---

## 7. PERFORMANCE ON MOBILE NETWORKS

- Targets on a mid-range Android device over 4G: LCP under 2.5s, CLS under 0.1, INP under 200ms; aim for a Lighthouse mobile score of at least 90 for Performance, Accessibility and Best Practices.
- Route-level code splitting, lazy-load below-the-fold sections and any heavy components (maps, media players, complex widgets), debounce search/filter inputs, cache data that doesn't change often, and prefer skeletons over spinners.

---

## 8. ACCESSIBILITY ON MOBILE

- Text remains usable at 200% zoom without breaking the layout. Maintain WCAG AA contrast throughout.
- All icon-only buttons have accessible labels. Custom controls (steppers, chips, segmented controls, sheets) are implemented as proper accessible components, not divs with click handlers.
- Focus is trapped inside any open sheet/overlay and returns to the triggering element when it closes. Keyboard and screen-reader users can reach and operate everything a mouse/touch user can.

---

## 9. QA MATRIX AND ACCEPTANCE CHECKLIST

Test at these viewport widths (portrait unless noted): 320 x 568, 360 x 800, 390 x 844, 412 x 915, 430 x 932, a common landscape-phone size, and a tablet-portrait size (e.g. 768 x 1024).

- No horizontal scroll and no clipped or overlapping content on any page at any of the tested widths.
- Every tap target is at least 44px and every form input is 16px or larger (no unwanted zoom on focus).
- Groups of items, features, stats, cards and links follow the compact patterns in section 2 (small grids, swipe rows, accordions, stacked rows) instead of a shrunk-down desktop layout.
- Sticky bars never hide page content or collide with floating buttons; the on-screen keyboard never covers the field currently being edited.
- Any multi-step flow is comfortable to complete one-handed on a 360px-wide screen.
- Desktop layouts (1024px and up) are completely unchanged from before this request; only mobile and small-tablet layouts are affected.
- Lighthouse mobile scores meet the targets in section 7, verified on a real Android Chrome device and a real iOS Safari device, not only in a browser's device emulator.
