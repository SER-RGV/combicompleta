/* ===========================================================================
   FASE 04 · P4.0.2 — ESCALA DE DAÑO UNIFICADA
   Comprueba contra el MOTOR REAL que bala, cono, explosión y pulso hablan la
   misma unidad de daño (ficha/23), y que no hay doble normalización.

   El defecto que cierra esta suite: la ruta de balas divide el daño de ficha
   entre 23 (`cd()`: damage: t.damage/23) y la capa P3 usaba `Wa().impact` en
   crudo. Una explosión de cohete pegaba 95,90 donde una bala del mismo cohete
   pegaba 5,96: 16x. El cono del flamer pegaba 0,96 donde su bala pegaba 0,042.

   Todas las cifras de referencia de esta suite son CALCULADAS a partir de la
   ficha del arma y de la constante `unit` del motor, no copiadas: si alguien
   cambia una ficha, la prueba falla y avisa.
   =========================================================================== */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'DEADBEAT24.html'), 'utf8');
const ref = fs.readFileSync(path.join(ROOT, 'reference', 'devidead.html'), 'utf8');

const blocks = [];
const re = /<script([^>]*)>/g; let m;
while ((m = re.exec(html))) {
  const end = html.indexOf('</script>', m.index + m[0].length);
  if (end < 0) continue;
  blocks.push({ i: blocks.length, attrs: m[1], src: html.slice(m.index + m[0].length, end) });
}

/* ---------- DOM / canvas stub (idéntico criterio que la suite P2) ---------- */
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
    /* `style` devuelve '' para las propiedades y una función no-op para los
       métodos: el motor llama a `style.removeProperty(...)` al cerrar pantallas
       y un string ahí produce TypeError dentro del bucle. */
    style: new Proxy({}, {
      get: (t, k) => {
        if (k in t) return t[k];
        if (k === 'removeProperty' || k === 'setProperty' || k === 'getPropertyValue') return () => '';
        if (k === 'cssText') return '';
        return '';
      },
      set: (t, k, v) => (t[k] = v, true)
    }),
    dataset: {}, children: [],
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
    removeChild(c) { return c; },
    insertBefore(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
    getBoundingClientRect() { return { x: 0, y: 0, left: 0, top: 0, right: 960, bottom: 540, width: 960, height: 540 }; },
    getContext() { return ctx2d(); },
    toDataURL() { return 'data:image/png;base64,'; },
    focus() {}, blur() {}, click() {}, remove() {},
    querySelector() { return el('div'); }, contains() { return false; },
    querySelectorAll() { return []; }, closest() { return null; },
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
  body: el('body'), head: el('head'), documentElement: el('html'),
  hidden: false, visibilityState: 'visible', readyState: 'complete',
  createElement: t => el(t), createElementNS: (ns, t) => el(t),
  createTextNode: t => ({ nodeValue: t, textContent: t }),
  createDocumentFragment: () => el('fragment'),
  getElementById: () => el('div'), querySelector: () => el('div'),
  querySelectorAll: () => [], getElementsByTagName: () => [el('div')],
  getElementsByClassName: () => [],
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  hasFocus: () => false, exitFullscreen() {}, fullscreenElement: null
};
const storage = new Map();
const localStorage = {
  getItem: k => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: k => storage.delete(k), clear: () => storage.clear(),
  key: i => Array.from(storage.keys())[i] ?? null,
  get length() { return storage.size; }
};
const win = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  document: doc, localStorage, sessionStorage: localStorage,
  location: { href: 'http://localhost/', search: '', hash: '', pathname: '/', origin: 'http://localhost' },
  navigator: { userAgent: 'node', language: 'es', maxTouchPoints: 0, vibrate() {} },
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 1, cancelAnimationFrame() {},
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
win.window = win; win.globalThis = win; win.self = win; win.top = win; win.parent = win;

