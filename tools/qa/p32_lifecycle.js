/* ===========================================================================
   FASE 02 · P3.2 — AUDITORÍA DEL CICLO DE VIDA Y PERSISTENCIA
   Referencia: reference/devidead.html (SHA-256 1c770800…).

   Verifica las TRANSICIONES del combate: nueva partida, muerte, reintento,
   abandono, regreso al menú, partidas consecutivas y persistencia. Igual que
   P1/P2/P3, ejecuta el motor real y mide efectos, no existencia de funciones.
   Ningún helper limpia el estado antes de medirlo: si limpiara, la prueba no
   podría detectar una fuga.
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


/* ========================================================================
   HELPERS DEL CICLO DE VIDA
   Ninguno limpia estado temporal: si limpiaran, no podrían detectar fugas.
   ======================================================================== */
const LS = ctx.localStorage;
/* Arma blanca equipable: `weaponRig.setWeapon` falla si no está poseída (tope de
   2 armas), así que se usa la puerta de QA. */
function equipMelee() {
  for (const id of ['c085_espada_laser', 'c086_katana', 'c087_hacha']) {
    try {
      if (B.debugEquipWeapon && B.debugEquipWeapon(id) && B.getSnapshot().combat.armed) return id;
    } catch (e) {}
  }
  return null;
}
function owned() { return (B.getSnapshot().owned || []).slice().sort().join(','); }
function caja(t) {
  return { heat: t.heat, overheat: +t.overheat.toFixed(2), cola: t.burst.left,
           bombas: t.bombs, roturas: t.armor, ecos: t.echo, imagen: t.afterimage };
}
function limpio(t) {
  return t.heat === 0 && t.overheat === 0 && t.burst.left === 0 && t.bombs === 0 &&
         t.armor === 0 && t.echo === 0 && t.afterimage === false;
}
/* Deja el estado temporal sucio de TODOS los tipos medibles. */
function ensuciar() {
  equip('flamer');
  for (let i = 0; i < 12; i++) B.debugConeTick();      /* calor al tope + overheat */
  equip('m16'); B.testStep({ fire: true, aim: 0 }, 1);  /* cola de ráfaga */
  equip('c041_lanzacohetes');
  if (pin(150)) B.testStep({ fire: true, aim: 0 }, 2);  /* cohete en vuelo */
  const p = B.getActors().player, lineY = B.getSnapshot().fire.originY;
  const e = B.debugPinEnemyAt(p.x + 60, lineY);
  if (e) for (let i = 0; i < 4; i++) B.debugArmorProbe(e.index, 'railgun');
  return caja(traits());
}
const TRAS_ARRANQUE = { heat: 0, overheat: 0, cola: 0, bombas: 0, roturas: 0, ecos: 0, imagen: false };

/* ===================== A. NUEVA PARTIDA (una por estado) ================ */
t('A1. Nueva partida: el calor y el sobrecalentamiento vuelven a cero', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  for (let i = 0; i < 12; i++) B.debugConeTick();
  const antes = traits();
  const bloqueadoAntes = !B.debugConeTick().fired;
  B.debugNewRun(); equip('flamer');
  const d = traits();
  const dispara = !!(B.debugConeTick() || {}).fired;
  return { antes: { heat: antes.heat, overheat: +antes.overheat.toFixed(2) },
           bloqueadoAntes, despues: { heat: d.heat, overheat: d.overheat }, dispara,
           esperado: 'heat 0 / overheat 0 y el arma dispara',
           ok: antes.heat === 100 && bloqueadoAntes && d.heat === 0 &&
               d.overheat === 0 && dispara };
});

t('A2. Nueva partida: no sobrevive ninguna cola de ráfaga', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);
  const antes = traits().burst.left;
  B.debugNewRun(); equip('m16');
  const d = traits();
  return { colaAntes: antes, colaDespues: d.burst.left, def: d.burst.def,
           esperado: 'cola 0 y sin arma asociada',
           ok: antes === 2 && d.burst.left === 0 && !d.burst.def };
});

