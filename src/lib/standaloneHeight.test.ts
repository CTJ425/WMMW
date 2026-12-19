import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackStandaloneHeight } from './standaloneHeight';

const setWindow = (standalone: boolean, inner: [number, number], scr: [number, number]) => {
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
  vi.stubGlobal('innerWidth', inner[0]);
  vi.stubGlobal('innerHeight', inner[1]);
  vi.stubGlobal('screen', { width: scr[0], height: scr[1] });
};

const root = document.documentElement.style;

afterEach(() => {
  vi.unstubAllGlobals();
  root.removeProperty('--safe-bottom');
});

describe('trackStandaloneHeight', () => {
  it('drops the home-indicator room when the iOS viewport is already short', () => {
    setWindow(true, [375, 762], [375, 812]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--safe-bottom')).toBe('0px');
  });

  it('keeps the inset when the viewport reaches the bottom of the screen', () => {
    setWindow(true, [375, 812], [375, 812]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--safe-bottom')).toBe('');
  });

  it('does nothing in the browser', () => {
    setWindow(false, [375, 762], [375, 812]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--safe-bottom')).toBe('');
  });

  it('leaves a window narrower than the screen alone (iPad Split View)', () => {
    setWindow(true, [507, 1000], [1024, 1366]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--safe-bottom')).toBe('');
  });
});
