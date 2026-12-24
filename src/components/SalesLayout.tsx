import React, { useState } from 'react';
import { Menu, X, Plus, MessageCircle } from 'lucide-react';
import { navigate } from '../router';

export const SalesLayout: React.FC<{
  activePath: string;
  children: React.ReactNode;
}> = ({ activePath, children }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Overview', path: '/' },
    { label: 'Pricing', path: '/pricing' },
    { label: 'Get Started', path: '/checkout' },
  ];

  const handleNav = (path: string) => {
    navigate(path);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <div className="w-9 h-9 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5 stroke-[3]" />
            </div>
            <div className="text-left leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 block">
                MediSaaS
              </span>
              <span className="text-[10px] font-medium text-slate-500 block -mt-0.5">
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
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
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
              onClick={() => handleNav('/platform-admin')}
              className="px-3 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap"
            >
              Platform Admin
            </button>
            <button
              type="button"
              onClick={() => handleNav('/login')}
              className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              Clinic Login
            </button>
            <button
              type="button"
              onClick={() => handleNav('/pricing')}
              className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer min-h-[42px] whitespace-nowrap"
            >
              Choose Plan
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
            {navLinks.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => handleNav(link.path)}
                className={`w-full text-left px-4 py-3 rounded-lg text-base font-semibold min-h-[46px] ${
                  activePath === link.path
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {link.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="w-full px-4 py-3 rounded-lg text-base font-semibold text-slate-800 border border-slate-300 min-h-[46px]"
              >
                Clinic Login
              </button>
              <button
                type="button"
                onClick={() => handleNav('/pricing')}
                className="w-full px-4 py-3 rounded-lg text-base font-semibold text-white bg-teal-700 min-h-[46px]"
              >
                View Plans & Pricing
              </button>
              <button
                type="button"
                onClick={() => handleNav('/platform-admin')}
                className="w-full px-4 py-2.5 text-sm font-medium text-slate-500 text-center"
              >
                Platform Admin Console
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-[#0B1526] text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                <Plus className="w-5 h-5 stroke-[3]" />
              </div>
              <span className="font-display text-lg font-extrabold text-white">MediSaaS</span>
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              Modern clinic management built for Pakistani doctors, reception desks, and growing medical centers. Simple PKR pricing with manual Bank, JazzCash, and EasyPaisa activation.
            </p>
            <a
              href="https://wa.me/923000000000?text=Assalam-o-Alaikum%2C%20I%20want%20to%20activate%20MediSaaS%20for%20my%20clinic."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Sales Support
            </a>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-white">Product</h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button type="button" onClick={() => handleNav('/')} className="hover:text-white cursor-pointer">
                  Features Overview
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNav('/pricing')} className="hover:text-white cursor-pointer">
                  PKR Pricing Plans
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNav('/checkout')} className="hover:text-white cursor-pointer">
                  Activate a Clinic
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <h3 className="font-semibold text-white">Portals</h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button type="button" onClick={() => handleNav('/login')} className="hover:text-white cursor-pointer">
                  Clinic Software Login
                </button>
              </li>
              <li>
                <button type="button" onClick={() => handleNav('/platform-admin')} className="hover:text-white cursor-pointer">
                  Platform Admin Panel
                </button>
              </li>
              <li className="text-slate-500 pt-1">Lahore · Karachi · Islamabad</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} MediSaaS — Clinic Management Software</span>
            <span>Demo preview available · Manual bank / JazzCash / EasyPaisa billing</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
