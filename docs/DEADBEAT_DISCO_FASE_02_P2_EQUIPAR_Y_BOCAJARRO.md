# DEADBEAT DISCO — FASE 02 · P2: equipar por la puerta del motor y geometría a bocajarro

**Fecha:** 2026-12-10
**Rama:** `arena/cc4231e7-combicompleta` (base `main` @ `0133b3aa`)
**Alcance:** dos defectos encontrados **auditando P1** (equipar armas y disparo en contacto).
**No** se toca HUB, campaña, economía, guardados, esquiva, cámara, IA ni `DD_DICE`.

---

## 1. Defecto P0 — equipar un arma congelaba el bucle

### 1.1 Causa raíz

El módulo orgánico v3.2 envuelve el rig de armas del motor y le añade
`setWeapon(id)` / `equip(id)`. Las dos funciones escribían el campo **a mano**:

```js
setWeapon: function (id) {
  if (Yo && ja[id]) { const prev = Yo.weapon; Yo.weapon = id; ... }   // ← atajo
}
```

`Yo.weapon` es solo la etiqueta del arma equipada. El estado real de la armería
vive en `Dt.slots[arma]` (`kills`, `rank`) y lo crea **exclusivamente** `cd()`.
Escribir el campo por fuera deja `Dt.slots[id] === undefined`, y el bloque de
cadencia de `Tf()` hace:

```js
const b = 1 + .03 * (Dt.slots[Yo.weapon].rank - 1);   // TypeError
```

Consecuencia: **el primer fotograma después de equipar lanza `TypeError` y el
bucle se detiene**. El arma nueva no llegaba a usarse nunca y la partida quedaba
congelada. Afecta a cualquier consumidor del rig: el botón «EQUIPAR EN VIVO»
del depurador (`v32-equip-live`), `weaponRig.equip` desde consola y cualquier
módulo de UI que use el rig como puerta de armas.

### 1.2 Reproducción (antes de la corrección)

```
RIG on DMO: true 3.2.0-organic function function 120
BEFORE m1911 interval 0.2857
setWeapon(mp40) -> true
AFTER_STEP err= TypeError: Cannot read properties of undefined (reading 'rank')
PLAY_ERR  TypeError: Cannot read properties of undefined (reading 'rank')
```

El `setWeapon` devolvía `true` —mentía— y la simulación ya no avanzaba.

### 1.3 Corrección (cambio mínimo)

Una sola puerta: `cd(id, false)`, que es la función del motor que ya usan la
tienda, el loot y la estación. `cd()` crea el slot, publica las estadísticas en
`Oa`, aplica el enfriamiento de cambio y respeta el tope de dos armas y la
propiedad del arma.

```js
const equipOrganic = function (id) {
  if (!Yo || !ja || !ja[id]) return false;
  const prev = Yo.weapon;
  let ok = false;
  try { ok = cd(id, false) === true; } catch (e) { ok = false; }
  if (!ok) return false;
  if (prev !== id) { try { pAnim.triggerWeaponSwitch(prev, id); } catch (e) {} }
  return true;
};
...
setWeapon: equipOrganic,
equip: equipOrganic
```

Se conserva el disparo de la animación de cambio (`triggerWeaponSwitch`) que ya
tenía el parche. No se añade estado nuevo ni se cambia el diseño de la armería.

### 1.4 Verificación (después)

```
RIG on DMO: true 3.2.0-organic function function 120
BEFORE m1911 interval 0.2857
setWeapon(mp40) -> true
AFTER_STEP err= null
AFTER mp40 interval 0.1111
PLAYED bullets 2 shots 2
```

Regresión automatizada: **B16** (suite de arranque) y **S21** (suite estática).

---

## 2. Defecto P2 — a bocajarro el disparo atravesaba al enemigo sin tocarlo

### 2.1 Causa raíz

El perdigón nace en la **boca** del arma (`Et()`), que está `ft(arma)` px por
delante del hombro (`vt()`); con `m1911`, `ft ≈ 46 px`. El barrido de colisión
del primer fotograma es el segmento `prevX71..x`, y el motor solo siembra
`prevX71` **en el primer paso de actualización** (`rigSeed`). La bala recién
creada tiene `prevX71 === x`, es decir, nace en la boca.

Si un enemigo queda **entre el hombro y la boca** —contacto cuerpo a cuerpo—,
el segmento del primer fotograma arranca ya *pasado* el objetivo y no hay
intersección: el proyectil sale por detrás del enemigo y se aleja. Medido con
`m1911` (`r` bala 3.4) contra un `dancer` (`r = 12`):

| Distancia centro del enemigo al jugador | Antes |
|---:|---|
| 26 px | 0 impactos / 30 fotogramas |
| 28 px | 0 impactos / 30 fotogramas |
| 30 px | 1 impacto |
| 40 px | 1 impacto |

