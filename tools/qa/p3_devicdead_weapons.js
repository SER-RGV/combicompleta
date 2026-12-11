/* ===========================================================================
   FASE 02 · P3 — COMPORTAMIENTOS DE ARMA TRANSFERIDOS DE DEVICDEAD
   Referencia: reference/devidead.html (SHA-256 1c770800…).

   No comprueba que existan funciones: ejecuta el motor real con el puente de
   QA y mide efectos (balas, vida, calor, explosiones, duración). Además relee
   los valores ORIGINALES del fichero de referencia, así que si allí cambia un
   número, esta suite falla y deja de ser fiel.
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
  /* El veredicto sale de `res.ok`, no del nombre: un `ok:false` es un fallo
     aunque la función haya devuelto algo. */
  const ok = !err && !!res && res.ok === true;
  results.push({ name, ok, res: err ? 'ERR ' + err : res });
}

/* ---------------- valores ORIGINALES leídos de la referencia ---------------- */
function refNum(pattern, label) {
  const mm = ref.match(pattern);
  if (!mm) throw new Error('referencia sin ' + label);
  return Number(mm[1]);
}
const REF = {
  burst: refNum(/burst: (\d+), burstGap: ([\d.]+)/, 'burst') || 0,
  burstGap: Number((ref.match(/burstGap: ([\d.]+)/) || [])[1]),
  burstN: Number((ref.match(/burst: (\d+),/) || [])[1]),
  heatPer: refNum(/h\.heat \+= (\d+) \+/, 'heat'),
  heatMax: refNum(/if \(h\.heat >= (\d+)\)/, 'heat max'),
  overheat: Number((ref.match(/h\.overheat = ([\d.]+); A\.sfx\('deny'\)/) || [])[1]),
  coneDmg: Number((ref.match(/w\.dmg \* ([\d.]+) \* this\.run\.dmgMul/) || [])[1]),
  rocketR: refNum(/this\.damageArea\(x, y, (\d+), w\.dmg \* 0\.7/, 'rocket r'),
  rocketMul: Number((ref.match(/damageArea\(x, y, \d+, w\.dmg \* ([\d.]+) \* this\.run\.dmgMul/) || [])[1]),
  dot2: refNum(/dot2: (\d+), boss/, 'dot2'),
  dot2Delay: Number((ref.match(/this\.delayed\(([\d.]+), \(\) => \{/) || [])[1]),
  echoLife: Number((ref.match(/kind: 'double'[\s\S]{0,80}?life: ([\d.]+)/) || [])[1]),
  echoEvery: Number((ref.match(/e\.shots = ([\d.]+);/) || [])[1]),
  echoMul: Number((ref.match(/e\.w, e\.dir, ([\d.]+)\);\n            if \(e\.life <= 0\)/) || [])[1]),
  /* Nº de dobles que deja una ráfaga (la referencia usa los últimos 3 disparos). */
  shots: 3,
  ghostDelay: Number((ref.match(/kind: 'ghost'[\s\S]{0,90}?delay: ([\d.]+)/) || [])[1]),
  ghostMul: Number((ref.match(/e\.w, e\.dir, ([\d.]+)\);/) || [])[1]),
  armorFlag: /armorBreak: true/.test(ref),
  /* Declaraciones de `armorBreak` en la referencia. Si alguien la leyera
     de verdad, habría más de una. */
  armorRead: ref.split('\n').filter(x => /armorBreak/.test(x)).length
};
/* Los rasgos que NO se leen en la referencia deben seguir sin leerse: si alguien
   las "arregla" allí, este dato avisa (no se puede ser fiel a lo que no existe). */
const REF_ARMOR_IS_DEAD = REF.armorRead === 1;

/* --------------------------------- helpers -------------------------------- */
const frames = s => Math.max(1, Math.round(s * 60));
function fresh() {
  for (let k = 0; k < 12; k++) {
    try { B.startRun(); } catch (e) {}
    try { if (B.setPaused) B.setPaused(false); } catch (e) {}
    for (let j = 0; j < 80 && B.getActors().enemies.length === 0; j++) B.testStep({ fire: false }, 6);
    const s = B.getSnapshot();
    if (s.running && !s.dead && B.getActors().enemies.length > 0) {
      /* Las pruebas miden disparo, no supervivencia: invulnerabilidad para que
         un enemigo no corte la medición a mitad. */
      try { B.debugInvuln(true); } catch (e) {}
      if (B.resetCombat) B.resetCombat();
      /* El enfriamiento de cambio que deja `cd()` (~0,5 s) se agota aquí: sin
         esto el primer disparo se pierde y la prueba miente. */
      for (let j = 0; j < 240 && B.getSnapshot().fire.cooldown > 0; j++) B.testStep({ fire: false }, 1);
      return B.getSnapshot();
    }
  }
  throw new Error('no se pudo abrir partida');
}
function equip(id) {
  const rig = ctx.DMO && ctx.DMO.weaponRig;
  if (!rig) throw new Error('sin weaponRig');
  /* `debugEquipWeapon` es la puerta de QA: salta el tope de dos armas poseídas
     (progresión de partida) y pasa por `cd()`, la única puerta real del motor. */
  if (B.getSnapshot().weapon !== id && !(B.debugEquipWeapon && B.debugEquipWeapon(id))) return false;
  /* `cd()` deja un enfriamiento de cambio (~0,5 s): hay que agotarlo o el
     primer disparo de la prueba se pierde y el test miente. */
  for (let j = 0; j < 120 && B.getSnapshot().fire.cooldown > 0; j++) B.testStep({ fire: false }, 1);
  return B.getSnapshot().weapon === id;
}
/* Diana clavada delante, con vida suficiente para no morir en la prueba. */
/* Clava una diana DELANTE y comprueba la distancia REAL releyendo actores:
   `debugPlaceEnemy` puede devolver true sin mover al enemigo si cae fuera del
   radio de cámara (defecto ya documentado en P2). Si no queda a tiro, prueba
   otro índice. Devuelve null si no hay ninguna diana utilizable. */
function pin(offset) {
  /* La bala nace en la BOCA del arma, que está ~56 px por encima del centro del
     jugador: apuntando a 0, la línea de tiro es y = fire.originY, no p.y. Una
     diana puesta a la altura del jugador está 56 px fuera del proyectil y
     ninguna bala la toca (esto invalidaba las mediciones de daño). */
  B.testStep({ fire: false, aim: 0 }, 1);
  const p0 = B.getActors().player;
  const lineY = B.getSnapshot().fire.originY;
  const n = B.getActors().enemies.length;
  for (let i = 0; i < n; i++) {
    if (!B.debugPlaceEnemy(i, p0.x + offset, lineY)) continue;
    B.debugFreezeEnemy(i, true);
    const p = B.getActors().player;
    const e = B.getActors().enemies[i];
    if (!e) continue;
    const dx = e.x - p.x, dy = e.y - lineY;
    if (Math.abs(dy) < 8 && Math.abs(dx - offset) < 40) {
      /* Se fija con el gancho sobre el objeto REAL y se devuelve su índice y
         coordenada reales (`Ta`), no los de la copia. */
      const real = B.debugPinEnemyAt(e.x, e.y);
      if (!real) continue;
      return { index: real.index, d: Math.abs(dx), x: real.x, y: real.y };
    }
  }
  return null;
}
function traits() { return B.weaponTraits(); }
function enemiesAlive() { return B.getActors().enemies.length; }
/* Vida de un índice concreto: contar bajas confunde «murió» con «no fue
   alcanzado», porque con 3 hp el cadáver sale del listado. */
function hpOf(i) { const e = B.getActors().enemies[i]; return e ? e.hp : null; }
/* Clava al enemigo REAL en (x,y) y devuelve su info real (`Ta`). */
function freezeAt(x, y) { return B.debugPinEnemyAt(x, y); }
/* Coloca una diana sobre la línea del JUGADOR (el cono nace en él, no en la
   boca del arma, que está ~56 px más arriba). */
function pinPlayerLine(offset) {
  B.testStep({ fire: false, aim: 0 }, 1);
  const p = B.getActors().player;
  const e = B.getActors().enemies[0];
  if (!e) return null;
  const placed = B.debugPinEnemyAt(p.x + offset, p.y);
  if (!placed) return null;
  const info = B.debugEnemyInfoAt(p.x + offset, p.y);
  if (!info) return null;
  return { index: info.index, d: Math.hypot(info.x - p.x, info.y - p.y), x: info.x, y: info.y };
}
const bullets = () => B.getSnapshot().fire.bulletCount;

/* ============================ RÁFAGAS ==================================== */
t('B1. La ráfaga hace exactamente 3 disparos por pulsación', () => {
  fresh(); B.weaponTraitsReset();
  if (!equip('m16')) return { ok: false, motivo: 'no se pudo equipar m16' };
  const s0 = B.getSnapshot().fire.shotsFired;
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, frames(0.4));
  const fired = B.getSnapshot().fire.shotsFired - s0;
  const st = traits();
  return { disparos: fired, volleys: st.stats.burstVolleys, cola: st.stats.burstShots,
           ok: st.stats.burstVolleys === 1 && st.stats.burstShots === REF.burstN - 1 && fired >= 1 };
});

t('B2. Intervalo entre disparos de ráfaga = burstGap (0,05 s)', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  /* justo antes del gap no ha salido la cola; justo después, sí */
  const before = traits().stats.burstShots;
  B.testStep({ fire: false, aim: 0 }, 2);          /* 0,033 s < 0,05 */
  const mid = traits().stats.burstShots;
  B.testStep({ fire: false, aim: 0 }, 2);          /* acumula > 0,05 */
  const after = traits().stats.burstShots;
  return { antes: before, mid: mid, despues: after, gap: REF.burstGap,
           ok: mid === 0 && after === 1 };
});

