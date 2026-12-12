/* ===========================================================================
   FASE 04 · P4.4 — MATRIZ DEL TIRADOR (`shooter`)

   Contrato P4.0 §4.3: «El `speaker` ya dispara. Para merecer existir, el tirador
   debe requerir línea de visión (`Vd`) y REPOSICIONARSE si la pierde, disparar
   más lento y más fuerte (un disparo cada 2.2 s, aviso 0.7 s), y NO perseguir:
   si el jugador se acerca, retrocede. Diferencia con `speaker`: el `speaker`
   dispara en banda lateral a 190 u/s casi sin apuntar; el tirador apunta con
   MIRA CONGELADA y castiga quedarse quieto en campo abierto.»

   Notas de método (aprendidas en P4.1/P4.2/P4.3 y aplicadas aquí):
     · NADA se mide «porque el enemigo existe»: cada aserto exige que la rama
       concreta se haya ejecutado (estado visto, bala creada, vida perdida).
     · `stage()` deja `debugInvuln(true)`. Toda prueba de DAÑO la apaga.
     · El paso de simulación es 1/60 s exacto (verificado: 260 pasos = 4.333 s),
       así que el tiempo se mide con `probe().time`, no contando fotogramas.
     · Disparo ≠ impacto. El tirador pega por el canal real de bala enemiga
       (`wp("bullet")`), así que DISPARO se cuenta por balas y GOLPE por vidas.
     · La geometría con muro se verifica con `debugLos` en el momento de usarla:
       si el motor cambia de sala, la prueba falla en vez de pasar en vacío.
   =========================================================================== */
'use strict';
const H = require('./p41_harness.js');
const { B, enemies, one, log, player, holdPlayer, stage, spawn, probe } = H;

const S = H.suite('FASE 04 · P4.4 · MATRIZ DEL TIRADOR (shooter)');
const t = S.t;
const TIPO = 'shooter';

/* ------------------------------- ayudas ---------------------------------- */

function snap() { return probe(); }

/* Balas vivas disparadas por el tirador (la sonda las expone desde P4.4). */
function balas() {
  const p = snap();
  return (p && p.bullets ? p.bullets : []).filter(b => b.shooter);
}

function estado() {
  const l = enemies(TIPO);
  return l.length ? l[l.length - 1] : null;
}

function pos() { const l = enemies(TIPO); return l.length ? { x: l[l.length - 1].x, y: l[l.length - 1].y } : null; }

/* Un paso de simulación con el jugador clavado en (x,y). Devuelve lo observado
   en ESE paso: es la unidad con la que se construyen todas las medidas. */
function paso(x, y) {
  holdPlayer(x, y);
  B.testStep({ fire: false, aim: 0 }, 1);
  const p = snap();
  const e = estado();
  return {
    t: p.time,
    e: e ? { x: e.x, y: e.y, st: e.st, stT: e.stT, hp: e.hp, aimLocked: e.aimLocked } : null,
    balas: (p.bullets || []).filter(b => b.shooter),
    vidas: p.lives,
    jugador: p.player
  };
}

/* Escenario canónico: jugador en un punto abierto, tirador a `dist` con línea de
   visión VERIFICADA. Si no hay LOS, la prueba falla en vez de medir otra cosa. */
function montar(dist, opts) {
  const o = opts || {};
  stage();                                   /* deja invulnerabilidad puesta */
  if (o.invuln === false) B.debugInvuln(false);
  const p0 = player();
  const st = o.jugador || { x: p0.x, y: p0.y };
  if (o.jugador) B.debugTeleportPlayer(st.x, st.y);
  const ex = st.x + dist, ey = st.y;
  /* El radio con el que se comprueba la vision es el DEL TIRADOR, no el de la
     sonda: `Vd` mira los props con 0.68*r y un radio distinto cambia el
     veredicto si el jugador esta pegado a un mueble. */
  const RAD = 11;
  const los = B.debugLos(st.x, st.y, ex, ey, RAD);
  if (!spawn(TIPO, ex, ey)) return { ok: false, motivo: 'no apareció' };
  return { ok: true, st, ex, ey, los };
}

