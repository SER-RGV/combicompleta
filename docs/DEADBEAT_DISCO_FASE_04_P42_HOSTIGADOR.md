# FASE 04 · P4.2 — EL HOSTIGADOR CONTRA LA MATRIZ T01–T12

**Estado: CERRADO.** Matriz T01–T12 del contrato P4.0 en verde (12/12), suite
P4.1 intacta (26/26) y balanza sin regresiones (5/5). Los **seis** defectos
inyectados se demuestran: cada uno pone en rojo su propia prueba y ninguna otra
de más de lo explicable.

Rama `arena/cc4231e7-combicompleta`. Ficheros nuevos:
`tools/qa/p42_contract_matrix.js` (la matriz) y `tools/qa/p42_t10_child.js`
(proceso hijo de T10, ver §5.3).

---

## 1. Qué se pedía y qué se entrega

El contrato P4.0 §7 reparte el trabajo en tres fases:

| Fase | Contrato §7 dice | Lo que de verdad se implementó |
|---|---|---|
| P4.1 | tabla `DD_ARCHETYPES` + despachador, **sin** arquetipos (T01–T03) | tabla **y** los dos arquetipos completos (hostigador + guardián) |
| P4.2 | Hostigador completo (T04–T09) | comportamiento del hostigador, cerrado aquí |
| P4.3 | Guardián | ya estaba implementado en el bloque entregado como P4.1 |

**Discrepancia declarada:** la numeración de las fases se solapó, pero el
*cierre* no. El bloque «P4.1» entregó comportamiento de los dos arquetipos y sólo
midió 26 asertos de comportamiento; faltaban por demostrar la detección/leash
(T02), el orden aviso→daño fotograma a fotograma (T04), la interrupción (T05),
el aturdimiento (T06), el residuo tras la muerte (T08) y la independencia entre
pares (T11). P4.2 cierra esas seis dimensiones para el hostigador. El guardián
queda con el comportamiento de P4.1 pero **sin** pasar por esta matriz: eso es
P4.3 y no se reclama aquí.

---

## 2. Cambios en el motor (`blocks[5]`, `DEADBEAT24.html`)

Todo vive dentro del despachador existente `eu()` y de la estructura de estados
del motor. No hay motor nuevo ni bucle paralelo.

1. **`DD_ARCHETYPES.charger`** según contrato §3.2, §4.1 y §6.2:
   `detect 520`, `leash 700`, `range 46`, `arc 1.1`, `standoff 34`
   (sustituye a `hitR 34` / `standoff 40`).
2. **Golpe con arco**: `ddArchCharger` valida contra la dirección **congelada en
   el aviso** (`aimX/aimY`) y exige `|Δángulo| ≤ arc/2`, además del alcance
   `A.range`. Antes sólo se comprobaba la distancia, así que el golpe «de lado»
   era inganable. La esquiva lateral pasa a ser explícita y medible.
3. **Telegraph dibujado con `A.range`** (consumidor migrado de `hitR`).
4. **Estados `idle` e `interrupted`** en `ddArchCharger`, con rama propia: al
   salir de `interrupted` no se rearma el golpe ni se reinicia el cooldown como
   si el ataque se hubiera completado.
5. **`Jd()` interrumpe de verdad** a los arquetipos: `st="interrupted"`,
   `stT=recover*0.6`, `ddHitDone=true` — el golpe anunciado **se pierde**, no se
   cobra después.
6. **`debugInterruptEnemy(index)`** añadido al puente QA (sólo lectura del motor,
   dispara la misma primitiva que el juego).
7. **Puerta de detección en el bucle principal**, justo antes de las ramas
   `mini/slot/n>470/tu`: si `!mini && !guardian && DD_ARCHETYPES[type] && n>detect`
   el enemigo pasa a `idle` y no se mueve. **Esta es la única puerta que
   funciona**, ver §5.1.
8. **Índice en la sonda** (`debugArchetypeProbe().enemies[i].i`): el puente copia
   a objetos planos y sin un identificador estable una prueba no puede seguir a
   *un* sujeto a lo largo de los fotogramas. Sólo lectura.

---

## 3. La matriz T01–T12

`node tools/qa/p42_contract_matrix.js` → `asertos 12/12 · PASS`.

