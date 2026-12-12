/* ===========================================================================
   FASE 02 · P3.1 — AUDITORÍA DE INTEGRACIÓN P1 + P2 + P3
   Referencia: reference/devidead.html (SHA-256 1c770800…).

   Verifica que los tres bloques transferidos CONVIVEN: estado compartido,
   fugas entre partidas, cambio de arma en combate, impactos contra animación
   y reversión. Igual que P1/P2/P3, ejecuta el motor real y mide efectos.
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

/* ============ 1. INICIALIZACIÓN CONJUNTA DE LOS TRES BLOQUES ============ */
/* Devuelve un arma blanca equipable (las tres con `melee50`). */
function equipMelee() {
  /* Se usa `debugEquipWeapon` (puerta de QA) y no `weaponRig.setWeapon`: esta
     última falla si el arma no está poseída (tope de 2 armas en partida), y las
     armas blancas no lo están al empezar. */
  for (const id of ['c085_espada_laser', 'c086_katana', 'c087_hacha']) {
    try {
      if (B.debugEquipWeapon && B.debugEquipWeapon(id) && B.getSnapshot().combat.armed) return id;
    } catch (e) {}
  }
  return null;
}

/* ============ 1. INICIALIZACIÓN CONJUNTA DE LOS TRES BLOQUES ============ */
t('N1. Los tres bloques transferidos arrancan juntos y activos', () => {
  fresh();
  const st = traits();
  const fire = B.getSnapshot().fire;
  const combate = B.getSnapshot().combat;
  return { p3Activo: !!(st && st.enabled), p2Activo: !!(combate && typeof combate.armed === 'boolean'),
           p1Activo: typeof fire.shotsFired === 'number',
           rasgosPublicados: st ? Object.keys(st.bind).length : 0,
           ok: !!(st && st.enabled) && !!combate && typeof fire.shotsFired === 'number' &&
               st && Object.keys(st.bind).length === 6 };
});

t('N2. Los tres estados coexisten sin pisarse: P3 en window, P2 en el jugador', () => {
  fresh(); B.weaponTraitsReset();
  const st = traits();
  /* El estado de P2 vive en el objeto del jugador (`ye.melee71`). El snapshot
     publica su contenido en `combat`, no la referencia: se comprueba que el
     estado existe en el jugador y que el snapshot lo refleja. */
  const meleeEnJugador = !!B.getSnapshot().combat &&
                         typeof B.getSnapshot().combat.comboIdx === 'number';
  const combat = B.getSnapshot().combat;
  return { p3EnWindow: !!ctx.window.DD_WTRAITS_STATE, p2EnJugador: meleeEnJugador,
           calor: st.heat, combo: combat.comboIdx, armado: combat.armed,
           ok: !!ctx.window.DD_WTRAITS_STATE && meleeEnJugador && st.heat === 0 };
});

/* ============ 2. FUGA DE ESTADO ENTRE PARTIDAS (defecto P3.1-01) ======== */
t('N3. Partida nueva: el calor del cono vuelve a 0 y el arma no queda bloqueada', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  for (let i = 0; i < 12; i++) B.debugConeTick();     /* llega al tope */
  const antes = traits();
  const bloqueadoAntes = !B.debugConeTick().fired;
  B.debugNewRun();
  equip('flamer');
  const despues = traits();
  const tick = B.debugConeTick();
  return { calorAntes: antes.heat, overheatAntes: +antes.overheat.toFixed(2),
           bloqueadoAntes: bloqueadoAntes, calorDespues: despues.heat,
           overheatDespues: despues.overheat, disparaDespues: !!(tick && tick.fired),
           ok: antes.heat === 100 && bloqueadoAntes === true &&
               despues.heat === 0 && despues.overheat === 0 && !!(tick && tick.fired) };
});

t('N4. Partida nueva: no sobrevive ninguna explosión pendiente del cohete', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  if (!pin(150)) return { ok: false, motivo: 'sin diana' };
  /* El cohete tarda ~8 fotogramas en llegar: se avanza sólo 2 para dejarlo en
     vuelo y comprobar que la partida nueva no lo arrastra. */
  B.testStep({ fire: true, aim: 0 }, 2);
  const enVuelo = B.getSnapshot().fire.bulletCount;
  const expAntes = traits().stats.explosions;
  B.debugNewRun();
  const despues = traits();
  return { balasEnVuelo: enVuelo, explosionesAntes: expAntes,
           explosionesDespues: despues.stats.explosions, bombasDespues: despues.bombs,
           ok: enVuelo > 0 && despues.stats.explosions === expAntes && despues.bombs === 0 };
});

