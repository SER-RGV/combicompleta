# DEADBEAT DISCO — FASE 02 · P1: disparo de pistolas independiente del dado

**Fecha:** 2026-12-10
**Rama:** `arena/cc4231e7-combicompleta` (base `main` @ `0133b3aa`)
**Alcance:** solo P1. Cuerpo a cuerpo, esquiva, cámara, compañeros e IA quedan fuera.

---

## 1. Qué estaba roto

La auditoría de FASE 02 dejó localizado el hueco exacto. En la capa del motor
(`DEADBEAT24.html`, bloque `<script>` nº 6) el disparo había quedado partido en
dos mitades huérfanas:

| Pieza | Estado encontrado |
|---|---|
| `wd()` | Reducida a `if(!U||Y||W||Mr)return false; ddTap=true; return true;` — **no crea ninguna bala** |
| `tt(arma, i, total, perdigón, spread)` | Nadie la llamaba: el abanico de perdigones no se calculaba |
| `Wa(arma)` | Nadie la llamaba: perdigones, perforación y rebotes del arma no llegaban a la bala |
| `Za()` | Sus campos `damageMul`, `spreadAdd`, `radius`, `lifeMul` no tenían consumidor: las runas no hacían nada al disparar |
| `ot(arma)` | Nadie la llamaba: sin fogonazo, sin retroceso, sin temblor de cámara, sin `me` |
| `Ba` (cadencia) | Se reiniciaba en el bucle, pero **no había llamada de disparo** dentro del bloque |

En resumen: el motor conservaba la fábrica de proyectiles (`ph`), el paso de
daño (`Ih` → `lu.applyEnemy`/`applyBoss`) y la ruta de muerte (`Ep`), pero
**nadie aportaba la intención de disparo**. El arma equipada era decorativa.

## 2. Qué se ha hecho

Se reconstruye la cadena nativa completa, reutilizando **solo** piezas que ya
existen en el motor y que estaban huérfanas:

```
input (fa / Aa / Mu.fire)
  -> ddWeaponTrigger()              intención de disparo, una vez por fotograma
  -> Ba  (ddWeaponInterval)         cadencia idéntica a la original
  -> ddWeaponFired()
       Wa(arma)  -> perdigones, perforación, rebotes
       Za()      -> daño, dispersión, radio y vida de las runas
       tt(arma)  -> deriva del abanico
       ph()      -> proyectil en wa[]
       ot(arma)  -> fogonazo, retroceso, temblor, me
       un.shotsFired / shotsMoving / shotsStill
  -> (paso nativo de Tf)  Ih() -> lu.applyEnemy / applyBoss -> Ep()
```

### 2.1 Módulo añadido (una sola vez, ámbito del motor)

`ddWeaponEnabled()` · `ddWeaponBurst()` · `ddWeaponInterval(b, A)` ·
`ddWeaponTrigger()` · `ddWeaponFired()`

- `ddWeaponBurst()` reproduce el factor por arma del motor: `m16` → `serial % 3 === 0 ? 1.9 : 0.56`; `olympia` → `1.12`; resto → `1`.
- `ddWeaponInterval(b, A)` = `burst / (fireRate * rank * mul)`, saneado (`> 0.02`, tope 4, reserva 0.12).
- `ddWeaponFired()` respeta las mismas guardas que el motor (`U`, `Y`, `W`, `Mr`) y **no inventa ninguna estadística**.

### 2.2 Punto de integración en `Tf`

```js
// antes
h = (ddDiceTick(e, !!(fa || Aa || Mu.fire), f), De > 0 ? bp : 1);
...
if (Ba -= e, h && Ba <= 0 && (wd(), Ba = <factor> / (Oa.fireRate * b * A), ...))
```

```js
// ahora
h = (ddDiceTick(e, false, f), ddWeaponTrigger());
...
if (Ba -= e, h && Ba <= 0 && (Ba = ddWeaponInterval(b, A), ddWeaponFired(), vd() && un.syn.flow.shots++))
```

- El dado **deja de recibir el input de disparo** (segundo argumento `false`).
- `wd()` sale de la ruta de disparo; ya no puede disparar dos veces.
- `Ba` es el único portador de la cadencia (se elimina el estado intermedio `ddWeaponPending` de la primera iteración).

### 2.3 Guardas añadidas

