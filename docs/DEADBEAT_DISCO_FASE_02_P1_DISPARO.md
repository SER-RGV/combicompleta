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

- `ph()` puede devolver `null` (sin espacio de balas o punto bloqueado). En ese caso **no** hay fogonazo, **no** suben los contadores y la cadencia no se corrompe.
- Interruptor de reversión: `window.DD_WEAPON_FIRE_V1 = false` devuelve el comportamiento anterior en caliente, sin recargar.

**Nota sobre el `clamp` de `dt`:** la primera versión añadía
`function Tf(e){ if (e > 1/25) e = 1/25; ... }`. Se ha **eliminado**: el bucle
principal ya limita el paso con `let r = Math.min(o, ml)` donde `ml = 0.05`, y el
bloque de disparo es un `if` (no un `while`), de modo que ya dispara como máximo
una vez por fotograma con cualquier `dt`. El clamp era un freno silencioso a los
438 usos de `dt` dentro de `Tf` (movimiento, IA, animaciones, temporizadores) y
no aportaba nada al disparo.

### 2.4 Observabilidad (solo lectura, aditiva)

`buildSnapshot()` gana `bullets` (incluye `coldEcho71` y `secondary71` por
bala) y un bloque `fire` (`enabled`, `interval`, `cooldown`, `muzzleUntil`,
`recoil`, `shotSerial`, `shotsFired`, `shotsHit`, `bulletCount`,
`coldEchoBullets`, `coldEchoSynergy`). Es solo lectura y no altera ninguna
lógica de juego: existe para que la verificación sea posible desde
`window.__DD_BRIDGE` sin abrir el ámbito del módulo.

## 3. Verificación

Dos suites nuevas, ambas ejecutables en el repo:

### `tools/qa/p1_weapon_fire.js` — 49/49 en P1; **51/51** tras P2

Extrae del HTML las funciones **reales** del motor (`ph`, `Wa`, `Za`, `ot`, `tt`,
`Mt`, `Ga`, `Ya`, `xo`, la tabla `ja` y los perfiles `za`) y las ejecuta en Node.
No hay dobles de prueba para ninguna de ellas.

Cubre: el input llega al arma; el dado ya no lo recibe; cadencia sostenida;
fogonazo/retroceso/temblor reales; la bala cuenta como disparo del jugador y
**ya no arrastra eco frío**; daño sin doble cómputo; runas twin, perforación,
rebote y radio vía `Wa()`/`Za()`; interruptor de reversión; pausa/muerte/fin de
partida; orden de cadencia entre armas; ráfaga de M16; rechazo de proyectil;
cohorte en movimiento; y que el módulo no referencia el dado.

**Geometría del abanico (cierra el BLOCKER):** mide los ángulos **reales** de
los perdigones que produce el módulo y exige simetría, ausencia de disparos
hacia atrás (|ángulo| < 90°) y que el ángulo máximo respete la dispersión del
arma, en dos armas multiperdigón distintas (`m1911` con 7 perdigones y
`spread 0.34`; `mp40` con 5 perdigones y `spread 0.12`).

`tt()` añade una **deriva aleatoria real** acotada a `±0.12·spread` por perdigón
(además de `thompson`/`ak47`/`m16`/`uzi`), así que una sola tanda podía rozar el
umbral por azar. D9a–D9c miden por eso la **mediana de 7 tandas** y contrastan la
cota teórica del jitter (`2·0.12·spread`, ≈5,2° para `spread 0.34`), no un
número arbitrario. Resultados típicos:

| Medición | 7 perdigones / spread 0.34 | 5 perdigones / spread 0.12 |
|---|---|---|
| asimetría (mediana de 7 tandas) | 1,0–1,6° (cota 5,2°) | 0,3–0,4° (cota 2,2°) |
| asimetría máxima observada | ≤ 2,4° | ≤ 0,8° |
| ángulo máximo (mediana) | 19,7–20,0° | 6,9–7,2° |
| perdigones hacia atrás | 0 | 0 |

**ECO FRÍO (D22–D24).** D20 vigila que el disparo ordinario no lo encienda.
D22–D24 usan la **regla real** `lh("coldEcho")` (`!!He.synergies &&
items.every(nh)`) y el **consumidor real** (`mh()`), y demuestran:

- **D22** — se activa con `echo` + `lowpass` y **no** con solo `echo` ni sin
  sinergias (`true / false / false`).
- **D23** — el primer impacto lo limpia, aplica `chillT = 1.2 s` exacto, y un
  segundo impacto del mismo proyectil **no** repite el efecto.
