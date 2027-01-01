// ミラジーノ（L700S）の3Dモデル＋スクロール連動カメラ
// 寸法（全長3.395 × 全幅1.475 × 全高1.425m）と実車の動画をもとに組み、
// 「AIに3Dを頼むときの言葉」①〜⑫を車向けに置き換えて足している。
// ?fx=0〜12 で何番まで足した状態かを切り替えられる（確認用）。?p=0〜1 でスクロール位置を固定。
// 座標：x＝前後（前が＋）、y＝上、z＝左右。単位はm。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Q = new URLSearchParams(location.search);
const FX = Q.has('fx') ? +Q.get('fx') : 12;
const FIXP = Q.has('p') ? +Q.get('p') : null;

const root = document.getElementById('car3d');
const stage = root.querySelector('.c3-stage');
const canvas = root.querySelector('canvas');
const steps = [...root.querySelectorAll('.c3-step')];
const call = root.querySelector('.c3-call');
const callLine = call.querySelector('polyline');
const callDot = call.querySelector('circle');
const callLabel = root.querySelector('.c3-label');
const MOBILE = matchMedia('(max-width:820px)').matches;
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { root.classList.add('c3-nogl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
// 背景と霧の色：仕上げ（トーンマッピング）を通ったあとにページの背景色になるよう逆算する
const pageBg = new THREE.Color();
const bgColor = new THREE.Color(), fogColor = new THREE.Color();
const rrt = v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
const invAces = t => { let lo = 0, hi = 64; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (rrt(m / 0.6) < t ? lo = m : hi = m); } return lo; };
function syncBg(post) {
  pageBg.set(getComputedStyle(document.body).backgroundColor || '#fff'); // 線形の色になる
  fogColor.setRGB(invAces(pageBg.r), invAces(pageBg.g), invAces(pageBg.b));
  bgColor.copy(post ? fogColor : pageBg);
}
scene.background = bgColor;
const pmrem = new THREE.PMREMGenerator(renderer);
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 80);

// ---------- 小さな道具 ----------
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// ---------- 材質 ----------
const SEG = FX >= 1 ? 2 : 1; // ①サブディビジョン：分割を増やして角をなめらかに
const paint = new THREE.MeshPhysicalMaterial({ color: 0x6a7078, metalness: 0.5, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.45 }); // 実車：青みのあるスレートグレー（クリアが弱って少しつや消し）
const stripe = new THREE.MeshPhysicalMaterial({ color: 0xecebe6, roughness: 0.45, clearcoat: 0.4 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, metalness: 1, roughness: 0.1 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x17221f, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.88, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
const rubber = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.88 });
const blackTrim = new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.7 });
const alloy = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 0.92, roughness: 0.25 });
const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 0.3, roughness: 0.04, clearcoat: 1 });
const amber = new THREE.MeshPhysicalMaterial({ color: 0xff9a1f, emissive: 0x6a3000, emissiveIntensity: 0.3, roughness: 0.15, clearcoat: 1 });
const redLamp = new THREE.MeshPhysicalMaterial({ color: 0xd3202a, emissive: 0x4a0406, emissiveIntensity: 0.35, roughness: 0.15, clearcoat: 1 });
const plate = new THREE.MeshStandardMaterial({ color: 0xf3d23a, roughness: 0.5 });
const leather = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.62 });
const dash = new THREE.MeshStandardMaterial({ color: 0x2b2a29, roughness: 0.8 });
const screenMat = new THREE.MeshStandardMaterial({ color: 0x0b1a2a, emissive: 0x3f8cff, emissiveIntensity: 0.6, roughness: 0.2 });
const engineMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.6, roughness: 0.45 });

