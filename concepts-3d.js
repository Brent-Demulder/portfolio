// Throwaway: three real-time 3D ways to browse the projects. Used by concepts.html only.
import * as THREE from "https://unpkg.com/three@0.180.0/build/three.module.min.js";

const INK = "#f4ecd8", BG = "#080c14";
const SERIF = '"Instrument Serif", serif', SANS = '"Space Grotesk", sans-serif';
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const damp = (a, b, speed, dt) => (still ? b : THREE.MathUtils.damp(a, b, speed, dt));
const shade = (c, f) => "#" + new THREE.Color(c).multiplyScalar(f).getHexString();

function loadImage(src) {
  return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
}
function canvasTexture(w, h, draw, aniso) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.redraw = () => { draw(g, w, h); t.needsUpdate = true; };
  return t;
}
function fitText(g, text, max, size, family) {
  do { g.font = `${size}px ${family}`; size -= 2; } while (g.measureText(text).width > max && size > 14);
}

// Shared stage: renderer, lights, pointer, loop that only runs while on screen.
function stage(host, { fov, onFrame, onPointer, onClick, onDrag }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const el = renderer.domElement; el.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y";
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100), ray = new THREE.Raycaster();
  const s = { renderer, scene, camera, el, w: 1, h: 1, mouse: new THREE.Vector2(0, 0), aniso: renderer.capabilities.getMaxAnisotropy(), onResize: null };
  const resize = () => {
    s.w = host.clientWidth || 1; s.h = host.clientHeight || 1;
    renderer.setSize(s.w, s.h, false); camera.aspect = s.w / s.h; s.onResize && s.onResize(); camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(host);
  s.resize = resize;
  s.pick = (list) => { ray.setFromCamera(s.mouse, camera); const hit = ray.intersectObjects(list, false)[0]; return hit ? hit.object : null; };
  const aim = (e) => { const b = el.getBoundingClientRect(); s.mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); };
  let down = null;
  const move = (e) => {
    aim(e);
    if (down && onDrag) { const dx = e.clientX - down.x; if (Math.abs(e.clientX - down.x0) > 8) down.moved = true; if (down.moved) onDrag(dx / s.w); down.x = e.clientX; }
    if (e.pointerType === "mouse" && !(down && down.moved)) onPointer && onPointer(true);
  };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", () => { down = null; onPointer && onPointer(false); });
  el.addEventListener("pointerdown", (e) => { aim(e); down = { x: e.clientX, x0: e.clientX, y0: e.clientY, moved: false }; });
  el.addEventListener("pointercancel", () => { down = null; });
  el.addEventListener("pointerup", (e) => { aim(e); if (down && !down.moved && Math.abs(e.clientY - down.y0) < 10) onClick && onClick(); down = null; });
  let last = 0, raf = 0, seen = false;
  const tick = (now) => { raf = 0; const dt = Math.min((now - last) / 1000, 0.5); last = now; onFrame(dt, now / 1000); renderer.render(scene, camera); if (seen) raf = requestAnimationFrame(tick); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } });
  io.observe(host);
  s.dispose = () => {
    seen = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [o.material].flat()) if (m) { if (m.map) m.map.dispose(); m.dispose(); } });
    renderer.dispose(); el.remove();
  };
  return s;
}
function lights(scene, x, y, z, power, size) {
  scene.add(new THREE.HemisphereLight("#dfe6ff", "#2a1d1a", 1.7));
  const key = new THREE.DirectionalLight("#fff1dc", power);
  key.position.set(x, y, z); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 40 });
  scene.add(key); return key;
}
const paper = (map) => new THREE.MeshLambertMaterial({ map });
const plain = (color) => new THREE.MeshLambertMaterial({ color });
function box(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = m.receiveShadow = true; return m; }

