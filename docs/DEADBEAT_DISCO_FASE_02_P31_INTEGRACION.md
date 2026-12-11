# DEADBEAT DISCO — FASE 02 · P3.1
## Auditoría de integración P1 + P2 + P3

Fecha: 2026-12-10. Rama: `arena/cc4231e7-combicompleta`.
Commit de partida: `57f0fdb` (cierre documental de P3).

---

## 1. Veredicto

| Pregunta | Respuesta |
|---|---|
| ¿P1, P2 y P3 conviven sin conflicto de estado? | **Sí**, tras corregir un defecto real (P3.1-01) |
| ¿Conservan sus resultados anteriores? | **Sí**: 17/17, 51/51, 10/10, 28/28 |
| ¿Hay defectos críticos abiertos? | **No** |
| ¿Se autoriza P4? | **Recomendación: sí, con condiciones** (§7) |

**No se declara la integración completa sin reservas.** Hubo un defecto de
severidad alta que afectaba a la jugabilidad real y que ninguna de las 106
pruebas anteriores detectaba. Está corregido y cubierto por prueba nueva.

---

## 2. Matriz de compatibilidad

Leyenda: **OK** compatible y verificado · **DEF** defecto encontrado y corregido
· **N/A** no interactúan.

| # | Dimensión | P1 ↔ P2 | P1 ↔ P3 | P2 ↔ P3 | Prueba |
|---|---|---|---|---|---|
| 1 | Inicialización conjunta | OK | OK | OK | N1 |
| 2 | Estado compartido | OK (P2 en el jugador) | OK (P3 en `window`) | OK (con defecto corregido, DEF-01) | N2, N3‑N5 |
| 3 | Disparo vs. melee | OK: el tajo no dispara y el disparo no corta | OK | OK: el arma blanca no acumula calor | N6, I4 |
| 4 | Cambio de arma en combate | OK | OK | OK: sin residuo de calor ni cola | N9, I1 |
| 5 | Referencia compartida del arma | OK | OK: el rasgo se lee del arma real | OK | N8 |
| 6 | Impactos vs. animación | OK | OK | OK | N11 |
| 7 | Proyectiles en vuelo + cambio de arma | N/A | OK: el cohete conserva su payload | N/A | N10 |
| 8 | Resonancia vs. rasgos | OK | OK | OK: no se pisan | N7 |
| 9 | Reversión | OK | OK | OK: apagar P3 no apaga P1 ni P2 | N12, I5, T9 |
| 10 | Fuga entre partidas | OK (P2 se reinicia en `ye`) | OK | **DEF-01** (corregido) | N3‑N5 |

---

## 3. Defectos encontrados

### DEF-01 · El estado de P3 sobrevive a las partidas nuevas · **Severidad ALTA** · Corregido

**Síntoma reproducible.** Terminar una partida con el `flamer` sobrecalentado y
empezar **Nueva partida** dejaba el arma bloqueada desde el primer fotograma.

```
medido antes de jugar:   calor = 100   overheat = 1.2   ¿dispara? NO
tras "Nueva partida":    calor = 100   overheat = 1.12  ¿dispara? NO
```

**Causa raíz.** El estado de P3 vive en `window.DD_WTRAITS_STATE`. El arranque de
partida (`rp()`) reinicia el estado de P2 —que vive en el objeto del jugador
`ye.melee71`— y el de P1, pero **nadie limpiaba el de P3**. Arrastraba calor,
sobrecalentamiento, colas de ráfaga, cohetes en vuelo, pulsos `dot2` pendientes,
ecos, afterimages y defensas rotas.

**Por qué no lo detectó ninguna suite.** P1, P2 y P3 empiezan siempre con
`weaponTraitsReset()` explícito o con partida creada desde cero. Ninguna
**cruzaba** el límite de una partida a otra, que es justo donde estaba el fallo.

**Corrección.** `ddWTResetRun()`, llamada desde `rp()` con guarda de tipo:

```js
function rp(){window.DD_DICE.reset(),("function"==typeof ddWTResetRun&&ddWTResetRun());
```

Limpia `burst`, `heat`, `overheat`, `echo`, `afterimage`, `bombs`, `armor`,
`boomLog`, `lastBoom`, `trail`, `armorHits`, `pulseOpen` y `lastShotT`.
**La guarda `typeof` es obligatoria**: los arneses de P1 extraen funciones sueltas
del motor a un sandbox donde el módulo P3 no existe.