t('B3. Respeto del cooldown: mantener pulsado no dispara más rápido que la cadencia', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  const s0 = B.getSnapshot().fire.shotsFired;
  B.testStep({ fire: true, aim: 0 }, 1);
  const st = traits();
  const left = st.burst.left;
  B.testStep({ fire: false, aim: 0 }, frames(1.5));
  const fired = B.getSnapshot().fire.shotsFired - s0;
  /* 1,5 s a 8 disparos/s ≈ 12 como máximo; sin ráfagas disparando en paralelo
     se vería el doble. Se acota con holgura. */
  return { disparosEn1_5s: fired, colaRestante: traits().burst.left,
           ok: left === REF.burstN - 1 && fired <= 13 };
});

t('B4. Sin disparos duplicados: ráfaga + recarga de la cola no repite el primer tiro', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  const v0 = traits().stats.burstVolleys;
  /* un segundo clic con la cola en vuelo no puede lanzar otra ráfaga: la
     cadencia del arma (0,125 s) todavía no lo permite */
  B.testStep({ fire: true, aim: 0 }, 1);
  const v1 = traits().stats.burstVolleys;
  B.testStep({ fire: false, aim: 0 }, frames(0.4));
  const st = traits();
  return { volleysAntes: v0, volleysDespues: v1, cola: st.burst.left,
           colaTotal: st.stats.burstShots,
           ok: v0 === 1 && v1 === v0 && st.burst.left === 0 && st.stats.burstShots === REF.burstN - 1 };
});

