# DEADBEAT DISCO · FASE 04 · P4.4 — EL TIRADOR

Rama: `arena/p44-enemy-shooter` · commit de partida: `a7833e4` · fecha: 2026-12-10

---

## 1. Estado inicial de Git y commit de partida

| Comprobación | Resultado |
|---|---|
| `git fetch --all --prune` | correcto |
| HEAD local | `a7833e4bfb78d3649f1d842ae77fd281baf20a72` |
| HEAD remoto (`origin/arena/cc4231e7-combicompleta`) | `a7833e4` — **coincide** |
| `a7833e4` es ancestro del remoto | sí (`merge-base --is-ancestor`) |
| Historia remota | `a7833e4` ← `1ed35e6` ← `39ce9a3` ← `f6d6edc` (P4.3 incluida) |
| Contenido del árbol vs. commit | **36 ficheros IGUAL · 0 DIFIERE · 0 FALTA** (hash por hash) |
| Árbol de trabajo | limpio, sin untracked ni conflictos |
| Rama de trabajo | `arena/p44-enemy-shooter` creada desde `a7833e4` |

No fue necesario ningún comando destructivo. Cumplido el requisito de «si no se
puede garantizar que se parte de `a7833e4`, detenerse»: se puede.

---

## 2. Contrato aplicado

Texto de **P4.0 §4.3**, literal: el `speaker` ya dispara; para merecer existir el
tirador debe

1. **requerir línea de visión (`Vd`) y reposicionarse si la pierde**,
2. **disparar más lento y más fuerte: un disparo cada 2,2 s, aviso 0,7 s**,
3. **no perseguir: si el jugador se acerca, retrocede**.

Más §5.3 (vida **1**: muere de un impacto con cualquier arma) y §5.4 (aviso
**0,70 s**, **mira congelada sí**, **interrumpible sí**).

**Valores tomados del contrato, no inventados:** `telegraph = 0.7`,
`cooldown = 2.2`, `lives = 1`, `losRequired = true`, mira congelada.

**Valores que el contrato NO fija** y cómo se obtuvieron (declarados en la ficha,
no escondidos en el código):

| Campo | Valor | Origen |
|---|---|---|
| `bandMin` / `bandMax` | 230 / 340 | El `speaker` real trabaja en 215–325 (se aleja por debajo de 215, se acerca por encima de 325). El tirador se define **más lejos y con hueco de seguridad**, coherente con §4.3 («el speaker dispara en banda lateral»). |
| `safeMin` | 200 | Umbral de retroceso, por debajo de `bandMin` para no oscilar. |
| `dmgRef` | 46 | Ficha del hostigador. §5.2 fija **un solo canal** para los tres arquetipos y §4.3 exige que pegue más que el `speaker` (8 por proyectil, §5.1). Se declara aquí en vez de inventarlo en silencio. |
| `detect` / `leash` | 560 / 760 | Por encima de `bandMax` (si no, no llegaría a su banda) y por debajo del alcance de sala. |
| `speed` | 74 | Igual que el hostigador: reproducible, no arbitrario. |
| `shotSpeed` / `shotR` | 300 / 7 | Entre el `speaker` (190, lento y débil) y el hostigador; un proyectil «más rápido y más gordo» como pide §4.3. |

---

## 3. Auditoría original: el Tirador no existía

No se trata de una auditoría de algo existente sino de una **implementación
desde cero**. Evidencia:

* `DD_ARCHETYPES` sólo definía `charger` y `bastion`.
* En todo `DEADBEAT24.html` la palabra «tirador» aparecía **3 veces** y las tres
  eran **tiradores de puerta** (decoración: `Puertas frigoríficas`, `Puerta
  frigorífica`, `colddoor`, `fence`).

Canal real reutilizado (no se creó arquitectura paralela):

* `eu(e,a,t,o,r)` — despachador único de IA. `t` = distancia, `(o,r)` = vector
  unitario hacia el jugador, `a` = delta de tiempo.
* `Rd` — registro de movimiento que lee el bucle principal.
* `Vd(e,a,t,o)` — línea de visión real (traza de muro `rc` + props `nc`).
* `qd(e,x,y,vel,a)` — movimiento con navegación de obstáculos.
* `Ia` + `Mh()` — balas enemigas y su presupuesto.
* `Jd(e)` — interrupción real del motor (deja `st = "interrupted"` y
  `ddHitDone = true`).
* `kp.add({kind,ref,life})` — registro de telegrafías para el dibujado.

