import { useCallback, useSyncExternalStore } from 'react';

/** Acompanha uma media query sem re-render por pixel. Sem `matchMedia` (ambiente sem DOM) vale "não bate". */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      try {
        const mq = window.matchMedia(query);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
      } catch {
        return () => {};
      }
    },
    [query],
  );
  const snapshot = useCallback(() => {
    try {
      return window.matchMedia(query).matches;
    } catch {
      return false;
    }
  }, [query]);
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