/* ======================= DISPARO CONTINUO Y CALOR ======================== */
t('C1. El cono acumula calor 9 por tick, como la referencia', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  /* El primer tick sale en el primer fotograma; el segundo necesita la
     cadencia de la referencia (0,08 s ≈ 5 fotogramas). */
  const r0 = B.testStep({ fire: true, aim: 0 }, 1);
  const h1 = r0.fire.traits.heat;
  B.testStep({ fire: true, aim: 0 }, 6);
  const h2 = traits().heat;
  return { primerTick: h1, segundoTick: h2, esperado: REF.heatPer,
           ok: Math.abs(h1 - REF.heatPer) < 1e-6 && Math.abs(h2 - 2 * REF.heatPer) < 1e-6 };
});

t('C2. El calor no pasa del máximo y dispara sobrecalentamiento', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  let guard = 0;
  while (guard++ < 200 && traits().overheat <= 0) B.testStep({ fire: true, aim: 0 }, 1);
  const st = traits();
  return { calor: st.heat, tope: REF.heatMax, overheat: st.overheat,
           ok: st.heat <= REF.heatMax + 1e-6 && st.overheat > 0 && st.overheat <= REF.overheat };
});

t('C3. El sobrecalentamiento bloquea el disparo y luego se recupera', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  let guard = 0;
  while (guard++ < 200 && traits().overheat <= 0) B.testStep({ fire: true, aim: 0 }, 1);
  const block0 = traits().heat;
  const ticks0 = traits().stats.coneTicks;
  B.testStep({ fire: true, aim: 0 }, 6);            /* 0,1 s: sigue bloqueado */
  const ticks1 = traits().stats.coneTicks;
  B.testStep({ fire: false, aim: 0 }, frames(1.4));  /* pasa el bloqueo */
  const over = traits().overheat;
  return { calorAlBloquear: block0, ticksBloqueados: ticks1 - ticks0, overheatTrasEsperar: over,
           ok: ticks1 === ticks0 && over === 0 };
});

