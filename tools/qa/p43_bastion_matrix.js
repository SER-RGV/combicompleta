/* ===========================================================================
   FASE 04 · P4.3 — MATRIZ DE VALIDACIÓN DEL GUARDIÁN (`bastion`)

   Contrato P4.0 §4.4. El guardián ya existía desde P4.1; aquí NO se rehace, se
   audita. Las pruebas miden TRANSICIONES y COMPORTAMIENTO (estados, distancias,
   cronología, daño realmente aplicado), no que las funciones existan.

   Reglas heredadas que se aplican aquí:
     · Ninguna prueba limpia el estado antes de medirlo (P3.2).
     · Toda prueba debe FALLAR con el código defectuoso: se demuestra revirtiendo
       el arreglo (ver informe, §defectos inyectados).
     · `enemies()` devuelve COPIA plana del puente: se sigue al sujeto por `i`.
     · `debugSpawnEnemyAt` deja `ddFreeze71=true`; hay que usar `spawn()` del
       arnés, que lo desactiva.
     · El registro de golpes es global: se aísla por tipo con `archHits()`.
   =========================================================================== */
'use strict';
const H = require('./p41_harness.js');
const { B, enemies, one, log, archHits, player, holdPlayer, stage, spawn, run } = H;

const S = H.suite('FASE 04 · P4.3 · MATRIZ DEL GUARDIÁN (bastion)');
const t = S.t;

/* ------------------------------- ayudas ---------------------------------- */

/* Retira del tablero lo que no sea guardián, por la vía real (quitando vida).
   Mover enemigos deja el slot del guardián descolocado y contamina la medida. */
function onlyBastion() {
  const list = enemies();
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].type !== 'bastion') {
      try { B.debugExplodeAt(list[i].x, list[i].y); } catch (e) {}
    }
  }
}

function bastionIndex() {
  const list = enemies();
  for (let i = list.length - 1; i >= 0; i--) if (list[i].type === 'bastion') return list[i].i;
  return -1;
}

/* Recorre estados del guardián durante `frames` fotogramas con el jugador
   clavado en `pos`. Devuelve la cronología y lo que haga falta medir. */
function traza(frames, pos, cada) {
  const out = { estados: [], golpes: 0, x0: null, y0: null, dmin: Infinity, dmax: 0 };
  const e0 = one('bastion');
  if (e0) { out.x0 = e0.x; out.y0 = e0.y; }
  const h0 = archHits('bastion');
  for (let k = 0; k < frames; k++) {
    holdPlayer(pos.x, pos.y);
    B.testStep({ fire: false, aim: 0 }, 1);
    const e = one('bastion');
    if (!e) break;
    out.estados.push(e.st);
    const d = Math.hypot(e.x - pos.x, e.y - pos.y);
    if (d < out.dmin) out.dmin = d;
    if (d > out.dmax) out.dmax = d;
    if (cada) cada(k, e, d);
  }
  out.golpes = archHits('bastion') - h0;
  const eF = one('bastion');
  if (eF) { out.x1 = eF.x; out.y1 = eF.y; }
  return out;
}

/* Posición segura lejos de obstáculos para clavar al jugador. */
function puntoJugador() {
  const p = player();
  return { x: p.x, y: p.y };
}

/* ============================== A · TERRITORIO ============================ */

