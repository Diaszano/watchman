// Browser smoke tests against the built site in dist/. Named *.e2e.ts so a plain `bun test`
// (unit tests) skips them; run with `bun run test:e2e`.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chromium, type Browser, type Page } from 'playwright';

// E2E_ORIGIN points the same tests at a running container, which serves the site at /
const ORIGIN = process.env.E2E_ORIGIN;
const BASE = ORIGIN ? '' : '/watchman';
const DIST = new URL('../../dist', import.meta.url).pathname;
const PAGES = ['', 'play/'];

let server: ReturnType<typeof Bun.serve> | undefined;
let browser: Browser;

/** Serves dist/ under the site's base path, resolving folders to their index.html. */
async function serveDist(request: Request): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(BASE)) return new Response('Not found', { status: 404 });
  const path = DIST + decodeURIComponent(pathname.slice(BASE.length));
  for (const candidate of [path, `${path}/index.html`, `${path}index.html`]) {
    const file = Bun.file(candidate);
    if (!candidate.endsWith('/') && (await file.exists())) return new Response(file);
  }
  return new Response('Not found', { status: 404 });
}

/** Opens a page and collects JavaScript and console errors raised while it loads. */
async function open(path: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const origin = ORIGIN ?? `http://localhost:${server!.port}`;
  const response = await page.goto(`${origin}${BASE}/${path}`);
  expect(response?.status()).toBe(200);
  await page.waitForLoadState('networkidle');
  return { page, errors };
}

beforeAll(async () => {
  if (!ORIGIN) {
    if (!(await Bun.file(`${DIST}/index.html`).exists())) {
      throw new Error('dist/ is missing: run `bun run build` first.');
    }
    server = Bun.serve({ port: 0, fetch: serveDist });
  }
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
  server?.stop();
});

describe.each(PAGES)('/%s', (path) => {
  test('loads without errors, under a hashed CSP', async () => {
    const { page, errors } = await open(path);
    expect(errors).toEqual([]);
    const csp = await page
      .locator('meta[http-equiv="content-security-policy"]')
      .getAttribute('content');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain('sha256-');
    await page.close();
  }, 30_000);
});

test('a saved theme and language apply before the scripts run', async () => {
  const { page, errors } = await open('');
  await page.evaluate(() =>
    localStorage.setItem(
      'watchman-settings',
      JSON.stringify({ state: { theme: 'dark', lang: 'pt' }, version: 2 }),
    ),
  );
  // Without the page's module scripts, only the inline head script can apply them
  await page.route('**/_astro/*.js', (route) => route.abort());
  errors.length = 0;
  await page.reload();
  expect(await page.locator('html').getAttribute('lang')).toBe('pt');
  expect(await page.locator('html').getAttribute('class')).toContain('dark');
  expect(errors.filter((error) => /content security policy/i.test(error))).toEqual([]);
  await page.close();
}, 30_000);

