# FASE 02 · Transferencia de DEVICDEAD a DEADBEAT DISCO — informe obligatorio

Fecha: 2026-12-10 · Rama `arena/cc4231e7-combicompleta` · Base `0133b3a` (main)
Estado de la fase: **ABIERTA** (P0 y P1 conservados; P2 ejecutado; P3–P7 pendientes).
Referencia congelada: `reference/devidead.html`, SHA-256 `1c77080049f0b79148e9c075db887fa9dde125030e8d6d7ab567e9e1619e4f5b`, 200 399 bytes.

Este documento es el **informe de 7 apartados exigido antes de continuar**. Ningún
apartado describe comportamiento que no exista en la referencia: cada afirmación
lleva la línea o la función de `reference/devidead.html` que la respalda, y cada
afirmación sobre el máster lleva el punto del motor donde se comprueba.

---

## 1. Ubicación exacta de DEVICDEAD

| Dónde | Qué es | Verificación |
|---|---|---|
| `/tmp/arena-coding-uploads/devidead.html` | Adjunto original del usuario (única copia del sandbox) | `ls -la` → 200 399 B; SHA-256 `1c770800…` |
| `reference/devidead.html` | **Copia congelada en el repo** para anclar el SHA y hacer reproducible la validación | idéntico byte a byte: mismo SHA-256 |
| `docs/DEADBEAT_DISCO_FASE_01_ARQUITECTURA.md` §6 | Primera referencia conocida (vocabulario de patrones) | citada y ahora **revocada parcialmente** |
| Ramas / commits del repo | **No existe** una versión de DEVICDEAD versionada en git | `git log --all -- '*devidead*'` vacío |

DEVICDEAD **no estaba en ramas, commits ni historial**: era un HTML adjunto. Se ha
copiado a `reference/` y se ha commiteado para que el SHA quede anclado al repo y el
informe sea verificable por cualquiera. Sin esa copia, «fidelidad» no sería medible.

---

## 2. Archivos y módulos originales identificados

La referencia es un único HTML con un motor propio. Los módulos que se han usado
como fuente están en `reference/devidead.html`:

| Módulo / símbolo | Línea aprox. | Para qué se ha usado |
|---|---|---|
| `DD.MELEE` | 888 | constantes del combo (daño, windup, active, recover, alcance, apertura) |
| `DD.RANKS` | 1029 | rangos de estilo `D/C/B/A/S` y umbrales `0/40/110/220/380/600` |
| `DD.ENEMIES` | 954 | arquetipos `chaser/ranged/tank/circler/pauser` (IA de la referencia) |
| `DD.WEAPONS` | ~820-886 | `rate`, `pellets`, `spread`, `burst`, `continuous`, `heat`, `rocket`, `echo`, `afterimage` |
| `Game.updateMelee` | 2946-2975 | orden del ataque, ventana de encadenado, lectura del botón derecho |
| `Game.startSlash` | 2977-2990 | combo de 3 y asignación de tiempos |
| `Game.startStinger` | 2985-2993 | estocada: tiempos, recarga 1,15 s, desplazamiento 0,2 s a 900 u/s |
| `Game.startLaunch` | 2994-2999 | lanzamiento: tiempos, recarga 1,0 s, `vz = 460` |
| `Game.meleeHit` | 3000-3030 | alcance + arco + daño + retroceso + `addStyle` |
| `Game.hurtEnemy` | 3096-3107 | `gainSpecial(applied * 0.5)` |
| `Game.hurtHero` | 3225-3238 | `invuln = 1.0`, `hurt = 0.3`, `hitstop = 0.03`, `slow = 0.4`, `addStyle(-20)` |
| `Game.addStyle` / `updateStyle` | 3404-3414 | estilo, decaimiento a los 3,5 s a −10/s |
| `Game.update` (movimiento) | 2700-2760 | 300 u/s, `atkSlow 0.55`, esquiva 0,17 s / 820 u/s / cd 0,5 s |
| Resonancia (`KeyQ`) | 2755-2769 | reserva de 8 s, consumo a 100, ×1,5 al daño cuerpo a cuerpo |

**Conclusión del apartado:** la referencia es un juego *completo y funcional* (no una
maqueta): tiene bucle, colisiones, daño, muerte, HUD, estilo y audio. Todo lo que se
transfiere está implementado, no dibujado.

---

## 3. Mecánicas recuperables (implementadas en la referencia)

Se distingue explícitamente **implementado** (afecta a la simulación) de **visual**
(solo se dibuja).

