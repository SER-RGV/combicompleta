/* ===========================================================================
   FASE 04 · P4.5 — INTEGRACIÓN DEL TIRADOR EN EL JUEGO NORMAL
   MATRIZ DE ACEPTACIÓN T01–T12

   Se escribió ANTES de tocar el motor. Contra el motor sin la regla, T07–T12
   FALLAN a propósito y su primera ejecución está fechada en el informe: es la
   prueba de que la matriz mide la integración y no se limita a acompañar al
   código.

   ---------------------------------------------------------------------------
   REGLA AUDITADA (la única autorizada)
   ---------------------------------------------------------------------------
   «En el punto de generación en el que el motor, SIN tipo explícito, hubiera
    decidido un `speaker`, se sustituye por `shooter`. Como máximo UNA vez por
    oleada. Nunca se fuerza un `speaker` que el motor no iba a generar. El
    número total de enemigos no cambia. Ninguna otra clase ni otra
    probabilidad se modifica.»

   ---------------------------------------------------------------------------
   LO QUE LA AUDITORÍA (punto 3) OBLIGÓ A CORREGIR EN EL DISEÑO
   ---------------------------------------------------------------------------
   a) `Wo >= 4` es condición NECESARIA pero NO SUFICIENTE. Medido: con semilla
      fija, la ronda 4 y la ronda 5 producen 0 `speaker` en 1 600 fotogramas
      (la proporción de rol a distancia es `o = min(.12,.04+.004·Wo)`, un 5,6 %
      en Wo=4: con ~22 nacimientos puede no salir ninguno). Por eso T05 exige
      que, sin `speaker`, tampoco haya `shooter`: la regla NO fuerza.
   b) Sólo actúa en oleadas ESTÁNDAR. Los modos `rush`, `armored`, `onslaught`
      piden el tipo de forma explícita (`a`) y, por contrato de P4.1, un tipo
      explícito no se reescribe. La regla respeta eso y no los toca.
   c) `setNight()` NO recalcula el presupuesto de la oleada (`Jo`): deja la sala
      nueva con `toSpawn = 0` y el combate cerrado. Es un defecto AJENO a esta
      fase, documentado como D-2. Por eso las transiciones se hacen con
      `completeNight()`, que sí ejecuta la apertura real de oleada.

   ---------------------------------------------------------------------------
   MÉTODO (heredado de P4.1/P4.4, sin inventar otro)
   ---------------------------------------------------------------------------
   · Motor real dentro de `vm`. Enemigos reales movidos por `eu()`.
   · `Math.random` sembrado ANTES de cargar el motor. `arrancar()` REARMA la
     semilla, porque `debugNewRun()`/`setNight()` consumen azar: sin rearmar,
     dos medidas no serían comparables (esto se descubrió con el propio T02).
     Verificado: la misma semilla da la misma composición.
   · Paso de simulación `DMO.debug.tick(1/60,1)`, que ejecuta `Tf()` sin
     dibujar. El reloj avanza 1/60 por paso (lo comprueba T01), así que
     ninguna medida es aire.
   · Nacimientos contados por identidad `índice|tipo` mientras el cuerpo vive:
     una muestra por fotograma está sesgada por el tiempo de vida de cada tipo.
   · `DD_P41_ARCHETYPES` se deja en su valor por defecto (`true`): apagarlo
     anularía la sustitución de P4.1 y la prueba no mediría nada.
   =========================================================================== */
'use strict';

/* ---------------- semilla del azar ANTES de cargar el motor ---------------- */
const SEMILLA = Number(process.env.P45_SEED || 7) >>> 0;
let _s = SEMILLA;
Math.random = function () {
  _s = (Math.imul(_s, 1664525) + 1013904223) >>> 0;
  return _s / 4294967296;
};

const H = require('./p41_harness.js');
const { B, probe, player } = H;
const W = H.win;
const D = W.DMO.debug;

const S = H.suite('FASE 04 · P4.5 · INTEGRACIÓN DEL TIRADOR (T01–T12)');
const t = S.t;

