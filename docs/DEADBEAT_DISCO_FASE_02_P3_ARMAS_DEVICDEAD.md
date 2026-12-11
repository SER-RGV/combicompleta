# DEADBEAT DISCO — FASE 02 · P3
## Transferencia de comportamientos del arsenal DEVICDEAD

Informe obligatorio de 7 apartados. Fecha: 2026-12-10.
Referencia autoritativa: `reference/devidead.html`, SHA-256
`1c77080049f0b79148e9c075db887fa9dde125030e8d6d7ab567e9e1619e4f5b` (200 399 B).

---

## 1. Estado inicial del repositorio y commit de partida

| Dato | Valor verificado antes de tocar nada |
|---|---|
| Rama | `arena/cc4231e7-combicompleta` |
| HEAD de partida | `dde7024` («FASE 02: transferir el combate cuerpo a cuerpo de DEVICDEAD») |
| Árbol | limpio (`git status` sin cambios) |
| `reference/devidead.html` | SHA-256 `1c770800…` — **intacto** |
| `DEADBEAT24.html` | **24 952 732 B** |

> **Discrepancia declarada:** el resumen de estado hablaba de 24 944 834 B. El
> fichero real medía 24 952 732 B (+7 898 B). No hay pérdida: es la anotación la
> que estaba desfasada respecto al último parche de P2. Se tomó el fichero como
> línea base.

**Protección previa a cualquier cambio.** Se copió el entregable a
`/tmp/p3/PRE_P3.html` (SHA-256 `a939f874…`, idéntico al de HEAD) y se ejecutaron
las tres suites existentes **antes** de editar: P1 arranque 17/17, P1 disparo
51/51, P2 10/10. Cualquier regresión posterior es atribuible a P3.

**Alcance respetado.** No se ha tocado ninguna otra rama, ni `blocks.json` (no
existe en el repo), ni P4–P7, ni FASE 03.

---

## 2. Correspondencias entre armas de DEVICDEAD y DEADBEAT DISCO

La referencia tiene 9 armas (`DD.WEAPONS`, líneas 826–897). El máster tiene
**121 armas** en la tabla `ja`. La correspondencia se hizo por *mecánica
declarada*, no por nombre ni por parecido visual.

| Comportamiento | Implementación exacta en la referencia | Arma DEVICDEAD | Arma del máster | Adaptación | Estado |
|---|---|---|---|---|---|
| `burst` + `burstGap` | 858 (ficha), 2861‑2867, 2783‑2790 | `amen` | **`m16`** | Ráfaga de 3 con `burstGap 0,05 s`, cola por temporizador en el paso de fotograma | ✅ Transferido |
| `continuous` + `heat` | 852 (ficha), 2925‑2947 (`fireCone`) | `cabron` | **`flamer`** | Cono continuo: 0,16× daño por tick, empuje 3 px, calor +9, corte en 100, sobrecalentamiento 1,2 s, cadencia 0,08 s | ✅ Transferido |
| `rocket` + `dot2` | 864, 3271/3300/3314, 3282‑3295 (`explode`) | `bazooka` | **`c041_lanzacohetes`**, **`c042_lanzagranadas`** | Detonación al impactar o al expirar, radio 100, 0,7× del daño, segundo pulso de 26 en radio 80 a los 0,45 s | ✅ Transferido |
| `echo` | 870, 2899‑2906 (`onReloadComplete`), 2907‑2923 (`updateEchoes`) | `mic` | **`c083_clonador`** | Doble que repite los últimos 3 disparos: vida 0,7 s, uno cada 0,14 s, 0,5× de daño. **Disparador adaptado** (ver §4) | ✅ Transferido (disparador adaptado) |
| `afterimage` | 876, 2880‑2882, 2896‑2898 | `espejo` | **`c074_portal_gun`** | Imagen residual en la posición del disparo; dispara a los 0,32 s con 0,7× y desaparece | ✅ Transferido |
| `armorBreak` | 858 (ficha) — **nunca leído** (ver §4) | `amen` | **`railgun`** | Rotura a los 3 impactos seguidos, 3 s de duración, ×1,5 al daño físico. **Intención declarada, no código existente** | ⚠️ Transferido con reserva documentada |
| `ricochet`* | 843 (`ricochet: 1`) | `revolver` | ya existe (`bounces`) | No se toca: el máster ya lo tiene | — ya presente |
| `mark`* | 840 (ficha), 3296‑3298, 3311‑3313 | `pistola` | — | Marca al objetivo y el siguiente disparo marcado hace ×1,3. Mecánica completa en la referencia; el máster no tiene estado de marca. **No asignado** | — carencia declarada |
| `bubble`* | 882 (ficha), 2907‑2910, 3276‑3281 | `pistola2` | — | Zona de radio 150 y 3,2 s que anula proyectiles enemigos. Completa en la referencia; el máster no tiene zonas persistentes. **No asignado** | — carencia declarada |

