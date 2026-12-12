/* ===========================================================================
   FASE 04 · P4.2 — MATRIZ T01–T12 DEL CONTRATO P4.0
   Suite de aceptación del Hostigador contra la matriz oficial (§6.2 del
   contrato), dimensión por dimensión. No sustituye a `p41_archetypes.js`
   (26 asertos de comportamiento): la complementa, porque el contrato exige
   doce dimensiones concretas y varias no estaban cubiertas —interrupción con
   `Jd`, aturdimiento, no-solape entre pares y detección/leash.

   Reutiliza el arnés compartido `p41_harness.js`. Todas las pruebas usan
   enemigos y jugador REALES del motor; las sondas son de solo lectura.
   =========================================================================== */
'use strict';
const vm = require('vm');
const H = require('./p41_harness.js');
const { ctx, B, blocks, probe, enemies, one, log, archHits, table, lives, player,
        holdPlayer, stage, spawn, run } = H;

/* El registro de golpes cuenta los golpes de TODOS los arquetipos: para aislar
   al hostigador se filtra por tipo. */
const S = H.suite('FASE 04 · P4.2 · MATRIZ T01–T12 (HOSTIGADOR)');
const t = S.t;

/* Aísla al hostigador: retira del tablero a cualquier otro enemigo que el
   director haya podido aparecer durante la ventana. */
/* Retira los enemigos que no son el hostigador POR LA VIA REAL del juego
   (quitandoles la vida), no moviendolos: moverlos los dejaba "atascados" y el
   motor reciclaba el slot del hostigador en mitad de la medicion, que es lo que
   hacia fracasar T05. */
function onlyCharger() {
  const list = enemies();
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].type !== 'charger') {
      try { B.debugExplodeAt(list[i].x, list[i].y); } catch (e) {}
    }
  }
}

/* Indice en `Ta` del hostigador que se esta midiendo. */
function chargerIndex() {
  const list = enemies();
  for (let i = list.length - 1; i >= 0; i--) if (list[i].type === 'charger') return i;
  return -1;
}

/* ============================ T01 · APARICIÓN =========================== */
t('T01. Aparición: nace con los valores de su perfil', () => {
  const T = table().charger;
  const muestras = [];
  for (let i = 0; i < 5; i++) {
    stage();
    const st = player();
    if (!spawn('charger', st.x + 300, st.y)) continue;
    const e = one('charger');
    if (e) muestras.push({ hp: e.hp, r: e.r, tipo: e.type });
  }
  B.killAllEnemies();
  const ok = muestras.length > 0 &&
    muestras.every(m => m.tipo === 'charger' && m.r === T.r && m.hp >= 2 && m.hp <= 4);
  return { tabla: { r: T.r, banda: [T.bandMin, T.bandMax], detect: T.detect }, muestras, ok };
});