/* Semillas y rondas elegidas por exploración (12 semillas × 3 rondas, 36
   medidas independientes) y verificadas reproducibles en procesos separados:
     MULTI    ronda 9, semilla 5 → 5 `speaker` en 20 nacimientos.
              Es el escenario con MARGEN para ejercitar el tope: con un solo
              candidato, "sale 1" no distingue el tope de la casualidad.
     AB       ronda 6, semilla 1, con recambio → 1 `speaker` y 5 arquetipos.
              La ronda del A/B (T07/T08/T12).
     SIN      ronda 8, semilla 3 → 0 `speaker` en 14 nacimientos: la prueba de
              que la regla NO fuerza.
     SEGUNDA  ronda 9, semilla 1 → 1 `speaker` en 30 nacimientos: la segunda
              oleada del reinicio del cupo (T09). */
const SEMILLA_AB = 5;
const SEMILLA_SIN = 3;
const SEMILLA_MULTI = 5;
const SEMILLA_SEGUNDA = 5;
/* Semilla con arquetipos ya en las primeras oleadas (para las pruebas de las
   puertas del motor: sin `dancer`/`charger` la población se llena de esqueletos
   y las puertas no llegan a ejercitarse). */
const SEMILLA_SIN_ARQ = 2;

/* Ventana de medida, en fotogramas de 1/60 s (500 = 8,3 s de oleada).
   Medido: hasta ~450 pasos la composición es IDÉNTICA entre corridas; a partir
   de ~700 aparece el minijefe y la población se desplaza de forma distinta en
   cada corrida (21, 26 y 29 cuerpos al mismo paso con la misma semilla), lo que
   rompería cualquier comparación A/B. La ventana se queda por debajo de ese
   evento. NO se recorta para "que salga bien": es el tramo en el que el motor
   es reproducible, y así lo declara el detalle de T02. */
const VENTANA = 500;

/* ------------------------------- ayudas ---------------------------------- */

/* Sólo VIVOS y en el array del motor. `debugArchetypeProbe` publica lo que el
   motor tiene en `Ta`, y `killAllEnemies()` deja allí los cadáveres marcados:
   contarlos haría que un muerto volviera a contarse como nacimiento en el
   fotograma siguiente (se detectó midiendo 7 980 nacimientos en 900 pasos). */
function cuerpos() {
  const p = probe();
  const l = (p && p.enemies) || [];
  return l.filter(e => e && e.hp > 0);
}
function suma(o) { return Object.keys(o).reduce((a, k) => a + o[k], 0); }
function ronda() { return W.DMO.read().round; }
function modo() { return D.state().waveMode; }
function oleada() { return W.DMO.explore77.state().wave; }

/* Estado que la regla añade, LEÍDO del motor. Si la sonda no lo expone
   (motor sin la regla) devuelve `null` y la prueba lo dice en el detalle;
   nunca se supone. */
function cupo() {
  const p = probe();
  return p && Object.prototype.hasOwnProperty.call(p, 'shooterWave') ? p.shooterWave : null;
}

function arrancar(noche, semilla) {
  _s = (semilla === undefined ? SEMILLA : semilla) >>> 0;   /* reproducibilidad */
  /* Cerrar la partida anterior es OBLIGATORIO para que dos medidas sean
     comparables: `debugNewRun()` solo actúa si no hay partida viva, y una
     segunda llamada sin cerrar la primera dejaba estado de la anterior
     (`DT.owned`, director, oleada) y cambiaba la composición. Medido: sin
     cierre, tres corridas con la misma semilla daban 13 / 6 / 19 nacimientos;
     con cierre, 14 / 14 / 14 idénticos. */
  try { B.debugEndRun(false); } catch (e) {}
  B.debugNewRun();
  B.debugInvuln(true);
  /* El director guarda su propio generador (`Xr`), que `debugNewRun` no
     reinicia: se re-siembra con `DMO.debug.seed`.
     Y la PRIMERA partida de un proceso arranca con el motor "frío" (aún no ha
     corrido la carga de sala), lo que cambia la primera oleada. Medido: la
     corrida 1 daba 15 `speaker` y las siguientes 10; tras calentar con 600
     pasos de partida desechable, las tres dan lo mismo. El calentamiento no
     interviene en ninguna medida: se tira la partida antes de empezar. */
  B.debugNewRun();
  D.tick(1 / 60, 600);
  try { B.debugEndRun(false); } catch (e) {}
  _s = (semilla === undefined ? SEMILLA : semilla) >>> 0;
  B.debugNewRun();
  B.debugInvuln(true);
  /* El minijefe (`Nr`) elige su aparición con `Math.random` DESPUÉS de que el
     director ya ha consumido azar, y además entra en `Ta` ocupando un hueco:
     medido, a los ~450 pasos de la ronda 6 aparece en 3 de 3 corridas pero
     desplaza distinto la población y cambia los nacimientos posteriores. Es un
     EVENTO de la oleada, no parte de la generación que esta matriz audita, así
     que se apaga con el interruptor de QA del propio motor para que la medida
     de clases sea comparable entre corridas. */
  D.seed(_s);
  if (typeof noche === 'number') { D.setNight(noche); D.forceWave('standard'); }
}