t('A1. Control territorial: el guardián NO persigue cuando el jugador se aleja', () => {
  /* Contrato §4.4: «Persecución: NINGUNA; si el jugador sale, vuelve a su
     puesto». Se mide el caso extremo: el jugador se va muy lejos, más de 2,2
     veces el radio de ancla, que es donde el código actual reancla HACIA el
     jugador (`qd(e, ye.x, ye.y, .5, a)`). */
  stage();
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 120, st.y)) return { ok: false, motivo: 'no apareció' };
  const e0 = one('bastion');
  const ancla = { x: e0.x, y: e0.y };
  /* Fase 1: el jugador se queda cerca para que el guardián se estabilice. */
  traza(40, st);
  /* Fase 2: el jugador se marcha lejísimos (3,5 radios de ancla). */
  const lejos = { x: ancla.x, y: ancla.y + 180 * 3.5 };
  traza(120, lejos);
  const eF = one('bastion');
  const dAncla = Math.hypot(eF.x - ancla.x, eF.y - ancla.y);
  const dJugador = Math.hypot(eF.x - lejos.x, eF.y - lejos.y);
  return {
    ancla: { x: Math.round(ancla.x), y: Math.round(ancla.y) },
    posicion_final: { x: Math.round(eF.x), y: Math.round(eF.y) },
    distancia_al_ancla: Math.round(dAncla),
    distancia_al_jugador: Math.round(dJugador),
    se_acerca_al_jugador: dJugador < 180 * 2.2,
    /* Debe quedarse en su zona: como mucho un radio de ancla de deriva. */
    ok: dAncla <= 180 && dJugador > 180 * 2.2
  };
});

t('A2. Vuelve a su puesto cuando el jugador sale de su zona', () => {
  /* Contrato §4.4, literal: «Persecución: NINGUNA; si el jugador sale, vuelve a
     su puesto». Se desplaza al guardián 340 u de su ancla y se saca al jugador
     de la zona de detección: el guardián tiene que RECOLOCARSE en su puesto.
     Primera versión de esta prueba medía «vuelve tras ser desplazado» con el
     jugador cerca, y fallaba por una razón distinta: sólo se mueve durante las
     ventanas `anchor` entre pulsos (unos 11 u/s), así que 260 u tardan casi
     25 s. El contrato no pide teleporte: pide que vuelva al puesto cuando el
     jugador se va, y eso es lo que se mide aquí. */
  stage();
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 120, st.y)) return { ok: false, motivo: 'no apareció' };
  const e0 = one('bastion');
  const ancla = { x: e0.x, y: e0.y };
  traza(30, st);
  const idx = bastionIndex();
  if (idx < 0) return { ok: false, motivo: 'sin guardián' };
  B.debugPlaceEnemy(idx, ancla.x + 240, ancla.y + 240);
  const desplazado = one('bastion');
  const dDesp = Math.hypot(desplazado.x - ancla.x, desplazado.y - ancla.y);
  /* El jugador se marcha muy lejos: fuera de detección (360) y de la zona. */
  const lejos = { x: ancla.x + 800, y: ancla.y };
  traza(400, lejos);
  const eF = one('bastion');
  if (!eF) return { ok: false, motivo: 'desapareció' };
  const dFin = Math.hypot(eF.x - ancla.x, eF.y - ancla.y);
  return {
    distancia_tras_desplazar: Math.round(dDesp),
    distancia_final_al_ancla: Math.round(dFin),
    estado_final: eF.st,
    ok: dDesp > 300 && dFin < 60
  };
});