/* Corre n pasos. Devuelve el rastro y los contadores que usan casi todas las
   pruebas: disparos (balas nuevas), golpes (vidas perdidas), estados vistos. */
function correr(n, posFn) {
  const out = { disparos: 0, golpes: 0, estados: [], dmin: Infinity, dmax: 0,
                avisos: 0, recorrido: 0, tray: [], balasVivasMax: 0 };
  let prevBalas = balas().length;
  let prevPos = pos();
  let prevSt = null;
  const vidas0 = snap().lives;
  let enAviso = false;
  for (let k = 0; k < n; k++) {
    const p = posFn ? posFn(k) : null;
    const s = paso(p.x, p.y);
    const nb = s.balas.length;
    if (nb > prevBalas) out.disparos += nb - prevBalas;
    if (nb > out.balasVivasMax) out.balasVivasMax = nb;
    prevBalas = nb;
    out.golpes = vidas0 - s.vidas;
    if (!s.e) break;
    out.estados.push(s.e.st);
    if (s.e.st === 'telegraph') { out.avisos++; enAviso = true; } else enAviso = false;
    const d = Math.hypot(s.e.x - p.x, s.e.y - p.y);
    if (d < out.dmin) out.dmin = d;
    if (d > out.dmax) out.dmax = d;
    if (prevPos) out.recorrido += Math.hypot(s.e.x - prevPos.x, s.e.y - prevPos.y);
    prevPos = { x: s.e.x, y: s.e.y };
    out.tray.push({ x: s.e.x, y: s.e.y, st: s.e.st });
    out.ultimo = { x: s.e.x, y: s.e.y, t: s.t };
    prevSt = s.e.st;
  }
  out.estadosUnicos = Array.from(new Set(out.estados.filter(Boolean)));
  return out;
}

/* El jugador se queda clavado en `p`. */
const quieto = p => () => p;

/* ============================ T01 · ADQUISICIÓN ========================== */

t('T01. Adquisición: entra en combate y llega a anunciar a distancia válida', () => {
  const m = montar(300);
  if (!m.ok) return m;
  if (m.los !== true) return { ok: false, motivo: 'sin LOS en el montaje' };
  const r = correr(220, quieto(m.st));
  /* Adquirir DE VERDAD = llega a anunciar (no basta con estar en la lista). */
  return {
    estados: r.estadosUnicos,
    avisos: r.avisos,
    distancia_min: Math.round(r.dmin),
    ok: r.avisos > 0 && r.estadosUnicos.includes('telegraph')
  };
});

/* ============================== T02 · LOS ================================ */

t('T02. Línea de visión real: con muro NO anuncia; sin muro SÍ', () => {
  /* Mismo enemigo, misma distancia (~240 u), misma duración. Lo único que
     cambia es si hay muro entre los dos. Es la prueba que impide el falso
     positivo «no dispara porque está roto»: el caso B demuestra que dispara. */
  const MURO = { a: { x: 710, y: 565 }, b: { x: 950, y: 565 } };
  const losMuro = B.debugLos(MURO.a.x, MURO.a.y, MURO.b.x, MURO.b.y, 11);
  if (losMuro !== false) return { ok: false, motivo: 'la geometría con muro ya no bloquea', losMuro };

  /* --- A: con muro --- */
  stage();
  B.debugTeleportPlayer(MURO.a.x, MURO.a.y);
  if (!spawn(TIPO, MURO.b.x, MURO.b.y)) return { ok: false, motivo: 'no apareció (A)' };
  const A = correr(300, quieto(MURO.a));
  B.killAllEnemies();

  /* --- B: sin muro, a la misma distancia --- */
  stage();
  const pl = player();
  const stB = { x: pl.x, y: pl.y };
  const losLibre = B.debugLos(stB.x, stB.y, stB.x + 240, stB.y, 11);
  if (losLibre !== true) return { ok: false, motivo: 'la geometría libre no tiene LOS', losLibre };
  if (!spawn(TIPO, stB.x + 240, stB.y)) return { ok: false, motivo: 'no apareció (B)' };
  const Bo = correr(300, quieto(stB));

  return {
    los_con_muro: losMuro, los_sin_muro: losLibre,
    con_muro: { avisos: A.avisos, disparos: A.disparos },
    sin_muro: { avisos: Bo.avisos, disparos: Bo.disparos },
    ok: A.avisos === 0 && A.disparos === 0 && Bo.avisos > 0 && Bo.disparos > 0
  };
});