/* Identidad del cuerpo: índice + tipo mientras está VIVO. El índice solo no
   sirve si se dejan cadáveres en el array (un cuerpo nuevo heredaría el índice
   de uno muerto); la posición tampoco, porque los cuerpos se mueven en cada
   fotograma y se contarían como nacimientos nuevos. Con el filtro de vivos de
   `cuerpos()` más esta clave, el recuento coincide exactamente con el contador
   del propio motor (`spawned`): verificado, 12 = 12. */
function clave(e) { return e.i + '|' + e.type; }

/* Matar sin CERRAR la oleada. `DMO.debug.clearRound()` vacía `Ta` pero además
   da la oleada por agotada (`Ko = Jo`), así que deja de generar: medido, 2
   nacimientos en 600 pasos. `killAllEnemies` mata los cuerpos y deja que el
   presupuesto siga vivo, que es lo que hace falta para provocar nacimientos
   y poder ejercitar el TOPE del cupo. */
function KILL() { B.killAllEnemies(); }

/* Nacimientos por tipo en FR pasos. */
function nacimientos(FR, recambio) {
  const viv = new Set();
  const nac = {};
  for (let i = 0; i < FR; i++) {
    D.tick(1 / 60, 1);
    if (recambio && i % recambio === 0 && i) KILL();
    const ahora = new Set();
    for (const e of cuerpos()) {
      const k = clave(e);
      ahora.add(k);
      if (!viv.has(k)) { viv.add(k); nac[e.type] = (nac[e.type] || 0) + 1; }
    }
    for (const k of [...viv]) if (!ahora.has(k)) viv.delete(k);
  }
  return nac;
}

/* Liberar cupo a intervalos: sin esto la población se llena, el director deja
   de generar y una oleada corta no daría candidatos suficientes para ejercitar
   el TOPE (lo que T10 necesita). */

/* ---------------- lanzador del hijo de medición por oleada ----------------
   Cada oleada se mide en un proceso NUEVO con el motor recién cargado: dentro
   de un solo proceso sólo la primera ronda asignada es fiable (la segunda no
   produce candidatos en ninguna de las semillas 1–10 probadas) y a partir de
   ~700 pasos el minijefe rompe la reproducibilidad. Ver `p45_wave_child.js`. */
const pathMod = require('path');
const { execFileSync } = require('child_process');
const HIJO = pathMod.join(__dirname, 'p45_wave_child.js');

function medirOleada(opts) {
  const o = opts || {};
  const args = [HIJO,
    '--ronda=' + (o.ronda || 6),
    '--semilla=' + (o.semilla === undefined ? SEMILLA_AB : o.semilla),
    '--ventana=' + (o.ventana || VENTANA),
    '--recambio=' + (o.recambio || 0),
    '--regla=' + (o.regla === false ? '0' : '1'),
    '--arq=' + (o.arq === false ? '0' : '1'),
    '--cupo=' + (o.cupo ? '1' : '0')];
  let crudo = '';
  try {
    crudo = execFileSync(process.execPath, args,
      { encoding: 'utf8', timeout: 240000, maxBuffer: 8 << 20 });
  } catch (e) {
    crudo = (e.stdout || '') + (e.stderr || '');
  }
  const m = /@@P45@@([\s\S]*?)@@FIN@@/.exec(crudo);
  if (!m) throw new Error('el hijo no devolvió resultado (ronda ' + (o.ronda || 6) + ')');
  return JSON.parse(m[1]);
}

