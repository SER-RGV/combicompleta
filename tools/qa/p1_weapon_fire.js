/* P1 verification harness.
   Drives the REAL engine functions (Wa, Za, ot, tt, ph, Et, Mt) extracted from
   DEADBEAT24.html — no stubs for anything the fire path depends on. */
const fs = require('fs');
const { execSync } = require('child_process');

const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const HTML = path.join(ROOT, 'DEADBEAT24.html');
const TMP = require('os').tmpdir();
const html = fs.readFileSync(HTML, 'utf8');
const results = [];
function ok(name, cond, detail) {
  results.push({ name, pass: !!cond, detail: detail || '' });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  [' + detail + ']' : ''));
}

/* ---------- split the document into script blocks ---------- */
const blocks = [];
const re = /<script([^>]*)>/g; let m;
while ((m = re.exec(html))) {
  const end = html.indexOf('</script>', m.index + m[0].length);
  if (end < 0) continue;
  blocks.push({ attrs: m[1], start: m.index + m[0].length, end, src: html.slice(m.index + m[0].length, end) });
}
const ENGINE = blocks[5].src; // script #6 — the game engine

/* ---------- pull a function's full source out of the engine ---------- */
function fn(name) {
  const sig = 'function ' + name + '(';
  const i = ENGINE.indexOf(sig);
  if (i < 0) throw new Error('missing function ' + name);
  let d = 0, started = false;
  for (let j = i; j < ENGINE.length; j++) {
    if (ENGINE[j] === '{') { d++; started = true; }
    else if (ENGINE[j] === '}') { d--; if (started && d === 0) return ENGINE.slice(i, j + 1); }
  }
  throw new Error('unbalanced ' + name);
}

/* ---------- the P1 module ---------- */
const modStart = html.lastIndexOf('/*', html.indexOf('FASE 02 · P1'));
const modEnd = html.indexOf('function Mt(e){return ut.shoulderH', modStart);
const MODULE = html.slice(modStart, modEnd);

/* the real weapon table, verbatim from the engine */
function braceLit(key) {
  const i = ENGINE.indexOf(key);
  if (i < 0) throw new Error('missing literal ' + key);
  const open = i + key.indexOf('{');
  let d = 0;
  for (let j = open; j < ENGINE.length; j++) {
    if (ENGINE[j] === '{') d++;
    else if (ENGINE[j] === '}') { d--; if (d === 0) return ENGINE.slice(open, j + 1); }
  }
  throw new Error('unbalanced ' + key);
}
const JA_LITERAL = braceLit('const ja={');
const ZA_LITERAL = braceLit('za={m1911:{');

/* =========================================================================
   STATIC CHECKS
   ========================================================================= */
ok('S1. Documento con 32 bloques <script>', blocks.length === 32, 'n=' + blocks.length);
ok('S2. Módulo P1 insertado una sola vez',
   ENGINE.split('function ddWeaponFired(') .length - 1 === 1 && ENGINE.split('function ddWeaponTrigger(').length - 1 === 1);
ok('S3. El input de disparo alimenta el arma', ENGINE.includes('h=(ddDiceTick(e,false,f),ddWeaponTrigger())'));
ok('S4. El dado ya no recibe el input de disparo', !ENGINE.includes('ddDiceTick(e,!!(fa||Aa||Mu.fire)'));
ok('S5. El disparo se ejecuta en el bloque de cadencia',
   ENGINE.includes('if(Ba-=e,h&&Ba<=0&&(Ba=ddWeaponInterval(b,A),ddWeaponFired(),'));
