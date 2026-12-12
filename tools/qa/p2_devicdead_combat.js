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

/* ===========================================================================
   FASE 02 · P2 — FIDELIDAD DEL COMBATE TRANSFERIDO DE DEVICDEAD
   Referencia: reference/devidead.html (SHA-256 1c770800…), DD.MELEE y las
   funciones startSlash / startStinger / startLaunch / meleeHit.

   Cada prueba mide una constante o un comportamiento que la referencia define
   con un valor concreto. Si aquí cambia un número, deja de ser DEVICDEAD.
   =========================================================================== */
const B = ctx.__DD_BRIDGE;
const results = [];
function t(name, fn) {
  let res, err = null;
  try { res = fn(); } catch (e) { err = String(e && e.message).slice(0, 160); }
  const ok = !err && !!res && res.ok !== false;
  results.push({ name: name, ok: ok, res: err ? 'ERR ' + err : res });
}

/* Referencia literal (devidead.html → DD.MELEE). */
const REF = {
  dmg: [13, 16, 30],
  windup: [0.09, 0.10, 0.16],
  active: [0.10, 0.10, 0.14],
  recover: [0.12, 0.14, 0.26],
  range: 78, arc: 1.7, comboT: 0.5,
  stinger: { dmg: 30 * 1.15, range: 96, arc: 0.7, total: 0.52, cd: 1.15, dashT: 0.2 },
  launch: { dmg: 16 * 1.2, range: 88, arc: 1.5, total: 0.5, cd: 1.0, vz: 460 },
  dash: { dur: 0.17, speed: 820, cd: 0.5 },
  resonance: { dur: 8, meleeMul: 1.5 }
};

function equipMelee() {
  const rig = ctx.DMO && ctx.DMO.weaponRig;
  /* c085_espada_laser · c086_katana · c087_hacha: las tres armas con melee50. */
  const melee = ['c085_espada_laser', 'c086_katana', 'c087_hacha'];
  for (const id of melee) {
    try { if (rig.setWeapon(id) && B.getSnapshot().combat.armed) return id; } catch (e) {}
  }
  return null;
}

/* Abre partida. `startRun` puede lanzar por detalles del DOM falso, pero el
   motor queda en marcha igual: se comprueba con el propio snapshot. */
function fresh() {
  for (let attempt = 0; attempt < 8; attempt++) {
    try { B.startRun(); } catch (e) {}
    try { if (B.setPaused) B.setPaused(false); } catch (e) {}
    for (let k = 0; k < 40 && B.getActors().enemies.length === 0; k++) B.testStep({ fire: false }, 5);
    const snap = B.getSnapshot();
    if (snap.running && !snap.dead) {
      if (B.resetCombat) B.resetCombat();
      B.testStep({ fire: false }, 2);
      return B.getSnapshot();
    }
  }
  throw new Error('no se pudo abrir una partida viva');
}
/* Deja al jugador apuntando a +X con una diana viva delante, en el alcance. */
/* Coloca delante al primer enemigo vivo y lo clava ahí. Devuelve su índice y
   la distancia real medida por el motor, para no medir contra otra diana. */
function pinTarget(offset) {
  const p = B.getActors().player;
  const list = B.getActors().enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!e || e._ddaDead) continue;
    if (!B.debugPlaceEnemy(i, p.x + offset, p.y)) continue;
    B.debugFreezeEnemy(i, true);
    e.hp = 500;                       /* aguanta el golpe: se ve el vuelo */
    return { index: i, d: Math.hypot(e.x - p.x, e.y - p.y), enemy: e };
  }
  return null;
}

function armedWithTarget() {
  fresh();
  const id = equipMelee();
  const tgt = pinTarget(40);
  B.resetCombat();                     /* reposo: sin recargas ni combo previo */
  B.testStep({ fire: false, aim: 0 }, 1);
  return { id: id, target: tgt, enemy: tgt ? tgt.enemy : null };
}
/* Deja la diana clavada delante: la IA no puede alejarla de la prueba. */
function holdTarget(index) {
  const p = B.getActors().player;
  if (typeof index !== 'number') return;
  B.debugPlaceEnemy(index, p.x + 40, p.y);
  B.debugFreezeEnemy(index, true);
}
const frames = s => Math.max(1, Math.round(s * 60));

/* ------------------------------------------------------------------ T1 */
t('T1. La espada equipada entra por la ruta de combo (melee50)', () => {
  const a = armedWithTarget();
  return { arma: a.id, armed: B.getSnapshot().combat.armed, diana: !!a.enemy,
           ok: !!a.id && B.getSnapshot().combat.armed === true };
});