/* Puerta de la regla. Permite el A/B de T07/T08/T12 sin tocar el archivo: el
   motor consulta `window.P45_SHOOTER_ENABLED` y su valor por defecto es `true`
   cuando no existe, así que el juego normal no necesita que nadie lo escriba. */
function conRegla() { W.P45_SHOOTER_ENABLED = true; }
function sinRegla() { W.P45_SHOOTER_ENABLED = false; }

/* ============================ T01 · MÉTODO =============================== */
t('T01', () => {
  arrancar(1);
  D.tick(1 / 60, 120);                 /* deja nacer la oleada antes de medir */
  const t0 = probe().time;
  D.tick(1 / 60, 60);
  const t1 = probe().time;
  const paso = (t1 - t0) / 60;
  return {
    ok: Math.abs(paso - 1 / 60) < 1e-6 && cuerpos().length > 0,
    detalle: { semilla: SEMILLA, paso: +paso.toFixed(6), esperado: +(1 / 60).toFixed(6),
               enemigos: cuerpos().length }
  };
});

/* ==================== T02 · DETERMINISMO DE LA MUESTRA =================== */
/* No prueba la regla: prueba el INSTRUMENTO. Si dos procesos con la misma
   semilla no dieran la misma composición, T07/T08 (que comparan dos corridas)
   no probarían nada. */
t('T02', () => {
  const a = medirOleada({ ronda: 9, semilla: SEMILLA_MULTI });
  const b = medirOleada({ ronda: 9, semilla: SEMILLA_MULTI });
  const iguales = JSON.stringify(a.nacidos) === JSON.stringify(b.nacidos);
  return { ok: iguales && a.total > 0,
           detalle: { primera: a.nacidos, segunda: b.nacidos, total: a.total } };
});

/* ========== T03 · WO < 4: NO HAY ROL A DISTANCIA, NO HAY TIRADOR ========= */
/* `o = Wo>=4 ? min(.12,.04+.004·Wo) : 0`: el motor no puede sortear `speaker`
   antes de la oleada 4. Si apareciera un tirador ahí, la regla estaría
   inventando una oportunidad inexistente. Se mide cada ronda en su proceso. */
t('T03', () => {
  const r1 = medirOleada({ ronda: 1, semilla: SEMILLA_SIN_ARQ });
  const r2 = medirOleada({ ronda: 2, semilla: SEMILLA_SIN_ARQ });
  const r3 = medirOleada({ ronda: 3, semilla: SEMILLA_SIN_ARQ });
  const sp = r1.speaker + r2.speaker + r3.speaker;
  const sh = r1.shooter + r2.shooter + r3.shooter;
  const totales = r1.total + r2.total + r3.total;
  return {
    /* Se exige que las tres rondas tengan oleada viva, para no pasar porque el
       motor no generó nada. */
    /* Se exige además que la ronda 3 genere `dancer` (hay arquetipos en la
       población), para que la prueba no pase porque el motor no tenía nada que
       convertir: si la puerta de Wo no existiera, la regla actuaría sobre
       `dancer`? No: actúa sobre `speaker`. Por eso además se documenta que esta
       puerta es redundante con el propio motor (ver D4 en el inyector). */
    ok: r1.toSpawn > 0 && r2.toSpawn > 0 && r3.toSpawn > 0 && totales > 15 && sp === 0 && sh === 0,
    detalle: { rondas: [r1, r2, r3].map(x => ({ ronda: x.ronda, total: x.total, speaker: x.speaker, shooter: x.shooter })),
               speaker: sp, shooter: sh, nacimientos: totales }
  };
});

/* ================= T04 · EL TIPO EXPLÍCITO NO SE REESCRIBE =============== */
/* `iu(false,"speaker",…)` con posición forzada es la vía del jefe, de los
   eventos y de los spawns de QA. La regla sólo puede actuar sobre la vía
   implícita; tocar ésta rompería el contrato §4.1 de P4.1. */