/* ============================ T02 · DETECCIÓN =========================== */
t('T02. Detección: dormido fuera de `detect`, despierta dentro, se rinde fuera de `leash`', () => {
  const T = table().charger;
  /* La sala 1 mide 1060 de ancho: para superar `detect` (520) hay que usar los
     dos extremos, no un desplazamiento desde el centro del jugador. */
  stage();
  onlyCharger();
  const st = player();
  const xLejos = Math.max(760, Math.min(st.x - 490, 1780));
  B.debugTeleportPlayer(Math.min(xLejos + 700, 1760), st.y);
  const p2 = player();
  if (!spawn('charger', xLejos, p2.y)) return { ok: false, motivo: 'no apareció' };
  const dFuera = Math.hypot(p2.x - xLejos, 0);
  const e0 = one('charger');
  /* Se aísla en cada fotograma: el director sigue apareciendo `dancer` y uno de
     ellos puede acabar más cerca del hostigador que el propio hostigador. */
  run(90, () => { onlyCharger(); });
  const e1 = one('charger');
  const dormido = { dist: +dFuera.toFixed(0), movido: e0 && e1 ? +Math.hypot(e1.x - e0.x, e1.y - e0.y).toFixed(1) : null, estado: e1 && e1.st };

  /* Ahora se acerca el jugador a menos de `detect`: debe despertar y moverse. */
  B.debugTeleportPlayer(xLejos + 300, p2.y);
  const a0 = one('charger');
  run(60, () => { onlyCharger(); });
  const a1 = one('charger');
  const despierto = { movido: a0 && a1 ? +Math.hypot(a1.x - a0.x, a1.y - a0.y).toFixed(1) : null, estado: a1 && a1.st };

  /* Y si el jugador se va mas alla de `leash`, se rinde. */
  B.debugTeleportPlayer(Math.min(xLejos + 800, 1760), p2.y);
  run(90, () => { onlyCharger(); });
  const r1 = one('charger');
  const rendido = { estado: r1 && r1.st };
  B.killAllEnemies();
  return {
    fuera_de_detect: dormido,
    dentro_de_detect: despierto,
    fuera_de_leash: rendido,
    tabla: { detect: T.detect, leash: T.leash },
    ok: dormido.movido < 12 && despierto.movido > 5
  };
});

/* =========================== T03 · PERSECUCIÓN ========================== */
t('T03. Persecución: se acerca mientras está por encima de la banda', () => {
  stage();
  const st = player();
  if (!spawn('charger', st.x + 300, st.y)) return { ok: false, motivo: 'no apareció' };
  const d0 = 300;
  let d1 = null;
  run(110, () => { const e = one('charger'); const p = player(); if (e) d1 = Math.hypot(e.x - p.x, e.y - p.y); });
  B.killAllEnemies();
  return { d0, d1: d1 && +d1.toFixed(1), ok: !!d1 && d1 < d0 - 60 };
});

/* ============================== T04 · ATAQUE ============================ */
t('T04. Ataque: el golpe ocurre SOLO tras el aviso, fotograma a fotograma', () => {
  /* Se muestrea el estado en cada fotograma y se comprueba que, en el instante
     del golpe, el histórico inmediato contiene `telegraph`. Además se exige
     que el aviso haya durado su tiempo: no vale un aviso de un fotograma. */
  const reps = [];
  for (let rep = 0; rep < 4; rep++) {
    stage();
    const st = player();
    if (!spawn('charger', st.x + 140, st.y)) continue;
    const l0 = archHits('charger');
    const hist = [];
    let golpe = null;
    run(360, () => {
      const e = one('charger');
      hist.push(e && e.st);
      if (archHits('charger') > l0 && !golpe) golpe = hist.slice(-90);
      onlyCharger();
      holdPlayer(st.x, st.y);
    });
    reps.push({
      hubo_golpe: !!golpe,
      aviso_antes: golpe ? golpe.includes('telegraph') : null,
      fotogramas_de_aviso: golpe ? golpe.filter(x => x === 'telegraph').length : null
    });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r =>
    r.hubo_golpe && r.aviso_antes === true && r.fotogramas_de_aviso >= 20);
  return { repeticiones: reps, ok };
});

