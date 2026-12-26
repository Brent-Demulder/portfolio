// Makes light copies of everything shown inside the project books: images, video stills
// and PDF pages. Reads the project list and stories from index.html.
// Usage: node tools/book-pages/make-pages.mjs   (only makes what is missing)
// Output: assets/projects/pages/* and book-media.js (original file -> light copy + size)
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8"), out = "assets/projects/pages/";
const read = (name, end) => { const a = html.indexOf(`const ${name} =`), b = html.indexOf(end, a); return Function(`${html.slice(a, b + end.length)}; return ${name}`)(); };
const projects = read("PROJECTS", "\n];"), stories = read("CASE_STUDY_DATA", "\n};");
mkdirSync(out, { recursive: true });

const jobs = new Map(); // original -> longest side of the light copy
const want = (src, size) => src && jobs.set(src, Math.max(size, jobs.get(src) || 0));
for (const p of projects) { want(p.hero, 1800); want(p.heroVideo, 1100); (p.images || []).forEach((s) => want(s, 2048)); }
for (const { sections } of Object.values(stories)) for (const s of sections) {
  [...(s.images || []), ...(s.videos || [])].forEach((f) => want(f, 1100));
  (s.items || []).forEach((i) => [...(i.images || []), ...(i.videos || [])].forEach((f) => want(f, 640)));
}

// The moment (in seconds) that shows each video best; 2 seconds in when not listed.
const MOMENT = [[/BDA_ANIM_1/, 11.5], [/BDA_ANIM_2/, 7.6], [/BDA_ANIM_3/, 12.6], [/Vacature_BD/, 10.8], [/Verpleegkunde_1/, 8.1], [/Stromer_Motion/, 2.7], [/ST1_USPs/, 4.3], [/ST2_USPs/, 4.3], [/ST3_USPs/, 6.5], [/Golven/, 5.8], [/Rippels/, 4.3], [/Animatie 1/, 5.4], [/Animatie 2/, 3.6], [/Reel Project/, 5.4], [/Logoanimatie_1/, 5.4], [/1ste_3D/, 16.2], [/Butterfly/, 10.8], [/casevideo/, 21.6], [/Coca Cola ad/, 13.5]];
const moment = (src) => (/\.mp4$/i.test(src) && (MOMENT.find(([m]) => m.test(src.split("/").pop())) || [0, 0])[1]) || 0;
const still = (src) => new Promise((ok, no) => {
  const grab = (at) => execFile(ffmpeg, ["-v", "error", "-ss", String(at), "-i", src, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], { encoding: "buffer", maxBuffer: 1e9 }, (e, img) => (img && img.length ? ok(img) : at ? grab(0) : no(e || new Error("no picture"))));
  grab(moment(src) || 2);
});
const media = {}, list = [...jobs], bad = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let job; (job = list.pop());) {
    const [src, size] = job, file = `${out}${createHash("md5").update(src + size + (moment(src) || "")).digest("hex").slice(0, 10)}.webp`;
    try {
      if (!existsSync(file)) {
        const video = /\.mp4$/i.test(src), svg = /\.svg$/i.test(src), img = sharp(video ? await still(src) : src, { limitInputPixels: false, density: svg ? 200 : undefined }).rotate();
        const { width, height } = await sharp(await img.toBuffer(), { limitInputPixels: false }).metadata();
        // Very long web pages: keep the top part, that is all that fits on a page.
        const cut = height > width * 2.05 && !video ? { width: Math.min(width, 1000), height: Math.round(Math.min(width, 1000) * 1.6), position: "top" } : { width: size, height: size, fit: "inside", withoutEnlargement: true };
        await img.resize(cut).webp({ quality: 78 }).toFile(file);
      }
      const m = await sharp(file).metadata(); media[src] = [file, m.width, m.height];
      // Long web pages also get a full-length copy, to scroll through on the laptop.
      if (!/\.(mp4|svg)$/i.test(src)) {
        const o = await sharp(src, { limitInputPixels: false }).metadata();
        if (o.height > o.width * 1.3 && /Web|Francais/.test(src) && !/Stromer|THMO|Photography/.test(src)) {
          const full = file.replace(".webp", "-full.webp"), w = Math.min(1100, o.width, Math.floor((16000 * o.width) / o.height));
          if (!existsSync(full)) await sharp(src, { limitInputPixels: false }).resize({ width: w }).webp({ quality: 78 }).toFile(full);
          const l = await sharp(full).metadata(); media[src + "#full"] = [full, l.width, l.height];
        }
      }
    } catch (e) { bad.push(`${src}: ${e.message}`); }
  }
}));
// PDF pages are rendered separately; pdf.json lists them.
if (existsSync(out + "pdf.json")) Object.assign(media, JSON.parse(readFileSync(out + "pdf.json", "utf8")));
writeFileSync("book-media.js", `// Made by tools/book-pages/make-pages.mjs. Do not edit by hand.\nwindow.BOOK_MEDIA = ${JSON.stringify(Object.fromEntries(Object.entries(media).sort()), null, 0).replaceAll("],", "],\n")};\n`);
console.log(`${Object.keys(media).length} files ready`); if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
