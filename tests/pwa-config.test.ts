import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { pwaOptions } from '../pwa.config';

describe('PWA config', () => {
  it('adds no runtime caching, so Supabase requests never go through the cache (S5-1)', () => {
    expect('runtimeCaching' in pwaOptions.workbox).toBe(false);
  });

  it('ships every manifest icon, including a 512px maskable PNG (S5-2)', () => {
    for (const icon of pwaOptions.manifest.icons) {
      expect(fs.existsSync(path.join(process.cwd(), 'public', icon.src)), icon.src).toBe(true);
    }
    expect(
      pwaOptions.manifest.icons.some(
        (i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable',
      ),
    ).toBe(true);
  });
});
