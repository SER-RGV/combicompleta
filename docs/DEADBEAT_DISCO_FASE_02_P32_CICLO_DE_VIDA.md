# DEADBEAT DISCO — FASE 02 · P3.2
## Auditoría del ciclo de vida y persistencia de estados

Fecha: 2026-12-10. Rama: `arena/p32-lifecycle-audit`.
Base: `e876d21` (cierre de P3.1). Línea base verde: 17 / 51 / 10 / 28 / 12 + 31 bloques.

---

## 1. Veredicto

| Pregunta | Respuesta |
|---|---|
| ¿Todas las transiciones verificadas? | **Sí**: 7 escenarios (A–G), 18 pruebas |
| ¿Fugas críticas conocidas? | **Ninguna abierta**. Una encontrada (D3) y corregida |
| ¿Persistencia legítima protegida? | **Sí**, verificada contra pérdida |
| ¿Suites anteriores siguen pasando? | **Sí**, sin cambios de resultado |
| ¿Se autoriza P4? | **Sí, con condiciones** (§8) |

Se encontró **un defecto funcional** (D3, severidad media-alta) y **dos
observaciones** que no son defectos pero debían documentarse (D1, D2). También
se corrigió un **error de comprobación propio** que queda escrito para que no se
repita.

---

## 2. Mapa de estados: temporales vs. permanentes

### 2.1 Estado TEMPORAL (debe morir con la partida)

| Estado | Dónde vive | Se limpia en | Verificado por |
|---|---|---|---|
| Calor / sobrecalentamiento | `window.DD_WTRAITS_STATE.heat/overheat` | `rp()` → `ddWTResetRun()` | A1, B3, F1 |
| Cola de ráfaga | `…burst` | `rp()` | A2 |
| Cohete en vuelo / pulsos `dot2` | `…bombs` + `wa[]` | `rp()` | A3, D1 |
| Ecos / afterimages | `…echo`, `…afterimage` | `rp()` | A4 |
| Defensas rotas | `…armor` | `rp()` | A4, F2 |
| Ataque de melee, combo, cadencias | `ye.melee71` | **`fp()`** (nuevo) + `rp()` | B2 |
| Esquiva / resonancia | `ye.roll*`, `ddResonanceState()` | `fp()` + `rp()` | B2 |
| Progreso de la partida (armas, monedas, nivel) | `Dt.owned`, `Dt.credits` | `Mo()` dentro de `rp()` | G2, G3 |

### 2.2 Estado PERMANENTE (debe sobrevivir)

| Estado | Dónde vive | Verificado por |
|---|---|---|
| Récord de sala (`dmodisco_best_v5`) | `localStorage` | G1 |
| Logros (`dmodisco_ach_v1`) | `localStorage` | G1 |
| Mejoras permanentes (`dmodisco_upgrades_v1`) | `localStorage` | G1 |
| Historial (`dmodisco_hist_v3`), moneda meta (`dmodisco_currency_v1`) | `localStorage` | G1 (mismo mecanismo) |

---

## 3. Matriz de transiciones

Filas: situación de origen. Columnas: a dónde se va. Cada celda indica si el
estado temporal se reinicia.

| Desde ↓ / Hacia → | Nueva partida | Muerte | Reintento | Menú |
|---|---|---|---|---|
| **En combate** | ✅ `rp()` → `ddWTResetRun()` | ✅ `fp()` deja el combate en reposo (D3 corregido) | ✅ limpio | ✅ partida parada, estado congelado inerte |
| **A mitad de un ataque** | ✅ | ✅ **antes: quedaba colgado** (D3) | ✅ | ✅ |
| **Con cohete en vuelo** | ✅ sin explosión tardía | ✅ no explota después | ✅ | ✅ |
| **Con calor al tope** | ✅ heat 0, arma útil | ✅ | ✅ | ✅ |
| **Con defensas rotas** | ✅ 0 | ✅ | ✅ | ✅ |

**Regla que sostiene la matriz:** existe **una sola** ruta de arranque
(`rp()`) y **una sola** de fin (`fp()`). Se verificó que las cuatro entradas a
partida nueva (`startRun`, botón JUGAR, modo exploración y `debugNewRun`) pasan
todas por `rp()`, así que no hay camino que se salte la limpieza.

---

## 4. Defectos encontrados

### D3 · El ataque de melee queda colgado al terminar la partida · **MEDIA-ALTA** · Corregido

**Reproducción.**

```
1. equipar arma blanca, iniciar tajo            → attack = "launch", t = 0.017
2. morir o abandonar a mitad del tajo           → attack = "launch", t = 0.017
3. avanzar 60 fotogramas (1 s de juego)         → attack = "launch", t = 0.017   ← congelado
4. intentar atacar de nuevo                     → no responde
```

