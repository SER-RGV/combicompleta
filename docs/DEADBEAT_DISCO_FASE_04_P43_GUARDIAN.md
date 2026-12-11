# FASE 04 · P4.3 — AUDITORÍA Y CIERRE DEL GUARDIÁN

**Estado: CERRADO.** Auditoría completa, matriz propia de 12 asertos, **un solo
defecto demostrado y corregido**, y 211 asertos en verde sin regresiones.

Base: `1ed35e6` (sobre el commit integrado `39ce9a3`).
No se ha reimplementado el guardián ni se ha tocado P1, P2, P3, el Hostigador
ni el balance global.

---

## 1. Veredicto de la auditoría

| Dimensión (contrato §4.4) | Veredicto | Evidencia |
|---|---|---|
| Control territorial | **CORRECTO** | A1: se queda a 3–4 u de su ancla con el jugador a 450–630 u |
| Ausencia de persecución constante | **CORRECTO** (ver §3) | A1 verde en todas las distancias medidas |
| Radio de ataque 180 u | **CORRECTO** | A3: ningún golpe por encima de 180+radio |
| Telegraph | **CORRECTO** | B1: golpe sólo tras ver `telegraph`, 3/3 |
| Ventana de evasión | **CORRECTO** | B2: salir del radio durante el aviso anula el golpe, 4/4 |
| Pulso de área | **CORRECTO** | C1: un anuncio = un golpe = una vida |
| Recuperación | **CORRECTO** | ciclo `anchor → telegraph → pulse → recover → anchor` |
| Interrupción | **CORRECTO** | D1: `Jd` en el aviso → `interrupted`, pulso cancelado, 0 golpes |
| Muerte | **CORRECTO** | E1: desaparece, deja de golpear, sin residuo |
| Limpieza de estados | **CORRECTO** | E2 y G2: sin objetos ni ancla heredada entre partidas |
| Compatibilidad con otros enemigos | **CORRECTO** | F1: no se apila ni bloquea, mínimo > 6 u |
| **Vuelta a su puesto** | **DEFECTO → CORREGIDO** | A2 (ver §2) |

---

## 2. El defecto: el guardián no volvía a su puesto

**Contrato §4.4, literal:** «Persecución: **NINGUNA**; si el jugador sale,
**vuelve a su puesto**».

Cumplía la primera mitad e incumplía la segunda. Dos causas encadenadas, ambas
medidas:

1. **El ancla nacía tarde.** `anchorX/anchorY` sólo se inicializaban dentro de
   `ddArchBastion`, y ese código **sólo corre con el guardián despierto**. Un
   guardián que nace dormido (jugador a más de 360 u, que es el caso normal en
   cuanto entra la oleada) se quedaba **sin ancla para siempre**.
2. **La puerta de detección lo congelaba.** Al salir el jugador de la zona, el
   guardián pasa a `idle` y la puerta hacía `continue` sin devolverlo a su
   puesto.

**Medición del fallo:** desplazado 339 u de su ancla, con el jugador fuera de
detección, **400 fotogramas completamente inmóvil** en `idle`, a 339 u de su
puesto. Indefinidamente.

### Corrección (26 líneas, dos puntos, sin tocar mecánicas)

- **El ancla nace con el enemigo** (`iu()`, donde nace el enemigo): si el tipo
  tiene `anchorR > 0`, `anchorX/anchorY` se fijan en la posición de aparición.
- **Excepción territorial en la puerta de detección:** un guardián dormido puede
  **volver a su ancla**, nunca acercarse al jugador. La dirección es siempre el
  ancla y la velocidad la de su tabla (`speed 46`).

Con esto sigue siendo territorial y **sigue sin perseguir**: A1 lo comprueba con
el jugador a 450, 470, 560 y 630 u — en todos los casos termina a 3–4 u de su
ancla.

---

## 3. Lo que la auditoría descubrió y **no** hubo que corregir

### 3.1 La persecución original es código muerto
`ddArchBastion` contiene `else if(distJugador > A.anchorR*2.2){ qd(e, ye.x, ye.y, .5, a); }` —
es decir, **reanclarse hacia el jugador**, que contradice el contrato. **No se
ha tocado**, porque es inalcanzable: el umbral son 396 u y `detect` son 360, así
que la puerta de detección lo duerme antes de que esa rama pueda ejecutarse.

Se ha comprobado que **si esa persecución fuera alcanzable, A1 la detecta**: con
una persecución activa inyectada a propósito, A1 se pone en rojo con 193 u de
deriva. Es decir, la prueba vigila de verdad; el código simplemente no llega.

**Recomendación para P4.4:** borrar esa rama. Se deja aquí documentada en vez de
eliminarla porque el encargo de P4.3 es «corregir únicamente defectos
demostrados» y este no produce efecto observable.

### 3.2 D1 necesitaba comprobar el flag, no sólo el efecto
`Jd` ya marcaba `interrupted` y `ddHitDone` para todos los arquetipos, así que el
guardián **ya era interrumpible** sin rama propia. Pero una prueba que sólo
mirase «no hubo golpes» pasaría por vacuidad. D1 exige además
`pulso_cancelado === true`, y con eso **sí** cae si se quita el `ddHitDone` de
`Jd` (comprobado: rojo).

