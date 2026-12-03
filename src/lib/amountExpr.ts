// Amount expression for the entry keypad (docs/UI-SPEC.md §5.3, docs/designs/p2-entry.md E2).
// Internally only 0-9, '+' and '-'; integers only.

export type AmountKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00'
  | '+' | '-' | 'back' | 'clear' | '=';

const MAX_DIGITS = 9;

const isOperator = (ch: string | undefined) => ch === '+' || ch === '-';

export function evaluate(expr: string): number {
  const terms = expr.replace(/[+-]$/, '').match(/[+-]?\d+/g);
  if (!terms) return 0;
  const sum = terms.reduce((acc, term) => acc + Number(term), 0);
  return Math.max(0, sum);
}

export function hasOperator(expr: string): boolean {
  return /[+-]/.test(expr.replace(/[+-]$/, ''));
}

export function press(expr: string, key: AmountKey): string {
  switch (key) {
    case 'back':
      return expr.slice(0, -1);
    case 'clear':
      return '';
    case '=':
      return expr ? String(evaluate(expr)) : '';
    case '+':
    case '-':
      return expr && !isOperator(expr.at(-1)) ? expr + key : expr;
    default: {
      // Rebuilding the current number through Number() drops leading zeros: '0'+'5' -> '5', ''+'00' -> '0'.
      const segment = expr.match(/\d+$/)?.[0] ?? '';
      const next = expr.slice(0, expr.length - segment.length) + String(Number(segment + key));
      return next.replace(/[+-]/g, '').length > MAX_DIGITS ? expr : next;
    }
  }
}

export function formatExpr(expr: string): string {
  return expr
    .replace(/\d+/g, (n) => Number(n).toLocaleString('en-US'))
    .replace(/-/g, '−');
}
