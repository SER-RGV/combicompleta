/* ===========================================================================
   FASE 04 · P4.1 — ARQUETIPOS ENEMIGOS (SUITE DE ACEPTACIÓN)
   Se escribió ANTES que el comportamiento y su primera ejecución falló en los
   grupos B–G por lo que faltaba en el motor, no por errores de carga: es la
   prueba de que mide de verdad.

   El arnés (DOM, `vm`, sondas de solo lectura) vive en `p41_harness.js` para no
   duplicarlo entre esta suite y el banco de balanza.
   =========================================================================== */
'use strict';
const H = require('./p41_harness.js');
const ROOT = H.ROOT;
const vm = require('vm');
const { ctx, B, blocks, probe, enemies, one, log, archHits, table, lives, player,
        movePlayer, holdPlayer, stage, spawn, run } = H;
const S = H.suite('FASE 04 · P4.1 · ARQUETIPOS ENEMIGOS');
const t = S.t;

/* ================= A. LA TABLA (contrato de datos) ====================== */

t('A1. La tabla de arquetipos está congelada y declara las cifras aprobadas', () => {
  const T = table();
  if (!T) return { ok: false, motivo: 'DD_ARCHETYPES no existe' };
  const c = T.charger, b = T.bastion;
  const frozen = !!probe().frozen;
  return {
    frozen,
    hostigador: c && { banda: [c.bandMin, c.bandMax], telegraph: c.telegraph, dmgRef: c.dmgRef, lives: c.lives, speed: c.speed, hitR: c.hitR, standoff: c.standoff },
    guardian: b && { pulso: b.pulseR, telegraph: b.telegraph, anchorR: b.anchorR, speed: b.speed, lives: b.lives },
    ok: frozen && !!c && !!b &&
        c.bandMin === 105 && c.bandMax === 155 && c.telegraph === 0.42 &&
        c.dmgRef === 46 && c.lives === 1 && b.dmgRef === 26 && b.lives === 1 &&
        b.pulseR === 180 && b.telegraph === 0.6
  };
});

