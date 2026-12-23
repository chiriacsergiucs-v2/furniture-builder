// Find-it check for N476 (G-669): Catalog › Highlights lists the four wardrobe walls with a TV at 390 and 1280 px, the
// page does not scroll sideways, and a tap opens a project.
//   pnpm build:ci && pnpm exec vite preview --port 4173 &  node tools/tv-walls/find-it.mjs [url] [out dir]
// Not part of `pnpm test`.
import { launchBrowser, previewUrl, outDir } from '../lib/harness.mjs';

const url = previewUrl();
const out = outDir();
const browser = await launchBrowser();
let failed = 0;
const check = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${text}`);
};
for (const width of [390, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(`${url}#catalog`);
  await page.getByRole('tab', { name: 'Highlights' }).click();
  const group = page.getByRole('region', { name: 'Wardrobe walls with TV' });
  await group.waitFor({ state: 'visible' });
  for (const shape of ['L', 'C', 'G', 'U']) {
    const row = group.getByRole('button', {
      name: `Create project ${shape}-shape wardrobe with TV`,
    });
    check(await row.isVisible(), `${width}px ${shape}-shape wardrobe with TV is listed`);
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  check(!sideways, `${width}px the page does not scroll sideways`);
  await group.getByRole('button', { name: 'Create project U-shape wardrobe with TV' }).click();
  await page.locator('main.work').waitFor({ state: 'visible', timeout: 10000 });
  check(true, `${width}px the U-shape opens as a project`);
  await page.screenshot({ path: `${out}/tv-walls-${width}.png` });
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
