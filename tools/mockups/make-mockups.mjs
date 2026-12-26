// Renders the mockup photos. The site must be running (node dev-server.mjs).
// Usage: node tools/mockups/make-mockups.mjs [name ...]
import { spawn } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import sharp from "sharp";
import { jobs } from "./jobs.mjs";
const only = process.argv.slice(2).filter((a) => !a.startsWith("--")), budget = +(process.argv.find((a) => a.startsWith("--samples=")) || "--samples=130").slice(10), size = +(process.argv.find((a) => a.startsWith("--w=")) || "--w=1800").slice(4), outDir = (process.argv.find((a) => a.startsWith("--out=")) || "--out=assets/projects/mockups").slice(6), base = process.env.SITE || "http://localhost:4780/";
const todo = jobs.filter((j) => !only.length || only.includes(j.name)), dir = fs.mkdtempSync(path.join(os.tmpdir(), "mockups-")), port = 9900 + Math.floor(Math.random() * 90);
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--enable-gpu", "--use-angle=d3d11", "--no-first-run", "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let bad = 0;
try {
  let page; for (let i = 0; i < 40 && !page; i++) { await wait(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let n = 0; const open = {};
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") console.error(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); if (open[d.id]) { open[d.id](d.result); delete open[d.id]; } };
  const send = (method, params = {}) => new Promise((r) => { open[++n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 1700, height: 1800, deviceScaleFactor: 1, mobile: false });
  if (process.argv.includes("--faces")) {
    // the flat designs that go on the cards, posters and phones
    await send("Page.navigate", { url: base + "tools/mockups/faces.html" }); await wait(500); for (let i = 0; i < 100 && !(await run("!!window.ready").catch(() => 0)); i++) await wait(250);
    const all = await run("[...document.querySelectorAll('section')].map(s=>{const r=s.getBoundingClientRect();return {id:s.id,x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})"); fs.mkdirSync("tools/mockups/faces", { recursive: true });
    for (const { id, ...clip } of all) { const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip }); await sharp(Buffer.from(data, "base64")).webp({ quality: 92 }).toFile(`tools/mockups/faces/${id}.webp`); }
    console.log(all.length, "designs");
  }
  if (process.argv.includes("--only-faces")) todo.length = 0;
  await send("Page.navigate", { url: base + "tools/mockups/studio.html" });
  for (let i = 0; i < 80 && !(await run("!!window.ready").catch(() => 0)); i++) await wait(250);
  for (const j of todo) {
    const t = Date.now(); try { const r = await run(`shoot(${JSON.stringify({ ...j, art: j.art.map((a) => "/" + encodeURI(a)) })}, ${budget}, ${size})`); await sharp(Buffer.from(r.png.split(",")[1], "base64")).webp({ quality: 88 }).toFile(`${outDir}/${j.name}.webp`); console.log(j.name, r.samples + " samples", ((Date.now() - t) / 1000).toFixed(1) + " s"); } catch (e) { bad++; console.error(j.name, e.message); }
  }
  await send("Browser.close");
} finally { await wait(500); edge.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
process.exit(bad ? 1 : 0);
