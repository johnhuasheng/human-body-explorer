import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
export const executablePath =
  process.env.MUSEUM_CHROME ||
  [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ].find(existsSync);
export async function browser() {
  return chromium.launch({
    executablePath,
    headless: true,
    args: [
      "--use-angle=d3d11",
      "--ignore-gpu-blocklist",
      "--enable-webgl",
      "--force_high_performance_gpu",
    ],
  });
}
if (process.argv[1]?.endsWith("inspect.mjs")) {
  const b = await browser();
  try {
    const p = await b.newPage({
      viewport: { width: 1536, height: 960 },
      deviceScaleFactor: 1,
    });
    p.on("pageerror", (e) => console.error(e));
    p.on("console", (m) => {
      if (["warning", "error"].includes(m.type()))
        console.log(m.type(), m.text().slice(0, 280));
    });
    await p.goto(process.env.MUSEUM_URL || "http://127.0.0.1:4178");
    await p.waitForFunction(
      () => window.museumStats?.systems >= 9,
      {},
      { timeout: 90000 },
    );
    await p.waitForTimeout(1000);
    await mkdir(".cache/check", { recursive: true });
    await p.screenshot({ path: ".cache/check/desktop.png", fullPage: true });
    console.log(await p.evaluate(() => window.museumStats));
  } finally {
    await b.close();
  }
}