t('A3. Nueva partida: no sobrevive ningún cohete en vuelo ni pulso DOT', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  if (!pin(150)) return { ok: false, motivo: 'sin diana' };
  B.testStep({ fire: true, aim: 0 }, 2);          /* cohete aún en vuelo */
  const enVuelo = B.getSnapshot().fire.bulletCount;
  const expAntes = traits().stats.explosions;
  B.debugNewRun();
  const d = traits();
  for (let k = 0; k < 60; k++) B.testStep({ fire: false }, 1);
  const expDespues = traits().stats.explosions;
  return { balasEnVuelo: enVuelo, explosiones: [expAntes, expDespues], bombas: d.bombs,
           esperado: 'sin balas heredadas y sin explosión tardía en la nueva partida',
           ok: enVuelo === 1 && expDespues === expAntes && d.bombs === 0 };
});

t('A4. Nueva partida: no sobreviven ecos, afterimages ni defensas rotas', () => {
  fresh(); B.weaponTraitsReset();
  const p = B.getActors().player, lineY = B.getSnapshot().fire.originY;
  const e = B.debugPinEnemyAt(p.x + 60, lineY);
  if (!e) return { ok: false, motivo: 'sin diana' };
  for (let i = 0; i < 4; i++) B.debugArmorProbe(e.index, 'railgun');
  const antes = traits();
  B.debugNewRun();
  const d = traits();
  return { roturas: [antes.armor, d.armor], ecos: d.echo, imagen: d.afterimage,
           esperado: '0 roturas, 0 ecos, sin afterimage',
           ok: antes.armor > 0 && d.armor === 0 && d.echo === 0 && d.afterimage === false };
});

/* ===================== B. MUERTE DEL JUGADOR ========================== */
t('B1. Tras la muerte no queda ningún efecto activo corriendo', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  if (!pin(150)) return { ok: false, motivo: 'sin diana' };
  B.testStep({ fire: true, aim: 0 }, 2);
  const exp0 = traits().stats.explosions;
  B.debugEndRun(false);
  const parada = !B.getSnapshot().running;
  /* Un segundo en la pantalla de fin: nada debe seguir explotando ni disparando. */
  for (let k = 0; k < 60; k++) B.testStep({ fire: false }, 1);
  const exp1 = traits().stats.explosions;
  return { partidaParada: parada, explosiones: [exp0, exp1],
           esperado: 'sin explosiones después del fin de partida',
           ok: parada === true && exp1 === exp0 };
});

t('B2. El fin de partida deja el combate en reposo (sin ataque ni combo)', () => {
  fresh(); B.weaponTraitsReset();
  const id = equipMelee();
  if (!id) return { ok: false, motivo: 'sin arma blanca' };
  B.testStep({ melee: true, down: true, aim: 0 }, 2);   /* ataque en curso */
  const ataqueAntes = B.getSnapshot().combat.attack;
  B.debugEndRun(false);
  const c = B.getSnapshot().combat;
  return { armaBlanca: id, ataqueAntes, ataqueDespues: c.attack, combo: c.comboIdx,
           esperado: 'sin ataque en curso y combo reiniciado',
           ok: !!ataqueAntes && c.attack === null && c.comboIdx === -1 };
});

t('B3. El residuo inerte tras el fin de partida NO se hereda al reintentar', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  B.debugEndRun(false);
  const trasMorir = caja(traits());
  B.debugNewRun();
  const trasReintento = caja(traits());
  const sano = limpio(traits());
  return { trasMorir, trasReintento, sano,
           esperado: 'en el reintento todo vuelve a cero',
           ok: sano === true };
});