// ③アルベドマップ：色ともよう（塗装の粒・シートの革の粒、屋根のクリアはがれ）
if (FX >= 3) {
  const flakes = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    const img = x.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const v = 236 + rnd() * 19; d[i] = d[i + 1] = v; d[i + 2] = v + 2; }
    x.putImageData(img, 0, 0);
  });
  flakes.wrapS = flakes.wrapT = THREE.RepeatWrapping; flakes.repeat.set(3, 3);
  paint.map = flakes;
  const lea = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { x.fillStyle = `rgba(80,55,35,${rnd() * 0.08})`; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  });
  lea.wrapS = lea.wrapT = THREE.RepeatWrapping; leather.map = lea;
}
// ④（毛のかわり）タイヤの溝：円周方向の凹凸
if (FX >= 4) {
  const tread = canvasTex(64, 256, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#222';
    for (const v of [0.44, 0.5, 0.56]) x.fillRect(0, v * h - 3, w, 6);
    for (let y = 0; y < h; y += 8) if (y > h * 0.36 && y < h * 0.64) x.fillRect(0, y, w, 1);
  }, false);
  tread.wrapS = THREE.RepeatWrapping; tread.repeat.set(40, 1);
  rubber.bumpMap = tread; rubber.bumpScale = 3;
}
// ⑤（毛のかわり）シートの縫い目：縦の溝とステッチ
if (FX >= 5) {
  const stitch = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#555';
    for (let i = 1; i < 5; i++) x.fillRect(i * w / 5 - 2, 0, 4, h);
    x.fillStyle = '#999';
    for (let i = 1; i < 5; i++) for (let y = 0; y < h; y += 10) { x.fillRect(i * w / 5 - 8, y, 2, 5); x.fillRect(i * w / 5 + 6, y, 2, 5); }
  }, false);
  leather.bumpMap = stitch; leather.bumpScale = 2.5;
}
// ⑩サブサーフェス・スキャタリング：ランプのレンズを光がすけるように
if (FX >= 10) {
  for (const [m, c] of [[amber, 0xff8a10], [redLamp, 0xc8101a]]) {
    m.transmission = 0.55; m.thickness = 0.06; m.attenuationColor = new THREE.Color(c); m.attenuationDistance = 0.08; m.emissiveIntensity = 0.7;
  }
  lens.transmission = 0.35; lens.thickness = 0.04; lens.ior = 1.5;
}

const car = new THREE.Group();
scene.add(car);
const add = (geo, mat, x = 0, y = 0, z = 0, parent = car) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

// 横から見た形を左右方向に押し出す（角は丸める）
// 窓から上は内側にすぼめる（タンブルホーム）：ベルトライン0.87mで1、屋根で約0.84
const tumble = y => 1 - 0.16 * Math.min(1, Math.max(0, (y - 0.87) / 0.55));
function extrudeSide(shape, width, size, thick, mat, narrowTop = false) {
  const depth = width - thick * 2;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: thick, bevelSize: size,
    bevelSegments: 5 * SEG + (FX >= 1 ? 4 : 0), curveSegments: 20 * SEG
  });
  g.translate(0, 0, -depth / 2);
  if (narrowTop) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) * tumble(a.getY(i))); }
  g.computeVertexNormals();
  return add(g, mat);
}
const TH = FX >= 1 ? 0.13 : 0.06; // ①：肩の丸み（左右方向の面取り）を大きく

// ---------- 下半分の車体 ----------
const WB = 2.36, FX0 = WB / 2, RX = -WB / 2, WR = 0.27, AR = 0.335, BOT = 0.2;
{
  const s = new THREE.Shape();
  s.moveTo(-1.56, BOT);
  s.lineTo(RX - AR, BOT); s.lineTo(RX - AR, WR); s.absarc(RX, WR, AR, Math.PI, 0, true); s.lineTo(RX + AR, BOT);
  s.lineTo(FX0 - AR, BOT); s.lineTo(FX0 - AR, WR); s.absarc(FX0, WR, AR, Math.PI, 0, true); s.lineTo(FX0 + AR, BOT);
  s.lineTo(1.56, BOT);
  s.quadraticCurveTo(1.64, BOT, 1.64, 0.34);
  s.lineTo(1.65, 0.6);
  s.quadraticCurveTo(1.64, 0.76, 1.46, 0.8);
  s.lineTo(0.86, 0.87);
  s.lineTo(-1.5, 0.87);
  s.quadraticCurveTo(-1.62, 0.86, -1.63, 0.72);
  s.lineTo(-1.64, 0.34);
  s.quadraticCurveTo(-1.64, BOT, -1.56, BOT);
  extrudeSide(s, 1.475, 0.06, TH, paint);
}

// ---------- 窓まわり・屋根・ピラー ----------
const roofY = 1.4;
{
  const g = new THREE.Shape();
  g.moveTo(0.84, 0.87);
  g.quadraticCurveTo(0.55, 1.16, 0.32, 1.34);
  g.lineTo(-1.08, 1.35);
  g.quadraticCurveTo(-1.2, 1.345, -1.24, 1.3);
  g.lineTo(-1.5, 0.87); // 横の画像に合わせて、バックドアのガラスは斜めに寝かせる
  g.lineTo(0.84, 0.87);
  extrudeSide(g, 1.3, 0.05, 0.05, glass, true);

  const r = new THREE.Shape();
  r.moveTo(0.36, 1.33);
  r.quadraticCurveTo(0.3, 1.39, 0.18, roofY);
  r.lineTo(-1.1, roofY);
  r.quadraticCurveTo(-1.24, roofY - 0.01, -1.27, 1.31);
  r.lineTo(0.36, 1.33);
  extrudeSide(r, 1.34, 0.04, FX >= 1 ? 0.08 : 0.04, paint, true);

  const pillar = (x1, y1, x2, y2, w) => {
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    const z1 = 0.665 * tumble(y1), z2 = 0.665 * tumble(y2), lean = Math.atan2(z1 - z2, Math.abs(y2 - y1));
    for (const sgn of [1, -1]) { const m = add(new THREE.BoxGeometry(len, w, 0.05), paint, (x1 + x2) / 2, (y1 + y2) / 2, sgn * (z1 + z2) / 2); m.rotation.order = 'YXZ'; m.rotation.z = ang; m.rotation.x = -sgn * lean; }
  };
  pillar(0.84, 0.88, 0.3, 1.35, 0.07);
  pillar(-0.3, 0.88, -0.3, 1.36, 0.08);
  pillar(-1.24, 0.88, -1.14, 1.35, 0.16);
  for (const sgn of [1, -1]) add(new THREE.BoxGeometry(2.3, 0.025, 0.02), chrome, -0.36, 0.885, sgn * 0.69);
}

