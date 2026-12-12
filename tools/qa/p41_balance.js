/* ===========================================================================
   FASE 04 · P4.1 — BALANZA DE LOS ARQUETIPOS
   Mide lo que el encargo pide comprobar y que las suites de comportamiento no
   contestan:
     1. Cuánto castiga cada arquetipo, en la unidad real del jugador (vidas).
     2. Cuánto tarda el arsenal existente en matarlos (TTK con las bandas 2-4).
     3. Peor caso: 8 arquetipos a la vez contra un jugador quieto.
     4. Si esquivar reduce de verdad el castigo.
   No modifica ninguna ficha ni el balance global: solo mide.
   =========================================================================== */
'use strict';
const H = require('./p41_harness.js');
const { B, archHits } = H;
const S = H.suite('FASE 04 · P4.1 · BALANZA');
const t = S.mide;
const med = H.med;

function freshRun() {
  try { B.debugNewRun(); } catch (e) {}
  B.killAllEnemies();
  B.testStep({ fire: false, aim: 0 }, 3);
}
function loose(type, x, y) {
  const sp = B.debugSpawnEnemyAt(x, y, type);
  if (!sp) return null;
  B.debugFreezeEnemy(sp.index, false);
  return sp;
}
/* Mantiene al jugador en un punto durante `frames`, devolviendo las vidas
   perdidas y si murió. `steer(k)` puede moverlo (esquiva). */
function soak(frames, home, steer) {
  const v0 = B.debugPlayerState().lives;
  let dead = false;
  for (let k = 0; k < frames; k++) {
    const q = B.debugPlayerState();
    if (q.dead) { dead = true; break; }
    if (steer) steer(k, q, home);
    else if (Math.hypot(q.x - home.x, q.y - home.y) > 0.5) B.debugTeleportPlayer(home.x, home.y);
    B.testStep({ fire: false, aim: 0 }, 1);
  }
  const q = B.debugPlayerState();
  return { vidas: v0 - (q.lives || 0), muerto: dead || !!q.dead, v0, v1: q.lives };
}

/* --------------------- 1. CASTIGO AL JUGADOR (vidas) --------------------- */
t('BAL-1. Castigo de un solo arquetipo en 8 s con el jugador quieto (5 medidas)', () => {
  const out = {};
  for (const tipo of ['charger', 'bastion', 'dancer']) {
    const v = [];
    for (let rep = 0; rep < 5; rep++) {
      freshRun();
      try { B.debugInvuln(false); } catch (e) {}
      const p = B.debugPlayerState();
      if (!loose(tipo, p.x + 150, p.y)) continue;
      v.push(soak(480, { x: p.x, y: p.y }).vidas);
    }
    out[tipo] = { mediana: med(v), rango: v.length ? [Math.min(...v), Math.max(...v)] : null, muestras: v };
  }
  try { B.debugInvuln(true); } catch (e) {}
  return out;
});

/* --------------------------- 2. TTK DEL ARSENAL -------------------------- */
t('BAL-2. TTK del arsenal contra cada arquetipo, con la IA activa', () => {
  const armas = ['m1911', 'mp40', 'ak47', 'm16', 'magnum', 'spas12', 'flamer', 'railgun'];
  const out = {};
  for (const tipo of ['charger', 'bastion']) {
    out[tipo] = {};
    for (const id of armas) {
      const tiros = [];
      for (let rep = 0; rep < 3; rep++) {
        freshRun();
        try { B.debugInvuln(true); } catch (e) {}
        if (!B.debugEquipWeapon(id)) continue;
        try { B.weaponTraitsReset(); } catch (e) {}
        B.testStep({ fire: false, aim: 0 }, 3);
        const p = B.getSnapshot();
        if (!loose(tipo, p.player.x + 160, p.fire.originY)) continue;
        for (let k = 0; k < 240; k++) {
          B.testStep({ fire: true, aim: 0 }, 1);
          const vivos = (B.getActors().enemies || []).filter(e => e.type === tipo).length;
          if (vivos === 0) { tiros.push(k); break; }
        }
      }
      out[tipo][id] = tiros.length
        ? { fotogramas: med(tiros), segundos: +(med(tiros) / 60).toFixed(2), n: tiros.length }
        : { sin_baja: true };
    }
  }
  return out;
});

