# DEADBEAT DISCO — FASE P4.0
## Diseño y contrato técnico del sistema de arquetipos enemigos

Fecha: 2026-12-10. Rama: `arena/p40-enemy-ai-contract`.
Base: `5c06b38` (cierre de P3.2). Línea base verde: 17 / 51 / 10 / 28 / 12 / 18 + 31 bloques.

> **Este documento no implementa nada.** Es una especificación verificable
> contra el motor real. No se ha tocado la IA, ni el arsenal, ni los enemigos.
> El único cambio en `DEADBEAT24.html` es un gancho de **medición** (§6.1).

---

## 1. Auditoría previa: cómo funciona hoy la IA

Todo lo que sigue está **localizado en el código**, con su línea. No se asume
ninguna función: cada nombre se ha verificado.

### 1.1 Fábrica de enemigos — `iu(tipo, x, y, forzado)`

Crea el enemigo y lo inserta en `Ta`. La tabla real de tipos (líneas 6779):

| Tipo | Radio `r` | Velocidad base | **Vida `hp`** | Color | Rol actual |
|---|---|---|---|---|---|
| `dancer` | 12 | `68 + 16·c` | `1 + min(4, ⌊d/3.1⌋)` | `#f97316` | cuerpo a cuerpo básico |
| `sprinter` | 10 | `122 + 26·c` | `1 + min(3, ⌊d/4⌋)` | `#fb7185` | carga rápida |
| `speaker` | 12 | `58 + 14·c` | `1 + min(2, ⌊d/4⌋)` | `#2dd4bf` | a distancia |
| `tank` | 16 | `40 + 12·c` | `3 + min(7, ⌊0.7·√Wo⌋)` | `#a855f7` | lento y duro |

donde `c = ln(1+Wo−1)`, `d = √(Wo−1)` y `Wo` es la oleada.

Variantes aplicadas después: **élite** (`hp ×1.65`, `r ×1.16`, `speed ×1.1`) y
**guardián** (`speaker` desde Wo ≥ 10 al 52 %: `hp ×1.2`, `radius 180`).

### 1.2 Máquina de estados — `eu(tipo, dt, dist, dx, dy)`

Un único despacho por tipo con **estados propios**, no compartidos:

| Tipo | Estados | Comportamiento |
|---|---|---|
| `speaker` | `kite → windup → recover` | se aleja si `dist < 215`, se acerca si `> 325`, banda lateral entre medias; dispara 3 proyectiles a 190 u/s con `stT = 0.82` de aviso y `shotCd = 2.6` |
| `tank` | `advance → windup → charge → recover` | empuje a 2,5× velocidad con aviso de `0.88 s`; **solo carga si hay línea de visión** (`Vd`) |
| `sprinter` | `stalk → windup → dash → recover` | embestida a 2,8× con aviso de `0.44 s`, aviso más corto y más peligroso |
| `dancer` | `approach → windup → attack → recover` + **finta** (`feintT 0.32`, `feintCd 2.1+1.2·rand`) | melee cercano, esquiva lateral |
| `mini` (jefe) | `roam → ringWind / chargeWind → charge` | anillo de 12 proyectiles, carga |

### 1.3 Percepción y navegación

| Función | Papel |
|---|---|
| `Ud(e, speed, t)` | punto **anticipado**: interpola la posición futura del jugador con su velocidad (`Qr`), acotada a 220 u/s |
| `Yd(e)` | fija `aimX/aimY` normalizados hacia el punto anticipado |
| `Wd(e, speed, t, lockAt)` | apunta y **congela la mira** cuando `stT <= lockAt` → el aviso es honesto: lo que se dibuja es a donde irá |
| `Vd(e, dx, dy, len)` | línea de visión con sondeo de colisión (`rc`/`nc`) hasta `len` |
| `Hd(e)` | elige punto de flanqueo entre 14 ángulos, penalizando los que cruzan la línea de tiro |
| `qd(e, x, y, mul, dt)` | movimiento con separación de cuerpos y evasión de decorado (`Zd`) |
| `Ld(e, t)` | vuelta a `advance`/`roam` tras la recuperación |
| `Jd(e)` | **interrupción**: si el corredor se bloquea, cancela el ataque y pasa a `recover` |

### 1.4 Ciclo de vida y limpieza

