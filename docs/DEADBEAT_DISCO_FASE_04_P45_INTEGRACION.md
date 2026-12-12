# FASE 04 · P4.5 — INTEGRACIÓN DEL TIRADOR EN EL JUEGO NORMAL

**Estado:** auditoría (punto 3) cerrada · diseño (punto 4) presentado, **no implementado**
**Rama:** `arena/p45-shooter-integration`, creada desde `498287f` (P4.4 publicado)
**Motor auditado:** `DEADBEAT24.html` blob `6bb31bc`, idéntico a `498287f`

---

## 1. Estado Git inicial (punto 1)

| Comprobación | Resultado |
|---|---|
| `git fetch --all --prune` | OK |
| `498287f` publicado en `arena/p44-enemy-shooter` | `git ls-remote` lo devuelve |
| Árbol local tras la reversión del entorno | 39 ficheros comparados por `hash-object` contra `ls-tree 498287f` → **39 IGUAL / 0 DIFIERE / 0 FALTA** |
| `git checkout -f -B arena/p45-shooter-integration 498287f` | HEAD `498287fdc4d4…`, árbol **limpio** |
| Línea base | `p44_shooter_matrix` **14/14**, `node --check` bloque 5 OK |

Ramas remotas intactas. No se ha borrado ninguna rama ni respaldo.

---

## 2. Auditoría de la generación (punto 3)

### 2.1 Cómo se genera un enemigo (leído del motor, no supuesto)

`iu(e,a,t,o)` — `e` = es jefe, `a` = tipo explícito, `t` = posición, `o` = posición forzada.

1. **Rechazos previos:** puerta abierta, partida en pausa, jefe vivo, o `Ta.length + (jefe?1:0) >= lr` (límite vivo), o `!e && !o && Ko >= Jo` (presupuesto de la oleada agotado).
2. **Tipo base:** si `a` viene dado se respeta; si no, se sortea en una sola tirada `Math.random()` con umbrales acumulados:

| Tipo | Umbral (oleada `Wo`) | Valor |
|---|---|---|
| `sprinter` | `r < min(0.52, a)` | `a = min(0.36, 0.12 + 0.01·Wo)` |
| `tank` | `r < min(0.88, a+t)` | `t = min(0.29, 0.07 + 0.007·Wo)` |
| `speaker` | `r < min(0.88, a+t) + o`, sólo si `Wo >= 4` | `o = min(0.12, 0.04 + 0.004·Wo)` |
| `dancer` | resto | — |

3. **Filtro de variante de sala:** `filterEnemyType(i)` remapea la clase a `allowedEnemyTypes` si no está permitida. Se salta los tipos de `DD_ARCHETYPES`.
4. **Sustitución por arquetipo (P4.1)** — única vía de arquetipo hoy:
   ```js
   if(!a && !l && Wo>=3 && "dancer"===i && window.DD_P41_ARCHETYPES!==false){
     const ddR = Math.random();
     if (ddR < .18) i = "charger";
     else if (ddR < .28 && Wo>=5) i = "bastion";
   }
   ```
   → **charger 18 % de los dancer desde la oleada 3; bastion 10 % desde la oleada 5; 72 % sigue dancer.**
   Este bloque **no** es probabilidad ponderada: es una tirada con umbrales fijos, igual que el sorteo de tipo base.
5. **Ficha:** si `i ∈ DD_ARCHETYPES` se leen `r`, `speed`, `lives` de la tabla congelada; si no, de la cadena `dancer/sprinter/speaker/tank`.

**`shooter` no aparece por ninguna de las dos vías.** No está en `allowedEnemyTypes` de ningún piso y ninguna rama de `iu()` lo produce. Confirmado empíricamente: 0 apariciones en 8 salas medidas (tabla 2.3).

### 2.2 Parámetros que condicionan la integración

| Parámetro | Valor | Fuente |
|---|---|---|
| Oleadas | 1 por sala (`Wo = Yo.room + 1`) | `Wo` |
| Enemigos por oleada | `Jo = round(rs(Wo)·c·(ae?1.4:1)) + bonus`, `rs(e)=round(20+1.1e+2√e)` | `rs()` |
| Límite vivo | `lr = max(14, min(rr/nr, round(r·√(área/1183948))))` | `lr` |
| Proyectiles enemigos | `wave:160` (escritorio) / `112` (táctil) | `Qt` |
| Rol a distancia disponible | **desde `Wo >= 4`** (`o = Wo>=4 ? … : 0`) | `iu()` |
| Interruptor de QA de arquetipos | `window.DD_P41_ARCHETYPES !== false` | `iu()` |

### 2.3 Medición en vivo (nacimientos por sala, no muestras)

Método: partida nueva real (`debugNewRun`), `debugInvuln(true)`, sala fijada con `DMO.rogue.debug({action:'room'})`, 9 000 fotogramas ≈ 150 s de simulación. Se cuenta **cada cuerpo nuevo** (identidad = índice + tipo mientras vive), no el número de fotogramas en que aparece: una muestra por fotograma está sesgada por el tiempo de vida de cada tipo.

| Sala (=oleada) | dancer | sprinter | tank | speaker | charger | bastion | total |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 26 | 14 | 0 | 0 | 0 | 0 | 40 |
| 2 | 29 | 20 | 0 | 0 | 0 | 0 | 49 |
| 3 | 27 | 0 | 6 | 0 | **9** | 0 | 42 |
| 4 | 40 | 24 | 0 | 0 | 0 | 0 | 64 |
| 5 | 47 | 25 | 11 | 0 | 0 | 0 | 83 |
| 6 | 40 | 16 | 0 | 8 | 0 | 0 | 64 |
| 8 | 42 | 1 | 0 | 1 | **14** | **16** | 74 |
| 10 | 42 | 0 | 15 | 13 | **25** | 0 | 95 |