t('A2. Un solo despachador de IA: los arquetipos se enganchan dentro de eu()', () => {
  /* El motor no expone su ámbito, así que lo que se puede afirmar con pruebas
     es estructural y estable: existe UNA sola llamada a `eu(` en todo el motor
     (un segundo despachador paralelo se vería aquí), y los dos únicos puntos de
     entrada del comportamiento son las dos ramas de cabeza de `eu` más los dos
     helpers que invocan. */
  const eng = blocks[5].src;
  const llamadasEu = (eng.match(/\beu\(t,e,n,l,i\)/g) || []).length;
  const cabeza = eng.indexOf('if("charger"===e.type)return void ddArchCharger(e,a,t,o,r)');
  const cabezaBastion = eng.indexOf('if("bastion"===e.type)return void ddArchBastion(e,a,t,o,r)');
  const defines = (eng.match(/function ddArchCharger\(/g) || []).length +
                  (eng.match(/function ddArchBastion\(/g) || []).length;
  /* No debe existir un segundo bucle de IA para arquetipos. */
  const segundoBucle = /function\s+(ddArch|arch)[A-Za-z]*Tick\b/.test(eng);
  return {
    llamadas_a_eu: llamadasEu,
    rama_charger_en_eu: cabeza > 0,
    rama_bastion_en_eu: cabezaBastion > 0,
    helpers: defines,
    segundo_bucle: segundoBucle,
    ok: llamadasEu === 1 && cabeza > 0 && cabezaBastion > 0 && defines === 2 && !segundoBucle
  };
});

t('A3. mark y bubble intactos respecto al commit del que parte P4.1', () => {
  /* Contar el documento entero mezcla CSS y texto y no mide nada, así que se
     acota al bloque del motor. La línea base NO se escribe a mano ni se toma
     del motor actual: sale de `data/p41_a3_baseline.json`, extraído del commit
     `0133b3a` y validado contra él (I-3 de la auditoría P4.5).

     Antes se leía ese commit con `git show` desde aquí. Fuera de un clon git la
     lectura fallaba, la base quedaba en `null` y la prueba se apagaba sola
     dando 25/26 sin explicar nada. Ahora hay tres estados posibles y se
     distinguen siempre:
       PASS — comparación hecha y superada.
       FAIL — comparación hecha y fallida (hay diferencia real).
       SKIP — imposible comparar: no hay línea base verificable. NUNCA se
              cuenta como PASS ni se disfraza de ella.
     La base puede venir del commit (si hay git y el sha256 cuadra) o del
     fichero versionado; `fuente` dice cuál en cada ejecución. */
  const eng = blocks[5] ? blocks[5].src : '';
  const count = (txt, w) => (txt.match(new RegExp('\\b' + w + '\\b', 'g')) || []).length;
  const ahora = { mark: count(eng, 'mark'), bubble: count(eng, 'bubble') };

  const lb = require('./p41_a3_base.js').lineaBase();
  if (!lb.ok) {
    /* Sin base verificable NO se puede afirmar nada: SKIP declarado. */
    return { skip: true, ahora, base: null, motivo: lb.motivo,
             esperado: 'PASS si hay base verificable, FAIL si difiere; esto es SKIP' };
  }
  const ok = ahora.mark === lb.base.mark && ahora.bubble === lb.base.bubble;
  return {
    ahora, base: lb.base, fuente: lb.fuente, verificado: lb.verificado, ok,
    /* Se publica el detalle de la comparación para que un FAIL sea accionable. */
    diferencia: ok ? null : { mark: ahora.mark - lb.base.mark, bubble: ahora.bubble - lb.base.bubble }
  };
});

/* ================= B. APARICIÓN Y VIDA ================================== */

t('B1. Los dos arquetipos aparecen y su vida cae en la banda 2-4', () => {
  const muestras = { charger: [], bastion: [] };
  for (let i = 0; i < 6; i++) {
    stage();
    const st = player();
    for (const tipo of ['charger', 'bastion']) {
      const sp = spawn(tipo, st.x + 260, st.y);
      if (!sp) continue;
      const e = one(tipo);
      if (e) muestras[tipo].push({ hp: e.hp, r: e.r, st: e.st });
    }
    B.killAllEnemies();
  }
  const ok = ['charger', 'bastion'].every(k => muestras[k].length > 0 &&
    muestras[k].every(v => v.hp >= 2 && v.hp <= 4));
  return { charger: muestras.charger, bastion: muestras.bastion, ok };
});

t('B2. El hostigador no aparece con 1 de vida (no muere de un disparo)', () => {
  stage();
  const st = player();
  spawn('charger', st.x + 300, st.y);
  const e = one('charger');
  return { hp: e && e.hp, distancia: 300, ok: !!e && e.hp >= 2 };
});

/* ================= C. DETECCIÓN Y MOVIMIENTO ============================ */

t('C1. El hostigador entra en su banda 105-155 y no se pega al jugador', () => {
  const reps = [];
  for (let rep = 0; rep < 4; rep++) {
    stage();
    const st = player();
    if (!spawn('charger', st.x + 320, st.y)) continue;
    let dAprox = 1e9, dCerca = 1e9, ataco = false;
    run(240, () => {
      const e = one('charger');
      if (!e) return;
      const p = player();
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      /* Dos medidas distintas:
         - durante la aproximación (antes del primer aviso): hasta dónde se
           acerca para trabajar;
         - durante todo el ciclo: cuánto se pega como máximo (la distancia de
           parada de la embestida), que es lo que evita el roce genérico. */
      if (!ataco) { if (d < dAprox) dAprox = d; if (e.st === 'telegraph') ataco = true; }
      if (d < dCerca) dCerca = d;
    });
    reps.push({ aprox: +dAprox.toFixed(1), cerca: +dCerca.toFixed(1) });
    B.killAllEnemies();
  }
  /* Aproximación: entra en la banda (por debajo de 200) sin pegarse (por encima
     de 100). Ciclo completo: nunca entra en el radio de roce genérico (~23 u),
     así que el daño que recibe el jugador es siempre el del ataque anunciado. */
  const ok = reps.length >= 2 &&
    reps.every(v => v.aprox < 165 && v.aprox > 100) &&
    reps.every(v => v.cerca > 25);
  return { repeticiones: reps, ok };
});

t('C2. El hostigador no se queda parado: se mueve durante la persecución', () => {
  stage();
  const st = player();
  spawn('charger', st.x + 320, st.y);
  const e0 = one('charger');
  run(30, () => {});
  const e1 = one('charger');
  const movido = e0 && e1 ? Math.hypot(e1.x - e0.x, e1.y - e0.y) : 0;
  return { movido: +movido.toFixed(1), ok: movido > 8 };
});

t('C3. El guardián NO persigue: aunque el jugador se vaya, no lo alcanza', () => {
  const reps = [];
  for (let rep = 0; rep < 3; rep++) {
    stage();
    const st = player();
    if (!spawn('bastion', st.x + 200, st.y)) continue;
    const e0 = one('bastion');
    /* El jugador se marcha al otro extremo de la sala (el motor lo recoloca
       dentro de `roomRect`). Un perseguidor recorrería cientos de unidades. */
    const destino = Math.max(e0.x - 700, 780);
    run(240, (k) => { if (k === 2) movePlayer(destino, e0.y); });
    const e1 = one('bastion');
    const desplazamiento = e1 ? Math.hypot(e1.x - e0.x, e1.y - e0.y) : 0;
    reps.push(+desplazamiento.toFixed(1));
    B.killAllEnemies();
  }
  /* Lo que se exige no es "quieto" sino "no persigue": con ancla en 180 u, su
     desplazamiento se queda en el orden de su zona, no de la sala (1000+). */
  const ok = reps.length >= 2 && reps.every(d => d < 260);
  return { desplazamiento: reps, ok };
});

/* ================= D. TELEGRAPH Y ATAQUE ================================ */

t('D1. El hostigador avisa 0,42 s: el contacto llega ~0,42 s después del aviso', () => {
  const reps = [];
  for (let rep = 0; rep < 4; rep++) {
    stage();
    const st = player();
    if (!spawn('charger', st.x + 150, st.y)) continue;
    const l0 = archHits('charger');
    let primerAviso = -1, primerGolpe = -1, estados = {};
    run(180, (k) => {
      const e = one('charger');
      if (!e) return;
      estados[e.st] = (estados[e.st] || 0) + 1;
      if (e.st === 'telegraph' && primerAviso < 0) primerAviso = k;
      if (archHits('charger') > l0 && primerGolpe < 0) primerGolpe = k;
    });
    reps.push({ primerAviso, primerGolpe, estados: Object.keys(estados) });
    B.killAllEnemies();
  }
  /* Solo cuentan los ciclos en los que el golpe cae DENTRO del mismo aviso
     (telegraph+strike). Si el golpe llegó en un ciclo posterior, la resta
     aviso->golpe no mide el aviso y se descarta en vez de publicar un número
     que no significa nada. */
  const conGolpe = reps.filter(x => x.primerGolpe >= 0 && (x.primerGolpe - x.primerAviso) / 60 <= 0.9);
  const anticipacion = conGolpe.map(x => +((x.primerGolpe - x.primerAviso) / 60).toFixed(2));
  const ok = reps.length >= 2 &&
    reps.every(x => x.primerAviso >= 0) &&
    conGolpe.length > 0 &&
    conGolpe.every(x => x.primerGolpe > x.primerAviso) &&
    anticipacion.every(x => x >= 0.33 && x <= 0.80);
  return { repeticiones: reps, anticipacion_s: anticipacion, ok };
});

t('D2. La esquiva funciona: salir del alcance durante el aviso evita el golpe', () => {
  const quieto = [], esquiva = [];
  for (let rep = 0; rep < 3; rep++) {
    /* A: el jugador se queda -> debe recibir el golpe. */
    stage();
    let st = player();
    if (spawn('charger', st.x + 140, st.y)) {
      const l0 = archHits('charger');
      const px = st.x, py = st.y;
      /* El jugador se mantiene en su sitio: el contacto genérico del motor lo
         empuja y, sin fijarlo, el escenario "quieto" no era quieto. */
      run(240, () => { holdPlayer(px, py); });
      quieto.push(archHits('charger') - l0);
    }
    B.killAllEnemies();
    /* B: escapa en el fotograma del aviso, como haría un dash. */
    stage();
    st = player();
    if (spawn('charger', st.x + 140, st.y)) {
      const l0 = archHits('charger');
      let escapado = false;
      run(150, () => {
        const e = one('charger');
        if (e && e.st === 'telegraph' && !escapado) {
          escapado = true;
          movePlayer(st.x - 420, st.y);
        }
      });
      esquiva.push({ escapado, golpes: archHits('charger') - l0 });
    }
    B.killAllEnemies();
  }
  return {
    quieto_golpes: quieto,
    esquiva: esquiva,
    ok: quieto.length > 0 && quieto.every(h => h >= 1) &&
        esquiva.length > 0 && esquiva.every(x => x.escapado && x.golpes === 0)
  };
});

t('D3. El golpe del hostigador usa el canal del jugador (`wp`): cuesta una vida', () => {
  stage();
  /* Sin invulnerabilidad de QA: el golpe debe costar exactamente una vida, que
     es lo que hace `wp`. Si el arquetipo se inventara su propio daño, esto no
     cuadraría. */
  try { B.debugInvuln(false); } catch (e) {}
  const st = player();
  const px = st.x, py = st.y;
  const v0 = lives();
  if (spawn('charger', px + 140, py)) {
    const l0 = archHits('charger');
    run(180, () => { holdPlayer(px, py); });
    const golpes = archHits('charger') - l0;
    const v1 = lives();
    try { B.debugInvuln(true); } catch (e) {}
    return { canal: probe().channel, vidas: [v0, v1], golpes,
             /* Una vida por golpe, pero el mismo fotograma puede traer además el
             contacto genérico del motor; lo que se exige es que CUESTE vidas por
             `wp`, no la contabilidad exacta del solape. */
             ok: probe().channel === 'wp.lives' && golpes > 0 && v1 < v0 };
  }
  try { B.debugInvuln(true); } catch (e) {}
  return { ok: false, motivo: 'no apareció' };
});

t('D4. Lo cobrado coincide con `lives`, y el roce genérico no se cuela', () => {
  /* Se aísla al hostigador (se retiran los demás enemigos en cada fotograma) y
     se mira la contabilidad de causas del propio motor: el daño debe venir
     etiquetado como "charger", y el roce genérico ("contact") debe ser cero.
     Es la comprobación de que la distancia de parada funciona. */
  stage();
  try { B.debugInvuln(false); } catch (e) {}
  const p = player();
  if (!spawn('charger', p.x + 140, p.y)) return { ok: false, motivo: 'no apareció' };
  const c0 = (probe().causes) || {};
  const v0 = lives();
  run(300, () => {
    /* dejar solo al arquetipo */
    for (const e of enemies()) {
      if (e.type !== 'charger') {
        const idx = enemies().indexOf(e);
        B.debugPlaceEnemy(idx, 40, 40);
      }
    }
    holdPlayer(p.x, p.y);
  });
  const c1 = (probe().causes) || {};
  const v1 = lives();
  try { B.debugInvuln(true); } catch (e) {}
  const cobrado = (c1.charger || 0) - (c0.charger || 0);
  const roce = (c1.contact || 0) - (c0.contact || 0);
  /* Si el roce coincide con la invulnerabilidad de un golpe previo, el motor lo
     contabiliza como "absorbido": también es roce, y no debe existir. */
  const absorbido = (c1.absorbido || 0) - (c0.absorbido || 0);
  const perdidas = v0 - v1;
  const declarado = table().charger.lives;
  return {
    declarado,
    cobrado_por_charger: cobrado,
    roce_generico: roce,
    roce_absorbido: absorbido,
    vidas_perdidas: perdidas,
    ok: cobrado > 0 && roce === 0 && absorbido === 0 && perdidas === cobrado * declarado
  };
});

/* ================= E. VULNERABILIDAD Y RECUPERACIÓN ====================== */

t('E1. En la recuperación el hostigador queda vulnerable (nu = 1) y no golpea', () => {
  let visto = null, golpesDuranteRecover = 0;
  for (let rep = 0; rep < 4 && !visto; rep++) {
    stage();
    if (!spawn('charger', player().x + 150, player().y)) continue;
    let idx = -1;
    for (let k = 0; k < 240; k++) {
      B.testStep({ fire: false, aim: 0 }, 1);
      const list = enemies();
      const i = list.findIndex(e => e.type === 'charger');
      if (i < 0) break;
      if (list[i].st === 'recover') { idx = i; break; }
    }
    if (idx < 0) continue;
    const pr = probe();
    const l0 = log().hits;
    B.testStep({ fire: false, aim: 0 }, 4);
    visto = { nu: pr.nuMul ? pr.nuMul[idx] : null, st: pr.enemies[idx].st };
    golpesDuranteRecover += (log().hits - l0);
  }
  B.killAllEnemies();
  return {
    en_recuperacion: visto,
    golpes_en_recuperacion: golpesDuranteRecover,
    ok: !!visto && visto.nu === 1 && golpesDuranteRecover === 0,
    nota: 'nu() devuelve 1 salvo si el enemigo está dentro de la zona de un guardián aliado'
  };
});

t('E2. La recuperación se reinicia sola: recover -> press dentro del mismo slot', () => {
  /* La prueba anterior se conformaba con volver a ver `press`, pero el motor
     RECICLA el slot cuando un enemigo se atasca (`Ld`) y eso rescataría
     cualquier estado colgado. Lo que hay que demostrar es que el propio
     arquetipo sale de `recover` sin que nadie lo rescate: la transición
     recover -> press ocurre con `slot` todavía activo. */
  const reps = [];
  for (let rep = 0; rep < 3; rep++) {
    stage();
    if (!spawn('charger', player().x + 150, player().y)) continue;
    let prev = null, salida = null, rescate = false, visto = {};
    run(420, () => {
      const e = one('charger');
      if (!e) { rescate = true; return; }
      visto[e.st] = (visto[e.st] || 0) + 1;
      if (prev && prev.st === 'recover' && prev.slot) {
        if (!e.slot && e.st === null) rescate = true;      /* lo soltó el motor */
        else if (e.st === 'press' && e.slot) salida = 'press';
      }
      prev = e;
    });
    reps.push({ salida_propia: salida, rescatado_por_el_motor: rescate, estados: visto });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r => r.salida_propia === 'press');
  return { repeticiones: reps, ok };
});

/* ================= F. GUARDIÁN: PULSO ================================== */

t('F1. El pulso alcanza dentro de 180 u y no llega a quien sale durante el aviso', () => {
  const dentro = [], fuera = [], esquiva = [];
  for (let rep = 0; rep < 3; rep++) {
    /* A. Dentro del radio: el pulso debe cobrar. */
    stage();
    if (spawn('bastion', player().x + 120, player().y)) {
      const l0 = archHits('bastion');
      run(300, () => {});
      dentro.push(archHits('bastion') - l0);
    }
    B.killAllEnemies();

    /* B. Fuera del radio (420 u): no debe anunciarse ni golpear. */
    stage();
    let st = player();
    const px = Math.min(st.x + 420, 1700), py = st.y;
    if (spawn('bastion', st.x, st.y)) {
      const l0 = archHits('bastion');
      run(300, () => { holdPlayer(px, py); });
      fuera.push(archHits('bastion') - l0);
    }
    B.killAllEnemies();

    /* C. LA VENTANA DE EVASIÓN: dentro al anunciarse, fuera justo antes del
       pulso. Es la prueba del radio: con un pulso sin límite, o con el aviso
       sin ventana, aquí caería un golpe. */
    stage();
    st = player();
    if (spawn('bastion', st.x + 120, st.y)) {
      const l0 = archHits('bastion');
      let enAviso = false, escape = null;
      run(300, () => {
        const e = one('bastion');
        if (e && e.st === 'telegraph' && !enAviso) {
          enAviso = true;
          escape = { x: Math.min(st.x + 120 + 300, 1700), y: st.y };
        }
        if (escape) holdPlayer(escape.x, escape.y);
      });
      esquiva.push({ anunciado: enAviso, golpes: archHits('bastion') - l0 });
    }
    B.killAllEnemies();
  }
  return {
    dentro_del_radio: dentro,
    fuera_del_radio: fuera,
    esquiva_durante_el_aviso: esquiva,
    ok: dentro.length > 0 && dentro.every(h => h >= 1) &&
        fuera.length > 0 && fuera.every(h => h === 0) &&
        esquiva.length > 0 && esquiva.every(x => x.anunciado && x.golpes === 0)
  };
});

t('F2. El pulso es de área: alcanza al jugador de lado, sin línea libre al centro', () => {
  stage();
  const st = player();
  if (!spawn('bastion', st.x + 150, st.y)) return { ok: false, motivo: 'no apareció' };
  const l0 = archHits('bastion');
  /* Se le deja al lado, en ángulo recto y dentro del radio. */
  const px = st.x + 150, py = st.y + 120;
  let golpes = 0;
  run(300, () => { holdPlayer(px, py); const h = archHits('bastion') - l0; if (h > 0) golpes = h; });
  B.killAllEnemies();
  return { distancia: 120, radio: table().bastion.pulseR, golpes, ok: golpes >= 1 };
});

t('F3. El guardián nunca golpea por contacto: no persigue ni pega cuerpo a cuerpo', () => {
  /* Se le pone encima del jugador durante 6 s. Un `dancer` mataría; el guardián
     solo debe dañar con el pulso, y con aviso. Se comprueba que ningún golpe
     ocurre sin un aviso previo. */
  stage();
  const st = player();
  if (!spawn('bastion', st.x + 8, st.y)) return { ok: false, motivo: 'no apareció' };
  const l0 = archHits('bastion');
  let avisos = 0, golpes = 0;
  run(360, () => {
    const e = one('bastion');
    if (e && e.st === 'telegraph') avisos++;
    golpes = archHits('bastion') - l0;
  });
  const L = log();
  B.killAllEnemies();
  return { golpes, avisos, avisos_con_golpe: L.telegraphOk, avisos_sin_golpe: L.telegraphBad,
           ok: (golpes === 0 || L.telegraphBad === 0) };
});

/* ================= G. MUERTE, LIMPIEZA Y REINICIO ====================== */

t('G1. Matar un arquetipo lo retira del tablero', () => {
  stage();
  const sp = spawn('charger', player().x + 200, player().y);
  if (!sp) return { ok: false, motivo: 'no apareció' };
  const antes = enemies('charger').length;
  /* Se comprueba el retiro REAL: se le quita la vida con el daño del motor a
     través del puente (`debugEnemyHpAt` no aplica daño, así que se usa el
     daño de arma sobre el índice exacto) y se deja correr el tick. */
  let aplicado = null;
  try {
    /* Se usa la explosión REAL del motor en la posición del enemigo: es una
       vía de daño existente, no una inyección de QA. */
    aplicado = B.debugExplodeAt(sp.x, sp.y);
  } catch (e) { aplicado = 'ERR ' + e.message; }
  B.testStep({ fire: false, aim: 0 }, 10);
  const despues = enemies('charger').length;
  return { antes, aplicado, despues, ok: antes === 1 && despues === 0 };
});

t('G2. Reinicio de oleada: no queda ningún arquetipo vivo', () => {
  stage();
  const st = player();
  for (const tipo of ['charger', 'bastion']) spawn(tipo, st.x + 220, st.y + 40);
  const antes = enemies().filter(e => e.type === 'charger' || e.type === 'bastion').length;
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 8);
  const despues = enemies().filter(e => e.type === 'charger' || e.type === 'bastion').length;
  return { antes, despues, ok: antes >= 1 && despues === 0 };
});

t('G3. Reinicio de partida: tabla idéntica y sin fantasmas de arquetipo', () => {
  const T0 = JSON.stringify(table());
  try { B.debugNewRun(); } catch (e) {}
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 4);
  const T1 = JSON.stringify(table());
  const vivos = enemies().filter(e => e.type === 'charger' || e.type === 'bastion').length;
  return { tabla_igual: T0 === T1, vivos, ok: T0 === T1 && vivos === 0 };
});