| Momento | Qué ocurre |
|---|---|
| Muerte | `Ep(e, false, …)`, se saca de `Ta`, efectos y `kp` (callbacks de proyectil) |
| Daño | `lu.applyEnemy(e, dmg, {weaponId, profile})` — **única puerta**, con perfiles y sinergias |
| Congelación | `freezeTimer` |
| Aturdimiento | `st = "recover"` forzado (`Jd`) |
| Fin de partida | `fp()` vacía `Ta`; `ddMeleeResetState()` limpia el jugador (P3.2) |
| Nueva partida | `rp()` reconstruye todo, incluido `ddWTResetRun()` |

### 1.5 Integración con armas (P1–P3)

La IA **no sabe nada** de las armas: recibe daño por `lu.applyEnemy`. Eso es
exactamente lo que hay que conservar. Los rasgos de P3 actúan **antes** de esa
llamada (`ddWTArmorMul`) o en el proyectil (`ddWTRocketHit`), nunca dentro de la IA.

---

## 2. Hallazgo crítico de balance: los enemigos no tienen vida

Leído del código y **confirmado empíricamente**:

```
oleada | dancer sprinter speaker tank
     1 |      1        1       1    3
     5 |      1        1       1    4
    20 |      2        2       2    6
   100 |      4        3       3   10
```

Un `dancer` tiene **4 hp en la oleada 100**. Un `m1911` hace 14 de daño por
disparo. **Cualquier arma mata a cualquier enemigo de un solo impacto.**

Consecuencias medidas (§6):

- El **DPS real de todas las armas es irrelevante**: sobra con el primer golpe.
- Las mecánicas de P2 y P3 (combo de 3, calor, `dot2`, rotura de defensa) **no
  llegan a activarse**: el enemigo muere en el primer impacto.
- **Un arquetipo nuevo con vida alta rompería el juego**: el jugador no tiene
  ninguna herramienta para un combate largo, porque el juego nunca lo ha tenido.

**Conclusión para el diseño:** los arquetipos no pueden ser «más vida». Su
diferenciación tiene que estar en **geometría, tiempo y comportamiento**, no en
la barra de vida. Esto se desarrolla en §5.

---

## 3. Arquitectura propuesta

### 3.1 Principio rector

**No crear un segundo sistema de IA.** Los arquetipos son **datos** que alimentan
la máquina de estados que ya existe (`eu`/`au`), no un motor nuevo. Se añade una
**tabla de perfiles** y un **despachador** que la consulta; el bucle de estados
sigue siendo el mismo.

```
iu()  ──lee──>  DD_ARCHETYPES[perfil]  ──>  e.ai = { perfil, estados, tiempos }
                                              │
eu(e) ────────────────────────────────────────┘
  │  percepción (Ud/Yd/Wd/Vd)   ← sin cambios
  │  transición de estado        ← guiada por el perfil
  │  ataque                      ← reutiliza las primitivas existentes
  └─ daño ──> lu.applyEnemy()    ← sin cambios (P1/P2/P3 intactos)
```

### 3.2 Contrato de datos de un arquetipo

Todo arquetipo es un objeto **congelado** con estos campos obligatorios:

```js
{
  id: "hostigador",
  tactica: "presión y movilidad",
  // --- cuerpo ---
  r: 11, hp: 1, speed: 130,          // hp se mantiene bajo (§2)
  // --- percepción ---
  detect: 520,                        // distancia a la que despierta
  leash: 700,                         // se rinde y vuelve si se aleja
  // --- comportamiento ---
  estados: ["approach","windup","attack","recover"],
  aggro: { min: 150, max: 300 },      // banda de distancia preferida
  // --- ataque ---
  attack: { kind: "melee", dmg: 1, range: 46, arc: 1.1 },
  telegraph: { windup: 0.42, locked: true },   // locked = mira congelada (Wd)
  recover: 0.55,
  // --- contrarrespuesta ---
  interruptible: true,                // Jd puede cortarlo
  vulnerable: ["melee", "rocket"],    // categorías que lo castigan
  inmunidades: [],                    // ninguna por defecto
  // --- ciclo de vida ---
  onSpawn: null, onDeath: null,       // hooks opcionales, sin estado global
  cleanup: "ta"                       // siempre: salir de Ta y de kp
}
```

**Regla dura:** ningún arquetipo escribe estado fuera de `Ta` ni de su propio
objeto. Los estados temporales de P3 viven en `window` y **no se tocan** desde
la IA. Esto es la lección de DEF‑01 y D3 (P3.1 / P3.2): todo estado necesita
dueño y punto de limpieza declarados.

### 3.3 Diagrama de estados común