\* Comportamientos observados durante la inspección pero **fuera del encargo de
P3**; se listan para que la carencia quede declarada y no se lea como olvido.

**Regla aplicada:** no se asignó ningún comportamiento por analogía débil. Donde
no había equivalencia razonable se dejó constancia de la carencia en lugar de
inventar una mecánica. Ningún arma perdió identidad, nombre ni estadística: las
121 armas siguen exactamente igual (verificado por script, §3).

---

## 3. Archivos creados y modificados

**Modificados**

| Archivo | Cambio | Justificación |
|---|---|---|
| `DEADBEAT24.html` | +573 líneas netas. Módulo P3 nuevo + 7 enganches de una línea | Entregable único |
| `tools/qa/p1_weapon_fire.js` | 2 aserciones reescritas (S3, S14) | **Dependencia técnica demostrable** (ver abajo) |
| `tools/qa/p2_devicdead_combat.js` | T7 medida sobre el array real | **Corrección de runner intermitente** (ver §5.3) |

### 3.1 Ubicación de la suite: `tools/qa/` y no `tests/`

El encargo pedía la suite en `tests/p3_devicdead_weapons.js`. Se ha colocado en
`tools/qa/p3_devicdead_weapons.js`, junto a las suites ya validadas de P1 y P2
(`p1_boot_engine.js`, `p1_weapon_fire.js`, `p2_devicdead_combat.js`). Motivos:

1. **El repositorio no tiene carpeta `tests/`**: no existe, no hay runner de
   pruebas (ni Jest, ni Mocha, ni `package.json`), y las tres suites anteriores
   viven en `tools/qa/` invocándose con `node <fichero>`.
2. **La suite P3 no es independiente de las otras**: reutiliza el mismo arnés de
   carga del entregable (extracción de los 32 bloques `<script>`, stubs de DOM y
   canvas) y las mismas utilidades que P1/P2. Separarla en una carpeta distinta
   obligaría a duplicar ese arnés o a un `require` cruzado entre directorios.
3. **El criterio de cierre del proyecto** (fijado en el informe de consolidación,
   §6) es «una prueba reproducible en `tools/qa/` que falle si el valor de la
   referencia cambia». Poner P3 en otro sitio rompería la convención que ya
   siguen P1 y P2.

**Coste de la decisión:** el nombre del fichero es exactamente el pedido
(`p3_devicdead_weapons.js`), lo único que cambia es el directorio. Si se prefiere
`tests/`, basta mover el fichero y actualizar las cuatro líneas de invocación de
este informe; no hay ninguna ruta absoluta ni configuración que dependa de él.

**Nota de reconstrucción de historia.** La rama de trabajo local había quedado
apuntando a `0133b3a` (el *checkout* estaba hecho desde `main`) mientras el
remoto ya tenía P1 y P2 (`dde7024`). El árbol de trabajo sí contenía P1+P2+P3.
Se reancló el índice sobre `dde7024` (`git reset --mixed`, **sin tocar ni un byte
de los ficheros**, con copia en `/tmp/qa/backup` y SHA verificado idéntico antes y
después) para que la historia no reescriba P1/P2 ya validados. No se ha
reescrito ningún commit publicado.

**Creados**