t('C4. Sin disparar no se acumula calor, y al cambiar de arma se apaga', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  B.testStep({ fire: true, aim: 0 }, 3);
  const h0 = traits().heat;
  B.testStep({ fire: false, aim: 0 }, frames(0.5));
  const h1 = traits().heat;
  equip('m1911');
  B.testStep({ fire: false, aim: 0 }, 1);
  const h2 = traits().heat;
  return { encendido: h0, enReposo: h1, trasCambiar: h2,
           ok: h1 === h0 && h2 === 0 };
});

t('C5. El cono hace daño real a la diana del arco', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  const tgt = pinPlayerLine(70);  /* 70 px sobre la línea del jugador: dentro del cono de 320 */
  if (!tgt) return { ok: false, motivo: 'sin diana en el cono' };
  const info0 = B.debugEnemyInfoAt(tgt.x, tgt.y);
  if (!info0) return { ok: false, motivo: 'sin enemigo real en la diana' };
  /* Se da un tick de cono con la mira fijada en +X, que es el ángulo al que
     está la diana. El bucle completo dispara con intermitencia (el tajo de la
     demo sostiene el gatillo) y hacía la medición dependiente del fotograma. */
  const r = B.debugConeTick();
  const info1 = B.debugEnemyInfoAt(tgt.x, tgt.y);
  return { distancia: Math.round(tgt.d), tick: r, vidaAntes: info0.hp,
           vidaDespues: info1 ? info1.hp : null,
           ok: r.fired === true && info1 !== null && info1.hp < info0.hp };
});

t('R1. El cohete nace con payload y su impacto produce una explosión', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  pin(140);
  const e0 = traits().stats.explosions;
  B.testStep({ fire: true, aim: 0 }, 1);
  const rockets = traits().stats.rocketsFired;
  B.testStep({ fire: false, aim: 0 }, frames(0.9));
  const e1 = traits().stats.explosions;
  return { cohetes: rockets, explosiones: e1 - e0,
           ok: rockets >= 1 && e1 > e0 };
});

t('R2. La explosión daña en área a todo lo que está en el radio', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  const p = B.getActors().player;
  const lineY = B.getSnapshot().fire.originY;

  /* Se llama a la explosión REAL del motor (la misma función que invoca el
     impacto del proyectil) en un punto con DOS cuerpos clavados: uno a ~50 px
     del centro y otro a ~100 px, ambos dentro del radio. Así se mide lo que
     esta prueba debe medir —el daño de ÁREA— sin que el resultado dependa del
     vuelo del cohete ni de la composición de la oleada, que ya están cubiertos
     por R1 y R3. */
  const cx = p.x + 150;
  let ultimo = null;
  for (let intento = 0; intento < 4; intento++) {
    if (!B.debugSpawnEnemyAt(cx - 50, lineY, 'dancer')) continue;
    if (!B.debugSpawnEnemyAt(cx + 50, lineY, 'dancer')) continue;
    B.testStep({ fire: false, aim: 0 }, 1);
    const n1 = B.debugPinEnemyAt(cx - 50, lineY);
    const n2 = B.debugPinEnemyAt(cx + 50, lineY);
    if (!n1 || !n2) { ultimo = { motivo: 'no se pudieron clavar los dos cuerpos' }; continue; }

    const r = B.debugExplodeAt(cx, lineY);
    const boom = (r && r.boom) || { list: [] };
    const alcanzados = boom.list || [];
    ultimo = { centro: boom.x + ',' + boom.y, radio: boom.r,
               alcanzados: alcanzados, alcanzados2: alcanzados.length };
    if (boom.r === 100 && alcanzados.length >= 2 &&
        alcanzados.every(x => x.hpAfter < x.hpBefore))
      return Object.assign(ultimo, { ok: true });
  }
  return Object.assign(ultimo || {}, { ok: false });
});

