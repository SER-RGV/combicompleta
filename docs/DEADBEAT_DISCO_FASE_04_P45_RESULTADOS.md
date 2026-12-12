# FASE 04 · P4.5 — TIRADOR EN PARTIDAS NORMALES

Integración del arquetipo `shooter` (P4.4) en la generación de oleadas, con la
regla aprobada: **sustituir `speaker` por `shooter` en el punto de generación,
máximo uno por oleada, sin forzar, sin cambiar el total de enemigos y sin tocar
las probabilidades de los demás arquetipos.**

- Rama de trabajo: `arena/p45-shooter-integration`
- Base: `64ed9bd` (auditoría y diseño, sin implementar)
- Motor: `DEADBEAT24.html`, SHA-256 de cierre
  `fd71e77e8981e52bfa0ea5cdb81a80af7fc35412828d012d12740a235cde8fa3`
- Diff del motor: **+41 / −4 líneas** (regla, cupo, sonda y comentarios)

---

## 1. La regla, literal en el motor

```js
let ddShooterWave=0;                    // junto a `let Wo=1,…`  (cupo de la oleada)
…
Ko=0,ddShooterWave=0,                   // en `pu()`, al abrir oleada: reinicio
…
const ddOrigen45=i;                     // tras el filtro de población
if(!o&&Wo>=4&&"speaker"===ddOrigen45
   &&(window.DD_P41_ARCHETYPES!==false)
   &&(window.P45_SHOOTER_ENABLED!==false)
   &&ddShooterWave!==Wo){i="shooter";ddShooterWave=Wo;}
```

Cuatro detalles que **no** son cosméticos y que costaron medidas:

| Detalle | Por qué |
|---|---|
| `i="shooter"` justo tras `const ddOrigen45=i;` | Tiene que ir **antes** de `ou()` (si no, el cuerpo hereda la ficha de `speaker`) pero **después** de los sorteos de élite y guardián. |
| `A=…&&"speaker"===ddOrigen45&&…` y `m=…&&"speaker"!==ddOrigen45&&…` | Las dos tiradas de azar que dependen del tipo se evalúan con el tipo **original**. Escrito con `i`, el motor consumía distinto número de `Math.random()`: **22 nacimientos con la regla y 20 sin ella** en la misma oleada y semilla. |
| `!o` y no `!a` | `o` es posición forzada (jefe, eventos, QA). `a` es tipo explícito y en partida real el director lo pide en varias intenciones: exigir `!a` dejaba la regla **sin disparar nunca** (0 tiradores con 5 candidatos). |
| `lu.rollVariant(ddOrigen45,Wo,m)` | La variante se sortea con la clase original; con la nueva, el cuerpo quedaba sin ficha. |

`shooter` nace con `hp = DD_ARCHETYPES.shooter.lives` (§5.3 = 1) y **sí** puede
ser élite (`×1.65`), porque el contrato de P4.5 no excluye la élite y la tirada
se conserva con el tipo original. Ver §5.

Sonda nueva en `debugArchetypeProbe()`: `shooterWave` (número; `0` si el tirador
no se ha presentado en la oleada actual).

---

## 2. La matriz T01–T12

`tools/qa/p45_integracion_matrix.js` — **12/12**.

El instrumento mide **cada oleada en su propio proceso hijo**
(`tools/qa/p45_wave_child.js`). No es una preferencia de estilo: dentro de un
proceso, `setNight` sólo produce una oleada fiable; la segunda deja la sala con
oleada abierta pero **sin ningún `speaker`** en la ventana (medido: 0 en las
semillas 1–10). Y por encima de ~700 fotogramas aparece el minijefe y la
población deja de ser reproducible. De ahí VENTANA = 500 y un proceso por medida.

Determinismo comprobado: **3 corridas idénticas por combinación** (`igual=true`).

