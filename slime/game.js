'use strict';
{
/* ===== 1. 바꿔 볼 수 있는 값 ===== */
const JELLY = { stiff: 260, damp: 9, power: 9.5 };      // 단단함, 멈추는 힘, 점프 힘
const PRESETS = {
  pudding: { stiff: 90, damp: 5, power: 8.5 },
  jelly: { stiff: 260, damp: 9, power: 9.5 },
  ball: { stiff: 800, damp: 12, power: 11 },
};
const WEIGHT = { start: 100, dew: 40, max: 500, need: 350 };   // 처음 무게, 이슬 하나, 가장 무거울 때, 저울이 바라는 무게 (g)
const SPEED = 6, GRAVITY = 24, FALL_Y = -7;
const START_RADIUS = 0.42;                              // 100g일 때 몸의 반지름 (m)

// 발판: 가운데 x, 윗면 높이 y, 가운데 z, 가로, 두께, 세로. 한 줄을 더하면 발판이 하나 늘어난다.
const BLOCKS = [
  [0, 0, 0, 10, 1.5, 10],
  [-3.4, 1, -2.6, 2, 1, 2],            // 연습용 낮은 상자
  [0, 0.3, -8, 4, 1, 3],
  [1.5, 1, -12.6, 3.4, 1, 3],
  [5.5, 1.7, -15, 3.2, 1, 3.2],
  [10, 1.7, -15, 3, 1, 3],
  [13, 2, -19.5, 7, 1.5, 5],           // 벽이 있는 쉼터 (카메라 시험)
  [13, 5.5, -22.4, 7, 5, 0.8],
  [10.2, 5, -19.5, 0.8, 3, 1.6],
  [18.6, 2.8, -19.5, 2.6, 1, 2.6],
  [19.5, 3.7, -23.8, 2.4, 1, 2.4],
  [17, 4.6, -27.6, 2.4, 1, 2.4],
  [12.5, 4.6, -29.5, 3, 1, 3, 'scale'], // 저울 발판: 충분히 무거우면 다리가 올라온다
  [2, 4.2, -30, 6.5, 1.5, 6.5],        // 도착
  [8.1, 4.4, -29.7, 3.4, 0.8, 2.6, 'bridge'],
];
const GOAL = { x: 1, y: 4.2, z: -30 };
// 반응 실험실: 꽃길에서 멀리 떨어진 빈 방. 나뭇잎, 풍경, 나방을 따로 시험한다.
const LAB = { x: -90, z: 0 };
BLOCKS.push(
  [LAB.x, 0, LAB.z, 28, 1.5, 13],
  [LAB.x - 11.5, 0.9, LAB.z + 2, 2.4, 0.9, 2.4],
  [LAB.x - 11.5, 1.8, LAB.z - 0.6, 2.4, 1.8, 2.4],
  [LAB.x - 11.5, 2.6, LAB.z - 3.2, 2.4, 2.6, 2.4],
  [LAB.x - 1.9, 3.3, LAB.z - 3, 0.25, 3.3, 0.25, 'wood'],
  [LAB.x + 1.9, 3.3, LAB.z - 3, 0.25, 3.3, 0.25, 'wood'],
  [LAB.x, 3.5, LAB.z - 3, 4.4, 0.22, 0.32, 'wood'],
);
// 이슬: x, 바닥 높이, z
const DEWS = [
  [3, 0, 0], [-3.4, 1, -2.6], [0, 0.3, -8], [1.5, 1, -12.6], [6.4, 1.7, -14.2],
  [10, 1.7, -15], [10.4, 2, -21.3], [15.6, 2, -18], [18.6, 2.8, -19.5], [19.5, 3.7, -23.8],
];

/* ===== 2. 화면 준비 ===== */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const T = THREE, canvas = $('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: true });
renderer.outputEncoding = T.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
let pixelRatio = Math.min(devicePixelRatio || 1, 1.75);
const scene = new T.Scene();
const dusk = { value: 0 };              // 0 낮, 1 밤
scene.fog = new T.Fog('#ffc9a6', 28, 75);
const camera = new T.PerspectiveCamera(52, 1, 0.1, 200);

// 하늘은 큰 공 안쪽에 위아래로 색을 칠한 것. 젤리에 비치는 빛도 여기서 얻는다.
const sky = new T.Mesh(new T.SphereGeometry(120, 24, 16), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: { night: dusk },
  vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying float h;uniform float night;void main(){vec3 a=mix(vec3(1.,.58,.38),vec3(.10,.09,.24),night),b=mix(vec3(.36,.62,.72),vec3(.015,.03,.10),night);gl_FragColor=vec4(mix(a,b,smoothstep(-.05,.65,h)),1.);\n#include <encodings_fragment>\n}',
}));
scene.add(sky);
{
  const room = new T.Scene(), glow = new T.MeshBasicMaterial({ color: '#ffffff' });
  glow.color.multiplyScalar(3);
  room.add(sky.clone());
  const lamp = new T.Mesh(new T.BoxGeometry(50, 1, 30), glow);
  lamp.position.set(-20, 70, 30);
  room.add(lamp);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(room, 0.02, 0.1, 300).texture;
}
const hemi = new T.HemisphereLight('#fff2e2', '#a86f7c', 0.32);
scene.add(hemi);
const sun = new T.DirectionalLight('#fff0d8', 0.72);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);