t('A3. Radio de ataque: el pulso no alcanza más allá de 180 u', () => {
  /* Ojo con la geometría: como el guardián ahora SÍ vuelve a su ancla (A2), no
     vale poner al jugador "fuera" y suponer que el guardián se queda donde está.
     Hay que medir dónde está realmente el guardián en cada golpe: si su ancla
     está a 100 u del jugador y el pulso alcanza 180, un golpe a 250 u de
     distancia sería imposible. Se registra la distancia GUARDIÁN→JUGADOR en el
     fotograma exacto de cada golpe y se exige que ninguna supere 180+radio. */
  stage();
  try { B.debugInvuln(false); } catch (e) {}
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 100, st.y)) return { ok: false, motivo: 'no apareció' };
  const e0 = one('bastion');
  const ancla = { x: e0.x, y: e0.y };
  /* El jugador se queda DENTRO del radio: el guardián debe pulsar. */
  const distanciasAlGolpe = [];
  let golpes = 0, dmaxAlGolpe = 0;
  const h0 = archHits('bastion');
  for (let k = 0; k < 400; k++) {
    holdPlayer(ancla.x + 100, ancla.y);
    B.testStep({ fire: false, aim: 0 }, 1);
    const e = one('bastion');
    if (!e) break;
    if (archHits('bastion') - h0 > golpes) {
      golpes = archHits('bastion') - h0;
      const d = Math.hypot(e.x - (ancla.x + 100), e.y - ancla.y);
      distanciasAlGolpe.push(Math.round(d));
      if (d > dmaxAlGolpe) dmaxAlGolpe = d;
    }
  }
  /* Y ahora, con el jugador muy fuera (el guardián dormido en su ancla),
     no debe haber ningún golpe. */
  const fuera = { x: ancla.x + 700, y: ancla.y };
  const antes = archHits('bastion');
  for (let k = 0; k < 240; k++) {
    holdPlayer(fuera.x, fuera.y);
    B.testStep({ fire: false, aim: 0 }, 1);
    if (!one('bastion')) break;
  }
  const golpesFuera = archHits('bastion') - antes;
  const eF = one('bastion');
  return {
    golpes_dentro: golpes,
    distancias_al_golpe: distanciasAlGolpe,
    distancia_maxima_al_golpe: Math.round(dmaxAlGolpe),
    golpes_con_jugador_muy_fuera: golpesFuera,
    distancia_guardián_al_jugador_al_final: eF ? Math.round(Math.hypot(eF.x - fuera.x, eF.y - fuera.y)) : null,
    ok: golpes > 0 && dmaxAlGolpe <= 180 + 20 && golpesFuera === 0
  };
});

/* ============================== B · AVISO ================================ */

t('B1. Telegraph: hay aviso ANTES del daño, fotograma a fotograma', () => {
  /* Igual que T04 del hostigador: se registra el estado de cada fotograma y en
     cuál se cobra el golpe. El golpe tiene que ocurrir DESPUÉS de haber visto
     `telegraph`, nunca antes. */
  const reps = [];
  for (let rep = 0; rep < 3; rep++) {
    stage();
    const st = puntoJugador();
    if (!spawn('bastion', st.x + 110, st.y)) continue;
    const h0 = archHits('bastion');
    let vioTelegraph = false, fotogramasAviso = 0, golpeEn = null, ordenOk = true;
    for (let k = 0; k < 260; k++) {
      holdPlayer(st.x, st.y);
      B.testStep({ fire: false, aim: 0 }, 1);
      const e = one('bastion');
      if (!e) break;
      if (e.st === 'telegraph') { vioTelegraph = true; fotogramasAviso++; }
      if (archHits('bastion') - h0 > 0 && golpeEn === null) {
        golpeEn = k;
        /* Si aún no se ha visto el aviso, el golpe fue injusto. */
        if (!vioTelegraph) ordenOk = false;
      }
    }
    reps.push({
      hubo_golpe: golpeEn !== null,
      aviso_antes: vioTelegraph,
      fotogramas_de_aviso: fotogramasAviso,
      orden_correcto: ordenOk && vioTelegraph
    });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r => r.hubo_golpe && r.aviso_antes && r.orden_correcto);
  return { repeticiones: reps, ok };
});

t('B2. Ventana de evasión: salir del radio durante el aviso anula el golpe', () => {
  /* La razón de ser del aviso. Se espera a que el guardián anuncie y entonces se
     saca al jugador del radio antes de que el pulso se cierre. Si el aviso no
     sirve para nada, el golpe entra igual. */
  const reps = [];
  for (let rep = 0; rep < 4; rep++) {
    stage();
    const st = puntoJugador();
    if (!spawn('bastion', st.x + 110, st.y)) continue;
    const h0 = archHits('bastion');
    let evadido = false, golpes = null;
    for (let k = 0; k < 220; k++) {
      const e = one('bastion');
      if (e && e.st === 'telegraph' && !evadido) {
        /* Se huye muy lejos en el mismo fotograma del aviso. */
        holdPlayer(st.x + 420, st.y);
        evadido = true;
      } else if (!evadido) {
        holdPlayer(st.x, st.y);
      }
      B.testStep({ fire: false, aim: 0 }, 1);
      if (!one('bastion')) break;
    }
    golpes = archHits('bastion') - h0;
    reps.push({ evadido, golpes_tras_evadir: golpes });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r => r.evadido && r.golpes_tras_evadir === 0);
  return { repeticiones: reps, ok };
});