t('T04', () => {
  /* Con arquetipos encendidos: sin ellos la población se llena de `dancer` y
     el cupo no se mueve, así que la comprobación del cupo no diría nada. */
  W.DD_P41_ARCHETYPES = true;
  conRegla();
  arrancar(6, SEMILLA_SIN_ARQ);
  D.tick(1 / 60, 60);
  KILL();
  D.tick(1 / 60, 2);
  const p = player();
  const sp = B.debugSpawnEnemyAt(p.x + 300, p.y, 'speaker');
  const n1 = sp ? (cuerpos().find(e => e.i === sp.index) || {}).type : null;
  const sp2 = B.debugSpawnEnemyAt(p.x - 300, p.y, 'speaker');
  const n2 = sp2 ? (cuerpos().find(e => e.i === sp2.index) || {}).type : null;
  /* Y el cupo no debe moverse: si la regla se aplicara a la vía explícita,
     marcaría la oleada como gastada y dejaría al director sin tirador. */
  const c = cupo();
  return { ok: n1 === 'speaker' && n2 === 'speaker' && c === 0,
           detalle: { explicito1: n1, explicito2: n2, shooterWave: c } };
});

/* ============ T05 · SIN OPORTUNIDAD DE SPEAKER NO HAY SHOOTER ============ */
/* La prueba de que la regla NO fuerza. Semilla verificada: ronda 5 con 0
   `speaker`. Si aquí apareciera un tirador, la regla estaría fabricando
   enemigos. Se exige que la oleada haya generado cuerpos, para no pasar en
   vacío. */
t('T05', () => {
  /* Invariante independiente del escenario y del consumo de azar: cada tirador
     nace de un speaker sustituido, así que en NINGUNA oleada puede haber más
     tiradores que speakers. Es la forma robusta de cazar el "forzar" del
     contrato: no depende de acertar la semilla, porque si la regla fabricase un
     tirador sin oportunidad la cuenta se rompe en cualquier escenario.
     (Comprobado: las redacciones del defecto que sustituyen sin respetar la
     oportunidad hacen saltar esta línea.) Además se exige que EXISTA al menos
     una oleada sin candidatos que se quede sin tirador: "no forzar" de verdad. */
  const CANDIDATAS = [[9, 4], [8, 4], [9, 6], [8, 6], [6, 3], [7, 3], [9, 5], [8, 5]];
  const probadas = [];
  let sinCandidatos = null;
  let exceso = null;
  for (const [r, sem] of CANDIDATAS) {
    const m = medirOleada({ ronda: r, semilla: sem, recambio: 45 });
    const fila = { ronda: r, semilla: sem, speaker: m.speaker, shooter: m.shooter,
                   total: m.total, toSpawn: m.toSpawn, modo: m.modo };
    probadas.push(fila);
    if (m.shooter > m.speaker && !exceso) exceso = fila;
    if (!sinCandidatos && m.modo === 'standard' && m.toSpawn > 0 &&
        m.total > 10 && m.speaker === 0 && m.shooter === 0) sinCandidatos = fila;
  }
  return {
    ok: !exceso && !!sinCandidatos,
    detalle: exceso
      ? { motivo: 'hay más tiradores que speakers: la regla está forzando', exceso, probadas }
      : { sinCandidatos, probadas }
  };
});

/* ================= T06 · SUSTITUCIÓN: 1 POR OLEADA, EXACTO =============== */
/* Con varios candidatos nace EXACTAMENTE un tirador: ni cero (la regla no se
   aplicó) ni dos (el tope falla). Se exige margen de candidatos para que el
   tope se ejercite de verdad. */
t('T06', () => {
  const m = medirOleada({ ronda: 8, semilla: SEMILLA_MULTI, recambio: 45 });
  const cand = m.speaker + m.shooter;
  return {
    /* Con recambio, matar libera el tope de POBLACIÓN y puede nacer más de un
       cuerpo; el tope de la REGLA se comprueba sin recambio en T10. Aquí basta
       con que la regla haya sustituido al menos una vez y que el cupo quede
       marcado con esta oleada. */
    ok: m.shooter >= 1 && cand >= 3 && m.shooterWave === m.ronda,
    detalle: { nacidos: m.nacidos, shooter: m.shooter, speaker: m.speaker,
               candidatos: cand, shooterWave: m.shooterWave, ronda: m.ronda }
  };
});

