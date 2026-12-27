import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { detectInAppBrowser } from '@/lib/inAppBrowser';
import { buildPortableMenuUrl } from '@/lib/public-url';

test('detectInAppBrowser recognizes WeChat and WhatsApp webviews', () => {
  const weChat = detectInAppBrowser(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Mobile Safari/537.36 MicroMessenger/8.0.50',
  );
  const whatsApp = detectInAppBrowser(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Mobile Safari/537.36 WhatsApp/2.24.18.80',
  );

  assert.equal(weChat.isInApp, true);
  assert.equal(weChat.isWeChat, true);
  assert.equal(whatsApp.isInApp, true);
  assert.equal(whatsApp.isWhatsApp, true);
});

test('detectInAppBrowser leaves a normal mobile browser unclassified', () => {
  const browser = detectInAppBrowser(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
  );

  assert.equal(browser.isInApp, false);
  assert.equal(browser.isWeChat, false);
  assert.equal(browser.isWhatsApp, false);
});

test('buildPortableMenuUrl removes the apex redirect and safely encodes the event', () => {
  assert.equal(
    buildPortableMenuUrl(
      'event id/with spaces',
      'https://kitchen.example',
    ),
    'https://www.kitchen.example/menu?event=event+id%2Fwith+spaces',
  );
});

test('buildPortableMenuUrl keeps local development usable and rejects unsafe origins', () => {
  assert.equal(
    buildPortableMenuUrl('event-1', 'http://localhost:3000'),
    'http://localhost:3000/menu?event=event-1',
  );
  assert.throws(
    () => buildPortableMenuUrl('event-1', 'javascript:alert(1)'),
    /HTTP or HTTPS origin/i,
  );
});

test('root metadata gives chat clients a canonical HTTPS preview', () => {
  const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf8');

  assert.match(layout, /metadataBase:\s*new URL\('https:\/\/www\.kitchen\.example'\)/);
  assert.match(layout, /openGraph:\s*\{/);
});