/* ----------------- 3. PEOR CASO: OCHO ENEMIGOS, JUGADOR QUIETO -------------- */
t('BAL-3. Peor caso: 8 arquetipos a la vez contra el jugador quieto (10 s)', () => {
  const casos = {
    '8 hostigadores': Array(8).fill('charger'),
    '4 hostigadores + 4 guardianes': ['charger', 'bastion', 'charger', 'bastion', 'charger', 'bastion', 'charger', 'bastion'],
    '8 guardianes': Array(8).fill('bastion'),
    'control: 8 dancers': Array(8).fill('dancer')
  };
  const out = {};
  for (const nombre of Object.keys(casos)) {
    const v = [];
    for (let rep = 0; rep < 3; rep++) {
      freshRun();
      try { B.debugInvuln(false); } catch (e) {}
      const p = B.debugPlayerState();
      let n = 0;
      casos[nombre].forEach((tipo, i) => {
        const ang = (i / 8) * Math.PI * 2;
        if (loose(tipo, p.x + Math.cos(ang) * 200, p.y + Math.sin(ang) * 200)) n++;
      });
      const r = soak(600, { x: p.x, y: p.y });
      v.push({ vidas: r.vidas, muerto: r.muerto, aparecidos: n });
    }
    out[nombre] = { mediana_vidas: med(v.map(x => x.vidas)), detalle: v };
  }
  try { B.debugInvuln(true); } catch (e) {}
  return out;
});

/* ------------------ 4. ESPERANZA: LA ESQUIVA SE NOTA --------------------- */
t('BAL-4. Esquivar reduce el castigo del hostigador (8 s, 5 medidas)', () => {
  const quieto = [], esquiva = [];
  for (let rep = 0; rep < 5; rep++) {
    for (const modo of ['quieto', 'esquiva']) {
      freshRun();
      try { B.debugInvuln(false); } catch (e) {}
      const p = B.debugPlayerState();
      if (!loose('charger', p.x + 150, p.y)) continue;
      const home = { x: p.x, y: p.y };
      const h0 = archHits('charger');
      const r = soak(480, home, modo === 'esquiva' ? (k, q) => {
        /* Ida y venida perpendicular: 1,5 ciclos por segundo, 160 u. */
        const y = home.y + Math.sin((k / 60) * Math.PI * 3) * 160;
        if (Math.hypot(q.x - home.x, q.y - y) > 0.5) B.debugTeleportPlayer(home.x, y);
      } : null);
      /* Se mide el GOLPE DEL ARQUETIPO, no las vidas: al esquivar teleportando
         el jugador acaba rozando a otros enemigos del director (`causes.contact`)
         y las vidas mezclan las dos cosas. Medido: quieto 2 golpes del
         hostigador / 2 vidas; esquivando 0 golpes del hostigador / 3 vidas de
         contacto. Con vidas la prueba decía "esquivar no reduce" cuando el
         hostigador no acertaba NI UNA vez. */
      (modo === 'quieto' ? quieto : esquiva).push(archHits('charger') - h0);
    }
  }
  try { B.debugInvuln(true); } catch (e) {}
  return {
    quieto: { golpes_del_hostigador: med(quieto), muestras: quieto },
    esquiva: { golpes_del_hostigador: med(esquiva), muestras: esquiva },
    reduce: med(esquiva) < med(quieto)
  };
});

/* ---------------- 5. VALIDACIÓN DE ESCALA DEL ATAQUE ---------------- */
t('BAL-5. La cifra de ficha (46 / 26) no cabe en el canal de vidas', () => {
  const T = H.table();
  const out = {};
  for (const tipo of ['charger', 'bastion']) {
    const A = T[tipo];
    const vidas = B.debugPlayerState().lives;
    out[tipo] = {
      dmgRef: A.dmgRef,
      vidasDelJugador: 3,
      barraEquivalente: +(A.dmgRef / 100).toFixed(2),
      vidasQueCostaria: +(A.dmgRef / (100 / 3)).toFixed(2),
      aplicado: A.lives,
      conversion: +(A.dmgRef / (100 / 3)).toFixed(2),
      justificacion: 'wp cobra vidas enteras: ' + A.dmgRef + '/33,3 = ' + (A.dmgRef / (100 / 3)).toFixed(2) + ' -> ' + A.lives + ' vida'
    };
    void vidas;
  }
  return out;
});

S.report();
process.exit(0);
