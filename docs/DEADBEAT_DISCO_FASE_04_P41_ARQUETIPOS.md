# FASE 04 · P4.1 — ARQUETIPOS ENEMIGOS: HOSTIGADOR Y GUARDIÁN

**Rama:** `arena/cc4231e7-combicompleta` · **Base:** `0133b3a` (P4.0.2 `83fc81f`)
**Ámbito:** implementación inicial de dos arquetipos sobre el sistema de IA existente (`eu`).
**Estado:** comportamiento implementado y probado. **Validación visual en navegador: PENDIENTE** (este entorno no tiene navegador).

---

## 1. Resumen

Se han añadido dos arquetipos enemigos **dentro** del sistema de IA que ya existía, sin una segunda arquitectura:

| Arquetipo | `type` | Papel | Ciclo | Vida |
|---|---|---|---|---|
| Hostigador | `charger` | presión y movilidad | 0,42 aviso + 0,12 embestida + 0,55 recuperación + 2,6 cooldown = **3,69 s** | 2–4 |
| Guardián | `bastion` | control territorial | 0,60 aviso + 0,18 pulso + 0,90 recuperación + 1,5 cooldown = **3,18 s** | 2–4 |

Ninguno de los cuatro tipos clásicos cambia. Las 121 fichas de arma no se tocan. `mark` y `bubble` quedan byte-idénticos en el bloque del motor (verificado contra el commit base, no contra una cifra escrita a mano).

**161 pruebas anteriores verdes + 26 nuevas = 187.** 5 mediciones de balanza. Cero regresiones.

---

## 2. Por dónde entran (una sola arquitectura)

No hay despachador nuevo. El enganche son **dos líneas** en la cabeza de `eu()`:

```js
function eu(e,a,t,o,r){
  if("charger"===e.type)return void ddArchCharger(e,a,t,o,r);
  if("bastion"===e.type)return void ddArchBastion(e,a,t,o,r);
  if("dancer"!==e.type) ...
```

y la aparición entra por la **misma elección de tipo** de `iu()`, no por una vía nueva:

```js
if(!a&&!(DD_ARCHETYPES&&DD_ARCHETYPES[i])&&window.DMO_FLOOR&&window.DMO_FLOOR.filterEnemyType)
  i=window.DMO_FLOOR.filterEnemyType(i);
if(!a&&!l&&Wo>=3&&"dancer"===i&&(window.DD_P41_ARCHETYPES!==false)){
  const ddR=Math.random(); if(ddR<.18)i="charger"; else if(ddR<.28&&Wo>=5)i="bastion";
}
```

### 2.1 Tres hallazgos que condicionaron la integración

1. **El filtro de población de pisos reescribía el tipo.** `window.DMO_FLOOR.filterEnemyType()` remapea cualquier clase que no esté en `allowedEnemyTypes` de la variante de sala, y `SPAWN_ALIAS` sólo conoce los cuatro tipos clásicos. Un arquetipo pedido por `iu()` salía del motor convertido en `dancer`. **Solución:** no se añaden clases a la generación de pisos (eso habría cambiado P1/P2) y el arquetipo se aplica *después* del filtro y *sólo* sobre puntos que el piso ya había clasificado como melee. En las oleadas 1–2 la composición queda **exactamente** como estaba (H4 lo fija).
2. **`eu()` sólo corre con `slot`.** Un arquetipo que no reciba slot se queda en `tu()` (órbita) y nunca ejecuta su IA. Se añadieron `charger`/`bastion` a las tablas de slot (`Cd`, `Pd`, `Id`) — es el mecanismo existente, no uno nuevo.
3. **El sprite HD se dibuja antes y corta el render.** `Rf()` intenta `DD_WORLD.drawEnemy()` y su arte no incluye estas familias: los arquetipos eran **invisibles**. Se enganchan al principio de `Rf()` con transformación de suelo propia (`ddDrawArchBody`).

---

## 3. Contrato de estados

### 3.1 Hostigador (`charger`)

