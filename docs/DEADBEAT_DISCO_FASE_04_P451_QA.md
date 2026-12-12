# P4.5.1 — LIMPIEZA DOCUMENTAL Y ROBUSTEZ DE QA

Cierra las dos incidencias que la auditoría de P4.5 dejó abiertas antes de
fusionar el PR #3. **Sólo toca documentación del motor y una prueba de QA**: no
hay ningún cambio en código ejecutable.

- Rama: `arena/p451-qa-cleanup`, creada desde `4663cbc` (el último publicado)
- Base de P4.4: `498287f` — contenida en la rama junto con P4.5
- Motor: `DEADBEAT24.html`

---

## 1. I-2 · Incoherencia documental

### Diagnóstico

No eran dos bloques, eran **tres**, y el problema era peor de lo descrito:

| # | Situación | Contenido |
|---|---|---|
| 1 | Junto a `const ddOrigen45=i;` | Documentación buena, la de la regla real |
| 2 | Pegado al bloque de `charger/bastion` | **Duplicado** del #1 |
| 3 | Tras `lu.rollVariant(...)` | **Contradecía al código** |

El bloque #3 abría con *«LA SUSTITUCION VA AQUI, AL FINAL DEL `iu()`, A
PROPOSITO»* y describía una versión anterior que se abandonó durante el
desarrollo. La regla real está **al principio** de `iu()`, en el offset 2996, y
nunca se movió al final. Un lector que siguiera el motor en orden llegaba al
comentario #3 y concluía lo contrario de lo que hace el código. Ese es el riesgo
real: no una errata, sino una descripción que invita a «arreglar» moviendo la
regla al sitio equivocado, que es justo el error que el A/B había descartado
(22 nacimientos contra 20).

### Corrección

1. El bloque **#1** pasa a ser el único texto canónico. Se le incorporan los dos
   detalles que sólo estaban en el duplicado: los modos `rush/armored/onslaught`
   no pueden colarse porque ninguno pide `speaker`, y la regla se apaga con
   `DD_P41_ARCHETYPES` y además con `P45_SHOOTER_ENABLED`.
2. El bloque **#2** (duplicado) se elimina.
3. El bloque **#3** se sustituye por una referencia correcta: *«AQUÍ NO VA LA
   SUSTITUCIÓN»*, dónde vive la regla, y por qué moverla rompe ficha o azar.

Resultado: **un comentario canónico + una referencia**, sin contradicciones.

### Demostración de que el ejecutable no cambió

Se eliminaron comentarios y espacios de ambos motores y se comparó el texto
restante:

```
longitud ejecutable base : 24553148
longitud ejecutable ahora: 24553148
CODIGO EJECUTABLE IDENTICO: True
```

24 553 148 caracteres de código, idénticos byte a byte. El diff toca
`+13 / −16` líneas y **todas** son documentación.

---

## 2. I-3 · Robustez de A3

### Diagnóstico

A3 comparaba el motor actual contra el commit `0133b3a` leyéndolo con
`git show`. Fuera de un clon no hay metadatos, la lectura lanzaba, el `catch`
dejaba `base = null` y la prueba se apagaba sola. Dos consecuencias:

1. **Resultado engañoso**: 25/26 sin explicar por qué.
2. **Peor**: un fallo real y una ausencia de base eran **indistinguibles**,
   porque ambos acababan en `ok:false`/`base:null`.

### Solución

La línea base pasa a `tools/qa/data/p41_a3_baseline.json`, versionada en el
repositorio y **no escrita a mano**: se extrae del commit `0133b3a` y se valida
contra él (`archivoSha256`, `bloqueSha256`, `mark`, `bubble`).

Prioridad de fuentes, siempre verificables:

| Fuente | Cuándo | Verificación |
|---|---|---|
| `git` | Hay clon y el commit existe | `sha256` del archivo debe coincidir con la referencia |
| `fichero` | No hay git utilizable | Valores versionados del mismo commit |
| ninguna | Falta el fichero y no hay git | → **SKIP** |

Nunca se usa el motor actual como base: daría un falso positivo permanente.

Tres estados, siempre distinguidos:

```
PASS — comparación hecha y superada
FAIL — comparación hecha y fallida (publica `diferencia`)
SKIP — imposible comparar; se declara y NO cuenta como aserto
```

El runner (`p41_harness.js`) gana soporte de SKIP: se cuenta aparte
(`asertos 25/25 · SKIP 1`) y no infla el resultado.

