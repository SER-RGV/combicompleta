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
let causal = null;              /* resultado de la prueba causal (seudocontrol) */
let rigSwap = null;             /* P2: equipar por la puerta del motor */
let pointBlank = null;          /* P2: geometría a bocajarro */
function t(name, fn) { try { out[name] = fn(); } catch (e) { out[name] = 'ERR ' + String(e.message).slice(0, 110); } }
if (B) {
  /* P2 — las dos sondas que abren partida propia van PRIMERO: más tarde el
     combate llega al game over y el motor no revive al jugador (Mr congela
     testStep), así que no podrían medir nada.
     (a) equipar por la puerta del motor (`cd`) y no escribiendo el campo.
     (b) a bocajarro: el perdigón nace en la boca del arma, y el tramo inicial
         debe cubrir el hueco entre el hombro y esa boca. */
  try { rigSwap = runRigSwap(); } catch (e) { rigSwap = { err: String(e.message).slice(0, 120) }; }
  try { pointBlank = runPointBlank(); } catch (e) { pointBlank = { err: String(e.message).slice(0, 120) }; }

  try { B.startRun(); } catch (e) {}
  try { if (B.setPaused) B.setPaused(false); } catch (e) {}
  const s0 = B.getSnapshot();
  out.boot = { running: s0.running, paused: s0.paused, dead: s0.dead, weapon: s0.weapon,
               hp: s0.hp, credits: s0.credits, enemies: s0.enemies.length };

  /* Cadencia medida sobre el Tf() real, ANTES de que el combate pueda matar
     al jugador (si muere, testStep deja de ejecutar fotogramas). */
  try {
    const c0 = B.getSnapshot().fire.shotsFired;
    B.testStep({ fire: true }, 180);           /* 3 s a 60 fps */
    const c1 = B.getSnapshot().fire.shotsFired;
    out.cadence3s = c1 - c0;
  } catch (e) { out.cadence3s = null; }

  /* La prueba de daño causal va PRIMERO, con la partida recién iniciada: las
     fases siguientes combaten hasta el game over y el motor no revive. */
  try { causal = runCausal(); } catch (e) { causal = { err: String(e.message).slice(0, 80) }; }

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
/* --- lectura de hp/kills del motor para la prueba de daño causal --- */
function hpProbe() {
  try {
    const a = B.getActors ? B.getActors() : null;
    if (!a) return null;
    return { enemies: a.enemies.map(function (e) { return { x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp }; }),
             player: a.player };
  } catch (e) { return null; }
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

/* ---------------------------------------------------------------
   DAÑO CAUSAL: ¿la baja la produce una bala del jugador?
   Se compara el hp del MISMO enemigo antes/después de dispararle, y se
   distingue de las bajas que ocurren sin disparar (control).
   --------------------------------------------------------------- */
function runCausal() {
  const out = { hits: 0, killed: 0, controlKills: 0, hpBefore: null, hpAfter: null,
                placed: false, offset: null, alive: false, attempts: 0,
                creditsBefore: null, creditsAfter: null, deathDelta: null };

  /* Arena determinista. OJO: `startRun()` NO revive al jugador; por eso esta
     prueba se ejecuta la primera, con la partida recien iniciada. El motor solo
     se considera listo si el reloj de `Tf` avanza de verdad y hay enemigos:
     si no, se informa del fallo en lugar de dar el resultado por bueno. */
  let ready = false;
  for (let attempt = 0; attempt < 6 && !ready; attempt++) {
    out.attempts = attempt + 1;
    try { B.startRun(); } catch (e) {}
    try { if (B.setPaused) B.setPaused(false); } catch (e) {}
    const t0 = B.getActors().time;
    B.testStep({ fire: false }, 20);
    const t1 = B.getActors().time;
    ready = (t1 - t0) > 0.3 && B.getActors().enemies.length > 0;
  }
  out.alive = ready;
  if (!ready) return out;

  const st = hpProbe();
  if (!st || !st.enemies.length) return out;

  const p0 = st.player;
  const originY = B.getSnapshot().fire.originY;
  out.offset = +(originY - p0.y).toFixed(1);

  const idx = 0;
  out.placed = !!B.debugPlaceEnemy(idx, p0.x + 120, originY);
  if (!out.placed) return out;

  /* ---- CONTROL: 40 fotogramas sin disparar ---- */
  const before = hpProbe().enemies[idx];
  B.testStep({ fire: false }, 40);
  const afterIdle = hpProbe().enemies[idx];
  out.controlKills = afterIdle ? 0 : 1;
  out.hpBefore = before ? before.hp : null;

  /* ---- TRATAMIENTO: recoloca a la altura del arma y dispara a 0 rad ---- */
  const hit0 = B.getSnapshot().fire.shotsHit;
  out.creditsBefore = B.getSnapshot().credits;
  const deaths0 = B.getActors().deaths.length;
  let alive = true;
  for (let k = 0; k < 40; k++) {
    const now = hpProbe();
    if (!now || !now.enemies[idx]) { alive = false; break; }
    const oy = B.getSnapshot().fire.originY;
    out.offset = +(oy - now.player.y).toFixed(1);
    B.debugPlaceEnemy(idx, now.player.x + 120, oy);
    B.testStep({ fire: true, aim: 0 }, 1);   /* 1 bala por paso: impacto inequivoco */
    if (!hpProbe().enemies[idx] || hpProbe().enemies.length < now.enemies.length) {
      /* fotografia en el mismo fotograma de la baja: 1 impacto -> 1 muerte */
      alive = false;
      out.hitsAtKill = B.getSnapshot().fire.shotsHit - hit0;
      out.deathsAtKill = B.getActors().deaths.length - deaths0;
      break;
    }
  }
  out.killed = alive ? 0 : 1;
  const fin = hpProbe();
  /* Si el enemigo vigilado ya no esta en la lista, murio: hp final 0. */
  out.hpAfter = out.killed === 1 ? 0 : (fin.enemies[idx] ? fin.enemies[idx].hp : 0);
  out.hits = B.getSnapshot().fire.shotsHit - hit0;
  out.creditsAfter = B.getSnapshot().credits;
  out.deathDelta = B.getActors().deaths.length - deaths0;
  return out;
}

/* ---------------------------------------------------------------
   P2 · EQUIPAR POR LA PUERTA DEL MOTOR
   El rig orgánico exponía `setWeapon/equip` escribiendo `Yo.weapon` a mano:
   `Dt.slots[id]` no existía y el siguiente `Tf()` moría en
   `Dt.slots[Yo.weapon].rank`. La prueba usa el mismo objeto que el botón
   «EQUIPAR EN VIVO» del depurador y exige que el motor siga vivo y que el
   arma quede realmente equipada con su cadencia.
   --------------------------------------------------------------- */
function runRigSwap() {
  const out = { rig: false, equip: false, err: null, weapon: null, interval: null, played: 0 };
  const rig = ctx.DMO && ctx.DMO.weaponRig;
  out.rig = !!(rig && typeof rig.setWeapon === 'function' && typeof rig.catalog === 'function');
  if (!out.rig) return out;
  try { B.startRun(); } catch (e) {}
  try { if (B.setPaused) B.setPaused(false); } catch (e) {}
  B.testStep({ fire: false }, 10);
  const before = B.getSnapshot();
  out.before = before.weapon;
  out.equip = !!rig.setWeapon('mp40');
  try {
    /* el cambio de arma arma su enfriamiento (~0,5 s): 40 fotogramas */
    const after = B.testStep({ fire: true }, 40);
    out.weapon = after.weapon;
    out.interval = +after.fire.interval.toFixed(4);
    out.played = after.fire.shotsFired - before.fire.shotsFired;
  } catch (e) {
    out.err = e.constructor.name + ': ' + e.message;
  }
  /* La sonda devuelve el arma inicial: el resto del guion mide M1911. */
  try { out.restored = !!rig.setWeapon(out.before) && B.getSnapshot().weapon === out.before; }
  catch (e) { out.restored = false; }
  return out;
}

/* ---------------------------------------------------------------
   P2 · GEOMETRÍA A BOCAJARRO
   El perdigón nace en la boca del arma (Et), ≈46 px por delante del hombro.
   Un enemigo en contacto (centro a ~28 px, r=12) quedaba entre el hombro y
   la boca: la bala nacía ya pasada y el disparo no lo tocaba. Se exige
   impacto en el primer fotograma a esa distancia y, como control, que un
   enemigo DETRÁS del jugador (que no está en la línea de tiro) no reciba nada.
   --------------------------------------------------------------- */
function runPointBlank() {
  const out = { front: null, behind: null };
  const shoot = function (offset) {
    let ready = false;
    for (let attempt = 0; attempt < 6 && !ready; attempt++) {
      try { B.startRun(); } catch (e) {}
      try { if (B.setPaused) B.setPaused(false); } catch (e) {}
      for (let k = 0; k < 40 && B.getActors().enemies.length === 0; k++) B.testStep({ fire: false }, 5);
      ready = B.getActors().enemies.length > 0;
    }
    if (!ready) return { err: 'sin arena' };
    B.testStep({ fire: false }, 10);
    const oy = B.getSnapshot().fire.originY;
    const p = B.getActors().player;
    if (!B.debugPlaceEnemy(0, p.x + offset, oy)) return { err: 'sin enemigo colocable' };
    const h0 = B.getSnapshot().fire.shotsHit;
    const d0 = B.getActors().deaths.length;
    let hits = 0;
    for (let k = 0; k < 8; k++) {
      const pl = B.getActors().player;
      if (!B.getActors().enemies[0]) break;
      B.debugPlaceEnemy(0, pl.x + offset, oy);   /* fija la diana: aísla la geometría */
      const st = B.testStep({ fire: true, aim: 0 }, 1);
      hits = st.fire.shotsHit - h0;
      if (hits > 0) break;
    }
    return { offset: offset, hits: hits, deaths: B.getActors().deaths.length - d0 };
  };
  out.front = shoot(28);
  out.behind = shoot(-28);
  return out;
}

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
chk('B12. El motor registra impactos del proyectil del jugador (un.shotsHit)',
    causal && !causal.err && causal.hits > 0,
    causal ? ('impactos_registrados=' + causal.hits) : 'sin datos');
chk('B10. Disparar reduce el hp del enemigo colocado (o lo elimina de un golpe)',
    causal && !causal.err && causal.placed &&
    ((causal.hpAfter !== null && causal.hpAfter < causal.hpBefore) || causal.killed === 1),
    causal ? ('hp ' + causal.hpBefore + ' -> ' + causal.hpAfter + ' muerto=' + causal.killed) : 'sin datos');
chk('B14. El motor simula durante la prueba causal (reloj y enemigos listos)',
    causal && !causal.err && causal.alive === true,
    causal ? ('arena_lista=' + causal.alive + ' desfase_arma=' + causal.offset + 'px') : 'sin datos');
chk('B15. Ninguna baja sin impacto de proyectil (sin dano duplicado ni muerte indirecta)',
    causal && !causal.err && causal.killed === 1 && causal.hitsAtKill >= 1 &&
    causal.deathsAtKill >= 1 && causal.deathsAtKill <= causal.hitsAtKill,
    causal ? ('en el fotograma de la baja: impactos=' + causal.hitsAtKill +
              ' bajas=' + causal.deathsAtKill + ' (no puede haber mas bajas que impactos; ' +
              'total sesion=' + causal.hits + '/' + causal.deathDelta + ')') : 'sin datos');
chk('B11. Sin disparar el enemigo no pierde vida (control causal)',
    causal && !causal.err && causal.controlKills === 0,
    causal ? ('bajas_sin_disparar=' + causal.controlKills) : 'sin datos');
chk('B9. La cadena proyectil -> muerte -> recompensa: la baja la causa el proyectil y paga',
    causal && !causal.err && causal.killed === 1 && causal.hits > 0 &&
    causal.creditsAfter > causal.creditsBefore,
    causal ? ('impactos=' + causal.hits + ' muerto=' + causal.killed + ' creditos ' +
              causal.creditsBefore + ' -> ' + causal.creditsAfter) : 'sin datos');


chk('B13. Cadencia medida con Tf() real: ~3 disparos/s con M1911 en 3 s',
    out.cadence3s !== null && out.cadence3s >= 8 && out.cadence3s <= 13,
    'disparos_en_3s=' + out.cadence3s + ' (esperado ~10-11)');

chk('B16. Equipar por la puerta del motor (rig organico) no congela la simulacion',
    rigSwap && !rigSwap.err && rigSwap.rig && rigSwap.equip && rigSwap.weapon === 'mp40' &&
    rigSwap.played > 0 && rigSwap.restored === true,
    rigSwap ? JSON.stringify(rigSwap) : 'sin datos');
chk('B17. A bocajarro (enemigo en contacto) el proyectil impacta; detras no',
    pointBlank && pointBlank.front && pointBlank.behind &&
    pointBlank.front.hits >= 1 && pointBlank.behind.hits === 0,
    pointBlank ? JSON.stringify(pointBlank) : 'sin datos');

const bad = checks.filter(c => !c.pass);
console.log('\n==== PUESTA EN MARCHA REAL ====');
console.log('PASS ' + (checks.length - bad.length) + '/' + checks.length);
process.exit(bad.length ? 1 : 0);


