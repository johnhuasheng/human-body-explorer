import { createHash } from "node:crypto";
import http from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
if (!existsSync(resolve(root, "index.html"))) {
  console.error("Build missing. Run npm ci and npm run build.");
  process.exit(1);
}
const instance = createHash("sha256")
  .update(resolve(root))
  .digest("hex")
  .slice(0, 20);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain;charset=utf-8",
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const p = resolve(
      root,
      "." +
        decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!p.startsWith(resolve(root) + sep)) {
      res.writeHead(403).end();
      return;
    }
    if (!(await stat(p)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "Content-Type": mime[extname(p)] ?? "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "X-Museum-Instance": instance,
    });
    createReadStream(p)
      .on("error", () => res.destroy())
      .pipe(res);
  } catch {
    res.writeHead(404).end("Not found");
  }
});
let port = Number(process.env.MUSEUM_PORT || 4178);
server.on("error", async (e) => {
  if (e.code === "EADDRINUSE" && port < 4198) {
    if (process.argv.includes("--open")) {
      const existing = await fetch("http://127.0.0.1:" + port + "/", {
        method: "HEAD",
        signal: AbortSignal.timeout(1200),
      }).catch(() => null);
      if (existing?.headers.get("X-Museum-Instance") === instance) {
        launchBrowser();
        return;
      }
    }
    port++;
    server.listen(port, "127.0.0.1");
  } else {
    console.error(e);
    process.exit(1);
  }
});
function launchBrowser() {
  const url = "http://127.0.0.1:" + port + "/";
  console.log("Human Body Explorer " + url);
  if (process.argv.includes("--open") && process.platform === "win32")
    spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
}
server.on("listening", launchBrowser);
server.listen(port, "127.0.0.1");
