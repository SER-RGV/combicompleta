/* ===========================================================================
   FASE 04 · P4.5 — VALIDACIÓN DE LA MATRIZ POR INYECCIÓN DE DEFECTOS

   Objetivo: demostrar que `p45_integracion_matrix.js` mide de verdad. Para cada
   defecto se reescribe el motor EN MEMORIA, se ejecuta la matriz completa y se
   comprueba que las pruebas esperadas se ponen ROJAS. Si un defecto no pone
   roja la prueba que debería, el defecto era inalcanzable o la prueba estaba
   mal planteada; en ambos casos hay que decirlo, no taparlo.

   Se reutiliza el método de `p44_defectos.js` (misma idea, mismo contrato de
   salida: `FAIL Tnn.`). El archivo del repositorio NO se modifica de forma
   permanente: se escribe la variante, se corre la matriz y se restaura el
   original en `finally`, comprobándolo al final.

   Nota sobre el alcance de cada defecto: la matriz mide COMPOSICIÓN (quién
   nace) y las dos puertas de la regla. Un defecto que cambie la IA del tirador
   sin cambiar quién nace no es competencia de esta fase —P4.5 no toca la IA y
   el contrato de comportamiento ya lo cubre P4.4 14/14—, así que aquí sólo se
   inyectan defectos de GENERACIÓN.
   =========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = path.join(ROOT, 'DEADBEAT24.html');
const MATRIZ = path.join(__dirname, 'p45_integracion_matrix.js');
const original = fs.readFileSync(HTML, 'utf8');

/* Ancla de la regla, tal como está en el motor. */
const REGLA = 'if(!o&&Wo>=4&&"speaker"===ddOrigen45&&(window.DD_P41_ARCHETYPES!==false)&&(window.P45_SHOOTER_ENABLED!==false)&&ddShooterWave!==Wo){i="shooter";ddShooterWave=Wo;}';

const DEFECTOS = [
  {
    id: 'D1',
    que: 'La regla no existe (motor anterior a P4.5)',
    busca: REGLA,
    pone: '',
    deben: ['T06', 'T07', 'T09', 'T10', 'T11', 'T12']
  },
  {
    id: 'D2',
    que: 'El cupo no existe: se sustituyen TODOS los speaker de la oleada',
    busca: REGLA,
    pone: 'if(!o&&Wo>=4&&"speaker"===ddOrigen45&&(window.DD_P41_ARCHETYPES!==false)&&(window.P45_SHOOTER_ENABLED!==false)){i="shooter";ddShooterWave=Wo;}',
    /* Se espera sólo T10: con TODOS los speakers sustituidos se sigue
       cumpliendo "un speaker menos = un tirador más", así que la conservación
       (T07) y el suelo de un tirador (T06) pasan; lo que salta es el TOPE por
       oleada, que es exactamente lo que este defecto rompe. */
    deben: ['T10']
  },
  {
    id: 'D3',
    que: 'Llave de cierre del cupo invertida: se permite MÁS de un tirador por oleada',
    busca: '&&ddShooterWave!==Wo){i="shooter";ddShooterWave=Wo;}',
    pone: '){i="shooter";ddShooterWave=Wo;}',
    deben: ['T10']
  },
  {
    id: 'D4',
    que: 'El cupo no se reinicia entre oleadas',
    /* Se quita el reinicio de `pu()`. Con recambio dentro de una oleada el
       cupo puede subir a 3, pero al abrir la siguiente seguiría valiendo el
       número viejo. Como `pu()` corre en cada partida, la única forma de
       observarlo es mirar el cupo justo al abrir la oleada —que es lo que hace
       T09 dentro del hijo—; si no se reiniciara, el cupo seguiría siendo 8. */
    busca: 'Ko=0,ddShooterWave=0,',
    pone: 'Ko=0,',
    deben: ['T09']
  },
  {
    id: 'D5',
    que: 'Sustituye speaker por tirador ANTES de los sorteos de azar (consume de más)',
    busca: REGLA,
    pone: 'if(!o&&Wo>=4&&"speaker"===ddOrigen45&&(window.P45_SHOOTER_ENABLED!==false)&&ddShooterWave!==Wo){i="shooter";ddShooterWave=Wo;Math.random();}',
    deben: ['T07', 'T08']
  },
  {
    id: 'D6',
    que: 'La regla FUERZA el tirador aunque no haya habido ningún speaker',
    /* Contrato literal: "no forzar su aparición cuando no exista oportunidad
       válida de generación de Speaker". La forma más pura del defecto es
       quitar la condición de que exista un speaker que sustituir: se sustituye
       el primer cuerpo de la oleada sea del tipo que sea. Es determinista y no
       consume azar de más, así que no desplaza la oleada.

       Las dos redacciones que probé antes eran INALCANZABLES y por eso salían
       como "no detectado", no porque la matriz fallara: (a) dejando el forzado
       detrás de `ddShooterWave!==Wo`, cuando la regla legítima ya marca el cupo
       al disparar, así que nunca se ejecutaba; (b) con `Math.random()<.5`,
       porque el propio defecto desplazaba el consumo de azar de la oleada y la
       búsqueda de escenarios de T05 acababa midiendo otra oleada. */
    busca: REGLA,
    pone: 'if(!o&&Wo>=4&&(window.DD_P41_ARCHETYPES!==false)&&(window.P45_SHOOTER_ENABLED!==false)&&ddShooterWave!==Wo){i="shooter";ddShooterWave=Wo;}',
    deben: ['T05']
  },
  {
    id: 'D7',
    que: 'Sustituye speaker por tirador pero ADEMÁS añade un cuerpo extra',
    busca: REGLA,
    pone: REGLA + '\nif("shooter"===i&&(window.P45_SHOOTER_ENABLED!==false)){const ddX=ou(s.x,s.y,{type:"shooter",r:11,speed:74,hp:1,color:"#f59e0b"});Ta.push(ddX);}',
    deben: ['T08', 'T07']
  }
];