| Mecánica | Implementada | Visual | Evidencia en la referencia |
|---|---|---|---|
| Combo de 3 tajos con 3 fases por golpe | Sí | arco y estela | `DD.MELEE`, `startSlash`, `updateMelee` |
| Ventana de encadenado de 0,5 s y reinicio del combo | Sí | — | `h.comboT = 0.5` en `updateMelee` |
| Multiplicador del 3.º golpe (alcance ×1,18, arco 2,9, daño 30) | Sí | — | `startSlash` |
| Estocada (Stinger): 96 px, arco 0,7, ×1,15 de daño, cd 1,15 s, arrastre 0,2 s a 900 u/s | Sí | ghost de partículas | `startStinger` |
| Lanzamiento: 88 px, arco 1,5, ×1,2 de daño, cd 1,0 s, `vz = 460` | Sí | enemigo elevarse | `startLaunch`, `meleeHit` (`e.vz = 460`) |
| Retroceso al golpear: 18 px normal / 46 px estocada | Sí | — | `meleeHit` |
| Ralentización al atacar con tajo (×0,55 de velocidad) | Sí | — | `update`, `atkSlow` |
| Esquiva: 0,17 s a 820 u/s, recarga 0,5 s, invulnerable todo el desplazamiento | Sí | estela de partículas | `update`, bloque `dashT` |
| Resonancia: reserva de 8 s, se carga al dañar (`applied·0,5`), ×1,5 al cuerpo a cuerpo | Sí | anillo y destello | `update` (`KeyQ`), `gainSpecial`, `meleeHit` |
| Estilo con rangos y decaimiento | Sí | barra de HUD | `addStyle`, `updateStyle` |
| Aviso antes de dañar (windup enemigo) | Sí | pose de aviso | `DD.ENEMIES` + `hurtHero` |
| Hitstop, sacudida de cámara, texto de daño, partículas | Sí | sí | `hurtEnemy`, `hurtHero`, `R.shake` |

**No recuperable / fuera de alcance hoy:** el *hub* de DEVICDEAD (Refugio, Pactos,
Soberanos) pertenece a su propio juego y no se transfiere; la campaña, la economía y
los guardados del máster se conservan intactos.

---

## 4. Diferencias respecto a DEADBEAT24 (estado antes de esta transferencia)

| Aspecto | DEVICDEAD | DEADBEAT24 (antes) | Consecuencia |
|---|---|---|---|
| Ataque cuerpo a cuerpo | combo de 3 con 3 fases, clic derecho | **no existía** como sistema: el arma blanca disparaba un proyectil «melee» con cadencia | se sustituye por el combo |
| Botón derecho del ratón | tajo / estocada / lanzamiento | **sin usar** en todo el motor | se ocupa sin colisión |
| Animación de tajo | temporizada por el golpe | existía el rig en 3 fases, pero **solo reaccionaba a `Ha.shotSerial`**, que con un arma blanca nunca cambia | el tajo no se veía: corregido con disparador explícito |
| Estocada / lanzamiento | sí | **ausentes** | añadidos |
| Elevación del enemigo (`e.z`) | sí | **sin `z` en enemigos** (0 ocurrencias) | añadido `lift71` + `z` en la vista + sombra en el suelo |
| Esquiva | 0,17 s / 820 / cd 0,5 | 0,32 s / 650→350 / cd 0,9 | sustituida |
| Ralentización al atacar | ×0,55 | no existía | añadida |
| Resonancia | Q, 8 s, ×1,5 | `Q` hacía de dado (RAVE) | `Q` pasa a Resonancia; el dado conserva `Z` |
| Carga de estilo al golpear | `addStyle` (+6 / +12 / +3 / −20) | combo con multiplicador propio | **no se duplica**: se conserva el del máster |
| Daño del golpe | `dmg · meleeMul · dmgMul` | `lu.applyEnemy` con perfil y sinergias | se usa la ruta nativa del máster |

---

## 5. Matriz de transferencia

Estados: **Existente** (ya estaba en el máster) / **Ausente**.
Acciones: **Recuperar** (copia 1:1) / **Adaptar** (misma mecánica, distinto soporte) / **Conservar**.