| Estado | Qué hace | Sale a | Responsable del reinicio |
|---|---|---|---|
| `press` | persigue si está fuera de banda; si está dentro, orbita en diagonal (lateral corto, 0,30) | `telegraph` | él mismo (condición de ciclo) |
| `telegraph` | **0,42 s**, inmóvil, **mira congelada** en el punto de inicio del aviso | `strike` | su propio `stT` |
| `strike` | **0,12 s** de embestida en la dirección congelada; golpea una vez si el jugador está entre 17 y 34+12 u | `recover` | su propio `stT` |
| `recover` | **0,55 s** inmóvil, sin golpear, **vulnerable** (`nu`=1) | `press` | su propio `stT`, que **arma el cooldown** |
| muerte | lo retira el motor (`Ta.splice`), sin estado propio | — | motor |
| limpieza | `Ld()` deja `st=null`; el siguiente slot reasigna por `Id.charger` | — | `Ld` |

**La embestida se detiene a 40 u (`standoff`).** Es una decisión mecánica, no estética: el motor cobra el roce genérico (`wp("contact")`) a quien entre en `r + r_jugador` (~23 u). Una embestida que acabase encima del jugador le cobraría **el roce además del golpe anunciado**, y el ataque dejaría de ser el único daño. D4 lo verifica leyendo la contabilidad de causas del propio motor: `charger` cobra, `contact` y `absorbido` quedan en cero.

### 3.2 Guardián (`bastion`)

| Estado | Qué hace | Sale a | Responsable del reinicio |
|---|---|---|---|
| `anchor` | vuelve a su zona (ancla fijada al aparecer, radio 180) o se reancla hacia el jugador si éste se aleja >2,2 radios. **No persigue.** | `telegraph` | él mismo |
| `telegraph` | **0,60 s**, radio de 180 u dibujado **en el mundo** | `pulse` | su `stT` |
| `pulse` | **0,18 s**; golpea **una vez** a quien siga dentro de 180 u. Sin línea de visión: es área. | `recover` | su `stT` |
| `recover` | **0,90 s** vulnerable | `anchor` | su `stT`, que arma el cooldown |

Medido: con el jugador marchándose al otro extremo de la sala, el guardián se desplaza **167–169 u** (el tamaño de su zona), no cientos como un perseguidor.

---

## 4. Escala del daño: 46 no cabe en este canal

El encargo fija **46** para el hostigador «sujeto a validación de escala», y **26** (heredado) para el pulso. La validación da esto:

| Dato | Valor |
|---|---|
| Referencia DEVICDEAD | `maxhp: 100`, daño cuerpo a cuerpo `dmg: 10` |
| Este motor | `ve = 3` vidas, `wp()` cobra **una vida entera** y abre invulnerabilidad |
| 46 en la unidad del jugador | 46 / (100/3) = **1,38 vidas** |
| Lo que el canal puede cobrar | **1 vida** por golpe (33 % de la barra) |
| 26 en la unidad del jugador | 26 / (100/3) = **0,78 vidas** → **1 vida** |

La tabla declara **las dos cifras** para que la traza no se pierda: `dmgRef: 46` (heredada) y `lives: 1` (aplicada). **D4 demuestra** que las vidas perdidas son exactamente `golpes × lives` y que no entra daño por otra vía.

> Conclusión de escala: los números de la ficha no se pueden aplicar literalmente porque el canal no tiene vida continua. Sobre la barra real, 46 es **la mitad de una vida de tres**; `wp` cobra en tercios. Aplicar «46» como 46 % de daño exigiría un canal de vida continua que este motor no tiene y que quedaría fuera de P4.1.

---

## 5. Matriz de pruebas — `tools/qa/p41_archetypes.js` (26 asertos)