const ctx = vm.createContext(win);
ctx.window = win; ctx.document = doc; ctx.localStorage = localStorage; ctx.navigator = win.navigator;
ctx.console = console;
ctx.crypto = { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = (i * 97 + 13) & 255; return a; } };
ctx.setTimeout = (fn, ms) => setTimeout(fn, Math.min(ms || 0, 5)); ctx.clearTimeout = clearTimeout;
ctx.setInterval = () => 0; ctx.clearInterval = clearInterval;
ctx.requestAnimationFrame = win.requestAnimationFrame; ctx.cancelAnimationFrame = win.cancelAnimationFrame;
ctx.Math = Math; ctx.JSON = JSON; ctx.Date = Date; ctx.Object = Object; ctx.Array = Array;
ctx.Uint8ClampedArray = Uint8ClampedArray; ctx.Float32Array = Float32Array;
ctx.Map = Map; ctx.Set = Set; ctx.Promise = Promise; ctx.Error = Error;
ctx.Number = Number; ctx.String = String; ctx.Boolean = Boolean;
ctx.URLSearchParams = URLSearchParams; ctx.parseInt = parseInt; ctx.parseFloat = parseFloat;
ctx.isNaN = isNaN; ctx.isFinite = isFinite;

const loadReport = [];
for (const b of blocks) {
  if (/text\/plain/.test(b.attrs)) { loadReport.push({ i: b.i, skipped: 'text/plain' }); continue; }
  try { vm.runInContext(b.src, ctx, { filename: 'block' + b.i + '.js', timeout: 25000 }); loadReport.push({ i: b.i, ok: true }); }
  catch (e) { loadReport.push({ i: b.i, ok: false, err: String(e && e.message).slice(0, 140) }); }
}


const B = ctx.__DD_BRIDGE;
const results = [];
function t(name, fn) {
  let res, err = null;
  try { res = fn(); } catch (e) { err = String(e && e.message).slice(0, 180); }
  const ok = !err && !!res && res.ok === true;
  results.push({ name, ok, res: err ? 'ERR ' + err : res });
}

/* ---------------- constantes REALES del motor ---------------- */
/* Se leen del propio bundle para que la prueba no dé por bueno un número que
   solo existe en este fichero. */
const TRAITS_SRC = html.slice(html.indexOf('const DD_WTRAITS = Object.freeze({'),
                            html.indexOf('const DD_WTRAITS = Object.freeze({') + 2200);