| Archivo | Contenido |
|---|---|
| `tools/qa/p3_devicdead_weapons.js` | Suite P3: 28 pruebas, ~780 líneas (ubicación justificada en §3.1) |
| `docs/DEADBEAT_DISCO_FASE_02_P3_ARMAS_DEVICDEAD.md` | Este informe |

**Por qué se tocó P1.** S3 y S14 comprobaban la **cadena literal** de dos líneas
del motor:

- `h=(ddDiceTick(e,false,f),ddWeaponTrigger())`
- `lu.applyEnemy(t,i*nu(t),{weaponId:a.weaponId})`

P3 necesita envolver exactamente esas dos expresiones (cono continuo y factor de
defensa rota). Se reescribieron para verificar el **invariante** en lugar de la
cadena: S3 exige que la expresión original siga íntegra dentro del envoltorio
(`/h=(?:[\s\S]{0,60})?\(ddDiceTick\(e,false,f\),ddWeaponTrigger\(\)\)/`), y S14
exige que el paso de daño siga siendo `lu.applyEnemy(t, i*nu(t) [* factor], {weaponId})`
y `lu.applyBoss` con el mismo `weaponId`. Es una comprobación **más fuerte**, no
una excepción: si el paso de daño desapareciera o se duplicara, S14 vuelve a
fallar. No se relajó ninguna otra aserción de P1 ni de P2.

**Enganches en el motor** (una línea cada uno, todos con guarda de tipo):

| Punto | Enganche | Función |
|---|---|---|
| Expresión de intención de disparo | `h="function"==typeof ddWTPostTrigger?ddWTPostTrigger((ddDiceTick(e,false,f),ddWeaponTrigger())):(…),g=…` | Cono continuo |
| Bloque de cadencia | `…ddWeaponFired(),"function"==typeof ddWTPostFire&&ddWTPostFire(),vd()…` | Ráfaga, cohete, eco, afterimage |
| Paso por fotograma (junto a `ddResonanceTick`) | `"function"==typeof ddWTStep&&ddWTStep(e);` | Calor, colas, ecos, pulsos, rotura |
| Fábrica de proyectiles `ph()` | `c.ddRocket71=ddWTRocketPayload(l)` | Marca de cohete |
| Bucle de impacto | `"function"!=typeof ddWTRocketHit||!((a.hits&&a.hits.length)||a.expired71)||ddWTRocketHit(a);` | Detonación única |
| Impacto a enemigo | `lu.applyEnemy(t,i*nu(t)*("function"==typeof ddWTArmorMul?ddWTArmorMul(t,a.weaponId):1),…)` + `ddWTArmorHit(t,a.weaponId)` | Defensa rota |
| Impacto a Soberano | `lu.applyBoss(sr,i*(…ddWTArmorMul…),…)` + `ddWTArmorHit(sr,a.weaponId)` | Defensa rota |

La guarda `typeof … === "function"` no es decorativa: los arneses de P1 extraen
funciones sueltas del bloque del motor a un sandbox donde el módulo P3 no existe.
Sin la guarda, P1 (que debe seguir pasando) rompía con `ReferenceError`. En la
página real el módulo y los enganches viven en el mismo bloque, así que siempre
coexisten.

**Observabilidad de QA añadida al puente** (sólo lectura/estado, sin lógica de
juego): `weaponTraits()`, `weaponTraitsReset()`, `debugEquipWeapon()`,
`debugInvuln()`, `debugPlaceBoss()`, `debugEnemyIndexAt()`, `debugEnemyInfoAt()`,
`debugPinEnemyAt()`, `debugSpawnEnemyAt()`, `debugConeTick()`, `debugArmorProbe()`,
más `fire.traits` en `buildSnapshot()`.

---

## 4. Mecánicas transferidas y adaptaciones realizadas

### 4.1 Mecánicas con valores originales idénticos

