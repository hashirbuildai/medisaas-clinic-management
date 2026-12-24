import { useState, useEffect, useCallback } from 'react';

export interface ParsedRoute {
  raw: string;
  path: string;
  param?: string;
  query: Record<string, string>;
}

function parseHash(): ParsedRoute {
  const hash = window.location.hash || '';
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  const [pathOnly, queryString] = normalized.split('?');

  const query: Record<string, string> = {};
  if (queryString) {
    const params = new URLSearchParams(queryString);
    params.forEach((value, key) => {
      query[key] = value;
    });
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

  return { raw: pathOnly, path: pathOnly || '/', query };
}

export function navigate(to: string): void {
  const normalized = to.startsWith('/') ? to : `/${to}`;
  window.location.hash = `#${normalized}`;
}

export function useHashRoute(): ParsedRoute {
  const [route, setRoute] = useState<ParsedRoute>(parseHash);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}

export function useNavigate() {
  return useCallback((to: string) => {
    navigate(to);
  }, []);
}
