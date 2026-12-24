import { useState, useEffect, useCallback } from 'react';

export interface ParsedRoute {
  raw: string;
  path: string;
  param?: string;
}

function parseHash(): ParsedRoute {
  const hash = window.location.hash || '';
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
  const pathOnly = normalized.split('?')[0];

  if (pathOnly.startsWith('/patient/')) {
    const id = decodeURIComponent(pathOnly.slice('/patient/'.length));
    return { raw: pathOnly, path: '/patient/:id', param: id };
  }

  return { raw: pathOnly, path: pathOnly || '/' };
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
