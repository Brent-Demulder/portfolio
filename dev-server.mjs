// Local preview: npm run dev  ->  http://localhost:4780
import http from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname), port = 4780;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".pdf": "application/pdf" };

http.createServer((req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(root, path === "/" ? "index.html" : path);
    const rel = file.slice(root.length + 1);
    if (!file.startsWith(root + sep) || rel.split(sep).some((p) => p.startsWith("."))) throw 0;
    const { size } = statSync(file);
    const head = { "Content-Type": types[extname(file).toLowerCase()] || "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "no-cache" };
    const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
    const start = m ? +m[1] : 0, end = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    if (m && start >= size) { res.writeHead(416, { "Content-Range": `bytes */${size}` }); return res.end(); }
    if (m) head["Content-Range"] = `bytes ${start}-${end}/${size}`;
    head["Content-Length"] = end - start + 1;
    res.writeHead(m ? 206 : 200, head);
    createReadStream(file, { start, end }).on("error", () => res.destroy()).pipe(res);
  } catch { res.writeHead(404); res.end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