/* ===================== C. REINTENTO =================================== */
t('C1. Reintento tras muerte: estado temporal a cero y partida viva', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  B.debugEndRun(false);
  const r = B.debugNewRun();
  const s = B.getSnapshot();
  return { nuevaPartida: r, viva: s.running, muerto: s.dead, caja: caja(traits()),
           esperado: 'partida viva, jugador vivo, estado temporal limpio',
           ok: s.running === true && s.dead === false && limpio(traits()) };
});

t('C2. Reintento: no se duplican eventos ni contadores por ciclo', () => {
  fresh(); B.weaponTraitsReset();
  const muestras = [];
  for (let ciclo = 0; ciclo < 3; ciclo++) {
    equip('m16');
    const s0 = B.getSnapshot().fire.shotsFired;
    B.testStep({ fire: true, aim: 0 }, 1);
    muestras.push(B.getSnapshot().fire.shotsFired - s0);
    B.debugEndRun(false);
    B.debugNewRun();
  }
  /* Cada ciclo debe producir exactamente 1 disparo (el inmediato de la ráfaga),
     no más por callbacks acumulados. */
  return { disparosPorCiclo: muestras, esperado: '[1,1,1]',
           ok: muestras.length === 3 && muestras.every(x => x === 1) };
});

/* ===================== D. ABANDONO DE PARTIDA ========================= */
t('D1. Abandono: la partida se detiene y no quedan referencias vivas', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  const exp0 = traits().stats.explosions;
  B.debugEndRun(true);                    /* rendición */
  const parada = !B.getSnapshot().running;
  for (let k = 0; k < 60; k++) B.testStep({ fire: false }, 1);
  const exp1 = traits().stats.explosions;
  return { partidaParada: parada, explosiones: [exp0, exp1],
           balas: B.getSnapshot().fire.bulletCount,
           esperado: 'partida parada y sin explosiones posteriores',
           ok: parada === true && exp1 === exp0 };
});

t('D2. Abandono: el arranque siguiente es limpio', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  B.debugEndRun(true);
  B.debugNewRun();
  return { caja: caja(traits()), esperado: 'todo a cero',
           ok: limpio(traits()) };
});

/* ===================== E. REGRESO AL MENÚ ============================= */
t('E1. Regreso al menú: no persiste ningún estado de combate', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  B.debugEndRun(false);
  const enMenu = caja(traits());
  const s = B.getSnapshot();
  /* En el menú no debe haber combate vivo; el estado temporal puede quedar
     congelado, pero el siguiente arranque debe limpiarlo (se comprueba abajo). */
  return { partidaViva: s.running, cajaEnMenu: enMenu,
           esperado: 'sin partida viva al volver al menú',
           ok: s.running === false };
});

t('E2. Regreso al menú: el inicio siguiente es limpio y jugable', () => {
  fresh(); B.weaponTraitsReset();
  ensuciar();
  B.debugEndRun(false);
  B.debugNewRun();
  equip('m16');
  const s0 = B.getSnapshot().fire.shotsFired;
  B.testStep({ fire: true, aim: 0 }, 1);
  const disparo = B.getSnapshot().fire.shotsFired - s0;
  return { disparoTrasMenu: disparo, caja: caja(traits()),
           esperado: 'dispara y el estado está limpio',
           ok: disparo === 1 && traits().burst.left === 2 };
});

/* ===================== F. PARTIDAS CONSECUTIVAS ======================= */
t('F1. Cinco ciclos completos sin acumulación de estado ni proyectiles', () => {
  fresh(); B.weaponTraitsReset();
  const ciclos = [];
  for (let i = 0; i < 5; i++) {
    ensuciar();
    B.debugEndRun(false);
    B.debugNewRun();
    const t = traits();
    ciclos.push({ balas: B.getSnapshot().fire.bulletCount, sanos: limpio(t) });
  }
  return { ciclos, esperado: 'los 5 ciclos limpios y sin proyectiles heredados',
           ok: ciclos.length === 5 && ciclos.every(c => c.sanos && c.balas === 0) };
});