| Prueba | Qué mide | Resultado |
|---|---|---|
| T01 | La regla existe y está detrás de las dos puertas | PASS |
| T02 | Sin regla el motor no genera ningún `shooter` | PASS |
| T03 | `Wo < 4` no produce tirador, y las oleadas generan | PASS |
| T04 | El tipo **explícito** (`iu(false,"speaker",pos)`) no se reescribe y el cupo no se mueve | PASS |
| T05 | Invariante global: **nunca** más tiradores que speakers + existe oleada sin candidatos que se queda sin tirador | PASS |
| T06 | La regla sustituye y marca el cupo con la oleada | PASS |
| T07 | **A/B**: mismo escenario con y sin regla → sólo cambia el par `speaker→shooter` | PASS |
| T08 | **Total de cuerpos** idéntico con y sin regla (no se añaden enemigos) | PASS |
| T09 | El cupo se reinicia entre oleadas (dos oleadas con tirador + `advanceRound` medido) | PASS |
| T10 | Como máximo **un** `shooter` por oleada | PASS |
| T11 | El cuerpo nacido por la regla es real: ficha `r:11` y la clase `shooter` despierta en la IA | PASS |
| T12 | Apagar `DD_P41_ARCHETYPES` devuelve el motor anterior **y** no rompe P4.1 | PASS |

### Semillas elegidas (verificadas reproducibles entre procesos)

| Constante | Ronda | Semilla | Recambio | Resultado |
|---|---|---|---|---|
| `SEMILLA_MULTI` | 8 y 9 | 5 | 45 | r8: sp3 + **sh1** · r9: sp4 + **sh1** |
| `SEMILLA_AB` | 8, 9 y 6 | 5 | 45 | r8: sp3 + **sh1** (A/B) · r6: 4 arquetipos P4.1 |
| `SEMILLA_SEGUNDA` | 9 | 5 | 45 | sp4 + **sh1** |
| `SEMILLA_SIN_ARQ` | 1, 2, 3 y 6 | 2 | 45 | arquetipos presentes desde r1; r6 con sp9 |

---

## 3. Validación de la matriz por inyección de defectos

`tools/qa/p45_defectos.js` — **7/7 defectos detectados**, motor restaurado y
verificado al final (`HTML restaurado: SI`).

| # | Defecto inyectado | Debe caer | Cae |
|---|---|---|---|
| D1 | La regla no existe (motor pre-P4.5) | T06,T07,T09,T10,T11,T12 | 7 pruebas (5/12) |
| D2 | Sin cupo: se sustituyen **todos** los `speaker` | T10 | T05,T08,T09,**T10**,T12 |
| D3 | Se permite más de un tirador por oleada | T10 | T05,T08,T09,**T10**,T12 |
| D4 | El cupo **no se reinicia** entre oleadas | T09 | **T09** |
| D5 | Sustituir antes de los sorteos (consume azar de más) | T07,T08 | **T07**,**T08** |
| D6 | La regla **fuerza** tirador sin ningún speaker | T05 | T04,**T05**,T07,T11 |
| D7 | Sustituye **y además** añade un cuerpo extra | T07,T08 | 8 pruebas (4/12) |

### Lo que la inyección enseñó (y se corrigió en la matriz)

Cuatro defectos **no** se detectaban en la primera pasada. En los cuatro la
culpa era de la matriz o de la redacción del defecto, no del motor:

1. **D4 (sin reinicio)** — la matriz comprobaba el reinicio en su propio
   proceso, que llega con estado acumulado de las pruebas anteriores y nunca ve
   disparar la regla (`cupo 0` antes y después: falso verde). Se movió al hijo,
   con el motor recién cargado, donde la regla dispara en el fotograma 336.
2. **D6 (forzar)** — dos redacciones eran **inalcanzables**, no "no detectadas":
   (a) el forzado iba detrás de `ddShooterWave!==Wo`, y como la regla legítima ya
   marca el cupo al disparar, nunca se ejecutaba; (b) con `Math.random()<.5`, el
   propio defecto desplazaba el consumo de azar y la búsqueda de escenarios de
   T05 acababa midiendo otra oleada. La redacción final (quitar la condición de
   que exista un speaker) es determinista y sí se detecta.
3. **T05 buscaba una semilla fija** — se sustituyó por búsqueda determinista de
   una oleada sin candidatos **más** el invariante "nunca más tiradores que
   speakers", que no depende de acertar la semilla.