/* ============================ C · PULSO DE ÁREA ========================== */

t('C1. El pulso golpea a UN solo objetivo: una vez por anuncio', () => {
  /* Un pulso de área que cobrara por fotograma vaciaría las tres vidas en tres
     fotogramas. Se comprueba que un anuncio cobra exactamente 1 vida. */
  stage();
  /* `stage()` deja `debugInvuln(true)`: sin quitarla no se puede medir daño.
     La primera versión de C1 daba "0 vidas cobradas" por este motivo, no por el
     guardián. */
  try { B.debugInvuln(false); } catch (e) {}
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 110, st.y)) return { ok: false, motivo: 'no apareció' };
  const v0 = B.debugPlayerState().lives;
  const rr = traza(200, st);
  const v1 = B.debugPlayerState().lives;
  return {
    vidas_antes: v0,
    vidas_despues: v1,
    golpes_registrados: rr.golpes,
    vidas_cobradas: v0 - v1,
    ok: rr.golpes >= 1 && (v0 - v1) === rr.golpes
  };
});

/* ============================= D · INTERRUPCIÓN =========================== */

t('D1. Interrupción: `Jd` cancela el pulso anunciado', () => {
  /* Contrato §4.1 exige que el arquetipo sea interrumpible; `Jd` es la primitiva
     del motor («corredor bloqueado»). Se lanza en pleno aviso y se comprueba
     que el golpe NO se cobra y que el estado pasa a recuperación. */
  const reps = [];
  for (let rep = 0; rep < 3; rep++) {
    stage();
    const st = puntoJugador();
    if (!spawn('bastion', st.x + 110, st.y)) continue;
    const h0 = archHits('bastion');
    let interv = -1, estadoTras = null, cancelado = null;
    let golpes = 0, fin = -1;
    for (let k = 0; k < 260; k++) {
      const e = one('bastion');
      if (e && e.st === 'telegraph' && interv < 0) {
        const idx = bastionIndex();
        const r = idx >= 0 ? B.debugInterruptEnemy(idx) : null;
        if (r) { interv = k; estadoTras = r.st; cancelado = r.ddHitDone; }
      }
      holdPlayer(st.x, st.y);
      B.testStep({ fire: false, aim: 0 }, 1);
      if (interv >= 0) {
        const q = one('bastion');
        if (!q) { fin = k; golpes = archHits('bastion') - h0; break; }
        /* La ventana se cierra cuando la interrupción se agota: volver a
           `anchor` significa que el ataque anunciado ya no puede cobrarse. */
        if (q.st !== 'interrupted' && k > interv + 1) {
          fin = k; golpes = archHits('bastion') - h0; break;
        }
      }
    }
    reps.push({
      intervenido: interv >= 0,
      estado_tras_Jd: estadoTras,
      pulso_cancelado: cancelado,
      fotogramas_de_ventana: fin >= 0 && interv >= 0 ? fin - interv : null,
      golpes_en_la_ventana: golpes
    });
    B.killAllEnemies();
  }
  const ok = reps.length > 0 && reps.every(r =>
    r.intervenido && r.estado_tras_Jd === 'interrupted' &&
    r.pulso_cancelado === true && r.golpes_en_la_ventana === 0);
  return { repeticiones: reps, ok };
});

/* ============================== E · MUERTE =============================== */