t('F2. Cinco ciclos no acumulan contadores de rasgos', () => {
  fresh(); B.weaponTraitsReset();
  const roturas = [];
  for (let i = 0; i < 5; i++) {
    const p = B.getActors().player, lineY = B.getSnapshot().fire.originY;
    const e = B.debugPinEnemyAt(p.x + 60, lineY);
    if (!e) { B.debugNewRun(); continue; }
    for (let k = 0; k < 4; k++) B.debugArmorProbe(e.index, 'railgun');
    roturas.push(traits().armor);
    B.debugEndRun(false);
    B.debugNewRun();
  }
  return { roturasPorCiclo: roturas, esperado: 'cada ciclo parte de 0 y suma lo suyo',
           ok: roturas.length > 0 && roturas.every(x => x > 0 && x <= 1) };
});

/* ===================== G. PERSISTENCIA ================================ */
t('G1. La persistencia legítima sobrevive a una partida nueva', () => {
  LS.setItem('dmodisco_best_v5', '23');
  LS.setItem('dmodisco_ach_v1', JSON.stringify({ prueba_p32: true }));
  LS.setItem('dmodisco_upgrades_v1', JSON.stringify({ life: 1, bomb: 0, boost: 1 }));
  fresh();
  B.debugNewRun();
  return { record: LS.getItem('dmodisco_best_v5'),
           logros: LS.getItem('dmodisco_ach_v1'),
           mejoras: LS.getItem('dmodisco_upgrades_v1'),
           esperado: 'los tres siguen intactos',
           ok: LS.getItem('dmodisco_best_v5') === '23' &&
               /prueba_p32/.test(LS.getItem('dmodisco_ach_v1') || '') &&
               /life/.test(LS.getItem('dmodisco_upgrades_v1') || '') };
});

t('G2. Estado TEMPORAL vs PERMANENTE: sólo el temporal se reinicia', () => {
  fresh(); B.weaponTraitsReset();
  B.debugEquipWeapon('m16');                  /* progreso de la partida */
  const ownedAntes = owned();
  const heatAntes = (equip('flamer'), (B.debugConeTick(), traits().heat));
  B.debugNewRun();
  const ownedDespues = owned();
  /* Documentado: el arsenal es estado DE PARTIDA (roguelike), no permanente. */
  return { ownedAntes, ownedDespues, heatAntes, heatDespues: traits().heat,
           esperado: 'el calor (temporal) se reinicia; el arsenal pertenece a la partida',
           ok: heatAntes > 0 && traits().heat === 0 && ownedDespues === 'm1911' };
});

t('G3. El arsenal es estado de partida por diseño (documentado, no defecto)', () => {
  fresh();
  const inicial = owned();
  B.debugEquipWeapon('c041_lanzacohetes');
  const conArma = owned();
  B.debugNewRun();
  const trasNueva = owned();
  return { inicial, conArma, trasNueva,
           nota: 'Mo() reinicia Dt.owned en cada rp(); es el bucle roguelike del juego',
           esperado: 'owned vuelve a m1911 al empezar partida',
           ok: inicial === 'm1911' && conArma !== inicial && trasNueva === 'm1911' };
});

/* --------------------------------- informe -------------------------------- */
console.log('\n=== FASE 02 · P3.2 · CICLO DE VIDA Y PERSISTENCIA ===');
let bad = 0;
for (const r of results) {
  if (!r.ok) bad++;
  console.log((r.ok ? 'PASS ' : 'FAIL ') + r.name + '  ' + JSON.stringify(r.res));
}
const bloqueos = loadReport.filter(x => x.ok === false);
if (bloqueos.length) { console.log('BLOQUES CON ERROR DE CARGA: ' + JSON.stringify(bloqueos)); bad++; }
console.log((bad ? 'FAIL ' : 'PASS ') + (results.length - bad) + '/' + results.length +
            (bad ? ' · ' + bad + ' fallos' : ''));
process.exit(bad ? 1 : 0);