| Mecánica DEVICDEAD | Implementación original (referencia) | Estado actual en DEADBEAT24 | Acción | Evidencia |
|---|---|---|---|---|
| Combo de 3 tajos (13/16/30) | `startSlash` + `DD.MELEE` | Ausente (el arma blanca disparaba) | Recuperar | `DEADBEAT24.html` → `DD_MELEE.dmg`, `ddMeleeStartSlash`; test T1/T2/T3 |
| Ventana de encadenado 0,5 s | `comboT = 0.5` | Ausente | Recuperar | `DD_MELEE.comboWindow`; test T4 |
| Multiplicador del 3.º golpe | `range×1.18`, `arc 2.9`, `dmg 30` | Ausente | Recuperar | `ddMeleeStartSlash`; test T3 |
| Estocada 96 px / cd 1,15 s / 0,2 s a 900 | `startStinger` | Ausente | Recuperar | `DD_MELEE.stinger`; test T6 |
| Lanzamiento 88 px / cd 1,0 s / `vz 460` | `startLaunch` | Ausente | Recuperar | `DD_MELEE.launch`; test T7 |
| Elevación del enemigo y caída con g 900 | `e.z`, `e.vz` | Ausente (`e.z` no existía) | Adaptar (añadir `lift71`) | `ddMeleeStep` (gravedad); `ddEnemyView.z`; `enemyGeometry.groundY`; test T7 |
| Retroceso 18 / 46 px | `meleeHit` | Ausente | Recuperar | `DD_MELEE.knockback`; test T5 |
| Ralentización ×0,55 al atacar | `atkSlow` | Ausente | Recuperar | `ddAttackSlow` en el cálculo de velocidad |
| Esquiva 0,17 s / 820 / cd 0,5 | `dashT`, `dashVX` | Existente con otros valores (0,32/650→350/0,9) | Adaptar | `zt = {duration:.17,cooldown:.5,startSpeed:820}`; test T8 |
| Invulnerabilidad durante la esquiva | `h.invuln = max(…, 0.02)` | Existente (`ch()`, i-frames parciales) | Adaptar (`iFrames = duration`) | `zt.iFrames = .17`; `ch()` |
| Resonancia Q, 8 s, ×1,5 | `specialT`, `gainSpecial` | Ausente (`Q` era el dado) | Recuperar | `ddResonance`, `ddGainSpecial`, `ddResonanceTick`; test T5 |
| Carga de resonancia al dañar (×0,5) | `gainSpecial(applied*0.5)` | Ausente | Recuperar | `ddMeleeApply` |
| Animación de tajo en 3 fases | `meleeT` | Existente pero **no disparable con armas blancas** | Adaptar (disparador explícito) | `playerAnim.triggerMelee`; `.pAnim.meleeT/meleeCombo` |
| Hitstop / sacudida / partículas / texto | `hitstop`, `R.shake`, `effects` | Existente (`Cs`, `es`, `vs`, `Tp`) | Conservar | `ddMeleeApply` reutiliza `Cs/es/vs/Tp/di` |
| Aviso antes de dañar | windup enemigo | Existente | Conservar | no se toca (`wp`, estados `windup`) |
| Daño por perfil y sinergias | `hurtEnemy` | Existente y más rico (`lu.applyEnemy`) | Conservar | `ddMeleeApply` llama a `lu.applyEnemy` |
| Estilo con rangos y decaimiento | `addStyle`, `updateStyle` | Existente (combo `Te/we/we` propio del máster) | Conservar | no se duplica: el `addStyle` de la referencia no se importa |
| Disparo con balística y cadencia | `DD.WEAPONS`, `tryShoot` | Existente (P1 ya validado, 51/51) | Conservar | suite `p1_weapon_fire.js` |
| IA de enemigos (5 arquetipos) | `DD.ENEMIES` | Existente y más amplia (director, Residentes) | Conservar | no se toca |
| Cámara / HUD / guardados / economía | propios de su juego | Existentes | Conservar | no se tocan |

**Regla de no convivencia:** el sistema transferido **sustituye** al anterior en el
arma blanca. Una sola ruta de ataque cuerpo a cuerpo, un solo temporizador, un solo
estado (`ye.melee71`). Interruptor de reversión completo: `window.DD_MELEE_V1 = false`
(probado en T9: sin el sistema, el clic derecho no produce ataque).

---

## 6. Plan P2–P7 reordenado contra la referencia

| Bloque | Alcance (derivado de DEVICDEAD, no de una lista de deseos) | Estado |
|---|---|---|
| **P0** | Correcciones válidas del máster | Conservado |
| **P1** | Disparo: cadencia, balística, impacto, recompensa | Conservado (51/51) |
| **P2** | Cuerpo a cuerpo: combo de 3, estocada, lanzamiento, elevación, retroceso, `atkSlow`, esquiva de la referencia, Resonancia, disparador de animación | **Ejecutado** (10/10) |
| **P3** | Armas de fuego de la referencia: `burst`/`burstGap`, `continuous` + `heat`, `rocket`/`dot2`, `echo`, `afterimage`, `armorBreak`, `bubble`. Se implementan sobre `ddWeaponTrigger` y las 121 armas existentes, **sin importar** `DD.WEAPONS` (el arsenal del máster no se reduce) | Pendiente |
| **P4** | Enemigos de la referencia: `chaser` con `lunge`, `ranged` con `shotDmg`, `tank` con `armored`, `circler`, `pauser`. Se mapean a los tipos del máster (`sprinter`, `speaker`, `tank`, `dancer`) **sin tocar** Residentes, IDs, vida ni secuencia `Ao` | Pendiente |
| **P5** | Jefes de la referencia: `soberanos` con `radius`, `color`, `weapon` y fases. Se transfiere la **estructura de fases** a los Residentes existentes | Pendiente |
| **P6** | Presentación de combate de la referencia: textos de daño a 60 u de altura, partículas por golpe, estela de la esquiva, aviso de estilo | Pendiente (reutiliza `vs/Tp/Cs/es`) |
| **P7** | Validación final: fidelidad medida, controles, sensación, compatibilidad con HUB/campaña/economía/guardados, navegador real | Pendiente |