// ---------- ストライプ（屋根→バックドア）・屋根のクリアはがれ ----------
let peelMat = null;
if (FX >= 3) {
  // 実車写真のクリアはがれ：霜のようなギザギザのふちの白い島（屋根のふち寄りに多い）
  const t = canvasTex(1024, 512, (x, w, h) => {
    const N = 64, grid = new Float32Array((N + 1) * (N + 1)); for (let i = 0; i < grid.length; i++) grid[i] = rnd();
    const vn = (u, v) => { u *= N; v *= N; const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, a = grid[j * (N + 1) + i], b = grid[j * (N + 1) + i + 1], c = grid[(j + 1) * (N + 1) + i], d = grid[(j + 1) * (N + 1) + i + 1], su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv); return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv; };
    const img = x.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const u = X / w, v = y / h;
      let n = 0, amp = 0.5, fr = 0.06; for (let o = 0; o < 6; o++) { n += vn((u * fr * 2) % 1, (v * fr) % 1) * amp; amp *= 0.5; fr *= 2.1; }
      const edge = Math.max(Math.abs(u - 0.5) * 2, Math.abs(v - 0.5) * 2); // ふちほど出やすい
      const k = n + edge * 0.3 - 0.7;
      const a = k > 0 ? Math.min(1, k * 9) : 0;
      const i = (y * w + X) * 4; d[i] = 214; d[i + 1] = 218; d[i + 2] = 224; d[i + 3] = a * 185;
    }
    x.putImageData(img, 0, 0);
  });
  peelMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, depthWrite: false });
}
{
  const rTop = roofY + 0.042;
  for (const zc of [-0.11, 0.11]) {
    add(new THREE.BoxGeometry(1.26, 0.008, 0.13), stripe, -0.45, rTop, zc);
    add(new THREE.BoxGeometry(0.008, 0.1, 0.13), stripe, -1.686, 0.78, zc); // バックドア（ナンバーの飾りの上まで）
  }
  if (peelMat) { const p = add(new THREE.PlaneGeometry(1.26, 1.04), peelMat, -0.45, rTop + 0.001, 0); p.rotation.x = -Math.PI / 2; }
}

// ---------- ②リギング：ボンネット（ヒンジで開く）とエンジンルーム ----------
const bonnet = new THREE.Group(); bonnet.position.set(0.88, 0.932, 0); car.add(bonnet);
const engine = new THREE.Group(); car.add(engine);
{
  const L = 0.6, ang = -0.116, cx = L / 2 * Math.cos(ang), cy = L / 2 * Math.sin(ang);
  const lid = add(new THREE.BoxGeometry(L, 0.018, 1.24), paint, cx, cy, 0, bonnet); lid.rotation.z = ang;
  for (const zc of [-0.11, 0.11]) { const st = add(new THREE.BoxGeometry(L - 0.02, 0.006, 0.13), stripe, cx, cy + 0.012, zc, bonnet); st.rotation.z = ang; }
  if (peelMat) { const pm = peelMat.clone(); pm.opacity = 0.55; const p = add(new THREE.PlaneGeometry(0.56, 1.1), pm, cx, cy + 0.016, 0, bonnet); p.rotation.x = -Math.PI / 2; p.rotation.y = -ang; }
  // エンジンルームの中身（開いたときだけ見える）
  // 実車のエンジンルームの写真を、上から見た面に貼る（写真の上＝フロントガラス側）
  const bayTex = new THREE.TextureLoader().load('./tex/engine.jpg', () => { dirty = true; });
  bayTex.colorSpace = THREE.SRGBColorSpace; bayTex.anisotropy = 4;
  const bay = add(new THREE.PlaneGeometry(1.18, 0.62), new THREE.MeshStandardMaterial({ map: bayTex, roughness: 0.75, metalness: 0.15 }), 1.17, 0.94, 0, engine);
  bay.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  // ボンネットの裏（銀色）
  const under = add(new THREE.BoxGeometry(0.58, 0.004, 1.2), new THREE.MeshStandardMaterial({ color: 0xa7a9ab, roughness: 0.7, metalness: 0.3 }), 0.3, -0.045, 0, bonnet); under.rotation.z = -0.116;
  engine.visible = false;
}
const enginePos = new THREE.Vector3(1.2, 1.0, 0.05);