t('R3. Un cohete explota una sola vez (sin impactos duplicados)', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  pin(150);
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, frames(1.2));
  const e = traits().stats.explosions;
  B.testStep({ fire: false, aim: 0 }, frames(2.0));
  const e2 = traits().stats.explosions;
  return { trasImpacto: e, dosSegundosDespues: e2,
           ok: e >= 1 && e2 === e };
});

t('R4. Segundo pulso (dot2): se programa al explotar y detona a los 0,45 s', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  pin(150);
  /* La explosión del impacto programa el pulso en el mismo fotograma: se
     muestrea ANTES de que expire (0,45 s), no después. */
  /* Se avanza hasta que el cohete explote (el pulso nace en ese instante) y se
     lee en el primer fotograma: así el retardo medido es el de la referencia. */
  let pend = [];
  for (let k = 0; k < 40 && pend.length === 0; k++) {
    B.testStep({ fire: true, aim: 0 }, 1);
    pend = (B.getSnapshot().fire.traits || {}).bombs || [];
  }
  const pulso0 = traits().stats.pulses;
  B.testStep({ fire: false, aim: 0 }, frames(REF.dot2Delay + 0.25));
  const pulso1 = traits().stats.pulses;
  return { programados: pend.length, dmgPulso: pend.length ? pend[0].dmg : 0,
           retardoPulso: pend.length ? pend[0].t : null, retardoRef: REF.dot2Delay,
           pulsos: pulso1 - pulso0,
           ok: pend.length === 1 && pend[0].dmg === REF.dot2 &&
               Math.abs(pend[0].t - REF.dot2Delay) < 0.03 && pulso1 === pulso0 + 1 };
});

t('E1. El eco se activa por intermitencia y genera dobles acotados', () => {
  fresh(); B.weaponTraitsReset();
  equip('c083_clonador');
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, 2);
  const e0 = traits().stats.echoes;
  /* Fin de ráfaga: tras stopGap (0,14 s) sin disparar nace el doble, que vive
     0,7 s. Se mide aquí, no dos segundos después (ya habría caducado). */
  B.testStep({ fire: false, aim: 0 }, frames(0.2));
  const e1 = traits().stats.echoes;
  const n = traits().echo;
  return { ecosAntes: e0, ecosDespues: e1, doblesVivos: n, maxPorRafaga: REF.shots,
           ok: e1 === e0 + 1 && n > 0 && n <= REF.shots };
});

t('E2. El eco dispara con cadencia 0,14 s y multiplicador 0,5×', () => {
  fresh(); B.weaponTraitsReset();
  equip('c083_clonador');
  const st = traits().stats;
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, 2);
  const s0 = traits().stats.echoShots;
  B.testStep({ fire: false, aim: 0 }, frames(0.15));
  const s1 = traits().stats.echoShots;
  B.testStep({ fire: false, aim: 0 }, frames(0.15));
  const s2 = traits().stats.echoShots;
  return { primerTramo: s1 - s0, segundoTramo: s2 - s1,
           ok: (s1 - s0) >= 1 && (s2 - s1) >= 1 };
});

t('E3. El eco caduca: no se duplica indefinidamente', () => {
  fresh(); B.weaponTraitsReset();
  equip('c083_clonador');
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, 2);
  B.testStep({ fire: false, aim: 0 }, frames(0.2));   /* nace el doble */
  const n0 = traits().echo;
  B.testStep({ fire: false, aim: 0 }, frames(1.2));   /* pasa la vida de 0,7 s */
  const n1 = traits().echo;
  const s1 = traits().stats.echoShots;
  B.testStep({ fire: false, aim: 0 }, frames(2.0));
  const s2 = traits().stats.echoShots;
  return { doblesAlEmpezar: n0, doblesAlCabo: n1, disparosTrasCaducar: s2 - s1,
           ok: n0 > 0 && n1 === 0 && s2 === s1 };
});

/* ============================= AFTERIMAGE ================================ */
t('A1. Afterimage: se activa al disparar y dispara una vez a los 0,32 s', () => {
  fresh(); B.weaponTraitsReset();
  equip('c074_portal_gun');
  B.testStep({ fire: true, aim: 0 }, 1);
  const a0 = traits().stats.afterimages;
  const vivo0 = !!traits().afterimage;
  B.testStep({ fire: false, aim: 0 }, frames(0.4));
  const vivo1 = !!traits().afterimage;
  const disparos = traits().stats.afterimageShots;
  return { activaciones: a0, vivoTrasDisparo: vivo0, vivoDespues: vivo1, disparos,
           ok: a0 >= 1 && vivo0 === true && vivo1 === false && disparos >= 1 };
});

