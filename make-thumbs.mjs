// Builds the project thumbnails. One rule for all of them: one picture of the work, edge to edge, 16:9.
// The category colour is added on the site itself.
// Usage: node make-thumbs.mjs            (all)
//        node make-thumbs.mjs uptx oscare (only these)
import sharp from "sharp";
import ffmpeg from "ffmpeg-static";
import { execFile } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { promisify } from "node:util";

const run = promisify(execFile);
const B = "assets/projects/NEW/";
const OUT = "assets/projects/thumbs/";
const W = 1280, H = 720;
sharp.concurrency(2);

const HERO = "Web/Heroes/";
const NIKS = "Brand/Gemeente Wuustwezel/";
const TM = "Motion&Socials/Thomas More/Verpleegkunde/";
const J20 = "Web/JUNE20/";
const COLA = "Motion&Socials/School projecten/Coca Cola/Coca Cola ad.mp4";
const PH = "Photography/";

// src:   file (for a video, at = second to grab)
// from:  [x, y, width] as 0-1: the 16:9 cut-out to show
// fit:   height as 0-1: show the whole piece at that size, on the colour in bg, or "edge" to continue its own edges
// row:   several upright pieces filling the thumbnail side by side
// title: no artwork yet
const THUMBS = {
  "eindproject":        { src: HERO + "Eindproject.png", from: [0.12, 0.13, 0.72] },
  "uptx":               { src: HERO + "UPTX nieuwe website.png", from: [0, 0, 1] },
  "feline":             { src: HERO + "poezenhotel feline.png", from: [0.16, 0.16, 0.6] },
  "francais-web":       { src: HERO + "Francais at Work.png", from: [0.15, 0, 0.85] },
  "gedeon-richter":     { src: HERO + "Gedeon Richter pro.png", from: [0.1, 0.01, 0.8] },
  "studio-linea":       { src: HERO + "Studio Linea.png", from: [0.14, 0.13, 0.74] },
  "curendis":           { src: HERO + "Curendis.png", from: [0, 0, 0.855] },
  "june20-web":         { src: J20 + "Headers/Wireframe - 4.png", from: [0, 0, 1] },
  "cattractive":        { src: HERO + "Cattractive.png", from: [0.15, 0, 0.7] },
  "stromer":            { src: "Motion&Socials/Stromer/Sell/Statische posts/1x1 Stromer_Static_Sell_ST2.png", fit: 1, bg: "edge" },
  "thomas-more":        { row: [{ src: TM + "Oranje/A3 4x5.png" }, { src: TM + "Blauw/C2 4x5.png" }] },
  "june20-social":      { src: J20 + "Motion Vacature/Vacature_BD_4x5.mp4", at: 3.5, from: [0, 0.29, 1] },
  "school-motion":      { row: [0.2, 1.5, 3.5].map((at) => ({ src: COLA, at })) },
  "wuustwezel":         { src: NIKS + "Heroes/Hero - NIks (2).png", from: [0, 0, 1] },
  "studio-linea-brand": { src: "Web/Studio Linea/Heroes/hero versie 1.png", from: [0.575, 0.31, 0.395] },
  "francais-brand":     { src: "Brand/Francais at Work/1ste versie logo/PNG/1x/Logo 1.png", fit: 0.8, bg: "#fff" },
  "oscare":             { src: "Brand/Oscare/Banners/Banner A.png", from: [0, 0.17, 1] },
  "flipper":            { src: "Brand/Flipper/Logo/Logo-Flipper (1).svg", density: 300, from: [0.13, 0.17, 0.74] },
  "de-schakel":         { src: "Brand/De Schakel/Nieuwe shirts/Tshirt Mockup DonkerGroen Achterkant.png", from: [0.08, 0.17, 0.84] },
  "parijs-foto":        { src: PH + "Parijs/Parijs (7).png", from: [0, 0.33, 1] },
  "dinant":             { src: PH + "Dinant/Dinant (3).png", from: [0, 0.2, 1] },
  "hingene":            { src: PH + "Hingene/Hingene (2).png", from: [0, 0.4, 1] },
  "budapest":           { src: PH + "Boedapest/Boedapest (7).png", from: [0.08, 0.2, 0.84] },
  "croatia":            { src: PH + "Kroatië/Kroatië (8).png", from: [0, 0.12, 1] },
  "lumeo":              { title: "Lumeo" },
  "concept-websites":   { title: "Concept Websites" },
};

async function load({ src, at, density }) {
  let input = B + src;
  if (at !== undefined) {
    const r = await run(ffmpeg, ["-v", "error", "-ss", String(at), "-i", input, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], { encoding: "buffer", maxBuffer: 1e8 });
    input = r.stdout;
  }
  return sharp(input, { limitInputPixels: false, ...(density && { density }) }).rotate().flatten({ background: "#fff" }).png().toBuffer({ resolveWithObject: true });
}

async function build(id) {
  const t = THUMBS[id];
  let img;
  if (t.title) {
    img = sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#1a1d26"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="Georgia, serif" font-size="104" fill="#f4ecd8">${t.title}</text></svg>`));
  } else if (t.row) {
    const w = Math.ceil(W / t.row.length);
    const parts = await Promise.all(t.row.map(async (r) => sharp((await load(r)).data).resize(w, H, { fit: "cover" }).png().toBuffer()));
    img = sharp({ create: { width: w * parts.length, height: H, channels: 3, background: "#000" } }).composite(parts.map((input, i) => ({ input, left: i * w, top: 0 })));
    img = sharp(await img.png().toBuffer()).resize(W, H, { fit: "cover" });
  } else if (t.fit) {
    const h = Math.round(H * t.fit), piece = await sharp((await load(t)).data).resize({ height: h }).png().toBuffer({ resolveWithObject: true });
    const px = W - piece.info.width, py = H - h;
    const sides = { left: px >> 1, right: px - (px >> 1), top: py >> 1, bottom: py - (py >> 1) };
    img = sharp(piece.data).extend(t.bg === "edge" ? { ...sides, extendWith: "copy" } : { ...sides, background: t.bg });
  } else {
    const { data, info } = await load(t), [x, y, w] = t.from;
    const width = Math.min(Math.round(w * info.width), Math.floor((info.height * W) / H)), height = Math.round((width * H) / W);
    img = sharp(data).extract({ left: Math.min(Math.round(x * info.width), info.width - width), top: Math.max(0, Math.min(Math.round(y * info.height), info.height - height)), width, height: Math.min(height, info.height) }).resize(W, H, { fit: "cover" });
  }
  await img.webp({ quality: 84 }).toFile(`${OUT}${id}.webp`);
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(THUMBS);
await mkdir(OUT, { recursive: true });
const queue = [...ids];
let failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let id; (id = queue.shift()); ) {
    try { await build(id); } catch (e) { failed++; console.error(`${id}: ${e.message}`); }
  }
}));
console.log(`${ids.length - failed}/${ids.length} thumbnails written to ${OUT}`);
process.exitCode = failed ? 1 : 0;
