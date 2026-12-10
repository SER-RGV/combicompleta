const fs = require('fs');
const vm = require('vm');

const path = require('path');
const html = fs.readFileSync(path.resolve(__dirname, '..', '..', 'DEADBEAT24.html'), 'utf8');
const blocks = [];
const re = /<script([^>]*)>/g; let m;
while ((m = re.exec(html))) {
  const end = html.indexOf('</script>', m.index + m[0].length);
  if (end < 0) continue;
  blocks.push({ i: blocks.length, attrs: m[1], src: html.slice(m.index + m[0].length, end) });
}

/* ---------- a permissive DOM / canvas stub ---------- */
function ctx2d() {
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'canvas') return { width: 960, height: 540 };
      if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern')
        return () => ({ addColorStop() {} });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'isPointInPath') return () => false;
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}

function el(tag) {
  const node = {
    tagName: String(tag || 'div').toUpperCase(),
    style: new Proxy({}, { get: (t, k) => (k in t ? t[k] : ''), set: (t, k, v) => (t[k] = v, true) }),
    dataset: {},
    children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    _attrs: {},
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; },
    removeAttribute(k) { delete this._attrs[k]; },
    hasAttribute(k) { return k in this._attrs; },
    appendChild(c) { this.children.push(c); return c; },
    prepend() {}, append() {}, after() {}, before() {}, replaceWith() {},
    replaceChildren() {}, insertAdjacentHTML() {}, insertAdjacentElement() { return null; },
    scrollIntoView() {}, setPointerCapture() {}, releasePointerCapture() {},
    requestFullscreen() { return Promise.resolve(); },
    getElementsByTagName() { return [el('div')]; },
    getElementsByClassName() { return []; },
    cloneNode() { return el(this.tagName); },
    get firstChild() { return null; }, get lastChild() { return null; },
    get nextSibling() { return null; }, get childNodes() { return []; },
    get offsetParent() { return null; },
    setSelectionRange() {}, select() {},
    getContext2D() { return ctx2d(); },
    removeChild(c) { return c; },
    insertBefore(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, right: 960, bottom: 540, width: 960, height: 540 }; },
    getContext() { return ctx2d(); },
    toDataURL() { return 'data:image/png;base64,'; },
    focus() {}, blur() {}, click() {}, remove() {},
    querySelector() { return el('div'); }, contains() { return false; },
    querySelectorAll() { return []; },
    closest() { return null; },
    animate() { return { cancel() {}, finished: Promise.resolve(), addEventListener() {} }; },
    get parentNode() { return null; },
    offsetWidth: 960, offsetHeight: 540, clientWidth: 960, clientHeight: 540,
    scrollWidth: 960, scrollHeight: 540, width: 960, height: 540,
    textContent: '', innerHTML: '', innerText: '', value: '', checked: false, disabled: false,
    play() { return Promise.resolve(); }, pause() {}, load() {}
  };
  node.style.setProperty = () => {};
  return node;
}

const doc = {
  body: el('body'),
  head: el('head'),
  documentElement: el('html'),
  hidden: false,
  visibilityState: 'visible',
  readyState: 'complete',
  createElement: t => el(t),
  createElementNS: (ns, t) => el(t),
  createTextNode: t => ({ nodeValue: t, textContent: t }),
  createDocumentFragment: () => el('fragment'),
  getElementById: () => el('div'),
  querySelector: () => el('div'),
  querySelectorAll: () => [],
  getElementsByTagName: () => [el('div')],
  getElementsByClassName: () => [],
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  hasFocus: () => false,
  exitFullscreen() {},
  fullscreenElement: null
};

const storage = new Map();
const localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k),
  clear: () => storage.clear(),
  key: i => Array.from(storage.keys())[i] ?? null,
  get length() { return storage.size; }
};

const win = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  document: doc, localStorage, sessionStorage: localStorage,
  location: { href: 'http://localhost/', search: '', hash: '', pathname: '/', origin: 'http://localhost' },
  navigator: { userAgent: 'node', language: 'es', maxTouchPoints: 0, vibrate() {} },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame() {},
  setTimeout: (fn, ms) => setTimeout(fn, Math.min(ms || 0, 5)), clearTimeout,
  setInterval: () => 0, clearInterval,
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  getComputedStyle: () => new Proxy({}, { get: () => '' }),
  Audio: function () { return { play: () => Promise.resolve(), pause() {}, addEventListener() {} }; },
  SpeechSynthesisUtterance: function () { return {}; },
  speechSynthesis: { speak() {}, cancel() {}, getVoices: () => [] },
  URL: { createObjectURL: () => 'blob:', revokeObjectURL() {} },
  Image: function () { return el('img'); },
  ResizeObserver: function () { return { observe() {}, disconnect() {} }; },
  IntersectionObserver: function () { return { observe() {}, disconnect() {} }; },
  alert() {}, confirm: () => false, prompt: () => null,
  console
};
win.window = win;
win.globalThis = win;
win.self = win;
win.top = win;
win.parent = win;