/* ========================= T03 · RESPOSICIONAMIENTO ====================== */

t('T03. Pierde la línea de visión y SE REPOSICIONA hasta recuperarla', () => {
  /* Geometría elegida barriendo la sala con `debugLos`, y con un control
     exigente para que la prueba no pueda pasar por casualidad:
       · el jugador está en (500,500) y TIENE LOS en 18 de las 24 direcciones a
         280 u: recuperar la vista es posible,
       · el tirador nace en (500,780), SIN LOS, y NI ÉL NI NINGÚN PUNTO a 70 u
         suyo ven al jugador: la vista NO se recupera quedándose quieto.
     Por eso «recuperó la LOS» solo puede ocurrir si se movió de verdad.
     La primera versión de esta prueba usaba un punto de nacimiento que ya veía
     al jugador en el primer fotograma y pasaba con el reposicionamiento
     DESACTIVADO: se detectó inyectando el defecto D4. */
  const J = { x: 500, y: 500 }, E = { x: 500, y: 780 };
  const los0 = B.debugLos(J.x, J.y, E.x, E.y, 11);
  if (los0 !== false) return { ok: false, motivo: 'la geometría ya no bloquea', los0 };
  let cerca = 0;
  for (let i = 0; i < 8; i++) {
    const a2 = i * Math.PI / 4;
    if (B.debugLos(J.x, J.y, E.x + Math.cos(a2) * 70, E.y + Math.sin(a2) * 70, 11)) cerca++;
  }
  if (cerca > 0) return { ok: false, motivo: 'el punto de nacimiento ya ve al jugador', cerca };

  stage();
  B.debugTeleportPlayer(J.x, J.y);
  if (!spawn(TIPO, E.x, E.y)) return { ok: false, motivo: 'no apareció' };
  let movido = 0, kRecupero = -1;
  let avisosSinLos = 0, prevSt = null;
  for (let k = 0; k < 700; k++) {
    const s = paso(J.x, J.y);
    if (!s.e) break;
    movido = Math.max(movido, Math.hypot(s.e.x - E.x, s.e.y - E.y));
    const los = B.debugLos(s.e.x, s.e.y, J.x, J.y, 11);
    /* No debe anunciar un disparo mientras no ve al jugador. */
    if (s.e.st === 'telegraph' && los === false) avisosSinLos++;
    if (los === true && kRecupero < 0) { kRecupero = k; break; }
  }
  return {
    los_al_nacer: los0,
    vecindad_del_nacimiento_sin_los: cerca === 0,
    desplazamiento_maximo: Math.round(movido),
    fotograma_de_recuperacion: kRecupero,
    avisos_sin_los: avisosSinLos,
    ok: movido > 40 && kRecupero > 0 && avisosSinLos === 0
  };
});

/* ======================= T04 · DISTANCIA DE COMBATE ===================== */

t('T04. Mantiene su banda de combate propia (ni se pega ni se va)', () => {
  const m = montar(300);
  if (!m.ok) return m;
  if (m.los !== true) return { ok: false, motivo: 'sin LOS' };
  const A = H.table()[TIPO];
  const r = correr(300, quieto(m.st));
  return {
    banda_declarada: [A.bandMin, A.bandMax],
    distancia_min: Math.round(r.dmin),
    distancia_max: Math.round(r.dmax),
    ok: Number.isFinite(r.dmin) && r.dmin >= A.bandMin - 60 && r.dmax <= A.bandMax + 120
  };
});

/* ==================== T05 · REACCIÓN AL ACERCAMIENTO ==================== */

