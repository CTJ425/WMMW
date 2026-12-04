import { useCallback, useState } from 'react';

/** Year and 0-indexed month, starting at the current month. */
export function useMonthCursor() {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const shift = useCallback((delta: number) => {
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }, []);
  return { ...cursor, shift };
}
