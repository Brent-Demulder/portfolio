// The bookshelf on the homepage: every project is a hardcover book.
// Used by <Bookshelf /> in index.html. Covers are made in tools/book-covers.
import * as THREE from "https://unpkg.com/three@0.180.0/build/three.module.min.js";

const CREAM = "#f6ecd6", GOLD = "#e3b96a";
const SERIF = '"Instrument Serif", serif', SANS = '"Space Grotesk", sans-serif';
const { lerp, clamp, smootherstep } = THREE.MathUtils;
const PULLED = 0.36; // part of the move spent sliding off the shelf

// Same "random" values on every visit, so the shelf always looks the same.
const chance = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

function canvas(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h); return c;
}
function texture(source, { color = true, repeat, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(source);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = aniso; return t;
}
function fit(g, text, max, size, font) {
  do { g.font = font(size); size -= 2; } while (g.measureText(text).width > max && size > 20);
  return size;
}

const weave = () => canvas(128, 128, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) {
    const v = ((x + y) / 4) % 2 ? 165 : 95; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3.4, 3.4);
  }
});
const blackwood = (relief) => canvas(1024, 512, (g, w, h) => {
  g.fillStyle = relief ? "#8a8a8a" : "#0f1116"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 620; i++) {
    const y = chance(i, 1) * h, dark = chance(i, 2) < 0.55, a = 0.05 + chance(i, 3) * 0.2, bend = 10 + chance(i, 5) * 16;
    g.strokeStyle = dark ? `rgba(2,2,4,${a * 1.6})` : relief ? `rgba(255,255,255,${a})` : `rgba(112,122,150,${a * 0.26})`; g.lineWidth = 0.5 + chance(i, 4) * 2.4;
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + bend, w * 0.65, y - bend, w, y); g.stroke();
  }
});
const leaves = () => canvas(256, 256, (g, w, h) => {
  g.fillStyle = "#e6dac0"; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(96,72,44,${0.05 + chance(x, 9) * 0.28})`; g.fillRect(x, 0, 1, h); }
});

// Spine artwork: colour, plus a map that says which parts are gold foil.
function drawSpine(g, w, h, { title, cloth, style, foilOnly }) {
  g.fillStyle = foilOnly ? "rgb(0,205,0)" : cloth; g.fillRect(0, 0, w, h);
  const gold = foilOnly ? "rgb(0,72,255)" : GOLD, line = (y, t) => { g.fillStyle = gold; g.fillRect(0, y, w, t); };
  if (!foilOnly && style === 1) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(0, h * 0.085, w, h * 0.72); }
  if (style === 0) { line(h * 0.045, 9); line(h * 0.06, 3); line(h * 0.845, 3); line(h * 0.856, 9); }
  if (style === 1) { line(h * 0.08, 6); line(h * 0.805, 6); }
  if (style === 2) { line(h * 0.05, 3); line(h * 0.85, 3); line(h * 0.95, 3); }
  if (!foilOnly) {
    const round = g.createLinearGradient(0, 0, w, 0);
    [[0, 0.62], [0.1, 0.24], [0.3, 0], [0.62, 0], [0.88, 0.26], [1, 0.66]].forEach(([o, a]) => round.addColorStop(o, `rgba(8,4,4,${a})`));
    g.fillStyle = round; g.fillRect(0, 0, w, h);
    const worn = g.createLinearGradient(0, 0, 0, h);
    [[0, 0.2], [0.014, 0.05], [0.04, 0], [0.96, 0], [0.988, 0.05], [1, 0.16]].forEach(([o, a]) => worn.addColorStop(o, `rgba(255,232,205,${a})`));
    g.fillStyle = worn; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${i % 2 ? "255,235,210" : "0,0,0"},${chance(i, 21) * 0.05})`; g.fillRect(chance(i, 22) * w, chance(i, 23) * h, 1 + chance(i, 24) * 3, 4 + chance(i, 25) * 26); }
  }
  // maker's mark at the foot
  g.fillStyle = gold; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `italic ${Math.min(62, w * 0.42)}px ${SERIF}`; g.fillText("Bd", w / 2, h * 0.905);
  if (foilOnly) return;
  g.save(); g.translate(w / 2, h * (style === 1 ? 0.105 : 0.085)); g.rotate(Math.PI / 2);
  g.textAlign = "left"; g.fillStyle = CREAM;
  fit(g, title, h * 0.69, w * (style === 2 ? 0.52 : 0.7), (s) => (style === 2 ? `500 ${s}px ${SANS}` : `${s}px ${SERIF}`));
  g.fillText(title, 0, 3); g.restore();
}