/* ===== 3. 회색 발판과 꽃 ===== */
// 격자 무늬가 있어야 거리와 속도를 눈으로 가늠하기 쉽다.
function gridTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d9d4d6'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#b3abb1'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.encoding = T.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}
const blockMat = new T.MeshStandardMaterial({ map: gridTexture(), roughness: 0.9, envMapIntensity: 0.35 });
const COLORS = { scale: '#ffd166', bridge: '#7fd6c4', wood: '#a8653f' };
const boxes = BLOCKS.map(([x, y, z, w, h, d, kind]) => {
  const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv, n = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {      // 1칸 = 1m
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    uv.setXY(i, uv.getX(i) * (nx > 0.5 ? d : w), uv.getY(i) * (ny > 0.5 ? d : h));
  }
  const m = new T.Mesh(geo, kind ? blockMat.clone() : blockMat);
  if (kind) m.material.color.set(COLORS[kind]);
  m.position.set(x, y - h / 2, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return { x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y, z0: z - d / 2, z1: z + d / 2, x, z, h, top: y, mesh: m, kind };
});
const scale = boxes.find(b => b.kind === 'scale'), bridge = boxes.find(b => b.kind === 'bridge');
function setTop(b, y) { b.y1 = y; b.y0 = y - b.h; b.mesh.position.y = y - b.h / 2; }

// 공중에 떠 있는 글자판. write로 글을 바꾼다.
function makeSign(width) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 640; c.height = 140;
  const map = new T.CanvasTexture(c);
  map.encoding = T.sRGBEncoding;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, fog: false }));
  sprite.scale.set(width, width * 140 / 640, 1);
  scene.add(sprite);
  let shownText = '';
  return { sprite, write(text) {
    if (text === shownText) return;
    shownText = text;
    g.clearRect(0, 0, 640, 140);
    g.font = '800 54px Paperlogy, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(632, g.measureText(text).width + 64), x = 320 - w / 2;
    g.fillStyle = '#fffaf2'; g.beginPath(); g.roundRect ? g.roundRect(x, 6, w, 128, 38) : g.rect(x, 6, w, 128); g.fill();
    g.fillStyle = '#123c3a'; g.fillText(text, 320, 74, 590);
    map.needsUpdate = true;
  } };
}
const sign = makeSign(3.9);

const dewMat = new T.MeshPhysicalMaterial({ color: '#0f6be8', roughness: 0.12, clearcoat: 0.6, transparent: true, opacity: 0.92, envMapIntensity: 0.3 });
const dewGeo = new T.SphereGeometry(0.2, 20, 16);
const dews = DEWS.map(([x, y, z]) => {
  const m = new T.Mesh(dewGeo, dewMat);
  m.castShadow = true; scene.add(m);
  return { x, y: y + 0.45, z, m, eaten: 0 };       // eaten: 0 그대로, 그다음 0에서 1까지 몸속으로 빨려 든다
});

const flower = new T.Group();
{
  const mat = c => new T.MeshStandardMaterial({ color: c, roughness: 0.55, envMapIntensity: 0.6 });
  const add = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; flower.add(o); return o; };
  const stem = mat('#4f9a52'), petal = mat('#ee5a3a');
  add(new T.CylinderGeometry(0.09, 0.13, 2.4, 10), stem, 0, 1.2, 0);
  for (const s of [-1, 1]) {
    const leaf = add(new T.SphereGeometry(0.5, 16, 10), stem, s * 0.5, 0.6, 0);
    leaf.scale.set(1, 0.16, 0.45); leaf.rotation.z = s * 0.5;
  }
  const head = new T.Group();
  head.position.y = 2.5; head.rotation.x = 0.5; flower.add(head);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, p = new T.Mesh(new T.SphereGeometry(0.42, 16, 12), petal);
    p.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
    p.scale.set(1.15, 0.62, 0.3); p.rotation.z = a; p.castShadow = true; head.add(p);
  }
  const core = new T.Mesh(new T.SphereGeometry(0.42, 20, 14), mat('#ffd166'));
  core.scale.z = 0.6; core.position.z = 0.08; head.add(core);
  flower.position.set(GOAL.x, GOAL.y, GOAL.z);
  scene.add(flower);
}

/* ===== 4. 슬라임 모습 ===== */
const slime = new T.Group();           // 이 묶음의 행렬 하나로 눌림과 기울임을 표현한다
slime.matrixAutoUpdate = false;
scene.add(slime);
const jellyTime = { value: 0 }, ripple = { value: 0 }, glow = { value: 0 };
{
  const profile = [];                  // 물방울 떡 모양의 옆선을 한 바퀴 돌려 만든다
  for (let i = 0; i <= 32; i++) {
    const a = -Math.PI / 2 + i / 32 * Math.PI, c = Math.cos(a), s = Math.sin(a);
    profile.push(new T.Vector2(Math.max(0.0001, 0.62 * Math.pow(c, 0.8) * (1 - 0.14 * s)), 0.46 + 0.46 * s));
  }
  const skin = new T.MeshPhysicalMaterial({
    color: '#0fbd8c', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.84, envMapIntensity: 0.6,
  });
  skin.onBeforeCompile = s => {
    s.uniforms.uTime = jellyTime; s.uniforms.uRipple = ripple; s.uniforms.uGlow = glow;
    s.vertexShader = 'uniform float uTime,uRipple;\n' + s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed += normal * uRipple * (sin(position.y*9. - uTime*16.) + sin(position.x*7. + uTime*13.)) * .5;');
    // 가장자리를 밝게 해서 빛이 젤리를 통과하는 느낌을 낸다
    s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nfloat rim = pow(clamp(1. - abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.2);\ntotalEmissiveRadiance += vec3(.32,.95,.7) * rim * .4 * (1. + uGlow) + vec3(.0,.08,.06) + vec3(.25,.75,.45) * uGlow;');
  };
  const body = new T.Mesh(new T.LatheGeometry(profile, 48), skin);
  body.castShadow = true; body.renderOrder = 2;
  slime.add(body);
  const inner = new T.Mesh(new T.SphereGeometry(0.3, 24, 16), new T.MeshStandardMaterial({ color: '#0f9c86', emissive: '#0b7f6d', emissiveIntensity: 0.5, roughness: 0.6 }));
  inner.position.y = 0.36; inner.scale.y = 0.8; slime.add(inner);
  const bubble = new T.MeshBasicMaterial({ color: '#c9fff0', transparent: true, opacity: 0.75 });
  for (const [x, y, z, r] of [[0.32, 0.55, -0.2, 0.05], [-0.36, 0.36, -0.12, 0.07], [0.1, 0.74, -0.18, 0.04], [-0.14, 0.66, -0.3, 0.05], [0.4, 0.28, 0.1, 0.04]]) {
    const b = new T.Mesh(new T.SphereGeometry(r, 10, 8), bubble); b.position.set(x, y, z); slime.add(b);
  }
}
const eyes = [], face = [];
{
  const dark = new T.MeshStandardMaterial({ color: '#0d2b2a', roughness: 0.15 }), white = new T.MeshBasicMaterial({ color: '#ffffff' });
  for (const s of [-1, 1]) {
    const e = new T.Group();
    const ball = new T.Mesh(new T.SphereGeometry(0.088, 18, 14), dark); ball.scale.set(1, 1.25, 0.55);
    const shine = new T.Mesh(new T.SphereGeometry(0.028, 8, 8), white); shine.position.set(0.028, 0.045, 0.045);
    e.add(ball, shine); e.position.set(s * 0.2, 0.55, 0.575); e.rotation.y = s * 0.33;
    e.traverse(o => { o.renderOrder = 3; });
    slime.add(e); eyes.push(e);
  }
  const mouth = new T.Mesh(new T.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), dark);
  mouth.position.set(0, 0.43, 0.64); mouth.rotation.z = Math.PI; mouth.renderOrder = 3; slime.add(mouth);
  face.push(...eyes, mouth);
}
const lamp = new T.PointLight('#9dffd2', 0, 11, 1.6);
scene.add(lamp);
// 발밑 그림자: 어디에 내려앉을지 알려 준다
const spot = new T.Mesh(new T.CircleGeometry(0.55, 32), new T.MeshBasicMaterial({ color: '#4b2f3a', transparent: true, opacity: 0.35, depthWrite: false }));
spot.rotation.x = -Math.PI / 2; scene.add(spot);

