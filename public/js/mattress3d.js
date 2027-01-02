// Draws one mattress at a time with Three.js. Units are metres. Shapes are built in code, so there is
// nothing to download besides the library. Frames are drawn only while something is moving.
import * as T from './vendor/three.module.min.js';
import { FEEL, calm, depthOf, spring } from './feel.js';

const LENGTH = 2, BALL = 0.15, START = -0.62;
// Example thicknesses, top to bottom, as shares of the height. The real ones are not stated.
const HEIGHT = { springs: 0.25, foam: 0.18, latex: 0.22 };
const SHARE = { springs: [[0.8, 1], [0.66, 0.79], [0.09, 0.65], [0, 0.08]], foam: [[0.76, 1], [0.1, 0.75], [0, 0.09]], latex: [[0.78, 1], [0.1, 0.77], [0, 0.09]] };

// ---- surfaces ----
function texture(size, metres, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.setScalar(1 / metres); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speckle = (n, tones, r) => (g, s) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) { const x = rnd() * s, y = rnd() * s, q = r * (0.4 + rnd()); g.fillStyle = tones[i % tones.length]; for (const dx of [-s, 0, s]) for (const dy of [-s, 0, s]) { g.beginPath(); g.arc(x + dx, y + dy, q, 0, 7); g.fill(); } }
};
const holes = (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.fillStyle = '#b39f6c'; g.beginPath(); g.arc(x * s, y * s, s * 0.085, 0, 7); g.fill(); g.fillStyle = '#8f7d50'; g.beginPath(); g.arc(x * s, (y - 0.012) * s, s * 0.06, 0, 7); g.fill(); } };

// Bends every surface around the pressed point. The base stays flat and the top moves most.
function bend(material, u) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uPress; uniform float uSpread, uTall; varying float vDip;
        vec3 restAt(vec3 p) {
          #ifdef USE_INSTANCING
            return (instanceMatrix * vec4(p, 1.)).xyz;
          #else
            return p;
          #endif
        }
        float dip(vec3 q) { vec2 d = q.xz - uPress.xy; return uPress.z * exp(-dot(d, d) / (2. * uSpread * uSpread)) * clamp(q.y / uTall, 0., 1.); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { vec3 q = restAt(position); objectNormal = normalize(objectNormal + vec3(-1., 0., -1.) * vec3(q.x - uPress.x, 0., q.z - uPress.y) * dip(q) / (uSpread * uSpread) * max(objectNormal.y, 0.)); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float d = dip(restAt(position)); transformed.y -= d; vDip = d; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDip;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1. - vDip * 3.2;');
  };
  return material;
}