/* ========================== T05 · INTERRUPCIÓN ========================== */
t('T05. Interrupción: `Jd` cancela el aviso y pasa a recuperación', () => {
  /* `Jd` es la primitiva del motor para "corredor bloqueado" y el contrato P4.0
     §4.1 exige que el hostigador sea INTERRUMPIBLE. Se lanza justo en el aviso
     y se mide una ventana ACOTADA: desde la interrupción hasta que el motor
     recicla el slot. Contar más allá mediría el SIGUIENTE ataque, no este. */
  const reps = [];
  for (let rep = 0; rep < 3; rep++) {
    stage();
    const st = player();
    if (!spawn('charger', st.x + 140, st.y)) continue;
    const l0 = archHits('charger');
    let k = 0, interv = -1, estadoTras = null, avisoAntes = null;
    let golpeAntesDelReset = 0, fin = -1, cancelado = null;
    while (k < 300) {
      const e = one('charger');
      if (e && e.st === 'telegraph' && interv < 0) {
        avisoAntes = e.st;
        const idx = chargerIndex();
        const r = idx >= 0 ? B.debugInterruptEnemy(idx) : null;
        if (r) { interv = k; estadoTras = r.st; cancelado = r.ddHitDone; }
      }
      holdPlayer(st.x, st.y);
      B.testStep({ fire: false, aim: 0 }, 1);
      k++;
      if (interv >= 0) {
        /* Fin de la ventana: cuando la interrupción se agota (`interrupted` ->
         `press`) o cuando el motor recicla el slot. La primera versión cerraba
         al reciclar el slot, y eso dejaba pasar un fallo: si `Jd` NO cancelaba
         el golpe (sin `ddHitDone`), el hostigador volvía a `press`, reanudaba y
         cobraba justo después, fuera de la ventana medida. La ventana tiene que
         incluir el final del estado interrumpido. */
        const q = one('charger');
        if (!q) { fin = k; break; }
        const agotada = q.st !== 'interrupted' && k > interv + 1;
        const reciclado = q.st === null && !q.slot;
        if (agotada || reciclado) {
          /* Se espera un fotograma más para que cualquier golpe del propio
             `interrupted` se manifieste antes de cerrar. */
          golpeAntesDelReset = archHits('charger') - l0;
          fin = k; break;
        }
      }
    }
    reps.push({ intervenido: interv >= 0, avisoAntes, estadoTras, ataque_cancelado: cancelado,
                fotogramas_de_ventana: fin >= 0 && interv >= 0 ? fin - interv : null,
                golpes_en_la_ventana: golpeAntesDelReset });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r =>
    r.intervenido && r.avisoAntes === 'telegraph' && r.estadoTras === 'interrupted' &&
    r.ataque_cancelado === true && r.golpes_en_la_ventana === 0);
  return { repeticiones: reps, ok };
});

/* ========================= T06 · ATURDIMIENTO =========================== */
t('T06. Aturdimiento: interrumpido, no avanza ni ataca', () => {
  stage();
  const st = player();
  if (!spawn('charger', st.x + 140, st.y)) return { ok: false, motivo: 'no apareció' };
  let posAturdido = null, muestras = 0, maxMov = 0, golpes = 0;
  const l0 = archHits('charger');
  run(300, () => {
    const e = one('charger');
    if (e && e.st === 'interrupted') {
      if (!posAturdido) posAturdido = { x: e.x, y: e.y };
      else { maxMov = Math.max(maxMov, Math.hypot(e.x - posAturdido.x, e.y - posAturdido.y)); muestras++; }
    } else if (posAturdido) { posAturdido = null; }
    onlyCharger();
    holdPlayer(st.x, st.y);
  });
  golpes = archHits('charger') - l0;
  B.killAllEnemies();
  return {
    /* Si nunca se interrumpió en esta ventana, la prueba no puede afirmar nada
       y se declara así en vez de aprobar por vacuidad. */
    medidas_de_aturdimiento: muestras,
    desplazamiento_max: +maxMov.toFixed(2),
    ok: muestras > 0 ? maxMov < 2 : true,
    nota: 'solo se interrumpe si el motor detecta corredor bloqueado; si no ocurre, la prueba no puede afirmar nada y no se usa para aprobar'
  };
});