// 착지할 때 튀는 젤리 방울. 미리 만들어 두고 돌려 쓴다.
const drops = Array.from({ length: 24 }, () => {
  const m = new T.Mesh(dropGeo(), dropMat()); m.visible = false; scene.add(m);
  return { m, v: new T.Vector3(), life: 0 };
});
function dropGeo() { return dropGeo.g ||= new T.SphereGeometry(0.075, 10, 8); }
function dropMat() { return dropMat.m ||= new T.MeshStandardMaterial({ color: '#35d9b8', roughness: 0.15 }); }
let nextDrop = 0;
function splash(n, power) {
  for (let i = 0; i < n; i++) {
    const d = drops[nextDrop++ % drops.length], a = Math.random() * Math.PI * 2, s = 1 + Math.random() * power * 0.22;
    d.m.position.set(pos.x + Math.cos(a) * radius, pos.y - radius + 0.08, pos.z + Math.sin(a) * radius);
    d.v.set(Math.cos(a) * s, 1.5 + Math.random() * power * 0.2, Math.sin(a) * s);
    d.life = 0.7; d.m.visible = true;
  }
}

/* ===== 5. 움직임과 부딪힘 ===== */
const START = new T.Vector3(0, START_RADIUS, 2.5);
const pos = START.clone(), vel = new T.Vector3(), prevPos = pos.clone(), safe = new T.Vector3(0, 0, 2.5);
let grounded = false, coyote = 0, wantJump = 0, facing = 0.35, falls = 0, time = 0, playing = false, finished = false;
let mass = WEIGHT.start, radius = START_RADIUS, standing = null, opened = false, shake = 0, inLab = false;
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const input = { x: 0, y: 0, jump: false };   // x 오른쪽, y 앞쪽 (-1 ~ 1)
let camYaw = 0, camPitch = 0.36, camDist = 7, lift = 0;

// 부피가 무게를 따라가므로 반지름은 세제곱근만큼 커진다. 무게가 8배면 반지름은 2배.
const radiusOf = g => START_RADIUS * Math.cbrt(g / WEIGHT.start);
const heavy = () => clamp((mass - WEIGHT.start) / (WEIGHT.max - WEIGHT.start), 0, 1);   // 0 가벼움, 1 가장 무거움
function setMass(g) { mass = clamp(g, WEIGHT.start, WEIGHT.max); showWeight(); }

// 용수철: 늘어난 만큼 당기고(단단함), 빠른 만큼 붙잡는다(멈추는 힘)
class Spring {
  constructor() { this.x = 0; this.v = 0; }
  step(target, dt) {
    const m = mass / WEIGHT.start;                  // 무거울수록 느리고 크게 출렁인다
    this.v += ((target - this.x) * JELLY.stiff * m ** -0.6 - this.v * JELLY.damp * m ** -0.35) * dt;
    this.x += this.v * dt;
  }
}
const squash = new Spring(), leanX = new Spring(), leanZ = new Spring();

function collide() {
  let landing = 0, touching = false;
  standing = null;
  for (const b of boxes) {
    // 상자에서 공의 중심에 가장 가까운 점을 찾아, 겹친 만큼 밀어낸다
    const cx = clamp(pos.x, b.x0, b.x1), cy = clamp(pos.y, b.y0, b.y1), cz = clamp(pos.z, b.z0, b.z1);
    let nx = pos.x - cx, ny = pos.y - cy, nz = pos.z - cz;
    const dist = Math.hypot(nx, ny, nz);
    if (dist >= radius || dist < 1e-6) continue;
    nx /= dist; ny /= dist; nz /= dist;
    const push = radius - dist;
    pos.x += nx * push; pos.y += ny * push; pos.z += nz * push;
    const into = vel.x * nx + vel.y * ny + vel.z * nz;
    if (into < 0) { vel.x -= nx * into; vel.y -= ny * into; vel.z -= nz * into; }
    if (ny > 0.6) {
      touching = true; standing = b; landing = Math.max(landing, -into);
      // 발판 안쪽에 있을 때만 되돌아올 자리로 기억한다
      if (pos.x > b.x0 + 0.5 && pos.x < b.x1 - 0.5 && pos.z > b.z0 + 0.5 && pos.z < b.z1 - 0.5) safe.set(pos.x, b.y1, pos.z);
    } else if (into < -2) squash.v += -into * 0.35;   // 벽에 부딪히면 위로 길쭉해진다
  }
  return { touching, landing };
}