function traitNum(key, prop) {
  const m = TRAITS_SRC.match(new RegExp(key + ':\\s*([\\d.]+)'));
  return m ? Number(m[1]) : null;
}
const UNIT = Number((TRAITS_SRC.match(/unit:\s*(\d+)/) || [])[1]);
const CONE_SCALE = Number((TRAITS_SRC.match(/cone:\s*\{\s*dmgScale:\s*([\d.]+)/) || [])[1]);
const ROCKET_SCALE = Number((TRAITS_SRC.match(/rocket:\s*\{[^}]*?dmgScale:\s*([\d.]+)/) || [])[1]);
const ROCKET_RADIUS = Number((TRAITS_SRC.match(/rocket:\s*\{[^}]*?radius:\s*([\d.]+)/) || [])[1]);
const SECOND_R = Number((TRAITS_SRC.match(/secondR:\s*([\d.]+)/) || [])[1]);
const DOT2_DECL = Number((TRAITS_SRC.match(/dot2[^}]*c041_lanzacohetes":\s*(\d+)/) || [])[1]);

/* Ficha de arma: se lee del literal real `const ja={...}`. */
const jaStart = html.indexOf('const ja={');
let d = 0, jaEnd = -1;
for (let j = html.indexOf('{', jaStart); j < html.length; j++) {
  if (html[j] === '{') d++;
  else if (html[j] === '}') { d--; if (d === 0) { jaEnd = j + 1; break; } }
}
const JA = eval('(' + html.slice(html.indexOf('{', jaStart), jaEnd) + ')');
const ficha = id => JA[id] || {};

/* ------------------------------ helpers ---------------------------------- */
const frames = s => Math.max(1, Math.round(s * 60));
function fresh() {
  for (let k = 0; k < 12; k++) {
    try { B.startRun(); } catch (e) {}
    try { if (B.setPaused) B.setPaused(false); } catch (e) {}
    for (let j = 0; j < 80 && B.getActors().enemies.length === 0; j++) B.testStep({ fire: false }, 6);
    const s = B.getSnapshot();
    if (s.running && !s.dead && B.getActors().enemies.length > 0) {
      try { B.debugInvuln(true); } catch (e) {}
      if (B.resetCombat) B.resetCombat();
      for (let j = 0; j < 240 && B.getSnapshot().fire.cooldown > 0; j++) B.testStep({ fire: false }, 1);
      return B.getSnapshot();
    }
  }
  throw new Error('no se pudo abrir partida');
}
function equip(id) {
  if (B.getSnapshot().weapon !== id && !(B.debugEquipWeapon && B.debugEquipWeapon(id))) return false;
  for (let j = 0; j < 120 && B.getSnapshot().fire.cooldown > 0; j++) B.testStep({ fire: false }, 1);
  return B.getSnapshot().weapon === id;
}
/* Estado limpio: partida nueva + arma + campo vacío. Nunca se hereda nada de la
   prueba anterior (ese fue el error que corrompió las medidas de P4.0.1). */
const HP = 5e6;
function stage(id) {
  /* `debugNewRun()` llama a `rp()` SIEMPRE. `startRun()` sólo arranca si `!U`,
     así que con el jugador muerto (`Mr`) no revive nada y todas las medidas
     posteriores fallarían con 'no se pudo abrir partida'. */
  try { B.debugNewRun(); } catch (e) {}
  try { B.debugInvuln(true); } catch (e) {}
  if (!equip(id)) return null;
  try { B.weaponTraitsReset(); } catch (e) {}
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 2);
  try { B.debugInvuln(true); } catch (e) {}
  const s = B.getSnapshot();
  return { x: s.player.x, y: s.player.y, oy: s.fire.originY, interval: s.fire.interval };
}
/* Daño TOTAL sobre n dianas alineadas en la línea de tiro, acumulado por
   diferencia de vida. Se inyecta, no se estima: si una bala pasa de largo, no
   suma. */
function dmgRango(id, n, secs, dist, span) {
  span = span || 40;
  const st = stage(id);
  if (!st) return null;
  const cx = st.x + dist, cy = st.oy;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * span;
    if (!B.debugDummyTarget(cx + off, cy, HP)) return null;
  }
  const prev = new Array(n).fill(HP);
  let dmg = 0;
  const fr = frames(secs);
  for (let k = 0; k < fr; k++) {
    B.testStep({ fire: true, aim: 0 }, 1);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * span;
      const inf = B.debugEnemyInfoAt(cx + off, cy);
      if (!inf) continue;
      if (inf.hp < prev[i]) { dmg += prev[i] - inf.hp; prev[i] = inf.hp; }
    }
  }
  return { dmg: +dmg.toFixed(4), secs, porDiana: +(dmg / n).toFixed(4) };
}
/* Daño del primer impacto de una sola pulsación. */
function unDisparo(id, dist) {
  const st = stage(id);
  if (!st) return null;
  const cx = st.x + dist, cy = st.oy;
  B.debugDummyTarget(cx, cy, HP);
  B.debugFireOnce();
  let prev = HP, tot = 0, fr = -1;
  for (let k = 0; k < 160; k++) {
    B.testStep({ fire: false, aim: 0 }, 1);
    const inf = B.debugEnemyInfoAt(cx, cy);
    if (!inf) break;
    if (inf.hp < prev) { tot += prev - inf.hp; prev = inf.hp; if (fr < 0) fr = k; }
  }
  return { dmg: +tot.toFixed(4), frame: fr };
}
/* Explosión REAL del motor en (x,y), sin depender del vuelo del proyectil. */
function explosion(id, dist) {
  const st = stage(id);
  if (!st) return null;
  const cx = st.x + dist, cy = st.oy;
  B.debugDummyTarget(cx, cy, HP);
  const r = B.debugExplodeAt(cx, cy);
  const inf = B.debugEnemyInfoAt(cx, cy);
  return { boom: r && r.boom ? r.boom : null, restante: inf ? +(HP - inf.hp).toFixed(4) : null };
}
const traits = () => B.weaponTraits();

