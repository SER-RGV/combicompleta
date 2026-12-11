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
| **P3** | Armas de fuego de la referencia: `burst`/`burstGap`, `continuous` + `heat`, `rocket`/`dot2`, `echo`, `afterimage`, `armorBreak`, `bubble`. Se implementan sobre `ddWeaponTrigger` y las 121 armas existentes, **sin importar** `DD.WEAPONS` (el arsenal del máster no se reduce) | **Ejecutado** (28/28) — ver §8 |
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
| `tools/qa/p3_devicdead_weapons.js` | **28/28** | ráfagas, calor y sobrecalentamiento, cohetes y `dot2`, eco, afterimage, rotura de defensa, integración y fidelidad contra la referencia |
| Compilación de los 32 bloques `<script>` (31 ejecutables + 1 `text/plain`) | **31/31 ejecutables sin error** | `node --check` por bloque |

Reproducir:

```bash
node tools/qa/p1_boot_engine.js
node tools/qa/p1_weapon_fire.js
node tools/qa/p2_devicdead_combat.js
node tools/qa/p3_devicdead_weapons.js
```

## Anexo B · Estado de la fase

FASE 02 **no se cierra**: P1, P2 y P3 están transferidos y medidos; P4–P7 siguen
abiertos. FASE 03 **no se ha iniciado**.

| Bloque | Estado |
|---|---|
| P1 · disparo | Cerrado y validado (17/17 + 51/51) |
| P2 · cuerpo a cuerpo | Cerrado y validado (10/10) |
| P3 · comportamientos de arma | Cerrado y validado (28/28) |
| P4 · arquetipos enemigos | No iniciado |
| P5 · fases de los Soberanos | No iniciado |
| P6 · presentación de combate | No iniciado |
| P7 · validación en navegador real | No iniciado |

---

## 8. P3 · Comportamientos de arma (cierre)

Informe completo, con la trazabilidad línea a línea de la referencia y los
criterios de aceptación uno a uno: **`docs/DEADBEAT_DISCO_FASE_02_P3_ARMAS_DEVICDEAD.md`**.
Esta sección resume lo que cambia aquí arriba y lo que queda declarado.

### 8.1 Correspondencias aplicadas

| Rasgo | Referencia | Arma del máster | Valores |
|---|---|---|---|
| `burst` + `burstGap` | 858 / 2861 / 2783 | `m16` | 3 disparos, hueco 0,05 s |
| `continuous` + `heat` | 852 / 2925‑2947 | `flamer` | +9 por tick, tope 100, sobrecalentamiento 1,2 s, daño 0,16×, cadencia 0,08 |
| `rocket` + `dot2` | 864 / 3318 / 3282‑3295 | `c041_lanzacohetes`, `c042_lanzagranadas` | radio 100, 0,7×, pulso 26 a 0,45 s en radio 80 |
| `echo` | 870 / 2899‑2923 | `c083_clonador` | vida 0,7 s, cadencia 0,14 s, 0,5×, últimos 3 disparos |
| `afterimage` | 876 / 2880‑2898 | `c074_portal_gun` | 0,32 s, 0,7× |
| `armorBreak` | 858 (declarado, **nunca leído**) | `railgun` | 3 impactos, 3 s, ×1,5 físico |

### 8.2 Dos adaptaciones, declaradas

1. **`echo`** — en la referencia nace en `onReloadComplete()`. El máster no tiene
   recarga ni munición (las 34 apariciones de `clip` son `ctx.clip()` del canvas),
   así que se dispara **al cerrar la ráfaga** (`stopGap` 0,14 s). Se conserva la
   causa funcional (dejar de disparar) y el efecto (repetir los últimos 3). No se
   introduce un cargador: habría cambiado la cadencia de las 121 armas.
2. **`armorBreak`** — en `reference/devidead.html` el flag aparece **una sola vez**
   (línea 858, en la ficha de `amen`) y **ningún punto del código lo lee**. Es un
   flag muerto. Se implementó la **intención declarada** en la ficha (3 impactos
   seguidos → defensa rota 3 s → ×1,5 al daño físico, aplicado en el punto nativo
   `lu.applyEnemy`/`lu.applyBoss`). **No se presenta como fidelidad literal**, y la
   prueba V2 de la suite vigila si la referencia empieza a leerlo de verdad.

### 8.3 Carencias declaradas (fuera del encargo de P3, no asignadas)

Detectadas al inspeccionar la referencia, sin equivalencia limpia en el máster.
Se dejan escritas para que no se lean como olvido:

| Rasgo | Arma DEVICDEAD | Qué hace en la referencia (verificado) | Por qué no se asigna |
|---|---|---|---|
| `mark` | `pistola` (840) | marca al enemigo (`e.marked`, 3298) y el **siguiente** disparo marcado hace ×1,3 (3296); igual sobre el jefe (3311/3313) | el máster no tiene estado de marca por objetivo; mapearlo añade un estado nuevo con temporizador propio. **Mecanismo completo y funcional en la referencia**: es una carencia real del máster, no un flag muerto |
| `bubble` | `pistola2` (882) | al disparar crea una zona de radio 150 y 3,2 s (2908) que **anula los proyectiles enemigos** que la cruzan (3279) | requiere un sistema de zonas persistentes que el máster no tiene. También completo en la referencia |
| `ricochet` | `revolver` (840) | rebote de proyectiles | **ya existe** en el máster (`bounces`): no se duplica |

Las tres quedan **fuera del encargo de P3** (los seis comportamientos pedidos) y
no asignadas. `mark` y `bubble` son candidatas naturales a P4/P6: ambas son
mecánicas reales que DEVICDEAD implementa por completo.

### 8.4 Defecto real del motor corregido

El cohete llamaba a `ddWTRocketHit(a)` en el **primer fotograma**, detonando a
~80 px de la boca del arma. Ahora detona al impactar o al expirar. Verificado: la
explosión pasa de `x=1330,3` a `x=1392,3` sobre una diana a 1400.

### 8.5 Estado

- Suites: P1 17/17 · P1 51/51 · P2 10/10 · P3 28/28 · 31/31 bloques compilan.
- Arsenal: **121 armas antes y después**, ninguna eliminada ni renombrada.
- Reversión: `window.DD_WEAPON_TRAITS_V1 = false`.
- **Validación visual en navegador: NO realizada** (el entorno no tiene navegador).
- Commits: `d2ea07a` (P3) y `a0accc0` (hash en el informe), empujados a
  `arena/cc4231e7-combicompleta`.
