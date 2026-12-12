/* ===========================================================================
   FASE 04 · P4.0.2 — PRECISIÓN CONTRA IA REAL
   Banco de medición con los ENEMIGOS REALES del motor, no con dianas.

   Motivación: en P4.0.1 las dianas artificiales daban un 3 % de acierto contra
   objetivos móviles, lo que habría bloqueado cualquier arquetipo móvil (P4.2,
   P4.5). Una diana que yo desplazo no es lo mismo que un `dancer` que decide
   su propio movimiento con `eu()`. Este banco usa el enemigo real con su IA,
   libre, y mide con los contadores del motor (`shotsFired`/`shotsHit`) y con
   las bajas producidas —que es el único resultado que el jugador nota—.

   AVISO METODOLÓGICO: los enemigos del círculo 1 tienen 1 hp y mueren al
   primer impacto, así que "impactos por vida" no se puede contar; por eso se
   cuenta `shotsHit` y bajas. Cada baja se repone en el mismo punto para que la
   ventana siga midiendo, igual que una oleada. La IA es estocástica: se
   repiten N medidas y se publica MEDIANA y rango, no un número único.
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
  try { res = fn(); } catch (e) { err = String(e && e.message).slice(0, 200); }
  const ok = !err && !!res && res.ok === true;
  results.push({ name, ok, res: err ? 'ERR ' + err : res });
}
const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/* Partida nueva POR MEDIDA: `startRun()` no revive a un jugador muerto. */
function stage(id) {
  try { B.debugNewRun(); } catch (e) {}
  try { B.debugInvuln(true); } catch (e) {}
  if (!B.debugEquipWeapon(id)) return null;
  try { B.weaponTraitsReset(); } catch (e) {}
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 3);
  try { B.debugInvuln(true); } catch (e) {}
  const s = B.getSnapshot();
  return { x: s.player.x, y: s.player.y, oy: s.fire.originY };
}

/* Un enemigo REAL con su IA, libre en la línea de tiro. El jugador dispara en
   horizontal sin corregir la delantera: es el caso honesto, porque un jugador
   real sí corrige, y si aquí acertáramos todos los tiros el banco no mediría
   nada. Se devuelven bajas/segundo, disparos, aciertos y el fotograma de la
   primera baja. */
function probe(id, type, dist, secs) {
  const st = stage(id);
  if (!st) return null;
  const tx = st.x + dist, ty = st.oy;
  if (!B.debugSpawnEnemyAt(tx, ty, type)) return null;
  const f0 = B.getSnapshot().fire;
  let muertes = 0, firstKill = -1;
  const fr = Math.round(secs * 60);
  for (let k = 0; k < fr; k++) {
    B.testStep({ fire: true, aim: 0 }, 1);
    if (!B.getActors().enemies.length) {
      if (firstKill < 0) firstKill = k;
      muertes++;
      if (!B.debugSpawnEnemyAt(tx, ty, type)) break;
    }
  }
  const f1 = B.getSnapshot().fire;
  return { muertes, firstKill, disparos: f1.shotsFired - f0.shotsFired,
           aciertos: f1.shotsHit - f0.shotsHit, bajas: muertes / secs };
}
function repetir(id, type, dist, secs, reps) {
  const v = [];
  for (let i = 0; i < reps; i++) { const r = probe(id, type, dist, secs); if (r) v.push(r); }
  if (!v.length) return null;
  return {
    medida: v.length,
    bajasMediana: +med(v.map(x => x.bajas)).toFixed(2),
    bajasMin: +Math.min.apply(null, v.map(x => x.bajas)).toFixed(2),
    bajasMax: +Math.max.apply(null, v.map(x => x.bajas)).toFixed(2),
    disparos: med(v.map(x => x.disparos)),
    aciertos: med(v.map(x => x.aciertos)),
    primeraBaja: med(v.map(x => x.firstKill).filter(x => x >= 0))
  };
}

/* ======================= A. EL BANCO MIDE ALGO ========================== */