Criterio de cierre de cada bloque: una prueba reproducible en `tools/qa/` que falle si
el valor de la referencia cambia, más una entrada en este mismo informe.

---

## 7. Dependencias y riesgos

### Dependencias satisfechas

1. **Referencia anclada**: `reference/devidead.html` con SHA-256 en el informe.
2. **Puntos de enganche del motor** (verificados, no supuestos):
   - `pa` (entrada de movimiento) y `fa` (fuego) → input del botón derecho añadido en `pointerdown` + `contextmenu`.
   - `Tf(dt)` → `ddMeleeStep` y `ddResonanceTick` se ejecutan una vez por fotograma, **después** de la esquiva y **dentro** de la declaración `const` existente (romperla convertía `h` en el canvas: incidencia real detectada por la suite y corregida).
   - `ddWeaponTrigger` (rama melee) → no se ha tocado; el combo va por su propia ruta y el arma de fuego conserva el disparo (T10).
   - Rig orgánico (`playerAnim`) → expuesto por el propio IIFE (`w.playerAnim`); se añade `triggerMelee` sin salir del bloque.
   - `DD_WORLD.drawEnemy` / `enemyGeometry` → `z` y sombra en el suelo para la elevación.
   - `lu.applyEnemy`, `Ep`, `Cs`, `es`, `vs`, `Tp`, `di`, `pe` → reutilizados sin duplicar.
3. **Reversión**: `window.DD_MELEE_V1`.

### Riesgos abiertos

| Riesgo | Por qué importa | Mitigación |
|---|---|---|
| `Q` cambia de función (dado → Resonancia) | un jugador con la costumbre del dado pierde esa tecla | el dado sigue en `Z`; documentado en la ayuda de controles |
| La curva de daño de `DEVICDEAD` (13/16/30) es de un juego de 26 hp de enemigo; el máster tiene Residentes de cientos de hp | el combo puede sentirse flojo o roto según el enemigo | el daño pasa por `lu.applyEnemy` con perfil y sinergias; P3 debe calibrar con la tabla de vida del máster y **medirlo**, no estimarlo |
| La elevación usa `liftBase71` porque el suelo del máster no es `z = 0` | sin base, el salto queda clavado en 4 u (incidencia real) | base por enemigo y prueba T7 que exige subida y aterrizaje |
| El estilo de la referencia (`+6/+12/+3/−20`) **no** se ha transferido | evitar dos sistemas de puntuación compitiendo | el combo del máster (`Te`, `we`, `we`) sigue siendo la única fuente; si P6 lo requiere, se mapea sobre él |
| Sin navegador en el sandbox | lo puramente visual no está verificado | todo lo medible se prueba por `testStep`; la verificación visual queda para P7 en navegador real |
| `startRun` lanza una excepción de DOM en el arnés de Node | puede enmascarar fallos | las suites comprueban el estado por `getSnapshot`/`getActors` y reintentan hasta tener partida viva |

---

## Anexo A · Validación ejecutada en esta fase

| Suite | Resultado | Qué cubre |
|---|---|---|
| `tools/qa/p1_boot_engine.js` | **17/17** | arranque del motor, cadencia real, bala, impacto, muerte y recompensa, equipar por la puerta del motor, bocajarro |
| `tools/qa/p1_weapon_fire.js` | **51/51** | disparo, dispersión, sinergias, retroceso |
| `tools/qa/p2_devicdead_combat.js` | **10/10** | combo de 3, ventana de 0,5 s, estocada, lanzamiento y elevación, esquiva, Resonancia, reversión, no convivencia con el arma de fuego |
| Compilación de los 32 bloques `<script>` | **32/32 sin error** | `node --check` por bloque |

Reproducir:

```bash
node tools/qa/p1_boot_engine.js
node tools/qa/p1_weapon_fire.js
node tools/qa/p2_devicdead_combat.js
```

## Anexo B · Estado de la fase

FASE 02 **no se cierra**: P2 está transferido y medido, P3–P7 siguen abiertos.
FASE 03 **no se ha iniciado**.
