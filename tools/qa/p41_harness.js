/* ===========================================================================
   FASE 04 · P4.1 — ARQUETIPOS ENEMIGOS (HOSTIGADOR + GUARDIÁN)
   Suite de aceptación. Se escribió ANTES que el comportamiento, y su primera
   ejecución contra el motor sin arquetipos falla a propósito en los grupos
   B, C y D: es la prueba de que mide de verdad y no se limita a acompañar al
   código.

   Método: el motor real dentro de `vm` con el mismo arnés que las suites P2,
   P3 y P4.0.2. Los enemigos son los de verdad, movidos por `eu()`; el jugador
   es el de verdad. No hay dianas artificiales salvo donde se dice.

   Aviso metodológico heredado de P4.0.2: la IA es estocástica, así que todo lo
   que depende del azar se repite y se publica mediana + rango. Lo que es
   determinista (tabla, contrato de estados, daño por canal) se comprueba exacto.
   =========================================================================== */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'DEADBEAT24.html'), 'utf8');

const blocks = [];
const re = /<script([^>]*)>/g; let m;
while ((m = re.exec(html))) {
  const end = html.indexOf('</script>', m.index + m[0].length);
  if (end < 0) continue;
  blocks.push({ i: blocks.length, attrs: m[1], src: html.slice(m.index + m[0].length, end) });
}

/* ---------- DOM / canvas stub (idéntico criterio que P2/P3/P4.0.2) --------- */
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

/* El motor NO expone su ámbito. Toda observación pasa por la sonda de solo
   lectura `debugArchetypeProbe()` del puente QA, que devuelve lo que el motor
   ya tiene en memoria. Si los arquetipos no existen, la sonda devuelve nulos en
   lugar de lanzar: así esta suite corre también contra el motor sin P4.1 y
   falla por lo que mide, no por un error de carga. */
function probe() {
  try { return B.debugArchetypeProbe(); } catch (e) { return null; }
}
function enemies(type) {
  const p = probe();
  const list = (p && p.enemies) || [];
  return type ? list.filter(e => e.type === type) : list;
}
function one(type) { const l = enemies(type); return l.length ? l[l.length - 1] : null; }
function log() { const p = probe(); return (p && p.log) || { hits: 0, byType: {}, telegraphOk: 0, telegraphBad: 0 }; }
function table() { const p = probe(); return p && p.table; }
function lives() { const p = probe(); return p ? p.lives : null; }
/* Golpes atribuidos a UN arquetipo. El registro global incluye el daño de los
   enemigos que el director sigue apareciendo durante la ventana de medida; para
   medir al arquetipo hay que contar solo los suyos. */
function archHits(type) { const l = log(); return (l.byType && l.byType[type]) || 0; }
function player() { const p = probe(); return p && p.player; }

/* Simular al jugador: se mueve al jugador real del motor (`debugPlaceEnemy` no
   toca al jugador). Se usa la posición devuelta por la sonda y `debugPinEnemyAt`
   no sirve aquí, así que el jugador se recoloca con `debugTeleportPlayer` si
   existe; si no, se acepta la posición natural y se documenta. */
/* Mantiene al jugador clavado en un punto: si el motor lo ha desplazado, se
   devuelve. Repetirlo cuando ya está en su sitio no es un teletransporte y no
   invalida la medición. */
function holdPlayer(x, y) {
  const p = probe().player;
  if (p && Math.hypot(p.x - x, p.y - y) < 0.5) return false;
  return movePlayer(x, y);
}
function movePlayer(x, y) {
  if (B.debugTeleportPlayer) return B.debugTeleportPlayer(x, y);
  return false;
}

/* Se apaga la SUSTITUCIÓN aleatoria de `iu` durante toda la suite: si un
   `dancer` se convirtiera en arquetipo por sorteo, las medidas se contaminarían
   y H2 dejaría de ser fiable. El comportamiento de los arquetipos, que es lo
   que se mide aquí, no depende de esa puerta. H4 la prueba aparte. */
win.DD_P41_ARCHETYPES = false;