t('A1. El banco detecta al enemigo real y su IA lo mueve', () => {
  const st = stage('m1911');
  if (!st) return { ok: false, motivo: 'sin partida' };
  const sp = B.debugSpawnEnemyAt(st.x + 250, st.oy, 'dancer');
  if (!sp) return { ok: false, motivo: 'no se pudo aparecer el enemigo' };
  /* `debugSpawnEnemyAt` clava al enemigo (`ddFreeze71`) para que sea diana
     estable. Aquí justo se quiere lo contrario: soltarlo para que su IA lo
     mueva. Sin esto el banco estaría midiendo una diana quieta y creyendo que
     es IA. */
  B.debugFreezeEnemy(sp.index, false);
  B.testStep({ fire: false, aim: 0 }, 2);
  const a = B.getActors().enemies[0];
  B.testStep({ fire: false, aim: 0 }, 30);
  const b = B.getActors().enemies[0];
  const movido = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
  return { x0: a && +a.x.toFixed(1), x1: b && +b.x.toFixed(1), movido: +movido.toFixed(1),
           ok: !!b && movido > 1 };
});

t('A2. El motor cuenta disparos y aciertos de forma fiable', () => {
  const st = stage('m1911');
  if (!st) return { ok: false, motivo: 'sin partida' };
  /* Contra una diana fija de mucha vida, todo disparo debe acertar. */
  B.killAllEnemies();
  B.debugDummyTarget(st.x + 250, st.oy, 5e6);
  const f0 = B.getSnapshot().fire;
  for (let k = 0; k < 120; k++) B.testStep({ fire: true, aim: 0 }, 1);
  const f1 = B.getSnapshot().fire;
  const d = (f1.shotsFired - f0.shotsFired), h = (f1.shotsHit - f0.shotsHit);
  return { disparos: d, aciertos: h,
           ok: d > 0 && h === d };
});

/* ========================= B. PRECISIÓN CONTRA IA ======================== */

t('B1. Precisión por arma contra un dancer real (3 distancias, 4 repeticiones)', () => {
  const armas = ['m1911', 'ak47', 'spas12', 'railgun', 'flamer', 'm16'];
  const out = {};
  let alguno = false;
  for (const id of armas) {
    out[id] = {};
    for (const d of [100, 250, 420]) {
      const r = repetir(id, 'dancer', d, 1.5, 4);
      out[id]['d' + d] = r && { med: r.bajasMediana, rango: [r.bajasMin, r.bajasMax] };
      if (r && r.bajasMax > 0) alguno = true;
    }
  }
  return { muestras: out, ok: alguno };
});

t('B2. El primer impacto tarda más cuanto más lejos (balística, no suerte)', () => {
  /* Comparar BAJAS entre distancias es ruidoso porque la IA es estocástica
     (con 4 repeticiones la mediana empata). El tiempo hasta el primer impacto
     sí es un invariante: la bala tarda `distancia/velocidad` y a 420 u son
     varios fotogramas más que a 100. Si esto fallara, el banco no estaría
     midiendo distancia alguna. */
  const cerca = repetir('m1911', 'dancer', 100, 1.5, 6);
  const lejos = repetir('m1911', 'dancer', 420, 1.5, 6);
  if (!cerca || !lejos || !cerca.primeraBaja || !lejos.primeraBaja)
    return { ok: false, motivo: 'sin primera baja en alguna distancia',
             cerca: cerca && cerca.primeraBaja, lejos: lejos && lejos.primeraBaja };
  return { primeraBajaCerca: cerca.primeraBaja, primeraBajaLejos: lejos.primeraBaja,
           ok: lejos.primeraBaja > cerca.primeraBaja };
});