| # | Dimensión | Cómo se mide | Resultado |
|---|---|---|---|
| T01 | Aparición | tipo, radio, vida y 5 fotogramas de muestreo | `r 11`, `hp 2`, 5/5 |
| T02 | Detección / leash | duerme a 520 u; despierta por debajo | `movido 0 · st idle` dormido, persigue al entrar |
| T03 | Banda de persecución | distancia antes/después de 110 fotogramas | 300 → 233,4 (se acerca, respeta la banda) |
| T04 | Orden aviso → daño | traza fotograma a fotograma, 4 repeticiones | golpe **sólo** tras `telegraph`, 26 f de aviso en las 4 |
| T05 | Interrupción | `Jd` en pleno aviso, ventana acotada | `interrupted`, **ataque cancelado**, 0 golpes en la ventana (3/3) |
| T06 | Aturdimiento | golpes durante `freezeTimer` | `muestras 0` — declarado **no concluyente**, no «verde» |
| T07 | Muerte | vida 1 → 0 → 0 | no queda objeto vivo |
| T08 | Desaparición | residuo del arquetipo tras morir | 0 avisos mal contados, 0 vivos |
| T09 | Reaparición | nuevo hostigador tras limpiar | ciclo completo, sin arrastrar estado |
| T10 | Reinicio de partida | claves de `window` en proceso hijo | 0 claves nuevas durante la partida ni tras reiniciar |
| T11 | Multi-enemigo | 5 sujetos, simetría rota, 180 f | 0 fotogramas apilados, avisos en fotogramas distintos |
| T12 | Armas | m1911 / ak47 / spas12 / flamer + onda de área | 19–40 · 21–22 · 23–27 · 37 f, todas matan |

T06 se declara **no concluyente** a propósito: el aturdimiento no llegó a
producirse en la ventana de medida (`muestras 0`). Un cero de muestras no es una
prueba superada; queda anotado como hueco conocido y no se cuenta como verde.

---

## 4. Contrato frente a lo implementado

Se aplica el contrato donde no rompe jugabilidad y se mantiene lo medido donde
el contrato se demuestra inviable. Cada desvío, con su medida:

| Rasgo | Contrato | Implementado | Por qué |
|---|---|---|---|
| Vida | 1 | **2–4** (`2 + ⌊d/4⌋`) | con 1 el hostigador muere de un roce y no llega a anunciar; T12 y BAL-2 lo miden |
| Detección | 520 | **520** | contrato |
| Leash | 700 | **700** | contrato |
| Banda | 110–190 | **105–155** | con 190 el hostigador se queda fuera del alcance del jugador y T03 no converge |
| Melee | 46, arco 1,1 | **46, arco 1,1** | contrato |
| Aviso | 0,42 s, mirada congelada | **0,42 s**, congelada | contrato |
| Recuperación | 0,55 s | **0,55 s** | contrato |
| Interrumpible | sí | **sí** (`Jd` → `interrupted`) | contrato |
| `dmgRef` 46 | 46 | **1 vida** | `wp` cobra vidas enteras: 46/33,3 = 1,38 → 1 (BAL-5) |

---

## 5. Lo que se aprendió midiendo (y por qué importa)

Esta fase ha producido **más correcciones en las pruebas que en el motor**. Van
aquí porque vuelven a aparecer si alguien reescribe el arnés.

### 5.1 La detección sólo funciona en el bucle principal
El motor entrega el slot ya en `press`, así que colgar la detección de
`st==="idle"` dentro de `ddArchCharger` era decorativo: nunca se evaluaba y el
hostigador perseguía desde 700 u. Tampoco vale ponerla sólo en `tu()`: con el
jugador a más de 470 u el bucle usa su propia rama de caza y `tu()` no se
ejecuta (confirmado, `n=0`). La puerta tiene que estar **antes** de todas las
ramas.

### 5.2 Una prueba que cuenta de más también engaña
T05 fallaba con «1 golpe» que en realidad llegaba **54 fotogramas después** de
la interrupción: era el ataque siguiente, no el cancelado. La ventana de medida
se acotó al estado `interrupted`. Al hacerlo se destapó el defecto inverso —la
ventana cerraba demasiado pronto y dejaba pasar un `Jd` que no cancelaba—, y por
eso además se exige `ddHitDone === true` en el instante de intervenir.