// ---------- 前：丸目ヘッドライト・グリル内の丸いフォグ・四角いウインカー・メッキバンパー（実車写真に合わせて） ----------
const headlightPos = new THREE.Vector3(1.75, 0.68, 0.52);
const glints = [];
{
  for (const sgn of [1, -1]) {
    const bucket = add(new THREE.CylinderGeometry(0.12, 0.13, 0.14, 24 * SEG), paint, 1.67, 0.68, sgn * 0.52); bucket.rotation.z = Math.PI / 2;
    const ring = add(new THREE.TorusGeometry(0.11, 0.02, 8 * SEG, 24 * SEG), chrome, 1.742, 0.68, sgn * 0.52); ring.rotation.y = Math.PI / 2;
    const l = add(new THREE.SphereGeometry(0.105, 16 * SEG, 8 * SEG, 0, Math.PI * 2, 0, Math.PI / 2), lens, 1.735, 0.68, sgn * 0.52); l.rotation.z = -Math.PI / 2; l.scale.y = 0.35;
    // ライトの下の四角いウインカー（クリアレンズ）
    const ts = add(new THREE.BoxGeometry(0.035, 0.055, 0.13), amber, 1.705, 0.47, sgn * 0.5); ts.material = amber;
    add(new THREE.BoxGeometry(0.03, 0.065, 0.14), chrome, 1.697, 0.47, sgn * 0.5);
    // グリルの両端の丸いフォグランプ
    const fgl = add(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 16 * SEG), lens, 1.735, 0.55, sgn * 0.27); fgl.rotation.z = Math.PI / 2;
    const fr = add(new THREE.TorusGeometry(0.05, 0.01, 6, 16 * SEG), chrome, 1.752, 0.55, sgn * 0.27); fr.rotation.y = Math.PI / 2;
    // バンパーの縦のメッキ（オーバーライダー）
    const ov = add(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8 * SEG), chrome, 1.775, 0.34, sgn * 0.36);
    glints.push(new THREE.Vector3(1.775, 0.72, sgn * 0.52 + 0.035));
  }
  // 横に広いメッキグリル（横桟）
  const frame = new THREE.Shape();
  const gw = 0.36, gh = 0.125, rr = 0.1;
  frame.moveTo(-gw + rr, -gh); frame.lineTo(gw - rr, -gh); frame.quadraticCurveTo(gw, -gh, gw, -gh + rr); frame.lineTo(gw, gh - rr); frame.quadraticCurveTo(gw, gh, gw - rr, gh);
  frame.lineTo(-gw + rr, gh); frame.quadraticCurveTo(-gw, gh, -gw, gh - rr); frame.lineTo(-gw, -gh + rr); frame.quadraticCurveTo(-gw, -gh, -gw + rr, -gh);
  const hole = new THREE.Path(); hole.absellipse(0, 0, gw - 0.028, gh - 0.028, 0, Math.PI * 2); frame.holes.push(hole);
  const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 * SEG, curveSegments: 14 * SEG });
  const f = add(fg, chrome, 1.705, 0.56, 0); f.rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.02, gh * 2 - 0.05, gw * 2 - 0.05), blackTrim, 1.712, 0.56, 0);
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.016, 0.012, gw * 2 - 0.1 - Math.abs(i) * 0.04), chrome, 1.73, 0.56 + i * 0.04, 0);
  const emb = add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 20), new THREE.MeshStandardMaterial({ color: 0x24303c, metalness: 0.6, roughness: 0.3 }), 1.742, 0.6, 0); emb.rotation.z = Math.PI / 2; emb.scale.set(1, 1, 1.5);
  // メッキバンパー（前後）
  for (const xx of [1.745, -1.745]) { const b = add(new THREE.CapsuleGeometry(0.045, 1.28, 4 * SEG, 10 * SEG), chrome, xx, 0.32, 0); b.rotation.x = Math.PI / 2; }
  add(new THREE.BoxGeometry(0.012, 0.15, 0.3), plate, 1.79, 0.34, 0); // バンパー中央のナンバー（番号は入れない）
}