| # | Prueba | Qué defecto detecta |
|---|---|---|
| A1 | Tabla congelada y cifras aprobadas (banda, aviso, pulso) | tabla mutable o cifras cambiadas |
| A2 | Un solo despachador: 1 llamada a `eu`, 2 ramas, 2 helpers, sin segundo bucle | segunda arquitectura de IA |
| A3 | `mark`/`bubble` idénticos **al commit base leído del repo** | tocar mecánicas ajenas |
| B1 | Vida en banda 2–4 para ambos | vida 1 o desbocada |
| B2 | El hostigador no muere de un tiro | banda rota |
| C1 | Aproximación a la banda 105–155 **y** nunca dentro del radio de roce | persecución hasta el contacto |
| C2 | Se mueve (54 u en medio segundo) | IA congelada |
| C3 | El guardián se desplaza <260 u con el jugador al otro extremo | guardián perseguidor |
| D1 | Aviso → golpe en 0,33–0,80 s (0,42 nominal) | aviso inexistente o insuficiente |
| D2 | Quieto recibe golpe; salir en el aviso → 0 golpes | golpe inevitable |
| D3 | El golpe cuesta vidas por `wp` | daño por vía nueva |
| **D4** | Causas del motor: `charger` cobra, `contact` y `absorbido` = 0 | embestida que acaba encima |
| E1 | `recover` con `nu`=1 y 0 golpes | recuperación sin vulnerabilidad |
| **E2** | `recover → press` **con el slot aún activo** | estado colgado rescatado por el motor |
| **F1** | Pulso: cobra dentro, no se anuncia fuera, y **salir durante el aviso lo evita** | pulso global o sin ventana de evasión |
| F2 | Área: golpea de lado, sin línea al centro | pulso convertido en melee |
| F3 | Nunca golpea sin aviso previo | guardian que pega por contacto |
| G1 | Matar lo retira (explosión real del motor) | cadáver lógico |
| G2 | Reinicio de oleada sin arquetipos vivos | fuga entre oleadas |
| G3 | Reinicio de partida: tabla idéntica, sin fantasmas | estado global sucio |
| G4 | 10 partidas consecutivas sin excepciones ni restos | fuga acumulativa |
| H1 | Convivencia con los cuatro clásicos | incompatibilidad |
| H2 | Los cuatro clásicos siguen apareciendo | regresión de composición |
| H3 | 121 fichas intactas | tocar el arsenal |
| H4 | La puerta de entrada exige oleada ≥3 y cuerpo melee | arquetipos en la oleada 1 |
| I1 | 8 arquetipos a la vez: 0,9–1,2 ms/fotograma | coste desproporcionado |

### 5.1 Demostración de que las pruebas detectan defectos

Se inyectó **un defecto cada vez** en el motor y se ejecutó la suite completa. Ejecución final:

| Defecto inyectado | Pruebas que se ponen en rojo |
|---|---|
| Aviso acortado a 0,1 s | **A1, D1** |
| Golpe sin aviso (embestida que alcanza fuera de su radio) | **D2** |
| Pulso del guardián sin límite de radio | **F1** |
| `recover` que no reinicia (estado colgado) | **E2** |
| Vida 1 en los arquetipos | **B1, B2** |
| El hostigador ignora su banda y persigue hasta el contacto | **C1, D4** |

La primera pasada dejó **tres defectos invisibles** (pulso global, `recover` colgado, persecución hasta el contacto). Las pruebas se endurecieron hasta que los tres cayeron:

- F1 se conformaba con «no golpea a 420 u» → se añadió la **esquiva durante el aviso** (dentro al anunciarse, fuera justo antes del pulso).
- E2 se conformaba con volver a ver `press` → el motor **recicla el slot** y eso rescataba cualquier estado colgado; ahora exige la transición **con el slot aún activo**.
- D4 sólo miraba `contact` → ahora también `absorbido` (roce coincidente con invulnerabilidad).

> Nota metodológica honesta: el defecto «se elimina la distancia de parada» **no** produce roce genérico observable (la colisión de corredores frena al enemigo antes). La prueba D4 se mantiene porque vigila el roce; la distancia de parada se documenta como precaución estructural, no como algo que una prueba pueda ver caer hoy.

---

## 6. Balanza — `tools/qa/p41_balance.js` (5 mediciones)

Banco de **medición**, no de aserto: publica cifras y no se pone en rojo porque el juego sea difícil. Todo con enemigos reales y su IA activa, 3–5 repeticiones, mediana.

### 6.1 Castigo de un solo arquetipo (8 s, jugador quieto)

| Enemigo | Vidas perdidas (mediana) |
|---|---|
| Hostigador | **2** |
| Guardián | **2** |
| `dancer` (control) | **2–3** |

Un arquetipo solo castiga **igual o menos** que un `dancer` ya existente. Antes del ajuste de ciclo el hostigador mataba en 8 s (3/3); el cooldown pasó a contarse **desde el fin de la recuperación** en vez de en paralelo, y el ciclo quedó en 3,69 s.

### 6.2 TTK del arsenal (con IA activa, 2 HP)