// ---- shapes ----
const QUILT = {
  diamond: (x, z) => Math.abs(Math.sin(((x + z * 0.8) * Math.PI) / 0.26) * Math.sin(((x - z * 0.8) * Math.PI) / 0.26)),
  stripe: (x, z) => Math.abs(Math.sin((z * Math.PI) / 0.14)),
  square: (x, z) => Math.abs(Math.sin((x * Math.PI) / 0.2) * Math.sin((z * Math.PI) / 0.2)),
};
/** A slab from y0 to y1 with rounded corners (R seen from above, r along the edges). */
function slab(w, l, y0, y1, R, r, quilt) {
  const h = y1 - y0, fine = quilt ? [112, 8, 160] : [44, 5, 60], g = new T.BoxGeometry(w, h, l, ...fine), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  r = Math.min(r, h / 2 - 1e-4);
  const a = new T.Vector3(), q = new T.Vector3(), d = new T.Vector3();
  const puff = quilt && ((x, z) => 0.016 * QUILT[quilt](x, z) ** 0.5);
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i);
    const flat = [n.getX(i), n.getY(i)];
    q.set(T.MathUtils.clamp(a.x, R - w / 2, w / 2 - R), T.MathUtils.clamp(a.y, r - h / 2, h / 2 - r), T.MathUtils.clamp(a.z, R - l / 2, l / 2 - R));
    d.set((a.x - q.x) / R, (a.y - q.y) / r, (a.z - q.z) / R).normalize();
    a.set(q.x + d.x * R, q.y + d.y * r, q.z + d.z * R);
    d.set(d.x / R, d.y / r, d.z / R).normalize();
    if (puff && d.y > 0) {
      const e = 0.006, up = d.y ** 2;
      a.y += puff(a.x, a.z) * up;
      d.x -= ((puff(a.x + e, a.z) - puff(a.x - e, a.z)) / (2 * e)) * up; d.z -= ((puff(a.x, a.z + e) - puff(a.x, a.z - e)) / (2 * e)) * up; d.normalize();
    }
    p.setXYZ(i, a.x, a.y + (y0 + y1) / 2, a.z); n.setXYZ(i, d.x, d.y, d.z);
    if (Math.abs(flat[1]) > 0.5) uv.setXY(i, a.x, a.z); else uv.setXY(i, Math.abs(flat[0]) > 0.5 ? a.z : a.x, a.y);
  }
  return g;
}
function piping(w, l, y, R) {
  const s = new T.Path(), x = w / 2, z = l / 2;
  s.moveTo(-x + R, -z); s.lineTo(x - R, -z); s.absarc(x - R, -z + R, R, -Math.PI / 2, 0); s.lineTo(x, z - R); s.absarc(x - R, z - R, R, 0, Math.PI / 2); s.lineTo(-x + R, z); s.absarc(-x + R, z - R, R, Math.PI / 2, Math.PI); s.lineTo(-x, -z + R); s.absarc(-x + R, -z + R, R, Math.PI, Math.PI * 1.5);
  const pts = s.getSpacedPoints(180).slice(0, -1).map((v) => new T.Vector3(v.x, y, v.y));
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 260, 0.0055, 6, true);
}
class Helix extends T.Curve {
  constructor(r, y0, y1) { super(); Object.assign(this, { r, y0, y1 }); }
  getPoint(t, v = new T.Vector3()) { const a = t * Math.PI * 2 * 5.5, r = this.r * (0.8 + 0.2 * Math.sin(Math.PI * t)); return v.set(Math.cos(a) * r, this.y0 + (this.y1 - this.y0) * t, Math.sin(a) * r); }
}