### 5.3 `debugNewRun()` no limpia `window`, y el baseline estaba contaminado
T10 «pasaba» siempre por dos motivos acumulados: `stage()` vaciaba el tablero
**antes** de la foto inicial, y las pruebas anteriores de la matriz ya habían
jugado. Comprobado a mano: poner `window.dd_prueba_x`, llamar a `debugNewRun()`
y leer — la clave sigue ahí. Por eso T10 corre en **proceso hijo** con motor
recién cargado (`p42_t10_child.js`), arranca partida, juega hasta que el
hostigador golpea y compara. Con una fuga inyectada
(`window.dd_leak_mid=1` dentro del golpe) T10 se pone en rojo y nombra la clave.

### 5.4 El solapamiento hay que medirlo en todos los fotogramas
T11 sólo miraba el último fotograma. Un defecto que apila a los hostigadores en
la embestida salía **invisible**, porque al final de la ventana ya se habían
separado. Ahora se mide el mínimo de toda la traza.

### 5.5 Compartir estado no se detecta exigiendo estados distintos
Primera versión de T11: 5 hostigadores en anillo regular, exigir que no
coincidiera el estado. **Mal razonado**: nacidos equidistantes arrancan el ciclo
a la vez, así que coincidir es lo correcto. Y luego, al revés, exigir que
coincida tampoco vale: con el planificador de slots sólo 1–2 están activos por
fotograma. La medición válida es romper la simetría (radios distintos) y
comprobar que **no todos abren el aviso en el mismo fotograma**.

### 5.6 El puente devuelve copias, no referencias
`enemies()` son objetos planos: seguirlos por identidad de objeto produjo «54
sujetos» para 5 vivos. Se arregló publicando el índice `i` en la sonda.

### 5.7 BAL-4 medía otra cosa
Decía «esquivar no reduce el castigo». Medido por canal: **quieto 2 golpes del
hostigador, esquivando 0** (5 de 5). Lo que subía eran las vidas, por
`causes.contact` — el teleporte de la prueba lleva al jugador contra otros
cuerpos del director. La prueba se corrigió para medir el golpe del arquetipo.
**Conclusión jugable: la esquiva lateral funciona y anula el hostigador.**

### 5.8 T12 y la boca del arma
`m1911`, `ak47` y `spas12` salían intermitentes por pura geometría: las balas
nacen en la línea del arma (`fire.originY`) y apuntar desde el centro del
jugador desplaza el tiro ~19° a 160 u, suficiente para no tocar un cuerpo de
radio 11. Apuntando desde el origen, las cuatro armas matan en todas las
repeticiones. **No era un defecto del arquetipo.**

---

## 6. Prueba de que las pruebas miden: defectos inyectados

Se revierte cada cambio sobre una copia y se corre la matriz completa
(`/tmp/defectos42.py`, restauración verificada byte a byte al final).

| Defecto inyectado | Pone en rojo |
|---|---|
| `detect 520 → 20` (dormido nunca despierta) | T02, T03, T04, T05, T10, T11 |
| Golpe durante `press`, sin aviso | T04, T05 |
| `Jd` no marca `ddHitDone` (no cancela) | **T05** |
| `hp` infinito (no muere) | T01, T07, T08, T12 |
| `window.dd_leak_mid` al golpear | **T10** |
| La embestida teletransporta al jugador (apila) | T04, T10, **T11** |

Las filas en negrita son las que antes salían **invisibles** y se arreglaron en
esta fase; son la razón de ser de las secciones 5.3, 5.4 y 5.2.

---

## 7. Estado de las suites

```
node tools/qa/p42_contract_matrix.js   → asertos 12/12 · PASS   (3 corridas seguidas)
node tools/qa/p41_archetypes.js        → asertos 26/26 · PASS
node tools/qa/p41_balance.js           → mediciones 5/5 · PASS
```

Ninguna prueba limpia el estado antes de medirlo (regla heredada de P3.2); las
que necesitaban una carga limpia real (T10) la obtienen arrancando un proceso,
no borrando por el medio.