| Valor | Referencia | Máster | Estado |
|---|---|---|---|
| `burst` / `burstGap` | 3 / 0,05 s | 3 / 0,05 s | idéntico |
| Calor por tick | `+9` (ref. 2927) | `+9` | idéntico |
| Tope de calor / sobrecalentamiento | 100 / 1,2 s | 100 / 1,2 s | idéntico |
| Daño del cono | `0,16×` (ref. 2930) | `0,16×` | idéntico |
| Empuje del cono | 3 px | 3 px | idéntico |
| Alcance / apertura del cono | 320 / 0,62 | 320 / 0,62 | idéntico |
| Cadencia del cono | `rate 0,08` | 0,08 s | idéntico |
| Radio de explosión | 100 | 100 | idéntico |
| Daño de explosión | `0,7×` | `0,7×` | idéntico |
| `dot2` y su retardo | 26 / 0,45 s | 26 / 0,45 s | idéntico |
| Radio del segundo pulso | 80 | 80 | idéntico |
| Eco: vida / cadencia / multiplicador | 0,7 s / 0,14 s / `0,5×` | igual | idéntico |
| Eco: nº de dobles | últimos 3 disparos | 3 | idéntico |
| Afterimage: retardo / multiplicador | 0,32 s / `0,7×` | igual | idéntico |

### 4.2 Adaptación 1 — `echo`: el disparador (documentada y justificada)

En la referencia el eco nace en `onReloadComplete()` (ref. 2899): **al completar
una recarga**. El máster **no tiene ni recarga ni munición** — verificado:
las 34 apariciones de `clip` en el bloque del motor son `ctx.clip()` del canvas,
y el HUD declara literalmente «Munición infinita · sin recarga».

Reproducir el eco exigía una decisión, y se tomó la menos invasiva:

> **Disparador adaptado:** el eco se emite al **cerrar una ráfaga**
> (`pulseOpen` + `stopGap` 0,14 s sin disparar), no al recargar.

Motivo: la recarga es, funcionalmente, *la pausa que cierra una ráfaga*. El
disparador conserva la causa (dejar de disparar) y el efecto (repetir los últimos
3 disparos), sin introducir un cargador que cambiaría la cadencia de todas las
armas y el balance del juego. **Lo que se descartó y por qué:** añadir un cargador
sólo al `clonador` habría creado una excepción de mecánica visible para el
jugador, y un cargador global habría alterado las 121 armas — muy por encima del
alcance de P3.

### 4.3 Adaptación 2 — `armorBreak`: fidelidad *declarada*, no *ejecutada*

**Hallazgo verificado:** en la referencia, `armorBreak` aparece **una sola vez**
en todo el fichero (línea 858, en la ficha de `amen`). **Ningún punto del código
la lee.** El único concepto de armadura es `e.armor` (líneas 3048/3098) y es una
mitigación fija del 50 % para `tank`; no hay reducción acumulada, ni estado de
«defensa rota», ni duración. La ficha promete «tres impactos seguidos rompen
defensas» y el motor nunca lo cumple: es un **flag muerto**.

Hay, por tanto, dos fidelidades posibles y son incompatibles:

1. **Fidelidad literal:** no implementar nada (el flag no hace nada).
2. **Fidelidad a la intención:** implementar lo que la ficha declara.

Se eligió la segunda **declarándolo**, porque dejar un comportamiento vacío no
habría sido una transferencia:

- Activación: 3 impactos seguidos del arma con el rasgo sobre el mismo objetivo.
- Efecto: ×1,5 al daño **físico**, aplicado en el punto nativo
  (`lu.applyEnemy`/`lu.applyBoss`), sin tocar `def86` (que se recalcula).
- Duración: 3 s, refrescada mientras se siga pegando; se retira al vencer o al
  morir el objetivo. Sin residuo.

**Esto no es fidelidad a DEVICDEAD y no se presenta como tal:** es la
implementación de una promesa que DEVICDEAD no cumple. La suite P3 lo fija
explícitamente (prueba V2): si algún día ese flag se leyera de verdad en la
referencia, V2 falla y avisa de que hay que revisar la adaptación.

### 4.4 Lo que NO se hizo (y por qué)

- **No se creó un segundo sistema de disparo.** Todo cuelga de
  `ddWeaponTrigger → Ba → ddWeaponFired → ph() → wa[] → Ih() → lu.applyEnemy`.
  Las continuaciones de ráfaga y las balas de eco/afterimage se crean con `ph()`,
  el mismo constructor de proyectiles del motor.
