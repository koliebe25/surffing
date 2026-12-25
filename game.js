/* AI 용어 퀴즈 서핑
   순서: 1) 공통 도구  2) 카드와 고양이  3) 마을 거리  4) 파도 게임  5) 궤도 도감  6) 화면 전환과 조작 */
{
const $ = id => document.getElementById(id);
const V3 = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 1) 공통 도구 ---------- */
THREE.ColorManagement.legacyMode = false; THREE.ColorManagement.enabled = true; // 적은 색 그대로 보이게
let gl;
try { gl = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: true }); }
catch (e) {
  document.querySelector('.talk p').textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 크롬이나 엣지 최신 버전으로 열어 주세요.';
  throw e;
}
gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
gl.shadowMap.enabled = true;
gl.shadowMap.type = THREE.PCFSoftShadowMap;
gl.shadowMap.autoUpdate = false;
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 600);

const INK = '#0a3a40', FOAM = '#fffdf7', CORAL = '#f2553d';
const mat = (color, o) => new THREE.MeshLambertMaterial({ color, ...o });
function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m); return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const ball = (r, n = 20) => new THREE.SphereGeometry(r, n, n * .7 | 0);

// 그림(캔버스)을 3D 물체에 붙이는 도구. 글꼴을 다 받으면 한 번 더 그립니다.
const redraw = [];
function picture(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint(); redraw.push(paint); return t;
}
gl.outputEncoding = THREE.sRGBEncoding;
const titleFont = px => `${px}px PaperlogyTitle,"Apple SD Gothic Neo","Malgun Gothic",sans-serif`;
function fitText(g, text, x, y, maxW, px) {
  g.font = titleFont(px); const w = g.measureText(text).width;
  if (w > maxW) g.font = titleFont(px * maxW / w | 0);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y);
}
function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// 노을 하늘
const SUN = new V3(.42, .13, -1).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sun;
  void main(){vec3 n=normalize(d);float h=n.y;
    vec3 c=mix(vec3(1.,.80,.52),vec3(.98,.62,.45),smoothstep(0.,.22,h));
    c=mix(c,vec3(.36,.68,.72),smoothstep(.18,.62,h));
    float s=dot(n,sun);
    c=mix(c,vec3(1.,.88,.62),smoothstep(.90,1.,s)*.6);
    c=mix(c,vec3(1.,.97,.86),smoothstep(.9925,.9935,s));
    float b=sin(n.x*7.+h*46.)*sin(n.x*3.1-h*30.+1.);
    c=mix(c,vec3(1.,.90,.76),smoothstep(.45,.6,b)*smoothstep(.03,.1,h)*(1.-smoothstep(.2,.36,h))*.6);
    gl_FragColor=vec4(c,1.);}`
});
const FOG = '#ffcf90';
function newScene(light = 1) {
  const s = new THREE.Scene();
  const sky = new THREE.Mesh(ball(450, 40), skyMat); sky.onBeforeRender = (r, sc, c) => { sky.position.copy(c.position); sky.updateMatrixWorld(); }; sky.frustumCulled = false;
  s.add(sky, new THREE.HemisphereLight('#fff0d8', '#7fb0a8', 1.0 * light));
  const sun = new THREE.DirectionalLight('#ffe2b4', .92 * light); sun.position.set(18, 22, 4); s.add(sun); s.sun = sun;
  return s;
}

/* ---------- 2) 카드와 고양이 ---------- */
const cardTex = TERMS.map(([word]) => picture(640, 416, (g, w, h) => {
  g.fillStyle = INK; round(g, 4, 4, w - 8, h - 8, 60); g.fill();
  g.fillStyle = FOAM; round(g, 22, 22, w - 44, h - 44, 44); g.fill();
  g.fillStyle = '#bfe6e0'; g.save(); round(g, 22, 22, w - 44, h - 44, 44); g.clip();
  g.beginPath(); g.moveTo(0, h - 74); for (let x = 0; x <= w; x += 8) g.lineTo(x, h - 74 + Math.sin(x / 50) * 13); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.restore();
  g.fillStyle = INK;
  const p = word.split(' ');
  if (p.length === 2) { fitText(g, p[0], w / 2, h * .32, w - 80, 158); fitText(g, p[1], w / 2, h * .67, w - 80, 158); }
  else if (word.length > 5) { const k = Math.ceil(word.length / 2); fitText(g, word.slice(0, k), w / 2, h * .32, w - 80, 158); fitText(g, word.slice(k), w / 2, h * .67, w - 80, 158); }
  else fitText(g, word, w / 2, h * .48, w - 80, 215);
}));
const cardGeo = new THREE.PlaneGeometry(3.08, 2.0);
const newCard = i => { const m = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: cardTex[i], transparent: true, side: THREE.DoubleSide })); m.term = i; return m; };

// 고양이: 털색, 줄무늬색, 목도리색을 바꾸면 다른 고양이가 됩니다
function newCat(fur = '#f59a3c', stripe = '#c9651b', scarf = '#1f8f94') {
  const r = new THREE.Group(), coat = mat(fur), dark = mat(stripe), white = mat('#fff8ea'), pink = mat('#f58a8a'), black = mat('#1d2b2e'), cloth = mat(scarf);
  const blob = (rad, m, x, y, z, sx, sy, sz, parent) => { const b = mesh(ball(rad), m, x, y, z, parent); b.scale.set(sx, sy, sz); return b; };
  r.torso = new THREE.Group(); r.torso.position.y = .75; r.add(r.torso);
  blob(.44, coat, 0, .24, 0, .92, 1.12, .84, r.torso);
  blob(.33, white, 0, .2, .13, .85, 1.12, .85, r.torso);                                             // 하얀 배
  for (const y of [.1, .3, .5]) { const s = mesh(new THREE.TorusGeometry(.385 - Math.abs(y - .25) * .3, .035, 6, 20, 2.3), dark, 0, y, -.01, r.torso); s.rotation.set(Math.PI / 2, 0, Math.PI + .42); } // 등 줄무늬
  mesh(new THREE.TorusGeometry(.27, .085, 10, 24), cloth, 0, .66, 0, r.torso).rotation.x = Math.PI / 2;
  mesh(box(.15, .34, .06), cloth, .16, .5, .34, r.torso).rotation.z = .25;
  r.head = new THREE.Group(); r.head.position.y = 1.02; r.torso.add(r.head);
  blob(.5, coat, 0, .12, 0, 1.12, .92, .92, r.head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(s * .34, .5, 0); ear.rotation.z = -s * .3; r.head.add(ear);
    const out = mesh(new THREE.ConeGeometry(.2, .4, 4), coat, 0, .06, 0, ear), inn = mesh(new THREE.ConeGeometry(.12, .27, 4), pink, 0, .04, .09, ear); out.rotation.y = inn.rotation.y = Math.PI / 4; out.scale.z = inn.scale.z = .6;
    blob(.085, black, s * .21, .17, .425, .9, 1.25, .5, r.head); mesh(ball(.026, 8), new THREE.MeshBasicMaterial({ color: '#fff' }), s * .21 + .025, .215, .468, r.head);
    blob(.13, white, s * .085, -.03, .41, 1, .78, .7, r.head);
    blob(.07, pink, s * .36, .0, .35, 1, .6, .4, r.head);                                             // 볼
    for (const k of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(.009, .009, .38, 5), black, s * .42, -.02 + k * .045, .4, r.head); w.rotation.z = Math.PI / 2 + s * k * .16; w.castShadow = false; } // 수염
    const c = mesh(new THREE.CapsuleGeometry(.028, .13, 3, 8), dark, s * .13, .5, .2, r.head); c.rotation.set(-.7, 0, s * .12);
  }
  mesh(new THREE.CapsuleGeometry(.03, .18, 3, 8), dark, 0, .5, .2, r.head).rotation.x = -.7;
  for (const x of [-.2, 0, .2]) { const s = mesh(new THREE.CapsuleGeometry(.03, .2, 3, 8), dark, x, .32, -.39 + Math.abs(x) * .16, r.head); s.rotation.x = .5; } // 뒤통수 줄무늬
  blob(.05, pink, 0, .045, .5, 1.25, .85, .8, r.head);
  r.arms = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * .33, .48, 0); a.rotation.z = s * .5; r.torso.add(a);
    mesh(new THREE.CapsuleGeometry(.105, .36, 4, 12), coat, 0, -.24, 0, a); blob(.14, white, 0, -.5, .01, 1, .9, 1.05, a); return a;
  });
  r.legs = [-1, 1].map(s => {
    const l = new THREE.Group(); l.position.set(s * .19, .72, 0); r.add(l);
    mesh(new THREE.CapsuleGeometry(.125, .34, 4, 12), coat, 0, -.3, 0, l); blob(.16, white, 0, -.6, .07, .95, .6, 1.35, l); return l;
  });
  // 살랑거리는 꼬리
  r.tail = new THREE.Group(); r.tail.position.set(0, 0, -.3); r.torso.add(r.tail);
  const path = new THREE.CatmullRomCurve3([[0, 0, 0], [0, -.05, -.3], [0, .15, -.6], [0, .55, -.68], [0, .85, -.52]].map(p => new V3(...p)));
  mesh(new THREE.TubeGeometry(path, 24, .085, 10), coat, 0, 0, 0, r.tail); const tip = path.getPoint(1); mesh(ball(.115, 12), white, tip.x, tip.y, tip.z, r.tail);
  for (const u of [.4, .58, .76]) { const p = path.getPoint(u), b = mesh(new THREE.TorusGeometry(.075, .03, 6, 14), dark, p.x, p.y, p.z, r.tail); b.lookAt(p.clone().add(path.getTangent(u))); }
  return r;
}
function newBoard() {
  const s = new THREE.Shape(); s.moveTo(0, 1.75); s.bezierCurveTo(.5, 1.1, .52, -.9, .28, -1.5); s.lineTo(-.28, -1.5); s.bezierCurveTo(-.52, -.9, -.5, 1.1, 0, 1.75);
  const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelSize: .05, bevelThickness: .04, bevelSegments: 3, curveSegments: 20 });
  const b = new THREE.Group(), m = mesh(g, mat('#ffd34e'), 0, 0, 0, b); m.rotation.x = -Math.PI / 2;
  mesh(box(.1, .03, 2.7), mat(CORAL), 0, .125, .05, b);
  for (const x of [-.22, .22]) mesh(box(.05, .02, 1.9), mat('#0b7a80'), x, .125, .1, b);
  return b;
}

/* ---------- 3) 마을 거리: 스크롤에 맞춰 카메라가 앞으로 걸어갑니다 ---------- */
const town = newScene(); town.fog = new THREE.Fog(FOG, 45, 190);
const folk = [], flags = [];
{
  const stone = picture(512, 512, (g, w) => {
    g.fillStyle = '#d9a878'; g.fillRect(0, 0, w, w);
    const tone = ['#eec497', '#e8b98a', '#f3cfa5', '#e2b083'];
    for (let y = 0; y < 8; y++) for (let x = -1; x < 6; x++) { g.fillStyle = tone[(x * 5 + y * 3 + 9) % 4]; round(g, x * 100 + (y % 2) * 50 + 4, y * 64 + 4, 92, 56, 16); g.fill(); }
  }, [3, 30]);
  const flat = (w, d, m, x, y, z) => { const p = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z, town); p.rotation.x = -Math.PI / 2; return p; };
  flat(11, 120, mat('#fff', { map: stone }), 0, 0, -35);
  flat(140, 130, mat('#f3cf98'), 0, -.05, -39);
  flat(140, 34, mat('#ffe0a8'), 0, -.02, -108);
  flat(900, 400, new THREE.MeshBasicMaterial({ color: '#1f9a9a' }), 0, -.25, -310);
  for (const [z, w, c] of [[-125, 5, '#fffaf0'], [-131, 2.4, '#8fd8cc'], [-140, 3, '#5fbfb6'], [-156, 4, '#5fbfb6']]) flat(300, w, new THREE.MeshBasicMaterial({ color: c }), 0, -.2 + w * .002, z);
  const sun = town.sun; sun.position.set(26, 34, -20); sun.target.position.set(0, 0, -48); town.add(sun.target); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 40, bottom: -40, far: 140 }); sun.shadow.mapSize.set(3072, 2048); sun.shadow.bias = -.0012; sun.shadow.normalBias = .06;
  sun.shadow.camera.up.set(0, 0, 1);

  const sign = (text, bg) => new THREE.MeshLambertMaterial({ map: picture(768, 160, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = FOAM; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = FOAM; fitText(g, text, w / 2, h / 2 + 4, w - 70, 100); }) });
  const awning = c => new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: picture(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? FOAM : c; g.fillRect(i * 32, 0, 32, h); } }) });
  const glass = mat('#ffe9a8', { emissive: '#d98a2a', emissiveIntensity: .45 }), wood = mat('#8a4b32'), frame = mat('#fff4e0');
  function house(side, z, w, h, wall, roof, name) {
    const g = new THREE.Group(); g.position.set(side * 9.2, 0, z); g.rotation.y = -side * Math.PI / 2; town.add(g); // 앞면이 길을 봅니다
    mesh(box(w, h, 7), mat(wall), 0, h / 2, 0, g);
    const tri = new THREE.Shape(); tri.moveTo(-w / 2 - .5, 0); tri.lineTo(0, h * .42); tri.lineTo(w / 2 + .5, 0);
    mesh(new THREE.ExtrudeGeometry(tri, { depth: 7.9, bevelEnabled: false }), mat(roof), 0, h, -3.95, g);
    mesh(box(1, 1.8, 1), mat(wall), w * .27, h + h * .3, -1, g);
    mesh(box(1.5, 2.6, .2), wood, -w * .24, 1.3, 3.5, g); mesh(ball(.09, 8), glass, -w * .24 + .5, 1.3, 3.66, g);
    mesh(box(w * .44, 1.9, .16), frame, w * .19, 1.75, 3.48, g); mesh(box(w * .38, 1.55, .2), glass, w * .19, 1.75, 3.5, g);
    for (const x of [-.27, .27]) { mesh(box(1.5, 1.7, .16), frame, x * w, h - 1.35, 3.48, g); mesh(box(1.15, 1.35, .2), glass, x * w, h - 1.35, 3.5, g); mesh(box(1.7, .35, .5), mat('#c65a3a'), x * w, h - 2.35, 3.7, g); for (let k = -1; k < 2; k++) mesh(ball(.2, 8), mat(k ? '#ff8f7a' : '#4f9a54'), x * w + k * .45, h - 2.1, 3.75, g); }
    const a = mesh(new THREE.PlaneGeometry(w * .96, 1.5), awning(roof), 0, 3.15, 4.1, g); a.rotation.x = -1.05;
    // 간판: 벽에 하나, 길 쪽으로 튀어나온 것 하나 (걸어오면서 읽히도록)
    if (name) { mesh(box(w * .8, .95, .16), [wood, wood, wood, wood, sign(name, INK), wood], 0, 4.1, 3.6, g);
      const s = sign(name, INK), hang = mesh(box(.14, .86, 3.6), [s, s, wood, wood, wood, wood], side * w * .46, 5.15, 5.5, g); hang.castShadow = false; }
  }
  const wall = ['#ffd9b0', '#f7a58a', '#8fd0c4', '#fff0d0', '#f4c25e', '#e98b6d'], roof = ['#d8492f', '#0f6d74', '#b5442f', '#e07a3c'];
  const names = [['챗봇 찻집', '프롬프트 상점', '', '파인튜닝 공방', '', '데이터 도서관'], ['', '할루시네이션 극장', '에이전트 길드', '토큰 환전소', '', '바이브 서핑숍']];
  names.forEach((row, s) => row.forEach((n, i) => house(s ? 1 : -1, -9 - i * 13 - s * 4, 10.4 + (i * 7 + s) % 3, 6 + (i * 5 + s * 3) % 4 * .8, wall[(i * 2 + s * 3) % 6], roof[(i + s * 2) % 4], n)));

  function palm(x, z, h) {
    const p = new THREE.Group(); p.position.set(x, 0, z); town.add(p); let y = 0, ox = 0;
    for (let i = 0; i < 6; i++) { mesh(new THREE.CylinderGeometry(.17 - i * .012, .22 - i * .012, h / 6 + .1, 9), mat(i % 2 ? '#a8683f' : '#96593a'), ox, y + h / 12, 0, p); y += h / 6; ox += i * .055; }
    for (let i = 0; i < 9; i++) { const l = new THREE.Group(); l.position.set(ox, y, 0); l.rotation.y = i / 9 * 6.283; p.add(l);
      for (let k = 0; k < 4; k++) { const q = mesh(new THREE.ConeGeometry(.42 - k * .08, 1.05, 4), mat(i % 2 ? '#2f8f5f' : '#3fa566'), .4 + k * .68, .22 - k * k * .13, 0, l); q.scale.z = .16; q.rotation.z = -1.57 - k * .3; q.rotation.order = 'YXZ'; } }
  }
  palm(-7, 1, 7); palm(7.4, 2, 6.4); for (const [x, z, h] of [[-9, -90, 7.5], [10, -92, 8], [-19, -99, 6.6], [21, -101, 7], [15, -88, 6]]) palm(x, z, h);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const x = s * 5, z = -4 - i * 15; mesh(new THREE.CylinderGeometry(.07, .1, 3.6, 8), mat(INK), x, 1.8, z, town); mesh(ball(.3, 14), new THREE.MeshBasicMaterial({ color: '#fff0b8' }), x, 3.8, z, town); }
  const tone = [CORAL, '#ffd34e', '#0b7a80', FOAM], tri = new THREE.Shape(); tri.moveTo(-.28, 0); tri.lineTo(.28, 0); tri.lineTo(0, -.6); const tg = new THREE.ShapeGeometry(tri);
  for (let r = 0; r < 7; r++) for (let i = 0; i <= 14; i++) { const t = i / 14, f = mesh(tg, new THREE.MeshLambertMaterial({ color: tone[i % 4], side: THREE.DoubleSide }), mix(-6, 6, t), 6.4 - Math.sin(t * Math.PI) * 1.1, -6 - r * 12, town); f.castShadow = false; flags.push(f); }

  // 길에서 만나는 주민들. 말풍선 순서와 같은 자리에 서 있어요.
  const mark = picture(128, 160, (g, w, h) => { g.fillStyle = '#ffd34e'; g.strokeStyle = INK; g.lineWidth = 9; round(g, 8, 8, w - 16, 112, 34); g.fill(); g.stroke(); g.beginPath(); g.moveTo(46, 120); g.lineTo(64, 152); g.lineTo(82, 120); g.fill(); g.stroke(); g.fillStyle = INK; fitText(g, '!', w / 2, 66, 90, 96); });
  [[2.3, 5.2], [-2.5, -20, '#8b9aa3', '#5c6b75', '#e8a21c'], [2.6, -43, '#fff0d2', '#e3bd85', '#d8492f'], [-2.6, -67, '#3d4a52', '#28333a', '#f2b632'], [1.9, -97]].forEach(([x, z, ...look], i) => {
    const r = newCat(...look); r.position.set(x, 0, z); r.rotation.y = -x * .16; r.scale.setScalar(1.05); town.add(r); folk.push(r);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: mark })); m.scale.set(.6, .75, 1); m.position.y = 3.15; r.add(m); r.mark = m;
    if (i % 4 === 0) { const b = newBoard(); b.rotation.set(Math.PI / 2 - .12, 0, 0); b.position.set(.95, 1.55, -.2); r.add(b); }
  });
}
let walk = 0;
function drawTown(t, dt) {
  const max = document.documentElement.scrollHeight - innerHeight, goal = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
  walk = calm ? goal : mix(walk, goal, 1 - Math.exp(-dt * 6));
  // 말풍선이 뜰 때 주민 바로 앞에 서도록 자리를 잡아요
  const stops = [13, -14, -37, -61, -90], k = Math.min(3, walk * 4 | 0), f = walk * 4 - k;
  const z = mix(stops[k], stops[k + 1], f), tall = cam.aspect < .8;
  cam.position.set(calm ? 0 : Math.sin(z * .28) * .22, 2.35 + (calm ? 0 : Math.abs(Math.sin(z * .55)) * .07), z + (tall ? 2.2 : 0));
  cam.lookAt(Math.sin(walk * 12.56) * .5, tall ? 1.3 : 1.9, z - 11);
  folk.forEach((r, i) => { r.torso.position.y = .75 + Math.sin(t * 2.4 + i) * .03; r.arms[1].rotation.z = 2.3 + Math.sin(t * 5 + i) * .3; r.tail.rotation.y = Math.sin(t * 2 + i) * .5; r.mark.position.y = 3.15 + Math.sin(t * 3 + i) * .08; });
  flags.forEach((g, i) => { g.rotation.x = Math.sin(t * 2.2 + i * .7) * .3; });
  gl.render(town, cam);
}

/* ---------- 4) 파도 게임 ---------- */
const sea = newScene();
const LANE = [-3.7, 0, 3.7];
// 파도의 옆모습. 오른쪽은 잔잔하고 왼쪽으로 갈수록 솟아 머리 위로 말려요.
const curve = new THREE.CatmullRomCurve3([[60, 0], [30, 0], [14, 0], [7, .02], [3.7, .25], [0, 1], [-3.7, 2.5], [-7.2, 5.2], [-9.3, 8.6], [-9.2, 11.8], [-7, 13.6], [-4.4, 13.5], [-2.9, 12.2]].map(p => new V3(p[0], p[1], 0)));
const side = curve.getSpacedPoints(110);
function waterAt(x) { // 이 자리의 물 높이와 기울기
  for (let i = 1; i < side.length; i++) if (side[i].x <= x) { const a = side[i - 1], b = side[i], f = (a.x - x) / (a.x - b.x || 1); return { y: mix(a.y, b.y, f), tilt: Math.atan((b.y - a.y) / (b.x - a.x || -.001)) }; }
  return { y: 0, tilt: 0 };
}
const waterMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { run: { value: 0 }, t: { value: 0 }, sun: { value: SUN }, fog: { value: new THREE.Color(1, .80, .52) } },
  vertexShader: `varying vec3 p;varying vec2 q;uniform float run,t;
  void main(){q=uv;vec3 a=position;float z=a.z-run;
    float s=smoothstep(.0,.5,uv.x);
    a.y+=sin(z*.23+a.x*.35)*.10+sin(z*.51-a.x*.8+t)*.05;
    a.x+=(sin(z*.045)*.9+sin(z*.11+1.)*.35)*smoothstep(.72,1.,uv.x);
    a.y+=(sin(z*.07+2.)*.8)*smoothstep(.8,1.,uv.x);
    p=a;gl_Position=projectionMatrix*viewMatrix*vec4(a,1.);}`,
  fragmentShader: `varying vec3 p;varying vec2 q;uniform float run,t;uniform vec3 sun,fog;
  float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
  float fb(vec2 v){return n(v)*.55+n(v*2.1+7.)*.3+n(v*4.3+3.)*.15;}
  void main(){
    float z=mod(p.z-run,4096.),s=q.x*92.;          // s: 파도 면을 따라 잰 거리
    float up=smoothstep(54.,84.,s),far=length(p-cameraPosition);
    vec3 c=mix(vec3(.03,.42,.46),vec3(.05,.60,.60),fb(vec2(s*.25,z*.16)));
    c=mix(c,vec3(.10,.72,.66),smoothstep(60.,76.,s));
    c=mix(c,vec3(.55,.93,.74),smoothstep(70.,86.,s)*.75);          // 햇빛이 비치는 얇은 물벽
    float w=fb(vec2(s*.10-t*.5,z*.62)+fb(vec2(s*.2,z*.3))*.9);      // 물벽을 타고 오르는 줄무늬
    c=mix(c,vec3(.78,.97,.90),smoothstep(.56,.60,w)*up*.75);
    c=mix(c,vec3(.02,.36,.42),smoothstep(.40,.36,w)*up*.35);
    float r=fb(vec2(s*.42+t*.25,z*.30)+t*.1);                       // 잔물결
    c=mix(c,vec3(.26,.76,.72),smoothstep(.60,.63,r)*(1.-up)*.7);
    c=mix(c,vec3(.95,1.,.95),smoothstep(.71,.73,r)*(1.-up)*.8);
    float lip=smoothstep(88.,92.,s+fb(vec2(z*.5,t*1.6))*5.-1.2);
    c=mix(c,vec3(1.,.99,.95),lip);
    vec3 v=normalize(p-cameraPosition);float g=max(0.,dot(normalize(vec3(v.x,abs(v.y),v.z)),sun));
    c=mix(c,vec3(1.,.90,.62),pow(g,26.)*smoothstep(.44,.60,fb(vec2(s*1.1,z*.9+t)))*(1.-up)*.95);
    c=mix(c,fog,smoothstep(40.,190.,far)*.92);
    gl_FragColor=vec4(c,1.);}`
});
{
  const N = 150, pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i < side.length; i++) { pos.push(side[i].x, side[i].y, 24 - Math.pow(j / N, 1.7) * 300); uv.push(i / (side.length - 1), j / N); }
  for (let j = 0; j < N; j++) for (let i = 0; i < side.length - 1; i++) { const a = j * side.length + i, b = a + side.length; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const w = new THREE.Mesh(g, waterMat); w.frustumCulled = false; sea.add(w);
  // 멀리 보이는 섬
  for (const [x, z, r, c] of [[95, -230, 26, '#d99a74'], [128, -240, 38, '#cf8f70'], [66, -250, 15, '#dfa57c']]) { const m = mesh(new THREE.ConeGeometry(r, r * .8, 7), new THREE.MeshBasicMaterial({ color: c }), x, r * .3, z, sea); m.scale.y = .8; }
}
const rider = new THREE.Group(), cat = newCat(), board = newBoard(); sea.add(rider); rider.add(board, cat);
cat.position.y = .02; cat.rotation.y = Math.PI * .72; // 옆으로 서서 앞을 봅니다
cat.legs[0].rotation.z = -.42; cat.legs[1].rotation.z = .42;
// 물보라
const DROPS = 260, dropPos = new Float32Array(DROPS * 3), drops = Array.from({ length: DROPS }, () => ({ v: new V3(), life: 0 }));
const dropGeo = new THREE.BufferGeometry(); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
const dot = picture(64, 64, g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); });
const dropMesh = new THREE.Points(dropGeo, new THREE.PointsMaterial({ map: dot, size: .3, transparent: true, depthWrite: false })); dropMesh.frustumCulled = false; sea.add(dropMesh);
let dropAt = 0;
function splash(x, y, z, vx, vy, vz) { const i = dropAt = (dropAt + 1) % DROPS, d = drops[i]; dropPos.set([x, y, z], i * 3); d.v.set(vx, vy, vz); d.life = 1; }
// 보드 뒤로 남는 하얀 물길
const trail = Array.from({ length: 34 }, () => ({ x: 0, z: 0 })), trailGeo = new THREE.BufferGeometry(), trailPos = new Float32Array(34 * 6), trailCol = new Float32Array(34 * 8);
{ const ix = []; for (let i = 0; i < 33; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  for (let i = 0; i < 34; i++) trailCol.set([1, 1, 1, .6 * (1 - i / 33) ** 1.5, 1, 1, 1, .6 * (1 - i / 33) ** 1.5], i * 8);
  trailGeo.setIndex(ix); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 4));
  const m = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; sea.add(m); }

const rockGeo = new THREE.IcosahedronGeometry(1.25, 1);
{ const a = rockGeo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + .22 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 + y); a.setXYZ(i, x * k, y * k * 1.25, z * k); } rockGeo.computeVertexNormals(); }
const ringTex = picture(256, 256, (g, w) => { g.strokeStyle = '#fff'; g.lineWidth = 22; g.setLineDash([60, 14, 90, 20]); g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.lineWidth = 9; g.globalAlpha = .7; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.stroke(); });

let play = null, x = 0, vx = 0, run = 0;            // play: 지금 하고 있는 판의 정보
let saved = { got: [], best: 0, easy: 0 };           // best: 중등 최고 점수, easy: 초등 최고 점수
try { const s = JSON.parse(localStorage.getItem('ai-surf')); if (s && Array.isArray(s.got)) saved = { got: s.got, best: +s.best || 0, easy: +s.easy || 0 }; } catch (e) {}
const save = () => { try { localStorage.setItem('ai-surf', JSON.stringify(saved)); } catch (e) {} };

let course = '중등';                                  // 지금 고른 코스
const mean = i => TERMS[i][course === '초등' ? 2 : 3], inCourse = () => TERMS.map((_, i) => i).filter(i => mean(i));
function startGame() {
  if (play) play.things.forEach(o => sea.remove(o));
  play = { on: true, rule: COURSES[course],  time: 0, score: 0, right: 0, combo: 0, asked: 0, lane: 1, answer: -1, missed: [], things: [], deck: shuffle(inCourse()), nextAsk: 0, rocks: [], shake: 0 };
  x = vx = 0; trail.forEach((p, i) => { p.x = 0; p.z = i * .5; });
  $('mean').textContent = ''; $('picks').replaceChildren();
  toastOff(); showScore(); go('sea'); hum(true);
}
const reach = () => play.rule.도착 * play.rule.속도;  // 카드가 정한 시간 뒤에 도착하는 거리
function ask() {
  if (!play.deck.length) play.deck = shuffle(inCourse().filter(i => i !== play.answer));
  const a = play.answer = play.deck.pop(), used = new Set([TERMS[a][1]]), pick = [a];
  for (const i of shuffle(inCourse())) if (pick.length < 3 && !used.has(TERMS[i][1])) { used.add(TERMS[i][1]); pick.push(i); }
  shuffle(pick).forEach((term, lane) => { const c = newCard(term); c.kind = 'card'; put(c, lane, -reach()); });
  $('picks').replaceChildren(...play.things.filter(o => o.kind === 'card' && !o.done).map(o => { const e = document.createElement('span'); e.textContent = TERMS[o.term][0]; return e; }));
  $('mean').textContent = mean(a); play.asked++;
  // 문제를 읽을 시간을 준 다음, 카드보다 먼저 바위가 와요
  const n = Math.min(play.rule.바위수, play.asked > 1 && Math.random() < .55 ? 2 : 1);
  shuffle([0, 1, 2]).slice(0, n).forEach(lane => { const r = mesh(rockGeo, new THREE.MeshLambertMaterial({ color: '#6b4a44', flatShading: true })); r.kind = 'rock'; r.rotation.y = rand(0, 6);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = .4; r.ring = f; put(r, lane, -reach() * .56); });
}
function put(o, lane, z) { const w = waterAt(LANE[lane]); o.lane = lane; o.base = w.y; o.position.set(LANE[lane], w.y, z); if (o.ring) { const h = new THREE.Group(); h.position.copy(o.position); o.position.set(0, .35, 0); h.add(o, o.ring); h.rotation.z = w.tilt * .8; h.kind = 'rock'; h.lane = lane; o = h; } play.things.push(o); sea.add(o); }
function showScore() { $('pts').textContent = play.score + '점'; }
let toastT;
function toast(text, bad) { const e = $('toast'); e.textContent = text; e.className = bad ? 'on bad' : 'on'; clearTimeout(toastT); toastT = setTimeout(toastOff, 1500); }
function toastOff() { $('toast').className = ''; }

function hit(o) {
  const p = play;
  if (o.kind === 'rock') { p.score = Math.max(0, p.score - RULES.바위); p.combo = 0; p.shake = 1; toast('바위에 쾅!', true); beep([150, 90], 'square'); for (let i = 0; i < 40; i++) splash(x, waterAt(x).y + .5, 0, rand(-5, 5), rand(3, 8), rand(-3, 5)); }
  else if (o.term === p.answer) {
    const plus = RULES.정답 + RULES.보너스 * p.combo; p.combo++; p.right++; p.score += plus;
    const w = TERMS[o.term][0]; if (!saved.got.includes(w)) { saved.got.push(w); save(); }
    toast(p.combo > 1 ? `정답! ${p.combo}연속 +${plus}` : `정답! +${plus}`); beep([660, 880, 1320]);
    for (let i = 0; i < 50; i++) splash(x, waterAt(x).y + 1.6, 0, rand(-6, 6), rand(2, 9), rand(-4, 4));
  } else { p.combo = 0; toast(`정답은 ${TERMS[p.answer][0]}`, true); beep([260, 200]); p.missed.push(p.answer); }
  showScore();
}
function endGame() {
  const p = play; p.on = false; p.things.forEach(o => sea.remove(o)); p.things = []; hum(false);
  const slot = course === '초등' ? 'easy' : 'best', best = p.score > saved[slot]; if (best) { saved[slot] = p.score; save(); }
  const rate = p.right / Math.max(1, p.asked);
  $('cheer').textContent = rate >= .9 ? '전설의 AI 서퍼!' : rate >= .6 ? '파도를 잘 타네요!' : '한 번 더 타 볼까요?';
  $('score').textContent = p.score + '점';
  $('sum').textContent = `${course} 코스 ${p.asked}문제 중 ${p.right}개 정답. ` + (best && p.score ? '최고 기록이에요!' : `최고 기록은 ${saved[slot]}점이에요.`);
  $('review').replaceChildren(...[...new Set(p.missed)].map(i => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = TERMS[i][0]; li.append(b, mean(i)); return li; }));
  $('review').hidden = !p.missed.length; $('result').hidden = false; $('hud').hidden = true;
  $('result').querySelector('button').focus({ preventScroll: true }); beep([523, 659, 784, 1047]);
}
function steer(d) { if (play && play.on && !paused) setLane(play.lane + d); }
function setLane(l) { l = clamp(l, 0, 2); if (l !== play.lane) { play.lane = l; beep([l * 60 + 300], 'sine', .04); } }

function drawSea(t, dt) {
  const p = play, move = p.rule.속도 * dt; run += move;
  waterMat.uniforms.run.value = run % 4096; waterMat.uniforms.t.value = t % 1000;
  if (p.on) {
    p.time += dt;
    if (p.time >= p.nextAsk && p.time + p.rule.도착 + .1 <= RULES.시간) { p.nextAsk += p.rule.문제간격; ask(); }
    const left = Math.max(0, RULES.시간 - p.time); $('time').textContent = Math.ceil(left) + '초'; $('bar').firstElementChild.style.transform = `scaleX(${left / RULES.시간})`;
    for (const o of p.things) {
      o.position.z += move;
      if (o.kind === 'card') { o.position.y = o.base + 1.75 + Math.sin(t * 2.5 + o.lane) * .1; }
      if (!o.done && o.position.z > -.4) { o.done = true; if (o.lane === nearLane()) { hit(o); if (o.kind === 'card') o.visible = false; } }
      if (o.done && o.kind === 'card') o.material.opacity = Math.max(0, o.material.opacity - dt * 5);
    }
    p.things = p.things.filter(o => o.position.z < 9 || (sea.remove(o), false));
    if (left <= 0) endGame();
  }
  // 용수철처럼 부드럽게 옆 칸으로
  const goal = LANE[p.on ? p.lane : 1]; vx += ((goal - x) * 110 - vx * 19) * dt; x += vx * dt;
  const w = waterAt(x), y = w.y + Math.sin(t * 3) * .06;
  rider.position.set(x, y + .12, 0); rider.rotation.set(Math.sin(t * 2.3) * .04, -vx * .035, w.tilt * .85 - vx * .035, 'YXZ');
  cat.torso.rotation.z = -.12 + vx * .02; cat.torso.position.y = .7 + Math.sin(t * 3) * .03; cat.head.rotation.y = -.5; cat.tail.rotation.y = Math.sin(t * 4) * .4 - vx * .05;
  cat.arms[0].rotation.z = -1.35 - Math.sin(t * 3.4) * .15 - vx * .04; cat.arms[1].rotation.z = 1.35 + Math.sin(t * 3.1) * .15 - vx * .04;
  for (let i = 0; i < 2; i++) splash(x + rand(-.3, .3), y + .1, 1.4, rand(-1.2, 1.2) - vx * .35, rand(1, 3 + Math.abs(vx) * .5), rand(3, 7));
  splash(rand(-4, -2), rand(11, 12.6), rand(-60, -6), rand(-.5, 2), rand(-1, 2), 8);
  drops.forEach((d, i) => { if (d.life <= 0) { dropPos[i * 3 + 1] = -50; return; } d.life -= dt * 1.3; d.v.y -= 12 * dt; dropPos[i * 3] += d.v.x * dt; dropPos[i * 3 + 1] += d.v.y * dt; dropPos[i * 3 + 2] += d.v.z * dt; });
  dropGeo.attributes.position.needsUpdate = true;
  trail.forEach(q => { q.z += move; }); if (trail[0].z > .55) trail.unshift(trail.pop());
  trail[0].x = x; trail[0].z = Math.min(trail[0].z, .5);
  if (trail[0].z > trail[1].z) trail[0].z = 0;
  trail.forEach((q, i) => { const wd = .2 + i * .016; for (const s of [0, 1]) { const px = q.x + (s ? wd : -wd); trailPos.set([px, waterAt(px).y + .13, q.z + 1], i * 6 + s * 3); } }); trailGeo.attributes.position.needsUpdate = true;

  const tall = cam.aspect < 1; p.shake = Math.max(0, p.shake - dt * 2.5); const j = calm ? 0 : p.shake * .25;
  cam.position.set(x * .3 + rand(-j, j), (tall ? 6.6 : 5.1) + y * .25 + rand(-j, j), tall ? 11.5 : 9.2); cam.lookAt(x * .2, tall ? 2.6 : 2.7, -12); if (!calm) cam.rotateZ(vx * .004);
  gl.render(sea, cam);
}
const nearLane = () => LANE.reduce((b, v, i) => Math.abs(v - x) < Math.abs(LANE[b] - x) ? i : b, 0);

/* ---------- 5) 궤도 도감: 용어 카드가 행성처럼 돌아요 ---------- */
const space = new THREE.Scene(); space.background = new THREE.Color('#0a4a52'); space.add(new THREE.HemisphereLight('#fff2dc', '#1d7f86', 1.1)); { const l = new THREE.DirectionalLight('#ffe2b4', .5); l.position.set(4, 6, 8); space.add(l); }
const system = new THREE.Group(); space.add(system);
const planets = TERMS.map((_, i) => { const c = newCard(i); system.add(c); return c; }), core = newCat(); core.scale.setScalar(1.5); core.position.y = -1.9; system.add(core);
const RINGS = [5.2, 8, 10.8], TILT = [.1, -.12, .08];
const hoops = RINGS.map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 8, 128), new THREE.MeshBasicMaterial({ color: '#4fb3ae', depthWrite: false })); m.rotation.set(Math.PI / 2, TILT[i], 0); system.add(m); return m; });
{ const p = new Float32Array(900); for (let i = 0; i < 300; i++) { const v = new V3().randomDirection().multiplyScalar(rand(40, 90)); p.set([v.x, v.y, v.z], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); space.add(new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color: '#ffe9b8', size: .5, transparent: true }))); }
let spin = 0, spinV = 0, pick = -1, orbitT = 0;
function choose(i) {
  pick = i; $('iname').textContent = i < 0 ? '궁금한 카드를 눌러 보세요' : TERMS[i][0]; $('imean').textContent = i < 0 ? '카드가 앞으로 날아오고, 여기에 뜻이 나와요. 옆으로 밀면 행성들이 돌아요.' : mean(i);
  const e = $('info'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (i >= 0) beep([520, 780], 'sine', .06);
}
function turn(d) { const l = inCourse(), at = l.indexOf(pick); choose(l[at < 0 ? (d > 0 ? 0 : l.length - 1) : (at + d + l.length) % l.length]); }
function openOrbit() {
  const list = inCourse(), n = list.filter(i => saved.got.includes(TERMS[i][0])).length;
  $('got').textContent = n ? `${course} 용어 ${list.length}개 중 ${n}개를 모았어요. 밝은 카드가 모은 카드예요.` : `${course} 용어 ${list.length}개예요. 카드를 누르면 뜻이 나와요.`;
  $('swap').textContent = course === '초등' ? '중등 용어 보기' : '초등 용어 보기';
  planets.forEach(c => { c.visible = list.includes(c.term); c.dim = n > 0 && !saved.got.includes(TERMS[c.term][0]); });
  planets.forEach(c => { c.near = 0; }); choose(-1); go('orbit');
}
function drawOrbit(t, dt) {
  if (!calm) orbitT += dt; if (!drag) spinV *= Math.exp(-dt * 2.5); spin += spinV * dt;
  const tall = cam.aspect < 1, far = tall ? 15 : 21; hoops.forEach(m => m.scale.setScalar(tall ? .66 : 1));
  cam.position.set(0, tall ? 17 : 10.5, far); cam.lookAt(0, tall ? -2.5 : -3.4, 0); cam.updateMatrixWorld();
  const list = planets.filter(c => c.visible), front = new V3(0, tall ? 1.2 : .5, tall ? -10 : -11).applyMatrix4(cam.matrixWorld);
  list.forEach((c, i) => {
    const ring = i % 3, n = Math.ceil((list.length - ring) / 3), a = (i / 3 | 0) / n * 6.283 + ring * .5 + orbitT * [.16, .11, .075][ring] + spin, r = RINGS[ring] * (tall ? .66 : 1);
    c.position.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyAxisAngle(new V3(0, 0, 1), TILT[ring]);
    const on = c.term === pick; c.near = calm ? +on : mix(c.near, +on, 1 - Math.exp(-dt * 7)); c.position.lerp(front, c.near); // 고른 카드는 앞으로 날아와요
    c.scale.setScalar(mix(.82, tall ? 1.15 : 1.5, c.near)); c.material.color.set(c.dim && !on ? '#5f8f8f' : '#ffffff'); c.quaternion.copy(cam.quaternion); c.renderOrder = c.position.z + c.near * 50;
  });
  core.tail.rotation.y = Math.sin(t * 2) * .5; core.torso.position.y = .75 + Math.sin(t * 2) * .04; core.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (1 + Math.sin(t * 2) * .25); });
  gl.render(space, cam);
}

/* ---------- 6) 화면 전환, 조작, 소리 ---------- */
let view = 'town', paused = false;
function go(v) {
  view = v; document.body.dataset.view = v; paused = false;
  $('town').hidden = v !== 'town'; $('hud').hidden = v !== 'sea'; $('orbit').hidden = v !== 'orbit'; $('paused').hidden = $('result').hidden = true;
  if (v !== 'sea') { hum(false); if (play) play.on = false; }
  if (v === 'town') { scrollTo(0, 0); walk = 0; }
  resize();
}
function pause(on) { if (view !== 'sea' || !play.on || paused === on) return; paused = on; $('paused').hidden = !on; hum(!on); if (on) $('paused').querySelector('button').focus(); else document.activeElement.blur(); }
const stroll = () => { const s = [...document.querySelectorAll('#town section')], at = Math.round(scrollY / innerHeight); s[Math.min(at + 1, s.length - 1)].scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); };
const acts = { walk: stroll, play: startGame, orbit: openOrbit, town: () => go('town'), pause: () => pause(true), resume: () => pause(false), prev: () => turn(-1), next: () => turn(1), swap: () => { course = course === '초등' ? '중등' : '초등'; openOrbit(); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) { wake(); if (b.dataset.course) course = b.dataset.course; acts[b.dataset.act](); if (b.dataset.act === 'play') b.blur(); } });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, l = k === 'ArrowLeft' || e.code === 'KeyA', r = k === 'ArrowRight' || e.code === 'KeyD';
  if (view === 'sea' && play.on) { if ((l || r) && !e.repeat) { steer(l ? -1 : 1); e.preventDefault(); } if (k === 'Escape' || e.code === 'KeyP') pause(!paused); }
  else if (view === 'orbit' && (l || r)) turn(l ? -1 : 1);
});
let drag = null; const ray = new THREE.Raycaster();
$('stage').addEventListener('pointerdown', e => {
  if (view === 'sea' && play.on && !paused) { // 누른 자리에 가까운 칸으로 바로 이동
    const at = LANE.map(v => new V3(v, waterAt(v).y, 0).project(cam).x), m = e.clientX / innerWidth * 2 - 1; setLane(m < (at[0] + at[1]) / 2 ? 0 : m < (at[1] + at[2]) / 2 ? 1 : 2);
  } else if (view === 'orbit') { drag = { x: e.clientX, far: 0 }; try { $('stage').setPointerCapture(e.pointerId); } catch (_) {} }
});
$('stage').addEventListener('pointermove', e => { if (!drag) return; const d = e.clientX - drag.x; drag.x = e.clientX; drag.far += Math.abs(d); spin -= d * .005; spinV = -d * .12; });
addEventListener('pointercancel', () => { drag = null; });
addEventListener('pointerup', e => {
  if (!drag) return; const tap = drag.far < 8; drag = null; if (!tap) return; spinV = 0;
  ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); const h = ray.intersectObjects(planets.filter(c => c.visible))[0]; choose(h && h.object.term !== pick ? h.object.term : -1);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });

let audio, out, wind, mute = false;
function wake() { // 소리는 사용자가 한 번 누른 뒤에만 켤 수 있어요
  if (audio) return; try {
    audio = new AudioContext(); out = audio.createGain(); out.gain.value = mute ? 0 : 1; out.connect(audio.destination);
    const b = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .03; d[i] = l * 5; }
    const s = audio.createBufferSource(); s.buffer = b; s.loop = true; wind = audio.createGain(); wind.gain.value = 0; s.connect(wind).connect(out); s.start();
  } catch (e) { audio = null; }
}
function hum(on) { if (audio) wind.gain.setTargetAtTime(on ? .22 : 0, audio.currentTime, .4); }
function beep(notes, type = 'triangle', vol = .14) { if (!audio) return; notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * .09; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .16); o.connect(g).connect(out); o.start(at); o.stop(at + .17); }); }
$('mute').onclick = e => { mute = !mute; if (audio) out.gain.value = mute ? 0 : 1; e.currentTarget.textContent = mute ? '소리 켜기' : '소리 끄기'; e.currentTarget.setAttribute('aria-pressed', mute); e.currentTarget.blur(); };

function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h;
  // 세로로 긴 휴대폰에서도 세 칸이 모두 보이도록 가로 시야를 지켜요
  const wide = (view === 'orbit' ? 50 : view === 'sea' ? 52 : 40) * Math.PI / 180;
  cam.fov = clamp(2 * Math.atan(Math.tan(wide / 2) / cam.aspect) * 180 / Math.PI, 50, 88); cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
let last = 0, clock = 0; gl.shadowMap.needsUpdate = true;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (paused) return; clock += dt;
  ({ town: drawTown, sea: drawSea, orbit: drawOrbit })[view](clock, dt);
}
resize(); requestAnimationFrame(frame);
if (document.fonts) document.fonts.load('40px PaperlogyTitle', '가').then(() => redraw.forEach(f => f())).catch(() => {});
}
