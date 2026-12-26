import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { browser } from "./inspect.mjs";
const server = spawn(process.execPath, ["tools/serve.mjs"], {
  env: { ...process.env, MUSEUM_PORT: "4183" },
  stdio: ["ignore", "pipe", "inherit"],
  windowsHide: true,
});
const [line] = await once(server.stdout, "data");
const url = String(line).match(/http:\/\/[^\s]+/)[0];
const b = await browser();
const audit = JSON.parse(await readFile("docs/model-audit.json", "utf8"));
const checks = [],
  errors = [],
  out = ".cache/check";
await mkdir(out, { recursive: true });
const page = await b.newPage({
  viewport: { width: 1536, height: 960 },
  deviceScaleFactor: 1,
});
page.setDefaultTimeout(12000);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 500));
});
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.status() + " " + r.url());
});
const button = (n) => page.getByRole("button", { name: n, exact: true });
const wait = (ms) => page.waitForTimeout(ms);
const stat = () => page.evaluate(() => ({ ...window.museumStats }));
async function check(name, fn) {
  await fn();
  checks.push(name);
  console.log("PASS", name);
}
const close = () => page.keyboard.press("Escape");
async function reset() {
  await page.locator(".brand").click();
  await ready(10);
}
async function ready(n) {
  await page.waitForFunction(
    (n) =>
      window.museumStats?.systems === n && window.museumStats?.triangles > 0,
    n,
    { timeout: 60000 },
  );
  await wait(250);
}
async function search(q) {
  await page.keyboard.press("Control+k");
  await page.getByRole("searchbox").fill(q);
  await page.locator(".resultlist button").first().click();
  await ready(1);
  await wait(800);
}
async function range(locator, value) {
  await locator.fill(String(value));
  await locator.dispatchEvent("change");
  await wait(200);
}
let perf = {};
try {
  const start = Date.now();
  await page.goto(url);
  await ready(10);
  const coldMs = Date.now() - start;
  await check("真实网格载入、模型坐标与默认标签", async () => {
    const st = await stat();
    assert(st.triangles > 500000);
    assert((await page.locator(".anchor").count()) >= 2);
    const c = await page.evaluate(() =>
      fetch("./models/catalog.json").then((r) => r.json()),
    );
    assert.equal(new Set(c.map((p) => p.id)).size, c.length);
    assert.equal(new Set(c.map((p) => p.sys)).size, 12);
    const center = (id) => {
      const p = c.find((x) => x.id === id);
      return p.box[0].map((k, i) => (k + p.box[1][i]) / 2);
    };
    assert(center("FJ3145")[0] > 0 && center("FJ3147")[0] < 0);
    assert(
      center("FJ3200")[1] > center("FJ2428")[1] &&
        center("FJ2428")[1] > center("FJ3149")[1],
    );
    assert(center("FMA7333")[0] < 0 && center("FMA7370")[0] > 0);
  });
  await check("双标本同步转向、骨骼点选与器官标本旋转", async () => {
    await page.locator(".comparison-view[data-ready=true]").waitFor();
    const specimen = page.locator(
      ".specplate .study-model[data-status=ready] canvas",
    );
    await specimen.waitFor();
    await wait(700);
    await page.screenshot({ path: out + "/desktop.png", fullPage: true });
    const cabinetBefore = await specimen.screenshot(),
      cr = await specimen.boundingBox();
    await page.mouse.move(cr.x + cr.width * 0.45, cr.y + cr.height * 0.45);
    await page.mouse.down();
    await page.mouse.move(cr.x + cr.width * 0.69, cr.y + cr.height * 0.48, {
      steps: 10,
    });
    await page.mouse.up();
    await wait(550);
    assert(!cabinetBefore.equals(await specimen.screenshot()));
    const comparison = page.locator(".comparison-gl canvas"),
      rect = await comparison.boundingBox();
    for (const y of [0.11, 0.14, 0.18, 0.22, 0.3, 0.38]) {
      await comparison.click({
        position: { x: rect.width * 0.5, y: rect.height * y },
      });
      await wait(100);
      if (
        (await page.locator(".comparison-caption small").innerText()) !==
        "点击骨骼可选取"
      )
        break;
    }
    assert.equal(
      await page.locator(".comparison-caption small").innerText(),
      await page.locator(".specname h2").innerText(),
    );
    const before = await comparison.screenshot();
    await page.locator(".viewselect").click();
    await button("侧面").click();
    await wait(1200);
    assert(!before.equals(await comparison.screenshot()));
    await reset();
  });
  await check("真实射线选取、Shift 多选、双击聚焦", async () => {
    const c = page.locator(".viewer canvas"),
      r = await c.boundingBox();
    await c.click({ position: { x: r.width * 0.5, y: r.height * 0.107 } });
    await wait(250);
    assert.notEqual(
      (await page.locator(".specname h2").textContent()).trim(),
      "心脏",
    );
    await c.click({
      position: { x: r.width * 0.485, y: r.height * 0.46 },
      modifiers: ["Shift"],
    });
    assert((await stat()).selectedCount >= 2);
    const d = (await stat()).cameraDistance;
    await c.dblclick({ position: { x: r.width * 0.5, y: r.height * 0.107 } });
    await wait(1600);
    assert((await stat()).cameraDistance < d * 0.8);
  });
  await reset();
  await check("胸部区域取景、原位开窗拾取与还原", async () => {
    await wait(1100);
    const dist = (await stat()).cameraDistance;
    await button("胸部").click();
    await wait(1400);
    assert((await stat()).cameraDistance < dist * 0.8);
    await button("全身").click();
    await wait(1200);
    await page.locator(".in-situ").click();
    await page.locator(".window-status").waitFor();
    await page.waitForFunction(
      () =>
        !document.querySelector(".load-meter") &&
        window.museumStats.windowRadius > 0,
    );
    await wait(1400);
    const opened = await stat();
    assert.equal(opened.systems, 10);
    assert(opened.cameraDistance < dist * 0.75);
    await page.screenshot({ path: out + "/in-situ.png" });
    const canvas = page.locator(".viewer canvas"),
      r = await canvas.boundingBox();
    await canvas.click({ position: { x: r.width * 0.5, y: r.height * 0.5 } });
    await wait(300);
    assert.notEqual(await page.locator(".specname h2").innerText(), "心脏");
    assert.equal(await page.locator(".system-pill").innerText(), "心血管系统");
    assert.equal((await stat()).windowRadius, opened.windowRadius);
    await page.locator(".window-status").click();
    await wait(1300);
    assert.equal((await stat()).windowRadius, 0);
    await page.locator(".comparison-view[data-ready=true]").waitFor();
    assert(Math.abs((await stat()).cameraDistance - dist) < dist * 0.1);
    await reset();
  });
  await check("跨页检索、系统筛选、中文骨序与来源编号定位", async () => {
    await page.keyboard.press("Control+k");
    const field = page.getByRole("searchbox"),
      filter = page.getByLabel("按系统筛选");
    await filter.selectOption("skeletal");
    const first = await page.locator(".resultlist b").first().innerText();
    await button("下一页").click();
    assert.notEqual(
      await page.locator(".resultlist b").first().innerText(),
      first,
    );
    await field.fill("左第五肋骨");
    assert.equal(
      await page.locator(".resultlist b").first().innerText(),
      "左第五肋骨",
    );
    await field.fill("FMA 7205");
    assert.equal(await page.locator(".resultlist button").count(), 0);
    await filter.selectOption("");
    assert.equal(
      await page.locator(".resultlist b").first().innerText(),
      "左肾",
    );
    await field.press("Enter");
    await ready(1);
    assert.equal(await page.locator(".specname h2").innerText(), "左肾");
    await reset();
  });
  await check("器官搜索、独立观察、双语档案及收藏持久化", async () => {
    await search("左肾");
    assert.equal(await page.locator(".specname h2").innerText(), "左肾");
    await button("收藏结构").click();
    await button("完整结构档案").click();
    assert(
      (await page.getByRole("dialog").innerText()).includes("Ren sinister"),
    );
    await close();
    await page.locator(".language").click();
    assert.equal(await page.locator(".specname h2").innerText(), "Left kidney");
    await page.locator(".language").click();
    await button("我的收藏").click();
    assert((await page.getByRole("dialog").innerText()).includes("左肾"));
    await close();
    await page.screenshot({ path: out + "/kidney.png" });
  });
  await check("几何截面、真实封口与截面滑动", async () => {
    await button("剖切").click();
    const sel = page.locator(".toolpop select");
    for (const [axis, pos] of [
      ["x", 0.25],
      ["y", 0.3],
      ["z", 0],
    ]) {
      await sel.selectOption(axis);
      await range(page.getByLabel("剖切位置"), pos);
      let st = await stat();
      if (st.sectionSegments === 0) {
        const center = await page.evaluate(async (axis) => {
          const p = (
            await fetch("./models/catalog.json").then((r) => r.json())
          ).find((p) => p.id === "FJ3145");
          const a = { x: 0, y: 1, z: 2 }[axis],
            v = (p.box[0][a] + p.box[1][a]) / 2;
          return axis === "x"
            ? v / 0.35
            : axis === "y"
              ? (v - 0.78) / 0.89
              : v / 0.17;
        }, axis);
        await range(
          page.getByLabel("剖切位置"),
          Math.max(-1, Math.min(1, center)),
        );
        st = await stat();
      }
      assert(st.sectionSegments > 0);
      assert(st.capTriangles > 0);
    }
    await page.screenshot({ path: out + "/section.png" });
    await sel.selectOption("off");
    await close();
  });
  await check("透明度、隐藏、撤销、视图保存与恢复", async () => {
    await button("工具").click();
    const opacity = page.locator(".toolpop input[type=range]");
    await range(opacity, 0.45);
    await button("保存视图").click();
    await button("隐藏选中").click();
    await wait(200);
    assert.equal((await stat()).visibleStructures, 0);
    await button("撤销").click();
    await wait(100);
    assert((await stat()).visibleStructures > 0);
    await button("读取视图").click();
    assert.equal(await opacity.inputValue(), "0.45");
    await close();
  });
  await reset();
  await check("系统叠加、快捷视角、标签跟踪与爆炸拆解", async () => {
    await button("标签").click();
    await wait(100);
    assert.equal(await page.locator(".anchor").count(), 0);
    await button("标签").click();
    const before = await page.locator(".anchor").last().getAttribute("style");
    await page.locator(".viewselect").click();
    await button("侧面").click();
    await wait(1000);
    assert.notEqual(
      await page.locator(".anchor").last().getAttribute("style"),
      before,
    );
    await button("拆解").click();
    await range(page.getByLabel("拆解距离"), 1);
    await close();
    await button("隐藏 肌肉系统").click();
    await ready(9);
    await button("显示 肌肉系统").click();
    await ready(10);
    await button("管理全部图层").click();
    assert.equal(await page.locator(".manage>div").count(), 12);
    await close();
  });
  await check("七种生理过程、心率控制与动画暂停", async () => {
    await button("生理剧场").click();
    assert.equal(await page.locator(".science aside button").count(), 7);
    await range(page.getByLabel("BPM"), 100);
    assert(
      (await page.locator(".sim-controls").innerText()).includes("100 BPM"),
    );
    await page
      .locator(".science [data-model=heart][data-status=ready]")
      .waitFor();
    await range(page.getByLabel("逐相位观察"), 35);
    assert.equal(
      await page.locator(".phase-strip span").innerText(),
      "心室射血",
    );
    await wait(350);
    assert.equal(await page.getByLabel("逐相位观察").inputValue(), "35");
    await page.screenshot({ path: out + "/physiology.png" });
    await button("原理示意").click();
    assert(await page.locator(".diagram").isVisible());
    await page.locator(".science aside button").nth(1).click();
    await page
      .locator(".science [data-model=lungs][data-status=ready]")
      .waitFor();
    await range(page.getByLabel("呼吸频率"), 20);
    await range(page.getByLabel("逐相位观察"), 25);
    assert(
      (await page.locator(".phase-strip span").innerText()).includes(
        "膈肌下降",
      ),
    );
    await range(page.getByLabel("逐相位观察"), 75);
    assert(
      (await page.locator(".phase-strip span").innerText()).includes(
        "膈肌回升",
      ),
    );
    for (const e of await page.locator(".science aside button").all()) {
      await e.click();
      await wait(70);
      assert(await page.locator(".science main canvas").isVisible());
    }
    await button("暂停").click();
    await wait(200);
    const a = await page.locator(".diagram").evaluate((c) => c.toDataURL());
    await wait(180);
    assert.equal(
      await page.locator(".diagram").evaluate((c) => c.toDataURL()),
      a,
    );
    await button("继续").click();
    await wait(350);
    assert.notEqual(
      await page.locator(".diagram").evaluate((c) => c.toDataURL()),
      a,
    );
    await close();
  });
  await check("八种微观尺度、宏观定位与七条可播放路线", async () => {
    await button("微观探索").click();
    assert.equal(await page.locator(".science aside button").count(), 8);
    await page
      .locator(".science aside button")
      .filter({ hasText: "DNA" })
      .click();
    assert((await page.locator(".sim-controls").innerText()).includes("2 nm"));
    await button("定位宏观结构").click();
    await ready(1);
    await button("开始科普巡航").click();
    assert.equal(await page.locator(".tourlist>button").count(), 7);
    await page.locator(".tourlist>button").nth(1).click();
    await wait(500);
    await button("暂停或继续 / Play pause").click();
    const clock = () => page.locator(".tour-clock").evaluate((el) => el.value);
    const held = await clock();
    await wait(350);
    assert.equal(await clock(), held);
    await button("暂停或继续 / Play pause").click();
    await wait(450);
    assert((await clock()) > held);
    await button("暂停或继续 / Play pause").click();
    await button("下站 / Next").click();
    assert((await page.locator(".routebox").innerText()).includes("肺"));
    await range(page.getByLabel("巡航进度"), 3);
    assert((await page.locator(".routebox").innerText()).includes("红细胞"));
    await button("退出巡航").click();
  });
  await check("学习测验与进度记录", async () => {
    await button("学习中心").click();
    await page.locator(".study-options button").first().click();
    await ready(1);
    assert.equal(await page.locator(".anchor").count(), 0);
    await button("心脏").click();
    assert((await page.locator(".routebox").innerText()).includes("回答正确"));
    await button("下一题").click();
    await button("结束练习").click();
    await button("学习中心").click();
    assert((await page.locator(".study-stats").innerText()).includes("1/1"));
    await close();
    await page.reload();
    await ready(10);
    await button("我的收藏").click();
    assert((await page.getByRole("dialog").innerText()).includes("左肾"));
    await close();
  });
  await check("四档画质切换、全部系统与教学深层", async () => {
    await page.getByLabel("解剖层级").selectOption("all");
    await ready(12);
    await button("显示设置").click();
    for (const q of ["低", "中", "极高", "高"]) {
      await button(q).click();
      await page.waitForFunction(() => !document.querySelector(".load-meter"));
      await ready(12);
      if (q === "极高")
        assert((await stat()).triangles === audit.highTriangles);
    }
    await close();
    await page.getByLabel("解剖层级").selectOption("deep");
    await ready(11);
    const deep = await stat();
    assert(deep.visibleStructures < 2106);
    await reset();
  });
  await check("自动导览换站与进入其他模式", async () => {
    await button("开始科普巡航").click();
    await page.locator(".tourlist>button").first().click();
    await page.waitForFunction(
      () =>
        document.querySelector('input[aria-label="巡航进度"]')?.value === "1",
      undefined,
      { timeout: 18000 },
    );
    assert((await page.locator(".routebox").innerText()).includes("心脏"));
    await button("学习中心").click();
    await page.locator(".study-options button").nth(1).click();
    await ready(1);
    assert(
      (await page.locator(".routebox").innerText()).includes("结构与功能"),
    );
    await button("结束练习").click();
    await reset();
  });
  await check("本地授权清单与缓存", async () => {
    const r = await page.request.get(url + "CREDITS.html");
    assert.equal(r.status(), 200);
    assert((await r.text()).includes("CC Attribution-ShareAlike 2.1 Japan"));
    assert(
      (await (await page.request.get(url + "third-party.txt")).text()).includes(
        "three",
      ),
    );
    assert(
      await page.evaluate(async () => {
        const db = await new Promise((ok, no) => {
          const req = indexedDB.open("lifeform-anatomy-geometry");
          req.onsuccess = () => ok(req.result);
          req.onerror = no;
        });
        const n = await new Promise((ok) => {
          const r = db.transaction("glb").objectStore("glb").count();
          r.onsuccess = () => ok(r.result);
        });
        db.close();
        return n >= 24;
      }),
    );
  });
  await check("4K 全屏真实旋转采样", async () => {
    await page.setViewportSize({ width: 3840, height: 2160 });
    if (await page.locator(".compare-toggle[aria-pressed=true]").count())
      await page.locator(".compare-toggle").click();
    await button("全屏观察").click();
    await wait(900);
    const dims = await page
      .locator(".viewer canvas")
      .evaluate((c) => [c.width, c.height]);
    assert(dims[0] >= 3800);
    const pre = await stat();
    const r = await page.locator(".viewer canvas").boundingBox();
    await page.mouse.move(r.width * 0.63, r.height * 0.47);
    await page.mouse.down();
    const t0 = performance.now();
    for (let i = 0; i < 85; i++) {
      await page.mouse.move(
        r.width * 0.63 + i * 2,
        r.height * 0.47 + Math.sin(i / 12) * 8,
      );
      await wait(12);
    }
    await page.mouse.up();
    const elapsed = performance.now() - t0,
      post = await stat();
    perf = {
      renderer: post.renderer,
      viewport: [3840, 2160],
      drawingBuffer: dims,
      triangles: post.triangles,
      renderedFrames: post.frames - pre.frames,
      wallTimeMs: Math.round(elapsed),
      observedFramesPerSecond: +(
        ((post.frames - pre.frames) * 1000) /
        elapsed
      ).toFixed(1),
      coldLoadMs: coldMs,
    };
    console.log(perf);
    assert(perf.renderedFrames > 12);
    await page.evaluate(() => document.exitFullscreen());
  });
  await check("移动端无横向溢出", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await wait(400);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: out + "/mobile.png", fullPage: true });
  });
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/runtime-check.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        browser: await b.version(),
        checks,
        performance: perf,
        errors,
      },
      null,
      2,
    ),
  );
} finally {
  await b.close();
  server.kill();
}
