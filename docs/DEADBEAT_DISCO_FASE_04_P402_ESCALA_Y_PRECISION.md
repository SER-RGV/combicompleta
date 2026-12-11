# DEADBEAT DISCO — FASE 04 · P4.0.2
## Corrección de escala de daño y validación de combate contra IA

**Rama:** `arena/p402-damage-normalization` · **Base:** `038c847` (P4.0.1) · **Fecha:** 2026-12-10
**Modelo aplicado:** B (normalizar P3 + `rocket.dmgScale` 0,7 → 2,6)

---

## 0. Resumen

| | |
|---|---|
| Defecto corregido | cono, explosión y pulso de P3 usaban `Wa().impact` sin la normalización ÷23 de la ruta de balas |
| Puntos de daño unificados | **4** (cono, explosión, pulso `dot2`, pulso contra jefe) |
| Valores cambiados en el motor | **2** (`cone.dmgScale` 0,16→3,68 · `rocket.dmgScale` 0,7→2,6) + constante `unit: 23` |
| Fichas de arma modificadas | **0** de 121 (literal `ja` idéntico byte a byte) |
| Líneas del motor | +21 / −6 |
| Suites | 8 · **161 pruebas** verdes |
| Bloques de script | 32/32 compilan |
| Validación visual | **no realizada** (sin navegador en este entorno) |

---

## 1. El defecto original

La ruta de balas nunca usa el daño de la ficha en crudo. Al equipar, `cd()` escribe:

```js
Object.assign(Oa, { …, damage: t.damage / 23, … });
```

y `ph()` construye el proyectil con `dmg: Oa.damage * (1+xo(l)) * o`. Es decir: **una bala pega `ficha/23`**.

La capa de rasgos de P3, transferida después, usaba el agregador de estadísticas sin pasar por esa división:

```js
const base = Wa(w).impact * C.dmgScale;   // cono
const dmg  = Wa(w).impact * R.dmgScale;   // explosión
```

Resultado medido: el cohete pegaba **95,90** con una explosión cuyo proyectil pegaba **5,96**. Dieciséis veces. El pulso `dot2` aplicaba **26** en crudo cuando su valor de ficha es 26 y su escala correcta es 2,94.

**Contraste con la referencia.** En `reference/devidead.html` hay **una sola magnitud** de daño:

```js
function spawnBullet(from, w, dir, mul) { … dmg: w.dmg * dmul … }
function fireCone(h, w, dt)  { const dmg = w.dmg * 0.16 * this.run.dmgMul * … }
```

Ambas sobre `w.dmg`, sin factores distintos. La divergencia se introdujo al transferir, no era una decisión de diseño.

---

## 2. La corrección aplicada

### 2.1 Puntos de daño auditados

| # | Punto | Función | Escala antes | Escala después |
|---|---|---|---|---|
| 1 | Bala | `ph()` vía `cd()` | `ficha/23` | `ficha/23` (sin cambios) |
| 2 | Cono del flamer | `ddWTCone()` | `ficha · 0,16` | `ficha/23 · 3,68` |
| 3 | Explosión (cohete y granada) | `ddWTExplode()` | `ficha · 0,7` | `ficha/23 · 2,6` |
| 4 | Pulso `dot2` | `ddWTBombTick()` | `26` en crudo | `26/23 · 2,6` |
| 5 | Pulso contra jefe | `ddWTBombTick()` | `26` en crudo | `26/23 · 2,6` |
| 6 | Eco / imagen residual | `ddWTCloneShot()` | usa `ph()` → ya normalizado | **correcto, no se toca** |
| 7 | Rotura de defensa | `ddWTArmorMul()` | multiplicador sobre otra ruta | **correcto, no se toca** |

Los puntos 6 y 7 ya estaban en la escala correcta porque **reutilizan** la ruta de bala. Se auditaron para no aplicarles un segundo factor.

### 2.2 El punto delicado: normalizar el cono habría roto el flamer

Normalizar sin más habría dado `6/23 · 0,16 = 0,042`, es decir, **el flamer perdería un 92 % de su daño**. El cono no estaba "23 veces por encima de lo correcto": estaba en la escala de la **ficha**, que es la que usa la referencia. Lo que estaba mal era su relación con la bala del propio flamer.

Por eso la corrección normaliza **y reescala el coeficiente**:

```js
cone.dmgScale: 0.16 * 23 = 3.68
```

Verificación: `6/23 · 3,68 = 0,96`, y la referencia dice `6 · 0,16 = 0,96`. **El cono conserva exactamente la potencia que tenía.** Se corrige la unidad sin tocar el juego.

Resumen de los dos coeficientes:

