// ミラジーノ（L700S）を寸法と実車の特徴から組んだ3Dモデル＋スクロール連動カメラ
// 座標：x＝前後（前が＋）、y＝上、z＝左右。単位はm。全長3.395 × 全幅1.475 × 全高1.425
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const root = document.getElementById('car3d');
const stage = root.querySelector('.c3-stage');
const canvas = root.querySelector('canvas');
const steps = [...root.querySelectorAll('.c3-step')];
const call = root.querySelector('.c3-call');
const callLine = call.querySelector('polyline');
const callDot = call.querySelector('circle');
const callLabel = root.querySelector('.c3-label');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (e) {
  root.classList.add('c3-nogl');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);

// ---------- 材質 ----------
const paint = new THREE.MeshPhysicalMaterial({ color: 0x7b8089, metalness: 0.55, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
const stripe = new THREE.MeshPhysicalMaterial({ color: 0xe9e9e6, roughness: 0.5, clearcoat: 0.3 });
const chrome = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, metalness: 1, roughness: 0.12 });
const glass = new THREE.MeshPhysicalMaterial({ color: 0x141a20, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.62, clearcoat: 1 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.85 });
const blackTrim = new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.7 });
const alloy = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.9, roughness: 0.28 });
const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, emissive: 0xfff1cf, emissiveIntensity: 0.35, roughness: 0.05, transmission: 0.2, clearcoat: 1 });
const amber = new THREE.MeshPhysicalMaterial({ color: 0xff9a1f, emissive: 0x7a3a00, emissiveIntensity: 0.3, roughness: 0.15, clearcoat: 1 });
const redLamp = new THREE.MeshPhysicalMaterial({ color: 0xd3202a, emissive: 0x5a0508, emissiveIntensity: 0.4, roughness: 0.15, clearcoat: 1 });
const plate = new THREE.MeshStandardMaterial({ color: 0xf3d23a, roughness: 0.5 });
const leather = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.65 });
const dash = new THREE.MeshStandardMaterial({ color: 0x2b2a29, roughness: 0.8 });
const screen = new THREE.MeshStandardMaterial({ color: 0x0b1a2a, emissive: 0x3f8cff, emissiveIntensity: 0.55, roughness: 0.2 });

const car = new THREE.Group();
scene.add(car);
const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); car.add(m); return m; };

// 横から見た形を左右方向に押し出す（角は丸める）
function extrudeSide(shape, width, bevel, mat) {
  const depth = width - bevel * 2;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return add(g, mat);
}

// ---------- 下半分の車体 ----------
const WB = 2.36, FX = WB / 2, RX = -WB / 2, WR = 0.27, AR = 0.335, BOT = 0.2;
{
  const s = new THREE.Shape();
  s.moveTo(-1.56, BOT);
  s.lineTo(RX - AR, BOT); s.lineTo(RX - AR, WR); s.absarc(RX, WR, AR, Math.PI, 0, true); s.lineTo(RX + AR, BOT);
  s.lineTo(FX - AR, BOT); s.lineTo(FX - AR, WR); s.absarc(FX, WR, AR, Math.PI, 0, true); s.lineTo(FX + AR, BOT);
  s.lineTo(1.56, BOT);
  s.quadraticCurveTo(1.64, BOT, 1.64, 0.34);
  s.lineTo(1.65, 0.6);
  s.quadraticCurveTo(1.64, 0.76, 1.46, 0.8);
  s.lineTo(0.86, 0.87);
  s.lineTo(-1.5, 0.87);
  s.quadraticCurveTo(-1.62, 0.86, -1.63, 0.72);
  s.lineTo(-1.64, 0.34);
  s.quadraticCurveTo(-1.64, BOT, -1.56, BOT);
  extrudeSide(s, 1.475, 0.06, paint);
}