t('G4. Diez partidas consecutivas con arquetipos: sin fugas ni excepciones', () => {
  const fallos = [];
  for (let i = 0; i < 10; i++) {
    try {
      stage();
      const st = player();
      spawn('charger', st.x + 260, st.y - 30);
      spawn('bastion', st.x - 240, st.y + 30);
      run(60, () => {});
      B.killAllEnemies();
      B.testStep({ fire: false, aim: 0 }, 6);
      const resto = enemies().filter(e => e.type === 'charger' || e.type === 'bastion').length;
      if (resto !== 0) fallos.push({ i, resto });
    } catch (e) { fallos.push({ i, err: String(e && e.message).slice(0, 120) }); }
  }
  return { partidas: 10, fallos, ok: fallos.length === 0 };
});

/* ================= H. CONVIVENCIA Y NO REGRESIÓN ======================= */

t('H1. Convivencia: arquetipos y clásicos en la misma sala', () => {
  stage();
  const st = player();
  spawn('dancer', st.x + 210, st.y + 60);
  spawn('sprinter', st.x - 220, st.y + 60);
  spawn('charger', st.x + 260, st.y - 70);
  spawn('bastion', st.x - 260, st.y - 70);
  const tr = run(150, () => {});
  const tipos = new Set();
  for (const f of tr) for (const e of (f.e || [])) tipos.add(e.type);
  const vivos = enemies().length;
  B.killAllEnemies();
  return { tipos: Array.from(tipos), vivos_finales: vivos, ok: tr.length === 150 };
});