function step(dt) {
  prevPos.copy(pos);
  if (playing && !finished) time += dt;
  const h = heavy(), grow = (radiusOf(mass) - radius) * (1 - Math.exp(-8 * dt));
  radius += grow; pos.y += grow;                   // 발은 바닥에 둔 채 위로 커진다
  const sin = Math.sin(camYaw), cos = Math.cos(camYaw);
  let ix = playing && !finished ? input.x : 0, iy = playing && !finished ? input.y : 0;
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  const tx = (ix * cos - iy * sin) * SPEED * (1 - 0.15 * h), tz = (-ix * sin - iy * cos) * SPEED * (1 - 0.15 * h);
  let slideX = 0, slideZ = 0;                      // 많이 휜 잎에서는 미끄러진다
  for (const l of leaves) if (l.on && l.slope < -0.4) { slideX = -l.slope * 4 * l.dx; slideZ = -l.slope * 4 * l.dz; }
  const grip = 1 - Math.exp(-(grounded ? 12 : 5) * (1 - 0.45 * h) * dt);
  const ax = (tx + slideX - vel.x) * grip, az = (tz + slideZ - vel.z) * grip;
  vel.x += ax; vel.z += az;
  if (len > 0.1) {
    let d = Math.atan2(tx, tz) - facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    facing += d * (1 - Math.exp(-12 * dt));
  }

  coyote = grounded ? 0.1 : coyote - dt;            // 발판 끝을 막 지났을 때도 잠깐은 뛸 수 있다
  wantJump -= dt;
  if (wantJump > 0 && coyote > 0 && playing && !finished) {
    vel.y = JELLY.power * (1 - 0.1 * h); wantJump = 0; coyote = 0; grounded = false;
    squash.v += 7; boing(300 - 130 * h, 520 - 220 * h);
  }
  if (!input.jump && vel.y > 3) vel.y -= 26 * dt;   // 짧게 누르면 낮게 뛴다
  vel.y = Math.max(vel.y - GRAVITY * dt, -22);
  pos.addScaledVector(vel, dt);

  const wasGrounded = grounded, hit = collide();
  for (const l of leaves) {
    const landing = l.touch(prevPos.y);
    if (landing >= 0) { hit.touching = true; hit.landing = Math.max(hit.landing, landing); }
    l.step(dt);
  }
  for (const c of chimes) stepChime(c, dt);
  grounded = hit.touching && vel.y < 1;
  if (grounded && !wasGrounded && hit.landing > 2) {
    squash.v -= hit.landing * (0.95 + 0.15 * h);                 // 세게 떨어질수록 더 납작해진다
    if (hit.landing > 5) { splash(Math.min(10, hit.landing | 0) + Math.round(8 * h), hit.landing); boing(210 - 100 * h, 120 - 60 * h); shake = calm ? 0 : h * hit.landing * 0.012; }
  }
  squash.step(grounded ? -0.1 * h : clamp(Math.abs(vel.y) * 0.022, 0, 0.22), dt);
  squash.x = clamp(squash.x, -0.55, 0.6);
  leanX.step(clamp(-ax / dt * 0.007, -0.35, 0.35), dt);
  leanZ.step(clamp(-az / dt * 0.007, -0.35, 0.35), dt);

  for (const d of dews) {
    if (!d.eaten && playing && !finished && Math.hypot(pos.x - d.x, pos.y - d.y, pos.z - d.z) < radius + 0.3) {
      d.eaten = 0.001; setMass(mass + WEIGHT.dew); squash.v += 3; boing(620, 980);
    }
  }
  // 저울은 무게만큼 내려가고, 바라는 무게가 되면 다리가 올라와 그대로 남는다
  const load = standing === scale ? Math.min(1, mass / WEIGHT.need) : 0;
  setTop(scale, scale.y1 + (scale.top - 0.6 * load - scale.y1) * (1 - Math.exp(-6 * dt)));
  if (load === 1 && !opened) { opened = true; setTop(bridge, -3); boing(260, 780); }
  if (opened && bridge.y1 < bridge.top) setTop(bridge, Math.min(bridge.top, bridge.y1 + 7 * dt));

  if (pos.y < FALL_Y) {
    falls++; pos.copy(safe); pos.y += radius + 1.5; vel.set(0, 0, 0); prevPos.copy(pos); wantJump = 0;
  }
  if (playing && !finished && Math.hypot(pos.x - GOAL.x, pos.z - GOAL.z) < 1.3 && pos.y > GOAL.y) finish();
}