```
                 ┌──────────── detección (dist < detect) ─────────────┐
                 │                                                    ▼
   [ idle ] ─────┘                                            [ approach ]
      ▲                                                             │
      │                                                    en banda / cooldown
      │                                                             ▼
      │                                                       [ windup ]  ← mira congelada
      │                                                             │  (telegraph ≥ 0.35 s)
      │                        corredor bloqueado (Jd)              ▼
      │◄────────────── [ interrupt ] ◄────────────────────── [ attack ]
      │                                                             │
      └── vuelve a idle si dist > leash ── [ recover ] ◄────────────┘
```

Estados obligatorios en **todo** arquetipo: `approach`, `windup`, `attack`,
`recover`. Opcionales: `charge`, `kite`, `stalk`, `ring`.

---

## 4. Fichas de arquetipo (candidatos evaluados)

Se evalúan los cinco propuestos. **No todos se aprueban.** El criterio es:
¿aporta una **pregunta nueva** al jugador que los cuatro tipos actuales no
plantean ya?

| # | Candidato | ¿Aporta algo nuevo? | Veredicto |
|---|---|---|---|
| 1 | **Hostigador** | Se acerca y se aparta, castiga el estar quieto | **APROBADO** |
| 2 | **Embestidor** | Ataque anunciado de largo alcance y desplazamiento | **CONDICIONADO** — el `sprinter` ya hace `stalk→dash→recover`. Debe diferenciarse o no merece existir |
| 3 | **Tirador** | Presión a distancia con línea de visión | **APROBADO** — pero el `speaker` ya dispara. Debe aportar **cobertura y reposicionamiento**, no solo otro proyectil |
| 4 | **Guardián** | Defiende un punto en vez de perseguir | **APROBADO** — es el único que **no** persigue: cambia el objetivo del jugador |
| 5 | **Especialista** | Mecánica avanzada (¿escudo, curación, invocación?) | **RECHAZADO en P4** — sin definir su mecánica concreta es una etiqueta vacía; se deja para P5 junto a los jefes |

### 4.1 Hostigador `hostigador`

| Campo | Valor | Motivo |
|---|---|---|
| Táctica | presión con entradas y salidas | castiga al jugador inmóvil |
| Vida | 1 (fórmula actual de `dancer`) | §2: no es un saco de daño |
| Velocidad | 128 | entre `dancer` (68) y `sprinter` (122) |
| Detección | 520 | algo más que el melee actual |
| Persecución | banda 110–190; fuera de ella se recoloca | nunca se queda pegado |
| Ataque | melee 46 u, arco 1.1 | corto: obliga a acercarse |
| Telegraph | **0.42 s con mira congelada** | reacción clara |
| Recuperación | 0.55 s | ventana de castigo real |
| Vulnerable a | melee, cohete | premia el cuerpo a cuerpo |
| Muerte | 1 impacto | — |
| Estado temporal | ninguno fuera de su objeto | — |

### 4.2 Embestidor `embestidor` — **condicionado**

El `sprinter` ya tiene `stalk → windup (0.44) → dash (2.8×) → recover (0.7)`.
Un «embestidor» sería **el mismo enemigo con otro nombre**, y el encargo prohíbe
explícitamente enemigos que no aporten diferenciación.

**Condición para aprobarlo:** debe cambiar *cómo se esquiva*, no solo cuánto
duele. Propuesta verificable: carga **en línea recta hasta chocar o agotar
distancia** (no se detiene al alcanzar al jugador), de modo que el jugador gana
esquivando **lateralmente** en el último momento. Eso es un veredicto distinto
al del `sprinter`, que se detiene encima.

**Si no se implementa esa diferencia, se descarta y se refuerza el `sprinter`.**

### 4.3 Tirador `tirador` — **condicionado a la cobertura**

El `speaker` ya dispara. Para merecer existir, el tirador debe:

- **requerir línea de visión** (`Vd`) y **reposicionarse** si la pierde,
- disparar **más lento y más fuerte** (un disparo cada 2.2 s, aviso 0.7 s),
- **no perseguir**: si el jugador se acerca, retrocede.

Diferencia con `speaker`: el `speaker` dispara en banda lateral a 190 u/s casi
sin apuntar; el tirador **apunta con mira congelada** y castiga quedarse quieto
en campo abierto.

### 4.4 Guardián `guardián` — **aprobado**

Único arquetipo que **no persigue**. Es el que más cambia el juego.