t('T05. Si el jugador invade su distancia de seguridad, RETROCEDE', () => {
  /* Contrato: «no perseguir: si el jugador se acerca, retrocede». Se compara la
     distancia en el momento de pegarse con la distancia al final: si el tirador
     se quedara quieto, o se acercara, la prueba falla. */
  const m = montar(300);
  if (!m.ok) return m;
  const base = correr(120, quieto(m.st));
  const eAntes = base.ultimo;
  const dBanda = Math.hypot(eAntes.x - m.st.x, eAntes.y - m.st.y);
  /* El jugador se planta a 40 u del tirador y ahí se queda. */
  const pegado = { x: eAntes.x - 40, y: eAntes.y };
  const r = correr(150, quieto(pegado));
  const dFinal = Math.hypot(r.ultimo.x - pegado.x, r.ultimo.y - pegado.y);
  return {
    distancia_en_banda: Math.round(dBanda),
    distancia_tras_pegada: Math.round(dFinal),
    estados: r.estadosUnicos,
    se_alejo: r.recorrido > 20,
    ok: r.recorrido > 20 && dFinal > 55
  };
});

/* ====================== T06 · SALE DEL ÁREA DE COMBATE ================== */

t('T06. Si el jugador sale del área de combate, no lo persigue', () => {
  const m = montar(300);
  if (!m.ok) return m;
  const base = correr(120, quieto(m.st));
  const e0 = base.ultimo;
  const lejos = { x: m.st.x - 900, y: m.st.y };
  const r = correr(240, quieto(lejos));
  const deriva = Math.hypot(r.ultimo.x - e0.x, r.ultimo.y - e0.y);
  const dJugador = Math.hypot(r.ultimo.x - lejos.x, r.ultimo.y - lejos.y);
  return {
    deriva_del_puesto: Math.round(deriva),
    distancia_al_jugador: Math.round(dJugador),
    ok: deriva < 260 && dJugador > 600
  };
});

/* ======================= T07 · NO PERSECUCIÓN CONSTANTE ================= */

t('T07. No es un perseguidor: su recorrido es acotado frente al del jugador', () => {
  /* Se lleva al jugador de un extremo al otro delante del tirador. Un
     perseguidor recorrería cientos de unidades; el contrato pide que se
     reproduzca su banda, no que siga al jugador por la sala. */
  const m = montar(300);
  if (!m.ok) return m;
  correr(120, quieto(m.st));
  const r = correr(300, k => ({ x: m.st.x + 260 * Math.sin(k / 60), y: m.st.y }));
  const dFinal = Math.hypot(r.ultimo.x - m.st.x, r.ultimo.y - m.st.y);
  return {
    recorrido_total: Math.round(r.recorrido),
    distancia_final: Math.round(dFinal),
    ok: r.recorrido < 500 && dFinal > 100
  };
});

/* ==================== T08 · RECUPERA TRAS PERDER OBJETIVO =============== */

t('T08. Vuelve a atacar después de perder el objetivo', () => {
  const m = montar(300);
  if (!m.ok) return m;
  const r1 = correr(200, quieto(m.st));
  if (r1.avisos === 0) return { ok: false, motivo: 'no anunció antes de perder al jugador' };
  /* El jugador se marcha fuera del alcance de detección. */
  const fuera = { x: m.st.x - 1200, y: m.st.y };
  correr(180, quieto(fuera));
  /* Y vuelve, en campo abierto. */
  const r2 = correr(300, quieto(m.st));
  return {
    avisos_antes: r1.avisos,
    avisos_despues: r2.avisos,
    disparos_despues: r2.disparos,
    ok: r2.avisos > 0 && r2.disparos > 0
  };
});

/* ============================ T09 · AVISO =============================== */