// ---------- 後ろ：縦長テールランプ・メッキの飾り・高い位置のナンバー ----------
const tailPos = new THREE.Vector3(-1.72, 0.66, 0.6);
{
  for (const sgn of [1, -1]) {
    // テールランプ：上からオレンジ・透明・赤の3段（実車写真）
    add(new THREE.BoxGeometry(0.05, 0.1, 0.11), amber, -1.705, 0.79, sgn * 0.6);
    add(new THREE.BoxGeometry(0.05, 0.05, 0.11), lens, -1.705, 0.715, sgn * 0.6);
    add(new THREE.BoxGeometry(0.05, 0.15, 0.11), redLamp, -1.705, 0.6, sgn * 0.6);
    add(new THREE.BoxGeometry(0.04, 0.32, 0.125), chrome, -1.697, 0.7, sgn * 0.6);
    add(new THREE.CapsuleGeometry(0.028, 0.08, 4, 8 * SEG), chrome, -1.775, 0.34, sgn * 0.3);
  }
  add(new THREE.BoxGeometry(0.03, 0.03, 0.46), chrome, -1.714, 0.715, 0);
  add(new THREE.BoxGeometry(0.01, 0.2, 0.4), blackTrim, -1.702, 0.58, 0);
  add(new THREE.BoxGeometry(0.012, 0.165, 0.33), plate, -1.712, 0.58, 0);
}

// ---------- ミラー・ドアノブ・下回り ----------
{
  for (const sgn of [1, -1]) {
    add(new THREE.BoxGeometry(0.04, 0.05, 0.08), blackTrim, 0.72, 0.96, sgn * 0.72);
    // メッキのドアミラー（丸みのある卵形）
    const m = add(new THREE.SphereGeometry(0.06, 14 * SEG, 10 * SEG), chrome, 0.69, 1.0, sgn * 0.8); m.scale.set(0.9, 0.8, 1.5); m.rotation.y = sgn * 0.15;
    // ドアバイザー（窓の上のスモーク）
    const vz = add(new THREE.BoxGeometry(1.1, 0.05, 0.012), new THREE.MeshPhysicalMaterial({ color: 0x1a1c20, transparent: true, opacity: 0.55, roughness: 0.1 }), 0.02, 1.33, sgn * 0.6); vz.rotation.x = sgn * 0.75;
    add(new THREE.BoxGeometry(0.12, 0.022, 0.02), chrome, 0.05, 0.8, sgn * 0.742);
    add(new THREE.BoxGeometry(0.12, 0.022, 0.02), chrome, -0.78, 0.8, sgn * 0.742);
    add(new THREE.BoxGeometry(1.62, 0.018, 0.015), chrome, 0, 0.43, sgn * 0.742);
    add(new THREE.BoxGeometry(0.07, 0.03, 0.01), amber, 1.08, 0.7, sgn * 0.742); // 前フェンダーの小さなウインカー // ドア下のメッキモール（タイヤの間だけ）
  }
  add(new THREE.BoxGeometry(1.5, 0.08, 1.1), blackTrim, 0, 0.19, 0);
  // 屋根の右前のアンテナ
  add(new THREE.BoxGeometry(0.06, 0.03, 0.04), blackTrim, 0.05, roofY + 0.055, 0.42);
  const ant = add(new THREE.CylinderGeometry(0.003, 0.004, 0.42, 6), blackTrim, -0.12, roofY + 0.12, 0.42); ant.rotation.z = 1.2;
}

// ---------- 室内：ダッシュボード・ナビ・革シート ----------
const navPos = new THREE.Vector3(0.52, 1.0, 0);
{
  add(new THREE.BoxGeometry(0.35, 0.16, 1.2), dash, 0.66, 0.93, 0);
  const n = add(new THREE.BoxGeometry(0.02, 0.1, 0.18), screenMat, 0.5, 1.0, 0); n.rotation.z = 0.2;
  for (const zc of [0.3, -0.3]) {
    add(new THREE.BoxGeometry(0.45, 0.1, 0.45), leather, -0.1, 0.62, zc);
    const back = add(new THREE.BoxGeometry(0.1, 0.55, 0.43), leather, -0.34, 0.92, zc); back.rotation.z = 0.18;
  }
  add(new THREE.BoxGeometry(0.45, 0.5, 1.15), leather, -1.0, 0.85, 0).rotation.z = 0.12;
  const sw = add(new THREE.TorusGeometry(0.15, 0.018, 8, 24 * SEG), dash, 0.36, 1.0, 0.3); sw.rotation.y = Math.PI / 2; sw.rotation.z = 0.5;
}