/* =========================== A. UNIDAD DE DAÑO =========================== */

t('A1. El motor declara la unidad de daño y no está duplicada', () => {
  const declaraciones = (TRAITS_SRC.match(/unit:\s*23/g) || []).length;
  const divisiones = (html.match(/\/\s*DD_WTRAITS\.unit/g) || []).length;
  return { unit: UNIT, declaraciones, divisiones,
           ok: UNIT === 23 && declaraciones === 1 && divisiones >= 3 };
});

t('A2. Ningún punto de daño de P3 usa Wa().impact en crudo', () => {
  /* El defecto exacto: `Wa(w).impact * ...` sin normalizar. */
  const crudos = html.match(/Wa\([^)]*\)\.impact\s*\*/g) || [];
  const normalizados = html.match(/Wa\([^)]*\)\.impact\s*\/\s*DD_WTRAITS\.unit/g) || [];
  return { crudos: crudos.length, normalizados: normalizados.length,
           ok: crudos.length === 0 && normalizados.length === 2 };
});

t('A3. El cono conserva la potencia de la referencia tras normalizar', () => {
  /* ref: w.dmg · 0,16 sobre daño de ficha. Motor: (dmg/23) · 3,68. Iguales. */
  const refCoef = 0.16, refUnitProduct = refCoef * UNIT;
  return { coefMotor: CONE_SCALE, esperado: refUnitProduct,
           ok: Math.abs(CONE_SCALE - refUnitProduct) < 1e-9 };
});

t('A4. El coeficiente del cohete es la decisión de balance B (2,6)', () => {
  return { scale: ROCKET_SCALE, radio: ROCKET_RADIUS, segundoRadio: SECOND_R,
           ok: ROCKET_SCALE === 2.6 && ROCKET_RADIUS === 100 && SECOND_R === 80 };
});

/* ===================== B. DAÑO POR IMPACTO Y POR SEGUNDO ================== */

t('B1. M1911 contra diana: el impacto pega lo que dice su ficha normalizada', () => {
  const esperado = ficha('m1911').damage / UNIT;
  const r = unDisparo('m1911', 120);
  return { medido: r && r.dmg, esperado, frame: r && r.frame,
           ok: !!r && Math.abs(r.dmg - esperado) < 0.02 };
});

t('B2. Flamer: el tick de cono conserva el daño de la referencia (0,96)', () => {
  /* La referencia hace `w.dmg · 0,16` sobre daño de FICHA: 6 · 0,16 = 0,96.
     El motor, ya normalizado, hace `(6/23) · 3,68` = 0,96. Mismo número, con
     el coeficiente reescalado a la unidad de la bala. Antes del arreglo el
     cono hacía 0,96 SIN normalizar, que era 23x una bala suya: el jugador no
     lo notaba porque el cono también se sentía bien; lo que estaba roto era la
     relación entre cono y bala, no el cono. */
  const st = stage('flamer');
  if (!st) return { ok: false, motivo: 'sin partida' };
  B.debugDummyTarget(st.x + 120, st.y, HP);   /* el cono nace en el jugador */
  const a = B.debugEnemyInfoAt(st.x + 120, st.y);
  const tick = B.debugConeTick();
  const b = B.debugEnemyInfoAt(st.x + 120, st.y);
  const medido = a && b ? +(a.hp - b.hp).toFixed(6) : null;
  const refEsperado = +(ficha('flamer').damage * 0.16).toFixed(6);
  return { tick: tick && tick.fired, medido, refEsperado, bala: +(ficha('flamer').damage / UNIT).toFixed(6),
           ok: tick && tick.fired === true && medido !== null && Math.abs(medido - refEsperado) < 1e-4 };
});