t('T09. Aviso de 0,70 s y MIRA CONGELADA: quieto el impacto entra', () => {
  /* Contrato §5.4: aviso de 0,70 s con MIRA CONGELADA.
       · el aviso dura 0,70 s, medidos en segundos de simulacion;
       · la mira permanece BLOQUEADA durante TODO el aviso (desde el segundo
         fotograma: el primero aun no ha entrado en la rama) mientras el
         jugador se desplaza de lado 60 u;
       · con el jugador en campo abierto y quieto, el disparo ENTRA. Sin esta
         parte, un arquetipo que nunca acierta pasaria la prueba.
     Dos intentos anteriores fallaron por la PRUEBA, no por el motor, y quedan
     documentados para que no se repitan:
       · contar golpes DENTRO de la ventana del aviso: el impacto llega despues,
         al volar la bala, asi que siempre daba 0 (tambien con la mira rota);
       · esquivar con strafe periodico o apartandose 55 u: a 280 u de distancia
         el bala barre el carril y cada tanto vuelve a encontrar al jugador. Eso
         mide el azar del movimiento, no la mira. */
  const MEDIDAS = [];
  for (let rep = 0; rep < 3; rep++) {
    /* --- FASE 1: aviso largo y mira bloqueada, con el jugador moviendose --- */
    const m1 = montar(300, { invuln: false });
    if (!m1.ok || m1.los !== true) { MEDIDAS.push({ ok: false, motivo: 'montaje 1 sin LOS' }); continue; }
    let tEnt = null, prev = null, dur = null, fotogramasAviso = 0, desvio = 0, avisos = 0;
    for (let k = 0; k < 400; k++) {
      const p = (prev === 'telegraph') ? { x: m1.st.x, y: m1.st.y + 60 } : m1.st;
      const s = paso(p.x, p.y);
      if (!s.e) break;
      if (s.e.st === 'telegraph' && prev !== 'telegraph') { tEnt = s.t; avisos++; fotogramasAviso = 0; }
      if (s.e.st === 'telegraph') {
        if (fotogramasAviso > 0 && !s.e.aimLocked) desvio++;
        fotogramasAviso++;
      } else fotogramasAviso = 0;
      if (prev === 'telegraph' && s.e.st !== 'telegraph' && tEnt != null && dur == null) dur = +(s.t - tEnt).toFixed(2);
      prev = s.e.st;
    }

    /* --- FASE 2: quieto y a la vista, el disparo entra --- */
    const m2 = montar(300, { invuln: false });
    if (!m2.ok || m2.los !== true) { MEDIDAS.push({ ok: false, motivo: 'montaje 2 sin LOS' }); continue; }
    const v2 = snap().lives;
    for (let k = 0; k < 420; k++) { const s = paso(m2.st.x, m2.st.y); if (!s.e) break; }
    const golpes = v2 - snap().lives;

    MEDIDAS.push({ aviso_s: dur, avisos, fotogramas_sin_mira_bloqueada: desvio,
                   golpes_quieto: golpes, tirador_vivo: enemies(TIPO).length > 0,
                   ok: dur != null });
  }
  const A = H.table()[TIPO];
  const dur = MEDIDAS.map(x => x.aviso_s).filter(x => x != null);
  return {
    aviso_declarado: A.telegraph,
    duraciones_medidas: dur,
    detalle: MEDIDAS,
    ok: MEDIDAS.every(x => x.ok) &&
        dur.length === 3 && dur.every(d => Math.abs(d - A.telegraph) <= 0.02) &&
        MEDIDAS.every(x => x.fotogramas_sin_mira_bloqueada === 0) &&
        MEDIDAS.every(x => x.golpes_quieto > 0)
  };
});

/* ========================= T10 · CADENCIA Y DAÑO ======================== */