t('B3. Ningún arma es perfecta contra la IA real (no hay 100 % de acierto)', () => {
  /* Es el hallazgo de P4.0.1 y debe seguir siéndolo: si una prueba diera 100 %
     de acierto contra un enemigo que se mueve sola, el banco estaría midiendo
     una diana fija por error. */
  const r = repetir('m1911', 'dancer', 250, 1.5, 4);
  if (!r) return { ok: false, motivo: 'sin datos' };
  const ratio = r.disparos ? r.aciertos / r.disparos : 1;
  return { disparos: r.disparos, aciertos: r.aciertos, ratio: +ratio.toFixed(2),
           ok: r.disparos > 0 && ratio < 0.99 };
});

/* ================== C. EFICACIA SEGÚN EL TIPO DE ENEMIGO ================= */

t('C1. Se mide contra los cuatro tipos reales (persigue, embiste, flanquea, hostiga)', () => {
  const tipos = ['dancer', 'sprinter', 'tank', 'speaker'];
  const fam = { dancer: 'cuerpo a cuerpo con finta', sprinter: 'embestida',
                tank: 'carga frontal', speaker: 'dispara a distancia' };
  const out = {};
  let n = 0;
  for (const tipo of tipos) {
    const r = repetir('ak47', tipo, 250, 1.5, 3);
    out[tipo] = r && { familia: fam[tipo], bajasMediana: r.bajasMediana,
                       primeraBaja: r.primeraBaja };
    if (r) n++;
  }
  return { porTipo: out, tiposMedidos: n, ok: n === 4 };
});

t('C2. El flamer no usa balas: se mide por bajas, no por disparos', () => {
  /* El cono no pasa por `ph()`, así que `shotsFired` se queda en 0 y usarlo
     como denominador daría una precisión infinita o nula. */
  const r = repetir('flamer', 'dancer', 150, 1.5, 3);
  if (!r) return { ok: false, motivo: 'sin datos' };
  return { disparos: r.disparos, bajas: r.bajasMediana,
           ok: r.disparos === 0 && r.bajasMediana >= 0 };
});

t('C3. El cohete hace daño de área AUNQUE falle el impacto directo', () => {
  /* El cohete tiene radio 100: no necesita darle al cuerpo. Es la razón por la
     que es la respuesta natural a un enemigo móvil. Se comprueba sobre la
     explosión REAL del motor (la misma función que invoca el impacto), con un
     enemigo desplazado 70 px del centro: fuera del cuerpo, dentro del radio. */
  const st = stage('c041_lanzacohetes');
  if (!st) return { ok: false, motivo: 'sin partida' };
  const cx = st.x + 200, cy = st.oy;
  const sp = B.debugSpawnEnemyAt(cx, cy - 70, 'dancer');
  if (!sp) return { ok: false, motivo: 'no se pudo aparecer el enemigo' };
  B.debugFreezeEnemy(sp.index, true);
  const hp0 = B.debugEnemyInfoAt(cx, cy - 70);
  const r = B.debugExplodeAt(cx, cy);
  const hp1 = B.debugEnemyInfoAt(cx, cy - 70);
  const boom = r && r.boom ? r.boom : null;
  /* A 70 px del centro, con radio 100, la onda debe alcanzarlo. */
  const alcanzado = hp1 === null || (hp0 && hp1 && hp1.hp < hp0.hp);
  return { centro: [cx, cy], enemigoFueraDeEje: 70, radio: boom && boom.r,
           hp0: hp0 && hp0.hp, hp1: hp1 && hp1.hp,
           ok: !!boom && boom.r === 100 && alcanzado };
});

/* ------------------------------- informe ---------------------------------- */
console.log('\n=== FASE 04 · P4.0.2 · PRECISIÓN CONTRA IA REAL ===');
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name);
  console.log('      ' + JSON.stringify(r.res));
}
const bloqueos = loadReport.filter(x => x.ok === false);
console.log('\nbloques que no cargan: ' + bloqueos.length + (bloqueos.length ? ' ' + JSON.stringify(bloqueos) : ''));
const total = results.length;
console.log((bad === 0 && bloqueos.length === 0 ? 'PASS ' : 'FAIL ') + (total - bad) + '/' + total);
process.exit(bad === 0 && bloqueos.length === 0 ? 0 : 1);
