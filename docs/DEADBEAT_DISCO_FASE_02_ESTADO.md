# DEADBEAT DISCO — FASE 02 · estado definitivo

**Fecha:** 2026-12-10
**Rama:** `arena/cc4231e7-combicompleta` (base `main` @ `0133b3aa`)
**Estado:** **FASE 02 PARCIALMENTE CERRADA** — entregables formalmente separados.

---

## 1. Estado inicial de esta ronda

| Elemento | Estado |
|---|---|
| P1 (disparo de armas) | Implementado y publicado en PR #2 (`open`, `mergeable`), commits `efc5bbe` + `936dd6d` |
| Resto de fases del §8 (P2–P7) | Sin implementar |
| `DD_DICE` en el runtime | 51 referencias en código |
| Suites existentes | `p1_weapon_fire` 49/49, `p1_boot_engine` 15/15 |

El plan §8 de `DEADBEAT_DISCO_FASE_02_AUDITORIA_DD_DICE.md` exige ocho fases
(P0…P7). Al empezar esta ronda solo existía P1.

## 2. Requisitos y estado final

| Fase | Criterio de salida del plan | Estado |
|---|---|---|
| **P0** arnés | parseo + smoke verde | **Cumplido** (2 suites, 68 comprobaciones) |
| **P1** armería | matar con `M1911` y registrar campaña | **Cumplido** (B9, B15) |
| **P2** melee | la espada mata y registra `resident_clear_cN` | **Parcial**: mata (verificado), pero **no hay arco de tajo ni combo de 3 golpes**; matar a un residente exige llegar a un jefe |
| **P3** alternancia | swap sin doble input | **No cumplido**: `Z` sigue llamando a `Kh()` (el dado) |
| **P4** feedback | enemigos reaccionan sin `DD_DICE` | **No cumplido**: `DD_DICE_FEEDBACK.camera` sigue siendo la única sacudida de cámara en partida |
| **P5** HUD de acción | HUD sin «dado» | **No cumplido** |
| **P6** retirada de `DD_DICE` | partida completa sin `DD_DICE` | **No cumplido** |
| **P7** economía/claims | claims con recibo durable | **No auditado** en esta ronda |

## 3. Auditoría por subsistema (evidencia ejecutada)

Todas las cifras provienen de ejecuciones reales del motor completo dentro de
`vm` (`tools/qa/p1_boot_engine.js`), no de lecturas estáticas.

### A. Motor

| Punto | Resultado |
|---|---|
| Arranque | OK: `running=true`, `dead=false`, arma `m1911`, hp 3 |
| Pausa congela el reloj | `setPaused(true)` + 30 fotogramas → avance de tiempo **0,000 s**; al reanudar, 0,167 s en 10 fotogramas |
| Arranque/parada de partida | `startRun()` repetido no lanza y deja la partida en marcha |
| `ddWeaponInterval` con `dt` real | 0,2857 s para M1911 (3,5/s), dentro del rango de B5/B13 |
| Game over | tras `killAllEnemies` el reloj **sigue avanzando** (0,167 s) — correcto: solo `Mr` (muerte del jugador) congela `testStep` |
| Snapshot vs estado real | `snapshot.enemies.length === getActors().enemies.length` y `snapshot.bullets.length === getActors().bullets.length` en la misma muestra |

### B. Combate

| Punto | Resultado |
|---|---|
| Disparo con M1911 | 10 disparos en 3 s (B13); 4 en 1 s (B5) |
| Velocidad del proyectil | 760 px/s exactos con `aim = −π/2` (B7) |
| Multiperdigón | Olympia: 7 perdigones, apertura 38,9°, asimetría 0,4°, **0 hacia atrás** (D9a–D9e) |
| Barrido de 121 armas | **0 problemáticas** (sin NaN, sin errores, sin 0 balas) |
| Daño | 1 impacto → −1 hp; 1 baja por 1 impacto (B10, B15) |
| Recompensa | créditos 0 → 18 al matar un `dancer` (B9) |
| Muerte | registrada una sola vez por `Ep`; el tag `weapon:<id>:<serial>` llega a `Ep` |
| Ajustes de arma | ~90 disparos a 90 px: 1 impacto por bala, sin daño duplicado |
| Melee | espada láser mata a 40/100/150/200 px; **no** a 300 px (alcance real, no arco) |
| `coldEcho` | el disparo ordinario **no** lo enciende (S20/D24); solo la sinergia `echo`+`lowpass` |
| Cuerpo a cuerpo en contacto | **corregido**: impacto a 26/28 px (antes 0) |

### C. Integridad

| Punto | Resultado |
|---|---|
| Daño duplicado | no: `deaths ≤ hits` en el fotograma de la baja (B15) |
| Impactos fantasma | no: control sin disparar = 0 daño (B11) |
| Impactos a través del objetivo | comprobado el caso contrario (falso negativo a bocajarro), corregido y probado con control negativo detrás |
| Disparo sin arma / con arma desconocida | `ddWeaponFired` cae a `ja.m1911` y `J` rechaza el proyectil sin excepción |
| Estados del jugador | `zt` intacto: `duration .32`, `cooldown .9`, `iFrames .2` (S: sin cambios en el diff) |
| Estados de enemigo | la IA hace daño: jugador inmóvil muere en el fotograma 1122 (~18,8 s) de la arena |
| Armas de jugador (tope) | `cd()` respeta el máximo de 2 y no duplica slots (B16 lo ejercita) |

### D. Integración