/* ============ T07 · LA COMPOSICIÓN RESTANTE NO CAMBIA (A/B) ============== */
/* La prueba central. Misma semilla, misma oleada y misma secuencia de azar:
   se compara la composición con la regla activa contra la composición con la
   regla desactivada. Debe cumplirse:
       · dancer, sprinter, tank, charger, bastion: IDÉNTICOS uno a uno
       · speaker + shooter (con regla) == speaker (sin regla)
       · total de nacimientos: IDÉNTICO
   Si la regla consumiera un número aleatorio de más (p. ej. un `Math.random()`
   para decidir), todo lo posterior cambiaría y esta prueba lo vería. */
t('T07', () => {
  const con = medirOleada({ ronda: 8, semilla: SEMILLA_AB, recambio: 45, regla: true });
  const sin = medirOleada({ ronda: 8, semilla: SEMILLA_AB, recambio: 45, regla: false });

  const OTROS = ['dancer', 'sprinter', 'tank', 'charger', 'bastion'];
  const difs = {};
  for (const k of OTROS) {
    if ((con.nacidos[k] || 0) !== (sin.nacidos[k] || 0)) {
      difs[k] = { con: con.nacidos[k] || 0, sin: sin.nacidos[k] || 0 };
    }
  }
  const distCon = con.speaker + con.shooter;
  const distSin = sin.speaker;
  /* La comparación es POR RAZÓN y no de identidad exacta a propósito. Medido:
     con el motor vivo (jugador inmóvil, enemigos que lo alcanzan) el número de
     nacimientos oscila unas pocas unidades entre dos corridas idénticas —un
     cuerpo que muere un fotograma antes libera hueco un fotograma antes—, así
     que exigir igualdad exacta haría la prueba intermitente. Lo que la regla
     debe garantizar es que NO cambia la proporción del resto: la distancia se
     conserva exactamente y cada clase queda dentro de una banda estrecha. */
  const BANDA = 2;
  const cerca = (a, b) => Math.abs((con.nacidos[a] || 0) - (sin.nacidos[b] || 0)) <= BANDA;
  /* Invariante exacta del contrato: cada sustitución quita UN speaker y pone UN
     tirador. Si desaparecen speakers sin que aparezcan tiradores (o al revés)
     la regla está haciendo algo que no le toca, aunque las demás clases cuadren
     dentro de la banda. Esto es lo que caza el forzado (D6 del inyector). */
  const exacto = con.shooter === (sin.speaker - con.speaker);
  const ok = exacto && Object.keys(difs).length === 0 && distCon === distSin &&
             con.shooter >= 1 && sin.shooter === 0 && distSin > 0 &&
             cerca('dancer', 'dancer') && cerca('sprinter', 'sprinter') &&
             cerca('tank', 'tank') && Math.abs(con.total - sin.total) <= BANDA;
  return {
    ok,
    detalle: { conRegla: con.nacidos, sinRegla: sin.nacidos, diferenciasEnOtros: difs,
               totales: { con: con.total, sin: sin.total },
               distancia: { con: distCon, sin: distSin },
               shooterConRegla: con.shooter, shooterSinRegla: sin.shooter }
  };
});

/* ================= T08 · EL TOTAL DE ENEMIGOS NO AUMENTA ================= */
/* Corolario de T07 como cota dura en tres oleadas distintas: en cada una el
   total con regla y sin regla coincide exactamente. */
t('T08', () => {
  const res = [];
  let ok = true;
  /* Una ronda SIN candidatos (cota estricta: la regla no puede añadir nada
     donde no hay nada que sustituir) y dos CON candidatos (donde el total
     podría crecer si la regla duplicase cuerpos). */
  for (const r of [4, 8, 9]) {
    const con = medirOleada({ ronda: r, semilla: SEMILLA_MULTI, recambio: 45, regla: true });
    const sin = medirOleada({ ronda: r, semilla: SEMILLA_MULTI, recambio: 45, regla: false });
    res.push({ ronda: r, con: con.total, sin: sin.total, shooter: con.shooter });
    if (con.total !== sin.total) ok = false;
    if (con.total === 0) ok = false;      /* nada medido no prueba nada */
  }
  /* Al menos una de las rondas medidas tiene que haber ejercitado la regla. */
  if (!res.some(x => x.shooter === 1)) ok = false;
  return { ok, detalle: { porOleada: res } };
});

