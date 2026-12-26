import { spawn } from "child_process";
import { readdirSync, statSync, renameSync, unlinkSync, existsSync } from "fs";
import { join, extname, basename } from "path";

const ROOT    = "C:/Users/brent/OneDrive/Documents/website_projects/Portfolio/assets";
const NO_PHOTO = "C:/Users/brent/OneDrive/Documents/website_projects/Portfolio/assets/projects/NEW/Photography";

function walkFiles(dir, exts) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full, exts));
    else if (exts.includes(extname(e.name).toLowerCase())) out.push(full);
  }
  return out;
}

function skipPhoto(f) { return f.replace(/\\/g, "/").startsWith(NO_PHOTO.replace(/\\/g, "/")); }
function mb(b) { return (b / 1048576).toFixed(1) + " MB"; }

// Images already compressed in previous run — skipping.
console.log("Images: already compressed in previous run, skipping.\n");

// ── videos ──────────────────────────────────────────────────────────────────
const ffMod = await import("ffmpeg-static");
const ffmpeg = ffMod.default;

const vids = walkFiles(ROOT, [".mp4"]).filter(f => !skipPhoto(f));
console.log(`Videos: ${vids.length} files (photography excluded)`);
let vidSaved = 0, vidCount = 0;

for (const file of vids) {
  const before = statSync(file).size;
  const tmp = file + ".__tmp.mp4";
  await new Promise(resolve => {
    const proc = spawn(ffmpeg, [
      "-y", "-i", file,
      "-c:v", "libx264", "-crf", "28", "-preset", "fast",
      "-vf", "scale='min(1280,iw)':-2",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart",
      tmp
    ], { stdio: ["ignore", "ignore", "pipe"] });
    proc.on("close", code => {
      if (code === 0 && existsSync(tmp)) {
        const after = statSync(tmp).size;
        if (after < before) {
          try {
            renameSync(tmp, file);
            vidSaved += before - after;
            vidCount++;
            console.log(`  [${vidCount}/${vids.length}] ${basename(file)}: ${mb(before)} → ${mb(after)}`);
          } catch (e) {
            if (existsSync(tmp)) try { unlinkSync(tmp); } catch {}
            console.warn(`  RENAME FAILED ${basename(file)}: ${e.message}`);
          }
        } else {
          try { unlinkSync(tmp); } catch {}
          console.log(`  already optimal: ${basename(file)}`);
        }
      } else {
        if (existsSync(tmp)) try { unlinkSync(tmp); } catch {}
        console.warn(`  FAILED (exit ${code}): ${basename(file)}`);
      }
      resolve();
    });
  });
}
console.log(`\nVideos done: ${vidCount} compressed, ${mb(vidSaved)} saved.`);