| constante | antes | después | por qué |
|---|---|---|---|
| `cone.dmgScale` | 0,16 | **3,68** | normalización pura: 0,16 × 23. **Sin cambio de potencia.** |
| `rocket.dmgScale` | 0,7 | **2,6** | decisión de balance (modelo B): al normalizar, el cohete habría caído a 5,0 DPS, por debajo de la pistola inicial |

---

## 3. Daño real antes y después

Medido sobre el motor, una pulsación, diana de 5·10⁶ hp:

| arma | ficha | bala antes | bala después | cono/explosión antes | cono/explosión después |
|---|---|---|---|---|---|
| `m1911` | 46 | 2,00 | **2,00** | 32,20 (explosión forzada) | **5,20** |
| `flamer` | 6 | 0,26 | **0,26** | 0,96 por tick | **0,96 por tick** |
| `c041_lanzacohetes` | 137 | 5,96 | **5,96** | 95,90 | **15,49** |
| `c042_lanzagranadas` | 98 | 4,26 | **4,26** | 68,60 | **11,08** |
| `railgun` | 175 | 7,61 | **7,61** | — | — |
| `spas12` | 20 ×8 | 6,96 | **6,96** | — | — |

Relación bala ↔ explosión del **mismo** arma (la prueba que define el defecto): **16,1× → 2,6×**, y ese 2,6 es exactamente el multiplicador de rol, no un resto de escala.

Relación bala ↔ cono del flamer: **3,7× → 3,7×**. No cambia, y es correcto: el cono del flamer siempre pegó 3,7 veces una bala suya, igual que en la referencia (0,96 frente a 0,26). Lo que se corrige es la **coherencia interna**, no el reparto.

### Daño por disparo con el arsenal corregido

| arma | nombre | ficha | por disparo | cadencia |
|---|---|---|---|---|
| `m1911` | M1911 | 46 | 2.00 | 3.5 |
| `mp40` | MP-40 | 29 | 1.26 | 9 |
| `ak47` | AK-47 | 48 | 2.09 | 5.8 |
| `m16` | M16 PULSE | 36 | 1.57 | 8 |
| `magnum` | MAGNUM .357 | 82 | 3.57 | 2.4 |
| `spas12` | SPAS-12 | 20 | 6.96 | 1.8 |
| `flamer` | INFERNO-5 | 6 | 1.30 | 11 |
| `railgun` | RAILGUN | 175 | 7.61 | 1.05 |
| `c041_lanzacohetes` | LANZACOHETES FIESTA | 137 | 15.49 | 0.95 |
| `c042_lanzagranadas` | LANZAGRANADAS 42 | 98 | 11.08 | 1.68 |
| `c083_clonador` | CLONADOR DUAL | 23 | 2.00 | 4.81 |
| `c015_escopeta_automatica` | ESCOPETA AUTOMÁTICA | 16 | 4.17 | 3.42 |
| `c072_vacio` | VACÍO ABSOLUTO | 42 | 1.83 | 3.96 |
| `c060_lanza_acido` | LANZA ÁCIDO | 7 | 1.22 | 11.18 |

---

## 4. Pruebas de daño (`tools/qa/p402_damage_scale.js`, 17)

Todas contra el motor real. Las cifras esperadas se **calculan** de la ficha y de la constante `unit` del motor, no se copian: si alguien cambia una ficha, la prueba falla.

| grupo | pruebas | qué garantiza |
|---|---|---|
| A. Unidad | A1–A4 | `unit` declarado una sola vez; **cero** usos de `Wa().impact` en crudo; el cono conserva la potencia de la referencia; el cohete es 2,6 |
| B. Daño | B1–B7 | impacto, área con 1 y 3 dianas, granada, acumulado, DPS del flamer |
| C. No duplicación | C1–C4 | bala y explosión en la misma escala; pulso normalizado **una** vez; la explosión no escala con el número de enemigos; el daño no se reaplica |
| D. No regresión | D1–D2 | m1911, railgun y spas12 conservan su daño; el M16 conserva su ráfaga |

Las tres que atacan directamente el defecto:

- **A2** busca el patrón exacto `Wa(...).impact *` en el HTML del motor y exige que no exista ninguno.
- **C1** compara bala y explosión **del mismo arma** (m1911, que no tiene rasgo de cohete): 2,00 y 5,20, ratio 2,6.
- **C4** mide la vida de la diana en dos instantes separados 0,5 s: `reaplicado = 0`.

---

## 5. Precisión contra IA real (`tools/qa/p402_ai_accuracy.js`, 8)