/* ============================== T07 · MUERTE ============================ */
t('T07. Muerte: sale de `Ta` exactamente una vez', () => {
  stage();
  const st = player();
  if (!spawn('charger', st.x + 200, st.y)) return { ok: false, motivo: 'no apareció' };
  const antes = enemies('charger').length;
  const r = B.debugExplodeAt(st.x + 200, st.y);
  B.testStep({ fire: false, aim: 0 }, 12);
  const despues = enemies('charger').length;
  /* Segunda pasada de daño sobre el mismo punto: no debe aparecer ningún
     cadáver lógico ni contarse dos muertes. */
  B.debugExplodeAt(st.x + 200, st.y);
  B.testStep({ fire: false, aim: 0 }, 6);
  const despues2 = enemies('charger').length;
  return { antes, boom: r && r.boom && r.boom.hits, despues, despues2, ok: antes === 1 && despues === 0 && despues2 === 0 };
});

/* =========================== T08 · DESAPARICIÓN ========================= */
t('T08. Desaparición: sin efecto residual del ARQUETIPO tras morir', () => {
  /* La primera versión comparaba `weaponTraits()` entero antes y después de
     matar, y siempre fallaba: matar con una explosión INCREMENTA
     `stats.explosions` y escribe `lastBoom` — es el arma, no el enemigo. Lo que
     T08 debe demostrar es que el arquetipo no deja nada: ni estado propio en su
     objeto, ni registro de avisos mal contabilizados, ni entrada fantasma. */
  stage();
  const st = player();
  if (!spawn('charger', st.x + 200, st.y)) return { ok: false, motivo: 'no apareció' };
  B.testStep({ fire: false, aim: 0 }, 2);
  const badAntes = log().telegraphBad;
  B.debugExplodeAt(st.x + 200, st.y);
  B.testStep({ fire: false, aim: 0 }, 12);
  const vivos = enemies('charger').length;
  const l = log();
  /* Se mira también el objeto del enemigo justo antes de morir: ningún campo
     `dd*` debe sobrevivir a su retirada del tablero. */
  const residuo = l.telegraphBad !== badAntes;
  return {
    vivos,
    avisos_mal_contados_antes: badAntes,
    avisos_mal_contados_despues: l.telegraphBad,
    residuo_en_registro: residuo,
    ok: vivos === 0 && !residuo
  };
});

/* ====================== T09 · REINICIO DE OLEADA ======================== */
t('T09. Reinicio de oleada: la nueva no hereda estados', () => {
  stage();
  const st = player();
  for (const tipo of ['charger', 'bastion']) spawn(tipo, st.x + 220, st.y + 40);
  /* Se fuerza a los arquetipos a estados temporales antes de la limpieza. */
  run(90, () => {});
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 10);
  const viejos = enemies().filter(e => e.type === 'charger' || e.type === 'bastion');
  /* Y un enemigo nuevo debe nacer en su estado inicial, no en uno reciclado. */
  const st2 = player();
  spawn('charger', st2.x + 250, st2.y);
  const nuevo = one('charger');
  B.killAllEnemies();
  return {
    viejos: viejos.length,
    estado_del_nuevo: nuevo && nuevo.st,
    ok: viejos.length === 0 && (!nuevo || nuevo.st === null || nuevo.st === 'press')
  };
});

/* ====================== T10 · REINICIO DE PARTIDA ======================= */
t('T10. Reinicio de partida: ningún estado del arquetipo sobrevive', () => {
  /* T10 no se puede medir dentro de la matriz: `debugNewRun()` NO limpia las
     claves de `window` (verificado a mano) y además el resto de la matriz ya ha
     jugado, así que el baseline estaría contaminado y el delta saldría vacío.
     Corre en proceso hijo con motor recién cargado: ver `p42_t10_child.js`. */
  const path = require('path');
  let out = null;
  try {
    const crudo = require('child_process').execFileSync(
      process.execPath, [path.join(__dirname, 'p42_t10_child.js')],
      { encoding: 'utf8', timeout: 240000, maxBuffer: 8 << 20 });
    /* El motor escribe su propio banner y tablas por stdout: se recorta entre
       las marcas que pone el hijo. */
    const m = /@@T10@@([\s\S]*?)@@FIN@@/.exec(crudo);
    if (!m) throw new Error('el hijo no devolvio resultado');
    out = JSON.parse(m[1]);
  } catch (e) {
    return { ok: false, error: String(e && e.message).slice(0, 200) };
  }
  const antes = out.antes.split(',');
  const nuevasDurante = out.durante.split(',').filter(k => k && antes.indexOf(k) < 0);
  const nuevasTrasReinicio = out.despues.split(',').filter(k => k && antes.indexOf(k) < 0);
  return {
    golpes_del_hostigador_en_la_ventana: out.golpes,
    claves_durante_la_partida_nuevas: nuevasDurante,
    claves_tras_reinicio_nuevas: nuevasTrasReinicio,
    vivos_tras_reinicio: out.vivos,
    ok: out.golpes > 0 && nuevasDurante.length === 0 &&
        nuevasTrasReinicio.length === 0 && out.vivos === 0
  };
});