function correMatriz(html) {
  fs.writeFileSync(HTML, html);
  let salida = '';
  try {
    salida = execFileSync(process.execPath, [MATRIZ], { encoding: 'utf8', stdio: 'pipe' });
  } catch (e) {
    salida = (e.stdout || '') + (e.stderr || '');
  }
  const rojas = [];
  for (const linea of salida.split('\n')) {
    const m = linea.match(/^FAIL (T\d\d)$/);
    if (m) rojas.push(m[1]);
  }
  const m2 = salida.match(/asertos (\d+)\/(\d+)/);
  return { rojas, asertos: m2 ? m2[0] : 'sin datos' };
}

const resultados = [];
try {
  const solo = process.env.P45_SOLO;
  /* Línea base: el motor con la regla tiene que dar 12/12. */
  if (!solo) {
    const base = correMatriz(original);
    resultados.push({ id: 'BASE', que: 'motor con la regla', rojas: base.rojas,
                      asertos: base.asertos, deben: [], ok: base.rojas.length === 0 });
  }

  for (const d of DEFECTOS.filter(x => !solo || solo === x.id)) {
    const veces = original.split(d.busca).length - 1;
    if (veces !== 1) {
      resultados.push({ id: d.id, que: d.que, err: 'el ancla aparece ' + veces + ' veces (debe ser 1)', ok: false });
      continue;
    }
    const mutado = original.replace(d.busca, d.pone);
    if (mutado === original) {
      resultados.push({ id: d.id, que: d.que, err: 'el ancla no cambió nada', ok: false });
      continue;
    }
    const r = correMatriz(mutado);
    const faltan = d.deben.filter(x => !r.rojas.includes(x));
    resultados.push({
      id: d.id, que: d.que, deben_caer: d.deben, cayeron: r.rojas,
      asertos: r.asertos, ok: faltan.length === 0, faltan
    });
  }
} finally {
  fs.writeFileSync(HTML, original);
}

console.log('\n=== P4.5 · INYECCIÓN DE DEFECTOS ===\n');
for (const r of resultados) {
  const estado = r.ok === true ? 'DETECTADO' : 'NO DETECTADO';
  console.log(r.id + ' · ' + r.que);
  if (r.err) { console.log('    ERROR: ' + r.err); continue; }
  console.log('    ' + (r.id === 'BASE' ? 'LÍNEA BASE' : estado) +
              (r.deben_caer && r.deben_caer.length ? ' · debían caer ' + JSON.stringify(r.deben_caer) : '') +
              ' · cayeron ' + JSON.stringify(r.cayeron) + ' · ' + r.asertos);
  if (r.faltan && r.faltan.length) console.log('    NO CAYERON: ' + JSON.stringify(r.faltan));
  console.log('');
}
const validos = resultados.filter(r => r.id !== 'BASE');
const detectados = validos.filter(r => r.ok === true);
const noDetectados = validos.filter(r => r.ok !== true);
console.log('defectos inyectados: ' + validos.length +
            ' · detectados: ' + detectados.length +
            ' · no detectados: ' + noDetectados.length +
            (noDetectados.length ? ' ' + JSON.stringify(noDetectados.map(x => x.id)) : ''));
console.log('HTML restaurado: ' + (fs.readFileSync(HTML, 'utf8') === original ? 'SI' : 'NO'));
process.exit(noDetectados.length === 0 && fs.readFileSync(HTML, 'utf8') === original ? 0 : 1);