describe('home', () => {
  test('lists the twelve animations and filters them', async () => {
    const { page, errors } = await open('');
    const visible = () => page.locator('.animation-card:visible').count();
    expect(await visible()).toBe(12);
    await page.getByRole('searchbox').fill('clock');
    expect(await visible()).toBe(1);
    await page.getByRole('searchbox').fill('zzzz');
    expect(await visible()).toBe(0);
    await page.locator('[data-clear-search]').click();
    expect(await visible()).toBe(12);
    await page.locator('[data-segment="custom"]').click();
    expect(await visible()).toBe(2);
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);

  test('choosing a card saves it and opens the player', async () => {
    const { page } = await open('');
    await page.locator('[data-animation-id="matrix"]').click();
    await page.waitForURL(/\/play\/$/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('watchman-settings')!));
    expect(saved.state.animationId).toBe('matrix');
    expect(saved.version).toBe(2);
    await page.close();
  }, 30_000);

  test('an old #/play link lands on the player', async () => {
    const { page } = await open('#/play');
    await page.waitForURL(/\/play\/$/);
    await page.close();
  }, 30_000);

  test('settings saved by the React version are honoured', async () => {
    const { page } = await open('');
    await page.evaluate(() =>
      localStorage.setItem(
        'watchman-settings',
        JSON.stringify({ state: { animationId: 'neon', lang: 'pt', theme: 'dark' }, version: 2 }),
      ),
    );
    await page.reload();
    expect(await page.locator('[data-animation-id="neon"]').getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(await page.getByRole('searchbox').getAttribute('placeholder')).toBe(
      'Buscar animações...',
    );
    await page.close();
  }, 30_000);

  test('the shortcuts dialog opens from the header and gives the focus back', async () => {
    const { page, errors } = await open('');
    const opener = page.locator('[data-open="shortcuts"]');
    const isOpen = () =>
      page.locator('#shortcuts-dialog').evaluate((d) => (d as HTMLDialogElement).open);
    await opener.click();
    expect(await isOpen()).toBe(true);
    expect(await page.locator('#shortcuts-dialog kbd').count()).toBe(6);
    await page.keyboard.press('Escape');
    expect(await isOpen()).toBe(false);
    expect(await opener.evaluate((el) => el === document.activeElement)).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);
});

describe('settings', () => {
  async function openSettings(path = '') {
    const opened = await open(path);
    await opened.page.locator('[data-open="settings"]').click();
    return opened;
  }
  // Nothing is stored until the first change
  const saved = (page: Page) =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('watchman-settings') ?? '{"state":{}}').state,
    );

  test('tabs follow the arrow keys and show one panel at a time', async () => {
    const { page } = await openSettings();
    await page.locator('[data-tab="animation"]').focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('[data-tab="oled"]').getAttribute('aria-selected')).toBe('true');
    expect(await page.locator('[role="tabpanel"]:visible').count()).toBe(1);
    await page.keyboard.press('End');
    expect(await page.locator('[data-tab="general"]').getAttribute('aria-selected')).toBe('true');
    await page.close();
  }, 30_000);

  test('a changed setting survives a reload', async () => {
    const { page } = await openSettings();
    await page.locator('[data-setting="speed"]').fill('2');
    expect((await saved(page)).speed).toBe(2);
    await page.reload();
    await page.locator('[data-open="settings"]').click();
    expect(await page.locator('[data-setting="speed"]').inputValue()).toBe('2');
    await page.close();
  }, 30_000);

  test('language and theme change the page at once', async () => {
    const { page } = await openSettings();
    await page.locator('[data-tab="general"]').click();
    await page.locator('[data-setting="lang"]').selectOption('pt');
    expect(await page.locator('html').getAttribute('lang')).toBe('pt');
    expect(await page.locator('#settings-panel-title').textContent()).toBe('Configurações');
    await page.locator('[data-setting="theme"]').selectOption('dark');
    expect(await page.locator('html').getAttribute('class')).toContain('dark');
    await page.close();
  }, 30_000);

  test('only the controls of the chosen animation are shown', async () => {
    const { page } = await open('');
    await page.evaluate(() =>
      localStorage.setItem(
        'watchman-settings',
        JSON.stringify({ state: { animationId: 'solid' }, version: 2 }),
      ),
    );
    await page.reload();
    await page.locator('[data-open="settings"]').click();
    const shown = await page
      .locator('[data-tabpanel="animation"] [data-control]:visible')
      .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.control).sort());
    expect(shown).toEqual(['brightness', 'color']);
    expect(await page.locator('[data-when-animation="solid"]').isVisible()).toBe(true);
    await page.close();
  }, 30_000);

  test('an invalid upload shows the error and keeps the dialog usable', async () => {
    const { page, errors } = await openSettings();
    await page.locator('[data-tab="oled"]').click();
    await page.locator('[data-image="backgroundImageId"]').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not an image'),
    });
    await page.locator('[data-upload-error]').waitFor({ state: 'visible' });
    expect((await saved(page)).backgroundImageId ?? null).toBeNull();
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);

  test('reset restores the defaults', async () => {
    const { page } = await openSettings();
    await page.locator('[data-setting="speed"]').fill('3');
    await page.locator('[data-tab="general"]').click();
    await page.locator('[data-action="reset"]').click();
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem('watchman-settings')!).state.speed === 1,
    );
    await page.close();
  }, 30_000);
});