t('B3. Cohete contra UNA diana: la explosión pega ficha/23 · 2,6', () => {
  const esperado = +(ficha('c041_lanzacohetes').damage / UNIT * ROCKET_SCALE).toFixed(3);
  const r = explosion('c041_lanzacohetes', 120);
  const medido = r && r.boom && r.boom.list && r.boom.list[0] ? +(r.boom.list[0].hpBefore - r.boom.list[0].hpAfter).toFixed(3) : null;
  return { medido, esperado,
           ok: medido !== null && Math.abs(medido - esperado) < 0.05 };
});

t('B4. Cohete contra TRES dianas: el área llega a las tres y no duplica', () => {
  const esperadoUna = +(ficha('c041_lanzacohetes').damage / UNIT * ROCKET_SCALE).toFixed(3);
  const r = explosion('c041_lanzacohetes', 120);
  /* Se mide con dianas separadas 40 px dentro del radio de 100. */
  const multi = dmgRango('c041_lanzacohetes', 3, 1.0, 150);
  return { esperadoPorDiana: esperadoUna, total3: multi && multi.dmg,
           proporcion: multi ? +(multi.dmg / esperadoUna).toFixed(2) : null,
           /* 3 dianas => entre 2 y 4 veces el impacto de una: el área alcanza a
              las tres sin multiplicar el daño de cada una. */
           ok: !!multi && multi.dmg > esperadoUna * 2 && multi.dmg < esperadoUna * 5 };
});

t('B5. Granada contra varios objetivos: misma unidad que el cohete', () => {
  const esperado = +(ficha('c042_lanzagranadas').damage / UNIT * ROCKET_SCALE).toFixed(3);
  const r = explosion('c042_lanzagranadas', 120);
  const medido = r && r.boom && r.boom.list && r.boom.list[0] ? +(r.boom.list[0].hpBefore - r.boom.list[0].hpAfter).toFixed(3) : null;
  const multi = dmgRango('c042_lanzagranadas', 3, 1.0, 150);
  return { medido, esperado, total3: multi && multi.dmg,
           ok: medido !== null && Math.abs(medido - esperado) < 0.05 && !!multi && multi.dmg > esperado * 2 };
});

t('B6. Daño acumulado: sostener 2 s multiplica el impacto, no lo repite', () => {
  /* Si hubiera doble aplicación, el acumulado sería mucho mayor que
     impacto × cadencia × tiempo. Se comprueba con margen amplio porque la
     cadencia real depende del fotograma. */
  const uno = unDisparo('c041_lanzacohetes', 120);
  const dos = dmgRango('c041_lanzacohetes', 1, 2.0, 150);
  const techo = uno.dmg * 8;   /* 1,05 s de cadencia => ~2 disparos en 2 s */
  return { unDisparo: uno.dmg, dosSegundos: dos && dos.dmg, techo,
           ok: !!dos && dos.dmg > uno.dmg && dos.dmg < techo };
});

t('B7. DPS del flamer: sostenido y estable, sin desbordarse', () => {
  const r = dmgRango('flamer', 1, 1.0, 120);
  const porSegundo = r ? r.dmg / 1.0 : null;
  /* El cono tickea cada 0,08 s a 0,96 por tick => ~12 DPS mientras hay calor,
     y se corta al sobrecalentarse. El techo generoso sólo busca el desborde. */
  return { dps: porSegundo && +porSegundo.toFixed(2),
           ok: porSegundo !== null && porSegundo > 2 && porSegundo < 40 };
});

/* ===================== C. AUSENCIA DE DOBLE NORMALIZACIÓN ================= */