/* ===== 6. 반응 세 가지: 나뭇잎, 풍경, 나방 ===== */
// --- 나뭇잎: 다이빙대처럼, 무거울수록 그리고 끝에 설수록 더 휜다 ---
const LEAF = { perGram: 0.005, max: 2.45, stiff: 42, damp: 3.4 };   // 100g이 끝에 서면 0.5m 내려간다
function makeLeaf(x, y, z, angle, len, half) {
  const NS = 26, NT = 8, geo = new T.PlaneGeometry(1, 1, NT, NS);
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ color: '#4fa64a', roughness: 0.5, side: T.DoubleSide, envMapIntensity: 0.4 }));
  const rib = new T.Mesh(new T.PlaneGeometry(1, 1, 1, NS), new T.MeshStandardMaterial({ color: '#b9dc7c', roughness: 0.6, side: T.DoubleSide, envMapIntensity: 0.4 }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = rib.frustumCulled = false;
  scene.add(mesh, rib);
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const leaf = {
    bend: 0, v: 0, on: false, u: 0, slope: 0, dx, dz,
    width: u => half * Math.pow(Math.sin(Math.PI * (0.1 + 0.87 * u)), 0.6),
    height: u => y + 0.22 * Math.sin(Math.PI * u) - leaf.bend * u * u,
    // 슬라임이 잎 위에 있으면 올려 두고, 내려앉은 세기를 돌려준다. 아래에서는 그냥 지나간다.
    touch(oldY) {
      const px = pos.x - x, pz = pos.z - z, along = px * dx + pz * dz, side = Math.abs(pz * dx - px * dz), u = along / len;
      const was = leaf.on;
      leaf.on = false;
      if (u < 0 || u > 1 || side > leaf.width(u) + 0.1 || vel.y > 0.5) return -1;
      const top = leaf.height(u), feet = pos.y - radius;
      if (feet > top + (was ? 0.3 : 0.02) || oldY - radius < top - 0.3) return -1;
      const hit = Math.max(0, -vel.y);
      pos.y = top + radius; vel.y = 0;
      leaf.on = true; leaf.u = u; leaf.slope = -2 * leaf.bend * u / len;
      if (!was) leaf.v += hit * mass * 0.0035 * u;   // 뛰어내리면 한 번 더 출렁
      return was ? 0 : hit;
    },
    step(dt) {
      const goal = leaf.on ? Math.min(LEAF.max, mass * LEAF.perGram * leaf.u) : 0;
      leaf.v += ((goal - leaf.bend) * LEAF.stiff - leaf.v * LEAF.damp * (leaf.on ? 2 : 1)) * dt;
      leaf.bend = clamp(leaf.bend + leaf.v * dt, -0.7, LEAF.max + 0.05);
    },
    draw() {
      for (const [m, across, lift, thin] of [[mesh, NT, 0, 1], [rib, 1, 0.015, 0.05]]) {
        const p = m.geometry.attributes.position;
        for (let i = 0, n = 0; i <= NS; i++) for (let j = 0; j <= across; j++, n++) {
          const u = i / NS, t = (j / across * 2 - 1), w = leaf.width(u) * thin;
          p.setXYZ(n, x + dx * u * len - dz * t * w, leaf.height(u) + lift + (thin === 1 ? 0.12 * t * t : 0), z + dz * u * len + dx * t * w);
        }
        p.needsUpdate = true;
        m.geometry.computeVertexNormals();
      }
    },
  };
  return leaf;
}
const leaves = [makeLeaf(LAB.x - 10.4, 2.6, LAB.z - 3.2, 0, 5.6, 1.35)];

// --- 풍경: 줄에 매달린 그네. 부딪힌 빠르기만큼 밀리고, 흔들림은 점점 줄어든다 ---
const NOTES = [523, 587, 659, 784, 880];
let rings = 0;
function makeChime(x, top, z) {
  const metal = new T.MeshStandardMaterial({ color: '#f0b545', roughness: 0.22, metalness: 0.55 });
  const string = new T.MeshStandardMaterial({ color: '#5b3a2c' });
  return NOTES.map((note, i) => {
    const len = 2.95 - i * 0.12, g = new T.Group();
    const tube = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, len - 0.8, 16), metal);
    tube.position.y = -0.8 - (len - 0.8) / 2; tube.castShadow = true;
    const rope = new T.Mesh(new T.CylinderGeometry(0.015, 0.015, 0.8, 6), string);
    rope.position.y = -0.4;
    g.add(tube, rope); g.position.set(x + (i - 2) * 0.62, top, z); scene.add(g);
    return { g, len, note, x: x + (i - 2) * 0.62, top, z, ox: 0, oz: 0, vx: 0, vz: 0, quiet: 0 };   // ox, oz: 끝이 밀려난 거리
  });
}
const chimes = [makeChime(LAB.x, 3.28, LAB.z - 3)];
function ring(tube, speed) {
  if (tube.quiet > 0 || speed < 0.4) return;
  tube.quiet = 0.18; rings++;
  if (!audio || !soundOn) return;
  const t = audio.currentTime, loud = clamp(speed / 7, 0.15, 1) * 0.12;
  for (const [ratio, vol, len] of [[1, 1, 1.8], [2.76, 0.45, 0.9], [5.4, 0.2, 0.4]]) {
    const o = audio.createOscillator(), a = audio.createGain();
    o.frequency.value = tube.note * ratio;
    a.gain.setValueAtTime(loud * vol, t);
    a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(a).connect(audio.destination); o.start(t); o.stop(t + len);
  }
}
function stepChime(tubes, dt) {
  for (const c of tubes) {
    c.quiet -= dt;
    c.vx += (-GRAVITY / c.len * c.ox - 0.7 * c.vx + Math.sin(time * 1.7 + c.x) * 0.15) * dt;
    c.vz += (-GRAVITY / c.len * c.oz - 0.7 * c.vz) * dt;
    const down = clamp((c.top - pos.y) / c.len, 0, 1);         // 슬라임 높이에서 관이 밀려난 비율
    if (down > 0.27 && pos.y - radius < c.top && pos.y + radius > c.top - c.len) {
      const dx = c.x + c.ox * down - pos.x, dz = c.z + c.oz * down - pos.z, d = Math.hypot(dx, dz), gap = radius + 0.11 - d;
      if (gap > 0 && d > 0.001) {
        const nx = dx / d, nz = dz / d, hit = (vel.x - c.vx * down) * nx + (vel.z - c.vz * down) * nz;
        c.ox += nx * gap / down; c.oz += nz * gap / down;
        if (hit > 0) { c.vx += nx * hit * 1.2 / down; c.vz += nz * hit * 1.2 / down; ring(c, hit); }
      }
    }
    c.ox += c.vx * dt; c.oz += c.vz * dt;
    const far = Math.hypot(c.ox, c.oz), max = c.len * 0.8;
    if (far > max) { c.ox *= max / far; c.oz *= max / far; c.vx *= 0.5; c.vz *= 0.5; }
  }
  for (let i = 0; i < tubes.length - 1; i++) {                  // 옆 관끼리도 부딪혀 울린다
    const a = tubes[i], b = tubes[i + 1];
    if (Math.abs(a.oz - b.oz) > 0.22 || b.x + b.ox - a.x - a.ox > 0.23) continue;
    const speed = a.vx - b.vx;
    if (speed > 0) { [a.vx, b.vx] = [b.vx, a.vx]; ring(a, speed); ring(b, speed); }
  }
}
const mDown = new T.Vector3(0, -1, 0), mTo = new T.Vector3();
function drawChime(tubes) {
  for (const c of tubes) {
    mTo.set(c.ox, -Math.sqrt(Math.max(0.1, c.len * c.len - c.ox * c.ox - c.oz * c.oz)), c.oz).normalize();
    c.g.quaternion.setFromUnitVectors(mDown, mTo);
  }
}

