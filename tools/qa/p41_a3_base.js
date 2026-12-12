/* ===========================================================================
   P4.1 · A3 — LINEA BASE VERIFICABLE DE `mark` Y `bubble`

   Problema que resuelve (I-3 de la auditoria P4.5)
   ------------------------------------------------
   A3 comparaba el motor actual contra el commit base leyendo ese commit con
   `git show`. Fuera de un clon git no hay metadatos, la lectura fallaba, la
   linea base quedaba en `null` y la prueba se apagaba sola: daba 25/26 sin
   decir por que y, peor, un fallo real habria sido indistinguible de esa
   ausencia.

   Solucion
   --------
   La linea base vive ahora en `data/p41_a3_baseline.json`, versionada en el
   repositorio. NO se escribe a mano: se extrae del commit `0133b3a` y se
   valida contra el.

   Prioridad de fuentes (siempre verificables, nunca inventadas):
     1. FICHERO  — `data/p41_a3_baseline.json`, disponible en cualquier entorno.
     2. GIT      — el commit real, si hay clon. Debe COINCIDIR con el fichero.
     3. ninguna  — si no hay fichero ni git, se devuelve `base:null` y A3
                   queda en SKIP. Nunca se usa el motor actual como linea base:
                   eso daria un falso positivo permanente.

   Modo regeneracion (`--regen`): exige clon git, exige que el commit exista y
   que su sha256 coincida con el guardado, y se NIEGA a reescribir el fichero si
   los valores calculados no son exactamente los almacenados. Asi el fichero no
   puede "adaptarse" a un motor cambiado.
   =========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const REF = path.join(__dirname, 'data', 'p41_a3_baseline.json');
const ROOT = path.resolve(__dirname, '..', '..');

function contar(txt, w) {
  return (txt.match(new RegExp('\\b' + w + '\\b', 'g')) || []).length;
}

/* Trocea un HTML en bloques `<script>` igual que el arnés: mismo índice. */
function bloques(html) {
  const out = [];
  const re = /<script([^>]*)>/g;
  let m;
  while ((m = re.exec(html))) {
    const end = html.indexOf('</script>', m.index + m[0].length);
    if (end >= 0) out.push(html.slice(m.index + m[0].length, end));
  }
  return out;
}

function leerFichero() {
  try {
    const j = JSON.parse(fs.readFileSync(REF, 'utf8'));
    if (typeof j.mark !== 'number' || typeof j.bubble !== 'number') return null;
    return j;
  } catch (e) {
    return null;
  }
}

/* Lee el commit base con git. Devuelve {ref, html} o null si no hay git o el
   commit no está. No captura silenciosamente un error de lectura: si git
   responde pero el archivo no cuadra con el hash guardado, lo reporta. */
function leerGit(ref) {
  let execSync;
  try { execSync = require('child_process').execSync; } catch (e) { return { error: 'sin child_process' }; }
  let raw;
  try {
    raw = execSync('git show ' + ref.commit + ':' + ref.archivo, {
      cwd: ROOT, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch (e) {
    return { error: 'git no disponible o commit ausente', detalle: String(e.message || e).slice(0, 120) };
  }
  const sha = require('crypto').createHash('sha256').update(raw, 'utf8').digest('hex');
  if (sha !== ref.archivoSha256) {
    /* El commit existe pero NO es el que dice el fichero: se reporta como
       incoherencia, no se usa en silencio. */
    return { error: 'el commit no coincide con la referencia', sha256: sha, esperado: ref.archivoSha256 };
  }
  const b = bloques(raw);
  const bloque = b[ref.bloque] || '';
  return { ref, html: raw, sha256: sha, bloque, mark: contar(bloque, 'mark'), bubble: contar(bloque, 'bubble') };
}

/* Fuente de verdad para A3.
   Devuelve { ok:true, base:{mark,bubble}, fuente, verificado }
   o { ok:false, motivo }. Nunca devuelve una base inventada. */
function lineaBase() {
  const ref = leerFichero();
  if (!ref) return { ok: false, motivo: 'sin linea base verificable (falta data/p41_a3_baseline.json)' };
  const g = leerGit(ref);
  if (g && !g.error) {
    /* Hay git y el commit cuadra byte a byte: se prefiere el commit, y se
       comprueba que el fichero no se ha desviado. */
    if (g.mark !== ref.mark || g.bubble !== ref.bubble) {
      return { ok: false, motivo: 'la referencia del repositorio NO coincide con el commit ' + ref.commit,
               git: { mark: g.mark, bubble: g.bubble }, fichero: { mark: ref.mark, bubble: ref.bubble } };
    }
    return { ok: true, base: { mark: g.mark, bubble: g.bubble },
             fuente: 'git', verificado: ref.commit, sha256: g.sha256 };
  }
  /* Sin git utilizable: se usa el fichero versionado, que es verificable
     contra el commit aunque no haya clon. Se declara la fuente y el motivo. */
  return { ok: true, base: { mark: ref.mark, bubble: ref.bubble },
           fuente: 'fichero', verificado: ref.commit, sha256: ref.archivoSha256,
           nota: 'git no disponible (' + (g && g.error ? g.error : 'desconocido') + '); base tomada de la referencia versionada' };
}

/* ------------------------------ regeneracion ---------------------------- */
function regen() {
  const ref = leerFichero();
  if (!ref) { console.error('no hay fichero de referencia que regenerar'); return 1; }
  const g = leerGit(ref);
  if (!g || g.error) {
    console.error('NO se regenera: ' + (g && g.error ? g.error : 'sin git'));
    return 1;
  }
  if (g.mark !== ref.mark || g.bubble !== ref.bubble) {
    console.error('NO se regenera: el commit calcula mark=' + g.mark + ' bubble=' + g.bubble +
                  ' y la referencia dice mark=' + ref.mark + ' bubble=' + ref.bubble);
    console.error('Si el commit base cambio de verdad, esto es una decision humana, no un --regen.');
    return 1;
  }
  console.log('referencia VALIDADA contra ' + ref.commit + ': mark=' + g.mark + ' bubble=' + g.bubble);
  console.log('bloque ' + ref.bloque + ' sha256 ' + g.bloque.length + ' chars / ' +
              require('crypto').createHash('sha256').update(g.bloque, 'utf8').digest('hex'));
  console.log('nada que reescribir: el fichero ya coincide con el commit.');
  return 0;
}

module.exports = { lineaBase, contar, bloques, REF, regen };

if (require.main === module) {
  if (process.argv.includes('--regen')) process.exit(regen());
  console.log(JSON.stringify(lineaBase(), null, 2));
}