**Causa raíz.** El ataque vive en el jugador (`ye.melee71.attack`) y lo avanza
`ddMeleeStep`, que sólo corre con la partida viva. `fp()` —la ruta única de fin:
muerte, rendición y victoria— apagaba la partida pero **no tocaba el estado de
combate del jugador**. `rp()` sí lo reinicia, así que el bloqueo se disolvía al
empezar otra partida; hasta entonces el jugador quedaba con un ataque fantasma
a medias.

**Corrección.** Se extrae la limpieza que ya existía en el puente de QA
(`resetCombat`) a una función propia, `ddMeleeResetState()`, y se llama desde
`fp()` **antes** de cerrar la partida:

```js
fp = function () {
  try { if (window.__DD_BRIDGE && window.__DD_BRIDGE.resetCombat) window.__DD_BRIDGE.resetCombat(); } catch (e) {}
  const result = ddOriginalEndRun.apply(this, arguments);
```

`resetCombat` pasa a delegar en la misma función: **una sola limpieza, no dos**.
No se ha añadido lógica nueva de combate, ni se ha alterado daño, cadencia,
alcance ni multiplicadores.

**Prueba que lo detecta y lo demuestra.** B2 se puso en rojo con el código
anterior y en verde con el arreglo, verificado en la misma sesión:

| Código | Resultado de B2 |
|---|---|
| Con el arreglo | `ataqueDespues: null` → **PASS** |
| Arreglo revertido (temporalmente) | `ataqueDespues: "launch"` → **FAIL 17/18** |

### D1 · Residuo inerte de `overheat` y `armor` tras el fin de partida · **INFORMATIVO** · No se toca

Tras morir, `overheat` conserva su valor (p. ej. 0,25) y `armor` conserva las
roturas, porque el tick que los descuenta ya no corre. **Se comprobó que no
tiene efecto observable:**

- `overheat` en el arranque vale 0; nunca se dibuja (no hay HUD de calor).
- `armor` se filtra por `r.e === enemy`; en otra partida esos objetos ya no
  existen, así que el multiplicador nunca se aplica.
- Ambos los limpia `ddWTResetRun()` en `rp()`.

**No se ha cambiado nada** — sería una refactorización preventiva sin defecto
reproducible, y el encargo lo prohíbe expresamente. Queda documentado como
residuo conocido e inocuo, cubierto por B3 (que verifica que no se hereda).

### D2 · El arsenal se reinicia en cada partida · **ES DISEÑO** · Documentado

```
S1 tras equipar m16:      owned = m16,m1911
S2 tras nueva partida:    owned = m1911        ← se pierde
```

**No es una pérdida de progreso**: es el bucle roguelike del juego. `Mo()`
reinicia `Dt.slots`, `Dt.owned`, `Dt.credits` y `Dt.serial`, y la llama `rp()`.
No existe ningún guardado de arsenal (`dmodisco_arsenal` y similares: 0
apariciones), frente a récords, logros y mejoras, que **sí** viven en
`localStorage` y **sí** sobreviven (G1). El veredicto del encargo —«no borrar
datos legítimos del jugador»— se cumple: no se borra nada que el diseño
considere permanente.

Queda fijado por prueba (G3) para que un cambio futuro en `Mo()` o en `rp()` no
rompa esta distinción sin que nadie se entere.

---

## 5. Error de comprobación propio (documentado)

En la primera medición de persistencia leí `owned` **después** de un
`debugNewRun()` y concluí «pierde armas». Era una lectura contaminada: `rp()`
reinicia el arsenal por diseño. La medición correcta exige distinguir
**temporal** de **permanente** antes de juzgar. Se corrigió el enfoque (G2, G3)
y se deja escrito porque es exactamente el tipo de falso positivo que la
auditoría debía evitar.

---

## 6. Suites y resultados

### 6.1 Regresión (sin cambios de resultado)

| Suite | Antes de P3.2 | Después de P3.2 |
|---|---|---|
| `p1_boot_engine.js` | 17/17 | **17/17** |
| `p1_weapon_fire.js` | 51/51 | **51/51** |
| `p2_devicdead_combat.js` | 10/10 | **10/10** |
| `p3_devicdead_weapons.js` | 28/28 | **28/28** |
| `p31_integration.js` | 12/12 | **12/12** |
| Bloques `<script>` | 31/31 | **31/31** |

### 6.2 Suite nueva de ciclo de vida

`tools/qa/p32_lifecycle.js` — **18/18**, estable en **8 ejecuciones seguidas**.

