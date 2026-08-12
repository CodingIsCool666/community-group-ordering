import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

describe('older-adult-first UI contract', () => {
  const globals = read('src/app/globals.css');
  const buttonClasses = read('src/components/ui/button-classes.ts');
  const publicPages = [
    'src/app/page.tsx',
    'src/app/(public)/events/page.tsx',
    'src/app/(public)/menu/page.tsx',
    'src/app/(public)/checkout/page.tsx',
  ].map(read);

  it('defines global accessible touch, radius, and warm surface tokens', () => {
    assert.match(globals, /--touch-target-min:\s*44px;/);
    assert.match(globals, /--radius:\s*8px;/);
    assert.match(globals, /--surface-warm:\s*#[0-9a-fA-F]{6};/);
    assert.match(globals, /font-size:\s*16px;/);
  });

  it('keeps buttons large, direct, and touch-safe', () => {
    assert.match(globals, /min-height:\s*var\(--touch-target-min\)/);
    assert.match(globals, /touch-action:\s*manipulation;/);
    assert.match(buttonClasses, /min-h-\[var\(--touch-target-min\)\]/);
  });

  it('provides restrained reduced-motion behavior', () => {
    assert.match(globals, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    assert.match(globals, /animation-duration:\s*0\.01ms\s*!important;/);
    assert.match(globals, /scroll-behavior:\s*auto\s*!important;/);
  });

  it('keeps public page shells away from flashy gradient or glass styles', () => {
    for (const source of publicPages) {
      assert.doesNotMatch(source, /bg-gradient-/);
      assert.doesNotMatch(source, /backdrop-blur/);
      assert.doesNotMatch(source, /blur-3xl/);
      assert.doesNotMatch(source, /rounded-3xl/);
    }
  });
});
