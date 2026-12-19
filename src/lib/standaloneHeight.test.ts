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
  root.removeProperty('--app-h');
  root.removeProperty('--app-gap');
});

describe('trackStandaloneHeight', () => {
  it('sizes the shell to the screen in an iOS home-screen app', () => {
    setWindow(true, [375, 762], [375, 812]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--app-h')).toBe('812px');
    expect(root.getPropertyValue('--app-gap')).toBe('50px');
  });

  it('does nothing in the browser', () => {
    setWindow(false, [375, 762], [375, 812]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--app-h')).toBe('');
  });

  it('leaves a window narrower than the screen alone (iPad Split View)', () => {
    setWindow(true, [507, 1000], [1024, 1366]);
    trackStandaloneHeight();
    expect(root.getPropertyValue('--app-h')).toBe('');
  });
});
