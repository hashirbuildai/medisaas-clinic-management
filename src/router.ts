import { useCallback, useEffect, useState } from 'react';

export interface ParsedRoute {
  raw: string;
  path: string;
  param?: string;
  clinicSlug?: string;
  query: Record<string, string>;
}

const NAV_EVENT = 'medisaas:navigate'; export function softwarePath(slug: string, subPath = '/dashboard'): string { const cleanSlug = encodeURIComponent((slug || '').trim().toLowerCase()); const cleanSub = subPath.startsWith('/') ? subPath : `/${subPath}`; return `/software/${cleanSlug}${cleanSub}`; } export function buildPath(slug: string, subPath = '/dashboard'): string { return softwarePath(slug, subPath); }

// Clean-path router (History API). Legacy hash URLs such as
// /#/pricing or /#/software/:slug/login are converted to
// /pricing and /software/:slug/login on load and on click.
export function normalisePath(to: string): string {
  let value = (to || '/').trim();
  if (value.startsWith('#')) value = value.slice(1);
  if (!value.startsWith('/')) value = `/${value}`;
  const [pathPart, ...rest] = value.split('?');
  const query = rest.length > 0 ? `?${rest.join('?')}` : '';
  let path = pathPart.replace(/\/+$/, '') || '/';
  if (path === '/platform-admin') path = '/admin';
  return `${path}${query}`;
}

function legacyHashPath(): string | null {
  const hash = window.location.hash;
  return hash.startsWith('#/') ? normalisePath(hash.slice(1)) : null;
}

function currentPath(): string {
  return legacyHashPath() ?? normalisePath(`${window.location.pathname}${window.location.search}`);
}

export function parseRoute(input: string): ParsedRoute {
  const rawInput = normalisePath(input || '/');
  const [pathOnly, queryString = ''] = rawInput.split('?');
  const query: Record<string, string> = {};
  new URLSearchParams(queryString).forEach((value, key) => {
    query[key] = value;
  });

  // Per-clinic software routes: /software/:slug/...
  if (pathOnly.startsWith('/software/')) {
    const rest = pathOnly.slice('/software/'.length);
    const parts = rest.split('/').filter(Boolean);
    const clinicSlug = decodeURIComponent(parts[0] || '').toLowerCase();
    const subParts = parts.slice(1);
    const subPath = subParts.length > 0 ? `/${subParts.join('/')}` : '/dashboard';
    if (subPath === '/login') {
      return { raw: pathOnly, path: '/software/:slug/login', clinicSlug, query };
    }
    if (subPath.startsWith('/patient/')) {
      const id = decodeURIComponent(subPath.slice('/patient/'.length));
      return { raw: pathOnly, path: '/patient/:id', param: id, clinicSlug, query };
    }
    return { raw: pathOnly, path: subPath, clinicSlug, query };
  }

  if (pathOnly.startsWith('/patient/')) {
    const id = decodeURIComponent(pathOnly.slice('/patient/'.length));
    return { raw: pathOnly, path: '/patient/:id', param: id, query };
  }

  if (pathOnly.startsWith('/clinic/')) {
    const rest = pathOnly.slice('/clinic/'.length);
    const parts = rest.split('/').filter(Boolean);
    const slug = decodeURIComponent(parts[0] || '').toLowerCase();
    if (parts[1] === 'token') {
      return { raw: pathOnly, path: '/clinic/:slug/token', param: slug, query };
    }
    return { raw: pathOnly, path: '/clinic/:slug', param: slug, query };
  }

  if (pathOnly === '/admin') return { raw: pathOnly, path: '/platform-admin', query };  return { raw: pathOnly, path: pathOnly || '/', query };
}

// Legacy name kept for existing imports; now parses the clean path
// (or a legacy hash URL, which is converted to its clean path).
export function parseHash(): ParsedRoute {
  return parseRoute(currentPath());
}

export function navigate(to: string): void {
  const target = normalisePath(to);
  const current = `${window.location.pathname}${window.location.search}`;
  if (target !== current) {
    window.history.pushState({}, '', target);
  } else if (window.location.hash.startsWith('#/')) {
    window.history.replaceState({}, '', target);
  }
  window.dispatchEvent(new Event(NAV_EVENT));
  window.scrollTo({ top: 0 });
}

let linkInterceptorInstalled = false;

// Convert every in-app link click to clean-path navigation, including
// older href="#/…" links still present in page markup.
function installLinkInterceptor(): void {
  if (linkInterceptorInstalled || typeof document === 'undefined') return;
  linkInterceptorInstalled = true;
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as Element | null;
    const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;
    if (anchor.target && anchor.target !== '_self') return;
    if (anchor.hasAttribute('download')) return;
    const href = anchor.getAttribute('href') || '';
    if (href.startsWith('#/')) {
      event.preventDefault();
      navigate(href.slice(1));
      return;
    }
    if (href.startsWith('#')) return;
    let url: URL;
    try {
      url = new URL(anchor.href);
    } catch {
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (url.pathname.startsWith('/api/')) return;
    if (url.pathname === '/platform-setup') return;
    if (/\.[a-z0-9]+$/i.test(url.pathname)) return;
    event.preventDefault();
    navigate(`${url.pathname}${url.search}`);
  });
}

export function useRoute(): ParsedRoute {
  const [route, setRoute] = useState<ParsedRoute>(parseHash);

  useEffect(() => {
    installLinkInterceptor();
    const sync = () => {
      const clean = currentPath();
      const shown = `${window.location.pathname}${window.location.search}`;
      if (clean !== shown || window.location.hash.startsWith('#/')) {
        window.history.replaceState({}, '', clean);
      }
      setRoute(parseRoute(clean));
    };
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener(NAV_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(NAV_EVENT, sync);
    };
  }, []);

  return route;
}

// Legacy name kept for existing imports.
export function useHashRoute(): ParsedRoute {
  return useRoute();
}

export function useNavigate() {
  return useCallback((to: string) => {
    navigate(to);
  }, []);
}