| Arma | vs hostigador | vs guardián |
|---|---|---|
| m1911 | 2,03 s | 0,33 s |
| mp40 | 3,63 s | 0,45 s |
| ak47 | 0,42 s | 0,42 s |
| magnum | 2,50 s | 0,35 s |
| spas12 | 2,58 s | 0,40 s |
| flamer | 0,62 s | 0,62 s |
| railgun | 0,38 s | 0,40 s |

Toda arma mata a un arquetipo de 2 HP en **≤3,6 s**; la mayoría por debajo de 0,7 s. **La dispersión de TTK que P4.0.2 buscaba se conserva**: las armas lentas y precisas tardan más contra el hostigador (que se mueve) que contra el guardián (que se ancla). Antes del ajuste de la órbita, el hostigador daba 2,2–3,1 s con casi todo el arsenal: era un blanco imposible de castigar y el arquetipo no se podía «jugar».

### 6.3 Peor caso (8 arquetipos, 10 s, jugador quieto)

| Composición | Vidas | Resultado |
|---|---|---|
| 8 hostigadores | 3 | muere |
| 4 + 4 | 3 | muere |
| 8 guardianes | 3 | muere |
| **8 `dancer` (control)** | **3** | **muere** |

El peor caso **no es peor que el control**. Un jugador quieto muere igual con u ocho `dancer`: lo que cambia no es la letalidad, es **qué hay que hacer** para sobrevivir.

### 6.4 La esquiva se nota

| Modo | Vidas perdidas (mediana de 5) |
|---|---|
| Quieto | **2** (2,2,2,2,3) |
| Moviéndose en perpendicular | **1** (0,1,1,2,2) |

Es la propiedad que el encargo pide: el hostigador **obliga a moverse**. El guardián, por su parte, obliga a **abandonar la posición** (F1: salir durante el aviso evita el pulso).

---

## 7. Archivos

| Archivo | Cambio |
|---|---|
| `DEADBEAT24.html` | +346 / −3 líneas: tabla `DD_ARCHETYPES` congelada, registro `DD_ARCH_LOG`, `ddArchCharger`, `ddArchBastion`, tres filas en las tablas de slot, puerta de aparición en `iu`, enganche en `eu`, siluetas y avisos (`ddDrawArchBody/Charger/Bastion/ArchTelegraph`), enganche en `Rf`, 3 sondas QA de solo lectura (`debugArchetypeProbe`, `debugTeleportPlayer`, `debugPlayerState`) |
| `tools/qa/p41_harness.js` | **nuevo** — arnés `vm`+DOM compartido entre la suite y el banco |
| `tools/qa/p41_archetypes.js` | **nuevo** — 26 asertos de aceptación |
| `tools/qa/p41_balance.js` | **nuevo** — 5 mediciones de balanza |

---

## 8. Regresión

| Suite | Resultado |
|---|---|
| `p1_boot_engine` | 17/17 |
| `p1_weapon_fire` | 51/51 |
| `p2_devicdead_combat` | 10/10 |
| `p31_integration` | 12/12 |
| `p32_lifecycle` | 18/18 |
| `p3_devicdead_weapons` | 28/28 |
| `p402_damage_scale` | 17/17 |
| `p402_ai_accuracy` | 8/8 |
| **`p41_archetypes` (nueva)** | **26/26** |
| **Total** | **187** |

32/32 bloques `<script>` pasan `node --check`.

---

## 9. Limitaciones declaradas

1. **Validación visual: PENDIENTE.** No hay navegador en este entorno. Las siluetas y los avisos están implementados y el código compila, pero **no se han visto en pantalla**. No se declara validación visual.
2. **El sprite HD no cubre los arquetipos.** Se dibujan con canvas procedural. Si se quiere arte HD, hay que añadir dos familias al atlas; queda fuera de P4.1.
3. **Invisibilidad del roce en la embestida.** Ver §5.1: la distancia de parada no tiene un defecto observable hoy con las pruebas disponibles; se mantiene como salvaguarda.
4. **`dmg: 46` no aplicado literalmente.** Ver §4. Si se quiere daño fraccionario, exige un canal de vida continua, que no existe.
5. **Embestidor y tirador: NO implementados**, como se pidió. El especialista sigue reservado a P5.
6. **P4.2 no iniciado.** Pendiente de autorización expresa.