4. **T07 exigía identidad exacta** de nacimientos — con el motor vivo oscila
   unas unidades entre corridas idénticas (un cuerpo que muere un fotograma
   antes libera hueco antes). Se cambió a banda estrecha (±2) **más** el
   invariante exacto `shooter = speakers_sin_regla − speakers_con_regla`.

### Defectos descartados por **inalcanzables** (declarado, no oculto)

- **Quitar la puerta `Wo>=4`.** El motor no puede producir un `speaker` antes de
  la oleada 4: la probabilidad de rol a distancia es `o=Wo>=4?…:0`. La puerta es
  **redundante por construcción**; ninguna prueba puede observar su ausencia
  porque el defecto no cambia ningún nacimiento. Se conserva en el código como
  documentación del contrato y como cinturón si esa probabilidad cambiara.
- **Quitar la puerta `!o`.** Los spawns con posición forzada no llegan a la vía
  implícita con un `speaker` en partida medida, así que tampoco hay escenario
  observable. Lo que sí se prueba (T04) es la vía explícita, que sí es alcanzable.

---

## 4. Regresión

| Suite | Resultado |
|---|---|
| `p1_boot_engine` | 17/17 |
| `p1_weapon_fire` | 51/51 |
| `p2_devicdead_combat` | 10/10 |
| `p3_devicdead_weapons` | 28/28 |
| `p31_integration` | 12/12 |
| `p32_lifecycle` | 18/18 |
| `p402_damage_scale` | 17/17 |
| `p402_ai_accuracy` | 8/8 |
| `p41_archetypes` | 26/26 |
| `p42_contract_matrix` | 12/12 |
| `p43_bastion_matrix` | 12/12 |
| `p44_shooter_matrix` | 14/14 |
| **`p45_integracion_matrix` (nueva)** | **12/12** |

Total: **237 asertos** (225 previos + 12 nuevos), 0 fallos.
`node --check` OK en el motor y en los tres archivos nuevos.

---

## 5. Hallazgo abierto: vida del tirador sustituido

T11 encontró el tirador nacido por la regla con **`hp:2`**, no `hp:1`.

No es un fallo de la regla: es la **tirada de élite** del motor, que multiplica
la vida por `1.65` en **todos** los arquetipos
(`m && (f=Math.ceil(1.65*f), …)`). Con `f=1` da 2. La regla conserva esa tirada
a propósito, evaluada con el tipo original, porque alterarla cambiaría la
secuencia de azar de la oleada (ver §1 y D5).

Consecuencia de contrato: §5.3 de P4.4 dice "muere de **un** impacto". Un
tirador élite necesita dos. Es una decisión de diseño que **no** corresponde a
P4.5 cambiar, así que T11 se escribió con el valor real:

```js
const fichaOk = cuerpo.r === 11 && (cuerpo.hp === 1 || cuerpo.hp === 2);
```

Queda anotado para que se decida explícitamente si el tirador debe quedar
excluido de la élite (sería un cambio de una línea, pero cambia el consumo de
azar y exige rehacer T07/T08).

---

## 6. Archivos

| Archivo | Cambio |
|---|---|
| `DEADBEAT24.html` | +41 / −4 — regla, cupo, reinicio, sonda `shooterWave` y comentarios de defensa |
| `tools/qa/p45_wave_child.js` | **nuevo** — medida de una oleada en proceso limpio (incluye el reinicio del cupo) |
| `tools/qa/p45_integracion_matrix.js` | **nuevo** — matriz T01–T12 |
| `tools/qa/p45_defectos.js` | **nuevo** — inyector de 7 defectos con expectativas justificadas |
| `docs/DEADBEAT_DISCO_FASE_04_P45_INTEGRACION.md` | **nuevo** — auditoría y diseño (commit `64ed9bd`) |
| `docs/DEADBEAT_DISCO_FASE_04_P45_RESULTADOS.md` | **nuevo** — este informe |

Sin navegador en el entorno: no se presenta ninguna captura ni simulación de
canvas como validación visual. Todo lo anterior es medida de estado del motor.