function build(model, cm, shared) {
  const w = cm / 100, H = HEIGHT[model.core], feel = FEEL[model.core];
  const u = { uPress: { value: new T.Vector3() }, uSpread: { value: feel.spread }, uTall: { value: H } };
  const group = new T.Group(), layers = [], trash = [];
  const mat = (o, Kind = T.MeshStandardMaterial) => { const m = bend(new Kind({ roughness: 0.92, ...o }), u); trash.push(m); return m; };
  const shadow = bend(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), u); trash.push(shadow);
  const mesh = (geo, material, parent) => { const m = new T.Mesh(geo, material); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = shadow; trash.push(geo); parent.add(m); return m; };
  const band = (i) => SHARE[model.core][i].map((k) => k * H);

  model.layers.forEach((info, i) => {
    const part = new T.Group(), [y0, y1] = band(i); part.userData = { i, y: (y0 + y1) / 2 };
    const W = w - 0.03, L = LENGTH - 0.03;
    if (info.key === 'cover') { mesh(slab(w, LENGTH, y0, y1, 0.075, 0.03, model.quilt), mat({ color: model.look.cover, map: shared.knit }), part); mesh(piping(w + 0.004, LENGTH + 0.004, y0 + 0.008, 0.077), mat({ color: model.look.piping }), part); }
    else if (info.key === 'comfort') mesh(slab(W, L, y0, y1, 0.06, 0.012), mat({ color: '#f6eee0', map: shared.foam }), part);
    else if (info.key === 'base') { mesh(slab(w, LENGTH, y0, y1, 0.075, 0.008), mat({ color: model.look.border, map: shared.weave }), part); mesh(piping(w + 0.004, LENGTH + 0.004, y1 - 0.004, 0.077), mat({ color: model.look.piping }), part); }
    else if (model.core === 'springs') {
      const nx = Math.round(W / 0.112), nz = Math.round(L / 0.112), gx = W / nx, gz = L / nz, r = Math.min(gx, gz) / 2;
      const coil = new T.TubeGeometry(new Helix(r * 0.78, y0 + 0.008, y1 - 0.008), 66, 0.0034, 4), pocket = new T.CylinderGeometry(r * 0.97, r * 0.97, y1 - y0, 14, 1, false); pocket.translate(0, (y0 + y1) / 2, 0); trash.push(coil, pocket);
      const at = new T.Matrix4();
      const many = (geo, m, cast) => { const q = new T.InstancedMesh(geo, m, nx * nz); let k = 0; for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) q.setMatrixAt(k++, at.makeTranslation((a + 0.5) * gx - W / 2, 0, (b + 0.5) * gz - L / 2)); q.castShadow = cast; q.receiveShadow = true; q.customDepthMaterial = shadow; part.add(q); trash.push(q); };
      many(coil, mat({ color: '#8c8379', metalness: 0.75, roughness: 0.35 }), true);
      const cloth = mat({ color: '#fffaf0', transparent: true, opacity: 0.34, depthWrite: false }); cloth.userData.base = 0.34; many(pocket, cloth, false);
    } else mesh(slab(W, L, y0, y1, 0.06, 0.014), mat(model.core === 'latex' ? { color: '#f7edd2', map: shared.holes } : { color: '#f3eadb', map: shared.foam }), part);
    // An invisible box is quicker and easier to tap than the real shapes.
    const hit = new T.Mesh(new T.BoxGeometry(w, Math.max(y1 - y0, 0.05), LENGTH), shared.none); hit.position.y = (y0 + y1) / 2; hit.userData.i = i; part.add(hit); trash.push(hit.geometry);
    part.userData.hit = hit; layers.push(part); group.add(part);
  });
  // The fabric around the sides. It fades when the layers open.
  const side = mesh(slab(w, LENGTH, 0.03 * H, SHARE[model.core][0][0] * H + 0.012, 0.075, 0.006), mat({ color: model.look.border, map: shared.weave, transparent: true }), group);
  const floor = new T.Mesh(new T.PlaneGeometry(w * 1.75, LENGTH * 1.5), shared.blob); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; trash.push(floor.geometry); group.add(floor);
  return { model, cm, group, layers, side, u, H, feel, fades: layers.map(() => 1), slide: layers.map(() => 0), free: () => trash.forEach((x) => x.dispose()) };
}