/* Partida nueva POR MEDIDA (`startRun()` no revive a un jugador muerto). */
function stage() {
  try { B.debugNewRun(); } catch (e) {}
  try { B.debugInvuln(true); } catch (e) {}
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 3);
  const s = B.getSnapshot();
  return { x: s.player.x, y: s.player.y };
}

/* Aparece un enemigo REAL y se le suelta de la congelación de QA. `slot` no se
   fuerza: el cupo lo decide el motor. */
function spawn(type, x, y) {
  const sp = B.debugSpawnEnemyAt(x, y, type);
  if (!sp) return null;
  B.debugFreezeEnemy(sp.index, false);
  return sp;
}

/* Corre n fotogramas dejando que la IA decida; devuelve el rastro. */
function run(frames, playerFn) {
  const trace = [];
  for (let k = 0; k < frames; k++) {
    if (playerFn) playerFn(k);
    B.testStep({ fire: false, aim: 0 }, 1);
    trace.push({ k, e: probe() ? probe().enemies : null, log: log() });
  }
  return trace;
}


/* ------------------------- API del arnés ------------------------------- */
module.exports = {
  ROOT, ctx, win, B, blocks, loadReport, html,
  probe, enemies, one, log, archHits, table, lives, player, movePlayer, holdPlayer,
  stage, spawn, run,
  med: a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; },
  /* Banco de pruebas: cada suite recoge aquí sus resultados. */
  suite(nombre) {
    const results = [];
    return {
      results,
      /* `t` es un ASERTO: la prueba decide con `ok`. */
      /* Un aserto puede ser PASS, FAIL o SKIP. SKIP NO es PASS: significa
         "la comparacion no se pudo hacer" y se cuenta aparte, para que una
         prueba no ejecutada no se confunda nunca con una superada (I-3 de la
         auditoria P4.5). Un SKIP no bloquea `report()` pero SI se declara. */
      t(name, fn) {
        let res, err = null;
        try { res = fn(); } catch (e) { err = String(e && e.message).slice(0, 220); }
        const skip = !err && !!res && res.skip === true;
        const ok = !err && !!res && res.ok === true;
        results.push({ name, ok, skip, res: err ? 'ERR ' + err : res });
      },
      /* `mide` es una MEDICIÓN: publica números y no falla por ellos. Un banco
         de balanza que se pone en rojo porque el juego es difícil no mide nada;
         el juicio sobre las cifras va en el informe. Solo falla si revienta. */
      mide(name, fn) {
        let res, err = null;
        try { res = fn(); } catch (e) { err = String(e && e.message).slice(0, 220); }
        results.push({ name, ok: !err, measure: true, res: err ? 'ERR ' + err : res });
      },
      report() {
        console.log('\n=== ' + nombre + ' ===');
        let bad = 0, saltados = 0;
        for (const r of results) {
          if (r.skip) saltados++;
          else if (!r.ok) bad++;
          console.log((r.skip ? 'SKIP ' : r.ok ? (r.measure ? 'MED  ' : 'PASS ') : 'FAIL ') + r.name);
          console.log('      ' + JSON.stringify(r.res));
        }
        const bloqueos = loadReport.filter(x => x.ok === false);
        console.log('\nbloques que no cargan: ' + bloqueos.length + (bloqueos.length ? ' ' + JSON.stringify(bloqueos) : ''));
        /* Los SKIP se excluyen del numerador y del denominador de asertos y se
           informan aparte, para no inflar el resultado. */
        const asertos = results.filter(r => !r.measure && !r.skip);
        const meds = results.filter(r => r.measure && !r.skip);
        console.log('asertos ' + (asertos.length - asertos.filter(r => !r.ok).length) + '/' + asertos.length +
                    ' · mediciones ' + meds.filter(r => r.ok).length + '/' + meds.length +
                    (saltados ? ' · SKIP ' + saltados : ''));
        console.log(((bad === 0 && bloqueos.length === 0 ? 'PASS' : 'FAIL')));
        return bad === 0 && bloqueos.length === 0;
      }
    };
  }
};