**Contrato vs. implementación previa:** todo el contrato §4.3 estaba sin
implementar. No había comportamiento que auditar, sólo ausencia.

---

## 4. Matriz de pruebas y resultados

`tools/qa/p44_shooter_matrix.js` — **14 asertos, 14/14 estable**.

| Aserto | Qué demuestra | Medición de la última ejecución |
|---|---|---|
| T01 Adquisición | entra en combate y **llega a anunciar** (no basta con existir) | estados `telegraph/recover/idle`, 84 fotogramas de aviso, d≈267 |
| T02 LdV real | mismo enemigo, misma distancia, **con muro no anuncia / sin muro sí** | con muro: 0 avisos, 0 disparos · sin muro: 92 avisos, 2 disparos |
| T03 Reposicionamiento | sin LdV **se mueve y recupera la vista** | nace sin LOS, 105 u de desplazamiento, LOS recuperada en el fotograma 109, **0 avisos sin LOS** |
| T04 Banda propia | ni se pega ni se va | banda 230–340 → medido 243–299 |
| T05 Retroceso | si el jugador se pega, **retrocede** | 282 u en banda → 143 u tras la pegada, estado `retreat` |
| T06 No persigue al que sale | jugador a 900 u → no lo sigue | deriva 0 u, distancia final 1187 u |
| T07 No es perseguidor | recorrido acotado frente al jugador | recorrido 161 u en 5 s de jugador oscilando |
| T08 Recuperación | vuelve a atacar tras perder el objetivo | 84 avisos antes, 84 después, 2 disparos |
| T09 Aviso + mira congelada | 0,70 s exactos, mira bloqueada todo el aviso, y **quieto el impacto entra** | 0,70 / 0,70 / 0,70 s · 0 fotogramas sin bloqueo · 3 golpes quieto |
| T10 Cadencia y daño | **disparo a disparo = 2,2 s** y daño por el canal real de bala | disparos 1,92 / 4,13 / 6,35 s → intervalos **2,21 y 2,22 s**, 3 vidas perdidas |
| T11 Interrupción `Jd` | pasa a `interrupted` y **no dispara** en toda la ventana | 5/5 repeticiones: 0 disparos, 0 vidas |
| T12 Muerte y limpieza | desaparece, deja de disparar, no deja balas | 65 avisos antes · 0 vivos · 0 disparos después · 0 balas |
| T13 Coexistencia | convive con Hostigador y Guardián, sin apilarse, y **le llega el turno** | 3 vivos, distancia mínima 32 u, 0 fotogramas apilados, 4 disparos |
| T14 Ficha | valores del contrato **y vida real del cuerpo que nace** | `telegraph 0.7`, `cooldown 2.2`, `lives 1`, `losRequired`, `hp=maxHp=1` |

Cada aserto **demuestra que alcanza la rama que evalúa**: T01 exige `telegraph`
visto; T02 compara las dos geometrías; T03 verifica antes de medir que el punto
de nacimiento no ve al jugador; T10 y T11 miden balas y vidas reales, no
etiquetas de estado; T14 lee el `hp` del enemigo que el motor acaba de crear.

---

## 5. Defectos inyectados (validación de la matriz)

`tools/qa/p44_defectos.js` reescribe el motor **en memoria**, ejecuta la matriz
completa y restaura el HTML. Resultado final: **9 inyectados · 9 detectados ·
0 no detectados** (`HTML restaurado: SI`).

| # | Defecto inyectado | Debe caer | Cayó |
|---|---|---|---|
| D1 | El tirador ignora la LdV al disparar (`veo = true`) | T02 | T02, T03 |
| D2 | Aviso recortado a 0,35 s | T09 | T09 |
| D3 | Cadencia al doble | T10 | T10 |
| D4 | No se reposiciona (`if(!veo)` → `if(false)`) | T03 | T02, T03 |
| D5 | Mira **no** congelada (corrige cada fotograma) | T09 | T09 |
| D6 | Persigue: sin retroceso **y** sin banda | T05 | T02, T05, T13 |
| D7 | Muere de dos impactos en vez de uno | T14 | T14 |
| D8 | Dispara en el mismo fotograma del aviso | T09 | T09, T11 |
| D9 | `Jd` deja de ser efectivo | T11 | T11 |

### Pruebas que hubo que corregir (y por qué)

Cinco versiones intermedias **pasaban con el motor roto**. Corregidas, nunca
tocando el motor para que una prueba mal planteada pasara:

1. **T09 contaba golpes dentro de la ventana del aviso.** El impacto llega
   después, al volar la bala: siempre daba 0, también con la mira rota.
2. **T09 esquivaba teletransportándose al ver el aviso.** El motor congela la
   mira en el mismo tick en que el aviso aparece, así que reaccionar en un
   fotograma llega tarde por construcción. Se sustituyó por la comprobación
   directa de que `aimLocked` permanece durante todo el aviso.
3. **T03 usaba un punto de nacimiento que ya veía al jugador en el primer
   fotograma** (se detectó inyectando D4: la prueba seguía verde con el
   reposicionamiento desactivado). Se recalibró la geometría barriendo la sala:
   ahora el nacimiento no ve al jugador **ni él ni su vecindad de 70 u**.
4. **T11 cerraba la ventana de cancelación con el primer estado distinto**, con
   lo que dejaba entrar el disparo legítimo del ciclo siguiente: fallo
   intermitente. Ahora la ventana se abre en la interrupción y se cierra al
   salir de `interrupted`.
5. **T13 medía 240 fotogramas.** El director sigue metiendo enemigos y el turno
   de ataque rota: en ventanas cortas a veces no le tocaba al tirador y la
   prueba oscilaba (3 de 12 medidas con 0 disparos). Se alargó a 600.

### Defectos que resultaron **inalcanzables** (documentados, no cuentan como hueco)

* Anclar `veo = Vd(...) && false` sólo en la puerta de disparo: el
  reposicionamiento recupera la vista antes de que se note, así que el defecto
  no llega a producir un disparo sin LdV. El defecto alcanzable es D1.

---

## 6. Defectos reales encontrados (y corregidos)

Todos los siguientes los encontró la matriz, **no** una revisión a ojo:

| # | Defecto real | Síntoma medido | Corrección |
|---|---|---|---|
| R1 | Faltaban las entradas `shooter` en `Cd`, `Pd`, `Qd` e `Id` | `Pd[type]` era `undefined` → `Bd()` devolvía `NaN` → posición `NaN` y el enemigo **se caía de la lista de vivos** al primer tick | se añaden entradas coherentes con su banda (520 / 285 / 300 / `"hold"`) |
| R2 | `Dd('shooter')` devolvía 0 a partir del círculo 4 | el director le daba **un solo turno de ataque en toda la partida**: en coexistencia, 0 disparos; aislado, un disparo y nunca más | se retira el cupo (queda `99`, igual que el Hostigador y el Guardián) |
| R3 | El reloj de cadencia se rearmaba al volver a `idle` | **3,39 s entre disparos** en vez de 2,2 s | el reloj corre siempre y se rearma al abrir el aviso: **2,21–2,22 s** medidos |
| R4 | Un punto de reposicionamiento inválido dejaba al tirador plantado | 240 fotogramas en `idle` sin disparar | si el punto deja de servir (muro, jugador movido, otro enemigo) se descarta y se vuelve a elegir |
| R5 | El motor teletransporta (`Sp`) a los 2,6 s sin desplazarse | el tirador, que se planta a propósito, aparecía de golpe a **65 u** del jugador | `stuckT = 0` sólo para el tirador y sólo mientras está donde quiere estar |

Además, un defecto **introducido por mí y cazado por la regresión**: al leer la
vida de la ficha para todos los tipos, Hostigador y Guardián (que también
declaran `lives`) bajaban a 1 de vida y rompían **B1 y B2 de P4.1**. Se acotó a
`"shooter"===i`, dejando a los otros dos exactamente como estaban.

---

## 7. Correcciones y justificación

Cinco líneas existentes del motor, todas quirúrgicas (nada reescrito):

1. `Cd` / `Pd` / `Id`: tres entradas nuevas para `shooter`.
2. `Dd()`: se retira el cupo añadido a mitad de fase (R2). Estado final idéntico
   al original para el resto de tipos.
3. `eu()`: una rama de despacho `if("shooter"===e.type) return void ddArchShooter(...)`.
4. `iu()`: la vida de ficha se aplica **solo** al tirador.
5. Dibujo: una rama `else if("shooter"===e.type) ddDrawShooter(e)`.

Funciones nuevas: `ddArchShooter()` (IA) y `ddDrawShooter()` (firma visual:
torreta alta, cañón en la dirección congelada y visor que se cierra durante el
aviso).

Sondas QA añadidas (sólo lectura o sólo QA, no cambian el juego):
`debugLos(x1,y1,x2,y2,r)` y el campo `bullets` de `debugArchetypeProbe`.