- **D24** — sin la sinergia, ninguna bala ordinaria lo enciende.

### `tools/qa/p1_boot_engine.js` — 15/15 en P1; **17/17** tras P2

Arranca **el motor completo** (los 31 bloques ejecutables del documento) dentro
de `vm` con un DOM/canvas instrumentado, y conduce `__DD_BRIDGE.testStep(...)`,
que ejecuta el `Tf(1/60)` real en bucle.

Cubre: sin input no dispara; **cadencia medida sobre `Tf()` real** (10 disparos
en 3 s con M1911); el interruptor corta en seco; y la cadena de daño, que se
verifica de forma **causal** y no por correlación:

Se coloca un enemigo vivo con `__DD_BRIDGE.debugPlaceEnemy(idx, x, y)` a la
**altura real del arma** (`fire.originY`, ≈56 px por encima del centro del
jugador), se mide el **mismo** enemigo antes y después, y se compara con un
**control** de 40 fotogramas sin disparar:

- **B14** — la arena está viva de verdad (el reloj de `Tf` avanza > 0,3 s y hay
  enemigos). Si no lo está, la prueba lo declara en vez de dar el resultado por bueno.
- **B12** — el motor registra el impacto del proyectil (`un.shotsHit` +1).
- **B10** — el enemigo vigilado cae: `hp 1 → 0` y desaparece de la lista.
- **B11** — en el control sin disparar **no** hay ninguna baja (0).
- **B15** — no hay más bajas que impactos en el mismo fotograma (sin daño
  duplicado ni muerte indirecta): `impactos=1, bajas=1`.
- **B9** — la recompensa llega con **esa** baja (créditos `0 → 18`), no por
  otra vía: exige `killed === 1` **y** `hits > 0` antes de mirar los créditos.

La prueba causal se ejecuta la **primera**, con la partida recién iniciada: el
motor no revive al jugador (`startRun()` no resucita), así que las fases
posteriores de combate no pueden contaminarla. 14 corridas consecutivas: 15/15.

## 3 bis. Correcciones de la auditoría independiente

| # | Defecto | Corrección | Evidencia |
|---|---|---|---|
| 1 | **BLOCKER** `tt(weapon, i, total, i-1, spread)` — el abanico explotaba | `tt(weapon, Ha.shotSerial \|\| 0, i - 1, total, spread)` respetando `tt(e,a,t,o,r)`: `a`=nº de disparo, `t`=índice de perdigón, `o`=nº de perdigones | 7 perdigones: **antes** apertura 223,5°, 2 hacia atrás, asimetría 43°; **después** apertura 38,9°, 0 hacia atrás, asimetría 0,4° |
| 2 | Prueba D9 bendecía el abanico roto (solo contaba trayectorias distintas) | D9a–D9e miden simetría, rango, ausencia de disparos hacia atrás y compatibilidad con otra arma | Al mutar `tt()` a la llamada original: 5 aserciones fallan |
| 3 | `coldEcho71` forzado en **cada** bala, desvirtuando la sinergia ECO FRÍO | Se elimina del disparo; solo lo enciende la sinergia `lh("coldEcho")` (items `echo`+`lowpass`) al terminar una esquiva, y `mh()` lo consume y limpia en el primer impacto | Mutación que lo restaura: fallan S20, D5 y D20 |
| 4 | `clamp` de `dt` con alcance colateral sobre 438 usos | **Eliminado** (ver 2.3) | S12 vigila que no vuelva |
| 5 | B9 era un **proxy**: "mató algo y subieron los créditos" sin relación causal | B9 exige baja del enemigo vigilado **e** impactos registrados **y** que los créditos suban con esa baja | La mutación de daño a 0 hace fallar B9, B10 y B15 |
| 6 | `runCausal` podía pasar con el motor congelado (en *game over*) | Se exige reloj de `Tf` avanzando y enemigos (B14); reintentos sobre partida nueva | B14 falla en rojo si la arena no está viva |

### 3 ter. Pruebas de mutación (las suites detectan los defectos originales)

Cada mutación se aplica sobre `DEADBEAT24.html`, se ejecutan **ambas** suites y
se restaura el fichero (SHA verificado al final). Ninguna mutación pasa inadvertida:

| Mutación | `p1_weapon_fire` | `p1_boot_engine` |
|---|---|---|
| **M1** `tt()` con la llamada original (BLOCKER) | 44/49 — fallan **D9a, D9b, D9c, D9d, D9e** | 15/15 (estático: no toca el motor) |
| **M2** `bullet.coldEcho71 = true` forzado (HIGH) | 45/49 — fallan **S20, D5, D20, D24** | 15/15 |
| **M3** clamp `dt` reintroducido (LOW) | 48/49† — falla **S12** | 15/15 |
| **M4** `bullet.dmg = 0` | 48/49† — falla **D6** | 12/15 — fallan **B9, B10, B15** |
| **M5** disparo desconectado del input | 48/49† — falla **S3** | 7/15 — fallan **B5, B6, B7, B9, B10, B12, B13, B15** |
| **M6** consumidor del eco frío anulado | 47/49 — fallan **D21, S19** | 0/15 (el bloque ni siquiera parsea) |

†Las mutaciones que solo rompen un invariante estático no alteran el recuento
dinámico: la aserción estática correspondiente falla en rojo (el resumen global
marca el fallo y el proceso sale con código ≠ 0).

### 3 quater. Estado de cada punto del dictamen

| Punto | Gravedad | Estado |
|---|---|---|
| `tt()` mal invocada (abanico desbocado) | **BLOCKER** | Corregido y verificado geométricamente con el motor real |
| D9 daba por bueno el abanico roto | **HIGH** | Reescrito (D9a–D9e); detecta la llamada original |
| `coldEcho71` forzado en cada bala | **HIGH** | Eliminado; D22–D24 demuestran activación solo por sinergia y consumo único |
| Suite sin ruta real de daño | MEDIUM | Añadida prueba causal con `debugPlaceEnemy` (B10, B12, B14, B15) |
| B9 era un proxy ("mató algo y subieron los créditos") | MEDIUM | Reescrita sobre la baja del enemigo vigilado + impactos + créditos de esa baja |
| D2 circular (medía cadencia en el propio módulo) | MEDIUM | B13 mide la cadencia sobre `Tf()` real del motor arrancado |
| `za[wid]` vs `za.m1911` | LOW | **No aplicable al código de P1**: el módulo no consulta `za` (lo hace `Ga()` del motor, ya correcto). El arnés usa el literal real de `za`. Sin cambios |
| Clamp de `dt` | LOW | **Eliminado**; S12 vigila que no vuelva |

## 4. Reversión

```js
window.DD_WEAPON_FIRE_V1 = false;   // el arma deja de disparar; el resto intacto
window.DD_WEAPON_FIRE_V1 = true;    // (o borrar la propiedad) restaura P1
```

Revertir P1 por completo es `git revert` del commit de la rama: los tres hunks
del diff tocan únicamente el motor.

## 5. Lo que P1 **no** toca

- Cuerpo a cuerpo: **corrección de la auditoría** — no es cosmético, las armas
  `melee50` ya matan por la ruta del proyectil (ver el informe de P2). Lo que
  falta es el arco de tajo y el combo de tres golpes.
- Esquiva (`zt`), movilidad y cámara.
- Campaña, guardados y progresión: `dd_save_v1`, `dmo_floor_v32`,
  `dd_campaign_progress_v1`, `dmodisco_weapon_prestige_v1`, `dd.dice.v1` intactos.
- `DD_DICE` sigue operativo para lo que aún lo usa; simplemente **no participa en
  el disparo**.

## 6. SHA-256

```
cf473f5d10d1557b901f827097dc29f7c8fd7c154fbaf6dcfc4f1f2aee9eb56b  DEADBEAT24.html
```

Previo a P1 (FASE 01): `13193ab5ef7e91462f7a6ac3fb90d37205a1f64049b9ad69744f8ee89e34f360`
Tras la primera revisión (commit `a596d64`): `8f893c1e15728a9b098e6e7b174516bc521e55ccd260efa237432646a8f42447`
Tras la revisión de correcciones (commit `efc5bbe`): `cf473f5d10d1557b901f827097dc29f7c8fd7c154fbaf6dcfc4f1f2aee9eb56b`

Tras la revisión de P2 (equipar por `cd()` y ancla a bocajarro):
`c903c0d5b761ff17a2ac833b21611592e9f380c7a085869487b88212ce977c2a`

Ver `docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt` y
`docs/DEADBEAT_DISCO_FASE_02_P2_EQUIPAR_Y_BOCAJARRO.md`.

## 7. Pendiente / no cubierto por P1

- El disparo del **jefe** y el de los **enemigos** usan rutas propias; no se han tocado.
- Runas cuyo efecto no es de disparo (rebote explosivo, cadena, etc.) siguen como estaban.
- La munición/recarga no existe en el motor: P1 no la inventa.
- Cualquier ajuste de sensación (retroceso, dispersión) debe hacerse sobre `za`/`ja`, no aquí.
