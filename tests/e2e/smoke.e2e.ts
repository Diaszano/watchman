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
  const { page } = await open('');
  await page.evaluate(() =>
    localStorage.setItem(
      'watchman-settings',
      JSON.stringify({ state: { theme: 'dark', lang: 'pt' }, version: 2 }),
    ),
  );
  await page.reload();
  expect(await page.locator('html').getAttribute('lang')).toBe('pt');
  expect(await page.locator('html').getAttribute('class')).toContain('dark');
  await page.close();
}, 30_000);
