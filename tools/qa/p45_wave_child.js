/* ===========================================================================
   FASE 04 · P4.5 — HIJO DE MEDIDA POR OLEADA

   Motivo (comprobado a mano, no supuesto): dentro de UN proceso sólo la
   PRIMERA ronda asignada con `setNight` se mide de forma fiable.
     · La primera llamada `setNight(6)` deja `toSpawn = 33` y genera 500
       fotogramas sin problema.
     · Cualquier llamada posterior —`setNight(6)` otra vez o
       `completeNight()`— deja la sala con oleada abierta pero SIN candidatos
       a rol a distancia en la ventana: medido, 2.ª oleada con 13/18/21
       cuerpos y 0 `speaker` en TODAS las semillas probadas (1–10).
   Además, a partir de ~700 pasos aparece el minijefe y la población deja de
   ser reproducible (21, 26 y 29 cuerpos al mismo paso con la misma semilla),
   así que la ventana buena está por debajo de 500 pasos.

   De ahí que cada oleada se mida en su PROPIO proceso con el motor recién
   cargado, igual que hace `p42_t10_child.js` con T10. El padre lanza este
   archivo dos veces y compara los dos JSON.

   Entrada (argv): --ronda=N --semilla=S --ventana=F [--recambio=R] [--regla=0|1]
   Salida: una línea `@@P45@@{json}@@FIN@@` y nada más que importe.
   =========================================================================== */
'use strict';

const arg = (n, d) => {
  const m = process.argv.find(a => a.startsWith('--' + n + '='));
  return m === undefined ? d : m.split('=')[1];
};

const RONDA = Number(arg('ronda', 6));
const SEMILLA = Number(arg('semilla', 7)) >>> 0;
const VENTANA = Number(arg('ventana', 500));
const RECAMBIO = Number(arg('recambio', 0));
const REGLA = arg('regla', '1') !== '0';
const ARQ = arg('arq', '1') !== '0';
/* Sólo cuando se pide: alarga el proceso porque después de medir la oleada se
   abre otra para comprobar el reinicio del cupo. */
const SEMILLA_CUPO = arg('cupo', '0') !== '0';

/* La semilla se instala ANTES de cargar el motor (el arnés carga el HTML en el
   `require`). */
let _s = SEMILLA;
Math.random = function () {
  _s = (Math.imul(_s, 1664525) + 1013904223) >>> 0;
  return _s / 4294967296;
};

const H = require('./p41_harness.js');
const { B, probe } = H;
const W = H.win;
const D = W.DMO.debug;

W.P45_SHOOTER_ENABLED = REGLA;
/* El arnés APAGA la sustitución de arquetipos de P4.1 al cargar
   (`p41_harness.js`, linea con `win.DD_P41_ARCHETYPES = false`). Ese apagado
   existe para que las suites de P4.1 midan el comportamiento del arquetipo y no
   el sorteo. Aquí hay que medir justo el sorteo, que es donde vive la regla, así
   que se vuelve a encender. Sin esto, la medida de P4.5 sería 0 tiradores por
   construcción y la matriz pasaría "porque no había nada que medir". */
W.DD_P41_ARCHETYPES = ARQ;
W.P45_SHOOTER_ENABLED = REGLA;

/* Vivos y presentes en el array del motor: `killAllEnemies` deja cadáveres
   marcados en `Ta` y contarlos inflaría la cuenta. */
function cuerpos() {
  const p = probe();
  return ((p && p.enemies) || []).filter(e => e && e.hp > 0);
}

/* Identidad = índice + tipo mientras el cuerpo vive. La posición no sirve (los
   cuerpos se mueven cada fotograma) y el índice solo tampoco (se recicla al
   morir). Con las dos cosas, la cuenta cuadra con el contador del motor. */
function clave(e) { return e.i + '|' + e.type; }

/* Dos partidas desechables antes de medir:
   · la primera deja el motor "caliente" (la carga de sala no ha corrido en el
     arranque en frío y cambia la primera oleada); medido, la corrida 1 daba 15
     `speaker` y las siguientes 10;
   · cerrar con `debugEndRun` es obligatorio porque `debugNewRun` sólo actúa si
     no hay partida viva, y el estado de la anterior se filtraba (medido: 13 /
     6 / 19 nacimientos con la misma semilla; con cierre, idénticos).
   Nada de esto entra en la medida: las dos partidas se tiran. */
