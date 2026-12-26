// Renders covers.html to assets/projects/covers/<id>.webp with Edge or Chrome.
// Usage: node tools/book-covers/make-covers.mjs [ids]
import sharp from "sharp";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../assets/projects/covers");
const browser = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
if (!browser) throw new Error("Edge or Chrome is needed to render the covers");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = mkdtempSync(path.join(tmpdir(), "covers-")), port = 9400 + Math.floor(Math.random() * 400);
const proc = spawn(browser, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let tabs;
for (let i = 0; i < 40 && !tabs; i++) { await wait(250); try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch {} }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0; const waiting = {};
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting[d.id]?.(d.result ?? d); };
const send = (method, params = {}) => new Promise((r) => { const id = ++n; waiting[id] = r; ws.send(JSON.stringify({ id, method, params })); });
await send("Emulation.setDeviceMetricsOverride", { width: 7400, height: 1000, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: pathToFileURL(path.join(here, "covers.html")).href });
await wait(1500);
const { result } = await send("Runtime.evaluate", { awaitPromise: true, returnByValue: true, expression: `(async()=>{
  if(document.readyState!=="complete")await new Promise(r=>addEventListener("load",r)); await document.fonts.ready;
  const bad=[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src);
  return {bad,boxes:[...document.querySelectorAll("section")].map(s=>{const b=s.getBoundingClientRect();return [s.id,b.x+scrollX,b.y+scrollY]})}})()` });
if (result.value.bad.length) console.error("Missing images:", result.value.bad);
const only = process.argv.slice(2); mkdirSync(out, { recursive: true }); let made = 0;
for (const [id, x, y] of result.value.boxes) {
  if (only.length && !only.includes(id)) continue;
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x, y, width: 900, height: 1400, scale: 1 } });
  await sharp(Buffer.from(shot.data, "base64")).webp({ quality: 82 }).toFile(path.join(out, `${id}.webp`)); made++;
}
send("Browser.close"); await Promise.race([new Promise((r) => proc.on("exit", r)), wait(3000)]);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
console.log(`${made} covers written`); process.exit(result.value.bad.length ? 1 : 0);