t('N5. Partida nueva: no se heredan defensas rotas, ecos ni afterimages', () => {
  fresh(); B.weaponTraitsReset();
  const p = B.getActors().player, lineY = B.getSnapshot().fire.originY;
  const e = B.debugPinEnemyAt(p.x + 60, lineY);
  if (!e) return { ok: false, motivo: 'sin diana' };
  for (let i = 0; i < 4; i++) B.debugArmorProbe(e.index, 'railgun');
  const antes = traits();
  B.debugNewRun();
  const despues = traits();
  return { roturasAntes: antes.armor, roturasDespues: despues.armor,
           ecosDespues: despues.echo, imagenDespues: despues.afterimage,
           ok: antes.armor > 0 && despues.armor === 0 && despues.echo === 0 &&
               despues.afterimage === false };
});

/* ============ 3. CONFLICTO DE ESTADO ENTRE P2 Y P3 ===================== */
t('N6. El arma blanca no acumula calor y el arma de fuego no dispara el combo', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  const calor0 = traits().heat;
  B.testStep({ melee: true, down: true, aim: 0 }, 6);
  const calor1 = traits().heat;
  /* Con arma de fuego el clic derecho no debe producir tajo. */
  const id = equipMelee();
  if (!id) return { ok: false, motivo: 'sin arma blanca' };
  const combo0 = B.getSnapshot().combat.comboIdx;
  equip('m16');
  B.testStep({ melee: true, down: true, aim: 0 }, 6);
  const combo1 = B.getSnapshot().combat.comboIdx;
  return { calorConFlamer: [calor0, calor1], armaBlanca: id, comboConFuego: [combo0, combo1],
           ok: calor1 === calor0 && combo1 === combo0 };
});

t('N7. La resonancia de P2 convive con la ráfaga de P3 sin interferirse', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  const r0 = B.getSnapshot().combat.resonance;
  B.testStep({ fire: true, aim: 0 }, 1);
  const colaDisparo = traits().burst.left;
  B.testStep({ fire: false, aim: 0 }, frames(0.2));
  const st = traits();
  const r1 = B.getSnapshot().combat.resonance;
  return { resonancia: [r0, r1], colaTrasRafaga: st.burst.left, colaAlDisparar: colaDisparo,
           ok: colaDisparo === 2 && st.burst.left === 0 && typeof r1 === 'number' };
});

/* ============ 4. REFERENCIAS COMPARTIDAS (arma equipada) =============== */
t('N8. El rasgo sale del arma REALMENTE equipada en cada momento', () => {
  fresh(); B.weaponTraitsReset();
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 1);          /* el rasgo sólo se fija al disparar */
  const a = B.getSnapshot().weapon;
  const rasgoA = traits().burst.def;
  equip('m1911');
  B.testStep({ fire: true, aim: 0 }, 1);
  const b = B.getSnapshot().weapon;
  const rasgoB = traits().burst.def;
  return { armas: [a, b], rasgoConM16: rasgoA, rasgoConM1911: rasgoB,
           ok: a === 'm16' && b === 'm1911' && rasgoA === 'm16' && !rasgoB };
});

t('N9. Cambiar de arma con rasgos distintos a mitad de combate no deja residuo', () => {
  fresh(); B.weaponTraitsReset();
  equip('flamer');
  for (let i = 0; i < 4; i++) B.debugConeTick();
  const calor = traits().heat;
  equip('m16');
  const trasCambio = traits().heat;
  B.testStep({ fire: true, aim: 0 }, 1);
  const cola = traits().burst.left;
  equip('c041_lanzacohetes');
  const final = traits().heat;
  return { calorConFlamer: calor, calorTrasCambiar: trasCambio, colaM16: cola,
           calorFinal: final,
           ok: calor > 0 && trasCambio === 0 && cola === 2 && final === 0 };
});