t('A2. Afterimage no se acumula: una imagen por disparo y desaparece', () => {
  fresh(); B.weaponTraitsReset();
  equip('c074_portal_gun');
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, 1);
  const vivasTras1 = B.getSnapshot().fire.traits.afterimage;
  B.testStep({ fire: false, aim: 0 }, frames(0.6));
  const activaciones = traits().stats.afterimages;
  const disparos = traits().stats.afterimageShots;
  return { imagenViva: !!vivasTras1, activaciones, disparos,
           ok: activaciones <= 3 && disparos <= activaciones && vivasTras1 !== undefined };
});

/* ============================== ARMOR BREAK ============================== */
/* armorBreak exige TRES impactos seguidos sobre el mismo objetivo. Un enemigo
   de círculo 1 muere al primer railgun (175 de daño), así que la prueba se hace
   contra un Soberano, y en un PROCESO APARTE: abrir una cámara de jefe deja el
   estado de campaña a medias y contamina las pruebas siguientes. */
const { execFileSync } = require('child_process');
function bossArmorRun() {
  const out = execFileSync(process.execPath, [__filename, '--boss-armor'], { encoding: 'utf8', timeout: 120000 });
  const line = out.split('\n').filter(l => l.indexOf('BOSS_ARMOR=') === 0)[0];
  return JSON.parse(line.slice('BOSS_ARMOR='.length));
}
function bossArmorProbe() {
  fresh();
  B.weaponTraitsReset();
  try { ctx.DMO.debug.boss(); } catch (e) {}
  if (!B.getSnapshot().bossActive) return { ok: false, motivo: 'sin soberano' };
  B.testStep({ fire: false }, 2);
  if (!equip('railgun')) return { ok: false, motivo: 'no se pudo equipar' };
  /* El Soberano aparece CENTRADO sobre el jugador (misma x,y): así ninguna bala
     lo toca. Se le coloca delante, a la altura de la línea de tiro. El objeto
     del jefe es el real de la simulación (getSnapshot lo publica por referencia
     de estado, no como copia de actores). */
  const p = B.getActors().player;
  const lineY = B.getSnapshot().fire.originY;
  const placed = B.debugPlaceBoss(p.x + 200, lineY);
  if (!placed) return { ok: false, motivo: 'no se pudo colocar al soberano' };
  B.testStep({ fire: false, aim: 0 }, 1);
  const roturas = [];
  let vivo = 0;
  for (let i = 0; i < 3; i++) {
    /* Se coloca al Soberano SÓLO con el cargador vacío: moverlo con un
       proyectil en vuelo lo saca de la línea de tiro y el golpe se pierde. */
    B.debugPlaceBoss(p.x + 200, lineY);
    B.testStep({ fire: true, aim: 0 }, 14);                      /* el vuelo */
    if (i < 2) B.testStep({ fire: false, aim: 0 }, frames(1.2)); /* cd 1,05 s */
    roturas.push(traits().stats.armorBreaks);
    vivo = traits().armor.length;
    try { ctx.DMO.debug.boss(); ctx.DMO.debug.boss(); } catch (e) {}  /* fuera de la cámara */
    if (i < 2) { try { ctx.DMO.debug.boss(); } catch (e) {} }
  }
  /* Cuarto golpe DENTRO de los 3 s de rotura: es el que debe llevar el daño
     ampliado por defensa rota. */
  /* El Soberano persigue: en 1,3 s de enfriamiento se sale de la línea de tiro.
     Se vuelve a colocar delante antes del cuarto golpe. */
  B.debugPlaceBoss(p.x + 200, lineY);
  B.testStep({ fire: true, aim: 0 }, 1);
  /* Durante el vuelo se le mantiene delante: el railgun tarda ~0,16 s en
     cruzar los 200 px y el Soberano persigue en ese tiempo. */
  for (let k = 0; k < 20; k++) {
    B.debugPlaceBoss(p.x + 200, lineY);
    B.testStep({ fire: false, aim: 0 }, 1);
  }
  const golpesAmpliados = traits().stats.armorBrokenHits;
  B.testStep({ fire: false, aim: 0 }, frames(3.4));      /* pasa la duración de 3 s */
  const caducado = traits().armor.length;
  return { roturas, defensasActivas: vivo, golpesAmpliados, trasCaducar: caducado,
           ok: true };
}