// ---------- ②リギング：ホイール（回転・前輪は切れる） ----------
const wheelPos = new THREE.Vector3(FX0, WR, 0.72);
const spinners = [], steerers = [];
{
  const tireProfile = [];
  for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; tireProfile.push(new THREE.Vector2(0.205 + Math.cos(a) * 0.065, Math.sin(a) * 0.078)); }
  const tireGeo = new THREE.LatheGeometry([new THREE.Vector2(0.17, -0.075), ...tireProfile, new THREE.Vector2(0.17, 0.075)], 32 * SEG);
  const rimGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.1, 24 * SEG, 1, true);
  // ミニライト風：銀の円盤に8つのしずく形の窓（窓の奥は暗い）
  const fs = new THREE.Shape(); fs.absarc(0, 0, 0.165, 0, Math.PI * 2, false);
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * Math.PI * 2, hp = new THREE.Path(), pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI * 2, rr = 0.108 + Math.cos(t) * 0.042, ww = (0.012 + 0.016 * (1 + Math.cos(t)) / 2) * Math.sin(t); pts.push(new THREE.Vector2(Math.cos(a) * rr - Math.sin(a) * ww, Math.sin(a) * rr + Math.cos(a) * ww)); }
    hp.setFromPoints(pts); fs.holes.push(hp);
  }
  const faceGeo = new THREE.ShapeGeometry(fs, 8 * SEG);
  const backGeo = new THREE.CircleGeometry(0.16, 24 * SEG);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.3 });
  const capRing = new THREE.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.3, metalness: 0.2 });
  const hubGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.03, 16 * SEG);
  const lipGeo = new THREE.TorusGeometry(0.166, 0.012, 6 * SEG, 24 * SEG);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, metalness: 0.4, roughness: 0.7 });
  for (const x of [FX0, RX]) for (const sgn of [1, -1]) {
    const steer = new THREE.Group(); steer.position.set(x, WR, sgn * 0.645); car.add(steer);
    const w = new THREE.Group(); steer.add(w);
    const t = new THREE.Mesh(tireGeo, rubber); t.rotation.x = Math.PI / 2; w.add(t);
    const rim = new THREE.Mesh(rimGeo, alloy); rim.rotation.x = Math.PI / 2; w.add(rim);
    const back = new THREE.Mesh(backGeo, faceMat); back.position.z = sgn * 0.01; if (sgn < 0) back.rotation.y = Math.PI; w.add(back);
    const face = new THREE.Mesh(faceGeo, alloy); face.position.z = sgn * 0.045; if (sgn < 0) face.rotation.y = Math.PI; w.add(face);
    const lip = new THREE.Mesh(lipGeo, alloy); lip.position.z = sgn * 0.05; w.add(lip);
    const hub = new THREE.Mesh(hubGeo, capMat); hub.rotation.x = Math.PI / 2; hub.position.z = sgn * 0.055; w.add(hub);
    const cr = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 16), capRing); cr.position.z = sgn * 0.07; w.add(cr);
    spinners.push(w); if (x > 0) steerers.push(steer);
  }
}

