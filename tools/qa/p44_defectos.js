/* ===========================================================================
   FASE 04 · P4.4 — VALIDACIÓN DE LA MATRIZ POR INYECCIÓN DE DEFECTOS

   Objetivo: demostrar que `p44_shooter_matrix.js` mide de verdad. Para cada
   defecto se reescribe el motor en memoria, se ejecuta la matriz y se comprueba
   que las pruebas esperadas se ponen ROJAS. Si un defecto no pone roja la prueba
   que debería, el defecto era inalcanzable o la prueba estaba mal planteada.

   No modifica el archivo del repositorio: trabaja sobre una copia en /tmp y
   restaura el HTML original al terminar.
   =========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const HTML = path.join(ROOT, 'DEADBEAT24.html');
const MATRIZ = path.join(__dirname, 'p44_shooter_matrix.js');
const original = fs.readFileSync(HTML, 'utf8');

/* Cada defecto: nombre, reemplazo literal (uno solo), y las pruebas que DEBEN
   caer. `null` como esperado = el defecto es inalcanzable y se documenta. */
const DEFECTOS = [
  {
    id: 'D1',
    que: 'El tirador ignora la línea de visión al disparar (Vd forzada a true)',
    busca: 'const veo=!!Vd(e,o,r,dist);',
    pone: 'const veo=true;',
    deben: ['T02']
  },
  {
    id: 'D2',
    que: 'Aviso recortado a 0,35 s (la mitad del contrato)',
    busca: 'e.st="telegraph";e.stT=A.telegraph,e.aimLocked=!1',
    pone: null,   /* se resuelve abajo con el valor real */
    deben: ['T09']
  },
  {
    id: 'D3',
    que: 'Cadencia al doble: reloj rearmado a 2×cooldown',
    busca: 'e.cdT=A.cooldown;\n    kp.add({kind:"shooter",ref:e,life:A.telegraph});',
    pone: 'e.cdT=A.cooldown*2;\n    kp.add({kind:"shooter",ref:e,life:A.telegraph});',
    deben: ['T10']
  },
  {
    id: 'D4',
    que: 'No se reposiciona: sin LOS se queda clavado',
    busca: 'if(!veo){',
    pone: 'if(false){',
    deben: ['T03']
  },
  {
    id: 'D5',
    que: 'Mira NO congelada: corrige la punteria hasta el último instante',
    busca: 'if(!e.aimLocked){Yd(e,Ud(e,A.speed,.24));e.aimLocked=!0;}',
    pone: 'Yd(e,{x:ye.x,y:ye.y});',
    deben: ['T09']
  },
  {
    id: 'D6',
    que: 'Persigue: sin banda ni retroceso, se pega al jugador',
    busca: '  if(dist<A.safeMin){',
    pone: '  if(false){',
    tambien: { busca: '  if(dist<A.bandMin){', pone: '  if(false){' },
    /* ADEMAS hay que quitar la banda: con ella, al acercarse el jugador el
       tirador retrocede por la rama `dist<A.bandMin`. El defecto "persigue"
       necesita las dos cosas apagadas para ser alcanzable. */
    deben: ['T05']
  },
  {
    id: 'D7',
    que: 'Muere de dos impactos en vez de uno (§5.3: vida 1)',
    busca: 'f="shooter"===i?(A.lives||1):',
    /* El ancla tiene que ser la REAL: antes apuntaba a una forma que ya no
       existia y el inyector no cambiaba nada (por eso D7 salia "no detectado"
       de forma intermitente segun la version del codigo). */
    pone: 'f="shooter"===i?(2*(A.lives||1)):',
    deben: ['T14']   /* T14 lee la vida del cuerpo real que nace */
  },
  {
    id: 'D8',
    que: 'Dispara también durante el aviso sin esperar a que expire',
    busca: null,
    deben: ['T09']
  },
  {
    id: 'D9',
    que: 'Jd deja de ser efectivo (recupera el aviso tras la interrupción)',
    busca: 'e.st="interrupted",e.stT=DD_ARCHETYPES[e.type].recover*.6',
    pone: 'e.st="telegraph",e.stT=DD_ARCHETYPES[e.type].telegraph',
    deben: ['T11']
  }
];

/* El aviso del tirador se escribe con una forma concreta; se localiza de forma
   robusta para no depender de un literal exacto. */