| Campo | Valor |
|---|---|
| Táctica | defender una zona (radio 180) |
| Vida | 2 (sobrevive a un impacto de m1911: obliga a dos) |
| Velocidad | 42 (casi estático) |
| Detección | radio de guardia, no distancia al jugador |
| Persecución | **ninguna**: si el jugador sale, vuelve a su puesto |
| Ataque | pulso de área cada 2.0 s dentro de su radio, aviso 0.6 s |
| Vulnerable a | cohete (área), `dot2` |
| Interacción | **el guardián ya existe como modificador** (`guardian`, `guardRadius 180`) — el arquetipo lo convierte en tipo propio, no en variante |

---

## 5. Balance: lo que la medición obliga a cambiar en el diseño

### 5.1 DPS real medido (2 s de disparo continuo, diana de 200 000 hp)

| Arma | Daño | DPS | Disparos |
|---|---|---|---|
| `m1911` | 14 | **7** | 7 |
| `m16` | 53 | **27** | 16 |
| `flamer` | 68 | **34** | 16 |
| `c041_lanzacohetes` | 256 | **128** | 18 |
| `railgun` | 271 | **135** | 21 |
| `c083_clonador` | 296 | **148** | 31 |
| `magnum` | 315 | **158** | 36 |
| `spas12` | 329 | **165** | 40 |

Rango real: **7 – 165 DPS**, un factor de **23×** entre el arma inicial y las
mejores. Con vidas de 1–4, **todas matan de un golpe**.

### 5.2 Railgun ×1,5 y flamer: el problema ya señalado en P3

- **`railgun` (135 DPS) con rotura de defensa ×1,5** → 202 DPS efectivos.
- **`flamer` (34 DPS)** es el arma con rasgo más débil en DPS, pero su cono
  golpea a **todos** los enemigos del arco: su DPS **agregado** crece con el
  número de enemigos.

**Decisión de diseño:** no se toca ninguno de los dos. Se compensa **por
geometría**: los arquetipos nuevos se diseñan para que el cono y el área tengan
un papel claro (guardián = área; hostigador = objetivo único).

### 5.3 Tabla de tiempo para eliminar (TTK) objetivo

Con vida baja, el TTK se mide en **impactos**, no en segundos:

| Arquetipo | Vida | m1911 (1 impacto) | m16 | flamer | cohete |
|---|---|---|---|---|---|
| hostigador | 1 | 1 | 1 | 1 tick | 1 |
| tirador | 1 | 1 | 1 | 1 | 1 |
| guardián | 2 | **2** | 1 (ráfaga) | 2 ticks | 1 (área) |

**Ningún arquetipo pasa de 2 impactos.** Es la única forma de no romper el
juego tal como está medido.

### 5.4 Ventanas de reacción

| Arquetipo | Aviso | ¿Mira congelada? | ¿Se puede interrumpir? |
|---|---|---|---|
| hostigador | 0.42 s | sí | sí (`Jd`) |
| tirador | 0.70 s | sí | sí |
| guardián | 0.60 s | no (área) | **no** (es una zona) |
| embestidor (cond.) | 0.50 s | sí | **no una vez lanzado** |

Regla heredada del encargo permanente: **todo ataque enemigo avisa antes de dañar**.

---

## 6. Plan de pruebas

### 6.1 Herramienta de medición añadida

`debugDummyTarget(x, y, hp)` — crea una diana con vida elegida usando el
spawner nativo `iu(...)`. **Sólo medición**: sin él no se puede medir DPS, porque
los enemigos del círculo 1 tienen 1 hp y mueren al primer impacto (lo que hacía
que toda medición de daño saliera 0). No altera ninguna mecánica.

### 6.2 Matriz de pruebas (a implementar en P4.1+)