Banco con los enemigos reales del motor, no dianas. Un enemigo de IA libre, el jugador dispara en horizontal sin corregir la delantera (el caso honesto: si aquí acertara todo, el banco no mediría nada).

**Aviso metodológico.** Los enemigos del círculo 1 tienen 1 hp y mueren al primer impacto, así que "impactos por vida" no se puede contar. Se usan los contadores del motor (`shotsFired`/`shotsHit`) y las bajas producidas. La IA es estocástica: se repite la medida y se publica **mediana y rango**, nunca un número único.

**Bajas por segundo (mediana de 6 repeticiones, 1,5 s cada una):**

| arma | dancer@100 | dancer@250 | dancer@420 | tank@100 | tank@420 |
|---|---|---|---|---|---|
| m1911 | 2,00 | 2,67 | 2,00 | 2,67 | 0,00 |
| ak47 | 4,00 | 2,00 | 2,00 | 4,67 | 0,00 |
| spas12 | 0,67 | 1,33 | 0,00 | 2,00 | 0,00 |
| railgun | 2,00 | 2,00 | 2,67 | 2,00 | 0,00 |
| flamer | 1,33 | 0,67 | 0,00 | 1,33 | 0,00 |
| escopeta automática | 2,00 | 0,67 | 0,00 | 4,00 | 0,00 |

**Lo que confirma y lo que corrige:**

1. **Se confirma el hallazgo de P4.0.1**: a 420 u la eficacia contra IA móvil cae a **cero** en prácticamente todo el arsenal. La diana artificial daba un 3 %; con IA real es peor, porque el enemigo además se acerca, se aleja y flanquea.
2. **A corta distancia el arsenal funciona**: 2–4,7 bajas/s entre 100 y 250 u. El problema no es "el jugador no acierta", es **el tiempo de vuelo**.
3. **El flamer solo rinde de cerca** (1,33 a 100 u, 0 a 420), y es el único cuya área no depende de predecir.
4. **Los lanzadores mantienen el invariante del área**: un enemigo a 70 px del centro de la explosión, fuera del cuerpo, recibe daño (radio 100). La prueba C3 lo comprueba geométricamente, no por azar.

**Consecuencia para los arquetipos (la decisión que esto desbloquea):** un arquetipo móvil rápido **no** es inmune, siempre que se diseñe para el rango corto-medio y no pretenda ser un blanco lejano. El embestidor (que llega al cuerpo) es viable; un "tirador" que se quede a 400 u y se mueva sería inmune de facto y debe descartarse o rediseñarse. **P4.5 (embestidor) queda desbloqueado en su condición de esquiva; P4.4 (tirador) sigue condicionado, ahora por datos y no por intuición.**

---

## 6. Modelo de vida propuesto — simulación de TTK

Con el arsenal corregido. **No se ha escrito ningún valor en el motor.**

| arma | por disparo | 1 hp | 2 hp | 3 hp | 4 hp | 5 hp | 8 hp |
|---|---|---|---|---|---|---|---|
| m1911 | 2,00 | 0,29 | 0,29 | 0,57 | 0,57 | 0,86 | 1,14 |
| mp40 | 1,26 | 0,11 | 0,22 | 0,33 | 0,44 | 0,44 | 0,78 |
| ak47 | 2,09 | 0,17 | 0,17 | 0,34 | 0,34 | 0,52 | 0,69 |
| m16 | 1,57 | 0,12 | 0,25 | 0,25 | 0,38 | 0,50 | 0,75 |
| magnum | 3,57 | 0,42 | 0,42 | 0,42 | 0,83 | 0,83 | 1,25 |
| spas12 | 6,96 | 0,56 | 0,56 | 0,56 | 0,56 | 0,56 | 1,11 |
| flamer | 1,30 | 0,09 | 0,18 | 0,27 | 0,36 | 0,36 | 0,64 |
| railgun | 7,61 | 0,95 | 0,95 | 0,95 | 0,95 | 0,95 | 1,90 |
| cohete | 15,49 | 1,05 | 1,05 | 1,05 | 1,05 | 1,05 | 1,05 |
| granada | 11,08 | 0,60 | 0,60 | 0,60 | 0,60 | 0,60 | 0,60 |
| `c072_vacio` | 1,83 | 0,25 | 0,51 | 0,51 | 0,76 | 0,76 | 1,26 |
| `c060_lanza_acido` | 1,22 | 0,09 | 0,18 | 0,27 | 0,36 | 0,45 | 0,63 |

**Agregado sobre las 121 armas:**