const ctx = vm.createContext(win);
ctx.window = win;
ctx.document = doc;
ctx.localStorage = localStorage;
ctx.navigator = win.navigator;
ctx.console = console; ctx.crypto = { getRandomValues: a => { for (let i=0;i<a.length;i++) a[i] = (i*97+13)&255; return a; } };
ctx.setTimeout = (fn, ms) => setTimeout(fn, Math.min(ms || 0, 5)); ctx.clearTimeout = clearTimeout;
ctx.setInterval = () => 0; ctx.clearInterval = clearInterval;
ctx.requestAnimationFrame = win.requestAnimationFrame;
ctx.cancelAnimationFrame = win.cancelAnimationFrame;
ctx.Math = Math; ctx.JSON = JSON; ctx.Date = Date; ctx.Object = Object;
ctx.Array = Array; ctx.Uint8ClampedArray = Uint8ClampedArray; ctx.Float32Array = Float32Array;
ctx.Map = Map; ctx.Set = Set; ctx.Promise = Promise; ctx.Error = Error;
ctx.Number = Number; ctx.String = String; ctx.Boolean = Boolean;
ctx.URLSearchParams = URLSearchParams; ctx.parseInt = parseInt; ctx.parseFloat = parseFloat; ctx.isNaN = isNaN; ctx.isFinite = isFinite;

/* load every classic script block in order, exactly like the browser */
const report = [];
for (const b of blocks) {
  const tag = (b.attrs.match(/id="([^"]*)"/) || [])[1] || ('block' + b.i);
  if (/text\/plain/.test(b.attrs)) { report.push({ tag, skipped: 'text/plain' }); continue; }
  try {
    vm.runInContext(b.src, ctx, { filename: tag + '.js', timeout: 25000 });
    report.push({ tag, ok: true });
  } catch (e) {
    report.push({ tag, ok: false, err: String(e && e.message).slice(0, 160),
                  stack: String(e && e.stack).split('\n').slice(0, 6).join(' | ') });
  }
}

console.log('__DD_BRIDGE present:', typeof ctx.__DD_BRIDGE);