describe('player', () => {
  const dialogOpen = (page: Page, id: string) =>
    page.locator(id).evaluate((d) => (d as HTMLDialogElement).open);

  test('draws on the canvas', async () => {
    const { page, errors } = await open('play/');
    await page.waitForTimeout(600);
    const painted = await page.locator('canvas').evaluate((canvas) => {
      const c = canvas as HTMLCanvasElement;
      const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      return c.width > 0 && data.some((value) => value !== 0);
    });
    expect(painted).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);

  test('space pauses and resumes, N changes the animation', async () => {
    const { page } = await open('play/');
    const label = page.locator('[data-animation-label]');
    const before = await label.textContent();
    await page.keyboard.press('n');
    expect(await label.textContent()).not.toBe(before);
    await page.keyboard.press('Space');
    expect(await page.locator('[data-paused]').isVisible()).toBe(true);
    await page.keyboard.press('Space');
    expect(await page.locator('[data-paused]').isVisible()).toBe(false);
    await page.close();
  }, 30_000);

  test('shortcuts are off while a dialog is open; Escape closes it, then leaves the player', async () => {
    const { page } = await open('play/');
    const label = page.locator('[data-animation-label]');
    const before = await label.textContent();
    await page.keyboard.press('s');
    expect(await dialogOpen(page, '#settings-panel')).toBe(true);
    // Off the close button, so no focused control swallows the keys
    const focused = await page.locator('#settings-panel').evaluate((d) => {
      d.tabIndex = -1;
      d.focus();
      return document.activeElement === d;
    });
    expect(focused).toBe(true);
    await page.keyboard.press('n');
    await page.keyboard.press('Space');
    expect(await label.textContent()).toBe(before);
    expect(await page.locator('[data-paused]').isVisible()).toBe(false);
    await page.keyboard.press('Escape');
    expect(await dialogOpen(page, '#settings-panel')).toBe(false);
    expect(page.url()).toEndWith('/play/');
    await page.keyboard.press('Escape');
    await page.waitForURL((url) => !url.pathname.endsWith('/play/'));
    await page.close();
  }, 30_000);

  test('the controls hide after three idle seconds and return on activity', async () => {
    const { page } = await open('play/');
    const opacity = (value: string) =>
      page.waitForFunction(
        (expected) =>
          getComputedStyle(document.querySelector('[role="toolbar"]')!).opacity === expected,
        value,
        { timeout: 6000 },
      );
    await page.mouse.move(10, 10);
    await opacity('1');
    await opacity('0'); // three idle seconds plus the fade
    await page.mouse.move(200, 200);
    await opacity('1');
    await page.close();
  }, 30_000);

  test('an uploaded background is shown and survives a reload', async () => {
    const { page, errors } = await open('play/');
    await page.keyboard.press('s');
    await page.locator('[data-tab="oled"]').click();
    await page.locator('[data-image="backgroundImageId"]').setInputFiles({
      name: 'pixel.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    const hasImage = () =>
      page.waitForFunction(() =>
        (
          document.querySelector('[data-background]') as HTMLElement
        ).style.backgroundImage.startsWith('url("blob:'),
      );
    await hasImage();
    await page.reload();
    await hasImage();
    expect(errors).toEqual([]);
    await page.close();
  }, 30_000);
});

describe('pwa', () => {
  test('ships the manifest and its icons', async () => {
    const { page } = await open('');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    const manifest = await page.evaluate(async (url) => (await fetch(url!)).json(), href);
    expect(manifest.name).toBe('Watchman');
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.icons).toHaveLength(4);
    for (const icon of manifest.icons) {
      const status = await page.evaluate(
        async (src) =>
          (
            await fetch(
              new URL(src, document.querySelector<HTMLLinkElement>('link[rel="manifest"]')!.href),
            )
          ).status,
        icon.src,
      );
      expect(status).toBe(200);
    }
    await page.close();
  }, 30_000);

  test('both pages open offline, each with its own content', async () => {
    const { page, errors } = await open('');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // now controlled by the worker
    await page.context().setOffline(true);
    await page.goto(page.url().replace(/\/$/, '') + '/play/');
    expect(await page.locator('canvas').count()).toBe(1);
    await page.goBack();
    expect(await page.locator('.animation-card').count()).toBe(12);
    await page.context().setOffline(false);
    expect(errors).toEqual([]);
    await page.close();
  }, 60_000);
});