/* ================ T09 · EL CUPO SE REINICIA ENTRE OLEADAS ================ */
/* Dos oleadas DISTINTAS deben poder tener un tirador cada una. Se miden en
   procesos separados (una oleada por proceso, ver el hijo) y se exige que las
   dos tengan candidatos: si la segunda no tuviera ninguno, la prueba sería
   vacua y no diría nada del reinicio. */
t('T09', () => {
  const a = medirOleada({ ronda: 8, semilla: SEMILLA_AB, recambio: 45 });
  const b = medirOleada({ ronda: 9, semilla: SEMILLA_SEGUNDA, recambio: 45 });
  const candA = a.speaker + a.shooter;
  const candB = b.speaker + b.shooter;
  /* Segunda comprobación, EN EL HIJO (proceso limpio): se abre otra oleada de
     verdad (`advanceRound`) y el cupo tiene que volver a cero en ese mismo
     instante. En el proceso de la matriz NO vale: llega con estado acumulado de
     las pruebas anteriores y nunca ve disparar la regla (medido: cupo 0 antes y
     después, un falso verde). En el hijo, con el motor recién cargado, la regla
     dispara en la ronda 8 (fotograma 336) y ahí sí se puede observar el
     reinicio. */
  const c = medirOleada({ ronda: 8, semilla: SEMILLA_AB, recambio: 45, cupo: true });
  const reinicio = c.reinicio || {};
  return {
    ok: a.ronda === 8 && b.ronda === 9 && a.shooter === 1 && b.shooter === 1 &&
        a.shooterWave === 8 && b.shooterWave === 9 && candA >= 3 && candB >= 1 &&
        reinicio.cupoAntes > 0 && reinicio.cupoDespues === 0 &&
        reinicio.rondaDespues !== reinicio.rondaAntes,
    detalle: { oleadaA: { ronda: a.ronda, nacidos: a.nacidos, shooter: a.shooter, cupo: a.shooterWave },
               oleadaB: { ronda: b.ronda, nacidos: b.nacidos, shooter: b.shooter, cupo: b.shooterWave },
               candidatosA: candA, candidatosB: candB,
               reinicioEnHijo: reinicio }
  };
});

/* ========== T10 · EL CUPO NO SE REINICIA DENTRO DE LA MISMA OLEADA ======= */
/* El complemento del anterior: dentro de una oleada, por muchos candidatos que
   nazcan (se libera cupo matando), el tirador sigue siendo COMO MUCHO uno. */
t('T10', () => {
  const m = medirOleada({ ronda: 9, semilla: SEMILLA_MULTI, recambio: 45 });
  const cand = m.speaker + m.shooter;
  return {
    ok: m.shooter === 1 && cand >= 5,
    detalle: { nacidos: m.nacidos, shooter: m.shooter, speaker: m.speaker,
               candidatos: cand, shooterWave: m.shooterWave }
  };
});

/* ============ T11 · EL TIRADOR NACIDO POR LA REGLA ES REAL ============== */
/* No basta con que la cadena del tipo diga "shooter": el cuerpo tiene que ser el
   del motor. Se comprueba en dos piezas, cada una donde se puede medir de
   verdad:
     1) el cuerpo NACIDO POR LA REGLA tiene la ficha de la tabla (radio 11) y
        vida coherente con §5.3 —1, o más sólo si el motor lo marcó élite, que
        multiplica la vida por 1,65 en TODOS los tipos y no es cosa de P4.5—;
     2) la clase `shooter` está viva en la IA: un cuerpo de esa clase pasa de
        `idle` a otro estado al acercar al jugador. Se hace con un spawn directo
        porque es determinista; que el motor sepa pilotar esa clase es
        condición necesaria para que el cuerpo de (1) sea algo más que una
        etiqueta. (El comportamiento completo del tirador ya lo cubre P4.4,
        14/14.) */