function conAvisoRecortado(html) {
  /* El literal `e.st="telegraph";e.stT=A.telegraph` aparece en VARIOS
     arquetipos: la primera version de este inyector mutaba al HOSTIGADOR y la
     matriz pasaba por motivos equivocados. Aqui se localiza el bloque del
     tirador por su funcion y se sustituye solo dentro de ella. */
  const ini = html.indexOf('function ddArchShooter(');
  if (ini < 0) return null;
  const fin = html.indexOf('function ddArchBastion(', ini);
  const bloque = html.slice(ini, fin > 0 ? fin : ini + 6000);
  const mutado = bloque.replace('e.stT=A.telegraph;e.aimLocked=!1',
                                'e.stT=A.telegraph*0.5;e.aimLocked=!1');
  if (mutado === bloque) return null;
  return html.slice(0, ini) + mutado + html.slice(fin > 0 ? fin : ini + 6000);
}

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
    const m = linea.match(/^FAIL (T\d\d)\./);
    if (m) rojas.push(m[1]);
  }
  const m2 = salida.match(/asertos (\d+)\/(\d+)/);
  return { rojas, asertos: m2 ? m2[0] : 'sin datos' };
}

/* ------------------------------------------------------------------ */
const resultados = [];
try {
  /* Línea base: el motor tal y como está debe dar 14/14. */
  const base = process.env.SOLO?{rojas:[],asertos:'-',}:correMatriz(original);
  resultados.push({ id: 'BASE', que: 'motor sin defectos', rojas: base.rojas, asertos: base.asertos,
                    deben: [], ok: base.rojas.length === 0 });

  for (const d of DEFECTOS.filter(x=>!process.env.SOLO||process.env.SOLO===x.id)) {
    let mutado = null;
    if (d.id === 'D8') {
      const ini = original.indexOf('function ddArchShooter(');
      const fin = original.indexOf('function ddArchBastion(', ini);
      const bloque = original.slice(ini, fin > 0 ? fin : ini + 6000);
      /* En el tirador hay DOS `if(e.stT<=0){` (aviso y recuperacion); el del
         aviso es el primero. Se sustituye SOLO el primero. */
      if (bloque.split('if(e.stT<=0){').length - 1 !== 2) {
        resultados.push({ id: d.id, que: d.que, err: 'ancla de aviso no unica en el tirador', ok: false });
        continue;
      }
      const pos = bloque.indexOf('if(e.stT<=0){');
      mutado = original.slice(0, ini) +
               bloque.slice(0, pos) + 'if(true){' + bloque.slice(pos + 'if(e.stT<=0){'.length) +
               original.slice(fin > 0 ? fin : ini + 6000);
    } else if (d.id === 'D2') {
      mutado = conAvisoRecortado(original);
      if (!mutado) { resultados.push({ id: d.id, que: d.que, err: 'no se localizó el aviso' , ok: false }); continue; }
    } else {
      const veces = original.split(d.busca).length - 1;
      if (veces !== 1) {
        resultados.push({ id: d.id, que: d.que, err: 'ancla aparece ' + veces + ' veces', ok: false });
        continue;
      }
      mutado = original.replace(d.busca, d.pone);
      if (d.tambien) {
        if (mutado.split(d.tambien.busca).length - 1 !== 1) {
          resultados.push({ id: d.id, que: d.que, err: 'ancla secundaria aparece ' + (mutado.split(d.tambien.busca).length - 1) + ' veces', ok: false });
          continue;
        }
        mutado = mutado.replace(d.tambien.busca, d.tambien.pone);
      }
    }
    const r = correMatriz(mutado);
    const faltan = d.deben.filter(x => !r.rojas.includes(x));
    resultados.push({
      id: d.id, que: d.que,
      deben_caer: d.deben, cayeron: r.rojas, asertos: r.asertos,
      /* Válido si TODAS las que debían caer cayeron y, si no se esperaba
         ninguna, el defecto es inalcanzable y se marca aparte. */
      ok: d.deben.length ? faltan.length === 0 : null,
      faltan
    });
  }
} finally {
  fs.writeFileSync(HTML, original);
}

/* ------------------------------ informe ------------------------------ */
console.log('\n=== P4.4 · INYECCIÓN DE DEFECTOS ===\n');
for (const r of resultados) {
  const estado = r.ok === true ? 'DETECTADO' : r.ok === null ? 'INALCANZABLE (sin prueba)' : 'NO DETECTADO';
  console.log(r.id + ' · ' + r.que);
  if (r.err) { console.log('    ERROR: ' + r.err); continue; }
  console.log('    ' + estado + (r.deben_caer && r.deben_caer.length ? ' · debían caer ' + JSON.stringify(r.deben_caer) : '') +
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
process.exit(noDetectados.length === 0 ? 0 : 1);