// --- 나방: 평소에는 집 둘레를 떠돌다가, 빛이 켜지면 슬라임을 맴돈다 ---
const MOTH = { see: 13, calm: 1.6, fast: 5.5 };
let glowing = false;
function makeMoths(x, y, z, count) {
  const wing = new T.Shape();
  wing.moveTo(0, 0.02); wing.quadraticCurveTo(0.12, 0.2, 0.3, 0.16); wing.quadraticCurveTo(0.3, 0, 0.17, -0.03); wing.quadraticCurveTo(0.17, -0.17, 0, -0.1);
  const wingGeo = new T.ShapeGeometry(wing, 6).rotateX(-Math.PI / 2);
  const bodyGeo = new T.SphereGeometry(0.05, 8, 8).scale(0.8, 0.8, 2.4);
  const bodyMat = new T.MeshStandardMaterial({ color: '#6b4a3a' });
  const mats = ['#fff0c4', '#ffd3b0', '#e8dcff'].map(c => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, side: T.DoubleSide }));
  return Array.from({ length: count }, (_, i) => {
    const g = new T.Group(), l = new T.Mesh(wingGeo, mats[i % 3]), r = new T.Mesh(wingGeo, mats[i % 3]);
    l.scale.x = -1;
    g.add(new T.Mesh(bodyGeo, bodyMat), l, r); scene.add(g);
    const a = i / count * Math.PI * 2;
    g.position.set(x + Math.cos(a) * 3, y + Math.sin(i * 2.4), z + Math.sin(a) * 2.5);
    return { g, l, r, i, home: new T.Vector3(x, y, z), v: new T.Vector3(), near: false };
  });
}
const moths = makeMoths(LAB.x + 10, 2.1, LAB.z - 1, 14);
const aim3 = new T.Vector3();
function stepMoths(dt) {
  for (const m of moths) {
    const p = m.g.position, n = m.i, near = glowing && p.distanceTo(pos) < MOTH.see;
    if (m.near && !near) m.v.add(aim3.copy(p).sub(pos).setLength(5));   // 빛이 꺼지면 화들짝 흩어진다
    m.near = near;
    const turn = n * 2.4 + clock * (near ? 1.8 + n % 4 * 0.35 : 0.35 + n % 3 * 0.1) * (n % 2 ? 1 : -1);
    if (near) aim3.set(pos.x + Math.cos(turn) * (radius + 0.45 + n % 3 * 0.25), pos.y + 0.35 + Math.sin(turn * 1.7 + n) * 0.45, pos.z + Math.sin(turn) * (radius + 0.45 + n % 3 * 0.25));
    else aim3.set(m.home.x + Math.cos(turn) * (1.5 + n % 5 * 0.5), m.home.y + Math.sin(turn * 2.3 + n) * 0.8, m.home.z + Math.sin(turn * 0.8) * (1.5 + n % 4 * 0.6));
    aim3.y += Math.sin(clock * 9 + n * 5) * 0.18;                       // 팔랑거림
    aim3.sub(p).multiplyScalar(near ? 5 : 2).clampLength(0, near ? MOTH.fast : MOTH.calm);
    m.v.lerp(aim3, 1 - Math.exp(-(near ? 6 : 2.5) * dt));
    p.addScaledVector(m.v, dt);
    if (m.v.x * m.v.x + m.v.z * m.v.z > 0.01) m.g.rotation.y = Math.atan2(m.v.x, m.v.z);
    const flap = Math.sin(clock * (near ? 34 : 20) + n) * 0.9;
    m.l.rotation.z = -flap; m.r.rotation.z = flap;
  }
}
function setGlow(on) {
  glowing = on;
  $('glow').setAttribute('aria-pressed', on);
  boing(on ? 500 : 800, on ? 1000 : 400);
}

// 실험실 안내: 가장 가까운 장치에 대해 알려 준다
function labText() {
  const at = shown.x - LAB.x, l = leaves[0];
  if (l.on) return `${mass}g: ${Math.max(0, l.bend).toFixed(1)}m 휘었어요`;
  if (at < -4.5) return '계단을 올라 나뭇잎 끝에 서 보세요';
  if (at < 4.5) return '풍경에 부딪혀 보세요';
  return glowing ? '나방이 빛에 모여요' : touch ? '빛 버튼을 눌러 보세요' : 'E를 눌러 빛을 켜 보세요';
}

const duskColors = [new T.Color('#ffc9a6'), new T.Color('#1c1a3d')];
let envMats = null;
function drawReactions(dt) {
  if (inLab) {
    for (const l of leaves) l.draw();
    chimes.forEach(drawChime);
    stepMoths(dt);
    const text = labText();
    if ($('say').textContent !== text) $('say').textContent = text;
  }
  // 나방이 사는 오른쪽으로 가면 저녁이 된다
  const night = inLab ? T.MathUtils.smoothstep(shown.x, LAB.x + 3, LAB.x + 8) : 0;
  dusk.value += (night - dusk.value) * (1 - Math.exp(-3 * dt));
  glow.value += ((glowing ? 1 : 0) - glow.value) * (1 - Math.exp(-10 * dt));
  const d = dusk.value;
  sun.intensity = 0.72 - 0.6 * d; hemi.intensity = 0.32 - 0.16 * d;
  scene.fog.color.lerpColors(duskColors[0], duskColors[1], d);
  lamp.position.set(shown.x, shown.y + 0.5, shown.z);
  lamp.intensity = glow.value * (0.5 + 1.5 * d) * (1 + Math.sin(clock * 3) * 0.08);
  if (!envMats) {
    envMats = new Map();
    scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) envMats.set(o.material, o.material.envMapIntensity); });
  }
  for (const [m, base] of envMats) m.envMapIntensity = base * (1 - 0.8 * d);
}