// ---------- ⑥キャッチライト：丸目ライトに光の点（目の光） ----------
if (FX >= 6) {
  const spr = canvasTex(64, 64, (x, w) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,250,235,.8)'); g.addColorStop(1, 'rgba(255,240,210,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const sm = new THREE.SpriteMaterial({ map: spr, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const p of glints) { const s = new THREE.Sprite(sm); s.position.copy(p); s.scale.setScalar(0.06); car.add(s); }
  lens.emissiveIntensity = 0.55;
  for (const sgn of [1, -1]) { const g = new THREE.Sprite(sm.clone()); g.material.opacity = 0.35; g.position.set(1.78, 0.66, sgn * 0.5); g.scale.setScalar(0.32); car.add(g); }
}

// ---------- ⑦HDRI：空の光（夕方の空を描いて環境光に） ----------
if (FX >= 7) {
  const sky = canvasTex(1024, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5d8fd6'); g.addColorStop(0.42, '#bcd3ee'); g.addColorStop(0.5, '#ffe2bd'); g.addColorStop(0.52, '#6b6a68'); g.addColorStop(1, '#2d2c2b');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    const s = x.createRadialGradient(w * 0.3, h * 0.36, 0, w * 0.3, h * 0.36, 60);
    s.addColorStop(0, '#ffffff'); s.addColorStop(0.3, '#fff3d6'); s.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = s; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.25})`; x.beginPath(); x.ellipse(rnd() * w, h * (0.12 + rnd() * 0.25), 40 + rnd() * 90, 8 + rnd() * 14, 0, 0, Math.PI * 2); x.fill(); }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(sky).texture;
  scene.environmentIntensity = 1.1;
} else {
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
}

// ---------- 光と影 ----------
const key = new THREE.DirectionalLight(0xfff4e6, FX >= 7 ? 2.0 : 1.4);
key.position.set(3, 5.5, 2.5); scene.add(key);
scene.add(new THREE.HemisphereLight(0xdfeaff, 0x3a3836, FX >= 7 ? 0.35 : 0.5));
// ⑧ソフトシャドウ：やわらかい影
if (FX >= 8) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  key.castShadow = true;
  key.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 14 });
  key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  car.traverse(o => { if (o.isMesh && o.material !== glass) o.castShadow = true; });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
}
{ // 接地の影（車の真下の濃い影）
  const t = canvasTex(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.55, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.004; scene.add(sh);
}

// ---------- ⑨インスタンシング：砂利の駐車スペース（幅2.5m×奥行5m）と、まわりの草 ----------
if (FX >= 9) {
  const N = MOBILE ? 4500 : 9000;
  const stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.02, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    p.set((rnd() - 0.5) * 5, 0.004, (rnd() - 0.5) * 2.5);
    const k = 0.5 + rnd() * 0.9; sc.set(k * (0.8 + rnd() * 0.5), k * 0.45, k);
    q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3));
    stones.setMatrixAt(i, m.compose(p, q, sc));
    const v = 0.28 + rnd() * 0.32, w2 = rnd(); stones.setColorAt(i, c.setRGB(v * (1 + w2 * 0.12), v * (1 + w2 * 0.05), v * (0.95 - w2 * 0.05)));
  }
  stones.receiveShadow = true; scene.add(stones);
  const G = MOBILE ? 2500 : 6000;
  const blade = new THREE.ConeGeometry(0.012, 0.12, 3); blade.translate(0, 0.06, 0);
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ roughness: 0.8 }), G);
  for (let i = 0; i < G; i++) {
    let x, z; do { x = (rnd() - 0.5) * 11; z = (rnd() - 0.5) * 8; } while (Math.abs(x) < 2.55 && Math.abs(z) < 1.3);
    p.set(x, 0, z); const k = 0.6 + rnd() * 0.9; sc.set(k, k * (0.7 + rnd() * 0.8), k);
    q.setFromEuler(e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5));
    grass.setMatrixAt(i, m.compose(p, q, sc));
    grass.setColorAt(i, c.setHSL(0.24 + rnd() * 0.06, 0.45, 0.28 + rnd() * 0.15));
  }
  grass.receiveShadow = true; scene.add(grass);
  const pts = [[-2.5, -1.25], [2.5, -1.25], [2.5, 1.25], [-2.5, 1.25], [-2.5, -1.25]].map(([x, z]) => new THREE.Vector3(x, 0.012, z));
  scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.12, gapSize: 0.08 })).computeLineDistances());
  scene.fog = new THREE.Fog(fogColor, 7, 16);
  if (Q.get('view')) scene.fog = null;
}

// ---------- ⑪被写界深度・⑫カラーグレーディング ----------
let composer = null, bokeh = null;
syncBg(FX >= 11);
if (FX >= 11) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (!MOBILE) { bokeh = new BokehPass(scene, camera, { focus: 5, aperture: 0.0025, maxblur: 0.006 }); composer.addPass(bokeh); }
  composer.addPass(new OutputPass());
  if (FX >= 12) {
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){
          vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
          float l = dot(c, vec3(.2126,.7152,.0722));
          float m = 1.0 - smoothstep(.9, .99, l);
          vec3 g = (c - .5) * 1.07 + .5;
          g = mix(vec3(l), g, 1.1);
          g += m * (vec3(.025,.012,-.02) * smoothstep(.3,.9,l) + vec3(-.012,.004,.02) * (1.0 - smoothstep(.05,.45,l)));
          gl_FragColor = vec4(mix(c, clamp(g,0.,1.), m), t.a);
        }`
    }));
  }
}

// ---------- スクロールのカメラ位置（各ステップ） ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOTS = [
  { pos: V(4.6, 1.9, 4.9), tgt: V(0, 0.62, 0), anchor: null },
  { pos: V(3.6, 0.95, 1.9), tgt: V(1.5, 0.6, 0.2), anchor: headlightPos },
  { pos: V(3.2, 2.5, -1.7), tgt: V(1.1, 0.85, 0), anchor: enginePos },
  { pos: V(0.6, 3.6, 2.8), tgt: V(-0.55, 1.3, 0), anchor: V(-0.3, roofY + 0.05, 0.35) },
  { pos: V(2.3, 0.55, 2.5), tgt: V(1.18, 0.3, 0.6), anchor: wheelPos },
  { pos: V(1.6, 1.45, 2.3), tgt: V(0.45, 0.95, 0), anchor: navPos },
  { pos: V(-4.2, 1.35, 2.5), tgt: V(-1.4, 0.65, 0), anchor: tailPos },
  { pos: V(-3.9, 2.3, -4.6), tgt: V(0, 0.6, 0), anchor: null }
];
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const bump = (p, c, w) => { const d = Math.abs(p - c) / w; return d >= 1 ? 0 : ease(1 - d); };

let W = 1, H = 1, prog = 0, shown = -1, distK = 1, dirty = true;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H, false);
  if (composer) composer.setSize(W, H);
  camera.aspect = W / H;
  camera.fov = W < 640 ? 38 : 32;
  distK = camera.aspect < 1.25 ? Math.pow(1.25 / camera.aspect, 0.62) : 1;
  if (scene.fog) { scene.fog.near = 7 * distK; scene.fog.far = 16 * distK; }
  if (W < 821) camera.setViewOffset(W, H, 0, H * 0.16, W, H); else camera.setViewOffset(W, H, -Math.min(260, W * 0.17), 0, W, H);
  camera.updateProjectionMatrix();
  dirty = true;
}