const B = ctx.__DD_BRIDGE;
const out = {};
function t(name, fn) { try { out[name] = fn(); } catch (e) { out[name] = 'ERR ' + String(e.message).slice(0, 110); } }
if (B) {
  try { B.startRun(); } catch (e) {}
  try { if (B.setPaused) B.setPaused(false); } catch (e) {}
  const s0 = B.getSnapshot();
  out.boot = { running: s0.running, paused: s0.paused, dead: s0.dead, weapon: s0.weapon,
               hp: s0.hp, credits: s0.credits, enemies: s0.enemies.length };

  /* let waves spawn */
  let last = B.testStep({ fire: false }, 180);
  out.waves = { enemies: last.enemies.length, shotsFired: last.fire.shotsFired };

  t('idle', () => { const b = B.testStep({ fire: false }, 60);
    return { shotsFiredDelta: b.fire.shotsFired - last.fire.shotsFired, bullets: b.bullets.length }; });

  t('holding', () => { const b0 = last;
    const b = B.testStep({ fire: true }, 60);
    return { shotsFiredDelta: b.fire.shotsFired - b0.fire.shotsFired, interval: +b.fire.interval.toFixed(4),
             recoil: b.fire.recoil, muzzleActive: b.fire.muzzleUntil > 0,
             bullets: b.bullets.length, cooldown: +b.fire.cooldown.toFixed(4) }; });

  t('aimVector', () => { const d = B.testStep({ fire: true, aim: -Math.PI / 2 }, 2);
    const l = d.bullets[d.bullets.length - 1] || {};
    return { vx: +(+l.vx || 0).toFixed(1), vy: +(+l.vy || 0).toFixed(1),
             speed: +Math.hypot(l.vx || 0, l.vy || 0).toFixed(1) }; });

  t('switchOff', () => { ctx.DD_WEAPON_FIRE_V1 = false;
    const a = B.testStep({ fire: false }, 1);
    const b = B.testStep({ fire: true }, 60);
    const res = { enabled: b.fire.enabled, shotsFiredDelta: b.fire.shotsFired - a.fire.shotsFired };
    ctx.DD_WEAPON_FIRE_V1 = true; return res; });

  /* --- damage / death / rewards: aim at the nearest enemy and hold fire --- */
  t('killChain', () => {
    let st = B.getSnapshot();
    const startEnemies = st.enemies.length;
    const startCredits = st.credits;
    let killedSomething = false, sawDamage = false;
    for (let step = 0; step < 90; step++) {
      st = B.getSnapshot();
      const p = st.player;
      const alive = st.enemies;
      if (!alive.length) break;
      let best = alive[0], bd = Infinity;
      for (const e of alive) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < bd) { bd = d; best = e; }
      }
      const aim = Math.atan2(best.y - p.y, best.x - p.x);
      const r = B.testStep({ fire: true, aim }, 6);
      if (r.enemies.length < alive.length) killedSomething = true;
      if (r.bullets.length < alive.length + 5) sawDamage = true;
      if (st.dead) break;
    }
    const fin = B.getSnapshot();
    return { startEnemies, endEnemies: fin.enemies.length, startCredits, endCredits: fin.credits,
             killedSomething, shotsFired: fin.fire ? fin.fire.shotsFired : null, hpLost: fin.hp < s0.hp };
  });

  /* --- shotgun through the real weapon table --- */
  t('shotgun', () => {
    const eq = B.buyOrEquipWeapon && B.buyOrEquipWeapon('olympia');
    const st = B.getSnapshot();
    const before = B.testStep({ fire: false }, 1);
    const r = B.testStep({ fire: true }, 1);
    return { equipReturn: eq, weaponNow: B.getSnapshot().weapon,
             shotsDelta: r.fire.shotsFired - before.fire.shotsFired,
             pelletsSpawned: r.bullets.length, interval: +r.fire.interval.toFixed(4) };
  });
}
/* ---------------------------------------------------------------
   Assertions against the real booted engine (__DD_BRIDGE).
   Any failure exits non-zero so this can gate the PR.
   --------------------------------------------------------------- */
const checks = [];
function chk(name, cond, detail) {
  checks.push({ name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + detail + ']' : ''));
}
console.log('RESULT ' + JSON.stringify(out));

chk('B1. El motor arranca y la bridge expone testStep', !!B && typeof B.testStep === 'function');
chk('B2. Partida en marcha, viva, con arma equipada',
    out.boot && out.boot.running && !out.boot.dead && out.boot.weapon, JSON.stringify(out.boot));
chk('B3. Las oleadas de enemigos se generan', out.waves && out.waves.enemies > 0,
    'enemigos=' + (out.waves && out.waves.enemies));
chk('B4. Sin input de disparo no se dispara',
    out.idle && out.idle.shotsFiredDelta === 0 && out.idle.bullets === 0, JSON.stringify(out.idle));
chk('B5. Mantener disparo dispara a cadencia (~3,5/s en 1 s)',
    out.holding && out.holding.shotsFiredDelta >= 3 && out.holding.shotsFiredDelta <= 5,
    'disparos=' + (out.holding && out.holding.shotsFiredDelta));
chk('B6. El fogonazo y el retroceso reales se activan',
    out.holding && out.holding.muzzleActive && out.holding.recoil > 0,
    'recoil=' + (out.holding && out.holding.recoil));
chk('B7. La bala viaja a la velocidad del arma (760)',
    out.aimVector && out.aimVector.speed === 760, JSON.stringify(out.aimVector));
chk('B8. El interruptor de reversión corta el disparo por completo',
    out.switchOff && out.switchOff.enabled === false && out.switchOff.shotsFiredDelta === 0,
    JSON.stringify(out.switchOff));
chk('B9. La cadena daño -> muerte -> recompensa funciona con el arma',
    out.killChain && out.killChain.killedSomething && out.killChain.endCredits > out.killChain.startCredits,
    'créditos ' + (out.killChain && out.killChain.startCredits) + ' -> ' + (out.killChain && out.killChain.endCredits));

const bad = checks.filter(c => !c.pass);
console.log('\n==== PUESTA EN MARCHA REAL ====');
console.log('PASS ' + (checks.length - bad.length) + '/' + checks.length);
process.exit(bad.length ? 1 : 0);