function spineGeometry(T, H, bulge) {
  const geo = new THREE.PlaneGeometry(T, H, 18, 1), pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = (pos.getX(i) / T) * 2; pos.setZ(i, bulge * Math.sqrt(Math.max(0, 1 - u * u * 0.96))); }
  geo.computeVertexNormals(); return geo;
}
function capGeometry(T, bulge) {
  const s = new THREE.Shape(); s.moveTo(-T / 2, 0);
  for (let i = 0; i <= 14; i++) { const u = (i / 14) * 2 - 1; s.lineTo((u * T) / 2, bulge * Math.sqrt(Math.max(0, 1 - u * u * 0.96))); }
  s.lineTo(T / 2, 0); return new THREE.ShapeGeometry(s);
}

const SCREEN = {
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  // Lens: soft focus, dimming, darker corners, a little grain, and edges that melt into the page.
  fragmentShader: `
    uniform sampler2D map; uniform vec2 px; uniform vec2 shift; uniform float blur, dim, last; varying vec2 vUv;
    float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(map, vUv + shift).rgb;
      if (blur > .2) {
        float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, n = 1.;
        for (int i = 1; i < 38; i++) { float f = float(i); float t = f * 2.39996 + a; c += texture2D(map, vUv + vec2(cos(t), sin(t)) * sqrt(f / 37.) * blur * px).rgb; n += 1.; }
        c /= n;
      }
      if (last < .5) { gl_FragColor = vec4(c, 1.); return; }
      vec2 q = vUv - .5;
      c *= dim * (1. - smoothstep(.28, .78, length(q * vec2(.92, .8))) * .72);
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (rnd(gl_FragCoord.xy + 3.) - .5) * .022;
      float edge = smoothstep(0., .13, vUv.y) * smoothstep(0., .16, 1. - vUv.y);
      gl_FragColor.rgb = mix(vec3(.0314, .0471, .0784), gl_FragColor.rgb, edge);
    }`,
};