t('T10. Cadencia de 2,2 s disparo a disparo y daño por el canal real de bala', () => {
  /* «Un disparo cada 2,2 s» (§4.3) se mide como lo que dice: entre proyectil y
     proyectil, no entre avisos. Se cuentan los instantes en que aparece una
     bala nueva del tirador y se comparan los intervalos. El daño se mide con
     la invulnerabilidad APAGADA y contra la vida real del jugador. */
  const m = montar(300, { invuln: false });
  if (!m.ok) return m;
  const instantes = [];
  const v0 = snap().lives;
  let prevB = 0;
  for (let k = 0; k < 620; k++) {
    const s = paso(m.st.x, m.st.y);
    if (!s.e) break;
    const nb = s.balas.length;
    if (nb > prevB) instantes.push(+s.t.toFixed(2));
    prevB = nb;
  }
  const gaps = [];
  for (let i = 1; i < instantes.length; i++) gaps.push(+(instantes[i] - instantes[i - 1]).toFixed(2));
  const A = H.table()[TIPO];
  return {
    disparos: instantes,
    intervalos_disparo_a_disparo: gaps,
    vidas_perdidas: v0 - snap().lives,
    cooldown_declarado: A.cooldown,
    ok: gaps.length >= 2 && gaps.every(g => Math.abs(g - A.cooldown) <= 0.12) && (v0 - snap().lives) >= 1
  };
});

/* ============================ T11 · INTERRUPCIÓN ======================== */

t('T11. Interrupción por `Jd`: cancela el disparo anunciado y no hay disparo', () => {
  /* El contrato declara el tirador INTERRUMPIBLE (§5.4). Se interrumpe cuando
     su aviso va por la mitad y se comprueba que:
       · pasa a `interrupted`,
       · NO sale ninguna bala suya desde la interrupción hasta que deja el
         estado (y `Jd` le da `recover*0.6` = 0,27 s de cancelación),
       · el jugador no pierde vida en esa ventana.
     Sin la segunda y la tercera condición, «interrumpido» sería solo una
     etiqueta, que es exactamente lo que le pasaba al hostigador en P4.1.
     La ventana se abre en la interrupción y se cierra al SALIR de
     `interrupted`; antes se cerraba con el primer estado distinto y dejaba
     entrar el disparo legítimo del ciclo siguiente (fallo intermitente). */
  const reps = [];
  for (let rep = 0; rep < 5; rep++) {
    const m = montar(300, { invuln: false });
    if (!m.ok) continue;
    const v0 = snap().lives;
    let intervino = false, estadoTras = null, disparosTras = 0, prevB = 0;
    let ventana = false, vidasEnVentana = 0, vidasPrev = v0, salida = null;
    for (let k = 0; k < 300; k++) {
      const e0 = estado();
      if (!intervino && e0 && e0.st === 'telegraph' && (e0.stT || 0) <= 0.35) {
        const r = B.debugInterruptEnemy(e0.i);
        intervino = true;
        estadoTras = r ? r.st : null;
        prevB = balas().length;
        ventana = true;
      }
      const s = paso(m.st.x, m.st.y);
      if (!s.e) break;
      const nb = s.balas.length;
      if (ventana && nb > prevB) disparosTras += nb - prevB;
      prevB = nb;
      if (ventana && s.vidas < vidasPrev) { vidasEnVentana += vidasPrev - s.vidas; vidasPrev = s.vidas; }
      if (ventana && s.e.st !== 'interrupted') { salida = s.e.st; ventana = false; }
    }
    reps.push({ intervino, estado_tras_Jd: estadoTras, estado_al_salir: salida,
                disparos_en_la_ventana: disparosTras, vidas_en_la_ventana: vidasEnVentana });
  }
  const ok = reps.length === 5 && reps.every(r =>
    r.intervino && r.estado_tras_Jd === 'interrupted' && r.estado_al_salir !== null &&
    r.disparos_en_la_ventana === 0 && r.vidas_en_la_ventana === 0);
  return { repeticiones: reps, ok };
});

/* ====================== T12 · MUERTE Y LIMPIEZA ========================= */

t('T12. Muerte: desaparece, deja de disparar y no deja estado', () => {
  const m = montar(300, { invuln: false });
  if (!m.ok) return m;
  const r1 = correr(200, quieto(m.st));
  if (r1.avisos === 0) return { ok: false, motivo: 'no llegó a atacar: la prueba no probaría nada' };
  const e = estado();
  if (!e) return { ok: false, motivo: 'sin sujeto' };
  B.debugExplodeAt(e.x, e.y);
  const r2 = correr(180, quieto(m.st));
  return {
    avisos_antes_de_morir: r1.avisos,
    vivos_despues: enemies(TIPO).length,
    disparos_despues_de_morir: r2.disparos,
    balas_suyas_restantes: balas().length,
    ok: enemies(TIPO).length === 0 && r2.disparos === 0
  };
});