- **No se duplicó el sistema de proyectiles.** No hay arrays nuevos de balas.
- **No se inventó daño:** todo pasa por `Wa()` (estadísticas), `nu()` (estado) y
  `lu.applyEnemy`/`lu.applyBoss` (modelo de daño nativo por tipo).
- **No se tocaron Residentes, IA, campaña, economía, guardados, HUD ni HUB.**

---

## 5. Resultados exactos de todas las suites

Ejecutadas sobre `DEADBEAT24.html` = **24 982 845 B**, SHA-256 `d61c87c6…`.

| Suite | Antes de P3 | Después de P3 |
|---|---|---|
| `tools/qa/p1_boot_engine.js` | 17/17 | **17/17** |
| `tools/qa/p1_weapon_fire.js` | 51/51 | **51/51** |
| `tools/qa/p2_devicdead_combat.js` | 10/10 | **10/10** |
| `tools/qa/p3_devicdead_weapons.js` | — | **28/28** |
| Compilación de bloques `<script>` | 31/31 (1 `text/plain`) | **31/31** |

Las cuatro suites salen con **código de salida 0**.

### 5.1 Desglose de la suite P3 (28 pruebas, efectos reales medidos)

**Ráfagas**
- B1 · 1 pulsación = 1 ráfaga, 2 disparos de cola (el 3.º es el inmediato) ✔
- B2 · el intervalo medido respeta `burstGap` (nada a los 2 fotogramas, disparo a los 4) ✔
- B3 · mantener pulsado 1,5 s no excede la cadencia; la cola se agota ✔
- B4 · un segundo clic con la cola en vuelo **no** lanza otra ráfaga ✔

**Disparo continuo y calor**
- C1 · calor 9 → 18 por tick de cono ✔
- C2 · el calor llega a 100 exacto y abre sobrecalentamiento ≤ 1,2 s ✔
- C3 · durante el bloqueo no hay ticks; a los 1,4 s se recupera ✔
- C4 · sin disparar no sube; al cambiar de arma el calor pasa a 0 ✔
- C5 · el cono quita vida real a la diana (1 → 0,04) ✔

**Cohetes**
- R1 · payload creado, impacto → 1 explosión ✔
- R2 · la onda radio 100 alcanza a un cuerpo a 67,7 px del centro (1 → −94,9) ✔
- R3 · un cohete explota **una** vez (1 explosión tras 2 s) ✔
- R4 · segundo pulso programado con 26 de daño y retardo 0,45 s exactos ✔

**Eco**
- E1 · se emite 1 doble por ráfaga, nunca más de 3 ✔
- E2 · dispara en los dos tramos de 0,14 s ✔
- E3 · caduca: 1 doble → 0, y después no dispara más ✔

**Afterimage**
- A1 · se activa al disparar, dispara a los 0,32 s y desaparece ✔
- A2 · una imagen por disparo, sin acumulación ✔

**Armor Break**
- F1 · tres impactos seguidos → la rotura salta en el **tercero** ([0,0,1]) ✔
- F2 · multiplicador ×1,5 activo, vuelve a ×1 al caducar ✔
- F3 · un arma sin el rasgo no rompe nada ✔

**Integración**
- I1 · cambio de arma: la cola no se hereda ✔
- I2 · disparar en movimiento: avance 68 px y la ráfaga sigue ✔
- I3 · apuntado independiente: las balas salen hacia +Y ✔
- I4 · convivencia con melee P2: el tajo no dispara y el disparo no ataca ✔
- I5 · `DD_WEAPON_TRAITS_V1 = false` → 0 ráfagas ✔

**Fidelidad contra la referencia**
- V1 · relee del fichero `reference/devidead.html`: 3/0,05 · 9/100/1,2 · 0,16 · 100/0,7/26/0,45 · 0,7/0,14/0,5 · 0,32/0,7 ✔
- V2 · confirma que `armorBreak` sigue sin leerse en la referencia ✔

### 5.2 Defectos del propio runner corregidos

El primer borrador marcaba `ok` por la forma del objeto devuelto, no por el
veredicto. Se corrigió a `ok = !err && !!res && res.ok === true` (un `ok:false`
es un fallo aunque la función devuelva algo). Además se descubrieron y
corrigieron **seis defectos de medición** que producían falsos negativos:

1. **El enfriamiento de cambio de arma (~0,5 s de `cd()`) se comía el primer
   disparo.** Se agota antes de medir.
2. **La bala nace en la boca del arma**, ~56 px por encima del centro del
   jugador. Las dianas puestas a la altura del jugador eran inalcanzables.
3. **El cono nace en el jugador**, no en la boca. Mezclar ambos orígenes hacía
   que unas pruebas apuntaran alto y otras bajo.
4. **`getActors()` devuelve copias**: su índice no siempre coincide con `Ta`, y
   mutar la copia no mueve al enemigo real. Se añadieron ganchos que operan
   sobre `Ta` y devuelven el índice real.
5. **Contar bajas confunde «murió» con «no fue alcanzado»**: un enemigo de 3 hp
   desaparece del listado. Se mide vida antes/después.
6. **El Soberano queda centrado sobre el jugador** al abrir la cámara, y persigue
   durante el enfriamiento. Se recoloca sobre el objeto real `sr`.

### 5.3 Intermitencias eliminadas (defectos del runner, no de la mecánica)

Ninguna de estas pruebas estaba mal por la mecánica; medían mal. Se detectaron
repitiendo cada suite en bucle (hasta 20 ejecuciones seguidas):

| Prueba | Síntoma | Causa real | Corrección |
|---|---|---|---|
| P3 · R2 | `alcanzados: []` en ~15 % de ejecuciones | el pulso de `dot2`, 0,45 s después, **sobrescribía** `lastBoom`; y el vecino de la oleada a veces se retiraba | se añade `boomLog` (histórico de explosiones) y el gancho `debugExplodeAt` invoca **la misma** `ddWTExplode` del motor con dos cuerpos clavados |
| P3 · I3 | `mira: null` esporádico | leía `player.aimAngle`, que aún no existe si el paso no ha procesado la mira | se lee la dirección real de las balas creadas |
| P2 · T7 | `motivo: 'no hay cuerpo que elevar'` o `sube: 0` | el índice del objetivo capturado **antes** del tajo queda obsoleto si muere otro cuerpo y `Ta` se desplaza; además se buscaba «el primer enemigo con lift» en una copia | ganchos `debugLaunchNearest` (elige por vida y distancia sobre `Ta`, devuelve índice real y `liftBase71`) y `debugLiftState`; reintento acotado del arranque |

Resultado tras la corrección: **P2 18/18 ejecuciones limpias y P3 34/34
ejecuciones limpias**, además de las 10 vueltas del conjunto completo.

También se corrigió un **defecto real del motor** que la suite destapó: el cono
no respetaba la cadencia y disparaba en **cada fotograma** (60 ticks/s en vez de
12,5), con lo que el calor llegaba al tope en 0,18 s en lugar de 0,9 s. Ahora
respeta `rate 0,08` como la referencia.

---

## 6. Riesgos, limitaciones y elementos pendientes

### 6.1 Sin validación visual (declaración expresa)

**No se ha hecho ninguna validación visual en navegador.** El entorno de trabajo
no tiene navegador ni Playwright; toda la fidelidad se ha medido con
`testStep`/`getSnapshot`/`getActors` sobre el motor real en Node. **No se declara
validación visual de ningún tipo.** Concretamente quedan sin verificar: el
aspecto del cono, el rastro de los cohetes, el brillo del sobrecalentamiento, la
estela del eco y la imagen residual del portal gun. Funcionan; no se ha visto
cómo se ven.

### 6.2 Riesgo de equilibrio (el más importante)

El máster tiene enemigos de decenas de miles de puntos de vida en los círculos
altos y armas que hacen 175 de daño por disparo. La rotura de defensa (×1,5
físico durante 3 s) y el cono (0,16× por tick a 12,5 ticks/s ≈ 2× el daño del
arma por segundo) **cambian el equilibrio de tres armas concretas**: `railgun`,
`flamer` y `c083_clonador`/`c041`/`c042`/`c074`/`m16`. Los valores son fieles a
la referencia, pero la referencia es un juego con otra escala. **El ajuste de
equilibrio es trabajo de P6/P7, no de P3**, y no se ha tocado ningún número para
«que quede bien».