| Punto | Resultado |
|---|---|
| HUB | no modificado; `DD_HUB.isActive()` sigue gateando `cp`/`Qf` |
| Campaña | `Ep` parcheado: registra solo si el maestro acepta la muerte; los eventos `resident_clear_c1..9` y `final_core_clear` siguen mapeados |
| Economía | créditos por baja intactos (18/38/70/130) |
| Guardados | `dd_save_v1`, `dmo_floor_v32`, `dd_campaign_progress_v1`, `dmodisco_*` sin tocar; el run no escribe claves nuevas |
| `DD_DICE` | intacto y operativo fuera del disparo |

## 4. Defectos y causas raíz

| Id | Sev. | Causa raíz | Estado |
|---|---|---|---|
| N1 | **P0** | `weaponRig.setWeapon/equip` escribían `Yo.weapon` a mano → `Dt.slots[id]` inexistente → `Tf()` lanza `TypeError` en `Dt.slots[Yo.weapon].rank` y el bucle se congela | **Corregido** → no hay otra puerta de equipar |
| N2 | **P2** | el perdigón nace en la boca del arma; un enemigo entre hombro y boca (`< ft(arma)+r`) no interseca el segmento del primer fotograma | **Corregido** → ancla del tramo inicial al hombro |
| N3 | P3 | el rig congelado no expone `catalog`; `getWeaponsList()` cae a `[]` | Documentado, sin consumidores |
| N4 | P3 | `Ih()` devuelve 0 si el origen ya está dentro del círculo (falso negativo/positivo) | Cubierto por B17; no requiere cambio |
| N5 | P3 | `DD_WEAPON_FIRE_V1=false` deja el arma decorativa | Por diseño (reversión) |

## 5. Correcciones y archivos

| Archivo | Cambio |
|---|---|
| `DEADBEAT24.html` | `equipOrganic` único punto de equipar vía `cd()`; `bullet.rigSeed` + `prevX71/prevY71 = vt()` en `ddWeaponFired` |
| `tools/qa/p1_boot_engine.js` | +`runRigSwap`, +`runPointBlank`, +B16, +B17 (15→17) |
| `tools/qa/p1_weapon_fire.js` | +S21, +S22; arnés `Et`/`vt` fiel al motor (49→51) |
| `docs/DEADBEAT_DISCO_FASE_02_P2_EQUIPAR_Y_BOCAJARRO.md` | nuevo informe de P2 |
| `docs/DEADBEAT_DISCO_FASE_02_AUDITORIA_DD_DICE.md` | §11 con la revisión y la corrección del punto «melee sin daño» |
| `docs/DEADBEAT_DISCO_FASE_02_P1_DISPARO.md` | cifras de suite y SHA actualizados |
| `docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt` | manifiesto regenerado |

## 6. Resultados de pruebas (última ejecución, desde árbol limpio)

```
tools/qa/p1_weapon_fire.js   PASS 51/51
tools/qa/p1_boot_engine.js   PASS 17/17
node --check (32 bloques)    31 OK, 1 licencia, 0 fallos
```

Mutaciones: M7 (revertir `equipOrganic`) → **B16** en rojo; M8 (quitar el ancla
al hombro) → **B17** en rojo. HTML restaurado y SHA verificado tras cada una.

## 7. Riesgos y limitaciones

- **Sin navegador.** No hay Chromium/Firefox en el entorno (`which` vacío, sin
  Playwright). Todo se ha verificado arrancando el motor completo en `vm` con un
  DOM/canvas instrumentado. Queda sin verificar la parte puramente visual
  (sprite del arma en la boca, fogonazo, cámara) y el bucle `requestAnimationFrame`
  real, que en `vm` es un stub.
- La prueba de audio registra `[DMO audio.mixBuild] AudioContext is not a
  constructor` en el arnés: es un límite del stub, no un defecto del motor.
- `debugPlaceEnemy` no crea enemigos: devuelve `false` si no hay ninguno vivo;
  las pruebas reintentan el arranque hasta 6 veces.
- El `startRun()` del motor **no revive** al jugador tras el game over (`Mr`
  congela `testStep`): las pruebas que necesitan arena abren partida propia.
- El clamp de `dt` al alza (≤ 1/60) significa que las pruebas no cubren tirones
  reales de framerate.

## 8. Commits y PR

- `a596d64` — P1: disparo nativo independiente del dado
- `efc5bbe` — P1: correcciones de la auditoría (tt, coldEcho, dt, daño causal)
- `936dd6d` — P1: hash del commit y manifiesto
- (esta ronda) — P2: equipar por `cd()` + ancla a bocajarro, suites y docs

PR #2 sobre `arena/cc4231e7-combicompleta` → `main`. Se actualiza, **no** se fusiona.

## 9. Estado definitivo

**FASE 02 PARCIALMENTE CERRADA.**

Motivo: el manifiesto y los entregables están formalmente separados (P1 publicado,
P2 corregido y probado, P3–P7 no iniciados y declarados), y los defectos P0/P1/P2
encontrados están corregidos con prueba de regresión y mutación. **No** se declara
cerrada la fase completa porque **seis de las ocho fases del plan §8 no están
implementadas** y el juego sigue dependiendo de `DD_DICE` para el `Z`, la cámara y
el HUD de acción. Declarar «FASE 02 CERRADA» con P1+P2 sería un falso cierre.

## 10. Próximo paso (no ejecutado)

P3 (alternancia con `Z` y cancelación de recuperación), luego P4 y P5. **FASE 03
no se ha iniciado.**
