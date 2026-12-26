import React, { useEffect, useState } from 'react';
import { Menu, X, Plus, MessageCircle, ChevronDown, ExternalLink, PlayCircle } from 'lucide-react';
import { navigate } from '../router';
import { DEMO_CLINIC_URL, YOUTUBE_DEMO_URL } from '../seo';

export const SalesLayout: React.FC<{
  activePath: string;
  children: React.ReactNode;
}> = ({ activePath, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFooterGroup, setOpenFooterGroup] = useState<'product' | 'company' | null>(null);

  const navLinks = [
    { label: 'Overview', path: '/' },
    { label: 'Pricing', path: '/pricing' },
    { label: 'Get Started', path: '/checkout' },
  ];

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onRouteChange = () => setMenuOpen(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, [menuOpen]);

  const handleNav = (path: string) => {
    navigate(path);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-white text-slate-900 overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 pt-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNav('/')}
            aria-label="MediSaaS Home — Clinic Management Software Pakistan"
            className="flex items-center gap-2.5 cursor-pointer shrink-0 min-h-[44px]"
          >
            <div className="w-8 h-8 md:w-9 md:h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4 md:w-5 md:h-5 stroke-[3]" />
            </div>
            <div className="text-left leading-tight">
              <span className="font-display text-base md:text-lg font-extrabold tracking-tight text-slate-900 block">
                MediSaaS
              </span>
              <span className="text-[11px] font-medium text-slate-500 block -mt-0.5">
                Clinic Software PK
              </span>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Sales navigation">
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => handleNav(link.path)}
                aria-current={activePath === link.path ? 'page' : undefined}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap min-h-[40px] ${
                  activePath === link.path
                    ? 'text-teal-700 bg-teal-50 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('/pricing')}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              Choose Plan
            </button>
          </div>

          <div className="md:hidden flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('/pricing')}
              className="px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer min-h-[40px] whitespace-nowrap"
            >
              Plans
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5 shadow-lg pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => handleNav(link.path)}
                aria-current={activePath === link.path ? 'page' : undefined}
                className={`w-full text-left px-4 py-3 rounded-lg text-base font-semibold min-h-[48px] flex items-center ${
                  activePath === link.path
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {link.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <a
                href={DEMO_CLINIC_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 min-h-[44px]"
              >
                Demo Clinic
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href={YOUTUBE_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 min-h-[44px]"
              >
                <PlayCircle className="w-3.5 h-3.5 text-rose-600" />
                Video Tour
              </a>
            </div>
            <button
              type="button"
              onClick={() => handleNav('/pricing')}
              className="w-full mt-2 px-4 py-3 rounded-lg text-base font-semibold text-white bg-teal-700 min-h-[48px]"
            >
              View Plans &amp; Pricing
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[#0B1526] text-slate-300 border-t border-slate-800 pb-safe">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12 grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                <Plus className="w-5 h-5 stroke-[3]" />
              </div>
              <span className="font-display text-lg font-extrabold text-white">MediSaaS</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Cloud clinic management software built for Pakistani doctors, reception desks, and growing medical centers. Simple PKR pricing with manual Bank, JazzCash, and EasyPaisa activation.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href="https://wa.me/923000000000?text=Assalam-o-Alaikum%2C%20I%20want%20to%20activate%20MediSaaS%20for%20my%20clinic."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Sales Support
              </a>
              <a
                href={YOUTUBE_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Watch MediSaaS demo tour video on YouTube"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors min-h-[44px]"
              >
                <PlayCircle className="w-4 h-4 text-rose-400" />
                Watch Demo
              </a>
            </div>
          </div>

          {/* Product Links — Accordion on mobile, expanded on desktop */}
          <div className="border-t border-slate-800/80 pt-3 md:border-t-0 md:pt-0 text-sm">
            <button
              type="button"
              onClick={() => setOpenFooterGroup((g) => (g === 'product' ? null : 'product'))}
              aria-expanded={openFooterGroup === 'product'}
              className="md:hidden w-full flex items-center justify-between font-semibold text-white min-h-[44px]"
            >
              <span>Product &amp; Demos</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openFooterGroup === 'product' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <h3 className="hidden md:block font-semibold text-white mb-2.5">Product &amp; Demos</h3>
            <ul
              className={`space-y-2 text-slate-400 ${
                openFooterGroup === 'product' ? 'block pt-1 pb-2' : 'hidden md:block'
              }`}
            >
              <li>
                <a
                  href="#/"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/');
                  }}
                  className="hover:text-white cursor-pointer inline-flex items-center min-h-[36px] md:min-h-0"
                >
                  Clinic Software Features
                </a>
              </li>
              <li>
                <a
                  href="#/pricing"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/pricing');
                  }}
                  className="hover:text-white cursor-pointer inline-flex items-center min-h-[36px] md:min-h-0"
                >
                  PKR Pricing Plans (Rs 2,999–15,000)
                </a>
              </li>
              <li>
                <a
                  href="#/checkout"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/checkout');
                  }}
                  className="hover:text-white cursor-pointer inline-flex items-center min-h-[36px] md:min-h-0"
                >
                  Order &amp; Activate Clinic
                </a>
              </li>
              <li>
                <a
                  href={DEMO_CLINIC_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white inline-flex items-center gap-1 min-h-[36px] md:min-h-0"
                >
                  Live Demo Clinic Website
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li>
                <a
                  href={YOUTUBE_DEMO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white inline-flex items-center gap-1 min-h-[36px] md:min-h-0"
                >
                  YouTube Full Video Tour
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Company Links — Accordion on mobile, expanded on desktop */}
          <div className="border-t border-slate-800/80 pt-3 md:border-t-0 md:pt-0 text-sm">
            <button
              type="button"
              onClick={() => setOpenFooterGroup((g) => (g === 'company' ? null : 'company'))}
              aria-expanded={openFooterGroup === 'company'}
              className="md:hidden w-full flex items-center justify-between font-semibold text-white min-h-[44px]"
            >
              <span>Company</span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openFooterGroup === 'company' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <h3 className="hidden md:block font-semibold text-white mb-2.5">Company</h3>
            <ul
              className={`space-y-2 text-slate-400 ${
                openFooterGroup === 'company' ? 'block pt-1 pb-2' : 'hidden md:block'
              }`}
            >
              <li className="text-slate-400">Built by Hashir Builds AI</li>
              <li className="text-slate-400">Lahore · Karachi · Islamabad</li>
              <li className="pt-2">
                <button
                  type="button"
                  onClick={() => handleNav('/platform-admin')}
                  className="text-xs text-slate-500 hover:text-slate-300 cursor-pointer min-h-[36px] md:min-h-0 inline-flex items-center"
                >
                  Platform Admin
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 text-center sm:text-left">
            <span>© {new Date().getFullYear()} MediSaaS — Clinic Management Software Pakistan</span>
            <span>Manual bank / JazzCash / EasyPaisa billing · Cloudflare D1 &amp; KV</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