/* ===== 7. 카메라 ===== */
const eye = new T.Vector3(), look = new T.Vector3(), dir = new T.Vector3();
// 슬라임에서 카메라로 선을 그어, 발판에 막히면 그 앞까지만 물러난다
function clearDistance(from, d, max) {
  const pad = 0.3;
  for (const b of boxes) {
    let near = 0, far = max;
    for (const [o, v, lo, hi] of [[from.x, d.x, b.x0, b.x1], [from.y, d.y, b.y0, b.y1], [from.z, d.z, b.z0, b.z1]]) {
      if (Math.abs(v) < 1e-6) { if (o < lo - pad || o > hi + pad) far = -1; continue; }
      const a = (lo - pad - o) / v, c = (hi + pad - o) / v;
      near = Math.max(near, Math.min(a, c)); far = Math.min(far, Math.max(a, c));
    }
    if (near <= far && near > 0) max = Math.min(max, near);
  }
  return max;
}
function moveCamera(dt, p) {
  if (playing && !dragging) camYaw -= input.x * 0.9 * dt;         // 옆으로 가면 카메라도 천천히 따라 돈다
  const goal = dir.set(p.x, p.y + 0.7, p.z);
  if (look.distanceTo(goal) > 6) look.copy(goal);
  look.x = goal.x; look.z = goal.z;
  look.y += (goal.y - look.y) * (1 - Math.exp(-9 * dt));
  const max = innerWidth < innerHeight ? 9 : 7;
  const aim = pitch => dir.set(Math.sin(camYaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(camYaw) * Math.cos(pitch));
  let up = 0;                                      // 벽이 가까우면 코앞으로 당기지 말고 위로 올라가서 본다
  while (camPitch + up < 1.3 && clearDistance(look, aim(camPitch + up), max) < 4.5) up += 0.1;
  lift += (up - lift) * (1 - Math.exp(-7 * dt));
  const want = clearDistance(look, aim(Math.min(1.4, camPitch + lift)), max);
  camDist = want < camDist ? want : camDist + (want - camDist) * (1 - Math.exp(-4 * dt));
  eye.copy(look).addScaledVector(dir, camDist);
  camera.position.copy(eye);
  camera.lookAt(look);
  shake *= Math.exp(-9 * dt);
  camera.position.y += Math.sin(clock * 55) * shake;
}

/* ===== 8. 그리기 ===== */
const mSlime = new T.Matrix4(), mTurn = new T.Matrix4(), shown = new T.Vector3();
let clock = 0.5;
function draw(dt, alpha) {
  clock += dt;
  shown.lerpVectors(prevPos, pos, alpha);
  const sy = 1 + squash.x + Math.sin(clock * 2.6) * 0.018, sw = 1 / Math.sqrt(sy);   // 납작해진 만큼 옆으로 퍼진다
  const k = radius / 0.5;                          // 모양은 반지름 0.5m에 맞춰 만들었다
  mSlime.set(sw * k, leanX.x * k, 0, shown.x, 0, sy * k, 0, shown.y - radius, 0, leanZ.x * k, sw * k, shown.z, 0, 0, 0, 1);
  slime.matrix.multiplyMatrices(mSlime, mTurn.makeRotationY(facing));
  slime.matrixWorldNeedsUpdate = true;
  jellyTime.value = clock;
  ripple.value += (clamp(Math.abs(squash.v) * 0.008, 0, 0.035) - ripple.value) * Math.min(1, dt * 14);
  const blink = clock % 3.4 < 0.12 ? 0.1 : 1;
  // 뒤에서 볼 때 얼굴이 몸을 뚫고 보이지 않게 한다
  const front = Math.sin(facing) * (camera.position.x - shown.x) + Math.cos(facing) * (camera.position.z - shown.z) > -0.6;
  for (const e of face) e.visible = front;
  eyes.forEach(e => { e.scale.y = blink; });

  let floor = -99;
  for (const b of boxes) if (shown.x > b.x0 && shown.x < b.x1 && shown.z > b.z0 && shown.z < b.z1 && b.y1 <= shown.y && b.y1 > floor) floor = b.y1;
  for (const l of leaves) if (l.on) floor = shown.y - radius + 0.03;
  spot.visible = floor > -99;
  spot.position.set(shown.x, floor + 0.015, shown.z);
  spot.scale.setScalar(clamp(1.1 - (shown.y - floor) * 0.12, 0.5, 1.1) * k);

  dews.forEach((d, i) => {
    d.m.visible = d.eaten < 1;
    if (!d.eaten) d.m.position.set(d.x, d.y + Math.sin(clock * 2 + i) * 0.07, d.z);
    else if (d.eaten < 1) {
      d.eaten = Math.min(1, d.eaten + dt * 2.5);
      d.m.position.lerp(shown, d.eaten);
    }
    d.m.scale.setScalar(1 - d.eaten * 0.9);
  });
  bridge.mesh.visible = opened;
  sign.sprite.position.set(scale.x, scale.top + 3.1, scale.z);
  sign.write(opened ? '다리가 열렸어요!' : standing === scale ? `${mass}g / ${WEIGHT.need}g` : `저울: ${WEIGHT.need}g 필요`);

  for (const d of drops) if (d.life > 0) {
    d.life -= dt; d.v.y -= 14 * dt; d.m.position.addScaledVector(d.v, dt);
    d.m.scale.setScalar(clamp(d.life * 2, 0.01, 1)); d.m.visible = d.life > 0;
  }
  flower.rotation.z = Math.sin(clock * 1.3) * 0.04;
  flower.rotation.y = finished ? flower.rotation.y + dt * 2 : 0.35;
  drawReactions(dt);
  moveCamera(dt, shown);
  sky.position.copy(camera.position);
  sun.target.position.copy(shown);
  sun.position.set(shown.x - 9, shown.y + 20, shown.z + 8);
  renderer.render(scene, camera);
}

const STEP = 1 / 120;
let last = 0, rest = 0, slow = 0;
function advance(dt) {
  rest += dt;
  while (rest >= STEP) { step(STEP); rest -= STEP; }
  draw(dt, rest / STEP);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000; last = now;
  advance(clamp(raw, 0, 0.05));
  // 느린 컴퓨터에서는 화면을 조금 거칠게 그려 속도를 지킨다
  slow = raw > 0.028 && raw < 0.5 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && pixelRatio > 0.7) { pixelRatio = Math.max(0.7, pixelRatio * 0.8); slow = 0; resize(); }
}
function resize() {
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // 첫 화면에서는 글자와 겹치지 않게 슬라임을 한쪽으로 옮겨 보여 준다
  // 세로 화면에서 조절 창을 열면 슬라임이 가려지지 않게 아래로 내린다
  if (playing && innerWidth < innerHeight && !$('lab').hidden) camera.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * 0.17, innerWidth, innerHeight);
  else if (playing) camera.clearViewOffset();
  else if (innerWidth > innerHeight) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight);
  else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.14, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

/* ===== 9. 소리 ===== */
let audio = null, soundOn = true;
function boing(from, to) {
  if (!audio || !soundOn) return;
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + 0.14);
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + 0.21);
}

