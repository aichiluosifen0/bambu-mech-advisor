'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.TEST_OUTPUT_DIR
  ? path.resolve(process.env.TEST_OUTPUT_DIR)
  : path.join(ROOT, '验证记录', new Date().toISOString().slice(0, 10));
const APP_FILE = path.join(ROOT, 'index.html');
const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:8000/';
const PUPPETEER_PATH = process.env.PUPPETEER_CORE_PATH || 'puppeteer-core';
const EDGE_PATH = process.env.BROWSER_PATH;
const VIEWS = ['overview', 'config', 'geometry', 'gate', 'orient', 'check', 'fill', 'report'];
const JSON_PATH = path.join(OUT, 'browser-report.json');

fs.mkdirSync(OUT, { recursive: true });

function writeAsciiStl(filePath) {
  const vertices = [
    [0, 0, 0], [20, 0, 0], [20, 20, 0], [0, 20, 0],
    [0, 0, 10], [20, 0, 10], [20, 20, 10], [0, 20, 10],
  ];
  const triangles = [
    [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
    [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
    [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
  ];
  const lines = ['solid regression_cube'];
  for (const tri of triangles) {
    const [a, b, c] = tri.map(i => vertices[i]);
    const u = b.map((v, i) => v - a[i]);
    const v = c.map((v, i) => v - a[i]);
    const n = [0, 0, 0];
    lines.push('  facet normal 0 0 0', '    outer loop');
    for (const p of [a, b, c]) lines.push(`      vertex ${p.join(' ')}`);
    lines.push('    endloop', '  endfacet');
  }
  lines.push('endsolid regression_cube');
  fs.writeFileSync(filePath, lines.join('\n'));
}

async function main() {
  const puppeteer = require(PUPPETEER_PATH);
  const browser = await puppeteer.launch({
    executablePath: EDGE_PATH || puppeteer.executablePath(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
    if (msg.type() === 'warning' || msg.type() === 'warn') consoleWarnings.push(msg.text());
  });
  page.on('pageerror', err => pageErrors.push(err.message));

  const report = {
    startedAt: new Date().toISOString(),
    appVersion: null,
    url: BASE_URL + encodeURIComponent(path.basename(APP_FILE)),
    views: [],
    imports: [],
    consoleErrors,
    consoleWarnings,
    pageErrors,
  };

  try {
    const response = await page.goto(report.url, { waitUntil: 'networkidle0', timeout: 60000 });
    report.httpStatus = response.status();
    await page.waitForFunction(() => typeof App !== 'undefined' && App.db && App.ui, { timeout: 30000 });
    report.appVersion = await page.evaluate(() => App.version || null);

    for (const id of VIEWS) {
      await page.click(`[data-nav="${id}"]`);
      await page.waitForFunction(v => document.querySelector('#v-' + v)?.classList.contains('on'), {}, id);
      const state = await page.evaluate(v => {
        const el = document.querySelector('#v-' + v);
        return { id: v, active: el.classList.contains('on'), textLength: el.innerText.trim().length };
      }, id);
      const screenshot = path.join(OUT, `00_${id}.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
      report.views.push({ ...state, screenshot: path.relative(ROOT, screenshot) });
    }

    async function importFile(filePath, label) {
      await page.click('[data-nav="geometry"]');
      const chooserPromise = page.waitForFileChooser({ timeout: 10000 });
      await page.evaluate(() => App.openFile());
      const chooser = await chooserPromise;
      await chooser.accept([filePath]);
      await page.waitForFunction(name => App.ui.model && App.ui.model.name === name, { timeout: 120000 }, path.basename(filePath));
      await page.waitForFunction(() => !document.querySelector('#vpLoad') || getComputedStyle(document.querySelector('#vpLoad')).display === 'none', { timeout: 30000 }).catch(() => {});
      const data = await page.evaluate(() => {
        const m = App.ui.model;
        const nt = m.nativeTopology;
        return {
          name: m.name,
          size: m.size,
          tris: m.tris,
          brepFaces: m.brepFaces,
          bbox: m.bbox,
          volume: m.volume,
          topologyProvider: m.topologyProvider,
          topologyStatus: m.topologyStatus,
          nativeCounts: nt ? { faces: nt.faces.length, edges: nt.edges.length, vertices: nt.vertices.length } : null,
          featureCount: m.features ? m.features.length : 0,
          features: (m.features || []).slice(0, 5).map(f => ({ type: f.type, diameter: f.diameter, depth: f.depth, faceCount: f.faceCount })),
          hash: m.hash,
        };
      });
      const screenshot = path.join(OUT, `01_${label}_geometry.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
      return { ...data, screenshot: path.relative(ROOT, screenshot) };
    }

    report.imports.push(await importFile(path.join(ROOT, 'tests', 'fixtures', '右夹爪.STEP'), '右夹爪_STEP'));
    report.imports.push(await importFile(path.join(ROOT, 'tests', 'fixtures', '对接机构.STEP'), '对接机构_STEP'));

    const stlPath = path.join(OUT, '_regression_cube.stl');
    writeAsciiStl(stlPath);
    report.imports.push(await importFile(stlPath, '回归立方体_STL'));
    fs.unlinkSync(stlPath);

    for (const id of VIEWS) {
      await page.click(`[data-nav="${id}"]`);
      await page.waitForFunction(v => document.querySelector('#v-' + v)?.classList.contains('on'), {}, id);
      const state = await page.evaluate(v => {
        const el = document.querySelector('#v-' + v);
        return { id: v, active: el.classList.contains('on'), textLength: el.innerText.trim().length };
      }, id);
      const screenshot = path.join(OUT, `02_${id}.png`);
      await page.screenshot({ path: screenshot, fullPage: true });
      report.views.push({ ...state, screenshot: path.relative(ROOT, screenshot) });
    }
  } finally {
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(JSON_PATH, JSON.stringify(report, null, 2));
    await browser.close();
  }

  const failedViews = report.views.filter(v => !v.active || v.textLength === 0);
  const failedStep = report.imports.filter(i => i.name.endsWith('.STEP') && (!i.nativeCounts || i.nativeCounts.faces === 0));
  console.log(JSON.stringify({
    result: failedViews.length || failedStep.length || pageErrors.length ? 'FAIL' : 'PASS',
    views: report.views.length,
    imports: report.imports.map(i => ({ name: i.name, tris: i.tris, brepFaces: i.brepFaces, nativeCounts: i.nativeCounts, features: i.featureCount })),
    consoleErrors: consoleErrors.length,
    consoleWarnings: consoleWarnings.length,
    pageErrors,
    failedViews,
    failedStep,
    report: path.relative(ROOT, JSON_PATH),
  }, null, 2));
  if (failedViews.length || failedStep.length || pageErrors.length) process.exitCode = 1;
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
