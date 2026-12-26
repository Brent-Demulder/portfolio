// npm run build: prepares the code inside index.html, so visitors do not have to.
// Run it after changing index.html. Forgot? The site still works, it only loads slower.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"; import vm from "node:vm"; import { createHash } from "node:crypto";
const BABEL = "https://unpkg.com/@babel/standalone@7.29.0/babel.min.js", SRI = "m08KidiNqLdpJqLq95G/LEi8Qvjl/xUYll3QILypMoQ65QorJ9Lvtp2RXYGBFj1y", kept = "node_modules/.cache/babel-7.29.0.js";
if (!existsSync(kept)) { mkdirSync("node_modules/.cache", { recursive: true }); writeFileSync(kept, Buffer.from(await (await fetch(BABEL)).arrayBuffer())); }
const code = readFileSync(kept); if (createHash("sha384").update(code).digest("base64") !== SRI) throw new Error("The Babel download is not the expected file.");
const box = { module: { exports: {} }, console }; box.exports = box.module.exports; box.globalThis = box; vm.runInNewContext(code.toString(), box); const Babel = box.module.exports.transform ? box.module.exports : box.Babel;
const page = readFileSync("index.html", "utf8").replace(/\r\n/g, "\n"), parts = [...page.matchAll(/<script type="text\/babel">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!parts.length) throw new Error("No code found in index.html");
// The same sum is made in the browser: only when both match is this file used.
const sum = "let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0", now = new Function("s", sum)(parts.join(""));
const out = Babel.transform(parts.join("\n;\n"), { presets: ["react"], compact: true, comments: false }).code;
writeFileSync("app.js", `// Made by "npm run build" from index.html. Do not edit by hand.\n(()=>{const s=[...document.querySelectorAll('script[type="text/babel"]')].map(e=>e.textContent).join("").replace(/\\r\\n/g,"\\n");window.__appReady=(()=>{${sum}})()===${now}})();\nif(window.__appReady){${out}}\n`);
console.log(`app.js ready: ${parts.length} parts, ${Math.round(out.length / 1024)} KB`);