**No se tocó**: Hostigador, Guardián, las 121 fichas, el balance global, P1/P2/P3,
ni ningún archivo visual ajeno.

---

## 8. Archivos modificados

| Archivo | Cambio |
|---|---|
| `DEADBEAT24.html` | +240 / −5 líneas (arquetipo, dibujo, tablas del director, sondas QA) |
| `tools/qa/p44_shooter_matrix.js` | **nuevo** — matriz de 14 asertos |
| `tools/qa/p44_defectos.js` | **nuevo** — inyector y validador de la matriz |
| `docs/DEADBEAT_DISCO_FASE_04_P44_TIRADOR.md` | **nuevo** — este informe |

No existe `SHA256SUMS.txt` en este árbol (el manifiesto vive en la rama de
integración), así que no había hash que actualizar.

---

## 9. Regresión numérica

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
| **`p44_shooter_matrix` (nueva)** | **14/14** |

Total: **225 asertos** (211 previos + 14 nuevos), 0 fallos.
Sintaxis del bloque ejecutable `blocks[5]` verificada con `node --check`: **OK**.
Carga del arnés: **OK**.

---

## 10. Estabilidad (3 ejecuciones de la matriz P4.4)

Exigidas 3; ejecutadas **11 consecutivas** después de la última corrección:

```
asertos 14/14 · mediciones 0/0   (×11)
```

La inyección de defectos se ejecutó dos veces completa con resultado
`9 inyectados · 9 detectados · 0 no detectados`.

---

## 11. Limitaciones de validación

* **No hay validación visual en navegador real.** No hay Chromium ni Firefox en
  el entorno y la descarga de Playwright falla (host no permitido). Lo único
  comprobado del dibujo es que `ddDrawShooter` existe, está enganchada en la
  rama de dibujo y **no lanza** al ejecutar fotogramas con el canvas simulado.
  **No se declara validación visual.** Queda pendiente para quien tenga
  navegador.
* El arnés simula a 60 Hz fijos; el motor real usa delta de tiempo variable.
  Las duraciones medidas (0,70 s de aviso, 2,2 s de cadencia) son exactas con
  paso fijo; con paso variable pueden desviarse algunas décimas.
* Las pruebas de coexistencia dependen del director: se alargó la ventana a 600
  fotogramas para que la rotación de turnos entre siempre, pero es una prueba
  con más varianza que las demás.

---

## 12. Trabajo futuro (documentado, **no** implementado)

* **Código muerto del Guardián** (heredado de P4.3): `ddArchBastion` conserva
  `else if(distJugador > A.anchorR*2.2) qd(...)`, con umbral 396 > `detect` 360:
  inalcanzable.
* **El tirador no aparece en el juego normal.** `iu()` sólo convierte `dancer`
  en `charger` (18 %) o `bastion` (10 % desde el círculo 5). Habilitar el
  tirador en la población es una decisión de balance y pertenece a la fase de
  integración, no a P4.4.
* El `speaker` conserva su `shotCd = 2.6` fijo en la rama `windup`; unificarlo
  con la tabla sería una limpieza fuera de alcance.

---

## 13. Commit, rama, push y estado final

| Concepto | Valor |
|---|---|
| Rama | `arena/p44-enemy-shooter` (creada desde `a7833e4`) |
| Commit de P4.4 | `43d8eec53fbdbfdbd3c3e327b4af176ea982b02c` |
| HEAD local | `43d8eec` |
| HEAD remoto (`refs/heads/arena/p44-enemy-shooter`) | `43d8eec` — **coincide** |
| Push | fast-forward, **sin `--force` ni `--force-with-lease`** |
| Árbol de trabajo | limpio |
| Ramas conservadas | `main` (`0133b3a`), `backup/pre-recovery-0133b3a` (`0133b3a`), `arena/cc4231e7-combicompleta` (`a7833e4`) — **ninguna borrada** |

### Nota sobre `p1_boot_engine`

Durante la regresión se observó que `p1_boot_engine` da **16/17 en 1 de cada
~20 ejecuciones**, siempre en B5, B6, B7 o B15 (todas de disparo). Se comprobó
contra el HTML de `a7833e4` **sin los cambios de P4.4**: la intermitencia
aparece igual, luego es **preexistente** y no la introduce esta fase. En las
ejecuciones limpias da 17/17.

**P4.4 se cierra aquí. No se inicia P4.5 sin autorización explícita.**