### 3.3 Dos defectos inyectados resultaron no serlo
- «El guardián sigue golpeando tras morir» (quitando su rama de `_ddaDead`):
  invisible, porque la muerte la consumen otras dos rutas antes. El defecto no
  existe.
- «Sin ancla al nacer», revertido sobre una versión que ya tenía la excepción
  territorial: cae por A2, que es exactamente donde debe caer.

---

## 4. La matriz del guardián (`tools/qa/p43_bastion_matrix.js`)

`node tools/qa/p43_bastion_matrix.js` → **asertos 12/12 · PASS** (3 corridas
seguidas).

| # | Aserto | Qué mide |
|---|---|---|
| A1 | Control territorial | Deriva máxima respecto al ancla con el jugador lejos |
| A2 | Vuelve a su puesto | Tras desplazarlo 339 u, con el jugador fuera: vuelve a < 60 u |
| A3 | Radio de ataque 180 | Distancia real guardián→jugador en el fotograma de cada golpe |
| B1 | Telegraph | Orden `aviso → daño` fotograma a fotograma, 3 repeticiones |
| B2 | Ventana de evasión | Salir del radio en el aviso anula el golpe, 4 repeticiones |
| C1 | Un pulso = un golpe | Vidas cobradas == golpes registrados |
| D1 | Interrupción | `Jd` en el aviso: `interrupted` + `pulso_cancelado` + 0 golpes |
| E1 | Muerte | Desaparece, no golpea después, sin avisos mal contados |
| E2 | Limpieza | No quedan objetos del guardián en la sonda |
| F1 | Convivencia | Distancia mínima a cualquier otro enemigo, todos los fotogramas |
| G1 | Contrato §4.4 | `anchorR 180`, `pulseR 180`, `telegraph 0,6`, `recover 0,9`, vida 1 |
| G2 | Sin arrastre | Guardián nuevo tras reinicio: sin ancla ni cooldown heredados |

### Trampas del arnés que hubo que corregir en las pruebas (no en el motor)

- **C1 fallaba por culpa mía:** `stage()` deja `debugInvuln(true)`, así que no se
  podía medir daño. Daba «0 vidas cobradas» y parecía un defecto del guardián.
- **A2 mal planteada al principio:** medía «vuelve tras ser desplazado» con el
  jugador cerca. El guardián **sólo se mueve en las ventanas `anchor`** entre
  pulsos (~11 u/s), así que 260 u tardan casi 25 s. El contrato no pide
  teleporte: pide volver cuando el jugador se va. Reescrita.
- **A3 se rompió al arreglar A2:** al volver el guardián a su ancla, el jugador
  que yo colocaba «fuera» quedaba dentro de rango. Ahora mide la distancia real
  en el fotograma de cada golpe, que es lo que el contrato exige.

---

## 5. Defectos inyectados (la prueba de que las pruebas miden)

| Defecto | En rojo |
|---|---|
| Persecución activa hacia el jugador | **A1**, A2 |
| Sin ancla al nacer (la queja original) | **A2** |
| Pulso con el doble de radio | **B2** |
| Pulso sin aviso previo | **B1**, B2, D1 |
| Aviso que no respeta la salida | **B2** |
| Pulso cobrando cada fotograma | **C1** |
| `Jd` sin cancelar el pulso | **D1** |
| `pulseR` fuera de contrato (260) | **G1** |
| Guardián que golpea tras morir | (no es un defecto real: lo consume otra ruta) |

Ocho de nueve caen en la prueba que les corresponde. El noveno no era un
defecto.

---

## 6. Regresión completa

| Suite | Resultado |
|---|---|
| P1 arranque | **17/17** |
| P1 disparo | **51/51** |
| P2 melee | **10/10** |
| P3 armas | **28/28** |
| P3.1 integración | **12/12** |
| P3.2 ciclo de vida | **18/18** |
| P4.0.2 escala | **17/17** |
| Banco de IA | **8/8** |
| P4.1 arquetipos | **26/26** |
| P4.2 hostigador | **12/12** |
| **P4.3 guardián (nueva)** | **12/12** |

**Total: 211 asertos, 211 en verde, 0 en rojo.**

Bloques de script: **31 ejecutables, 31 pasan `node --check`, 0 errores**
(el bloque 32 es la fuente tipográfica en `text/plain`).

---

## 7. Alcance respetado

- No se ha modificado P1, P2 ni P3.
- **El Hostigador no se ha tocado**: P4.2 sigue 12/12.
- No se ha tocado la tabla de las 121 fichas ni el balance global: P4.0.2 sigue
  17/17 y el banco de IA 8/8.
- El cambio en el motor son **26 líneas** en dos puntos de `blocks[5]`, ambas
  comentadas con la referencia al contrato y a la medición que las justifica.

**P4.4 no iniciado.**
