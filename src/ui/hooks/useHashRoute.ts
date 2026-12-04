import { useCallback, useEffect, useState } from 'react';
import { parseRoute, routeToHash, type Route } from './route';

export function useHashRoute(): readonly [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const onChange = (): void => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((next: Route) => {
    const hash = routeToHash(next);
    // Si el hash cambia, el evento hashchange actualiza la ruta; si no, se fija aquí.
    if (window.location.hash !== hash) window.location.hash = hash;
    else setRoute(next);
  }, []);

  return [route, navigate] as const;
}