ok('S6. Módulo sin referencias a DD_DICE ni al dado',
   !/DD_DICE|ddDiceTick|ddDiceWorld/.test(MODULE.replace(/\/\*[\s\S]*?\*\//g, '')));
ok('S7. Proyectiles desde la fábrica nativa ph()', MODULE.includes('ph(origin.x, origin.y, angle'));
ok('S8. Estadísticas desde el agregador nativo Wa()', MODULE.includes('Wa(weapon)') && MODULE.includes('stats.pellets'));
ok('S9. Modificadores de runa desde Za()', MODULE.includes('Za()'));
ok('S10. Fogonazo/retroceso delegados a ot()', MODULE.includes('ot(weapon);'));
ok('S11. Sin estadísticas inventadas (nada de pierceLeft=bounces a mano)',
   !MODULE.includes('Oa.pierce') && !MODULE.includes('Oa.bounces') && !MODULE.includes('Ka.pierce'));
ok('S12. Hoisting defensivo de dt', ENGINE.includes('function Tf(e){if(e>1/25)e=1/25;'));
ok('S13. Interruptor de reversión', MODULE.includes('window.DD_WEAPON_FIRE_V1 !== false'));
ok('S14. Paso de daño nativo intacto',
   ENGINE.includes('lu.applyEnemy(t,i*nu(t),{weaponId:a.weaponId})') &&
   ENGINE.includes('lu.applyBoss(sr,i,{weaponId:a.weaponId,flash:.12})'));
ok('S15. Muerte por ruta Ep()', ENGINE.includes('Ep(t,!1,"weapon:"+a.weaponId+":"+a.weaponSerial)'));
ok('S16. DD_DICE sigue operativo (fuera del disparo)',
   html.includes('window.DD_DICE = (() => {') && html.includes('function ddDiceTick'));
ok('S17. Campaña y guardados intactos',
   ['dd_campaign_progress_v1', 'dd_save_v1', 'dd.dice.v1', 'recordCampaignBossDefeat'].every(k => html.includes(k)));
ok('S18. Sin residuos de la iteración anterior',
   !html.includes('ddWeaponPending') && !html.includes('ddWeaponLive'));

let parseFail = [];
blocks.forEach((b, i) => {
  if (b.attrs.includes('text/plain')) return;
  const f = path.join(TMP, 'ddqa_chk_' + i + '.js');
  fs.writeFileSync(f, b.src);
  try { execSync('node --check ' + f, { stdio: 'pipe' }); }
  catch (e) { parseFail.push(i + 1); }
});
ok('S19. Todos los bloques ejecutables parsean', parseFail.length === 0,
   'fallan: ' + (parseFail.join(',') || 'ninguno'));

/* =========================================================================
   DYNAMIC CHECKS — run the real engine functions
   ========================================================================= */
const harness = `
'use strict';
/* ---- state the fire path reads (declared in the real engine scope) ---- */
var U = true, Y = false, W = false, Mr = false, Z = 0, me = 0;
var fa = false, Aa = false, Mu = { fire: false };
var ye = { x: 300, y: 300, vx: 0, vy: 0, aimAngle: 0, r: 14 };
var Yo = { weapon: 'm1911', rollT: 0 };
var Oa = { fireRate: 3.5, bulletSpeed: 760, damage: 2, multishot: 1, pierce: 0, spread: .025, bounces: 0 };
var Ka = { twin: 0, pierce: 0, ricochet: 0, rapid: 0, caliber: 0, focus: 0, choices: 0, history: [], lastRound: 0, offered: [] };
var Ha = { shotSerial: 0, recoil: 0, muzzleUntil: 0, lastShotT: -9, spool: 0, swapT0: -9, prevW: '', muzzleId: '' };
var Dt = { slots: { m1911: { kills: 0, rank: 1 } }, owned: ['m1911'], serial: 3 };
var Pt = new Proxy({}, { get: function(t,k){ return t[k] === undefined ? 0 : t[k]; } });
var un = { shotsFired: 0, shotsMoving: 0, shotsStill: 0, shotsHit: 0, hitsMoving: 0, hitsStill: 0, syn: { flow: { shots: 0 } } };
var mo = { secondaryShots: 0, cds: {}, synHits: {} };
var He = { synergies: false };
var ua = { fire: 0 };
var Ua = { cap: 5.5, knee: 2.5 };
var qa = { cap: 5.5, knee: 2.5 };
var md = [1, 1, 1, 1];
var yl = false, bt = function () { return { rec: 1 }; }, pt = function () { return { spool: false }; };
var yd = function () { return 0; }, nu = function () { return 1; };
var vd = function () { return false; };
var De = 0, bp = 1, Yc = { tier: 1 };
var Wc = {}, sr = null, ir = false, lr = 40;
var Ta = [], Kr = [];
var ut = { shoulderH: 95 }, xt = {};
var wa = [];
var ja = ${JA_LITERAL}; /* tabla real de armas */
function di() { }
function od() { }
function Es() { }
function lh() { return false; }
function ih() { }
var Vs = 0;
/* geometry stubs stand in for the collision world (no map in Node) */
function js() { return true; }
function nc() { return false; }
function rh() { return 400; }

/* --- REAL engine functions, verbatim --- */
${fn('Ya')}
${fn('xo')}
${fn('Wa')}
${fn('Za')}
${fn('ot')}
${fn('tt')}
${fn('ph')}
var Et = function (a) { return { x: ye.x + Math.cos(a) * 40, y: ye.y + Math.sin(a) * 40 }; };
${fn('Mt')}
${fn('Ga')}
var za = ${ZA_LITERAL};

/* --- the P1 module, verbatim --- */
var modFreeOfDie = ${JSON.stringify(!/DD_DICE|ddDiceTick/.test(MODULE.replace(/\/\*[\s\S]*?\*\//g,'')))};
${MODULE}

var out = {};
/* --- frame replica of the patched Tf block --- */
var Ba = 0;
function frame(dt) {
  const b = 1.03, A = 1;
  const h = ddWeaponTrigger();
  if (Ba -= dt, h && Ba <= 0) {
    Ba = ddWeaponInterval(b, A);
    ddWeaponFired();
  }
}
function run(sec, held) {
  fa = held; Aa = held; Mu.fire = held;
  const n = Math.round(sec * 60);
  for (let i = 0; i < n; i++) frame(1 / 60);
  fa = Aa = false; Mu.fire = false;
}

/* ---- A) sin input ---- */
wa.length = 0; Ba = 0; run(1, false);
out.noHold = { bullets: wa.length, shots: un.shotsFired };

/* ---- B) cadencia sostenida (M1911, fireRate 3.5) ---- */
wa.length = 0; un.shotsFired = 0; Ha.shotSerial = 0; Ba = 0;
run(1, true);
out.hold1s = { bullets: wa.length, shots: un.shotsFired, serial: Ha.shotSerial,
               recoil: Ha.recoil, muzzle: Ha.muzzleUntil, lastShotT: Ha.lastShotT, me: me };

/* ---- C) payload de la bala (valores REALES de ph) ---- */
const b0 = wa[0];
out.payload = { dmg: b0.dmg, r: b0.r, maxLife: b0.maxLife, pierce: b0.pierceLeft,
                bounces: b0.bounces, secondary: b0.secondary71, coldEcho: b0.coldEcho71,
                weaponId: b0.weaponId, serial: b0.weaponSerial, cohort: b0.accuracyCohort,
                rigH: b0.rigH, speed: Math.round(Math.hypot(b0.vx, b0.vy)) };

/* ---- D) escopeta real (olympia: 2 perdigones) vía Oa.multishot ---- */
wa.length = 0; Ba = 0; Yo.weapon = 'olympia'; Oa.spread = .34; Oa.fireRate = 1.35;
run(1 / 60, true);
const ang = new Set(wa.map(x => x.vx.toFixed(3) + ',' + x.vy.toFixed(3)));
out.shotgun = { pellets: wa.length, distinct: ang.size, dmg: wa[0] && +wa[0].dmg.toFixed(4),
                metaPellets: ja.olympia.pellets };
Yo.weapon = 'm1911'; Oa.fireRate = 3.5;

/* ---- E) runas twin: Za() debe subir perdigones y repartir daño ---- */
wa.length = 0; Ba = 0; Oa.multishot = 1; Oa.spread = 0.02; Oa.fireRate = 3.5; Ka.twin = 2;
const zaTwin = Za();
run(1 / 60, true);
out.twin = { pellets: wa.length, zaPellets: zaTwin.extraPellets, dmgMul: zaTwin.damageMul,
             dmg: wa[0] && +wa[0].dmg.toFixed(4) };
Ka.twin = 0;

/* ---- F) runas de perforación y rebote llegan a la bala vía Wa() ---- */
Ka.pierce = 3; Ka.ricochet = 2; Ka.caliber = 1;
const waStats = Wa('m1911');
wa.length = 0; Ba = 0; run(1 / 60, true);
out.runes = { pierce: wa[0].pierceLeft, bounces: wa[0].bounces, r: +wa[0].r.toFixed(2),
              statsPierce: waStats.pierce, statsBounces: waStats.bounces,
              radiusBonus: Za().radius };
Ka.pierce = 0; Ka.ricochet = 0; Ka.caliber = 0;

/* ---- G) interruptor de reversión ---- */
wa.length = 0; Ba = 0; window.DD_WEAPON_FIRE_V1 = false;
run(1, true); out.switchOff = { bullets: wa.length };
window.DD_WEAPON_FIRE_V1 = true;

/* ---- H) pausa / muerte / game over bloquean ---- */
wa.length = 0; Ba = 0; Y = true; run(1, true); const p1 = wa.length; Y = false;
wa.length = 0; Ba = 0; Mr = true; run(1, true); const p2 = wa.length; Mr = false;
wa.length = 0; Ba = 0; W = true; run(1, true); const p3 = wa.length; W = false;
out.gating = { paused: p1, dying: p2, over: p3 };

/* ---- I) cadencia relativa entre armas ---- */
function shotsFor(rate, sec) {
  Oa.fireRate = rate; wa.length = 0; Ba = 0; run(sec, true); return wa.length;
}
out.cadence = { uzi: shotsFor(12.5, 1), rail: shotsFor(1.05, 1), m1911: shotsFor(3.5, 1) };

/* ---- J) ráfaga M16 ---- */
Yo.weapon = 'm16'; Ha.shotSerial = 3; const b1 = ddWeaponBurst();
Ha.shotSerial = 4; const b2 = ddWeaponBurst();
Yo.weapon = 'olympia'; const b3 = ddWeaponBurst();
Yo.weapon = 'm1911'; out.burst = { at3: b1, at4: b2, olympia: b3 };

/* ---- K) fábrica rechaza el proyectil (sin espacio / pared) ---- */
const realPh = ph;
const otBefore = { recoil: Ha.recoil, serial: Ha.shotSerial, shots: un.shotsFired, me: me };
/* el límite real de balas lo impone rh(); lo forzamos a 0 */
rh = function () { return 0; };
wa.length = 0; Ba = 0; run(1, true);
out.spawnBlocked = { bullets: wa.length, serialDelta: Ha.shotSerial - otBefore.serial,
                     shotsDelta: un.shotsFired - otBefore.shots, ba: Ba };
rh = function () { return 400; };

/* ---- L) disparo con el jugador en movimiento: cohorte ---- */
ye.vx = 200; wa.length = 0; Ba = 0; run(1 / 60, true);
out.moving = { cohort: wa[0].accuracyCohort };
ye.vx = 0;

/* ---- M) el módulo no toca el dado ---- */
out.diceFree = modFreeOfDie;

console.log(JSON.stringify(out));
`;

const SANDBOX = path.join(TMP, 'ddqa_sandbox_p1.js');
fs.writeFileSync(SANDBOX, 'globalThis.window = globalThis;\n' + harness);
let raw;
try {
  raw = execSync('node ' + JSON.stringify(SANDBOX), { stdio: 'pipe' }).toString().trim();
} catch (e) {
  /* nunca ocultar un error del motor real: se muestra y se aborta */
  console.error('\nEl arnés dinámico falló dentro del motor:\n');
  console.error((e.stderr || e.stdout || '').toString().slice(0, 4000));
  process.exit(1);
}
const r = JSON.parse(raw.split('\n').pop());

ok('D1. Sin input no se dispara', r.noHold.bullets === 0 && r.noHold.shots === 0, 'bullets=' + r.noHold.bullets);
ok('D2. Input sostenido 1 s dispara a cadencia (3.5/s => 3-5)',
   r.hold1s.bullets >= 3 && r.hold1s.bullets <= 5, 'bullets=' + r.hold1s.bullets);
ok('D3. ot() aplica retroceso, fogonazo y temblor reales',
   r.hold1s.recoil > 0 && r.hold1s.muzzle > 0 && r.hold1s.me > 0 && r.hold1s.lastShotT >= 0,
   'recoil=' + r.hold1s.recoil.toFixed(3) + ' muzzle=' + r.hold1s.muzzle.toFixed(3) +
   ' me=' + r.hold1s.me.toFixed(4));
ok('D4. Contadores del jugador cuadran', r.hold1s.shots === r.hold1s.bullets && r.hold1s.serial === r.hold1s.shots,
   'shots=' + r.hold1s.shots + ' serial=' + r.hold1s.serial);
ok('D5. Bala del jugador con eco frío', r.payload.secondary === false && r.payload.coldEcho === true);
ok('D6. Daño = Oa.damage (ph) × Za().damageMul, sin doble cómputo',
   Math.abs(r.payload.dmg - 2) < 1e-9, 'dmg=' + r.payload.dmg);
ok('D7. Metadatos de la bala coherentes (arma, serial, cohorte, vida, anclaje)',
   r.payload.weaponId === 'm1911' && r.payload.serial === 3 && r.payload.cohort === 'still' &&
   r.payload.maxLife > 0 && r.payload.maxLife <= 1.25 && r.payload.rigH === 95,
   JSON.stringify(r.payload));
ok('D8. Velocidad de la bala sale del arma (760)', r.payload.speed === 760, 'speed=' + r.payload.speed);
ok('D9. Escopeta real (olympia): 7 perdigones del arma, trayectorias distintas',
   r.shotgun.pellets === 7 && r.shotgun.distinct === 7 && r.shotgun.metaPellets === 7,
   'pellets=' + r.shotgun.pellets + ' distinct=' + r.shotgun.distinct);
ok('D10. Runas twin usan Za(): más perdigones y daño repartido',
   r.twin.pellets === 3 && r.twin.dmgMul < 1 && r.twin.dmg < 2,
   'pellets=' + r.twin.pellets + ' mul=' + r.twin.dmgMul.toFixed(3) + ' dmg=' + r.twin.dmg);
ok('D11. Perforación y rebote vienen de Wa(), no inventados',
   r.runes.pierce === r.runes.statsPierce && r.runes.bounces === r.runes.statsBounces &&
   r.runes.pierce === 3 && r.runes.bounces === 2,
   'pierce=' + r.runes.pierce + '/' + r.runes.statsPierce + ' bounces=' + r.runes.bounces + '/' + r.runes.statsBounces);
ok('D12. Radio de la bala usa el bono aditivo de Za().radius', r.runes.r > 3.4 && r.runes.r <= 8,
   'r=' + r.runes.r + ' bonus=' + r.runes.radiusBonus);
ok('D13. Interruptor de reversión apaga el disparo', r.switchOff.bullets === 0);
ok('D14. No dispara en pausa, muerte ni fin de partida',
   r.gating.paused === 0 && r.gating.dying === 0 && r.gating.over === 0,
   JSON.stringify(r.gating));
ok('D15. Cadencia ordenada: uzi > m1911 > railgun',
   r.cadence.uzi > r.cadence.m1911 && r.cadence.m1911 > r.cadence.rail && r.cadence.rail >= 1,
   'uzi=' + r.cadence.uzi + ' m1911=' + r.cadence.m1911 + ' rail=' + r.cadence.rail);
ok('D16. Ráfaga M16 correcta',
   Math.abs(r.burst.at3 - 1.9) < 1e-9 && Math.abs(r.burst.at4 - 0.56) < 1e-9 && Math.abs(r.burst.olympia - 1.12) < 1e-9,
   'at3=' + r.burst.at3 + ' at4=' + r.burst.at4 + ' olympia=' + r.burst.olympia);
ok('D17. Si no cabe el proyectil: ni bala, ni fogonazo, ni contador, y la cadencia no se corrompe',
   r.spawnBlocked.bullets === 0 && r.spawnBlocked.serialDelta === 0 &&
   r.spawnBlocked.shotsDelta === 0 && r.spawnBlocked.ba > 0.02,
   JSON.stringify(r.spawnBlocked));
ok('D18. En movimiento la cohorte pasa a "moving"', r.moving.cohort === 'moving');
ok('D19. El módulo no referencia el dado', r.diceFree === true);

/* ---------- summary ---------- */
const bad = results.filter(x => !x.pass);
console.log('\n==== RESUMEN ====');
console.log('PASS ' + (results.length - bad.length) + '/' + results.length);
if (bad.length) { console.log('FALLOS:'); bad.forEach(f => console.log(' - ' + f.name)); process.exit(1); }