B.debugNewRun();
B.debugInvuln(true);
D.tick(1 / 60, 600);
try { B.debugEndRun(false); } catch (e) {}

_s = SEMILLA;
B.debugNewRun();
B.debugInvuln(true);
D.seed(SEMILLA);                 /* el director tiene su propio generador */
D.setNight(RONDA);
D.forceWave('standard');         /* modo estándar: los modos rush/armored/
                                    onslaught piden tipo explícito y por
                                    contrato de P4.1 no admiten sustitución */
D.tick(1 / 60, 1);

const w0 = W.DMO.explore77.state().wave;
const modo = D.state().waveMode;
const ronda = W.DMO.read().round;

const viv = new Set();
const nac = {};
let primerShooter = null;
/* Total de tiradores nacidos en la ventana. Se publica aparte de `nac.shooter`
   porque el tope es por OLEADA: con recambio, matar libera el tope de población
   y pueden nacer varios, y eso no es un fallo. Lo que no puede pasar es que
   nazcan más de uno SIN recambio (nadie muere, nadie libera hueco). */
let shootersNacidos = 0;
for (let i = 0; i < VENTANA; i++) {
  D.tick(1 / 60, 1);
  if (RECAMBIO && i % RECAMBIO === 0 && i) B.killAllEnemies();
  const ahora = new Set();
  for (const e of cuerpos()) {
    const k = clave(e);
    ahora.add(k);
    if (!viv.has(k)) {
      viv.add(k);
      nac[e.type] = (nac[e.type] || 0) + 1;
      if (e.type === 'shooter') shootersNacidos++;
      if (e.type === 'shooter' && !primerShooter) {
        primerShooter = { i: e.i, r: e.r, hp: e.hp, st: e.st };
      }
    }
  }
  for (const k of [...viv]) if (!ahora.has(k)) viv.delete(k);
}

/* --- Comprobación del REINICIO del cupo entre oleadas -------------------
   Aquí, dentro de este proceso limpio, es donde se puede medir: se abre otra
   oleada de verdad y el cupo tiene que volver a cero en ese mismo instante.
   En el proceso de la matriz NO vale: llega con estado acumulado de las
   pruebas anteriores y nunca ve disparar la regla (medido: cupo 0 en ambos
   lados, que es un falso verde). */
let reinicio = null;
if (SEMILLA_CUPO) {
  for (let i = 0; i < VENTANA && (probe().shooterWave || 0) === 0; i++) {
    D.tick(1 / 60, 1);
    if (RECAMBIO && i % RECAMBIO === 0 && i) B.killAllEnemies();
  }
  const antes = probe().shooterWave || 0;
  B.killAllEnemies();
  D.tick(1 / 60, 30);
  D.advanceRound();
  reinicio = { rondaAntes: ronda, rondaDespues: D.state().round, cupoAntes: antes,
               cupoDespues: probe().shooterWave };
}

const p = probe();
const salida = {
  reinicio,
  ronda, semilla: SEMILLA, ventana: VENTANA, recambio: RECAMBIO, regla: REGLA,
  modo, toSpawn: w0.toSpawn,
  nacidos: nac,
  total: Object.keys(nac).reduce((a, k) => a + nac[k], 0),
  shooter: nac.shooter || 0,
  shootersNacidos,
  speaker: nac.speaker || 0,
  charger: nac.charger || 0,
  bastion: nac.bastion || 0,
  primerShooter,
  /* Estado que la regla añade, leído del motor (null si la regla no existe). */
  shooterWave: p && Object.prototype.hasOwnProperty.call(p, 'shooterWave') ? p.shooterWave : null,
  archEnabled: W.DD_P41_ARCHETYPES !== false,
  enabled: W.P45_SHOOTER_ENABLED !== false
};

console.log('@@P45@@' + JSON.stringify(salida) + '@@FIN@@');
process.exit(0);