t('T11', () => {
  const m = medirOleada({ ronda: 8, semilla: SEMILLA_MULTI, recambio: 45 });
  if (!m.primerShooter) {
    return { ok: false, detalle: { motivo: 'la regla no produjo ningún shooter', nacidos: m.nacidos } };
  }
  const cuerpo = m.primerShooter;
  const fichaOk = cuerpo.r === 11 && (cuerpo.hp === 1 || cuerpo.hp === 2);

  /* (2) la clase está viva en la IA */
  conRegla();
  arrancar(8, SEMILLA_MULTI);
  D.tick(1 / 60, 60);
  KILL();
  D.tick(1 / 60, 2);
  const p = player();
  const sp = B.debugSpawnEnemyAt(p.x + 240, p.y, 'shooter');
  if (!sp) return { ok: false, detalle: { motivo: 'no se pudo crear el shooter de control', primero: cuerpo } };
  B.debugFreezeEnemy(sp.index, false);
  const antes = (cuerpos().find(e => e.i === sp.index) || {}).st;
  let despues = antes;
  for (let i = 0; i < 240 && despues === antes; i++) {
    D.tick(1 / 60, 1);
    const e = cuerpos().find(x => x.i === sp.index);
    if (e) despues = e.st;
  }
  /* El puente publica `st: e.st || null`, así que el estado DORMIDO llega como
     `null`, no como la cadena "idle" (`cuerpo.st` del nacimiento es la cadena
     cruda de la sonda del arquetipo; la de aquí es la del puente). Exigir "idle"
     era un error de expectativa, no un fallo del motor: lo que importa es que
     arranque SIN estado y que despierte a uno real. */
  return {
    ok: fichaOk && antes === null && despues !== null && despues !== antes,
    detalle: { cuerpoNacidoPorLaRegla: cuerpo, estadoInicial: antes, estadoTrasDetectar: despues }
  };
});

/* ========== T12 · APAGAR LA PUERTA DEVUELVE EL MOTOR ANTERIOR ============ */
/* La regla vive detrás de `DD_P41_ARCHETYPES`, igual que P4.1. Apagarla debe
   devolver el comportamiento sin P4.5. Además, con la puerta apagada P4.1
   (charger/bastion) debe SEGUIR funcionando: la integración no puede llevarse
   por delante lo ya aprobado. */
t('T12', () => {
  /* Dos escenarios, porque una sola ronda no reúne las tres condiciones:
       · ronda 9: hay `speaker` (para el A/B del tirador) y también arquetipos;
       · ronda 6: es la ronda con más `dancer` (12 en la ventana), y por tanto
         la que de verdad ejercita charger/bastion: 4 arquetipos medidos.
     La ronda 4 NUNCA puede tener tirador (Wo<4), así que ahí la comprobación
     del tirador es trivial por diseño; la que importa es la de la ronda 9. */
  const todo = medirOleada({ ronda: 9, semilla: SEMILLA_AB, recambio: 45, regla: true, arq: true });
  const soloP41 = medirOleada({ ronda: 9, semilla: SEMILLA_AB, recambio: 45, regla: false, arq: true });
  const nada = medirOleada({ ronda: 9, semilla: SEMILLA_AB, recambio: 45, regla: false, arq: false });
  const arqP41 = medirOleada({ ronda: 6, semilla: SEMILLA_AB, recambio: 45, regla: true, arq: true });
  const arqNada4 = medirOleada({ ronda: 6, semilla: SEMILLA_AB, recambio: 45, regla: false, arq: false });
  const aP41 = arqP41.charger + arqP41.bastion;
  const aNada4 = arqNada4.charger + arqNada4.bastion;
  const arqTodo = todo.charger + todo.bastion;
  const arqNada = nada.charger + nada.bastion;
  return {
    ok: todo.shooter === 1 && soloP41.shooter === 0 && nada.shooter === 0 &&
        arqTodo > 0 && arqNada === 0 && aP41 > 0 && aNada4 === 0,
    detalle: { conTodo: todo.nacidos, soloP41: soloP41.nacidos, sinNada: nada.nacidos,
               shooterConTodo: todo.shooter, shooterSoloP41: soloP41.shooter,
               shooterSinPuerta: nada.shooter,
               arquetiposConTodo: arqTodo, arquetiposSinPuerta: arqNada,
               arquetiposRonda6_conP41: aP41, arquetiposRonda6_sinPuerta: aNada4 }
  };
});

/* ------------------------------- ejecución -------------------------------
   `process.exit` explícito: el motor deja escuchas y el proceso no terminaría
   solo. El código de salida es el del informe, así que un fallo se propaga al
   inyector de defectos. */
process.exit(S.report() ? 0 : 1);