| # | Dimensión | Qué debe medir | Cómo se detecta un fallo |
|---|---|---|---|
| T01 | Aparición | el arquetipo nace con los valores de su perfil | `hp/r/speed` distintos de la tabla → FAIL |
| T02 | Detección | no reacciona a `dist > detect` | se coloca fuera de rango y se comprueba que sigue en `idle` |
| T03 | Persecución | se acerca si `dist` está por encima de la banda | distancia medida entre dos muestras |
| T04 | Ataque | el golpe ocurre **solo** tras `windup` | muestrear `st` cada fotograma: cualquier daño antes de `windup` es FAIL |
| T05 | Interrupción | `Jd` cancela y pasa a `recover` | forzar corredor bloqueado y comprobar `st` |
| T06 | Aturdimiento | un enemigo aturdido no avanza ni ataca | `st` y posición estables durante N fotogramas |
| T07 | Muerte | sale de `Ta` exactamente una vez | contar `Ta.length` y `kp` antes/después |
| T08 | Desaparición | sin efecto residual tras morir | comparar `traits()` y `Ta` antes/después |
| T09 | Reinicio de oleada | la nueva oleada no hereda estados | `st` de todos en `approach`/`idle` |
| T10 | Reinicio de partida | **ningún** estado del arquetipo sobrevive | repetir el patrón de P3.2 (`debugNewRun`) |
| T11 | Multi-enemigo | N enemigos no se solapan ni comparten estado | distancia mínima entre pares |
| T12 | Armas | cada categoría (melee, proyectil, área, continuo) mata al arquetipo | TTK dentro de lo previsto en §5.3 |

**Regla de las pruebas (heredada de P3.2):** ninguna limpia el estado antes de
medirlo. Y cada prueba debe **fallar con el código defectuoso**: se demostrará
revirtiendo el cambio, como se hizo con D3.

### 6.3 Pruebas que deben fallar con el motor actual

Para que la matriz sea real y no decorativa, estas deben salir **rojas antes de
implementar**:

- **T01** con `hostigador`: hoy `iu` no conoce el tipo → cae en el `else` (`tank`).
- **T04** con `guardián`: hoy no existe ataque de área con aviso propio.
- **T10** con estado en `window`: si un arquetipo guarda algo fuera de su objeto,
  T10 debe detectarlo (es la lección de DEF‑01).

---

## 7. Plan de implementación por subfases

| Subfase | Alcance | Criterio de cierre |
|---|---|---|
| **P4.0** | Este documento | ✅ especificación verificable |
| **P4.1** | Tabla `DD_ARCHETYPES` + despachador, **sin arquetipos nuevos**: los 4 tipos actuales se declaran con sus valores medidos | las 6 suites siguen igual y T01–T03 pasan para los tipos actuales |
| **P4.2** | **Hostigador** como primer arquetipo completo | T01–T12 verdes para él |
| **P4.3** | **Guardián** (el que más cambia el juego) | T01–T12 + no rompe oleadas |
| **P4.4** | **Tirador** (condicionado a cobertura) | T04 exige `Vd` antes de disparar |
| **P4.5** | **Embestidor** (condicionado a la diferencia de esquiva) | demostrar que no es un `sprinter` con otro nombre |
| **P4.6** | Revisión de balance con datos | TTK dentro de §5.3 |

**Orden justificado:** P4.1 no añade nada visible y protege todo lo demás. El
guardián va antes que el tirador porque aporta la mecánica más nueva.

---

## 8. Riesgos

| Riesgo | Severidad | Mitigación |
|---|---|---|
| **La vida de los enemigos es 1–4**: cualquier arquetipo con vida alta rompe el juego | **ALTA** | §5.3 fija un techo de 2 impactos; medir TTK en cada subfase |
| Un arquetipo nuevo duplique al `sprinter`/`speaker` | Media | criterio de diferenciación explícito (§4.2, §4.3) |
| Estado global nuevo sin dueño (como DEF‑01) | Media | regla dura §3.2 + prueba T10 |
| El aviso se rompa y el ataque sea injusto | Media | T04 mide el orden `windup → daño` fotograma a fotograma |
| Interferencia con P2/P3 | Media | la IA no toca `window.DD_WTRAITS_STATE`; las 6 suites son la red |
| **Sin validación visual en navegador** | Media | **abierto**; telegrafos y animaciones no se han visto |
| Balance `railgun`/`flamer` sin calibrar | Media | §5.2: se compensa por geometría, no tocando armas |

---

## 9. Recomendación

P4.0 queda cerrado: hay especificación, contrato, fichas, matriz de pruebas y
plan por subfases, **todo contrastado con el código real**.

**No se autoriza por mi parte empezar P4.1 sin una decisión tuya** sobre dos
puntos que cambian el alcance:

1. **La vida de los enemigos.** Tal como está, ningún arquetipo puede ser
   resistente. Si quieres enemigos con vida real, eso es un cambio de balance
   global (afecta a las 121 armas y a P1–P3), no un arquetipo nuevo, y merece su
   propia fase.
2. **El embestidor.** O se acepta la condición de §4.2 (carga que no se detiene),
   o se descarta. Aprobarlo tal cual sería duplicar el `sprinter`.

**P4.1 no iniciado.**