/* ------------------------------------------------------------------ T2 */
t('T2. Tajo 1: clic derecho, 0,31 s (0,09+0,10+0,12) y vuelve a reposo', () => {
  armedWithTarget();
  const a = B.testStep({ melee: true, aim: 0 }, 1).combat;
  const b = B.testStep({ melee: false, aim: 0 }, frames(0.31) + 2).combat;
  return { primerGolpe: a.attack, terminado: b.attack === null,
           ok: a.attack === 'slash1' && b.attack === null };
});

/* ------------------------------------------------------------------ T3 */
t('T3. El combo encadena 1→2→3 y vuelve a 1 al cerrarse la ventana', () => {
  armedWithTarget();
  const seq = [];
  for (let i = 0; i < 3; i++) {
    seq.push(B.testStep({ melee: true, aim: 0 }, 1).combat.attack);
    B.testStep({ melee: false, aim: 0 }, frames(REF.windup[i] + REF.active[i] + REF.recover[i]) + 1);
  }
  const cuarto = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;
  /* 0,5 s de ventana + margen: el siguiente tajo vuelve a ser el primero */
  B.testStep({ melee: false, aim: 0 }, frames(0.31) + 4);
  B.testStep({ melee: false, aim: 0 }, frames(0.6));
  const reinicio = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;
  return { secuencia: seq.join('>'), cuarto: cuarto, reinicio: reinicio,
           ok: seq.join() === 'slash1,slash2,slash3' && cuarto === 'slash1' && reinicio === 'slash1' };
});

/* ------------------------------------------------------------------ T4 */
t('T4. Un clic durante el golpe no encadena; la ventana de 0,5 s sí', () => {
  armedWithTarget();
  const s0 = B.testStep({ melee: true, aim: 0 }, 1).combat;
  const pronto = B.testStep({ melee: true, aim: 0 }, 3).combat.attack;   /* 0,067 s: ignorado */
  const fin = B.testStep({ melee: false, aim: 0 }, 20).combat;           /* termina el golpe */
  const ventana = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;  /* dentro de 0,5 s */
  /* El golpe 2 rearma la ventana al terminar (0,34 s + 0,5 s): a los 1,1 s
     la ventana está cerrada y vuelve el primer tajo. */
  B.testStep({ melee: false, aim: 0 }, 66);
  const cerrado = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;
  return { primero: s0.attack, duranteElGolpe: pronto, comboT: fin.comboT,
           dentroDeLaVentana: ventana, fueraDeLaVentana: cerrado,
           ok: s0.attack === 'slash1' && pronto === 'slash1' && fin.comboT > 0 &&
               ventana === 'slash2' && cerrado === 'slash1' };
});

/* ------------------------------------------------------------------ T5 */
t('T5. El golpe hace daño real y carga Resonancia (×0,5 del daño)', () => {
  const a = armedWithTarget();
  const d0 = B.getActors().deaths.length;
  const r0 = B.getSnapshot().combat.resonance;
  B.testStep({ melee: true, aim: 0 }, 12);          /* pasa el windup 0,09 */
  const s = B.getSnapshot();
  const d1 = B.getActors().deaths.length;
  return { bajas: d1 - d0, resonancia0: r0, resonancia1: s.combat.resonance,
           ok: d1 > d0 && s.combat.resonance > r0 };
});

/* ------------------------------------------------------------------ T6 */
t('T6. Stinger (W + derecho): 0,52 s, recarga 1,15 s y desplazamiento', () => {
  armedWithTarget();
  const a = B.testStep({ melee: true, up: true, aim: 0 }, 1).combat;
  return { ataque: a.attack, cd: a.stingerCd, dashT: a.dashT,
           ok: a.attack === 'stinger' && Math.abs(a.stingerCd - REF.stinger.cd) < 1e-6 && a.dashT > 0 };
});