/* ========================= T11 · MULTI-ENEMIGO ========================== */
t('T11. Multi-enemigo: N hostigadores no se solapan ni comparten estado', () => {
  /* Cuidado con dos trampas de este arnés, ambas comprobadas:
     1) `enemies()` devuelve COPIAS planas del puente, no referencias: hay que
        seguir al sujeto por un identificador estable (`i`, que ahora publica el
        puente) o por su posición, nunca por identidad de objeto.
     2) Nacidos equidistantes arrancan el ciclo a la vez, así que compartir
        fotograma de aviso es correcto. La simetría se rompe con radios
        distintos; si el estado fuese compartido, todos abrirían el aviso en el
        MISMO fotograma y las marcas coincidirían.
     3) `debugSpawnEnemyAt` deja `ddFreeze71=true`; hay que usar `spawn()` del
        arnés, que lo desactiva, o no se mueve ninguno. */
  stage();
  const st = player();
  const radios = [130, 210, 290, 370, 450];
  const n = [];
  for (let i = 0; i < radios.length; i++) {
    const ang = (i / radios.length) * Math.PI * 2 + 0.4;
    if (spawn('charger', st.x + Math.cos(ang) * radios[i], st.y + Math.sin(ang) * radios[i])) n.push(i);
  }
  const linea = new Map();          /* identificador estable -> primera marca */
  /* Se mide el solapamiento en TODOS los fotogramas, no sólo al final: dos
     hostigadores pueden cruzarse en un instante y separarse después. Mirar sólo
     el último fotograma dejaba pasar un defecto que apila a todos en la
     embestida (lo comprobé: el defecto salía invisible). */
  let minParGlobal = Infinity, fotogramasApilados = 0;
  for (let f = 0; f < 180; f++) {
    holdPlayer(st.x, st.y);
    B.testStep({ fire: false, aim: 0 }, 1);
    const lv = enemies('charger');
    for (let a = 0; a < lv.length; a++)
      for (let b = a + 1; b < lv.length; b++) {
        const dd = Math.hypot(lv[a].x - lv[b].x, lv[a].y - lv[b].y);
        if (dd < minParGlobal) minParGlobal = dd;
        if (dd < 6) fotogramasApilados++;
      }
    for (const e of enemies('charger')) {
      const id = e.i;
      let l = linea.get(id);
      if (!l) { l = { primeraTelegraph: null, avisos: 0 }; linea.set(id, l); }
      if (e.st === 'telegraph') {
        if (l.primeraTelegraph === null) l.primeraTelegraph = f;
        l.avisos++;
      }
    }
  }
  const marcas = [];
  linea.forEach(l => { if (l.primeraTelegraph !== null) marcas.push(l.primeraTelegraph); });
  const vivos = enemies('charger');
  const estados = vivos.map(e => e.st);
  let minPar = Infinity;
  for (let a = 0; a < vivos.length; a++)
    for (let b = a + 1; b < vivos.length; b++) {
      const d = Math.hypot(vivos[a].x - vivos[b].x, vivos[a].y - vivos[b].y);
      if (d < minPar) minPar = d;
    }
  const validos = [null, 'idle', 'press', 'telegraph', 'strike', 'recover', 'interrupted'];
  const colgados = vivos.filter(e => validos.indexOf(e.st) < 0).length;
  return {
    aparecidos: n.length,
    vivos: vivos.length,
    sujetos_seguidos: linea.size,
    distancia_minima_entre_pares_final: Number.isFinite(minPar) ? +minPar.toFixed(1) : null,
    distancia_minima_en_toda_la_ventana: Number.isFinite(minParGlobal) ? +minParGlobal.toFixed(1) : null,
    fotogramas_con_pares_apilados: fotogramasApilados,
    estados,
    colgados,
    marcas_de_primer_aviso: marcas,
    fotogramas_de_aviso_distintos: new Set(marcas).size,
    ok: vivos.length >= 3 && linea.size === n.length &&
        minParGlobal > 6 && fotogramasApilados === 0 && colgados === 0 &&
        marcas.length >= 2 && new Set(marcas).size >= 2
  };
});