/* ================= T13 · COEXISTENCIA CON OTROS ARQUETIPOS ============= */

t('T13. Coexiste con Hostigador y Guardián sin interferencias', () => {
  stage();
  const p = player();
  const st = { x: p.x, y: p.y };
  if (!spawn(TIPO, st.x + 300, st.y)) return { ok: false, motivo: 'sin tirador' };
  spawn('charger', st.x + 120, st.y - 210);
  spawn('bastion', st.x - 230, st.y);
  if (enemies('charger').length === 0 || enemies('bastion').length === 0) {
    return { ok: false, motivo: 'faltó algún arquetipo de control' };
  }
  const est = { shooter: new Set(), charger: new Set(), bastion: new Set() };
  let minEntre = Infinity, apilados = 0, disparos = 0, prevB = balas().length;
  /* Ventana larga a proposito: el director sigue metiendo enemigos y el turno
     de ataque ROTA. En 240 fotogramas se observaba a veces la rotacion y a
     veces no (3 de 12 medidas con 0 disparos), lo que hacia la prueba
     intermitente. Con 600 la rotacion completa entra siempre, y de paso se
     mide que el tirador no queda desplazado de forma permanente. */
  for (let k = 0; k < 600; k++) {
    const s = paso(st.x, st.y);
    const l = enemies();
    for (const e of l) if (est[e.type]) est[e.type].add(e.st);
    for (let a = 0; a < l.length; a++)
      for (let b2 = a + 1; b2 < l.length; b2++) {
        const d = Math.hypot(l[a].x - l[b2].x, l[a].y - l[b2].y);
        if (d < minEntre) minEntre = d;
        if (d < 6) apilados++;
      }
    const nb = s.balas.length;
    if (nb > prevB) disparos += nb - prevB;
    prevB = nb;
  }
  const vivos = { shooter: enemies('shooter').length, charger: enemies('charger').length, bastion: enemies('bastion').length };
  const activo = k => Array.from(est[k]).some(s => s && s !== 'idle');
  return {
    vivos,
    distancia_minima_entre_pares: Math.round(minEntre),
    fotogramas_apilados: apilados,
    disparos_del_tirador: disparos,
    shooter_activo: activo('shooter'),
    charger_activo: activo('charger'),
    bastion_activo: activo('bastion'),
    ok: vivos.shooter >= 1 && vivos.charger >= 1 && vivos.bastion >= 1 &&
        apilados === 0 && disparos > 0 && activo('shooter') && activo('charger')
  };
});

/* ============================== T14 · FICHA ============================= */

t('T14. Ficha del arquetipo conforme a §4.3 y §5.4', () => {
  const A = H.table()[TIPO];
  if (!A) return { ok: false, motivo: 'no existe en DD_ARCHETYPES' };
  const congelada = (snap().frozen === true);
  /* §5.3: el tirador muere de UN impacto. Se comprueba en el cuerpo REAL que
     nace el motor, no solo en la tabla: si `iu()` le diera otra vida, la ficha
     diria una cosa y el juego otra. */
  stage();
  const sp = spawn(TIPO, player().x + 260, player().y);
  const cuerpo = enemies(TIPO)[0];
  return {
    ficha: A,
    tabla_congelada: congelada,
    vida_al_nacer: cuerpo ? cuerpo.hp : null,
    vida_maxima_al_nacer: cuerpo ? cuerpo.maxHp : null,
    spawn_hp: sp ? sp.hp : null,
    ok: A.telegraph === 0.7 && A.cooldown === 2.2 && A.lives === 1 &&
        A.losRequired === true && A.safeMin < A.bandMin && A.bandMin < A.bandMax &&
        !!cuerpo && cuerpo.hp === 1 && cuerpo.maxHp === 1
  };
});

process.exit(S.report() ? 0 : 1);