// ---------- 窓まわり（ガラス）・屋根・ピラー ----------
const roofY = 1.4;
{
  const g = new THREE.Shape();
  g.moveTo(0.84, 0.87);
  g.quadraticCurveTo(0.55, 1.16, 0.3, 1.34);
  g.lineTo(-1.3, 1.35);
  g.quadraticCurveTo(-1.46, 1.33, -1.5, 1.2);
  g.lineTo(-1.56, 0.87);
  g.lineTo(0.84, 0.87);
  extrudeSide(g, 1.3, 0.05, glass);

  const r = new THREE.Shape();
  r.moveTo(0.36, 1.33);
  r.quadraticCurveTo(0.3, 1.39, 0.18, roofY);
  r.lineTo(-1.32, roofY);
  r.quadraticCurveTo(-1.5, roofY - 0.01, -1.53, 1.31);
  r.lineTo(0.36, 1.33);
  extrudeSide(r, 1.34, 0.04, paint);

  // ピラー（A・B・C）を左右に
  const pillar = (x1, y1, x2, y2, w) => {
    const len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1);
    for (const sgn of [1, -1]) {
      const m = add(new THREE.BoxGeometry(len, w, 0.05), paint, (x1 + x2) / 2, (y1 + y2) / 2, sgn * 0.665);
      m.rotation.z = ang;
    }
  };
  pillar(0.84, 0.88, 0.3, 1.35, 0.07);   // A
  pillar(-0.42, 0.88, -0.42, 1.36, 0.09); // B
  pillar(-1.18, 0.88, -1.32, 1.36, 0.2);  // C（太め）
  // 窓の下のモール
  for (const sgn of [1, -1]) add(new THREE.BoxGeometry(2.3, 0.025, 0.02), chrome, -0.36, 0.885, sgn * 0.69);
}

// ---------- 白い2本ストライプ（ボンネット・屋根・後ろ） ----------
{
  for (const zc of [-0.11, 0.11]) {
    const bon = add(new THREE.BoxGeometry(0.6, 0.008, 0.13), stripe, 1.16, 0.899, zc); bon.rotation.z = -0.116;
    add(new THREE.BoxGeometry(1.5, 0.008, 0.13), stripe, -0.57, roofY + 0.042, zc);
    add(new THREE.BoxGeometry(0.008, 0.3, 0.13), stripe, -1.703, 0.55, zc);
  }
}

// ---------- 屋根のクリアはがれ（白っぽいまだら） ----------
{
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const x = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const cx = rnd() * 512, cy = rnd() * 256, r = 10 + rnd() * 42;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, 'rgba(215,218,222,.85)'); gr.addColorStop(.7, 'rgba(200,204,210,.5)'); gr.addColorStop(1, 'rgba(200,204,210,0)');
    x.fillStyle = gr; x.beginPath(); x.ellipse(cx, cy, r * 1.4, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, Math.PI * 2); x.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const peel = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9, depthWrite: false });
  const p = add(new THREE.PlaneGeometry(1.5, 1.2), peel, -0.56, roofY + 0.041, 0); p.rotation.x = -Math.PI / 2;
  const p2 = add(new THREE.PlaneGeometry(0.55, 1.1), peel, 1.17, 0.902, 0); p2.rotation.x = -Math.PI / 2; p2.rotation.y = 0.116; p2.material = peel.clone(); p2.material.opacity = 0.55;
}

// ---------- 前：丸目ヘッドライト・メッキグリル・バンパー ----------
const headlightPos = new THREE.Vector3(1.75, 0.66, 0.5);
{
  for (const sgn of [1, -1]) {
    const bucket = add(new THREE.CylinderGeometry(0.115, 0.125, 0.12, 40), paint, 1.68, 0.66, sgn * 0.5); bucket.rotation.z = Math.PI / 2;
    const ring = add(new THREE.TorusGeometry(0.102, 0.015, 12, 48), chrome, 1.745, 0.66, sgn * 0.5); ring.rotation.y = Math.PI / 2;
    const l = add(new THREE.SphereGeometry(0.1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lens, 1.738, 0.66, sgn * 0.5); l.rotation.z = -Math.PI / 2; l.scale.y = 0.35;
    // ウインカー（丸いオレンジ）
    const w = add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), amber, 1.715, 0.44, sgn * 0.55); w.rotation.z = Math.PI / 2;
  }
  // グリル：メッキの枠と横桟
  const frame = new THREE.Shape();
  const gw = 0.27, gh = 0.12, rr = 0.08;
  frame.moveTo(-gw + rr, -gh); frame.lineTo(gw - rr, -gh); frame.quadraticCurveTo(gw, -gh, gw, -gh + rr); frame.lineTo(gw, gh - rr); frame.quadraticCurveTo(gw, gh, gw - rr, gh);
  frame.lineTo(-gw + rr, gh); frame.quadraticCurveTo(-gw, gh, -gw, gh - rr); frame.lineTo(-gw, -gh + rr); frame.quadraticCurveTo(-gw, -gh, -gw + rr, -gh);
  const hole = new THREE.Path(); hole.absellipse(0, 0, gw - 0.025, gh - 0.025, 0, Math.PI * 2);
  frame.holes.push(hole);
  const fg = new THREE.ExtrudeGeometry(frame, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3 });
  const f = add(fg, chrome, 1.705, 0.6, 0); f.rotation.y = Math.PI / 2;
  add(new THREE.BoxGeometry(0.02, gh * 2 - 0.05, gw * 2 - 0.05), blackTrim, 1.712, 0.6, 0);
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(0.02, 0.014, gw * 2 - 0.08 - Math.abs(i) * 0.03), chrome, 1.73, 0.6 + i * 0.037, 0);
  // バンパー（メッキの丸棒）
  const bump = add(new THREE.CapsuleGeometry(0.05, 1.3, 8, 20), chrome, 1.74, 0.3, 0); bump.rotation.x = Math.PI / 2;
  const bumpR = add(new THREE.CapsuleGeometry(0.05, 1.3, 8, 20), chrome, -1.74, 0.3, 0); bumpR.rotation.x = Math.PI / 2;
  // ナンバー（番号は入れない）
  add(new THREE.BoxGeometry(0.012, 0.165, 0.33), plate, 1.72, 0.42, 0);
  add(new THREE.BoxGeometry(0.012, 0.165, 0.33), plate, -1.712, 0.42, 0);
}