/* ===== 10. 조작 ===== */
const keys = new Set();
const KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'j', KeyE: 'e' };
function readKeys() {
  input.x = keys.has('r') - keys.has('l');
  input.y = keys.has('u') - keys.has('d');
  input.jump = keys.has('j');
}
addEventListener('keydown', e => {
  const k = KEYMAP[e.code];
  if (!k || !playing || finished || e.target.matches('input,button')) return;
  e.preventDefault();
  if (k === 'e') { if (!e.repeat) setGlow(!glowing); return; }
  if (k === 'j' && !e.repeat) wantJump = 0.12;
  keys.add(k); readKeys();
});
addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k && keys.delete(k)) readKeys(); });
addEventListener('blur', () => { keys.clear(); readKeys(); });

let dragging = false, dragId = null, dragX = 0, dragY = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.focus();
  if (dragId !== null) return;
  dragId = e.pointerId; dragging = true; dragX = e.clientX; dragY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== dragId) return;
  camYaw -= (e.clientX - dragX) * 0.006;
  camPitch = clamp(camPitch + (e.clientY - dragY) * 0.005, 0.05, 1.2);
  dragX = e.clientX; dragY = e.clientY;
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (e.pointerId === dragId) { dragId = null; dragging = false; } });

const stick = $('stick'), knob = stick.firstElementChild;
let stickId = null;
function moveStick(e) {
  const r = stick.getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / 44, y = (e.clientY - r.top - r.height / 2) / 44;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  input.x = x; input.y = -y;
  knob.style.transform = `translate(${x * 36}px,${y * 36}px)`;
}
stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(stickId); moveStick(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
for (const t of ['pointerup', 'pointercancel']) stick.addEventListener(t, () => { stickId = null; input.x = input.y = 0; knob.style.transform = ''; });
$('jump').addEventListener('pointerdown', e => { e.preventDefault(); wantJump = 0.12; input.jump = true; });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('jump').addEventListener(t, () => { input.jump = false; });
$('glow').addEventListener('pointerdown', e => { e.preventDefault(); setGlow(!glowing); });
addEventListener('contextmenu', e => e.preventDefault());

/* ===== 11. 버튼과 젤리 조절 ===== */
const LAB_START = new T.Vector3(LAB.x - 4, START_RADIUS, LAB.z + 3.5);
function restart() {
  const at = inLab ? LAB_START : START;
  pos.copy(at); prevPos.copy(at); safe.set(at.x, 0, at.z); glowing = false; $('glow').setAttribute('aria-pressed', false); vel.set(0, 0, 0);
  setMass(WEIGHT.start); radius = START_RADIUS; opened = false; shake = 0;
  for (const d of dews) d.eaten = 0;
  setTop(scale, scale.top); setTop(bridge, -40);
  facing = Math.PI; camYaw = 0; camPitch = 0.36; time = 0; falls = 0; finished = false; wantJump = 0;
  keys.clear(); readKeys();
  $('done').hidden = true; $('hint').hidden = touch; canvas.focus();
}
function finish() {
  finished = true;
  $('result').textContent = `걸린 시간 ${time.toFixed(1)}초, 떨어진 횟수 ${falls}번, 마지막 무게 ${mass}g`;
  $('done').hidden = false; $('hint').hidden = true; $('retry').focus({ preventScroll: true });
  boing(400, 900); splash(12, 9);
}
$('startBtn').onclick = () => {
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; }
  playing = true; $('start').hidden = true; resize();
  $('hud').hidden = false; $('place').hidden = false; $('hint').hidden = touch; stick.hidden = $('jump').hidden = $('glow').hidden = !touch;
  canvas.focus();
};
$('place').onclick = () => {
  inLab = !inLab;
  $('say').hidden = !inLab;
  $('place').textContent = inLab ? '꽃길로 가기' : '반응 실험실';
  restart();
};
$('again').onclick = $('retry').onclick = restart;
$('soundBtn').onclick = e => {
  soundOn = !soundOn;
  e.currentTarget.textContent = soundOn ? '소리 켜짐' : '소리 꺼짐';
  e.currentTarget.setAttribute('aria-pressed', soundOn); canvas.focus();
};
$('labBtn').onclick = e => {
  $('lab').hidden = !$('lab').hidden;
  e.currentTarget.setAttribute('aria-expanded', !$('lab').hidden);
  document.body.classList.toggle('lab-open', !$('lab').hidden); resize(); canvas.focus();
};
function showWeight() {
  $('grams').textContent = $('massOut').textContent = `${mass}g`;
  $('mass').value = mass;
  $('eaten').textContent = inLab ? '반응 실험실' : `이슬 ${dews.filter(d => d.eaten).length} / ${dews.length}`;
}
$('mass').addEventListener('input', () => setMass(+$('mass').value));
$('mass').addEventListener('pointerup', () => canvas.focus());
const sliders = ['stiff', 'damp', 'power'];
function showJelly() { for (const k of sliders) { $(k).value = JELLY[k]; $(k + 'Out').textContent = JELLY[k]; } }
function markPreset(name) { for (const b of $('presets').children) b.setAttribute('aria-pressed', b.dataset.p === name); }
for (const k of sliders) {
  $(k).addEventListener('input', () => { JELLY[k] = +$(k).value; $(k + 'Out').textContent = JELLY[k]; markPreset(''); squash.v -= 0.6; });
  $(k).addEventListener('pointerup', () => canvas.focus());   // 손을 떼면 바로 다시 움직일 수 있게
}
for (const b of $('presets').children) b.onclick = () => {
  Object.assign(JELLY, PRESETS[b.dataset.p]); markPreset(b.dataset.p); showJelly();
  squash.v -= 6; canvas.focus();                               // 한 번 눌러서 차이를 바로 보여 준다
};
showJelly(); showWeight();
setTop(bridge, -40);                 // 다리는 저울이 눌릴 때까지 숨겨 둔다
resize();
look.set(pos.x, pos.y + 0.7, pos.z);
requestAnimationFrame(t => { last = t; frame(t); });

// 자동 시험에서 쓰는 통로. 게임에는 영향을 주지 않는다.
window.slimeGame = { pos, vel, input, squash, camera, boxes, dews, GOAL, setMass, setGlow, LAB, advance, step,
  jump() { wantJump = 0.12; }, get state() { return { grounded, falls, finished, time, camDist, camYaw, mass, radius, opened, glowing, rings, dusk: dusk.value, bend: leaves[0].bend, onLeaf: leaves[0].on, moths: moths.map(m => m.g.position.distanceTo(pos)) }; },
  set yaw(v) { camYaw = v; } };
}