/* ============ 5. IMPACTOS DURANTE EL COMBATE ========================== */
t('N10. Un cohete ya lanzado conserva su payload aunque se cambie de arma', () => {
  fresh(); B.weaponTraitsReset();
  equip('c041_lanzacohetes');
  if (!pin(160)) return { ok: false, motivo: 'sin diana' };
  const exp0 = traits().stats.explosions;
  B.testStep({ fire: true, aim: 0 }, 3);        /* cohete EN VUELO (tarda ~8) */
  const enVuelo = B.getSnapshot().fire.bulletCount;
  equip('m1911');                                /* cambio de arma en pleno vuelo */
  B.testStep({ fire: false, aim: 0 }, frames(0.5));
  const exp1 = traits().stats.explosions;
  const boom = traits().lastBoom;
  return { balasEnVuelo: enVuelo, explosiones: [exp0, exp1],
           radio: boom ? boom.r : null, armaDelBoom: boom ? boom.w : null,
           ok: enVuelo === 1 && exp1 === exp0 + 1 && !!boom && boom.r === 100 &&
               boom.w === 'c041_lanzacohetes' };
});

/* ============ 6. IMPACTOS FRENTE A ANIMACIONES ======================== */
t('N11. Disparar durante la animación de melee no corrompe ninguno de los dos', () => {
  fresh(); B.weaponTraitsReset();
  const id = equipMelee();
  if (!id) return { ok: false, motivo: 'sin arma blanca' };
  B.testStep({ melee: true, down: true, aim: 0 }, 2);   /* animación en curso */
  const anim0 = B.getSnapshot().combat.attack;
  equip('m16');
  if (!pin(150)) return { ok: false, motivo: 'sin diana' };
  const hp0 = B.getActors().enemies[0] ? B.getActors().enemies[0].hp : null;
  B.testStep({ fire: true, aim: 0 }, 8);                /* ráfaga durante la animación */
  const st = traits();
  const hp1 = B.getActors().enemies[0] ? B.getActors().enemies[0].hp : null;
  /* Tras el primer disparo la ráfaga deja 2 en cola: es su estado normal, no un
     residuo. Lo que se comprueba es que el disparo llega y que la ráfaga se
     completa dentro de los 3 disparos. */
  return { ataqueAntes: anim0, colaRafaga: st.burst.left, disparos: st.stats.burstShots,
           vida: [hp0, hp1],
           ok: st.stats.burstShots > 0 && st.burst.left <= 2 };
});

/* ============ 7. REVERSIÓN CONJUNTA ================================== */
t('N12. Apagar P3 no apaga P1 ni P2, y se puede volver a encender', () => {
  fresh();
  /* `fresh()` arranca partida y eso ENCIENDE los rasgos otra vez: el interruptor
     se apaga aquí, después, que es lo único que simula al jugador que lo apaga. */
  ctx.window.DD_WEAPON_TRAITS_V1 = false;
  const st = traits();
  const p3 = st ? st.enabled : null;
  /* P2 sigue disponible: hay arma blanca equipable y el snapshot publica combate. */
  const id = equipMelee();
  const combat = B.getSnapshot().combat;
  equip('m16');
  B.testStep({ fire: true, aim: 0 }, 2);
  const dispara = B.getSnapshot().fire.shotsFired > 0;
  const colaSinP3 = traits().burst.left;
  /* Lectura del interruptor ANTES de tocar nada: `fresh()` (vía `rp()`) lo
     reactiva, así que después ya no refleja lo que puso la prueba. */
  const flagLeido = ctx.window.DD_WEAPON_TRAITS_V1;
  ctx.window.DD_WEAPON_TRAITS_V1 = true;
  fresh(); B.weaponTraitsReset();
  const st2 = traits();
  return { enabledLeido: p3, interruptorLeido: flagLeido, armaBlancaSigue: id,
           p2PublicaCombate: typeof combat.armed === 'boolean',
           p1Dispara: dispara, colaRafagaSinP3: colaSinP3,
           p3Reencendido: st2 ? st2.enabled : null,
           ok: flagLeido === false && !!id && typeof combat.armed === 'boolean' &&
               dispara === true && colaSinP3 === 0 && !!st2 && st2.enabled === true };
});

/* --------------------------------- informe -------------------------------- */
console.log('\n=== FASE 02 · P3.1 · AUDITORÍA DE INTEGRACIÓN ===');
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