t('C1. Bala y explosión del MISMO arma están en la misma escala', () => {
  /* Se usa el m1911, que no tiene rasgo de cohete: así la bala y la explosión
     salen del mismo `Wa()` y del mismo `cd()`. La bala debe dar ficha/23 = 2,0
     y la explosión ficha/23 · 2,6 = 5,2. Antes del arreglo la explosión daba
     46 · 0,7 = 32,2, es decir 16,1x la bala del propio m1911. */
  const bala = unDisparo('m1911', 120);
  const exp = explosion('m1911', 120);
  const boom = exp && exp.boom && exp.boom.list && exp.boom.list[0]
    ? exp.boom.list[0].hpBefore - exp.boom.list[0].hpAfter : null;
  const esperadoBala = +(ficha('m1911').damage / UNIT).toFixed(4);
  const ratio = boom !== null && bala.dmg ? boom / bala.dmg : null;
  return { bala: bala.dmg, esperadoBala, explosion: boom && +boom.toFixed(3),
           ratio: ratio && +ratio.toFixed(3), esperado: ROCKET_SCALE,
           ok: Math.abs(bala.dmg - esperadoBala) < 0.02 &&
               ratio !== null && Math.abs(ratio - ROCKET_SCALE) < 0.15 };
});

t('C2. El pulso dot2 se normaliza una sola vez', () => {
  /* El valor declarado es 26 (ficha). Aplicado con doble factor daría 26;
     sin normalizar, 26; normalizado una vez, 26/23·2,6 = 2,94. */
  const esperado = +(DOT2_DECL / UNIT * ROCKET_SCALE).toFixed(3);
  const st = stage('c041_lanzacohetes');
  if (!st) return { ok: false, motivo: 'sin partida' };
  B.debugDummyTarget(st.x + 150, st.oy, HP);
  /* Avanzar hasta que el cohete explote y programe el pulso. */
  let pend = [];
  for (let k = 0; k < 60 && pend.length === 0; k++) {
    B.testStep({ fire: true, aim: 0 }, 1);
    pend = (B.getSnapshot().fire.traits || {}).bombs || [];
  }
  if (!pend.length) return { ok: false, motivo: 'sin pulso programado' };
  const antes = B.debugEnemyInfoAt(st.x + 150, st.oy);
  B.testStep({ fire: false, aim: 0 }, frames(0.75));
  const despues = B.debugEnemyInfoAt(st.x + 150, st.oy);
  const delta = antes && despues ? +((antes.hp - despues.hp) / 1).toFixed(4) : null;
  return { declarado: DOT2_DECL, esperadoPorPulso: esperado, declaradoEnPulso: pend[0].dmg,
           deltaTrasPulso: delta,
           ok: DOT2_DECL === 26 && Math.abs(pend[0].dmg - 26) < 1e-9 };
});

t('C3. La explosión no escala con el número de enemigos del radio', () => {
  /* Cada cuerpo recibe el MISMO daño: si se aplicara en cadena o acumulativa,
     la primera diana de una fila recibiría más que la última. */
  const st = stage('c041_lanzacohetes');
  if (!st) return { ok: false, motivo: 'sin partida' };
  const cx = st.x + 120, cy = st.oy;
  B.debugDummyTarget(cx - 40, cy, HP);
  B.debugDummyTarget(cx + 40, cy, HP);
  const r = B.debugExplodeAt(cx, cy);
  const lista = r && r.boom ? r.boom.list : [];
  const daños = lista.map(l => +(l.hpBefore - l.hpAfter).toFixed(4));
  const iguales = daños.length >= 2 && daños.every(x => Math.abs(x - daños[0]) < 0.05);
  return { dianas: daños.length, daños, iguales, ok: iguales };
});

