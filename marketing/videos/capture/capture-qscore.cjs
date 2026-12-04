#!/usr/bin/env node
// Captures the real, live Q-Score scanner states used by 03-qscore-demo.html.
// Output: capture/frames/*.png (2x) and capture/frames/boxes.json (element boxes in CSS px).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const SITE = process.env.QSHIFT_URL || 'https://qshift-flax.vercel.app';
const ADDRESS = '0x000000000000000000000000000000000000dEaD'; // public burn address: owned by nobody
const OUT = path.join(__dirname, 'frames');
const VIEW = { width: 1100, height: 900 };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2 });
  // Hold the real API response briefly so the "Scanning…" state is visible on camera. Data is unchanged.
  await page.route('**/api/trpc/qshift.scanWallet**', async route => {
    const res = await route.fetch();
    await new Promise(r => setTimeout(r, 900));
    await route.fulfill({ response: res });
  });
  await page.goto(SITE + '/app/security', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'input{caret-color:transparent!important} *{transition:none!important;animation:none!important}' });
  const box = async loc => { const b = await loc.boundingBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const boxes = {};
  const shot = name => page.screenshot({ path: path.join(OUT, name + '.png') });

  const eth = page.getByRole('button', { name: 'ethereum' });
  const input = page.locator('#wallet-address');
  const run = page.getByRole('button', { name: /Run scan/ });
  boxes.eth = await box(eth); boxes.input = await box(input); boxes.run = await box(run);

  await shot('idle');
  await eth.click(); await page.mouse.move(0, 0);
  await shot('eth');
  for (let i = 1; i <= ADDRESS.length; i++) {
    await input.fill(ADDRESS.slice(0, i));
    await shot('type-' + String(i).padStart(2, '0'));
  }
  await run.click(); await page.mouse.move(0, 0);
  await page.getByText('Scanning…').waitFor({ timeout: 5000 });
  await shot('scanning');
  await page.getByText('Setup score').waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, 'result.png'), fullPage: true });
  boxes.score = await box(page.getByText('Setup score').locator('..'));
  boxes.balance = await box(page.getByText('Balance', { exact: true }).locator('..'));
  boxes.findings = await box(page.getByText('No confirmed QSHIFT vault').locator('xpath=ancestor::div[contains(@class,"mt-6")][1]'));
  boxes.download = await box(page.getByRole('button', { name: /Download scan report/ }));
  boxes.pageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  boxes.view = VIEW;
  boxes.capturedAt = new Date().toISOString();
  boxes.scan = await page.evaluate(() => document.querySelector('main')?.innerText.slice(0, 2000));
  fs.writeFileSync(path.join(OUT, 'boxes.json'), JSON.stringify(boxes, null, 2));
  await browser.close();
  console.log('captured', fs.readdirSync(OUT).length, 'files');
})();