Lecturas que importan para el diseño:

* **`speaker` sólo nace desde la oleada 4** y lo hace con una proporción del **12–14 %** en las salas medidas (6→8/64, 10→13/95). Antes de la oleada 4: **cero**.
* La varianza es alta (sala 5 sin charger, sala 10 con 25 y sin bastion): el director genera además con tipo explícito (`a`), y esa vía **nunca** pasa por la sustitución de arquetipo. Con muestras de ~60 nacimientos no se puede afirmar una proporción estable de arquetipos; por eso la auditoría **no** publica porcentajes de arquetipo como si fueran una constante del motor.
* `maxV` observado: 16–23. El límite `lr` está por encima de la población que el director sostiene, así que **un cupo de 1 tirador no compite con el límite vivo**.

### 2.4 Defecto ajeno detectado y **no corregido** (fuera de alcance)

Al cambiar de sala, `DD_HANGAR_PILOT.door(g, d, …)` hace `const [a,b] = d.threshold` sin comprobar que `d` exista, y `compileArchitecture` lanza `door on stale shell: r1`. Resultado: **el dibujado de la sala 2 y siguientes revienta en el primer fotograma**, y con él cualquier medición que pase por `testStep`.

* No es de la IA ni de la generación: está en el subsistema de arquitectura (`DD_HANGAR_PILOT` / `compileArchitecture`).
* **No se ha corregido.** Queda documentado según el punto 6 ("un defecto ajeno a la integración se documenta y se deja fuera").
* Efecto sobre esta fase: la simulación (`Tf`) **sí** avanza; sólo falla el dibujado (`Qf`), que corre después. Las medidas de la tabla 2.3 se tomaron envolviendo cada paso en `try/catch` y verificando que el tiempo de simulación avanzaba (133,3 s en todas las salas). No se ha tocado el motor para medir.

---

## 3. Distribución propuesta y justificación (punto 4) — **NO IMPLEMENTADO**

### 3.1 Principio

El tirador **no es una presentación del cuerpo a cuerpo**: es el rol a distancia. Por eso **no se sustituye sobre `dancer`** (que es lo que hacen charger y bastion), sino sobre **`speaker`**, el rol a distancia que el propio motor ya autoriza desde la oleada 4. Así:

* no se toca la rama de P4.1 → la distribución de charger y bastion **no cambia en absoluto** (no se les quita ni un sorteo);
* el tirador no aparece antes de que el motor considere legítimo un rol a distancia (`o = Wo>=4 ? … : 0`);
* no se inventa una segunda arquitectura de generación: es la misma sustitución posterior al filtro que ya usa P4.1, colgada del mismo interruptor `window.DD_P41_ARCHETYPES`.

### 3.2 Regla propuesta (determinista, sin porcentajes inventados)

```
tras el bloque charger/bastion, en el mismo ámbito:

if (!a && !l && Wo >= 4 && "speaker" === i
    && window.DD_P41_ARCHETYPES !== false
    && ddShooterWave !== Wo){          /* cupo: 1 por oleada */
  i = "shooter";
  ddShooterWave = Wo;
}
```

* **Cupo 1 por oleada, no probabilidad.** Es el valor que hace que la integración sea "controlada": el primer `speaker` que nazca en la oleada se convierte en tirador, los siguientes no. No hay ninguna cifra inventada: 1 es un cupo, no una tasa.
* **`Wo >= 4`** lo fija el motor, no el diseñador: es la primera oleada en la que existe `speaker` (§2.1 y §2.2).
* **`!a && !l`** respeta el tipo explícito y el forzado por modo/evento, igual que P4.1. Las oleadas `rush`, `onslaught`, `tank-party` y los spawns de jefe pasan por `a`/`l` y **no se tocan**.
* **Estado nuevo:** una variable numérica (`ddShooterWave`) en el ámbito del motor. No es una tabla, ni un registro, ni un segundo generador.

### 3.3 Efecto esperado sobre la distribución

| Tipo | Antes | Después |
|---|---|---|
| `dancer`, `sprinter`, `tank` | sorteo §2.1 | **idéntico** (la regla sólo mira `speaker`) |
| `charger`, `bastion` | 18 % / 10 % de los `dancer` desde Wo 3 / 5 | **idéntico** (la regla va después y sólo mira `speaker`) |
| `speaker` | `o` hasta 12 % desde Wo 4 | **menos 1 por oleada** en las oleadas con al menos un `speaker` |
| `shooter` | 0 | **1 por oleada** desde Wo 4 |

Riesgo declarado: como `speaker` nace en el 12–14 % de los nacimientos de las salas medidas, en una oleada corta puede no nacer ninguno y **no habría tirador**. Se acepta a propósito: la alternativa (forzarlo) exigiría un spawn paralelo, que es justo la segunda arquitectura que el encargo prohíbe.

### 3.4 Lo que no se toca

IA del tirador (`Vd`, banda, retroceso, cadencia, aviso) · `wp()` y el combate · Hostigador y Guardián · las 121 fichas de armas · P1/P2/P3 · `eu()` · `filterEnemyType()` · `rs()`, `lr`, `Jo`, `Qt`.

---

## 4. Pendiente (puntos 5 a 10)

5. Matriz P4.5 (T01–T12) escrita **antes** de tocar el motor.
6. Implementación **sólo** de la generación (unas 4 líneas).
7. Validación visual: **no hay navegador en este entorno** (sin chromium/firefox, `playwright install` falla). Se declarará la limitación; no se presentará ninguna simulación de canvas como validación real.
8. Regresión: 12 suites + matriz nueva, **3 pasadas** de integración, distribución de los demás enemigos, intermitencias contra `498287f`.