/* 1. Record store: one crate per category. Every title is readable; one click pulls a record out. */
export function recordStore(host, { groups, onOpen, onEnter }) {
  const S = 2, GAP = 0.42, crateW = S + 0.3, pitch = crateW + 0.42;
  const recs = [], proxies = [];
  let hover = null, open = null, focus = 0, mobile = false, camX = 0, dim = 0;
  const st = stage(host, {
    fov: 20,
    onPointer: (inside) => {
      const hit = inside && !open ? st.pick(proxies) : null;
      hover = hit ? hit.userData.rec : null;
    },
    onClick: () => {
      if (open) {
        const hit = st.pick([open.sleeve, open.disc]);
        if (hit) onEnter(open.p); else api.go(null);
        return;
      }
      const hit = st.pick(proxies); if (hit) api.go(hit.userData.rec.p.id);
    },
    onDrag: (dx) => { if (mobile && !open) camX = THREE.MathUtils.clamp(camX - dx * 3.4, 0, (groups.length - 1) * pitch); },
    onFrame: frame,
  });
  const { scene, camera, aniso } = st;
  const key = lights(scene, -4, 9, 7, 2.6, 9);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wood = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#5b3b26"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${i % 3 ? "25,12,6" : "190,130,85"},${0.05 + Math.random() * 0.1})`; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 7, w * 0.6, y - 7, w, y + 3); g.stroke(); }
  }, aniso);
  const woodMat = paper(wood);

  groups.forEach((gr, gi) => {
    const x = gi * pitch, depth = gr.items.length * GAP + 0.55, H = 0.95;
    const label = canvasTexture(768, 300, (g, w, h) => {
      g.drawImage(wood.image, 0, 0, w, h);
      g.fillStyle = gr.color; g.fillRect(70, 70, w - 140, h - 140);
      g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; fitText(g, gr.label, w - 190, 96, SERIF); g.fillText(gr.label, w / 2, h / 2 + 4);
    }, aniso);
    gr.labelTex = label;
    const front = box(crateW, H, 0.09, [woodMat, woodMat, woodMat, woodMat, paper(label), woodMat]);
    front.position.set(x, H / 2, 0.42); scene.add(front);
    for (const side of [-1, 1]) { const m = box(0.09, H, depth, woodMat); m.position.set(x + (side * (crateW - 0.09)) / 2, H / 2, 0.42 - depth / 2); scene.add(m); }
    const back = box(crateW, H, 0.09, woodMat); back.position.set(x, H / 2, 0.42 - depth); scene.add(back);

    gr.items.forEach((p, i) => {
      let img = null;
      const tex = canvasTexture(640, 640, (g, w, h) => {
        g.fillStyle = gr.color; g.fillRect(0, 0, w, h);
        g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(0, 0, w, 3);
        g.fillStyle = INK; g.textBaseline = "middle"; g.textAlign = "left"; fitText(g, p.title, w - 60, 62, SERIF); g.fillText(p.title, 30, 40);
        if (img) g.drawImage(img, 0, 96, w, 360);
        g.font = `24px ${SANS}`; g.fillStyle = INK; g.fillText(gr.label, 30, 592); g.textAlign = "right"; g.fillText(p.year, w - 30, 592);
      }, aniso);
      loadImage(p.thumb).then((im) => { img = im; tex.redraw(); });
      const edge = plain(shade(gr.color, 0.7)), face = paper(tex);
      const pivot = new THREE.Group(), sleeve = box(S, S, 0.035, [edge, edge, edge, edge, face, edge]);
      sleeve.position.y = S / 2; pivot.add(sleeve);
      const disc = makeDisc(gr.color, p, aniso); disc.visible = false; pivot.add(disc); disc.position.set(0, S / 2, -0.03);
      const rest = { x, y: 0.05, z: 0.18 - i * GAP, rx: -0.2 };
      pivot.position.set(rest.x, rest.y, rest.z); pivot.rotation.x = rest.rx; scene.add(pivot);
      const rec = { p, gi, pivot, sleeve, disc, rest, face, lift: 0, out: 0, slide: 0 };
      const proxy = new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      proxy.position.set(rest.x, rest.y + Math.cos(rest.rx) * S / 2, rest.z + Math.sin(rest.rx) * S / 2); proxy.rotation.x = rest.rx; proxy.userData.rec = rec; scene.add(proxy); proxies.push(proxy);
      recs.push(rec);
    });
  });

  const mid = ((groups.length - 1) * pitch) / 2, look = new THREE.Vector3(), dir = new THREE.Vector3();
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: BG, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
  veil.renderOrder = 5; camera.add(veil); scene.add(camera); veil.position.z = -14.2; veil.visible = false;

  st.onResize = () => {
    mobile = st.w < 700;
    const need = mobile ? 3.3 : groups.length * pitch + 0.5;
    const d = need / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    st.dist = Math.max(d, mobile ? 15.5 : 15.5);
  };
  st.resize(); camX = 0; let cx = mobile ? 0 : mid;
  const target = new THREE.Vector3(), e = 0.7;

  function frame(dt, time) {
    cx = damp(cx, mobile ? camX : mid, 6, dt);
    const sway = still || mobile ? 0 : st.mouse.x * 0.35;
    look.set(cx, 0.85, mobile ? -1.2 : -1.5);
    camera.position.set(cx + sway, look.y + Math.sin(e) * st.dist, look.z + Math.cos(e) * st.dist); camera.lookAt(look); camera.updateMatrixWorld();
    dim = damp(dim, open ? 0.88 : 0, 7, dt); veil.material.opacity = dim; veil.visible = dim > 0.01;
    st.el.style.cursor = hover || open ? "pointer" : "";
    // where an opened record floats: in front of the camera
    camera.getWorldDirection(dir);
    const od = mobile ? 13 : 7.6;
    for (const r of recs) {
      const isOpen = r === open;
      r.lift = damp(r.lift, r === hover && !open ? 1 : 0, 11, dt);
      r.out = damp(r.out, isOpen ? 1 : 0, isOpen ? 5 : 7, dt);
      r.slide = damp(r.slide, isOpen && r.out > 0.75 ? 1 : 0, 5, dt);
      const k = r.out, up = Math.sin(Math.min(1, k) * Math.PI) * 1.1;
      target.copy(camera.position).addScaledVector(dir, od);
      const right = mobile ? 0 : -0.85, half = S / 2;
      const ox = target.x + right - (mobile ? 0.22 : 0), oy = target.y - Math.cos(e) * half + (mobile ? 0.5 : 0.12), oz = target.z + Math.sin(e) * half;
      r.pivot.position.set(THREE.MathUtils.lerp(r.rest.x, ox, k), THREE.MathUtils.lerp(r.rest.y + r.lift * 1.02, oy, k) + up, THREE.MathUtils.lerp(r.rest.z, oz, k));
      r.pivot.rotation.x = THREE.MathUtils.lerp(r.rest.rx, -e, k);
      r.pivot.rotation.y = k * (still || mobile ? 0 : st.mouse.x * 0.22);
      const front = k > 0.02;
      r.sleeve.renderOrder = front ? 7 : 0; r.disc.renderOrder = 6;
      if (front !== r.front) { r.front = front; for (const m of [...r.sleeve.material, ...r.disc.userData.mats]) { m.transparent = front; m.needsUpdate = true; } r.disc.traverse((o) => { o.renderOrder = 6 + (o.userData.o || 0); }); r.sleeve.renderOrder = front ? 7 : 0; r.sleeve.castShadow = !front; }
      r.disc.visible = r.slide > 0.01; r.disc.position.x = r.slide * (mobile ? 0.5 : 1.12);
      if (r.disc.visible && !still) r.disc.userData.spin.rotation.z = -time * 3.45;
    }
  }
  const api = {
    go(id) { open = recs.find((r) => r.p.id === id) || null; hover = null; if (open && mobile) camX = open.rest.x; onOpen(open ? open.p : null); },
    group(i) { api.go(null); camX = i * pitch; const r = recs.find((x) => x.gi === i); if (!mobile) { hover = r; setTimeout(() => { if (hover === r) hover = null; }, 900); } },
    dispose: st.dispose,
    redraw() { recs.forEach((r) => r.face.map.redraw()); groups.forEach((g) => g.labelTex.redraw()); },
    get mobile() { return mobile; },
  };
  return api;
}
function makeDisc(color, p, aniso) {
  const g = new THREE.Group(), R = 0.95;
  const grooves = canvasTexture(1024, 1024, (c, w) => {
    const m = w / 2; c.fillStyle = "#0b0b0d"; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill();
    for (let r = m * 0.37; r < m * 0.97; r += 2.6) { c.strokeStyle = `rgba(255,255,255,${0.02 + Math.random() * 0.07})`; c.lineWidth = 1; c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); }
    c.fillStyle = color; c.beginPath(); c.arc(m, m, m * 0.33, 0, 7); c.fill();
    c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle"; fitText(c, p.title, m * 0.52, 52, SERIF); c.fillText(p.title, m, m - 66);
    c.font = `22px ${SANS}`; c.fillText(p.year, m, m + 74);
    c.fillStyle = "#050608"; c.beginPath(); c.arc(m, m, 13, 0, 7); c.fill();
  }, aniso);
  const spin = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshLambertMaterial({ map: grooves }));
  // light that stays put while the record turns
  const shine = canvasTexture(512, 512, (c, w) => {
    const m = w / 2, grad = c.createConicGradient(0.6, m, m), a = "rgba(255,255,255,0)", b = "rgba(255,255,255,.34)";
    [[0, a], [0.08, b], [0.16, a], [0.5, a], [0.58, b], [0.66, a], [1, a]].forEach(([o, v]) => grad.addColorStop(o, v));
    c.fillStyle = grad; c.beginPath(); c.arc(m, m, m * 0.98, 0, 7); c.arc(m, m, m * 0.34, 0, 7, true); c.fill();
  }, aniso);
  const gloss = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshBasicMaterial({ map: shine, transparent: true, depthWrite: false }));
  gloss.position.z = 0.004; gloss.userData.o = 0.5;
  g.add(spin, gloss); g.userData = { spin, mats: [spin.material] };
  return g;
}