export function createShelf(host, { groups, calm, start, skipIntro, onOpen, onHover, onEnter, onExit }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  // No real graphics card? Then draw a simpler, smaller picture.
  const info = renderer.getContext().getExtension("WEBGL_debug_renderer_info"), weak = !!info && /swiftshader|basic render|llvmpipe|software/i.test(renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL));
  let ratio = weak ? 0.6 : Math.min(devicePixelRatio, small ? 1.75 : 1.5);
  const least = weak ? 0.4 : 0.75;
  renderer.setPixelRatio(ratio); renderer.autoClear = false;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const el = renderer.domElement; el.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y"; el.setAttribute("aria-hidden", "true");
  host.appendChild(el);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  const film = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: weak ? 0 : small ? 2 : 4 });
  // The out-of-focus shelf behind an open book: small, and kept as long as the camera rests.
  const soft = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false });
  const lens = new THREE.ShaderMaterial({ ...SCREEN, uniforms: { map: { value: film.texture }, last: { value: 1 }, shift: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, blur: { value: 0 }, dim: { value: 1 } }, depthTest: false, depthWrite: false });
  const lensScene = new THREE.Scene(), lensCam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lens);
  quad.frustumCulled = false; lensScene.add(quad);

  // Soft studio reflections, used by the gold foil and the covers.
  {
    const room = new THREE.Scene(); room.background = new THREE.Color("#0a0c12");
    const panel = (color, power, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    panel("#ffdcae", 9, -4, 5, 5, 5, 3); panel("#a9c4ff", 3, 6, 2, 3, 3, 5); panel("#ffe9cf", 3, 0, 1, 7, 9, 1.4);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.42; pm.dispose();
  }

  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const weaveC = weave(), woodC = blackwood(false), grainC = blackwood(true);
  const pageMat = new THREE.MeshStandardMaterial({ map: texture(leaves(), { aniso }), roughness: 0.95 });
  // The lamp is warm and its shine turns black wood brown, so the wood reflects a cooler colour.
  const cool = () => ({ specularColor: new THREE.Color().setRGB(0.62, 0.8, 1.25), specularIntensity: 1 });
  const wood = (rx, ry, tint = "#ffffff") => new THREE.MeshPhysicalMaterial({ ...cool(), map: texture(woodC, { repeat: [rx, ry], aniso }), bumpMap: texture(grainC, { repeat: [rx, ry], color: false }), bumpScale: 0.35, color: new THREE.Color(tint).multiply(new THREE.Color("#8ea3cc")), roughness: 0.46, envMapIntensity: 1.3 });
  const add = (mesh, x, y, z, cast = true) => { mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  const jointMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: texture(canvas(64, 4, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, w, 0); [[0, "rgba(0,0,0,0)"], [0.3, "rgba(0,0,0,.5)"], [0.48, "rgba(0,0,0,.1)"], [0.6, "rgba(255,240,220,.16)"], [0.78, "rgba(0,0,0,.28)"], [1, "rgba(0,0,0,0)"]].forEach(([o, c]) => l.addColorStop(o, c)); g.fillStyle = l; g.fillRect(0, 0, w, h);
  })) });

  /* Books */
  const books = [], proxies = [];
  let x = 0, n = 0;
  groups.forEach((gr, gi) => {
    gr.x0 = x;
    gr.items.forEach((p, i) => {
      const k = n++, last = i === gr.items.length - 1;
      const H = 1.24 + chance(k, 1) * 0.24, D = H * 0.7, T = 0.185 + chance(k, 2) * 0.06, B = 0.03, style = Math.floor(chance(k, 3) * 3);
      const tone = "#" + new THREE.Color(gr.color).lerp(new THREE.Color("#3a3230"), 0.16).multiplyScalar([0.82, 0.42, 0.62, 0.32, 0.72][(i * 2 + gi) % 5]).getHexString();
      const weaveMap = () => texture(weaveC, { repeat: [T * 12, H * 12], color: false });
      const cloth = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.88, bumpMap: weaveMap(), bumpScale: 0.5 });
      const W = Math.round(T * 760), L = Math.round(H * 760), art = { title: p.title, cloth: tone, style };
      const foil = texture(canvas(W >> 1, L >> 1, (g, w, h) => { g.scale(0.5, 0.5); drawSpine(g, w * 2, h * 2, { ...art, foilOnly: true }); }), { color: false });
      const spineMat = new THREE.MeshStandardMaterial({ map: texture(canvas(W, L, (g, w, h) => drawSpine(g, w, h, art)), { aniso }), roughnessMap: foil, metalnessMap: foil, roughness: 1, metalness: 1, bumpMap: weaveMap(), bumpScale: 1.4 });

      const g = new THREE.Group(), part = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
      part(box(0.018, H, D - B, cloth), -T / 2 + 0.009, 0, -B / 2);
      part(box(T - 0.03, H - 0.05, D - B - 0.035, pageMat), 0, 0, -B / 2 + 0.012);
      part(new THREE.Mesh(spineGeometry(T, H, B), spineMat), 0, 0, D / 2 - B);
      const cap = capGeometry(T, B), top = part(new THREE.Mesh(cap, cloth), 0, H / 2, D / 2 - B); top.rotation.x = Math.PI / 2; top.material = cloth.clone(); top.material.side = THREE.DoubleSide;
      const lid = new THREE.Group(); lid.position.set(T / 2 - 0.009, 0, D / 2 - B); g.add(lid);
      const board = box(0.018, H, D - B, cloth); board.position.z = -(D - B) / 2; board.castShadow = board.receiveShadow = true; lid.add(board);
      // printed front: leaves a strip of cloth along the spine
      const faceW = H * 0.643, coverMat = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.46 });
      const cover = new THREE.Mesh(new THREE.PlaneGeometry(faceW, H), coverMat); cover.rotation.y = Math.PI / 2; cover.position.set(0.0105, 0, -(D - B) + faceW / 2); cover.receiveShadow = true; lid.add(cover);
      const joint = new THREE.Mesh(new THREE.PlaneGeometry(0.075, H), jointMat); joint.rotation.y = Math.PI / 2; joint.position.set(0.0112, 0, -0.03); lid.add(joint);
      const inside = new THREE.Mesh(new THREE.PlaneGeometry(D - B - 0.03, H - 0.03), new THREE.MeshStandardMaterial({ color: gr.color, roughness: 0.9 })); inside.rotation.y = -Math.PI / 2; inside.position.set(-0.0105, 0, -(D - B) / 2); inside.visible = false; lid.add(inside);
      const page = new THREE.Mesh(new THREE.PlaneGeometry(D - B - 0.035, H - 0.05), new THREE.MeshStandardMaterial({ color: "#efe5cf", roughness: 0.9 })); page.rotation.y = Math.PI / 2; page.position.set(T / 2 - 0.0135, 0, -B / 2 + 0.012); page.visible = false; g.add(page);

      // the last book of a row leans against its neighbour
      const lean = last && gr.items.length > 1 ? 0.1 + chance(k, 6) * 0.03 : 0;
      if (lean) x += Math.tan(lean) * books[books.length - 1].H + 0.004;
      const back = -chance(k, 4) * 0.05, c = Math.cos(lean), s = Math.sin(lean);
      const rest = { pos: new THREE.Vector3(x + (T / 2) * c - (H / 2) * s, (H / 2) * c + (T / 2) * s, back - D / 2), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)) };
      const b = { p, gi, k, g, H, D, T, lid, coverMat, inside, page, rest, t: 0, lift: 0, front: false, art: null };
      g.position.copy(rest.pos); g.quaternion.copy(rest.quat); scene.add(g);
      const proxy = new THREE.Mesh(new THREE.PlaneGeometry(T + 0.004, H), new THREE.MeshBasicMaterial()); proxy.position.copy(rest.pos).setZ(back + 0.01); proxy.quaternion.copy(rest.quat); proxy.visible = false; proxy.updateMatrixWorld(); proxy.userData.b = b; scene.add(proxy); proxies.push(proxy);
      board.userData.b = cover.userData.b = b; b.hit = [cover, board, g.children[2], page];
      x += T * c + 0.006; books.push(b);
      if (last) loadCover(b);
    });
    gr.x1 = x; gr.mid = (gr.x0 + gr.x1) / 2; x += 0.2;
  });
  const total = x - 0.2, mid = total / 2, END = 0.2;

  /* Bookcase */
  const deep = 1.28, inner = total + END * 2, topY = 1.86;
  const boardMats = (rx, rz) => [wood(1, 0.2), wood(1, 0.2), wood(rx, rz), wood(rx, rz, "#8a8a8a"), wood(rx, 0.16), wood(rx, 0.16)];
  add(box(inner + 0.3, 0.19, deep, boardMats(4, 0.9)), mid, -0.095, 0.16 - deep / 2);
  add(box(inner + 0.3, 0.15, deep, boardMats(4, 0.9)), mid, topY + 0.075, 0.16 - deep / 2);
  for (const side of [-1, 1]) add(box(0.15, topY * 3.4, deep, [wood(0.9, 3), wood(0.9, 3), wood(1, 1), wood(1, 1), wood(0.12, 3), wood(0.12, 3)]), mid + side * (inner / 2 + 0.075), topY / 2, 0.16 - deep / 2 + 0.004);
  add(new THREE.Mesh(new THREE.PlaneGeometry(inner, topY), wood(3.4, 1.7, "#b9bcc8")), mid, topY / 2, 0.165 - deep, false);
  for (const row of [-1, 1]) {
    const base = row > 0 ? topY + 0.15 : -topY - 0.02;
    add(box(inner, 0.15, deep, boardMats(4, 0.9)), mid, row > 0 ? base + topY + 0.075 : base - 0.075, 0.16 - deep / 2, false);
    add(new THREE.Mesh(new THREE.PlaneGeometry(inner, topY), new THREE.MeshPhysicalMaterial({ ...cool(), color: "#07090d", roughness: 1 })), mid, base + topY / 2, 0.165 - deep, false);
    const old = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.9), new THREE.MeshPhysicalMaterial({ ...cool(), roughness: 0.8 }), 60), M = new THREE.Matrix4(), C = new THREE.Color(); let ox = mid - inner / 2 + 0.06, i = 0;
    for (; i < 60; i++) {
      const s = i + row * 90, T = 0.09 + chance(s, 11) * 0.12, H = 1.05 + chance(s, 12) * 0.5; if (chance(s, 13) > 0.93) ox += 0.25; if (ox + T > mid + inner / 2 - 0.06) break;
      old.setMatrixAt(i, M.makeScale(T - 0.006, H, 1).setPosition(ox + T / 2, base + H / 2, -0.5 - chance(s, 14) * 0.05)); old.setColorAt(i, C.set(["#070a12", "#080d18", "#0a0911", "#060b10", "#090a14"][Math.floor(chance(s, 15) * 5)])); ox += T;
    }
    old.count = i; add(old, 0, 0, 0, false);
  }
  // the wall around the case
  add(new THREE.Mesh(new THREE.PlaneGeometry(40, 12), new THREE.MeshStandardMaterial({ color: "#10131c", roughness: 1 })), mid, 1, 0.1 - deep, false);
  // brass name plates under each category
  groups.forEach((gr) => {
    const c = canvas(1, 1, () => {}), g = c.getContext("2d"); g.font = `500 60px ${SANS}`; const w = Math.ceil(g.measureText(gr.label).width) + 130; c.width = w; c.height = 116;
    g.fillStyle = "#0e1018"; g.fillRect(0, 0, w, 116); g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, 106);
    g.fillStyle = gr.color; g.beginPath(); g.arc(50, 58, 15, 0, 7); g.fill(); g.fillStyle = CREAM; g.font = `500 60px ${SANS}`; g.textBaseline = "middle"; g.fillText(gr.label, 84, 62);
    add(new THREE.Mesh(new THREE.PlaneGeometry((0.135 * w) / 116, 0.135), new THREE.MeshStandardMaterial({ map: texture(c, { aniso }), roughness: 0.4 })), gr.mid, -0.095, 0.163, false);
  });

  /* Light: one lamp per category, and a key light for the book in your hands */
  groups.forEach((gr, i) => {
    const l = new THREE.SpotLight("#ffe3c2", 0, 0, 0.5, 1, 0);
    l.position.set(gr.mid - 0.5, 3.5, 3.6); l.target.position.set(gr.mid, 0.6, -0.15);
    const wide = (gr.x1 - gr.x0) / 2 + 0.55; l.angle = Math.min(0.75, Math.atan(wide / 4.6) + 0.1);
    l.castShadow = true; l.shadow.mapSize.setScalar(small ? 512 : 1024); l.shadow.radius = 4; l.shadow.bias = -0.0008; l.shadow.normalBias = 0.012; l.shadow.camera.near = 1; l.shadow.camera.far = 9;
    scene.add(l, l.target); l.layers.enable(1); gr.lamp = l; gr.level = 0; gr.delay = 0.25 + i * 0.38;
  });
  const key = new THREE.DirectionalLight("#fffaf2", 0), rim = new THREE.DirectionalLight("#9db8ff", 0);
  for (const l of [key, rim]) { l.layers.enable(1); scene.add(l, l.target); }

  /* State */
  let open = null, hover = null, group = -1, mobile = false, w = 1, h = 1, tan = 1;
  let kept = false; const keptAt = { x: 0, y: 0 }, keptCam = { x: 0, d: 0 };
  let intro = calm || skipIntro ? 1 : 0, started = !!(calm || skipIntro), clock = 0, wide = 8, pan = 0, fling = 0, stir = 1, shadows = true;
  // Reading: 0 = closed in your hands, 1 = lying open where the readable pages take over.
  let entering = 0, dir = 0, parked = false, parkTimer = 0, spot = { cx: 0, cy: 0, h: 1, single: false };
  const cam = { x: mid, y: 1.02, d: 9 }, focus = { v: 0 }, sway = { x: 0, y: 0 }, mouse = new THREE.Vector2(0, 0), ray = new THREE.Raycaster();
  const damp = (a, b, speed, dt) => { const v = calm ? b : THREE.MathUtils.damp(a, b, speed, dt); stir = Math.max(stir, Math.abs(v - a) > 0.00015 ? 1 : 0); return v; };
  const wake = () => { stir = 1; if (seen && !raf && !dead) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function loadCover(b) {
    if (b.art) return; b.art = "loading";
    new THREE.TextureLoader().load(b.p.cover, (t) => {
      if (dead) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; b.art = t; b.coverMat.map = t; b.coverMat.color.set("#ffffff"); b.coverMat.needsUpdate = true; renderer.initTexture(t); wake();
    });
  }
  const clampPan = (v) => { const half = Math.min(wide / 2 - 0.15, mid); return clamp(v, half - 0.1, total - half + 0.1); };
  function resize() {
    w = host.clientWidth || 1; h = host.clientHeight || 1; mobile = w <= 900;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); const W = Math.round(w * ratio), L = Math.round(h * ratio); film.setSize(W, L); soft.setSize(Math.ceil(W / 2), Math.ceil(L / 2)); kept = false; lens.uniforms.px.value.set(1 / W, 1 / L);
    camera.aspect = w / h; camera.updateProjectionMatrix(); tan = Math.tan((camera.fov * Math.PI) / 360); if (mobile) { wide = 2.5; pan = clampPan(pan); } wake();
  }

  // Where the camera wants to be.
  function shot() {
    const fitW = (v) => v / (2 * tan * camera.aspect), s = { x: mid, y: 0.98, d: Math.max(fitW(inner + 0.16), 2.75 / (2 * tan)) };
    if (mobile) { s.d = Math.max(fitW(2.5), 3 / (2 * tan)); wide = s.d * 2 * tan * camera.aspect; s.x = clampPan(pan); s.y = 1; }
    else if (group >= 0) { const gr = groups[group]; s.d = Math.min(s.d, Math.max(fitW(gr.x1 - gr.x0 + 1.5), 2.75 / (2 * tan))); const half = s.d * tan * camera.aspect, edge = inner / 2 + 0.1 - half; s.x = edge > 0 ? clamp(gr.mid, mid - edge, mid + edge) : mid; }
    if (open) { if (!mobile) s.x = lerp(s.x, open.rest.pos.x + 0.55, 0.55); s.d *= 0.86; }
    return s;
  }

  const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  let pointed = false, last = 0, raf = 0, seen = false, dead = false, slow = 0, idle = 0;

  function frame(now) {
    raf = 0; if (dead) return;
    const real = (now - last) / 1000, dt = Math.min(real, 0.25); last = now;
    // Slow computer: draw fewer pixels rather than fewer frames.
    if (real < 0.2 && stir) { slow = real > 0.024 ? slow + 1 : Math.max(0, slow - 1); if (slow > 24 && ratio > least) { ratio = Math.max(least, ratio - 0.25); slow = 0; resize(); } }
    if (pointed) { pointed = false; if (!entering) setHover(hitTest()); }
    if (update(dt)) draw();
    // Nothing moves any more: stop until something does.
    if (seen && !raf && idle < 3) raf = requestAnimationFrame(frame);
  }

  function update(dt) {
    const before = stir; stir = 0;
    if (started && clock < 6) { clock += dt; stir = 1; }
    if (started && intro < 1) { intro = Math.min(1, intro + dt / 3); stir = 1; }
    if (fling && mobile) { pan = clampPan(pan + fling * dt); fling = Math.abs(fling) < 0.02 ? 0 : fling * Math.exp(-4 * dt); }
    const s = shot(), k = 1 - Math.pow(1 - intro, 3), glide = open || group >= 0 || mobile ? 4.2 : 3.4;
    if (intro < 1) { cam.x = lerp(s.x - (mobile ? 0.5 : 2.3), s.x, k); cam.y = lerp(0.72, s.y, k); cam.d = lerp(s.d * 0.52, s.d, k); }
    else { cam.x = damp(cam.x, s.x, mobile && !open ? 12 : glide, dt); cam.y = damp(cam.y, s.y, glide, dt); cam.d = damp(cam.d, s.d, glide, dt); }
    sway.x = damp(sway.x, calm || mobile ? 0 : mouse.x, 3, dt); sway.y = damp(sway.y, calm || mobile ? 0 : mouse.y, 3, dt);
    focus.v = damp(focus.v, open ? 1 : 0, 4.5, dt);
    camera.position.set(cam.x + sway.x * 0.28, cam.y + 0.28 + sway.y * 0.1, cam.d); camera.lookAt(cam.x + sway.x * 0.08, cam.y, 0); camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(right, up, fwd); fwd.negate();
    groups.forEach((gr, i) => {
      const on = calm || skipIntro || clock > gr.delay, lit = group >= 0 && !open ? (group === i ? 1.25 : 0.16) : hover && !open && hover.gi === i ? 1.12 : 1;
      gr.level = damp(gr.level, on && started ? lit : 0, 3.2, dt);
    });

    const time = performance.now() / 1000;
    for (const b of books) {
      const isOpen = b === open, was = b.t, lift = b.lift; if (isOpen && parked) continue;
      b.t = calm ? +isOpen : clamp(b.t + (isOpen ? dt / 1.15 : -dt / 0.85), 0, 1);
      b.lift = damp(b.lift, b === hover && !isOpen ? 1 : 0, 11, dt);
      if (b.t === was && b.lift === lift && b.t === 0) continue;
      stir = 1; if (b.t < PULLED + 0.1 || !b.front) shadows = true;
      const pull = smootherstep(b.t, 0, PULLED + 0.06), fly = smootherstep(b.t, PULLED - 0.06, 1);
      A.copy(b.rest.pos); A.z += pull * (b.D + 0.03) + b.lift * (1 - pull) * 0.12;
      if (fly > 0) {
        const e = isOpen ? smootherstep(entering, 0, 1) : 0, tall = mobile ? 0.42 : Math.min(0.57, (h - 320) / h);
        let d = b.H / (tall * 2 * tan); if (mobile) d = Math.max(d, b.D / (0.62 * 2 * tan * camera.aspect));
        const viewH = 2 * d * tan, viewW = viewH * camera.aspect, bob = calm ? 0 : Math.sin(time * 1.1) * 0.012;
        // where the open pages should end up, from screen pixels to the 3D world
        const flat = (b.H * h) / (spot.h * 1.035 * 2 * tan), unit = (2 * flat * tan) / h, side = spot.single ? 0.015 : b.D / 2 - 0.03;
        d = lerp(d, flat + b.T / 2, e);
        V.copy(camera.position).addScaledVector(fwd, d).addScaledVector(right, lerp(mobile ? 0 : -viewW * 0.17, (spot.cx - w / 2) * unit + side, e)).addScaledVector(up, lerp(mobile ? viewH * 0.135 : (-viewH * 62) / h, (h / 2 - spot.cy) * unit, e) + bob * (1 - e));
        const turn = lerp(mobile ? 0.36 : 0.48, 0, e) + (1 - e) * (sway.x * 0.22 + (calm ? 0 : Math.sin(time * 0.7) * 0.025));
        Q.setFromEuler(E.set((1 - e) * (0.05 - sway.y * 0.08), -Math.PI / 2 + turn, 0, "XYZ")).premultiply(camera.quaternion);
        A.lerp(V, fly); A.y += Math.sin(fly * Math.PI) * 0.1; b.g.quaternion.copy(b.rest.quat).slerp(Q, fly);
      } else b.g.quaternion.copy(b.rest.quat).multiply(Q.setFromEuler(E.set(b.lift * 0.045 + Math.sin(pull * Math.PI) * 0.06, 0, 0)));
      b.g.position.copy(A);
      const ajar = isOpen && b.t === 1 ? (hover === b ? 0.3 : 0.07) : 0;
      b.angle = entering && isOpen ? lerp(0.07, 3.1, smootherstep(entering, 0, 0.85)) : damp(b.angle || 0, ajar, 5, dt);
      b.lid.rotation.y = -b.angle; b.inside.visible = b.page.visible = b.angle > 0.01;
      const front = b.t > PULLED;
      if (front !== b.front) { b.front = front; shadows = true; b.g.traverse((o) => { o.layers.set(front ? 1 : 0); if (o.isMesh) o.castShadow = !front; }); }
      b.fly = fly;
    }
    if (dir) {
      stir = 1; entering = clamp(entering + (dir * dt) / (dir > 0 ? 1.15 : 0.95), 0, 1);
      if (dir > 0 && entering === 1) { dir = 0; onEnter(open.p); parkTimer = setTimeout(() => park(true), 500); }
      if (dir < 0 && entering === 0) { dir = 0; onExit(); }
    }
    if (stir || before) idle = 0; else idle++;
    return idle < 3;
  }

  function draw() {
    const u = lens.uniforms, blur = weak ? 0 : focus.v * (mobile ? 7 : 11) * ratio; u.dim.value = 1 - focus.v * 0.7;
    // Is the shelf at rest behind the book? Then last frame's soft picture is still right, apart from a small shift.
    const rest = open && focus.v > 0.998 && open.t === 1 && !shadows && books.every((b) => b === open || (b.t === 0 && b.lift < 0.002)) && Math.abs(cam.x - keptCam.x) + Math.abs(cam.d - keptCam.d) < 0.004;
    const reuse = rest && kept;
    if (!reuse) { keptCam.x = cam.x; keptCam.d = cam.d; keptAt.x = sway.x; keptAt.y = sway.y; }
    for (const gr of groups) gr.lamp.intensity = gr.level * 5;
    key.intensity = rim.intensity = 0; scene.environmentIntensity = 0.42 * Math.min(1, 0.25 + clock * 0.4 + (calm || skipIntro ? 1 : 0));
    renderer.shadowMap.needsUpdate = shadows; shadows = false;
    if (!reuse) {
      renderer.setRenderTarget(film); renderer.clear(); camera.layers.set(0); renderer.render(scene, camera);
      if (blur > 3) { u.map.value = film.texture; u.blur.value = blur; u.last.value = 0; u.shift.value.set(0, 0); renderer.setRenderTarget(soft); renderer.clear(); renderer.render(lensScene, lensCam); }
      kept = blur > 3;
    }
    // Final picture: sharp shelf, or the soft one stretched over the screen.
    u.map.value = blur > 3 ? soft.texture : film.texture; u.blur.value = blur > 3 ? 0 : blur; u.last.value = 1;
    u.shift.value.set(reuse ? (sway.x - keptAt.x) * 0.012 : 0, reuse ? (sway.y - keptAt.y) * 0.008 : 0);
    renderer.setRenderTarget(null); renderer.clear(); renderer.render(lensScene, lensCam);
    const held = books.filter((b) => b.front); if (!held.length) return;
    const fly = Math.max(...held.map((b) => b.fly));
    for (const gr of groups) gr.lamp.intensity *= 1 - fly;
    key.intensity = 3.9 * fly; rim.intensity = 0.5 * fly; scene.environmentIntensity = lerp(0.42, 0.62, fly);
    V.copy(camera.position).addScaledVector(fwd, 4); key.target.position.copy(V); rim.target.position.copy(V);
    key.position.copy(V).addScaledVector(fwd, -4).addScaledVector(right, -2.2 + sway.x).addScaledVector(up, 2.6); rim.position.copy(V).addScaledVector(fwd, -0.6).addScaledVector(right, 4).addScaledVector(up, 0.6);
    key.target.updateMatrixWorld(); rim.target.updateMatrixWorld();
    renderer.clearDepth(); camera.layers.set(1); renderer.render(scene, camera);
  }

  /* Pointer */
  const hitTest = () => {
    ray.setFromCamera(mouse, camera);
    if (open && ray.intersectObjects(open.hit, false).length) return open;
    const o = ray.intersectObjects(proxies, false).find((i) => i.object.userData.b !== open); return o ? o.object.userData.b : null;
  };
  ray.layers.enable(1);
  const setHover = (b) => { if (b === hover) return; hover = b; if (b) loadCover(b); el.style.cursor = b ? "pointer" : ""; onHover(b && b !== open ? b.p : null); wake(); };
  let down = null;
  const aim = (e) => { const r = el.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  const on = (type, fn) => el.addEventListener(type, fn);
  on("pointerdown", (e) => { aim(e); fling = 0; down = { x: e.clientX, y: e.clientY, last: e.clientX, time: e.timeStamp, v: 0, moved: false }; });
  on("pointermove", (e) => {
    aim(e); wake();
    if (down && mobile && !open) {
      if (Math.abs(e.clientX - down.x) > 8) down.moved = true;
      if (down.moved) { const by = (-(e.clientX - down.last) / w) * wide, s = Math.max(1, e.timeStamp - down.time) / 1000; pan = clampPan(pan + by); down.v = lerp(down.v, by / s, 0.5); }
      down.last = e.clientX; down.time = e.timeStamp;
    }
    if (e.pointerType === "mouse") pointed = true;
  });
  on("pointerleave", () => { down = null; pointed = false; setHover(null); });
  on("pointercancel", () => { down = null; });
  on("pointerup", (e) => {
    aim(e); const d = down; down = null; if (!d || entering) return;
    if (d.moved) { fling = clamp(d.v, -4, 4); wake(); return; }
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    const b = hitTest(); if (b && b === open) onEnter(null); else api.open(b ? b.p.id : null);
  });

  // While someone reads, the pages are on top: hide the 3D copy and let the scene rest.
  function park(on) { clearTimeout(parkTimer); parked = on; if (open) open.g.visible = !on; wake(); }

  const api = {
    open(id) {
      const b = books.find((q) => q.p.id === id) || null; if (entering || b === open) return;
      if (intro < 1) { intro = 1; started = true; clock = 6; }
      open = b; hover = null; onHover(null); wake();
      if (b) { loadCover(b); for (const s of [-1, 1]) loadCover(books[(b.k + s + books.length) % books.length]); if (mobile) pan = clampPan(b.rest.pos.x); }
      onOpen(b ? b.p : null, b ? books[(b.k - 1 + books.length) % books.length].p : null, b ? books[(b.k + 1) % books.length].p : null);
    },
    // Open the book flat at `where` (screen pixels inside the stage), then hand over to the pages.
    enter(where) {
      if (!open || entering || open.p.soon) return; spot = where; hover = null; el.style.cursor = "";
      if (calm) { entering = 1; onEnter(open.p); return park(true); }
      open.t = 1; dir = 1; wake();
    },
    // Another book is being read already (a link, or "next book"): put that one in place, unseen.
    show(id, where) {
      const b = books.find((q) => q.p.id === id); if (!b) return; spot = where;
      if (b !== open) { if (open) { park(false); open.t = 0.001; open.angle = 0; } entering = dir = 0; api.open(id); }
      entering = 1; dir = 0; b.t = 1; focus.v = 1; park(true);
    },
    exit(where) {
      if (!entering) return; spot = where || spot; park(false);
      if (calm) { entering = 0; return onExit(); } dir = -1;
    },
    peek(id) { setHover(books.find((b) => b.p.id === id) || null); },
    group(i) { group = i; if (open) api.open(null); if (mobile && i >= 0) { fling = 0; pan = clampPan(groups[i].x0 + wide / 2 - 0.2); } wake(); },
    dispose() {
      dead = true; seen = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); clearTimeout(parkTimer);
      const kill = new Set(); scene.traverse((o) => { if (o.geometry) kill.add(o.geometry); for (const m of [o.material].flat()) if (m) { kill.add(m); for (const v of Object.values(m)) if (v && v.isTexture) kill.add(v); } if (o.shadow && o.shadow.map) kill.add(o.shadow.map); });
      kill.add(film); kill.add(soft); kill.add(lens); if (scene.environment) kill.add(scene.environment); kill.forEach((o) => o.dispose()); renderer.dispose(); renderer.forceContextLoss(); el.remove();
    },
  };

  const ro = new ResizeObserver(resize); ro.observe(host); resize(); pan = clampPan(0);
  { const s = shot(); cam.x = s.x; cam.y = s.y; cam.d = s.d; }
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting; if (e.intersectionRatio > 0.3) started = true;
    if (seen) wake();
  }, { threshold: [0, 0.32] });
  io.observe(host);
  if (start) { api.open(start); if (open) { open.t = 1; focus.v = 1; } }
  // Prepare the close-up look now, so the first click does not stutter.
  camera.layers.enableAll(); renderer.compile(scene, camera); renderer.setRenderTarget(film); renderer.compile(scene, camera); renderer.setRenderTarget(null);
  return api;
}