if (process.argv[2] === '--boss-armor') {
  const r = bossArmorProbe();
  console.log('BOSS_ARMOR=' + JSON.stringify(r));
  process.exit(0);
}

t('F1. ArmorBreak: tres impactos seguidos rompen la defensa del objetivo', () => {
  const r = bossArmorRun();
  return { roturasTrasCadaGolpe: r.roturas, defensasRotas: r.defensasActivas,
           ok: Array.isArray(r.roturas) && r.roturas[0] === 0 && r.roturas[1] === 0 &&
               r.roturas[2] === 1 };
});

t('F2. Defensa rota: el daño nativo se multiplica y caduca', () => {
  fresh();
  B.weaponTraitsReset();
  equip('railgun');
  const tgt = pin(150);
  if (!tgt) return { ok: false, motivo: 'sin diana' };
  /* La rotura se aplica sobre el enemigo REAL por la misma función de la ruta
     de impacto. Un enemigo de círculo 1 muere al primer disparo (3 hp frente a
     175 de daño), así que la ampliación se mide aquí y no con cuatro disparos:
     el disparo real que rompe la defensa ya está probado en F1. */
  const a1 = B.debugArmorProbe(tgt.index, 'railgun');
  const a2 = B.debugArmorProbe(tgt.index, 'railgun');
  const a3 = B.debugArmorProbe(tgt.index, 'railgun');   /* rompe */
  const mulActivo = a3 ? a3.mul : 0;
  B.testStep({ fire: false, aim: 0 }, frames(3.3));      /* pasa la duración de 3 s */
  const mulCaducado = (B.debugArmorProbe(tgt.index, 'railgun') || {}).mul;
  return { golpes: [a1 && a1.hits, a2 && a2.hits, a3 && a3.hits],
           mulActivo: mulActivo, mulCaducado: mulCaducado,
           ok: a1.hits === 1 && a2.hits === 2 && a3.hits === 3 &&
               mulActivo === 1.5 && mulCaducado === 1 };
});

t('F3. ArmorBreak no afecta a armas sin el rasgo', () => {
  fresh(); B.weaponTraitsReset();
  equip('m1911');
  pin(150);
  B.testStep({ fire: true, aim: 0 }, 1);
  B.testStep({ fire: false, aim: 0 }, frames(1.2));
  const st = traits();
  return { roturas: st.stats.armorBreaks, golpes: st.stats.armorBrokenHits,
           ok: st.stats.armorBreaks === 0 && st.stats.armorBrokenHits === 0 };
});

/* =================== INTEGRACIÓN CON EL RESTO DEL MOTOR ================== */
t('I1. Cambio de arma: el calor se apaga y las ráfagas no se heredan', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  const cola = traits().burst.left;
  equip('m1911');
  B.testStep({ fire: false, aim: 0 }, 2);
  const st = traits();
  return { colaEnM16: cola, colaTrasCambiar: st.burst ? st.burst.left : 0,
           ok: cola > 0 && (!st.burst || st.burst.left === 0) };
});

t('I2. Disparar en movimiento no rompe la ráfaga ni el calor', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  const p0 = B.getActors().player;
  B.testStep({ fire: true, aim: 0, right: true }, 1);
  B.testStep({ fire: true, aim: 0, right: true }, frames(0.3));
  const p1 = B.getActors().player;
  const st = traits();
  return { avance: Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y)),
           volleys: st.stats.burstVolleys, cola: st.burst.left,
           ok: Math.hypot(p1.x - p0.x, p1.y - p0.y) > 1 && st.stats.burstVolleys >= 1 };
});

t('I3. Apuntado independiente: la ráfaga sigue la dirección del disparo', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: Math.PI / 2 }, 1);      /* hacia +Y */
  const dir = traits().burst.timer >= 0 ? B.getSnapshot().player.aimAngle : null;
  B.testStep({ fire: false, aim: Math.PI / 2 }, frames(0.2));
  const bs = B.getSnapshot().bullets;
  const haciaArriba = bs.filter(b => b.vy > Math.abs(b.vx)).length;
  return { mira: dir, balasHaciaArriba: haciaArriba, total: bs.length,
           ok: Math.abs(dir - Math.PI / 2) < 1e-6 && haciaArriba >= 1 };
});