- `function Tf(e){ if (e > 1/25) e = 1/25; ... }` — un tirón de fotograma ya no puede disparar una ráfaga entera de golpe.
- `ph()` puede devolver `null` (sin espacio de balas o punto bloqueado). En ese caso **no** hay fogonazo, **no** suben los contadores y la cadencia no se corrompe.
- Interruptor de reversión: `window.DD_WEAPON_FIRE_V1 = false` devuelve el comportamiento anterior en caliente, sin recargar.

### 2.4 Observabilidad (solo lectura, aditiva)

`buildSnapshot()` gana el campo `bullets` y `testStep()` añade `snap.fire`
(`enabled`, `interval`, `cooldown`, `muzzleUntil`, `recoil`, `shotSerial`,
`shotsFired`, `bulletCount`). No altera ninguna lógica de juego: existe para que
la verificación sea posible desde `window.__DD_BRIDGE`.

## 3. Verificación

Dos suites nuevas, ambas ejecutables en el repo:

### `tools/qa/p1_weapon_fire.js` — 38/38

Extrae del HTML las funciones **reales** del motor (`ph`, `Wa`, `Za`, `ot`, `tt`,
`Mt`, `Ga`, `Ya`, `xo`, la tabla `ja` y los perfiles `za`) y las ejecuta en Node.
No hay dobles de prueba para ninguna de ellas.

Cubre: el input llega al arma; el dado ya no lo recibe; cadencia sostenida
(3,5/s → 3-5 balas en 1 s); fogonazo/retroceso/temblor reales; la bala es del
jugador con eco frío; daño sin doble cómputo; escopeta real de 7 perdigones con
trayectorias distintas; runas twin, perforación, rebote y radio vía `Wa()`/`Za()`;
interruptor de reversión; pausa/muerte/fin de partida; orden de cadencia entre
armas; ráfaga de M16; rechazo de proyectil; cohorte en movimiento; y que el
módulo no referencia el dado.

### `tools/qa/p1_boot_engine.js` — 9/9

Arranca **el motor completo** (los 31 bloques ejecutables del documento) dentro
de `vm` con un DOM/canvas instrumentado, y conduce `__DD_BRIDGE.testStep(...)`,
que ejecuta el `Tf(1/60)` real en bucle. Sin input no dispara; manteniendo el
disparo saca 4 tiros en 1 s a 760 px/s; el interruptor lo corta en seco; y
apuntando al enemigo más cercano **mata y cobra** (créditos 0 → 72-180 según
oleada), lo que demuestra la cadena `wa → Ih → lu.applyEnemy → Ep` de extremo a
extremo en el motor real.

## 4. Reversión

```js
window.DD_WEAPON_FIRE_V1 = false;   // el arma deja de disparar; el resto intacto
window.DD_WEAPON_FIRE_V1 = true;    // (o borrar la propiedad) restaura P1
```

Revertir P1 por completo es `git revert` del commit de la rama: los tres hunks
del diff tocan únicamente el motor.

## 5. Lo que P1 **no** toca

- Cuerpo a cuerpo (sigue siendo cosmético, pendiente de fase propia).
- Esquiva (`zt`), movilidad y cámara.
- Campaña, guardados y progresión: `dd_save_v1`, `dmo_floor_v32`,
  `dd_campaign_progress_v1`, `dmodisco_weapon_prestige_v1`, `dd.dice.v1` intactos.
- `DD_DICE` sigue operativo para lo que aún lo usa; simplemente **no participa en
  el disparo**.

## 6. SHA-256

```
8f893c1e15728a9b098e6e7b174516bc521e55ccd260efa237432646a8f42447  DEADBEAT24.html
```

Previo a P1 (FASE 01): `13193ab5ef7e91462f7a6ac3fb90d37205a1f64049b9ad69744f8ee89e34f360`

Ver `docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt`.

## 7. Pendiente / no cubierto por P1

- El disparo del **jefe** y el de los **enemigos** usan rutas propias; no se han tocado.
- Runas cuyo efecto no es de disparo (rebote explosivo, cadena, etc.) siguen como estaban.
- La munición/recarga no existe en el motor: P1 no la inventa.
- Cualquier ajuste de sensación (retroceso, dispersión) debe hacerse sobre `za`/`ja`, no aquí.