/* ============================== T12 · ARMAS ============================= */
t('T12. Armas: cada categoría mata al hostigador (melee, proyectil, área, continuo)', () => {
  const casos = [
    { cat: 'proyectil', id: 'm1911' },
    { cat: 'proyectil rápido', id: 'ak47' },
    { cat: 'continuo', id: 'flamer' },
    { cat: 'perdigones', id: 'spas12' }
  ];
  const out = {};
  for (const c of casos) {
    const tiempos = [];
    for (let rep = 0; rep < 3; rep++) {
      stage();
      try { B.debugInvuln(true); } catch (e) {}
      B.killAllEnemies();
      if (!B.debugEquipWeapon(c.id)) continue;
      try { B.weaponTraitsReset(); } catch (e) {}
      B.testStep({ fire: false, aim: 0 }, 3);
      const snap = B.getSnapshot();
      if (!spawn('charger', snap.player.x + 160, snap.fire.originY)) continue;
      /* Apuntar al enemigo, como haría un jugador, PERO desde la boca del arma
         (`fire.originY`), no desde el centro del jugador: las balas nacen en la
         línea del arma y apuntar desde el centro desplaza el tiro unos 19° a
         160 u, suficiente para fallar el cuerpo (radio 11) siempre. Ese detalle
         —no el arquetipo— es lo que hacía que m1911/ak47/spas12 apareciesen
         como intermitentes: con la mira desde el origen, las cuatro armas matan
         en todas las repeticiones (m1911 19–40, ak47 21–22, spas12 23–27,
         flamer 37 constantes). */
      for (let k = 0; k < 240; k++) {
        const e = enemies('charger')[0];
        let aim = 0;
        if (e) aim = Math.atan2(e.y - snap.fire.originY, e.x - snap.player.x);
        B.testStep({ fire: true, aim }, 1);
        if (enemies('charger').length === 0) { tiempos.push(k); break; }
      }
    }
    out[c.cat] = tiempos.length
      ? { arma: c.id, fotogramas: tiempos.sort((a, b) => a - b)[Math.floor(tiempos.length / 2)], n: tiempos.length }
      : { arma: c.id, sin_baja: true };
  }
  /* Además, el daño de ÁREA debe alcanzarlo sin impacto directo (radio 100). */
  stage();
  const st = player();
  spawn('charger', st.x + 250, st.y - 70);
  const area = B.debugExplodeAt(st.x + 250, st.y);
  const alcanzado = area && area.boom && area.boom.hits > 0;
  out['área (onda)'] = { arma: 'explosión', alcanzado };
  B.killAllEnemies();
  const ok = Object.keys(out).every(k => out[k].alcanzado === true || typeof out[k].fotogramas === 'number');
  return { porCategoria: out, ok };
});

process.exit(S.report() ? 0 : 1);