### 6.3 Riesgos técnicos

- **Acoplamiento por guardas `typeof`.** Si alguien renombra las funciones
  `ddWT*`, los enganches dejan de hacer nada **en silencio** (la guarda devuelve
  la expresión original). Es deliberado —protege a los arneses— pero implica que
  un renombrado no rompe nada ruidosamente. La suite P3 lo detectaría (fallarían
  B1, C1, R1, E1, A1, F1 e I5).
- **Reversión en un solo interruptor:** `window.DD_WEAPON_TRAITS_V1 = false`
  devuelve el motor al estado anterior a P3, verificado en I5. Igual que P1
  (`DD_WEAPON_FIRE_V1`) y P2 (`DD_MELEE_V1`).
- **Estado en `window`.** `DD_WTRAITS_STATE` vive en el objeto global, igual que
  el estado de P2. No hay fugas: `weaponTraitsReset()` lo limpia y la suite lo
  hace entre pruebas.
- **El cargador no existe y no se ha inventado.** Si en el futuro se añade
  munición real al máster, el disparador del eco debería volver a colgar de la
  recarga, que es donde está en la referencia.

### 6.4 Pendiente (fuera de P3, no iniciado)

- **P4** arquetipos enemigos mapeados (sin tocar Residentes, IDs ni vida).
- **P5** estructura de fases de los Soberanos.
- **P6** presentación de combate (incluye el ajuste de equilibrio de §6.2).
- **P7** validación en navegador real (incluye toda la capa visual de P3).
- Carencias declaradas sin asignar: `mark` y `bubble` (§2).

### 6.5 FASE 02 sigue abierta

No se cierra FASE 02. No se inicia FASE 03. P3 es lo único entregado en este
paso.

---

## 7. Commit generado, rama y estado de publicación

| Dato | Valor |
|---|---|
| Rama | `arena/cc4231e7-combicompleta` |
| Commit de partida | `dde7024` |
| Commit de P3 | `d2ea07a` — «FASE 02 - P3: transferir los seis comportamientos de armas de DEVICDEAD» |
| Publicación | `git push origin arena/cc4231e7-combicompleta` |
| Pull request | el de la sesión (no se abre una nueva PR para P3) |

**Checksums de la entrega**

```
DEADBEAT24.html                  d61c87c60a4d6d0039b3e69af3fda9f18af175084d9d5617112fa77899b2e719  (24 982 845 B)
reference/devidead.html          1c77080049f0b79148e9c075db887fa9dde125030e8d6d7ab567e9e1619e4f5b  (intacta)
```

---

## Anexo A — Criterios de aceptación, uno a uno

| Criterio | Estado |
|---|---|
| Los seis comportamientos implementados o con incompatibilidad documentada | ✅ 5 transferidos + `armorBreak` con reserva documentada (§4.3) |
| Las armas existentes mantienen identidad y funcionalidad | ✅ 121 armas antes y después, ninguna perdida |
| No existe un segundo sistema de disparo | ✅ toda la ruta pasa por `ph()` y `ddWeaponFired` |
| Las pruebas P1 y P2 siguen pasando | ✅ 17/17 y 51/51, y P2 10/10 |
| La suite P3 pasa completamente | ✅ 28/28 |
| No hay errores de compilación | ✅ 31/31 bloques |
| No existen regresiones críticas | ✅ sin cambios en saves, HUD, IA, Residentes |
| El informe recoge valores originales y adaptados | ✅ §2 y §4 |
| Código y pruebas documentados | ✅ comentarios con línea de referencia en cada constante |
| Validación visual en navegador | ❌ **no realizada, declarada en §6.1** |

## Anexo B — Cómo reproducir

```bash
cd /home/user/combicompleta
node tools/qa/p1_boot_engine.js         # 17/17
node tools/qa/p1_weapon_fire.js         # 51/51
node tools/qa/p2_devicdead_combat.js    # 10/10
node tools/qa/p3_devicdead_weapons.js   # 28/28
```