// ---------- 後ろ：縦長テールランプ ----------
const tailPos = new THREE.Vector3(-1.72, 0.66, 0.6);
{
  for (const sgn of [1, -1]) {
    add(new THREE.BoxGeometry(0.05, 0.14, 0.11), amber, -1.705, 0.74, sgn * 0.6);
    add(new THREE.BoxGeometry(0.05, 0.16, 0.11), redLamp, -1.705, 0.59, sgn * 0.6);
  }
  add(new THREE.BoxGeometry(0.02, 0.03, 0.5), chrome, -1.712, 0.76, 0); // ガーニッシュ
}

// ---------- ミラー・ドアノブ・下回り ----------
{
  for (const sgn of [1, -1]) {
    add(new THREE.BoxGeometry(0.03, 0.05, 0.1), paint, 0.72, 0.96, sgn * 0.72);
    const m = add(new THREE.BoxGeometry(0.1, 0.09, 0.05), paint, 0.69, 1.0, sgn * 0.79); m.rotation.y = sgn * 0.15;
    add(new THREE.BoxGeometry(0.12, 0.022, 0.02), chrome, 0.05, 0.8, sgn * 0.742);
    add(new THREE.BoxGeometry(0.12, 0.022, 0.02), chrome, -0.78, 0.8, sgn * 0.742);
    add(new THREE.BoxGeometry(3.0, 0.02, 0.015), blackTrim, 0, 0.5, sgn * 0.74);
  }
  add(new THREE.BoxGeometry(3.1, 0.08, 1.3), blackTrim, 0, 0.19, 0);
}

// ---------- 室内：ダッシュボード・ナビ・革シート ----------
const navPos = new THREE.Vector3(0.62, 1.0, 0);
{
  add(new THREE.BoxGeometry(0.35, 0.16, 1.2), dash, 0.66, 0.93, 0);
  const n = add(new THREE.BoxGeometry(0.02, 0.1, 0.18), screen, 0.5, 1.0, 0); n.rotation.z = 0.2;
  for (const zc of [0.3, -0.3]) {
    add(new THREE.BoxGeometry(0.45, 0.1, 0.45), leather, -0.1, 0.62, zc);
    const back = add(new THREE.BoxGeometry(0.1, 0.55, 0.43), leather, -0.34, 0.92, zc); back.rotation.z = 0.18;
  }
  add(new THREE.BoxGeometry(0.45, 0.5, 1.15), leather, -1.0, 0.85, 0).rotation.z = 0.12;
  const sw = add(new THREE.TorusGeometry(0.15, 0.018, 10, 32), dash, 0.36, 1.0, 0.3); sw.rotation.y = Math.PI / 2; sw.rotation.x = 0.0; sw.rotation.z = 0.5;
}