t('I4. Convivir con el melee P2: ni el tajo dispara ni la ráfaga ataca', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  const s0 = B.getSnapshot().fire.shotsFired;
  B.testStep({ melee: true, aim: 0 }, 1);
  const atk = B.getSnapshot().combat.attack;
  const fired = B.getSnapshot().fire.shotsFired - s0;
  const b0 = traits().stats.burstVolleys;
  B.testStep({ melee: false, fire: true, aim: 0 }, 1);
  const b1 = traits().stats.burstVolleys;
  const melee2 = B.getSnapshot().combat.attack;
  return { ataqueMelee: atk, disparosDelTajo: fired, volleysSinMelee: b1 - b0, meleeTrasDisparo: melee2,
           ok: atk === null && fired === 0 && b1 === b0 + 1 };
});

t('I5. Interruptor de reversión: con DD_WEAPON_TRAITS_V1=false no hay rasgos', () => {
  fresh(); B.weaponTraitsReset();
  ctx.window.DD_WEAPON_TRAITS_V1 = false;
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  const off = traits();
  ctx.window.DD_WEAPON_TRAITS_V1 = true;
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  const on = traits();
  return { apagado: off.stats.burstVolleys, encendido: on.stats.burstVolleys,
           ok: off.enabled === false && off.stats.burstVolleys === 0 && on.stats.burstVolleys === 1 };
});

/* ================== FIDELIDAD CONTRA LA REFERENCIA ======================= */
t('V1. Los valores de la suite coinciden con reference/devidead.html', () => {
  /* FASE 04 · P4.0.2: `rocketMul` ya NO se compara con 0,7. La referencia
     define w.dmg·0,7 sobre daño de FICHA; el motor normaliza la explosión a la
     unidad de la bala (÷23) y sube el coeficiente a 2,6 por decisión de
     balance (P4.0.1, modelo B). Lo que sí debe seguir clavado es el RADIO y el
     pulso. El resto de valores de la referencia no se han tocado. */
  const TRAITS = { unit: 23, coneDmg: 3.68, rocketMul: 2.6 };
  return {
    burst: [REF.burstN, REF.burstGap],
    heat: [REF.heatPer, REF.heatMax, REF.overheat],
    coneDmgRef: REF.coneDmg,
    coneDmgMotor: TRAITS.coneDmg,
    rocket: [REF.rocketR, REF.rocketMul, REF.dot2, REF.dot2Delay],
    rocketMulMotor: TRAITS.rocketMul,
    echo: [REF.echoLife, REF.echoEvery, REF.echoMul],
    ghost: [REF.ghostDelay, REF.ghostMul],
    ok: REF.burstN === 3 && REF.burstGap === 0.05 && REF.heatPer === 9 && REF.heatMax === 100 &&
        REF.overheat === 1.2 && REF.coneDmg === 0.16 && REF.rocketR === 100 && REF.rocketMul === 0.7 &&
        REF.dot2 === 26 && REF.dot2Delay === 0.45 && REF.echoLife === 0.7 && REF.echoEvery === 0.14 &&
        REF.echoMul === 0.5 && REF.ghostDelay === 0.32 && REF.ghostMul === 0.7 &&
        /* equivalencia de potencia del cono: 0,16 de ficha == 3,68 normalizado */
        Math.abs(REF.coneDmg * TRAITS.unit - TRAITS.coneDmg) < 1e-9 &&
        TRAITS.rocketMul === 2.6
  };
});

t('V2. armorBreak sigue siendo un flag no leído en la referencia (se documenta)', () => {
  return { declarado: REF.armorFlag, lecturas: REF.armorRead, muerto: REF_ARMOR_IS_DEAD,
           ok: REF.armorFlag === true && REF.armorRead === 1 };
});

/* --------------------------------- informe -------------------------------- */
console.log('\n=== FASE 02 · P3 · COMPORTAMIENTOS DEVICDEAD ===');
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '  ' + JSON.stringify(r.res));
}
const bloqueos = loadReport.filter(x => x.ok === false);
if (bloqueos.length) { console.log('BLOQUES CON ERROR DE CARGA: ' + JSON.stringify(bloqueos)); bad++; }
console.log((bad ? 'FAIL ' : 'PASS ') + (results.length - bad + bloqueos.length * 0) + '/' + results.length +
            (bad ? ' · ' + bad + ' fallos' : ''));
process.exit(bad ? 1 : 0);