export function createView(canvas, models, { tabs, onPick }) {
  const stage = canvas.parentElement;
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(27, 1, 0.1, 40);
  scene.add(new T.HemisphereLight('#ffffff', '#ddd6cc', 1.55));
  const sun = new T.DirectionalLight('#fff8ee', 1.75); sun.position.set(-3, 2.5, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.012; sun.shadow.bias = -0.0004;
  Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 8 }); scene.add(sun);
  const rim = new T.DirectionalLight('#ffffff', 0.35); rim.position.set(3, 1.6, -2); scene.add(rim);

  const shared = {
    knit: texture(128, 0.06, speckle(500, ['#f4f1ea', '#faf8f4'], 2)), weave: texture(256, 0.12, speckle(900, ['#eee7dc', '#dcd2c2', '#f8f4ee'], 4)),
    foam: texture(256, 0.16, speckle(700, ['#efe4d2', '#e0d0b8', '#f8f1e6'], 3)), holes: texture(128, 0.09, holes), none: new T.MeshBasicMaterial({ visible: false }),
  };
  const soft = document.createElement('canvas'); soft.width = soft.height = 128; { const g = soft.getContext('2d'), r = g.createRadialGradient(64, 64, 18, 64, 64, 64); r.addColorStop(0, 'rgba(70,48,30,.42)'); r.addColorStop(0.55, 'rgba(70,48,30,.2)'); r.addColorStop(1, 'rgba(70,48,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  shared.blob = new T.MeshBasicMaterial({ map: new T.CanvasTexture(soft), transparent: true, depthWrite: false });
  const ball = new T.Mesh(new T.SphereGeometry(BALL, 40, 28), new T.MeshStandardMaterial({ color: '#5c3d2b', roughness: 0.5, transparent: true })); ball.castShadow = true;

  // Where things are, and where they are heading.
  const s = { turn: START, open: 0, lift: 1, drop: { x: 0, v: 0 }, press: { x: 0, v: 0 }, enter: 0, width: 1, back: 0 };
  const to = { turn: START, open: 0, held: false, layer: -1 };
  let now = null, old = null, dir = 0, point = [0, 0], frame = 0, last = 0, dead = false;
  const cache = new Map();
  const get = (i, cm) => { const k = `${i}-${cm}`; if (!cache.has(k)) cache.set(k, build(models[i], cm, shared)); return cache.get(k); };

  const wake = () => { if (!frame && !dead) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const glide = (from, target, speed, dt) => (calm.matches || Math.abs(target - from) < 5e-4 ? target : from + (target - from) * (1 - Math.exp(-speed * dt)));

  function pose(m, x) {
    const gap = 0.17 * s.open * s.lift;
    m.group.position.x = x; m.group.rotation.y = s.turn; m.group.scale.x = s.width;
    m.u.uPress.value.set(point[0], point[1], m === now ? depthOf(m.model.firmness) * s.press.x : 0);
    m.side.material.opacity = Math.max(0, 1 - s.open * 2.5); m.side.visible = m.side.material.opacity > 0.01; m.side.castShadow = s.open < 0.2;
    const n = m.layers.length;
    m.layers.forEach((part, i) => {
      part.position.y = (n - 1 - i) * gap; part.position.z = m.slide[i] * 0.3;
      // While pressing an open mattress the top layers turn glassy, so the core can be seen giving way.
      const glass = part.userData.i < m.model.layers.findIndex((l) => l.confirmed) ? (1 - s.lift) * s.open : 0, o = m.fades[i] * (1 - 0.72 * glass);
      part.traverse((c) => { if (!c.isMesh || c === part.userData.hit) return; const b = c.material.userData.base || 1, a = b * o; const clear = a < 0.995; if (c.material.transparent !== clear) { c.material.transparent = clear; c.material.needsUpdate = true; } c.material.opacity = a; c.castShadow = o > 0.6 && b === 1; });
    });
  }

  function tick(t) {
    frame = 0;
    if (!canvas.isConnected) return free();
    const dt = Math.min(0.033, Math.max(0.001, (t - last) / 1000)); last = t;
    const before = [s.turn, s.open, s.lift, s.enter, s.width, s.back, ...now.fades, ...now.slide].join();
    s.turn = glide(s.turn, to.turn, 7, dt); s.open = glide(s.open, to.open, 6, dt); s.lift = glide(s.lift, to.held ? 0 : 1, to.held ? 9 : 5, dt); s.enter = glide(s.enter, 0, 6, dt); s.width = glide(s.width, 1, 8, dt); s.back = glide(s.back, to.open, 5, dt);
    now.fades.forEach((f, i) => { now.fades[i] = glide(f, to.layer < 0 || to.layer === i ? 1 : 0.42, 9, dt); now.slide[i] = glide(now.slide[i], to.layer === i ? 1 : 0, 8, dt); });
    const a = spring(s.drop, to.held ? 1 : 0, { pull: 130, drag: 23 }, dt), ready = to.held && s.drop.x > 0.95 && (to.open === 0 || s.lift < 0.06);
    const b = spring(s.press, ready ? 1 : 0, now.feel, dt);

    pose(now, s.enter * dir * 3.4 - (camera.aspect > 1.1 ? 0.22 * s.back : 0));
    if (old) { pose(old, (s.enter - 1) * dir * 3.4); if (!s.enter) { scene.remove(old.group); old = null; } }
    ball.visible = s.drop.x > 0.01; ball.material.opacity = Math.min(1, s.drop.x * 1.6);
    now.group.add(ball); ball.position.set(point[0], now.H + (now.layers.length - 1) * 0.17 * s.open * s.lift + BALL + 0.006 + (1 - s.drop.x) * 0.34 - depthOf(now.model.firmness) * Math.max(0, s.press.x), point[1]);

    // Keep the whole mattress in the picture, whatever the shape of the screen.
    const tall = (now.layers.length - 1) * 0.17 * s.back, half = Math.tan((camera.fov * Math.PI) / 360);
    const far = Math.max((1.3 + 0.3 * s.back) / (half * camera.aspect), (0.82 + tall * 0.75) / half), y = now.H / 2 + tall / 2;
    camera.position.set(0, y + far * (0.5 - 0.2 * s.back), far * (0.9 + 0.04 * s.back)); camera.lookAt(0, y, 0);
    gl.render(scene, camera); if (to.open) labels();

    const after = [s.turn, s.open, s.lift, s.enter, s.width, s.back, ...now.fades, ...now.slide].join();
    if (before !== after || a || b || old || (to.held && s.press.x < 0.99)) frame = requestAnimationFrame(tick);
  }

  // Each layer's button sits level with its layer, and never on top of another button.
  const spot = new T.Vector3();
  function labels() {
    const h = stage.clientHeight, step = 46, ys = now.layers.map((p) => { spot.set(0, p.userData.y + p.position.y, 0).applyMatrix4(now.group.matrixWorld).project(camera); return (0.5 - spot.y / 2) * h; });
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + step);
    const over = Math.max(0, ys.at(-1) - (h - 34));
    [...tabs.children].forEach((b, i) => { b.style.top = `${Math.max(28 + i * step, ys[i] - over)}px`; });
  }

  // ---- pointer: drag turns, a tap presses there or picks a layer ----
  const ray = new T.Raycaster(), cursor = new T.Vector2();
  const hitAt = (e) => { const r = canvas.getBoundingClientRect(); cursor.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(cursor, camera); return ray.intersectObjects(now.layers.map((l) => l.userData.hit))[0]; };
  let drag = null, timer = 0;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, turn: to.turn, far: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) { if (e.pointerType === 'mouse') canvas.style.cursor = hitAt(e) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - drag.x; if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.far = true;
    if (drag.far) { canvas.style.cursor = 'grabbing'; to.turn = s.turn = drag.turn + dx * 0.009; wake(); }
  });
  canvas.addEventListener('pointerup', (e) => {
    const tap = drag && !drag.far; drag = null; canvas.style.cursor = ''; if (!tap) return;
    const hit = hitAt(e); if (!hit) return;
    if (to.open) return onPick(hit.object.userData.i);
    const p = now.group.worldToLocal(hit.point.clone()), w = now.cm / 200 - 0.2;
    press(true, [T.MathUtils.clamp(p.x, -w, w), T.MathUtils.clamp(p.z, -0.8, 0.8)]); clearTimeout(timer); timer = setTimeout(() => press(false), 950);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); turn(d); } });

  const turn = (d) => { to.turn += (d * Math.PI) / 4; wake(); };
  function press(on, where = [0, 0]) { clearTimeout(timer); if (on) point = where; to.held = on; wake(); }
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (now) wake(); };
  const watch = new ResizeObserver(size); watch.observe(stage); size();

  function free() { dead = true; watch.disconnect(); cache.forEach((m) => m.free()); gl.dispose(); gl.forceContextLoss(); }

  return {
    turn, press,
    show(i, cm, d) {
      if (old) scene.remove(old.group);
      old = d && now ? now : null; if (now && !old) scene.remove(now.group);
      now = get(i, cm); dir = d; s.enter = d && !calm.matches ? 1 : 0; s.press = { x: 0, v: 0 }; to.held = false; to.layer = -1; s.width = 1; now.fades.fill(1); now.slide.fill(0);
      if (old === now) old = null;
      scene.add(now.group); wake();
    },
    resize(cm) { if (!now || now.cm === cm) return; const was = now, i = models.indexOf(now.model); scene.remove(was.group); if (old) { scene.remove(old.group); old = null; } now = get(i, cm); now.fades = [...was.fades]; now.slide = [...was.slide]; s.width = was.cm / cm; scene.add(now.group); wake(); },
    open(on) { to.open = on ? 1 : 0; wake(); },
    select(i) { to.layer = i; if (now) wake(); },
    reset() { s.turn = Math.atan2(Math.sin(s.turn), Math.cos(s.turn)); to.turn = START; to.layer = -1; point = [0, 0]; press(false); },
  };
}