/* 2. The shelf: 26 spines, all readable. Click one and it slides out, turns and shows its cover. */
export function shelf(host, { groups, onOpen, onEnter, start }) {
  const W = 0.25, H = 1.36, D = 2.42, SPLIT = 0.16;
  const books = [], proxies = [];
  let hover = null, open = null, mobile = false, pan = 0, px = 0;
  const st = stage(host, {
    fov: 24,
    onPointer: (inside) => { const hit = inside ? st.pick([...proxies, ...(open ? [open.mesh] : [])]) : null; hover = hit ? hit.userData.b : null; },
    onClick: () => {
      const hit = st.pick([...(open ? [open.mesh] : []), ...proxies]); if (!hit) return;
      const b = hit.userData.b; if (b === open) onEnter(b.p); else api.go(b.p.id);
    },
    onDrag: (dx) => { if (mobile) pan = clampPan(pan + dx * st.viewW); },
    onFrame: frame,
  });
  const { scene, camera, aniso } = st;
  lights(scene, -3, 6, 8, 2.4, 6);
  const rack = new THREE.Group(); scene.add(rack);
  let x = 0;
  groups.forEach((gr, gi) => {
    if (gi) x += SPLIT; gr.x0 = x;
    gr.items.forEach((p, i) => {
      const tone = shade(gr.color, 0.86 + ((i * 37) % 5) * 0.07);
      const spine = canvasTexture(150, 816, (g, w, h) => {
        g.fillStyle = tone; g.fillRect(0, 0, w, h);
        const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, "rgba(255,255,255,.22)"); e.addColorStop(0.12, "rgba(255,255,255,0)"); e.addColorStop(0.86, "rgba(0,0,0,0)"); e.addColorStop(1, "rgba(0,0,0,.35)");
        g.fillStyle = e; g.fillRect(0, 0, w, h);
        g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.fillStyle = INK; g.textAlign = "left"; g.textBaseline = "middle"; fitText(g, p.title, h - 110, 92, SERIF); g.fillText(p.title, -h / 2 + 50, 2); g.restore();
      }, aniso);
      let img = null;
      const cover = canvasTexture(1280, 720, (g, w, h) => { g.fillStyle = tone; g.fillRect(0, 0, w, h); if (img) g.drawImage(img, 0, 0, w, h); }, aniso);
      loadImage(p.thumb).then((im) => { img = im; cover.redraw(); });
      const side = plain(tone), pages = plain("#d9cfba");
      const mesh = box(W * 0.95, H, D, [paper(cover), side, pages, pages, paper(spine), pages]);
      const b = { p, gi, mesh, spine, x: x + W / 2, t: 0, lift: 0 }; mesh.userData.b = b;
      const proxy = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); proxy.position.set(b.x, 0, D / 2 + 0.01); proxy.userData.b = b;
      rack.add(mesh, proxy); books.push(b); proxies.push(proxy); x += W;
    });
  });
  const total = x;
  const board = box(total + 0.5, 0.1, D + 0.35, plain("#2b1c14")); board.position.set(total / 2, -H / 2 - 0.05, 0); rack.add(board);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), new THREE.ShadowMaterial({ opacity: 0.5 })); backWall.position.z = -D / 2 - 0.05; backWall.receiveShadow = true; scene.add(backWall);

  const clampPan = (v) => THREE.MathUtils.clamp(v, st.viewW / 2 - total - 0.2, -st.viewW / 2 + 0.2);
  st.onResize = () => {
    mobile = st.w < 700;
    const wantW = mobile ? 3.1 : total + 0.7, tan = Math.tan((camera.fov * Math.PI) / 360);
    st.dist = Math.max(wantW / (2 * tan * camera.aspect), 3.75 / (2 * tan));
    st.viewW = st.dist * 2 * tan * camera.aspect; if (mobile) pan = clampPan(pan);
  };
  st.resize();
  function frame(dt) {
    px = damp(px, mobile ? pan : -total / 2, 8, dt); rack.position.set(px, -0.92, 0);
    const mx = still || mobile ? 0 : st.mouse.x, my = still || mobile ? 0 : st.mouse.y;
    camera.position.set(mx * 0.45, 0.35 + my * 0.2, D / 2 + st.dist); camera.lookAt(0, 0.12, D / 2);
    st.el.style.cursor = hover ? "pointer" : "";
    for (const b of books) {
      const isOpen = b === open; b.lift = damp(b.lift, b === hover && !isOpen ? 1 : 0, 12, dt);
      b.t = still ? +isOpen : THREE.MathUtils.clamp(b.t + (isOpen ? dt / 0.95 : -dt / 0.7), 0, 1);
      const ease = (a, z) => THREE.MathUtils.smootherstep(b.t, a, z);
      const out = ease(0, 0.42), turn = ease(0.3, 0.95), rise = ease(0.25, 1);
      const cx = -rack.position.x;
      b.mesh.position.set(THREE.MathUtils.lerp(b.x, cx, rise), THREE.MathUtils.lerp(0, 1.665, rise), out * (D + 0.25) + b.lift * 0.22);
      b.mesh.castShadow = b.t < 0.3;
      b.mesh.rotation.set(b.lift * 0.03, turn * (-Math.PI / 2 + 0.2 + mx * 0.2), 0);
    }
  }
  const api = {
    go(id) { open = books.find((b) => b.p.id === id) || null; if (open && mobile) pan = clampPan(-open.x); onOpen(open ? open.p : null); },
    group(i) { api.go(groups[i].items[0].id); },
    dispose: st.dispose, redraw() { books.forEach((b) => b.spine.redraw()); },
  };
  api.go(start);
  return api;
}