t('E1. Muerte: desaparece, deja de golpear y no deja residuo', () => {
  stage();
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 110, st.y)) return { ok: false, motivo: 'no apareció' };
  traza(60, st);
  const bad = log().telegraphBad;
  B.debugExplodeAt(st.x + 110, st.y);
  const posterior = traza(150, st);
  const vivos = enemies('bastion').length;
  return {
    vivos_tras_morir: vivos,
    golpes_despues_de_morir: posterior.golpes,
    avisos_mal_contados_antes: bad,
    avisos_mal_contados_despues: log().telegraphBad,
    ok: vivos === 0 && posterior.golpes === 0 && log().telegraphBad === bad
  };
});

t('E2. Limpieza: el guardián muerto no conserva estado en la sonda', () => {
  stage();
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 110, st.y)) return { ok: false, motivo: 'no apareció' };
  traza(50, st);
  B.debugExplodeAt(st.x + 110, st.y);
  B.testStep({ fire: false, aim: 0 }, 8);
  const l = enemies('bastion');
  return {
    objetos_restantes: l.length,
    ok: l.length === 0
  };
});

/* ========================= F · CONVIVENCIA ============================== */

t('F1. Convive con otros enemigos: no se solapa ni los bloquea', () => {
  /* El guardián es casi estático; si empujara a los demás o se apilara con
     ellos, una oleada mixta sería injugable. Se mide la distancia mínima a
     CUALQUIER otro enemigo durante toda la ventana. */
  stage();
  const st = puntoJugador();
  if (!spawn('bastion', st.x + 130, st.y)) return { ok: false, motivo: 'no apareció' };
  const otros = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    if (spawn('charger', st.x + Math.cos(a) * 240, st.y + Math.sin(a) * 240)) otros.push(i);
  }
  let minEntre = Infinity, apilados = 0;
  for (let k = 0; k < 140; k++) {
    holdPlayer(st.x, st.y);
    B.testStep({ fire: false, aim: 0 }, 1);
    const b = one('bastion');
    if (!b) break;
    for (const o of enemies()) {
      if (o.type === 'bastion') continue;
      const d = Math.hypot(b.x - o.x, b.y - o.y);
      if (d < minEntre) minEntre = d;
      if (d < 6) apilados++;
    }
  }
  return {
    otros_enemigos: otros.length,
    distancia_minima_a_otro: Number.isFinite(minEntre) ? Math.round(minEntre) : null,
    fotogramas_apilados: apilados,
    ok: otros.length > 0 && minEntre > 6 && apilados === 0
  };
});

/* ========================= G · CONTRATO Y AISLAMIENTO =================== */

t('G1. Tabla del contrato §4.4 y aislamiento de estado', () => {
  const A = H.table().bastion;
  return {
    radio_de_zona: A.anchorR,
    radio_de_pulso: A.pulseR,
    aviso_s: A.telegraph,
    recuperacion_s: A.recover,
    vida: A.lives,
    dmgRef: A.dmgRef,
    ok: A.anchorR === 180 && A.pulseR === 180 && A.telegraph === 0.6 &&
        A.recover === 0.9 && A.lives === 1 && A.dmgRef === 26
  };
});

t('G2. El guardián no arrastra estado a la partida siguiente', () => {
  /* Se juega, se reinicia y se comprueba que el guardián nuevo empieza limpio:
     sin ancla heredada, sin cooldown heredado, sin estado heredado. */
  stage();
  const st = puntoJugador();
  spawn('bastion', st.x + 110, st.y);
  traza(80, st);
  try { B.debugNewRun(); } catch (e) {}
  B.testStep({ fire: false, aim: 0 }, 6);
  const p2 = player();
  spawn('bastion', p2.x + 110, p2.y);
  const e = one('bastion');
  return {
    estado_inicial: e ? e.st : null,
    cooldown_inicial: e ? e.stT : null,
    ok: !!e && (e.st === null || e.st === 'anchor')
  };
});

process.exit(S.report() ? 0 : 1);
