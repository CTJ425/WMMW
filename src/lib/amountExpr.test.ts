import { describe, expect, it } from 'vitest';
import { evaluate, formatExpr, hasOperator, press, type AmountKey } from './amountExpr';

const typeKeys = (keys: AmountKey[], start = '') => keys.reduce(press, start);

describe('amountExpr', () => {
  it('appends digits (A1)', () => {
    expect(typeKeys(['1', '2', '0'])).toBe('120');
  });

  it('replaces a leading zero (A2)', () => {
    expect(typeKeys(['0', '5'])).toBe('5');
    expect(typeKeys(['00'])).toBe('0');
    expect(typeKeys(['+', '0', '7'], '12')).toBe('12+7');
  });

  it('caps the whole expression at 9 digits (A3)', () => {
    expect(press('123456789', '1')).toBe('123456789');
    expect(press('12345+6789', '0')).toBe('12345+6789');
    expect(press('12345678', '00')).toBe('12345678');
  });

  it('only appends an operator after a digit (A4)', () => {
    expect(press('', '+')).toBe('');
    expect(press('12+', '-')).toBe('12+');
    expect(press('12', '-')).toBe('12-');
  });

  it('deletes the last character and clears (A5)', () => {
    expect(press('120+', 'back')).toBe('120');
    expect(press('120+65', 'clear')).toBe('');
  });

  it('adds and subtracts left to right, never below zero (A6)', () => {
    expect(evaluate('120+65')).toBe(185);
    expect(evaluate('100-30+5')).toBe(75);
    expect(evaluate('50-80')).toBe(0);
    expect(evaluate('12+')).toBe(12);
    expect(evaluate('')).toBe(0);
  });

  it('replaces the expression with its result on = (A7)', () => {
    expect(press('120+65', '=')).toBe('185');
    expect(press('50-80', '=')).toBe('0');
    expect(press('', '=')).toBe('');
  });

  it('reports whether an operator is still pending a right-hand number (A8)', () => {
    expect(hasOperator('12+3')).toBe(true);
    expect(hasOperator('12+')).toBe(false);
    expect(hasOperator('12')).toBe(false);
  });

  it('formats with thousands separators and a minus sign (A9)', () => {
    expect(formatExpr('1200+65')).toBe('1,200+65');
    expect(formatExpr('1200-65')).toBe('1,200−65');
  });
});