/* 3. Fly-through: scrolling moves the camera between the light beams, past every project. */
export function flight(host, { groups, onOpen, onEnter, progress }) {
  const GAPZ = 3.1, cards = []; let hover = null, near = null, cam = 0, mobile = false;
  const st = stage(host, {
    fov: 42,
    onPointer: (inside) => { const hit = inside ? st.pick(cards.map((c) => c.mesh)) : null; hover = hit ? hit.userData.c : null; },
    onClick: () => { const hit = st.pick(cards.map((c) => c.mesh)); if (hit) { const c = hit.userData.c; if (c === near) onEnter(c.p); else api.go(c.p.id); } },
    onFrame: frame,
  });
  const { scene, camera, aniso } = st; scene.fog = new THREE.Fog(BG, 6, 17);
  lights(scene, 2, 5, 8, 0.4, 4);
  const beamTex = canvasTexture(256, 512, (g, w, h) => {
    const a = g.createLinearGradient(0, 0, w, 0); a.addColorStop(0, "#000"); a.addColorStop(0.06, "#fff"); a.addColorStop(1, "#000"); g.fillStyle = a; g.fillRect(0, 0, w, h);
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "rgba(0,0,0,1)"); v.addColorStop(0.35, "rgba(0,0,0,0)"); v.addColorStop(0.7, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,1)"); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }, aniso);
  let n = 0;
  groups.forEach((gr) => {
    gr.first = n;
    gr.items.forEach((p) => {
      const i = n++, side = i % 2 ? 1 : -1, z = -i * GAPZ;
      const t = new THREE.TextureLoader().load(p.thumb); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      const edge = new THREE.MeshBasicMaterial({ color: gr.color }), face = new THREE.MeshBasicMaterial({ map: t });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4625, 0.09), [edge, edge, edge, edge, face, edge]);
      const c = { p, i, side, z, mesh, h: 0 }; mesh.userData.c = c; scene.add(mesh); cards.push(c);
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5 + ((i * 7) % 4) * 0.4, 9), new THREE.MeshBasicMaterial({ map: beamTex, color: gr.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.position.set(s * (3.5 + ((i * 5) % 3) * 0.6), 0.6, z - 1.2); m.rotation.y = -s * 0.5; scene.add(m);
      }
    });
  });
  st.onResize = () => { mobile = st.w < 700; camera.fov = mobile ? 58 : 42; };
  st.resize();
  const back = 3.7;
  function frame(dt) {
    cam = damp(cam, progress() * (n - 1), 5, dt);
    const mx = still || mobile ? 0 : st.mouse.x, my = still || mobile ? 0 : st.mouse.y;
    // sway towards the side of the nearest card
    const lean = Math.cos(cam * Math.PI) * -1, spread = mobile ? 0.12 : 1.3;
    camera.position.set(lean * spread * 0.55 + mx * 0.2, my * 0.12, -cam * GAPZ + back + (mobile ? 1.2 : 0));
    camera.rotation.set(0, -lean * (mobile ? 0 : 0.05), lean * (mobile ? 0 : 0.012));
    const now = cards[Math.max(0, Math.min(n - 1, Math.round(cam + 0.25)))];
    if (now !== near) { near = now; onOpen(near.p); }
    st.el.style.cursor = hover ? "pointer" : "";
    for (const c of cards) {
      const d = c.i - cam; c.h = damp(c.h, c === hover ? 1 : 0, 9, dt); c.mesh.visible = d > -1.2 && d < 5.5;
      const past = Math.max(0, -d);
      c.mesh.position.set(c.side * (spread + past * 4.5 + Math.max(0, d) * (mobile ? 0.25 : 0.12)), mobile ? 0.35 : 0, c.z + c.h * 0.15);
      c.mesh.rotation.y = -c.side * (0.12 + Math.min(1, Math.abs(d)) * 0.38) + mx * 0.05;
    }
  }
  const api = { go(id) { api.scrollTo(cards.find((c) => c.p.id === id).i / (n - 1)); }, group(i) { api.scrollTo(groups[i].first / (n - 1)); }, scrollTo() {}, dispose: st.dispose, redraw() {} };
  return api;
}