| banda | vida | impactos (mediana) | tiempo mín | mediana | máx | dispersión |
|---|---|---|---|---|---|---|
| básicos | 1–2 | 1 | 0,16 s | 0,38 s | 1,30 s | 8,1× |
| especializados | 3–4 | 2 | 0,28 s | 0,59 s | 1,30 s | 4,6× |
| élite | 5–8 | 3–4 | 0,56 s | 1,10 s | 2,13 s | 3,8× |

**Lectura.** Las tres bandas son coherentes: la dispersión de TTK **baja** a medida que sube la vida (8,1× → 4,6× → 3,8×), porque el daño por disparo importa menos y la cadencia importa más. Es el efecto que se busca: un élite de 8 hp es un problema de **tiempo de exposición**, no de "tener el arma correcta".

La banda **básicos 1–2 es la más frágil** como diseño: con 1 hp cualquier arma mata en un disparo y la dispersión es máxima (16× en el caso de 1 hp). Recomiendo **básicos en 2** (no 1) y **nunca por debajo**. Queda como propuesta, sin escribir.

---

## 7. Regresión

| suite | resultado |
|---|---|
| P1 arranque | **17/17** |
| P1 disparo | **51/51** |
| P2 melee | **10/10** |
| P3 armas | **28/28** |
| P3.1 integración | **12/12** |
| P3.2 ciclo de vida | **18/18** |
| **P4.0.2 escala (nueva)** | **17/17** |
| **P4.0.2 precisión (nueva)** | **8/8** |
| Bloques de script | **32/32** |

Total: **161 pruebas**.

**Cambio en una suite existente.** La prueba `V1` de `p3_devicdead_weapons.js` fijaba `rocketMul === 0,7` contra la referencia. Ese 0,7 **ya no puede cumplirse por diseño**: la referencia lo define sobre daño de ficha y el motor ahora normaliza. Se reescribió para separar lo que la referencia fija (radio 100, `dot2` 26, retardo 0,45 s, cono 0,16) de lo que es decisión de balance (2,6), **y sigue fallando si alguien cambia el valor de la referencia**. Añade además la equivalencia `0,16 × 23 = 3,68`.

---

## 8. Archivos modificados

| archivo | cambio |
|---|---|
| `DEADBEAT24.html` | +21 / −6 líneas: constante `unit: 23`, dos `dmgScale`, normalización en 4 puntos de daño |
| `tools/qa/p3_devicdead_weapons.js` | prueba `V1` reformulada (referencia vs balance) |
| `tools/qa/p402_damage_scale.js` | **nuevo**, 17 pruebas de escala |
| `tools/qa/p402_ai_accuracy.js` | **nuevo**, 8 pruebas de precisión contra IA |
| `docs/DEADBEAT_DISCO_FASE_04_P402_ESCALA_Y_PRECISION.md` | este informe |

**Invariantes verificados tras el cambio:** 121 armas (ninguna falta, ninguna añadida), literal de fichas `ja` **idéntico byte a byte**, `mark` 1, `bubble` 12, `DD_MELEE` 13, `function eu(` 1, `function iu(` 1, `fireRate` 140, `ddWeaponInterval` 3. Ninguna cadencia ni patrón de disparo tocado.

---

## 9. Riesgos residuales

| riesgo | severidad | nota |
|---|---|---|
| El factor ÷23 podría ser el que está mal | MEDIA | si fuera así, la corrección correcta sería multiplicar la bala ×23 y no dividir P3. La referencia usa una sola magnitud y `cd()` es anterior a P3, así que se ha corregido el lado nuevo. **Decisión tomada y documentada, reversible.** |
| El modelo B sube el cohete a 15,49 por impacto | MEDIA | a 3 dianas da ~46. Verificar con oleadas reales de 6+ antes de P4.6. |
| Precisión nula a 420 u contra IA | **ALTA** | limita el diseño de arquetipos: nada que se quede lejos y se mueva. Afecta a P4.4. |
| El banco de IA es estocástico | MEDIA | se publica mediana y rango, no un valor único; una sola pasada no es evidencia. |
| Los enemigos del círculo 1 tienen 1 hp | MEDIA | impide medir daño por vida con enemigos reales; el banco mide bajas y aciertos. |
| Sin validación visual en navegador | **ABIERTA** | este entorno no tiene navegador. **No la declaro.** |

---

## 10. Qué queda pendiente de decisión

1. **Bandas de vida**: ¿se adoptan básicos 2, especializados 3–4, élite 5–8? Recomiendo básicos en **2**, nunca 1.
2. **P4.4 (tirador)**: con precisión nula a 420 u, o se rediseña a rango medio o se descarta.
3. **P4.1** sigue sin iniciarse. Este trabajo no lo autoriza.

**P4.1 no está iniciado.**