Es decir: un enemigo **pegado al jugador** (distancia < boca del arma + radio)
era inmune a los disparos de la pistola. No es el guard `Ih(c<=0) → 0`
(ese camino devuelve impacto); es geometría del segmento inicial.

### 2.2 Corrección (cambio mínimo)

El tramo inicial del barrido se ancla al **hombro**, que está exactamente sobre
la línea de tiro, detrás de la boca:

```js
bullet.rigSeed = 1;                 /* el paso de balas no resiembra el origen */
const shoulder = vt();              /* Et() = vt() + ft(arma)·dirección */
bullet.prevX71 = shoulder.x;
bullet.prevY71 = shoulder.y;
```

La bala **sigue naciendo y dibujándose en la boca**: el fogonazo, el sprite y la
trayectoria no cambian. Solo se extiende el primer segmento de colisión hacia
atrás, sobre la misma recta, hasta el hombro. El radio efectivo del barrido no
crece en ninguna otra dirección.

### 2.3 Verificación

Mismo banco, 30 fotogramas, diana fijada cada fotograma (`debugPlaceEnemy`):

| Distancia | Antes | Después |
|---:|---|---|
| 26 px | 0 impactos | **1 impacto / 1 baja** |
| 28 px | 0 impactos | **1 impacto / 1 baja** |
| 30 px | 1 impacto | 1 impacto |
| 46 px | 1 impacto | 1 impacto |
| 90 px | 1 impacto (frame 2) | 1 impacto (frame 2) |
| 200 px | 1 impacto (frame 10) | 1 impacto (frame 10) |

Control negativo (enemigo **detrás** del jugador, fuera de la línea de tiro):
0 impactos en 12 fotogramas a −28 px y a −400 px. El ancla no convierte el arma
en un ataque de área.

Regresión automatizada: **B17** (con control negativo incluido) y **S22**.

---

## 3. Qué NO se ha hecho (y por qué)

- **P3 (alternancia con `Z`)**: `Z` sigue ligado a `Kh()`, el dado
  (`D<id> · CARA n`). Cambiarlo es materia de P3; no se toca aquí.
- **P2 «combo de 3 tajos»** del plan (§9.2): la espada **sí hace daño** ya por
  la vía nativa (ver §4), pero el encadenado de tres golpes con `nu()` no existe
  como tal. Queda pendiente y se declara como tal.
- **P6 (retirada de `DD_DICE`)**: sin tocar. Sigue en 51 referencias en código
  (61 con comentarios).
- **`getWeaponsList`**: el catálogo del rig no expone `catalog` en el objeto
  congelado original, pero el puente solo cae al `[]` de reserva y la función
  **no tiene ningún consumidor** en el runtime (1 sola aparición: su definición).
  Se clasifica **P3** (observabilidad muerta), no se corrige.

## 4. Hallazgo colateral verificado (corrige la auditoría)

La auditoría (§10) afirmaba: «El cuerpo a cuerpo tiene **animación pero no
daño**». **Es falso en el estado actual**: las armas `melee50` disparan un
proyectil de vida corta por la misma ruta nativa y matan.

```
ESPADA LÁSER  dmg 101  fireRate 2.45  speed 340  life .35
  bala real: vx 340  dmg 4.39 (= 101/23)  r 3.4  life 1.25 clamp
  alcance efectivo medido: impacto a 60/100/150/200 px; ninguno a 300 px
  baja registrada por Ep() → muertes 1, sin excepción
```

Consecuencia para el plan: el objetivo de P2 «la espada mata y registra
`resident_clear_cN`» **ya se cumple por la vía del proyectil**; lo que falta de
P2 es el **arco de tajo** (golpear a todo lo que hay delante) y el **combo de
tres golpes**, no el daño. La afirmación de la auditoría queda corregida en
`docs/DEADBEAT_DISCO_FASE_02_AUDITORIA_DD_DICE.md` (§11).

## 5. Trazabilidad

| Suite | Antes | Después |
|---|---|---|
| `tools/qa/p1_weapon_fire.js` | 49/49 | **51/51** (+S21, +S22) |
| `tools/qa/p1_boot_engine.js` | 15/15 | **17/17** (+B16, +B17) |
| `node --check` de los 32 bloques | 31 OK (1 licencia) | **31 OK (1 licencia)** |

Mutaciones ejecutadas para demostrar que las pruebas nuevas muerden:

| Mutación | Efecto | Detectada por |
|---|---|---|
| M7: `equipOrganic` vuelve a escribir `Yo.weapon` a mano | `TypeError … 'rank'` | **B16** |
| M8: se elimina el ancla al hombro | 0 impactos a 28 px | **B17** |

Ambas mutaciones se aplicaron sobre una copia y el HTML se restauró desde
`/tmp/aud/FIXED.html`, verificando el SHA-256 al terminar.