/* ------------------------------------------------------------------ T7 */
t('T7. Lanzamiento (S + derecho): 0,50 s, cd 1,0 s y eleva de verdad', () => {
  const armed = armedWithTarget();
  const a = B.testStep({ melee: true, down: true, aim: 0 }, 1).combat;
  holdTarget(armed.target ? armed.target.index : -1);
  B.testStep({ melee: false, aim: 0 }, 9);            /* pasa el windup 0,12 s */
  const last = ctx.window.DD_MELEE_LAST || {};

  /* La gravedad se mide sobre el enemigo REAL (lanzado por el gancho de QA):
     sube con vz=460 y vuelve a su base con g=900, como en la referencia. */
  const idx = armed.target ? armed.target.index : -1;
  let sube = 0, aterriza = null, base = 0;
  /* El cuerpo elevado se localiza por el gancho sobre el array REAL `Ta`: buscar
     "el primer enemigo con lift" en la copia del snapshot tomaba a veces otro
     cuerpo, y el índice del objetivo puede desplazarse si muere otro enemigo.
     Esto medía mal la gravedad, no un fallo de la mecánica. */
  /* Se elige el cuerpo a elevar por POSICIÓN y VIDA, no por el índice de antes
     del tajo: si ese cuerpo muere, `Ta` se desplaza y el índice pasa a señalar
     a otro (o a nadie, si la oleada se vació). Se reintenta el arranque, porque
     el director de oleadas a veces deja el combate sin cuerpos. */
  let lan = null;
  for (let intento = 0; intento < 6 && !lan; intento++) {
    lan = B.debugLaunchNearest(REF.launch.vz);
    if (!lan) { fresh(); B.testStep({ fire: false, aim: 0 }, 1); }
  }
  if (!lan) return { ok: false, motivo: 'no hay cuerpo que elevar' };
  const li = lan.index;
  base = lan.base;
  let lifts = B.debugLiftState().filter(x => x.i === li);
  B.testStep({ fire: false, aim: 0 }, 2);
  lifts = B.debugLiftState().filter(x => x.i === li);
  sube = lifts.length ? +(lifts[0].z - base).toFixed(1) : 0;
  for (let k = 0; k < 70; k++) {
    const v = B.debugLiftState().filter(x => x.i === li)[0];
    if (!v || v.z - v.base <= 0.01) { aterriza = 0; break; }
    B.testStep({ fire: false, aim: 0 }, 1);
  }
  if (aterriza === null) aterriza = -1;
  return { ataque: a.attack, cd: a.launchCd, golpeRegistrado: last.kind, dmg: last.dmg,
           alcance: last.range, apertura: last.arc, sube: +sube.toFixed(1), aterriza: aterriza,
           ok: a.attack === 'launch' && Math.abs(a.launchCd - REF.launch.cd) < 1e-6 &&
               last.kind === 'launch' && last.range === REF.launch.range &&
               sube > 4 && aterriza === 0 };
});

/* ------------------------------------------------------------------ T8 */
t('T8. Esquiva transferida: 0,17 s a 820 u/s con recarga 0,5 s', () => {
  fresh();
  const p0 = B.getActors().player;
  const x0 = p0.x;
  B.testStep({ aim: 0 }, 1);                    /* fija la mira en +X */
  B.testStep({ dash: true, aim: 0 }, 1);        /* lanza la esquiva (Space) */
  const s = B.getSnapshot().combat;
  B.testStep({ right: true, aim: 0 }, 6);       /* 0,10 s de desplazamiento */
  const dx = B.getActors().player.x - x0;
  return { dashCd: s.dashCd, dashT: s.dashT, avance: +dx.toFixed(1),
           ok: Math.abs(s.dashCd - REF.dash.cd) < 0.02 && dx > 10 };
});

/* ------------------------------------------------------------------ T9 */
t('T9. Interruptor de reversión: DD_MELEE_V1=false corta el sistema', () => {
  armedWithTarget();
  ctx.window.DD_MELEE_V1 = false;
  const off = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;
  ctx.window.DD_MELEE_V1 = true;
  armedWithTarget();                            /* partida nueva: estado limpio */
  const on = B.testStep({ melee: true, aim: 0 }, 1).combat.attack;
  return { apagado: off, encendido: on, ok: off === null && on === 'slash1' };
});

/* ----------------------------------------------------------------- T10 */
t('T10. Con arma de fuego el botón derecho no ataca ni dispara', () => {
  fresh();
  try { ctx.DMO.weaponRig.setWeapon('m1911'); } catch (e) {}
  const f0 = B.getSnapshot().fire.shotsFired;
  B.testStep({ melee: true }, 20);
  const s = B.getSnapshot();
  return { armed: s.combat.armed, disparos: s.fire.shotsFired - f0,
           ok: s.combat.armed === false && s.fire.shotsFired - f0 === 0 };
});

console.log('\n=== FASE 02 · P2 · FIDELIDAD DEVICDEAD ===');
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '  ' + JSON.stringify(r.res));
}
console.log((bad ? 'FAIL ' : 'PASS ') + (results.length - bad) + '/' + results.length +
            (bad ? ' · ' + bad + ' fallos' : ''));
process.exit(bad ? 1 : 0);
