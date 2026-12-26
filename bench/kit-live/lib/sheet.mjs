// A contact sheet: every final canvas of one model, side by side, as one
// picture, for finding the one to look at.

import { writeFileSync, rmSync } from "node:fs";
import { chromium } from "playwright-core";

const BROWSER = `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

/**
 * @param {{ title: string, shots: { label: string, file: string }[], out: string, tmp: string }} options
 */
export async function contactSheet({ title, shots, out, tmp }) {
  const cell = 480; // the 1,200 px pictures, shown at 40%
  const columns = 3;
  const figures = shots.map((s) => `<figure><figcaption>${s.label}</figcaption><img src="file://${s.file}" width="${cell}"></figure>`).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#0d1117;color:#c9d1d9;font:12px system-ui}h1{font-size:15px;margin:0 0 12px}.cols{column-count:${columns};column-gap:16px;width:${columns * (cell + 16)}px}figure{margin:0 0 18px;break-inside:avoid}figcaption{margin-bottom:4px;opacity:.75}img{display:block;border:1px solid #8886}</style><h1>${title}</h1><div class="cols">${figures}</div>`;
  writeFileSync(tmp, html);
  const browser = await chromium.launch({ executablePath: BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: columns * (cell + 16) + 32, height: 800 } });
    await page.goto(`file://${tmp}`, { waitUntil: "load" });
    await page.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 70 });
  } finally {
    await browser.close();
    rmSync(tmp, { force: true });
  }
}