`--regen` se niega a blanquear una referencia manipulada:

```
NO se regenera: el commit calcula mark=10 bubble=3 y la referencia dice mark=99 bubble=3
Si el commit base cambio de verdad, esto es una decision humana, no un --regen.
```

---

## 3. Comportamiento de A3 dentro y fuera de Git

| Entorno | Fuente | Resultado |
|---|---|---|
| Clon git (repo) | `git` | **PASS**, `26/26` |
| Extracto sin `.git` | `fichero` | **PASS**, `26/26` (antes 25/26) |
| Sin `.git` y sin referencia | ninguna | **SKIP**, `25/25 · SKIP 1` |
| Motor alterado (`mark=11`) | `git` | **FAIL**, `diferencia {mark:1}`, `25/26` |
| Referencia manipulada (`mark=99`) + git | `git` | **FAIL** con motivo explícito |

Ningún escenario devuelve un falso PASS, y un fallo real sigue siendo
detectable.

---

## 4. Resultados

| Suite | Resultado |
|---|---|
| P1 arranque | 17/17 |
| P1 disparo | 51/51 |
| P2 melee | 10/10 |
| P3 armas | 28/28 |
| P3.1 | 12/12 |
| P3.2 | 18/18 |
| P4.0.2 escala | 17/17 |
| Banco IA | 8/8 |
| **P4.1** | **26/26** (con SKIP correcto fuera de git) |
| **P4.2** | **12/12** (intermitente preexistente, ver §5) |
| P4.3 | 12/12 |
| P4.4 | 14/14 |
| P4.5 | 12/12 |
| Inyección defectos P4.5 | **7/7**, `HTML restaurado: SI` |

## 5. Incidencia encontrada durante la regresión (preexistente)

`p42_contract_matrix` **T11** (separación física entre N hostigadores) es
intermitente. Medido:

| Versión | Fallos |
|---|---|
| `4663cbc` original, sin mis cambios | **1/30** |
| Con mis cambios | 2/14 (+1/30 en el control largo) |

Aparece igual en el commit original, así que **no lo introduce P4.5.1** ni
P4.5. La causa está en el detalle del fallo: `distancia_minima_en_toda_la_ventana: 6`
con un solo fotograma de solape (`fotogramas_con_pares_apilados: 1`). Es una
prueba de separación física sensible a un fotograma, y el propio motor es
idéntico byte a byte, así que la variación sólo puede venir del entorno. Fuera
de alcance: se documenta, no se toca.

---

## 6. Cómo llega esta corrección al PR #3

El PR #3 compara `arena/p45-shooter-integration` con `main`. GitHub **no permite
cambiar la rama de origen de un PR** (`gh pr edit` sólo expone `--base`; la API
rechaza el `head` sin error explícito), y esta fase prohíbe hacer `push` sobre
`arena/p45-shooter-integration` con trabajo nuevo.

Por eso la entrega es en dos piezas, sin tocar nada más:

- **PR #4** — `arena/p451-qa-cleanup` → `arena/p45-shooter-integration`.
  Contiene exactamente el commit `ec8a978` (+385/−41, seis archivos).
- **PR #3** — sigue `arena/p45-shooter-integration` → `main`, sin tocar.
  Cuando #4 se fusione (con la estrategia que elija el usuario), su HEAD pasa a
  incluir `ec8a978` y el PR #3 arrastra la corrección automáticamente.

Ningún merge se ha hecho en esta fase: #4 queda abierto para que la decisión de
fusionar siga siendo del usuario.

---

## 7. Archivos

| Archivo | Cambio | Clase |
|---|---|---|
| `DEADBEAT24.html` | +13/−16 | **Sólo comentarios** (I-2) |
| `tools/qa/p41_archetypes.js` | A3 reescrito | QA (I-3) |
| `tools/qa/p41_harness.js` | soporte SKIP | QA (I-3) |
| `tools/qa/p41_a3_base.js` | **nuevo** | QA (I-3) |
| `tools/qa/data/p41_a3_baseline.json` | **nuevo** | QA (I-3) |
| `docs/DEADBEAT_DISCO_FASE_04_P451_QA.md` | **nuevo** | Informe |

Ningún otro archivo. Sin cambios en `eu()`, `iu()` (más allá de comentarios),
`DD_ARCHETYPES`, `ddArchShooter`, `ddShooterWave`, `pu()`, generación,
probabilidades, vidas, fichas de armas ni balance.