// 入ってくる動き（②：走って止まる。タイヤも回る）
let intro = RM || FIXP !== null || FX < 2 ? 1 : 0, introStart = 0;
const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), v = new THREE.Vector3();
function frame(t) {
  const n = SHOTS.length - 1;
  const p = Math.min(n, Math.max(0, prog * n));
  const i = Math.min(n - 1, Math.floor(p)), f = ease(p - i);
  pos.lerpVectors(SHOTS[i].pos, SHOTS[i + 1].pos, f);
  tgt.lerpVectors(SHOTS[i].tgt, SHOTS[i + 1].tgt, f);
  pos.sub(tgt).multiplyScalar(distK).add(tgt);
  // 確認用：?view=side|front|rear で真横・真正面・真後ろから見る
  const VIEW = Q.get('view');
  if (VIEW) { const D = 11; pos.set(VIEW === 'front' ? D : VIEW === 'rear' ? -D : 0, 0.75, VIEW === 'side' ? -D : 0); tgt.set(0, 0.68, 0); camera.clearViewOffset(); camera.fov = 18; camera.updateProjectionMatrix(); }
  camera.position.copy(pos); camera.lookAt(tgt);

  let drive = 0;
  if (FX >= 2) {
    if (intro < 1) { if (!introStart) introStart = t; intro = Math.min(1, (t - introStart) / 1800); }
    const ie = 1 - Math.pow(1 - intro, 3);
    car.position.x = -5 * (1 - ie);
    drive = car.position.x + p * 1.2;
    const open = bump(p, 2, 0.75);
    bonnet.rotation.z = open * 0.95;
    engine.visible = open > 0.04;
    const st = bump(p, 4, 0.8) * 0.42;
    for (const s of steerers) s.rotation.y = st;
  }
  for (const w of spinners) w.rotation.z = -drive / WR;

  if (bokeh) bokeh.uniforms.focus.value = camera.position.distanceTo(tgt);
  if (composer) composer.render(); else renderer.render(scene, camera);

  // 説明線（┗）：ステップの真ん中付近だけ出す
  const k = Math.round(p), near = Math.abs(p - k) < 0.28, s = SHOTS[k];
  if (near && s.anchor && intro >= 1) {
    if (shown !== k) { callLabel.textContent = steps[k].dataset.label || ''; shown = k; call.classList.remove('on'); callLabel.classList.remove('on'); void call.offsetWidth; }
    v.copy(s.anchor).project(camera);
    const ax = (v.x * 0.5 + 0.5) * W, ay = (-v.y * 0.5 + 0.5) * H;
    const lw = callLabel.offsetWidth, m = 10;
    const right = W >= 821 ? ax + 130 + lw < W - m : (ax + 150 + lw < W - m || ax < W / 2);
    const up = ay > H * 0.28;
    const dx = Math.min(70, W * 0.12), dy = Math.min(70, H * 0.09);
    const ex = ax + (right ? dx : -dx), ey = ay + (up ? -dy : dy);
    let lx = ex + (right ? 28 : -28);
    let bx = right ? lx + 6 : lx - 6 - lw;
    bx = Math.max(m, Math.min(W - m - lw, bx));
    lx = right ? Math.min(lx, bx - 6) : Math.max(lx, bx + lw + 6);
    callLine.setAttribute('points', `${ax},${ay} ${ex},${ey} ${lx},${ey}`);
    callDot.setAttribute('cx', ax); callDot.setAttribute('cy', ay);
    callLabel.style.transform = `translate(${bx}px, ${ey}px) translate(0, -50%)`;
    call.classList.add('on'); callLabel.classList.add('on');
  } else if (shown !== -1) {
    call.classList.remove('on'); callLabel.classList.remove('on'); shown = -1;
  }
  steps.forEach((el, j) => el.classList.toggle('act', j === k));
}

function readScroll() {
  if (FIXP !== null) return FIXP;
  const r = root.getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
}
// 動きがあるときだけ描く（電池にやさしく）
let raf = 0, visible = false, last = -1;
function loop(t) {
  raf = 0;
  if (!visible) return;
  prog = readScroll();
  if (dirty || intro < 1 || Math.abs(prog - last) > 1e-5) { frame(t); last = prog; dirty = false; }
  raf = requestAnimationFrame(loop);
}
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(root);
new ResizeObserver(resize).observe(stage);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { syncBg(!!composer); dirty = true; });
resize();
root.classList.add('c3-ready');
window.__car3d = { ready: true };
