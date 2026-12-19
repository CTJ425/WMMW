import React from 'react';
import type { AmountKey } from '../lib/amountExpr';
import { Icon } from './Icon';

// 4×4 keypad, docs/UI-SPEC.md §5.3. When `action` is given it takes the `=` cell
// (on 記帳 it is the save key; the amount is evaluated on save anyway).
const KEYS: { key: AmountKey; label: string; name?: string; op?: boolean }[] = [
  { key: '7', label: '7' },
  { key: '8', label: '8' },
  { key: '9', label: '9' },
  { key: 'back', label: '⌫', name: '刪除', op: true },
  { key: '4', label: '4' },
  { key: '5', label: '5' },
  { key: '6', label: '6' },
  { key: '+', label: '+', op: true },
  { key: '1', label: '1' },
  { key: '2', label: '2' },
  { key: '3', label: '3' },
  { key: '-', label: '−', op: true },
  { key: '00', label: '00' },
  { key: '0', label: '0' },
  { key: 'clear', label: 'C', name: '清除', op: true },
  { key: '=', label: '=', op: true },
];

export const Keypad: React.FC<{ onKey: (key: AmountKey) => void; action?: React.ReactNode }> = ({
  onKey,
  action,
}) => (
  <div className="keypad" role="group" aria-label="數字鍵盤">
    {(action ? KEYS.filter((k) => k.key !== '=') : KEYS).map(({ key, label, name, op }) => (
      <button
        key={key}
        type="button"
        className={op ? 'op' : undefined}
        aria-label={name}
        onClick={() => onKey(key)}
      >
        {key === 'back' ? <Icon name="back" /> : label}
      </button>
    ))}
    {action}
  </div>
);