**Verificación.**

```
tras la corrección:  calor = 0   overheat = 0   ¿dispara? SÍ
```

Cubierto por **N3** (calor), **N4** (cohetes en vuelo), **N5** (defensas rotas,
ecos, afterimages). N3 se puso en rojo con el código anterior y en verde con el
arreglo: no es una prueba que pase por construcción.

**Alcance del cambio:** 1 línea en `rp()` + 12 líneas de función. Nada más del
motor se ha tocado.

### DEF-02 · `.git` reiniciado entre turnos · **Severidad MEDIA** · Entorno, no código

Al empezar un turno, el índice de Git vuelve a `0133b3a` aunque el árbol de
trabajo contenga todo el trabajo y el remoto esté correcto. Consecuencia: un
commit nuevo queda anclado en `main`. **No se ha perdido trabajo nunca** (se
detectó y reancló dos veces, con SHA del fichero verificado idéntico antes y
después), pero es una trampa para cualquiera que continúe la sesión.
Mitigación aplicada: reanclar con `git reset --mixed origin/<rama>` al empezar y
comprobar `git log` antes de commitear.

### DEF-03 · `debugNewRun` no existía · **Severidad BAJA** · Carencia de herramienta

No había forma de simular «Nueva partida» desde QA: `startRun()` **solo actúa si
no hay partida viva**, así que nunca reiniciaba nada. El defecto DEF-01 era
invisible sin esta herramienta. Añadido el gancho de QA `debugNewRun()`, que
llama al mismo `rp()` que el botón de Nueva partida.

### Sin defectos en lo demás

No se han encontrado conflictos de estado entre disparo, melee y rasgos de arma;
ni referencias compartidas inconsistentes; ni corrupción de animaciones por
impactos. **No se ha modificado ninguna mecánica ya validada**: los únicos
cambios en el motor son DEF-01 y el gancho DEF-03.

---

## 4. Pruebas ejecutadas y resultados

### 4.1 Suites existentes (sin cambios de resultado)

| Suite | Antes de P3.1 | Después de P3.1 |
|---|---|---|
| `tools/qa/p1_boot_engine.js` | 17/17 | **17/17** |
| `tools/qa/p1_weapon_fire.js` | 51/51 | **51/51** |
| `tools/qa/p2_devicdead_combat.js` | 10/10 | **10/10** |
| `tools/qa/p3_devicdead_weapons.js` | 28/28 | **28/28** |
| Integridad de bloques `<script>` | 31/31 | **31/31** |

### 4.2 Suite nueva de integración

`tools/qa/p31_integration.js` — **12/12**, estable en **10 ejecuciones seguidas**.

| Prueba | Qué mide | Resultado |
|---|---|---|
| N1 | los tres bloques arrancan juntos y activos; los 6 rasgos se publican | 6 rasgos |
| N2 | P3 en `window`, P2 en el jugador: coexisten sin pisarse | OK |
| N3 | **partida nueva**: calor 100 → 0 y el arma vuelve a disparar | 100 → 0, dispara |
| N4 | **partida nueva**: no sobrevive un cohete en vuelo | 1 en vuelo, 0 explosiones |
| N5 | **partida nueva**: sin defensas rotas, ecos ni afterimages | 1 → 0 |
| N6 | el arma blanca no acumula calor; el arma de fuego no dispara combo | 0 calor, combo ‑1 |
| N7 | resonancia de P2 y ráfaga de P3 sin interferencia | cola 2 → 0 |
| N8 | el rasgo sale del arma realmente equipada | m16 sí, m1911 no |
| N9 | cambio de arma a mitad de combate sin residuo | 36 → 0 calor |
| N10 | cohete en vuelo + cambio de arma: conserva payload | radio 100, arma c041 |
| N11 | disparar durante la animación de melee: ninguno se corrompe | 1 disparo, cola ≤2 |
| N12 | apagar P3 no apaga P1 ni P2, y se puede reencender | OK |

### 4.3 Defectos del propio runner de integración, corregidos antes de dar verde

Las 12 pruebas se pusieron en rojo en el primer borrador por **premisas mías
equivocadas**, no por defectos del juego. Quedan documentadas porque el mismo
error puede repetirse:

| Síntoma | Causa real |
|---|---|
| N1/N2 «P2 no activo» | se buscaba `DD_MELEE` como global; el módulo es privado y lo que se publica es `snapshot.combat` |
| N6/N11 «sin arma blanca» | `weaponRig.setWeapon` **falla si el arma no está poseída** (tope de 2 armas). Se usa `debugEquipWeapon` |
| N8 «rasgo null» | el rasgo solo se fija **al disparar**; la prueba leía antes de disparar |
| N10 «no explota» | el cohete tarda ~8 fotogramas; se avanzaban 3 y luego se miraba tarde |
| N11 «cola = 2» | la cola de 2 **es el estado normal** tras el primer disparo (1 inmediato + 2 en cola) |
| N12 «interruptor true» | `fresh()` arranca partida y `rp()` **vuelve a encender** P3. Hay que apagarlo después |

---

## 5. Archivos modificados

| Archivo | Cambio | Motivo |
|---|---|---|
| `DEADBEAT24.html` | +24 / −1 líneas | `ddWTResetRun()` + enganche en `rp()` (DEF‑01) y gancho QA `debugNewRun` (DEF‑03) |
| `tools/qa/p31_integration.js` | **nuevo**, 12 pruebas | Cobertura de integración inexistente |
| `docs/DEADBEAT_DISCO_FASE_02_P31_INTEGRACION.md` | **nuevo** | Este informe |
| `docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt` | regenerado | Integridad |

**No se ha tocado**: IA enemiga, `mark`, `bubble`, arsenal, Residentes, HUD,
campaña, economía, guardados, ni ninguna mecánica validada de P1/P2/P3.

---

## 6. Riesgos pendientes

| Riesgo | Severidad | Estado |
|---|---|---|
| El equilibrio de `railgun` (×1,5) y `flamer` (0,16×/tick) es fiel a una referencia con otra escala de vida | Media | **Abierto**; es trabajo de P6/P7, no de una auditoría |
| Los enganches se resuelven por guarda `typeof`: renombrar `ddWT*` los desactiva **en silencio** | Media | Aceptado y documentado; N1 y N3 lo detectarían |
| El `echo` cuelga del fin de ráfaga, no de una recarga (el máster no tiene munición) | Baja | Adaptación declarada en P3; si se añade munición, debe volver a la recarga |
| `armorBreak` implementa una intención que la referencia **nunca lee** | Baja | Declarado en P3; la prueba V2 vigila si la referencia cambia |
| **Sin validación visual en navegador** | Media | **Abierto**: el entorno no tiene navegador. Nada de lo visual está visto |
| `.git` se reinicia entre turnos (DEF‑02) | Media | Entorno; mitigado con reanclaje verificado |

---

## 7. Recomendación para autorizar P4

**Recomendación: SÍ, con condiciones.**

Argumentos a favor: las cuatro suites conservan sus resultados, hay 12 pruebas
nuevas de integración estables, el único defecto funcional encontrado está
corregido y cubierto por prueba, y el cambio en el motor es de 24 líneas
localizado en el arranque de partida.

Condiciones que pondría:

1. **P4 debe empezar por el mismo gesto que P3.1**: escribir primero la prueba de
   integración del arquetipo nuevo contra P1/P2/P3, y solo después el código.
   DEF‑01 estuvo invisible tras 106 pruebas verdes por mirar cada bloque aislado.
2. **`mark` y `bubble` no se tocan en P4** salvo autorización expresa (así lo fija
   el encargo de P3.1). Son mecánicas completas en la referencia y merecen su
   propio bloque, no un añadido de pasada.
3. **Antes de tocar la IA**, conviene decidir el equilibrio de §6: si P4 sube la
   vida o la agresividad de los enemigos sin revisar `railgun`/`flamer`, el juego
   puede volverse trivial o imposible y no se sabrá a qué bloque culpar.
4. **P7 debe incluir la validación visual** que ni P3 ni P3.1 han podido hacer.

No he iniciado P4.

---

## Anexo · Reproducir

```bash
cd /home/user/combicompleta
node tools/qa/p1_boot_engine.js        # 17/17
node tools/qa/p1_weapon_fire.js        # 51/51
node tools/qa/p2_devicdead_combat.js   # 10/10
node tools/qa/p3_devicdead_weapons.js  # 28/28
node tools/qa/p31_integration.js       # 12/12
```