// ---------- ホイール（8本スポークのアルミ）・タイヤ ----------
const wheelPos = new THREE.Vector3(FX, WR, 0.72);
{
  const tireProfile = [];
  for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; tireProfile.push(new THREE.Vector2(0.205 + Math.cos(a) * 0.065, Math.sin(a) * 0.078)); }
  const tireGeo = new THREE.LatheGeometry([new THREE.Vector2(0.17, -0.075), ...tireProfile, new THREE.Vector2(0.17, 0.075)], 48);
  const rimGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.1, 40, 1, true);
  const faceGeo = new THREE.CircleGeometry(0.165, 40);
  const spokeGeo = new THREE.BoxGeometry(0.13, 0.03, 0.02);
  const hubGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.03, 24);
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x3b3e42, metalness: 0.6, roughness: 0.5 });
  for (const x of [FX, RX]) for (const sgn of [1, -1]) {
    const w = new THREE.Group(); w.position.set(x, WR, sgn * 0.645); car.add(w);
    const t = new THREE.Mesh(tireGeo, rubber); t.rotation.x = Math.PI / 2; w.add(t);
    const rim = new THREE.Mesh(rimGeo, alloy); rim.rotation.x = Math.PI / 2; w.add(rim);
    const face = new THREE.Mesh(faceGeo, faceMat); face.position.z = sgn * 0.03; if (sgn < 0) face.rotation.y = Math.PI; w.add(face);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.166, 0.012, 8, 48), alloy); lip.position.z = sgn * 0.05; w.add(lip);
    for (let k = 0; k < 8; k++) {
      const s = new THREE.Mesh(spokeGeo, alloy); const a = (k / 8) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, sgn * 0.045); s.rotation.z = a; w.add(s);
    }
    const hub = new THREE.Mesh(hubGeo, alloy); hub.rotation.x = Math.PI / 2; hub.position.z = sgn * 0.05; w.add(hub);
  }
}

// ---------- 接地の影 ----------
{
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d'); const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.55, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; scene.add(sh);
}
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 2.5); scene.add(key);
scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 0.5));

// ---------- スクロールのカメラ位置（各ステップ） ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const SHOTS = [
  { pos: V(4.6, 1.9, 4.9), tgt: V(0, 0.62, 0), anchor: null },
  { pos: V(3.6, 0.95, 1.9), tgt: V(1.5, 0.6, 0.2), anchor: headlightPos },
  { pos: V(3.3, 2.5, -1.5), tgt: V(1.1, 0.8, 0), anchor: V(1.2, 0.9, -0.3) },
  { pos: V(0.6, 3.6, 2.8), tgt: V(-0.55, 1.3, 0), anchor: V(-0.3, roofY + 0.05, 0.35) },
  { pos: V(2.3, 0.55, 2.5), tgt: V(1.18, 0.3, 0.6), anchor: wheelPos },
  { pos: V(1.6, 1.45, 2.3), tgt: V(0.45, 0.95, 0), anchor: navPos },
  { pos: V(-4.2, 1.35, 2.5), tgt: V(-1.4, 0.65, 0), anchor: tailPos },
  { pos: V(-3.9, 2.3, -4.6), tgt: V(0, 0.6, 0), anchor: null }
];
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

let W = 1, H = 1, prog = 0, shown = -1, idle = 0, distK = 1;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = W < 640 ? 38 : 32;
  // 縦長の画面では引いて、車を上寄り（説明カードの上）に出す
  distK = camera.aspect < 1.25 ? Math.pow(1.25 / camera.aspect, 0.62) : 1;
  // スマホは車を上寄りに、パソコンは説明カード（左）をよけて右寄りに
  if (W < 821) camera.setViewOffset(W, H, 0, H * 0.16, W, H); else camera.setViewOffset(W, H, -Math.min(260, W * 0.17), 0, W, H);
  camera.updateProjectionMatrix();
  render();
}

const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), v = new THREE.Vector3();
function render() {
  const n = SHOTS.length - 1;
  const p = Math.min(n, Math.max(0, prog * n));
  const i = Math.min(n - 1, Math.floor(p)), f = ease(p - i);
  pos.lerpVectors(SHOTS[i].pos, SHOTS[i + 1].pos, f);
  tgt.lerpVectors(SHOTS[i].tgt, SHOTS[i + 1].tgt, f);
  pos.sub(tgt).multiplyScalar(distK).add(tgt);
  // 最初と最後はゆっくり回る
  if (p < 0.5 || p > n - 0.5) { const a = idle * 0.00025; pos.sub(tgt).applyAxisAngle(V(0, 1, 0), Math.sin(a) * 0.12).add(tgt); }
  camera.position.copy(pos); camera.lookAt(tgt);
  renderer.render(scene, camera);

  // 説明線（┗）：ステップの真ん中付近だけ出す
  const k = Math.round(p), near = Math.abs(p - k) < 0.28, s = SHOTS[k];
  if (near && s.anchor) {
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

function onScroll() {
  const r = root.getBoundingClientRect();
  const total = r.height - innerHeight;
  prog = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
}
let raf = 0, visible = false;
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
function loop(t) {
  raf = 0;
  if (!visible) return;
  idle = RM ? 0 : t;
  onScroll(); render();
  raf = requestAnimationFrame(loop);
}
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !raf) raf = requestAnimationFrame(loop); }).observe(root);
new ResizeObserver(resize).observe(stage);
onScroll(); resize();
root.classList.add('c3-ready');