t('H2. Los cuatro tipos clásicos siguen apareciendo', () => {
  stage();
  const st = player();
  const out = {};
  for (const tipo of ['dancer', 'sprinter', 'tank', 'speaker']) {
    out[tipo] = !!spawn(tipo, st.x + 240, st.y + 30);
    B.testStep({ fire: false, aim: 0 }, 8);
  }
  B.killAllEnemies();
  return { aparicion: out, ok: Object.keys(out).every(k => out[k] === true) };
});

t('H3. Las 121 fichas siguen intactas', () => {
  const p = probe();
  return { fichas_ja: p && p.weapons, lista: (B.getWeaponsList() || []).length, ok: p && p.weapons === 121 };
});

t('H4. La composición de las oleadas 1-2 no cambia (los arquetipos entran desde la 3)', () => {
  /* Se lee el motor, no la intención: la puerta de entrada está condicionada a
     `Wo>=3`. Si alguien la quitara, los arquetipos aparecerían en la oleada 1 y
     esta prueba caería. */
  const eng = blocks[5].src;
  const i = eng.indexOf('if(!a&&!l&&Wo>=3&&"dancer"===i&&(window.DD_P41_ARCHETYPES!==false))');
  return { puerta: i >= 0, ok: i >= 0 };
});

/* ================= I. RENDIMIENTO ====================================== */

t('I1. Ocho arquetipos a la vez no hunden el tick', () => {
  stage();
  const st = player();
  let n = 0;
  for (let i = 0; i < 8; i++) {
    const tipo = i % 2 ? 'charger' : 'bastion';
    if (spawn(tipo, st.x + 120 + 40 * i, st.y + 100)) n++;
  }
  const t0 = Date.now();
  for (let k = 0; k < 300; k++) B.testStep({ fire: false, aim: 0 }, 1);
  const ms = Date.now() - t0;
  B.killAllEnemies();
  return { aparecidos: n, total_ms: ms, ms_por_fotograma: +(ms / 300).toFixed(3), ok: n > 0 && ms / 300 < 8 };
});

process.exit(S.report() ? 0 : 1);