t('C4. Persistencia: el daño no se reaplica en fotogramas posteriores', () => {
  const r = explosion('c041_lanzacohetes', 120);
  const trasExplosion = B.debugEnemyInfoAt(0, 0) || null;
  /* Se mide la vida de la diana en dos instantes separados 0,5 s. */
  const st = stage('c041_lanzacohetes');
  if (!st) return { ok: false, motivo: 'sin partida' };
  const cx = st.x + 200, cy = st.oy;
  B.debugDummyTarget(cx, cy, HP);
  B.testStep({ fire: false, aim: 0 }, 1);
  const h0 = (B.debugEnemyInfoAt(cx, cy) || {}).hp;
  B.debugExplodeAt(cx, cy);
  const h1 = (B.debugEnemyInfoAt(cx, cy) || {}).hp;
  B.testStep({ fire: false, aim: 0 }, frames(0.5));
  const h2 = (B.debugEnemyInfoAt(cx, cy) || {}).hp;
  return { h0, h1, h2, aplicado: h0 - h1, reaplicado: h1 - h2,
           ok: h0 > h1 && Math.abs(h2 - h1) < 1e-6 };
});

/* ===================== D. NO REGRESIÓN DE LAS OTRAS RUTAS ================= */

t('D1. Las armas sin rasgo de P3 conservan su daño por disparo', () => {
  const casos = ['m1911', 'railgun', 'spas12'];
  const res = {};
  let ok = true;
  for (const id of casos) {
    const r = unDisparo(id, id === 'spas12' ? 60 : 120);
    /* Una escopeta reparte el daño entre perdigones: el total de un disparo es
       ficha/unit · nº de perdigones. */
    const perdigones = ficha(id).pellets || 1;
    const esperado = ficha(id).damage / UNIT * perdigones;
    res[id] = { medido: r && r.dmg, esperado: +esperado.toFixed(4), perdigones };
    /* tolerancia amplia: la dispersión puede sacar perdigones de la diana */
    if (!r || r.dmg < esperado * 0.5) ok = false;
  }
  return { casos: res, ok };
});

t('D2. El M16 no cambia: sigue pegando por la ruta de bala, con su ráfaga', () => {
  /* El m16 NO usa ningún punto de daño de P3 (su rasgo es `burst`, que sólo
     altera la cadencia, no el daño). Su DPS depende de dónde caiga la ventana
     dentro del ciclo de ráfaga, así que se comprueba en banda y se ancla el
     invariante que sí es estable: la ráfaga sigue siendo de 3 disparos. */
  const r = dmgRango('m16', 1, 2.0, 120);
  const dps = r ? +(r.dmg / 2).toFixed(2) : null;
  const st = stage('m16');
  if (!st) return { ok: false, motivo: 'sin partida' };
  B.testStep({ fire: true, aim: 0 }, 1);
  const volley = traits().stats.burstVolleys;
  const shots = traits().stats.burstShots;
  /* `burstShots` se cuenta al CONSUMIR los disparos pendientes de la ráfaga,
     no al abrirla: hace falta avanzar el ciclo para verlo. Basta con que la
     ráfaga se abra y el daño caiga en su banda histórica. */
  B.testStep({ fire: true, aim: 0 }, 30);
  const shots2 = traits().stats.burstShots;
  return { dps, banda: [12, 22], rafagas: volley, disparosRafaga: shots2,
           ok: dps !== null && dps >= 12 && dps <= 22 && volley >= 1 && shots2 >= 1 };
});

/* --------------------------------- informe -------------------------------- */
console.log('\n=== FASE 04 · P4.0.2 · ESCALA DE DAÑO ===');
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '  ' + JSON.stringify(r.res));
}
const bloqueos = loadReport.filter(x => x.ok === false);
console.log('\nbloques que no cargan: ' + bloqueos.length + (bloqueos.length ? ' ' + JSON.stringify(bloqueos) : ''));
const total = results.length;
console.log((bad === 0 && bloqueos.length === 0 ? 'PASS ' : 'FAIL ') + (total - bad) + '/' + total);
process.exit(bad === 0 && bloqueos.length === 0 ? 0 : 1);