| ID | Escenario | Qué verifica | Resultado |
|---|---|---|---|
| A1 | Nueva partida | calor 100 → 0 y el arma vuelve a disparar | PASS |
| A2 | Nueva partida | cola de ráfaga 2 → 0, sin arma asociada | PASS |
| A3 | Nueva partida | cohete en vuelo no explota en la partida nueva | PASS |
| A4 | Nueva partida | ecos, afterimages y roturas a 0 | PASS |
| B1 | Muerte | ningún efecto sigue corriendo tras el fin | PASS |
| B2 | Muerte/abandono | **el combate queda en reposo** (D3) | PASS |
| B3 | Muerte | el residuo inerte no se hereda al reintentar | PASS |
| C1 | Reintento | partida viva, jugador vivo, estado a cero | PASS |
| C2 | Reintento | sin eventos duplicados: `[1,1,1]` disparos por ciclo | PASS |
| D1 | Abandono | partida parada y sin explosiones posteriores | PASS |
| D2 | Abandono | el arranque siguiente es limpio | PASS |
| E1 | Menú | no queda partida viva | PASS |
| E2 | Menú | el inicio siguiente dispara y está limpio | PASS |
| F1 | 5 ciclos | los 5 limpios, 0 proyectiles heredados | PASS |
| F2 | 5 ciclos | sin acumulación de contadores de rasgos | PASS |
| G1 | Persistencia | récord, logros y mejoras intactos | PASS |
| G2 | Temporal vs permanente | sólo el temporal se reinicia | PASS |
| G3 | Arsenal = partida | `m1911` → `+cohete` → `m1911` por diseño | PASS |

**Ninguna prueba limpia el estado antes de medirlo.** `ensuciar()` deja calor,
cola, cohete, pulsos y roturas, y la medición se hace **después** de la
transición: si un helper limpiara, la prueba no podría detectar la fuga. Esto
fue un requisito explícito del encargo y se cumple en A–F.

---

## 7. Archivos modificados

| Archivo | Cambio |
|---|---|
| `DEADBEAT24.html` | +25 / −5 líneas: `ddMeleeResetState()` extraída, llamada desde `fp()` (D3) y gancho QA `debugEndRun` |
| `tools/qa/p32_lifecycle.js` | **nuevo**: 18 pruebas de ciclo de vida |
| `docs/DEADBEAT_DISCO_FASE_02_P32_CICLO_DE_VIDA.md` | **nuevo**: este informe |
| `docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt` | regenerado |

**No se ha tocado**: arsenal, IA enemiga, daño, cadencia, alcance,
multiplicadores, `mark`, `bubble`, ni mecánicas de P1/P2/P3.
`resetCombat` conserva su nombre y su contrato (lo usan P2, P3 y P3.1).

---

## 8. Riesgos residuales y recomendación para P4

### Riesgos

| Riesgo | Severidad | Estado |
|---|---|---|
| **Sin validación visual en navegador**: todo lo auditado es estado medible, no píxeles | Media | **Abierto** (el entorno no tiene navegador) |
| Equilibrio de `railgun` ×1,5 y `flamer` sigue sin calibrar para la escala del máster | Media | **Abierto**; tarea de P6/P7 |
| El arsenal se reinicia por partida: si el diseño cambia a metaprogresión, hay que revisar `Mo()` y G3 | Baja | Documentado y fijado por prueba |
| Residuo inerte `overheat`/`armor` tras morir (D1) | Muy baja | Conocido, sin efecto, no se toca |
| Los enganches por guarda `typeof` fallan en silencio si se renombran | Media | Aceptado; las suites lo detectarían |
| `.git` se reinicia entre turnos | Media | Entorno; reanclaje verificado en cada turno |

### Recomendación

**Sí a P4, con estas condiciones:**

1. **P4 empieza por la prueba de transición, no por el código.** Dos fases
   seguidas (DEF‑01 en P3.1, D3 en P3.2) han encontrado defectos **en el borde**
   entre sistemas, no dentro de ellos. Los arquetipos enemigos tocan muerte,
   oleadas y reaparición: exactamente el terreno donde han aparecido los fallos.
2. **Cualquier estado nuevo de P4 debe declarar en qué columna del mapa §2 vive**
   (temporal o permanente) y quién lo limpia. D3 nació de un estado temporal sin
   dueño en el fin de partida.
3. **Decidir el equilibrio antes de subir la dificultad enemiga** (riesgo ya
   señalado en P3.1 y aún abierto).
4. **P7 debe seguir incluyendo la validación visual**, que ni P3, ni P3.1, ni
   P3.2 han podido hacer.

**No se inicia P4.**

---

## Anexo · Reproducir

```bash
cd /home/user/combicompleta
node tools/qa/p1_boot_engine.js        # 17/17
node tools/qa/p1_weapon_fire.js        # 51/51
node tools/qa/p2_devicdead_combat.js   # 10/10
node tools/qa/p3_devicdead_weapons.js  # 28/28
node tools/qa/p31_integration.js       # 12/12
node tools/qa/p32_lifecycle.js         # 18/18
```

**Para comprobar que B2 detecta D3**: comentar la línea
`window.__DD_BRIDGE.resetCombat()` del gancho de `fp` y volver a ejecutar
`p32_lifecycle.js`. B2 pasa a FAIL con `ataqueDespues: "launch"`.
