/* ===========================================================================
   FASE 04 · P4.2 — HIJO DE T10 (reinicio de partida limpio)

   T10 del contrato P4.0 exige que NINGÚN estado del arquetipo sobreviva al
   reinicio de partida. Esa prueba no se puede hacer dentro de la matriz por dos
   razones comprobadas a mano:

     1) `debugNewRun()` NO limpia las claves de `window`. Verificado: poner
        `window.dd_prueba_x`, llamar a `debugNewRun()`, leer -> la clave sigue
        ahí. Por tanto comparar antes/después del reinicio no demuestra nada
        sobre el reinicio: demuestra que la clave estaba.

     2) Las demás pruebas de la matriz ya han jugado antes que T10, así que una
        fuga producida por ellas aparecería en la foto "antes" y el delta
        saldría vacío. Comparar contra un baseline contaminado es medir el
        defecto de otro.

   De ahí que T10 corra en un proceso hijo con el motor recién cargado: la foto
   "antes" es la del arranque real. Además exige que el hostigador haya golpeado
   dentro de la ventana, para que la prueba no pase por no haber ejercitado
   nada (el fallo de vacuidad que ya apareció dos veces en esta fase).

   Escribe un JSON por stdout y nada más. No toca el motor: spawn, correr y leer
   claves de `window` del contexto real (`H.ctx`, no `H.win`: el motor crea
   propiedades sobre el objeto global del contexto, y `H.win` es otro objeto).
   =========================================================================== */
'use strict';
const vm = require('vm');
const H = require('./p41_harness.js');
const { B, player, spawn, run, archHits } = H;

function claves() {
  return vm.runInContext(
    'Object.keys(window).filter(function(k){return /^(dd|DD)_/.test(k);}).sort().join(",")',
    H.ctx);
}

/* Carga fresca = el motor está en el hub, no en partida (comprobado: sin
   `debugNewRun` el hostigador ni siquiera recibe slot y no golpea). Se arranca
   una partida real y se deja asentar el primer fotograma antes de la foto base;
   así lo que se mida durante el juego es lo que crea EL JUEGO, no el arranque. */
try { B.debugNewRun(); } catch (e) {}
B.testStep({ fire: false, aim: 0 }, 4);
const antes = claves();
const st = player();
spawn('charger', st.x + 140, st.y);
spawn('bastion', st.x - 200, st.y);
const g0 = archHits('charger');
run(160, () => {});
const golpes = archHits('charger') - g0;
const durante = claves();
try { B.debugNewRun(); } catch (e) {}
B.testStep({ fire: false, aim: 0 }, 6);
const despues = claves();
const vivos = H.enemies().filter(e => e.type === 'charger' || e.type === 'bastion').length;

/* El motor imprime por stdout (banner, tablas de sala): el resultado va entre
   marcas para que el padre no tenga que adivinar dónde empieza el JSON. */
process.stdout.write('@@T10@@' + JSON.stringify({ antes, durante, despues, golpes, vivos }) + '@@FIN@@');
process.exit(0);
