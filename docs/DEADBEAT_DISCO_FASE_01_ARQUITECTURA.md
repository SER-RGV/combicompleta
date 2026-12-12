# DEADBEAT DISCO — Fase 01
## Arquitectura aprobada e implementación por bloques

**Estado de Fase 01 (2026-12-10): IMPLEMENTACIÓN CONSOLIDADA — VALIDACIÓN PARCIAL.** A.3 queda aprobada y cerrada en el alcance de victorias de campaña: D.1 distingue resultado registrado, duplicado, pendiente, error y recuperado; los avisos reutilizan `DD_UI.showDialogue` (rol `status`, `aria-live="polite"`) y, antes de que exista `DD_UI` en el arranque, el `Es`/`#msg` master como fallback, que se vuelve a presentar en el diálogo accesible al dispararse `DOMContentLoaded`. El mensaje de guardado exige journal durable y milestone leído; el desbloqueo solo se anuncia si `DD_HUB` devuelve el progreso writable con el hito y el círculo derivado. La recuperación comunica tanto clears efectivamente recuperados como los que siguen pendientes/error y se verifica en startup, `focus` y tick master al restaurar storage; avisos pendientes iguales se limitan para no repetirlos cada segundo. La suite A.3 aislada pasó 12/12 casos; la suite A1–A8 pasó 8/8. **No** se ejecutó un navegador ni el loop completo del motor y no se declara el juego completamente validado. Siguen pendientes el adaptador real de premios (claims fail-closed), la integración B del selector/arranque, C, D.3 y la retirada de `DD_DICE`. No se inventó un adaptador ni se modificó CR, Fichas de Neón, pagos o guardados reales. Si falla la escritura del journal, la victoria queda solo en memoria de la página y no se promete recuperarla después de cerrar/recargar. Dados continúan activos; no se alteraron combate de acción, cámara, movimiento ni controles.

Este documento completa los once entregables de arquitectura. La aprobación habilita la implementación secuencial aquí descrita; no autoriza trasladar código o datos de las fuentes comparativas.

### Línea base revisada

- **Maestro/runtime:** `DEADBEAT24.html`, único archivo de aplicación presente en el checkout; SHA-256 de baseline pre-A `e4bdf731c0cd3dc627a2ff634481fbb067509d338dbb94b24dd88bd29654fb5e`; SHA-256 del checkpoint previo a A.3, con D.1/D.2 y journal `be597dd7ba61ee916935be2f61551c23c64d313ca9c15a8386f10b7eedd29959`; SHA-256 al cierre de A.3 `13193ab5ef7e91462f7a6ac3fb90d37205a1f64049b9ad69744f8ee89e34f360`. El hash anterior `3e22531...` corresponde al contrato A antes de integrar D.1.
- **Comparativa v8.8:** `DEADBEAT_DISCO_v8_8_VISUAL_REDESIGN.html`; SHA-256 `c539ce7f097921dde83d8eae7155a44f601b93c1a8ee66eab53bb97dd709c366`.
- **Comparativa devidead:** `devidead.html`; SHA-256 `1c77080049f0b79148e9c075db887fa9dde125030e8d6d7ab567e9e1619e4f5b`.
- **Checkout:** rama `arena/26c8ac89-combicompleta`, base `bd09acaf4fe2f2ae2c787a795d9e0799bfec219c`.
- No hay un build/test runner definido en el repo. Los nombres `src/...` que aparecen en comentarios del HTML no son archivos fuente presentes aquí; cualquier implementación aprobada se hará en los bloques inline de `DEADBEAT24.html`, sin añadir un bundler ni módulos externos.

---

## 1. Diagrama de módulos, comunicaciones y propietarios

```mermaid
flowchart TD
  BOOT[DD_BOOT<br/>FSM de aplicación] --> UI[DD_UI<br/>menús, selector visual, resultados]
  UI --> OPEN[DD_OPENING<br/>única intro de partida nueva]
  OPEN --> HUB[DD_HUB<br/>único Refugio + dueño de campaña/selector]
  UI --> HUB
  HUB --> CINE[DD_CINE<br/>descenso, salas, Residentes, eventos]
  CINE -->|solo callback al terminar/saltar| HUB
  HUB -->|índice validado| BRIDGE[__DD_BRIDGE<br/>frontera pública del motor]
  BRIDGE --> ENGINE[Motor master<br/>rp / Tf / Qf / fp]
  ENGINE -->|eventos canónicos: Residente, Núcleo, run| HUB
  ENGINE --> WORLD[DD_WORLD / DD_PREFAB_WORLD<br/>escenografía master]
  ASSETS[DD_ASSETS<br/>loader, fallback, integridad] --> ENGINE
  ASSETS --> CINE
  ASSETS --> WORLD
  LAYOUT[DD_HUB_LAYOUT<br/>geometría y estaciones] --> HUB
  HUB --> RANGE[DD_HUB_RANGE<br/>dash/práctica aislada]
  HUB --> REF[DD_REFUGE_RECORD<br/>restauraciones/hallazgos del Refugio]
  HUB --> SECRET[secretRoute master<br/>Sellos y Arquitecto]
  LEGACY_DICE[DD_DICE legacy<br/>fuera de la arquitectura objetivo]
  ENGINE -.->|dependencia de runtime heredada; no es progresión de campaña| LEGACY_DICE
  UI --> CINE
```

| Sistema | Único propietario propuesto | Contrato / límite |
|---|---|---|
| Motor, física, cámara, colisiones, estados de combate | Motor master, script inline 6 | Conserva su orden de actualización y sus funciones; no se porta el bucle de devidead ni el de v8.8. |
| Boot/FSM de aplicación | `DD_BOOT` (script 15) | Valida entradas del menú; no se declara una partida activa antes de que el motor la confirme. |
| HUD, menús, diálogos y selector visual | `DD_UI` (script 32) | Renderiza y envía comandos; no decide desbloqueos ni concede premios. |
| Refugio físico | `DD_HUB` + `DD_HUB_LAYOUT` (scripts 29/22) | Hay un único Refugio. Conserva layout, colisiones, zonas, práctica y estaciones master. |
| Dash/práctica del Refugio | `DD_HUB_RANGE`, llamado por `DD_HUB` | Solo práctica; separado de roll, combate, recompensas y progreso de campaña. |
| Progreso de campaña, desbloqueos y retorno a Refugio | Extensión interna de `DD_HUB` | Registro aditivo `dd_campaign_progress_v1` y journal separado `dd_campaign_death_journal_v1`; el motor solo emite hechos de juego. |
| Hallazgos/restauraciones/refugio | `DD_REFUGE_RECORD` (script 19) | Conserva `dd_refuge_record_v1`; no se convierte en economía ni en dueño de la campaña. |
| Sellos, puerta y jefe Arquitecto | `secretRoute` V32 ya presente en el master | Una sola fuente de verdad. Campaña/tablón leen sus eventos y estado; no duplican sus Sellos. |
| Cinemáticas y cámara de cinemática | `DD_CINE` (script 30) | Recibe índices ya validados; su callback es la única continuación del descenso. |
| Intro de nueva partida | `DD_OPENING` (script 31) | `playIntro` y `playDescent` siguen siendo la ruta de nueva partida. No se lanza una segunda intro en paralelo. |
| Recursos | `DD_ASSETS` (script 16), más aliases HD en el registro master | Loader master, carga priorizada, fallback e integridad; nunca sustituir el manifiesto ni degradar HD en bloque. |
| CR / Fichas de Neón / marcas heredadas | `Dt.credits`; `dmodisco_currency_v1`; `DD_DICE`/`dd.dice.v1` (legado) | CR y Fichas de Neón conservan sus propietarios. Las marcas solo pertenecen al sistema antiguo de dados; la campaña no las lee ni las concede. `dd.dice.v1` se preserva por compatibilidad explícita, no se borra en esta tarea. |

**Comunicación:** `DD_UI` solicita `DD_HUB`; `DD_HUB` valida; solo entonces pide `DD_CINE.playCircleDescent`; el callback consume el contexto validado por `__DD_BRIDGE`. La integración emite hechos canónicos a `DD_HUB`, sin una segunda FSM. El journal se reconcilia al cargar, al recuperar foco y desde el tick master con throttle de 1 s; es recuperación de persistencia, no otro bucle de campaña. El enlace punteado con `DD_DICE` en el diagrama marca deuda heredada activa del runtime, no un enlace aceptado por la campaña.

**Integridad de la campaña:** `DD_HUB.recordCampaignEvent()` es la única autoridad para milestones y desbloqueos. D.1 observa el retorno del `Ep(e)` master en script inline 6 después del guard contra kills duplicadas: mapea identidades canónicas y banderas `final`/`secretBoss`, exige `type === "boss"` para Núcleo y Arquitecto, y emite solo después de aceptar la muerte. D.2 usa `dd_campaign_death_journal_v1` (v1, IDs permitidos, máximo 4096 caracteres): verifica escritura y lectura posterior del evento pendiente antes de aplicarlo al progreso, y solo lo limpia tras volver a leer el milestone confirmado. Si falla la escritura del journal, la cola queda solo en memoria mientras siga abierta la página; no se garantiza recuperación tras cerrar/recargar en ese caso. El cuerpo nativo de `Ep(e)` y `na(e)` conserva el pago de CR y el botín; el hook no los altera ni reintenta. No se implementan claims/pagos nuevos en D.1/D.2. La ruta no llama a `DD_DICE` ni concede marcas.

### 1.1 Decisión definitiva de combate y auditoría del sistema de dados

La versión objetivo usa **combate de acción** (espada y pistolas, combos/ataques rápidos, esquiva/movilidad, control directo y cámara en tercera persona, con compañeros individuales según diseño). El sistema de dados queda fuera: no se usarán sus lanzamientos, recetas, afinidades/efectos, marcas, progresión, callbacks, HUD, controles ni mecánicas como dependencias nuevas. La economía independiente del juego —CR y Fichas de Neón—, la campaña, el Refugio, `DD_REFUGE_RECORD` y `secretRoute` no se consideran sistemas de dados y se conservan.

**Hallazgos verificados en el checkout actual (10-12-2026; inventario estático de las referencias inline y recursos):**

| Capa | Dependencia activa y ubicación | Implicación para una retirada futura |
|---|---|---|
| Geometría y arte procedural | Script 9 exporta `DD_DICE_GEOMETRY` (`m`, `top`, `draw`) para D4/D6/D8/D10/D12/D20; script 14 usa esa geometría para el dado en vuelo y script 32 vuelve a dibujarla en la colección. | No hay una malla/imagen externa que retirar: el cuerpo y las caras se generan por código. Desconectar también el dibujo de la tienda. |
| Mecánica del dado | Script 14 exporta `DD_DICE` (`catalog`, `runes`, `prime`, `d`, `save`, `offers`, `reset`, `cancelAim`, `update`, `draw`, `radius`, `equip`). Mantiene el proyectil, carga, rebotes, resolución, recuperación, runas y seis dados equipables. | Es un arma/ataque todavía ejecutable y aplica daño; no es un módulo muerto ni puede borrarse en solitario. |
| Reglas y recompensas | Script 11 exporta `DD_DICE_RULES.contact/resolve`: contactos, daño de área, fragmentos/cadenas, runas y selección de impactos. El callback `reward(w)` de script 14 llama `confirmed`, incrementa `save.marks`/victorias, cada tres aciertos graba una runa y persiste. | Desconectar mecánica no debe llamar a `reward`, ni convertir marcas en CR/✦ o progreso de campaña. La ruta de campaña no concede marcas. |
| Recetas y resonancia | Script 10 exporta `DD_COMBAT_FEEL` (recetas, `begin/hit/resolve`, combo/intensidad, memoria temporal, `hint` y dibujo de enlaces). Lo usan scripts 6, 11, 12, 13, 14 y la tienda de script 32. | Es mecánica específica del lanzamiento/runa. Su `config`, no obstante, alimenta parámetros de feedback; retirar la API exige separar esos lectores antes. |
| Movimiento/pose del dado | Script 12 exporta `DD_DICE_MOTION` (`gesture`, `body`, `attach`, `hand`, `accents`, `chord`). `DD_DICE.draw` la consulta; script 6 usa `chord` para el texto de receta y script 18 usa `body` para el brazo/torso del protagonista. | La presentación del protagonista tiene una rama condicionada por `window.DD_DICE`; retirar solo script 14 dejaría consumidores y una pose sin contrato definido. |
| Impacto/feedback | Script 13 exporta `DD_DICE_FEEDBACK` (`reset`, `tick`, `impact`, `react`, `poseClock`, `camera`, `draw`, `stats`). Script 6 lo alimenta desde `ddDiceWorld.hit`; script 18 consulta `react/poseClock` al dibujar enemigos y jefes; el master invoca `camera/draw` en su render general. | Aunque hoy sus eventos de impacto provienen del dado, la API de pose/cámara está conectada al render compartido. Separar o conservar explícitamente esa respuesta visual; no borrarla a ciegas con la geometría. |
| Integración con el motor | Script 6 construye `ddDiceWorld`, llama `DD_DICE.update()` desde `ddDiceTick`, reinicia el dado en `rp()`, cancela la puntería al perder foco/salir del control y agrega el dado a la cola de dibujo Y-sort. `ddDiceWorld.hit` aplica daño a enemigos/jefes/generadores y, al matar un boss, llama `Ep(..., "dice")`. | Esta es una ruta de combate real. `Ep` y la emisión canónica de campaña deben seguir siendo independientes del arma; no quitar `Ep`, `lu.applyEnemy/Boss`, pagos, loot, ni el wrapper de campaña al aislar el dado. |
| Callbacks world/engine | `ddDiceWorld` entrega `rand`, `thrown`, `confirmed`, `sound`, `readyTone`, `signal`, `energy`, `cue`, `reach`, `targets`, `tempo`, `push`, `visible`, `accent`, `hit`, `collide` y `blast` a la simulación/reglas. `hit` puentea a las APIs nativas de daño y feedback; `targets/collide/visible/push` usan actores y geometría del master. | Esas fronteras son el inventario de callbacks que hay que desenchufar; no reemplazar el solver ni mutar la lógica de combate de acción durante esta retirada. |
| Recompensas de run | Script 6 llama `DD_DICE.offers()` para el selector de runas y aplica la elección a `d.runes`. Las elecciones `weapon/variant` de botín también usan `ddEtching`; los pickups `turret/companion` y `tp()` pueden llamar `prime()`. | Hay dependencias indirectas fuera de la tienda: oferta/elección, loot y pickups. Revisarlas antes de quitar `prime/offers`. |
| Render del personaje | Script 18 elige pose/gesto del dado si `DD_DICE` está presente y el Hub no controla al jugador; el renderer de enemigos/jefes consulta `DD_DICE_FEEDBACK`. | La rama alternativa de arma de fuego condicionada a `!window.DD_DICE` no demuestra por sí sola una ruta de ataque completa; no asumir que basta con ocultar el dado para obtener combate de acción validado. |
| Estaciones, diálogo y UI | Script 17: descripción de aspecto `Gunslinger`; script 22: estación `armory` rotulada `Dados`; script 29: `prepare` consulta `catalog/d` y voces de la Armera mencionan el dado; `armory` abre `DD_UI.openShop()`. Script 32 crea `DICE VAULT`/`dd-shop-modal`, catálogo y canvas, HUD `dd-hud-weapon-name`, texto de runas y ayuda de controles. | Cambiar/eliminar todas esas superficies de forma coordinada. La estación, geometría del Hub y propietario `DD_HUB` son independientes y se conservan. |
| Guardado heredado | `DD_DICE` lee/escribe `dd.dice.v1` con marcas, dado equipado y edición grabada. Script 32 incluye la clave en `STORAGE.PERMANENT` para el borrado explícito confirmado. | Preservar los datos reales; no migrar, resetear, sobrescribir ni quitar la clave de la lista de borrado explícito en esta fase. |
| Recursos | Script 4 contiene 161 claves `__HD_DATA` con WebP embebidos; el manifiesto de script 16 declara 277 recursos registrados. El barrido de IDs, nombres y rutas no encontró un recurso dedicado `dice/dado/die`. El dado se dibuja proceduralmente y sus tonos se sintetizan con `di()`; no se identificó archivo de audio propio. | No hay un archivo de malla/textura/sonido exclusivo del dado identificable en este checkout. `hud_skill_bomb` y el fallback `pickups/pickup_bomb_00.png` son iconografía genérica de habilidad/bomba, aunque el HUD la rotula «Sobrecargar dado»; conservarla hasta decidir su uso de acción. Mantener sprites/armas/props y el manifiesto compartido. |
| Fuentes inline | Las cabeceras `INLINED FROM src/dd_dice_*.js` son comentarios de procedencia; no hay `src/` ni archivos fuente separados en el checkout. | La futura retirada se haría sobre los scripts inline; no hay un paquete independiente que se pueda desinstalar aquí. |

**Exports y frontera de callbacks (referencia para no omitir consumidores):** `DD_COMBAT_FEEL`: `retained`, `seconds`, `hint`, `config`, `draw`, `modifier`, `reset`, `tick`, `begin`, `hit`, `resolve`, `intensity`, `combo`; `DD_DICE_RULES`: `contact`, `resolve`; `DD_DICE_MOTION`: `gesture`, `body`, `attach`, `hand`, `accents`, `chord`; `DD_DICE_FEEDBACK`: `stats`, `reset`, `tick`, `impact`, `react`, `poseClock`, `camera`, `draw`. `observeNative/inspect` de `DD_COMBAT_FEEL` dependen de la rama de debug. Esto complementa la lista de callbacks `ddDiceWorld` de la tabla y cubre consumidores visuales además del módulo 14.

**Controles: verificación de la discrepancia preliminar.** La ayuda de script 32 anuncia Q/LB para sobrecargar y Shift/RB para boost; el teclado `KeyQ` llama `tp()`, mientras el botón de mando 4/LB pasa por `Bu("bomb")` y este llama a `tp()`. `tp()` consume una carga `Tr` y ejecuta `DD_DICE.prime()`. `KeyZ` y botón 3/Y llaman a `Kh()` (inspeccionar cara); Shift y botón 5/RB conservan la ruta de boost. Ratón y RT alimentan el control de apuntar/cargar/lanzar. **No se confirma un desacuerdo funcional entre LB y la ayuda**: la diferencia estaba en el helper intermedio `Bu`. Sí existe una dependencia semántica que habrá que redefinir para acción: la acción rotulada «bomba» actualmente sobrecarga el dado. Esta conclusión es estática; no es prueba de input en navegador.

**Propuesta de retirada por fases — solo propuesta, no aplicada:**

1. **Cerrar el contrato de acción antes de tocar el runtime:** decidir qué acción/consumible de combate sustituye la sobrecarga `Q/LB` y cómo se presenta el arsenal. No borrar ni reapropiar controles a ciegas. Mantener espada/pistolas, daño nativo, esquiva/roll, movilidad, cámara, colisiones y el loop de combate fuera de esta tarea.
2. **Desacoplar por propietarios:** separar el tick/input/render del dado y sus callbacks `ddDiceWorld`; mantener `Ep`/`na`, pagos/loot y `DD_HUB.recordCampaignEvent()` neutrales al arma. Auditar `DD_DICE_FEEDBACK` y extraer primero cualquier feedback genérico que se quiera conservar; separar constantes de `DD_COMBAT_FEEL.config` consumidas por ese feedback.
3. **Actualizar superficies sin cambiar el Hub:** sustituir la tienda/estación y el texto de preparación por una interfaz de arsenal de acción aprobada; retirar los anuncios de runas/dados del HUD/ayuda, manteniendo layout, economía CR/✦ y APIs de campaña/refugio.
4. **Preservar recursos/guardados:** no borrar `dd.dice.v1`, no migrarlo ni escribirlo desde la campaña. Mantener la clave en el flujo de borrado explícito confirmado. Conservar recursos compartidos y el icono de bomba mientras su reemplazo de acción no esté acordado.
5. **Gate futuro, no ejecutado aquí:** solo después de eliminar todas las referencias directas e indirectas, validar el combate de acción con motor y navegador reales, teclado/mando, muerte/campaña, compras/guardados y feedback visual. Hasta entonces no retirar módulos ni afirmar equivalencia o validación integral.

**Límite actual:** este inventario confirma consumidores estáticos y una propuesta de separación; no se retiró nada, no se cambiaron los controles ni se verificó el juego con `DD_DICE` desconectado.

**Mapa canónico conectado en D.1:**

| ID master leído del objeto de jefe | Evento emitido a `DD_HUB.recordCampaignEvent()` |
|---|---|
| `anden` | `resident_clear_c1` |
| `magneta` | `resident_clear_c2` |
| `bufe` | `resident_clear_c3` |
| `cajero` | `resident_clear_c4` |
| `pogo` | `resident_clear_c5` |
| `oficiante` | `resident_clear_c6` |
| `matarife` | `resident_clear_c7` |
| `imitador` | `resident_clear_c8` |
| `traidor` | `resident_clear_c9` |
| `nucleo` con `type === "boss"` y `final === true` | `final_core_clear` |
| `type === "boss"` y `secretBoss === true` | `secret_architect_clear` |

El evento solo se emite después de que el wrapper master `Ep(e)` acepte la muerte: la ruta nativa aceptada devuelve `undefined`, mientras que el guard de arte de combate devuelve `false` para una entidad ya registrada; D.1 corta en ese caso antes del evento o del routing de jefe. `DD_HUB.recordCampaignEvent(id, entity, accepted)` exige la identidad canónica correspondiente y `accepted === true`. No se usa el piso, el círculo ni el nombre visible para construir un ID.

**Aislamiento alcanzado en esta tarea:** D.1 solo consulta identidad (`resident`, `final`, `secretBoss`) y emite el hecho canónico; no consulta `DD_DICE`, `dd.dice.v1`, marcas, reglas, callbacks, CR ni loot. D.2 añade el journal durable y mantiene la secuencia/idempotencia de residentes, el unlock derivado del prefijo consecutivo, el requisito del Traidor para Núcleo y del Núcleo para Arquitecto. La recuperación solo confirma un evento al releer el milestone persistido y limpia el journal después; un fallo persistente del guardado principal mantiene el evento pendiente y no crea unlock falso. Si ni siquiera se puede escribir el journal, el respaldo es únicamente la cola en memoria de la página abierta. El cuerpo de `na(e)`, los pagos CR y el camino Qh/loot siguen sin modificaciones. El runtime y las interfaces legacy de dados siguen activos; no se retiró nada ni se probó combate con esos módulos eliminados.

---

## 2. Controles

Esta tabla fija el contrato de controles objetivo de acción; no describe la ayuda legacy de dados que todavía muestra el juego. En el runtime actual, Q/LB sobrecarga el dado y Z/Y inspecciona la cara (mapeo verificado en §1.1); esos bindings deberán redefinirse junto con la interfaz de acción antes de retirar los módulos. No se cambian aquí controles ni parámetros del master, ni se importan asignaciones o física de devidead.

| Contexto | Teclado/ratón master | Mando master |
|---|---|---|
| Mover | WASD o flechas | Stick izquierdo |
| Apuntar / disparar | Ratón para apuntar; clic de disparo master | Stick derecho para apuntar; RT disparar |
| Esquiva/roll de combate | `Space`; configurable a `V` o `AltLeft` | B |
| Bomba / boost | Q / Shift | LB / RB |
| Interactuar / aceptar | E o Enter; clic donde lo permita el UI master | A |
| Cambiar arma | Z | Y |
| Inventario/tienda y mapa | I / M según el estado de UI master | View |
| Pausa / volver | Esc | Start; B vuelve en submenús |
| Navegación de selector/tablón | Flechas, Enter/E y Esc | Cruceta o stick; A selecciona, B vuelve |
| Práctica dentro del Refugio | Space activa el **dash de práctica**; E/Enter interactúa | El botón de dash/práctica ya cableado por el Hub; A interactúa, B vuelve |

**Separación obligatoria:** en el Refugio, Space usa únicamente `DD_HUB_RANGE` y su feedback de práctica; no consume cargas ni llama al roll de combate. En partida, la esquiva sigue siendo el roll master (`0,32 s`, cooldown `0,9 s`, i-frames `0,2 s`). No se cambia a dash devidead (`0,17 s / 820 u/s`, o embestida `0,2 s / 900 u/s`). Ningún botón de selector/tablón se apropia de Q, Shift, E, Z, I/M, Esc ni los botones del mando del master.

---

## 3. Máquina de estados del jugador

Es un modelo de transición para especificar el comportamiento; **no** se añade una segunda FSM que compita con `DD_BOOT` o con el estado del motor.

```mermaid
stateDiagram-v2
  [*] --> Menu
  Menu --> Opening: Nueva partida
  Opening --> Refuge: intro + descenso DD_OPENING
  Menu --> Refuge: Continuar
  Refuge --> Selector: estación prepare
  Selector --> Selector: inválido / bloqueado
  Selector --> DescentCine: válido + confirmar en descent
  DescentCine --> Run: callback y startRunAt aceptados
  DescentCine --> Refuge: cancelación/fallo antes del arranque
  Run --> Boss: sala de Residente
  Boss --> Run: derrotado, queda campaña
  Run --> MilestoneChoice: beacon en hito permitido
  MilestoneChoice --> Run: Continuar campaña
  MilestoneChoice --> Refuge: Volver al Refugio (opcional)
  Refuge --> Run: reanudar incursión suspendida
  Run --> Results: muerte, rendición o fin de campaña
  Results --> Refuge: retorno solo si lo habilita el hito
  Results --> Menu: salida de resultados master
```

| Estado local del protagonista | Dueño y entrada | Salida / invariantes |
|---|---|---|
| `HUB_IDLE` / `HUB_WALK` | `DD_HUB` | Movimiento del Refugio, su geometría y `walkable` master; el motor de run queda pausado. |
| `HUB_PRACTICE_DASH` | `DD_HUB_RANGE` | Práctica aislada, telemetría propia; no altera vidas, roll, consumibles ni hitos de combate. |
| `HUB_INTERACT` / `HUB_MODAL` | `DD_HUB.triggerStation` y `DD_UI` | Cierra o devuelve al Hub; ninguna apertura de modal inicia run. |
| `RUN_IDLE` / `RUN_MOVE` / `RUN_FIRE` | Motor master | Conserva el controlador y física existentes; apuntado y disparo simultáneos como hoy. |
| `RUN_ROLL` | Roll master (`ye.rollT`, etc.) | Conserva duración, cooldown, invulnerabilidad y configuración de tecla. |
| `RUN_HURT` / `RUN_DEAD` / `RESULTS` | Motor master + `DD_UI` | Muerte/cierre usa la ruta única de fin de run; no se simula mediante estados de devidead. |
| `BOSS_TELEGRAPH` / `BOSS_ATTACK` / `BOSS_EXPOSED` | Combate master | Subfases del Residente; nunca sustituyen el estado/colisión del motor. Toda amenaza nueva tiene aviso y una respuesta de esquiva/posicionamiento. |
| `MILESTONE_CHOICE` | `DD_UI` presenta; `DD_HUB` autoriza | Puede continuar o regresar solo si existe un hito de extracción vigente. Cancelar equivale a continuar. |

**Regla de pausa:** `DD_HUB.enter()` congela la run existente mediante el puente master. Si se vuelve al Refugio desde un hito intermedio, la propuesta es conservar la run suspendida; `Continuar campaña` la reanuda sin llamar a `rp()` ni resetearla. Empezar desde otro círculo mientras haya una run suspendida requiere confirmación explícita de descarte.

---

## 4. Flujo HUB → selector → validación → cinemática → partida

### Inicio y selección

1. **Nueva partida:** `DD_UI.doNewGame()` → `DD_OPENING.playIntro()` → `DD_OPENING.playDescent()` → `arriveAtRefuge(true)` → `DD_HUB.enter()`. Esta es la única intro automática. `Continuar` entra al Refugio sin repetir intro.
2. En el acceso master, `prepare` abre el selector/tablón; `descent` confirma la selección. Los 10 círculos se pintan con estado abierto/bloqueado, Residentes derrotados, requisito concreto, progreso de campaña y Núcleo Final. El índice de motor `0` siempre es la campaña desde Limbo.
3. `DD_UI` pide `DD_HUB.canEnterCircle(idx)` y `DD_HUB.missingRequirement(idx)`. El UI no activa `__DD_BRIDGE.startRun()` directamente.
4. **Validación fail-closed:** `idx` debe ser entero 0–9; Hub activo; índice desbloqueado; Residente anterior registrado cuando corresponda; sin transición/cinemática/raid/modal bloqueante; y no puede existir una selección obsoleta. `idx=0` es válido sin historial. El índice final `9` requiere haber derrotado al Traidor (círculo IX). Los tres Sellos son requisito de la Cabina oculta/Arquitecto, no del acceso normal al Núcleo.
5. Solo tras validar, cerrar el modal y llamar a `DD_CINE.playCircleDescent(idx, callback)`. Saltar la cinemática ejecuta el mismo callback; una cancelación o excepción no debe arrancar la partida.
6. Dentro del callback, validar **otra vez** y llamar al método nuevo del puente `startRunAt(idx)`. No mutar `Wo`, `Ot.floor` ni `DMO_FLOOR` desde `DD_UI`.
7. Contexto inicial master propuesto: círculo `0..8` empieza en sala `11*idx+1`; índice `9` empieza en sala `100`/Núcleo. El contexto se consume dentro del reset nativo (`rp(startContext)` o equivalente) antes de generar la primera sala. El puente sincroniza `Wo`, `Ot.floor`, `Ot.key` y `DDM_FLOOR`; no hay salto de sala a mitad de una run.
8. Si el motor rechaza el arranque, liberar `busy`, devolver al Refugio y conservar selección/progreso; no pagar ni registrar hito. Un índice inválido jamás llega a `DD_CINE` ni a `rp()`.

### Desbloqueos

- `unlockedCircles` arranca en `[0]` en el **nuevo registro de campaña**.
- Tras derrotar al Residente del círculo `0..8`, registrar su ID una vez y abrir el siguiente círculo `1..9` respectivamente. Mapeo por ID master, no por posición recibida del UI: `0 Limbo/Andén (anden)`, `1 Lujuria/Magneta (magneta)`, `2 Gula/Bufé (bufe)`, `3 Avaricia/Cajero (cajero)`, `4 Ira/Pogo (pogo)`, `5 Herejía/Oficiante (oficiante)`, `6 Violencia/Matarife (matarife)`, `7 Fraude/Imitador (imitador)`, `8 Traición/Traidor (traidor)`; los tags source `resident_clear_c1..c9` corresponden a esos nueve índices en ese orden.
- Núcleo Final = índice `9`; su requisito normal es el Traidor del círculo IX. El ID master del jefe final `nucleo` es la autoridad; el alias source `nucleo_final` para los Ecos se normaliza a ese ID, sin crear un undécimo Residente ni una segunda entrada. Una vez completado puede mostrarse como `COMPLETADO / REPETIR`, con claims de recompensa cerrados.
- El Arquitecto es un reto secreto separado que usa el `secretRoute` master y los tres Sellos; nunca se convierte en un círculo de campaña ni se desbloquea al pulsar una celda bloqueada.
- No se usa `sessionMaxUnlockedFloor` como atajo que salte la progresión master. La autoridad de acceso es el registro master adaptado y su cadena de eventos.

### Retorno opcional

Después de un Residente de campaña, del Núcleo o del Arquitecto se puede ofrecer un beacon/modal `Continuar campaña / Volver al Refugio`. El retorno no se presenta en salas corrientes, derrotas normales ni por una tecla global. `DD_HUB.returnToHubFromMilestone(id)` comprueba que el ID esté en una lista blanca, registra el evento antes de ofrecerlo y congela la run. Si se elige continuar, se reanuda el motor en el mismo punto; no se vuelve a conceder la recompensa del Residente. En el fin de campaña, el resultado/victoria master conserva prioridad y el retorno se ofrece como acción secundaria.

---

## 5. Matriz de recuperación de v8.8

| Componente fuente | Recuperar/adaptar | No trasladar |
|---|---|---|
| Selector y requisitos | 10 entradas, estado bloqueado/abierto, residente previo y Núcleo con requisito explícito; protección en API y en UI. | `startCampaignFromHub` v8.8 sin volver a validar en el motor; saltos por `sessionMaxUnlockedFloor`. |
| Campaña/HUB | Milestones, redada, progress board y salida opcional después de victorias concretas, sobre `DD_HUB` master. | `dmo_hub_v1`, doble HUB, elevador alternativo como segundo sistema o guardado importado. |
| Pactos/rutas/frecuencias | Las 4+4+6 reglas y claims exactos del §7, conectados a hechos/eventos master. | `DMO_PROG`, sus wrappers `rp/fp/vg`, timer de 600 ms, hotkey J y acceso directo a globals minificados. |
| Sellos/Arquitecto | Tres condiciones y route secreta descritas en §7; leer/llamar el `secretRoute` V32 que ya posee el master. | Segundo estado paralelo de Sellos, otra puerta o duplicación del jefe secreto. |
| Relato | Diálogos, rumores, flags, confidencias, notas de sala, ecos y los 12 planos identificados de `intro_turno_001`; IDs separados de los personajes master. | Fusión de Tempo/Virgilio, Bartender/Caronte Jr. o Armera/Mudo sin evidencia; autoejecutar la intro v8.8. |
| Assets | Los 50 IDs de `integrated_assets_v7` y dos frames HD exclusivos de Fusión Cósmica, §9. | Reemplazo masivo de `DD_ASSETS`, bajar calidad o importar los otros 50 registros V5 sin necesidad aprobada. |

**Persistencia (aditiva, no migratoria):** `DD_HUB` posee la clave versionada `dd_campaign_progress_v1` con círculos, Residentes, milestones, claims únicos, frecuencias, tesoros visitados por círculo, ecos, confidencias, flags narrativos y `lastCircleSelected`. Las selecciones Pacto/Ruta, sellado y progreso por planta permanecen en memoria de sesión/run. `dd_save_v1`, `dmo_floor_v32`, `dd_refuge_record_v1`, `dmodisco_currency_v1`, `dd.dice.v1`, historial/achievements y `dmo_secret_route_v32` conservan su dueño/formato por compatibilidad; `dd.dice.v1` permanece solo como save heredado y no es fuente de progresión nueva. La clave de campaña se añadió a `DD_UI.STORAGE.PERMANENT` para borrado solo mediante la confirmación existente.

No leer, importar, sobrescribir ni borrar automáticamente `dmo_progression_v87`, `dmo_progression_v87_session`, `dmo_hub_v1` ni las estructuras v8.8. Una migración futura sería una tarea opcional y autorización independiente. Claves versionadas desconocidas se preservan intactas y quedan en modo solo lectura; no se sanea escribiendo encima.

### 5.1 Matriz narrativa v8.8: ramas, flags, rumores y escenas

El módulo narrativo fuente define que sus flags de «visto» no conceden hitos ni recompensas. Se conserva esa separación: cada opción narrativa puede guardar un flag, pero nunca paga CR/✦ ni desbloquea un círculo por sí sola. El registro source acepta flags únicos de hasta 40 caracteres (`[a-z0-9_:-]`) y máximo 32; la adaptación valida IDs de forma equivalente y usa el owner persistente de campaña/HUB.

| Speaker/source ID | Acceso en el único Refugio master | Ramas y condiciones que se conservan |
|---|---|---|
| `virgilio` / **VIRGILIO** | En la estación `dj`, como perfil/archivo separado de `TEMPO`; el jugador elige explícitamente el registro, no se sustituye la conversación master. | Primera visita sin Residentes: bienvenida, origen y opciones de “¿Dónde estoy?”, “¿Quién firma esto?” o bajar; las opciones registran `virgilio_first`. Sin Residentes, consejos sobre Andén/Arsenal. Tras cada Residente: reacción una vez por ID (`virgilio_react_<residentId>`); prioridad de texto: Arquitecto, Núcleo completado, Traidor, Andén, Cajero, Imitador y reacción general. La reacción de Andén cambia si la redada ya está registrada. `convVirgilioNext` explica el siguiente círculo o cierra la ruta después del Núcleo. |
| `caronte` / **CARONTE JR.** | Rumores/archivo verbal en `bar`/`ledger`, bajo un botón distinto de la interacción con el Bartender master. | Rumor del próximo círculo (dos variantes por círculo); apuestas cambian con el número de Residentes. “Tu padre” registra `caronte_father`; tras vencer al Cajero aparece “¿Cobró?” y registra `caronte_cobro`; tras el Imitador y antes del Traidor aparece “El trazo de la firma” (`caronte_trazo`). Hay líneas especiales al vencer Traidor o Núcleo. |
| `mudo` / **MUDO** | Entrada de archivo en estación `armory`/`ledger`, independiente del taller/Armera master; “Abrir arsenal” invoca la armería master existente. | Primera charla registra `mudo_first` y explica ✦ como moneda permanente. Después, prioridad de comentario: Arquitecto vencido, Traidor vencido, línea de redada aún no vista (`mudo_torretas`), ≥150 ✦, arma equipada o silencio. Nunca duplica la transacción de la armería. |
| `cliente000` / **CLIENTE 000** | Props/estación master existente `keepsake`/sofá; sin estación o Hub nuevos. | Se hace visible tras el intro master y antes del Traidor. Antes de Residentes: `c000_intro`; tras Andén: `c000_c1`; ramas adicionales después de Cajero e Imitador. Tras Traidor deja de ser NPC y se lee la tarjeta “TURNO 000”; esa opción registra `c000_card_read`. No se reutiliza su ID para Virgilio ni para el protagonista. |
| `arcade` / **TERMINAL** | `ledger`/`gallery` existentes. | Archivo de puntuación, Residentes eliminados fuera de cartel, notas de sala cruzadas y accesos a replay. Es una lectura de registros; no altera historial ni run. |
| `hub_ambient_dancer_*` | Líneas ambientales asociadas al decorado V5 si existe; en ausencia de prop se muestran como rumor/archivo ambiental, sin crear estaciones/colliders. | Cuatro perfiles (`nw`, `ne`, `sw`, `clubber_bar`) tienen tres tiers: sin clears, ≥1 Residente, ≥5 Residentes. La línea del clubber-bar usa override tras la redada y tras derrotar al Cajero. Mantener selección/rotación de líneas y cooldown, sin guardar recompensa. |

**Flags narrativos exactos del source:** `virgilio_first`; `virgilio_react_<id>` por último Residente; `caronte_father`, `caronte_cobro`, `caronte_trazo`; `mudo_first`, `mudo_torretas`; `c000_intro`, `c000_c1`, `c000_card_read`; booleano `introSeen`. En el nuevo juego, `DD_OPENING` completada/saltada marca el equivalente funcional `openingSeen` para habilitar Cliente 000; no marca como visto el replay v8.8 `intro_turno_001`. Los IDs originales del master (`TEMPO`, Bartender, Armera) continúan con su estado `DD_REFUGE_RECORD`; no se mezclan sus contadores con las voces/carpetas v8.8.

**Doble intro y planos preservados:**

- `DD_OPENING.playIntro()` + `playDescent()` es la única introducción que se ejecuta automáticamente al elegir Nueva partida. Continuar no la repite.
- El antiguo `DD_CINE.playIntro()` del master queda disponible únicamente como replay. Su callback actual entra al Hub; el modo replay futuro debe neutralizar ese efecto lateral para no iniciar/transicionar una partida al terminar la reproducción.
- Se conserva `CINE_SCENES.intro_turno_001` de v8.8 como archivo/replay manual, nunca como autostart. Su secuencia identificada es: `1.1_portada`, `1.2_pista`, `1.3_barra`, `2.1_averia`, `2.2_llamada`, `2.3_tarjeta`, `2.4_firma`, `3.1_reaccion`, `3.2_grietas`, `3.3_acerca`, `4_caida`, `5_llegada`. No se borra la escena ni se la confunde con la intro master. El replay se adapta a la cinemática master y no concede flags/recompensas por verla.

**Rumores íntegros recuperados** (se escoge una de las dos variantes del círculo siguiente; diálogo informativo, no recompensa):

| Círculo | Variante A | Variante B |
|---|---|---|
| Limbo / Andén | “Dicen que el Portero cuenta hasta diez y luego ya no cuenta: cobra.” | “Mentira lo de ayer: Andén no cuenta hasta diez. Cuenta hasta que te paras.” |
| Lujuria / Magneta | “Magneta no persigue: invita. Y los que aceptan corren más que tú.” | “Lo de la invitación es cuento. Sus invitados ya estaban allí cuando abrió.” |
| Gula / Bufé | “En Gula sirven de todo y nadie termina el plato. Bufé se lo come por ti.” | “Bufé no come. Guarda. Lo que no quemas hoy lo encuentras mañana en la pista.” |
| Avaricia / Cajero | “El Cajero paga a sus esbirros con tu cambio. Por eso vale la pena tumbarlos.” | “Del Cajero se dice que firmó algo con mi padre. Yo no he visto el papel.” |
| Ira / Pogo | “El Pogo abre la pista a cabezazos. Lo del escenario que cambia es verdad.” | “Dicen que el Pogo fue cliente antes que residente. Como todos, supongo.” |
| Herejía / Oficiante | “El Oficiante no muere mientras los acólitos canten. Es liturgia, no truco.” | “Lo de la Catedral era un templo de verdad. El órgano sigue siendo el mismo.” |
| Violencia / Matarife | “El Matarife despieza el set en orden: primero el espacio, luego a ti.” | “Lo llaman Matarife porque se lo ganó. Nadie me ha contado con qué.” |
| Fraude / Imitador | “El Imitador se parece a ti cuando apuntas. No le mires: mira su barra.” | “Alguien juró que el Imitador no copia a nadie: copia la invitación.” |
| Traición / Traidor | “Arriba del todo hay hielo y silencio. El Traidor firma allí sus cosas.” | “Del Traidor no se habla en la barra. Esa ronda la pago yo.” |
| Núcleo | “El Núcleo no tiene residente: tiene canción. La última, dicen.” | “Quien apaga la última canción no sube. Se queda a pinchar. Eso cuentan.” |

**Notas de sala fuente, archivadas al cruzar esas salas, visibles en terminal cuando se han alcanzado:** sala 1, “Te guardaron sitio. Eso debería preocuparte más que el portero.”; 19, “PREFERENCIA REGISTRADA ANTES DE ENTRAR. Alguien conocía tus pasos.”; 41, “RECIBO VIP: deuda, una actuación. Garante, firma oculta. Comprar era opcional.”; 55, “Has afinado la pista para alguien que no eres tú.”; 66, “La cabina también debe obedecer. Yo callé esa cláusula.”; 77, “Ya saben cómo bailas. Lo has enseñado tú.”; 88, “Conozco ese trazo. Ojalá no.”; 99, “EL TRAIDOR FIRMÓ TU INVITACIÓN PARA QUE PAGARAS SU ACCESO AL NÚCLEO.” No conceden CR, tokens ni hitos.

**Tiers ambientales fuente** (solo trasfondo; conservar sin unificar NPCs):

| Perfil | Sin Residentes | ≥1 Residente | ≥5 Residentes / override |
|---|---|---|---|
| `hub_ambient_dancer_nw` | “No mires al ascensor. Trae mala suerte… y luego te traes tú.” | “¿Tú eres el del Portero? Baila más cerca, que a ti no te disparan.” | “Aquí abajo ya nadie sube. Tú eres el único que baja y vuelve.” |
| `hub_ambient_dancer_ne` | “Esta canción lleva sonando desde antes de que yo entrara. No me quejo.” | “Antes había cola para subir. Ya no sube nadie. Mejor pista para todos.” | “Dicen que cuando apagues la última canción nos dejarán salir. Yo me quedo.” |
| `hub_ambient_dancer_sw` | “Si Virgilio deja de pinchar, no respires: es que algo viene por el montacargas.” | “El de la barra apuesta contra ti. No te lo tomes a mal, apuesta contra todos.” | “El del sofá no baila nunca. Ni cuando hay redada. Ni cuando no.” |
| `hub_ambient_clubber_bar` | “Pide lo de siempre: hielo seco y cero preguntas.” | Override tras redada: “La noche del montacargas te vi desde debajo de la mesa. Gracias, supongo.” | Override al derrotar al Cajero: “Caronte padre servía mejor. Pero no volvió, así que… salud.” |

En la adaptación, todas las frases se pasan por el render seguro de `DD_UI` (texto/DOM controlado); las etiquetas v8.8 no se inyectan sin sanear. El replay/manual y los flags «visto» nunca usan `NARR_onRunStart` para arrancar una segunda intro.

---

## 6. Matriz de integración de devidead

> **REVOCADO PARCIALMENTE — 2026-12-10, FASE 02 (corrección de alcance).**
> La instrucción vigente del usuario es **recuperar la jugabilidad de DEVICDEAD**, no
> meramente su vocabulario de patrones. Por tanto quedan **sin efecto** las
> exclusiones de esta tabla que prohibían portar:
> - «armas, balística, escalado de daño» (`no importar armas, balística, escalado de daño`),
> - «velocidades/tiempos de dash (`820 u/s`, `900 u/s`)» al protagonista,
> - «invulnerabilidad distinta de los i-frames master».
>
> Lo que **sigue vigente**: no reemplazar los diez Residentes ni sus IDs, vida,
> velocidad y secuencia `Ao`; no duplicar escudos, adds, daño ni oleadas por un
> wrapper externo; no introducir colisiones de suelo/cámara nuevas; todo ataque
> enemigo debe seguir avisando antes de dañar. La transferencia efectiva y su
> matriz están en `DEADBEAT_DISCO_FASE_02_TRANSFERENCIA_DEVICDEAD.md`.

Devidead aporta **vocabulario de diseño de patrones**, no un juego paralelo. El master sigue decidiendo IA, tiempo, impactos, colisiones, cámara, armas, vida, dificultad, entradas y guardados.

| Aporte observado en devidead | Uso permitido en el master | Exclusión explícita |
|---|---|---|
| Arquetipos perseguidor, tirador, tanque, orbitador y pausa/recuperación | Repartir funciones a adds ya definidos por Residentes, sin cambiar sus cantidades ni sus reglas de escudo. | No reemplazar los diez Residentes, sus IDs, vida, velocidad ni secuencia `Ao`. |
| Proyectiles con intención/objetivo | Telegráficos que apuntan a la última posición, con aviso, hueco y ventana de exposición; usar spawners y bullets master. | No importar armas, balística, escalado de daño ni loop de proyectiles devidead. |
| Rayo/barrido y área marcada | Añadidos acotados a `wh`/`Th`/`Sh` y zonas master; indicadores visibles antes del daño. | No introducir colisiones de suelo/cámara nuevas ni ataques no avisados. |
| Embestida y reposicionamiento/teletransporte | Variantes con carril señalado, punto final seguro y recuperación castigable; solo donde la regla del Residente lo admite. | No portar velocidades/tiempos de dash (`820 u/s`, `900 u/s`) al protagonista o al roll master. |
| Invocaciones/órbitas/espiral | Enriquecer invocaciones, acólitos y fases ya presentes, respetando caps de adds/zonas. | No duplicar escudos, adds, daño o oleadas por un wrapper externo. |
| Ventanas de exposición | Recompensar una esquiva correcta o la limpieza de adds con tiempo de ataque claro, sin cambiar el daño base. | No otorgar invulnerabilidad distinta de los i-frames master ni forzar la esquiva como único input. |

**Contrato de ataque añadido:** aviso visual legible antes del daño, orientación estable durante la advertencia, ruta segura comprobable, ataque dentro de límites de arena, cooldown tras secuencia y ventana de exposición. El patrón se pospone si no hay corredor libre (como hace el master con anillo/espiral). La prueba debe cubrir teclado, mando, velocidad reducida y lectura del aviso; el color no puede ser el único canal.

---

## 7. Tabla exacta de pactos, rutas, frecuencias, ecos, hitos y economía

### 7.1 Pactos (una elección por run)

| ID | Activación / requisitos | Efecto y recompensa | Persistencia / exclusiones |
|---|---|---|---|
| `ninguno` | Valor inicial; se puede elegir en `prepare` antes de bajar. | Sin modificador. | Run; no claim ni pago. |
| `pista_llena` | Se elige antes del descenso; se **sella al pisar la primera sala**. | Al sellarse pierde 1 ♥ si tiene más de 1 (mínimo 1). Cada aumento de salas aseguradas concede `+12 CR` por sala. Al primer Residente derrotado de esa run concede `+4 ✦`. | Selección/sellado de sesión; pagos de sala dentro de esa run; el evento de primer Residente es una sola vez por run. |
| `caja` | Se elige antes del descenso; se sella al entrar en la primera sala. | Al inicio intenta `+1 bomba` (si el saldo aún está bajo el tope master) y `+1 boost` (bajo tope). Rutas/frecuencias pagan la mitad de CR con `floor(n/2)` y no conceden ✦. | Run. Los premios a consumibles no rebasan el máximo; no toca Fichas de Neón ni marcas legacy de dados. |
| `eco` | Se elige antes del descenso; se sella al entrar en la primera sala. | Pistas completas y guía de ruta. `+2 ✦` por cada frecuencia única completada. `+10 CR` en la primera visita a Tienda y en la primera visita a Tesoro de cada planta. Sin recurso de combate inicial. | Run + registro único persistente de frecuencia; shop/treasure llevan un claim por tipo/planta. |

### 7.2 Rutas (se escoge una por planta)

| ID | Condición exacta | Pago | Cadencia y fallo |
|---|---|---:|---|
| `libre` | Ninguna meta. | — | Selección por planta; no claim de ruta. |
| `directa` | Derrotar al Residente sin haber visitado Tesoro en esa planta. | `+30 CR` | Una vez por planta/run. Visitar Tesoro marca la ruta rota; no quita CR base ni penaliza la run, solo se pierde este pago. |
| `tesoro` | Visitar Tesoro antes de cerrar la planta con el Residente. | `+20 CR` | Una vez por planta/run; seguimiento del orden de salas. |
| `limpieza` | Asegurar todas las salas que no sean Tienda y derrotar al Residente. | `+40 CR` | Una vez por planta/run; una sala sin asegurar invalida solo esta ruta. |

La selección de ruta se fija al entrar en la planta. Cambiarla en `prepare` rige desde la **siguiente** planta; nunca reescribe el objetivo de una planta ya iniciada. El tablón muestra contador/estado y motivo de fallo.

### 7.3 Seis frecuencias secretas (claim único)

| ID / nombre | Condición de desbloqueo | Recompensa fuente | Registro y reglas de pacto |
|---|---|---|---|
| `frec_tesoro` · **CÁMARA HUECA** | Visitar Tesoro en 3 círculos distintos (IDs master distintos, no tres cofres de un mismo círculo). | `+6 ✦` | Se conserva el conjunto de círculos visitados; única. Con `eco`, añade `+2 ✦`. |
| `frec_limpieza` · **PISTA BARRIDA** | Derrotar al Residente cuando todas las salas no-Tienda de esa planta estén aseguradas. | `+45 CR` y `+4 ✦` | Claim único. `caja`: `floor(45/2)=22 CR`, cero ✦. `eco`: conserva CR y suma `+2 ✦`. |
| `frec_sin_rodeos` · **SIN RODEOS** | Derrotar al Residente sin entrar en Tienda ni Tesoro en la planta. | `+1 bomba`, `+1 boost`, `+3 ✦` | Consumibles solo hasta caps master. `caja`: sin ✦; aplica mitad de CR si la recompensa tiene CR (esta frecuencia no lo tiene). `eco`: `+2 ✦`. |
| `frec_personal` · **CONOCES AL PERSONAL** | Interactuar con 4 IDs de estación distintos durante una sola visita al Refugio. Repetir la misma estación no suma. | Desbloquea **CONFIDENCIAS** y `+2 ✦`. | Desbloqueo/recompensa persistentes y únicos. Con `eco`, total fuente+bono `+4 ✦`; con `caja`, no hay ✦. |
| `frec_espejo` · **ECO DEL ESPEJO** | Despertar los 3 Sellos del `secretRoute` master. | `+8 ✦` | Claim único. Con `eco`, `+2 ✦` extra; no vuelve a conceder nada por reabrir la puerta. |
| `frec_firma` · **FIRMA EN LA OSCURIDAD** | Derrotar a un Residente con un Pacto distinto de `ninguno` ya sellado. | `+5 ✦` | Claim único. Se registra qué pacto ganó; `eco` añade el bono solo por frecuencia. |

**Orden de pago previsto:** evaluar condición con el estado master → guardar y verificar intent `pending` → aplicar mediante el propietario nativo con adaptador idempotente y recibo durable → verificar recibo → persistir `completed` → actualizar tablón. Si storage/adaptador no está disponible, no confirmar ni volver a pagar a ciegas; el registro queda recuperable o requiere reconciliación. El protocolo está implementado en A, pero la integración del adaptador real con CR/✦/consumibles sigue pendiente en C; no afirmar que una recompensa productiva ya esté conectada.

### 7.4 Sellos y Cabina oculta

Los Sellos siguen siendo propiedad del `secretRoute` V32 master y se muestran en el tablón como lectura de su estado. Condiciones fuente verificadas:

| Sello | Condición fuente v8.8 | Adaptación segura |
|---|---|---|
| Rave | `De > 0 && Vo >= 3` **o** `we >= 7`. | Mantener ambos caminos; mapearlos a eventos/contadores semánticos master, sin portar variables minificadas ni emitir sello desde UI. |
| Arena | `ae`, **o** `Gr.laserDodges >= 1`, **o** `un.riskTaken >= 1`; también `onArenaInterventionSurvived(...)`. | Un evento de arena válido/esquivado/sobrevivido, deduplicado por el módulo master. |
| Residente | `ra.pagos.length >= 1` **o** `Wo >= 11 && Vo >= 10`. | Reusar el evento de pago/derrota de Residente master o el umbral alternativo de run equivalente; un único `sealResident`. |

Al despertar los tres Sellos, el `secretRoute` actual llama a su `checkUnlock()`/`saveProgress()` y puede abrir la puerta del Arquitecto en el Núcleo después del final master. `frec_espejo` consulta ese estado; no vuelve a guardar ni abrir Sellos por su cuenta.

### 7.5 Ecos (nueve; recordatorio, no moneda)

| ID | Condición fuente | Efecto |
|---|---|---|
| `eco_primer_residente` | 1 Residente derrotado. | Eco encendido, sin CR/✦ adicionales. |
| `eco_tres_residentes` | 3 Residentes derrotados. | Eco encendido, sin pago. |
| `eco_redada` | Invasión `invasion_circle1_echo` registrada. | Eco encendido, sin pago. |
| `eco_mitad` | Desbloqueado índice master `5` (`herejia`, sexto círculo en orden humano). | Eco encendido, sin pago. |
| `eco_nucleo_puerta` | Desbloqueado índice `9` (Núcleo Final). | Eco encendido, sin pago. |
| `eco_nucleo_caido` | Residente `nucleo_final` derrotado. | Eco encendido, sin pago. |
| `eco_espejo` | `secretRoute.unlocked` o los 3 Sellos activos. | Eco encendido, sin pago. |
| `eco_arquitecto` | `secretBossDefeated`. | Eco encendido, sin pago. |
| `eco_confidente` | `frec_personal` obtenida/CONFIDENCIAS desbloqueadas. | Eco encendido, sin pago. |

Los ecos se celebran una vez y se derivan de hechos reales de la campaña. No conceden moneda ni consumibles; no se “bootstrapean” desde un save v8.8 ni desde contadores ajenos.

### 7.6 Milestones, invasión y claims

| Tag | Condición de registro | Pago / consecuencia |
|---|---|---|
| `first_hub_visit` | Primera entrada real a `DD_HUB`. | Registro narrativo, sin moneda. |
| `resident_clear_c1`…`resident_clear_c9` | Caída confirmada de cada Residente master en orden. | Desbloqueo del siguiente índice; no duplica el pago base de cámara/arma que ya hace el master. Se permite beacon opcional de retorno. |
| `final_core_clear` | Derrota del jefe del Núcleo final master. | Campaña principal completa; sin pago duplicado. Beacon opcional sujeto al resultado master. |
| `secret_architect_clear` | Jefe secreto vencido con la ruta/Sellos activos. | Hito opcional de final alternativo; sin pago duplicado. |
| `hub_invasion_repelled` / `invasion_circle1_echo` | Tras derrotar al menos un Residente, Refugio libre durante 12 s, sin modal/transición/raid previa; aviso de 4 s y oleada de 5 asaltantes; resolución a 45 s como máximo. | Si el jugador elimina la oleada: `+60 CR`, `+2 ✦`, una vez. Si la resuelve el sistema de torretas/timeout: se cierra y registra una sola vez, pero **no** paga esos dos saldos. El hecho no se concede solo por activar torretas. |

El tablón conserva además `hintsSeen`, `pactWins`, conteos de rutas/claims y el histórico de tesoros necesarios para sus condiciones. Los resultados de la economía se mantienen separados:

| Saldo | Dueño master | Qué puede recibir | Qué nunca se convierte en |
|---|---|---|---|
| CR de incursión | `Dt.credits` / tienda de campaña | Saldo de run nativo; D.1 no cambia pagos ni loot. | Fichas de Neón o marcas legacy. |
| Fichas de Neón `✦` | `dmodisco_currency_v1` y su contador nativo `se` | Progresión permanente independiente de dados; cualquier premio futuro requiere su propio adaptador aprobado. | CR ni marcas legacy. |
| Marcas/sellos legacy de dados | `DD_DICE`, `dd.dice.v1` | Datos y callbacks del runtime heredado, fuera de la arquitectura objetivo; D.1/D.2 no los consultan ni conceden. | No son `✦`, CR, pactos ni frecuencias de campaña. |

La caja usa `floor(CR/2)` en las recompensas CR de Ruta/Frecuencia y suprime `✦` del sistema v8.8. El eco añade `+2 ✦` solo al claim de una frecuencia. La concesión por consumible respeta el máximo master (fuente v8.8: bombas `<6`, boosts `<4`; se valida contra los caps efectivos del master al implementar).

---

## 8. Propuesta analizada de patrones para los diez Residentes

Se conservan el array master `Ye`, su orden de patrones `Ao`, las reglas de escudo/adds/zonas y los timings de aviso actuales (`fan 0,8 s/5`, `ring 1,05 s/18`, `spiral 1,1 s/20`, `burst 0,82 s/9`, `summon 1,2 s/2`). Las propuestas siguientes son **capas adicionales**, no sustituciones. El motor master limita colisión y daño.

| Residente / regla master | Secuencia master que se conserva | Enriquecimiento inspirado en devidead; aviso, área y respuesta | Exposición y límites |
|---|---|---|---|
| **Andén / El Portero** — acelera; sin adds ni escudo. | `fan → burst → ring`; escalado master. | Añadir un arquetipo perseguidor y una embestida en carril recto hacia la última posición fijada; línea de destino visible antes de salir. Si el jugador se desplaza lateralmente, el Portero termina la carga fuera de eje. | Aviso ≥0,8 s y pausa castigable tras fallo/impacto con pared. Sin invocaciones: respeta “no tiene esbirros”. Roll master puede cruzar el carril con sus i-frames normales. |
| **Magneta / La Anfitriona** — cuatro invitados rápidos mantienen blindaje. | `burst → fan → ring`. | Adds con rol perseguidor/tirador mezclado, sin aumentar cuatro; una línea/proyectil dirigido señala la posición de salida, no sigue al jugador durante todo el aviso. Regla de movimiento diagonal permanece legible. | La limpieza de los cuatro adds abre daño completo según el master. El disparo no se superpone a ciegas con fan/ring; el roll evita el proyectil, pero no elimina el requisito de despejar el escudo. |
| **Bufé / El Anfitrión sin fondo** — anillos dejan fuego; cuatro adds y hasta dos zonas. | `ring → spiral → burst`; fuego cada 6,2 s (máx. 2). | Zonas de fuego estilo área marcada: primero una marca cálida con borde/tiempo visible, luego activación y residuo del anillo. El objetivo es cortar el espacio, no llenarlo; límite conjunto de dos zonas existente. | Mantener pasillo/salida y la regla “no te encierres”; no crear tercera área ni sumar daño al residuo. Ventana para reposicionarse antes del siguiente anillo. |
| **El Cajero** — tres adds blindan y cada uno paga 22 CR. | `ring → fan → spiral`. | Tanque/tiradores de apoyo con los tres adds existentes; un barrido/rayo corto desde la cámara se preanuncia sobre un eje y obliga a moverse en diagonal, reflejando la tensión de pagar/ignorar adds. | Al romper el escudo, exposición y premio de los adds siguen siendo los master (`22 CR` cada uno); el nuevo patrón no paga CR adicional. Sin rayo durante el cierre de ring/spiral si no queda corredor. |
| **El Pogo** — barre y embiste; escenario cambia con salida; cinco adds, escalado. | `burst → fan → spiral`. | Barridos alternos y carga en línea heredada del master, usando la lectura de carril/recuperación de devidead. El cambio de escenario se preavisa y deja ruta caminable; no invocar teletransporte hacia una colisión. | Cada carga deja una ventana de recuperación antes de reiniciar; no encadenar dos amenazas grandes ni elevar el cap de adds/escudo. Roll cruza una carga solo con timing master. |
| **El Oficiante** — dos acólitos; −35 % daño mientras vivan; suelo eléctrico máx. 2. | `summon → ring → spiral`. | Acólitos orbitadores con electricidad telegráfica, y una marca de suelo antes de activarse (cada 6,6 s, máx. 2). El jugador puede esquivar el área o matar acólitos para romper el blindaje. | La ventana completa de daño solo llega al cumplirse la regla master de los acólitos. Las zonas no se solapan sin salida ni tapar el hueco seguro del anillo. |
| **El Matarife** — cinco adds cada 2,6 s, fuego máx. 3, máxima agresividad. | `spiral → burst → fan`. | Secuencia de dos tiempos: barrido con línea de seguridad y, más tarde, embestida señalada; pausa legible tras el ataque. Usa la semántica “primero el espacio, luego a ti” y no añade otra familia de zona. | Con cinco adds y tres zonas, la prioridad es espaciar patrones: bloquear nueva carga/rayo si no existe corredor. Ventana breve de exposición después de la secuencia; no bajar la legibilidad para aumentar dificultad. |
| **El Imitador** — cuatro adds distraen, barra señala al jefe real; escudo/escalado master. | `fan → ring → burst`. | Finta de posición/teletransporte del jefe con destello y destino marcados; copias visuales jamás reciben la barra de vida master. Los proyectiles/órbita de adds no cambian el objetivo verdadero. | Aviso previo y fin de finta con instante de exposición. No teletransportar sobre el jugador ni durante una marca que tape el destino; el patrón no engaña la interfaz de salud. |
| **El Traidor** — embestida, electricidad, tres adds, escalado. | `ring → burst → spiral`. | Feinte + dos carriles de barrido alternos: el primero amenaza y el segundo deja hueco seguro inequívoco. Proyectiles dirigidos terminan en posición previa del jugador; no rastrean hasta el impacto. | Tras esquivar el barrido real, exposición breve para castigar. Mantener límite master de dos zonas eléctricas y tres adds; teletransporte no borra advertencias. |
| **Núcleo Final / La Última Canción** — tres fases, brecha segura, anillos/electricidad y fuego marcado. | `fan → ring → burst → spiral`, fases master intactas. | Reorganizar, no reemplazar: (1) barrido con hueco más proyectil señalado; (2) anillo/electricidad con marcas secuenciadas; (3) sobrecarga/fuego marcado, usando teletransporte solo en transición de fase con aparición anunciada. | Ventana de ataque al final de cada secuencia de fase. Ninguna combinación tapa el hueco seguro master; no sumar peligros simultáneos a los cinco adds, anillos y zonas actuales. Roll conserva sus i-frames y cooldown, no se exige un dash nuevo. |

**Puntos de inserción futuros:** datos master `Ye` y sus `patterns` no se sustituyen; incorporar metadatos aditivos de patrón por Residente en el propietario master, y usar sus helpers de avisos, ejecución de patrón y zonas (`Ao`, `wh`, `Th`, `Sh`/`du`, según el bloque inline inspeccionado). No portar clases, IA, armas ni constantes del HTML devidead.

---

## 9. Mapa de recursos gráficos

### Reconciliación previa obligatoria

- La lista `integrated_assets_v7` declara `47`, pero contiene **50 IDs únicos** (10 escenarios + 10 medallones + 10 HUB + 20 props). Corregir el conteo/manifiesto para derivarlo de IDs únicos; no eliminar tres recursos para cuadrar el número.
- Los 50 WebP nombrados están referenciados en v8.8; el paquete V5 trae 100 registros WebP válidos. Master posee 277 entradas en `DD_ASSETS`; no hay duplicados binarios exactos ni esos IDs en sus scripts actuales. El resto de V5 queda fuera de esta tanda hasta que una necesidad sea aprobada.
- `__HD_DATA`: master 161 claves; v8.8 163, con 161 claves coincidentes en dimensiones. Añadir solamente los dos frames exclusivos indicados abajo, sin sobrescribir ni regenerar el resto en bloque.

### Matriz de los 50 nombres iniciales

| Grupo | IDs (se registran todos con su ID de origen) | Destino propuesto / fallback |
|---|---|---|
| Escenarios (10) | `avaricia_vault_stage`, `fraude_mirror_stage`, `gula_banquet_stage`, `herejia_altar_stage`, `ira_furnace_stage`, `limbo_gate_stage`, `lujuria_boudoir_stage`, `nucleo_cathedral_stage`, `traicion_abyss_stage`, `violencia_biolab_stage` | `DD_WORLD`/ambiente por círculo y los planos de transición `DD_CINE`; se conserva el orden master `limbo → ... → traicion → nucleo`. Si falta un ID, loader/fallback master; no toca colisiones ni cámara. |
| Medallones (10) | `avaricia_floor_medallion`, `fraude_floor_medallion`, `gula_floor_medallion`, `herejia_floor_medallion`, `hub_pista_medallion`, `ira_floor_medallion`, `limbo_floor_medallion`, `nucleo_floor_mandala`, `traicion_floor_medallion`, `violencia_floor_medallion` | `DD_WORLD`/transiciones/locator como decoración. El medallón del Refugio no define una segunda geometría. Fallback a los medallones master. |
| HUB (10) | `hub_abyss_stair_crack`, `hub_arcade_shrine`, `hub_arsenal_shrine`, `hub_bartender_npc`, `hub_bar_shrine`, `hub_dj_shrine`, `hub_hell_elevator`, `hub_seals_shrine`, `hub_vip_booth_ne`, `hub_vip_booth_nw` | Integrar a la composición de `DD_HUB_LAYOUT` y sus estaciones existentes. `hub_hell_elevator` queda registrado/catalogado, pero **no se coloca**: v8.8 lo retira a favor de grieta/escalera y la salida master canónica. NPC art no sustituye a Tempo, Bartender o Armera master. |
| Props de círculo (20) | `avaricia_roulette_prop`, `avaricia_slot_vault`, `fraude_card_table_prop`, `fraude_mirror_prop`, `gula_banquet_table`, `gula_cauldron_prop`, `herejia_pew_prop`, `herejia_reliquary_prop`, `ira_brazier_prop`, `ira_speaker_stack_prop`, `limbo_bench_prop`, `limbo_turnstile_prop`, `lujuria_divan_prop`, `lujuria_table_prop`, `nucleo_console_prop`, `nucleo_pillar_prop`, `traicion_cryopod_prop`, `traicion_ice_spike_prop`, `violencia_biovat_prop`, `violencia_surgical_table_prop` | Decoración/props por bioma en el render master. Colliders/`walkable` siguen siendo los master; cualquier prop añadido empieza no sólido salvo collider master aprobado. |

### Frames HD exclusivos de Fusión Cósmica

| Archivo origen | Dimensiones comprobadas | Destino |
|---|---:|---|
| `bosses/boss_05_fusioncosmica_attack_00.png` | 160×150 | Alias HD del ataque, consultado por el resolver master de sprites de jefe. |
| `bosses/boss_05_fusioncosmica_hit_00.png` | 160×147 | Alias HD de impacto, mismo loader/fallback master. |

La implementación añadirá aliases al `MANIFEST.entries`/`__HD_DATA` y usará `request/get/ensure`, fallback, caché e `integrity` de `DD_ASSETS`. La carga no podrá sobrescribir recursos HD existentes por tandas. Criterio: 50/50 IDs resuelven o caen a fallback; manifiesto informa 50; 2/2 frames exclusivos decodifican; ausencia de recurso no rompe el juego ni su calidad base.

---

## 10. Plan exacto de archivos y funciones

### Alcance de archivos

| Archivo | Plan |
|---|---|
| `DEADBEAT24.html` | Único runtime maestro. A está en script inline 29 (`DD_HUB`); D.1 en script 6 adapta el resultado de `Ep(e)` y comunica estados por `DD_UI.showDialogue`/fallback `Es`. El Hub publica las recuperaciones confirmadas de startup/focus/tick. Script 32 enumera `dd_campaign_progress_v1` y `dd_campaign_death_journal_v1` para el borrado permanente explícito y aporta el diálogo accesible existente. No se alteró el cuerpo nativo de `Ep(e)`/`na(e)`, ni pagos/loot, saldos, combate, cámara o controles; no se retiró código, recurso o save de dados. |
| `docs/DEADBEAT_DISCO_FASE_01_ARQUITECTURA.md` | Este documento de diseño; no contiene runtime. |
| `README.md` | Sin cambios previstos salvo petición/documentación aprobada aparte. |
| Comparativas `/tmp/...` | Solo lectura, nunca copiadas al build, repo o guardados. |
| Nuevos `.js`, CSS externo, datos de save, builder, Vite/TypeScript | Ninguno. |

### Bloques implementables (en este orden)

| Bloque | Script/módulo inline de `DEADBEAT24.html` | Funciones/puntos previstos y propietario |
|---|---|---|
| A — Contrato de campaña | 29 `DD_HUB`; 32 `DD_UI.STORAGE` | Contrato implementado con fixtures aislados. A.3 (estado/visibilidad/recuperación de victorias) **CERRADO**: D.1 no interpreta `.ok` aislado como éxito; los claims de premio siguen fail-closed y sin adaptador de producción por decisión de alcance. No se certifican todavía pagos reales ni recorrido visual de navegador. Incluye lectura/saneado versionado, `canEnterCircle`, `missingRequirement`, `recordCampaignEvent`, `awardOnce`, recuperación de claims y del journal de derrotas, `getCampaignState` y puentes de inicio/retorno fail-closed. El progreso y `dd_campaign_death_journal_v1` viven en `DD_HUB`; `DD_UI.STORAGE.PERMANENT` enumera ambas claves solo para borrado explícito, no para reset de run. |
| B — Arranque validado | 29 `enter`, `exitToRun`, `triggerStation`, `getState`; 6 `rp`, `__DD_BRIDGE.startRun`; 30 `playCircleDescent`; 32 `arriveAtRefuge`, `startRunWithDescent`, `doStartAt` | `prepare` abre el selector; `descent` solicita commit. Añadir `__DD_BRIDGE.startRunAt(idx)` y contexto de arranque consumido por `rp`; segunda validación en callback. Toda ruta de inicio converge en el mismo contrato. |
| C — Board, Pactos/Rutas/secretos | 29 `triggerStation`, `speak`, `getState`; 32 `renderProgression`/modal y API `DD_UI`; puntos de evento master 6 | Renderizar board en estación existente `ledger`/`gallery` y elecciones en `prepare`; track por planta/run; evaluar claims y `secretRoute` con eventos master. Economía futura delegada a `Dt.credits` y al contador nativo Neon; `DD_DICE` y sus marcas quedan excluidos. |
| D.1/D.2 — Clears y progresión | 6 `recordCampaignBossDefeat` sobre `Ep(e)` y tick master; 29 `recordCampaignEvent`, `normalizeCampaignRecord` y journal de derrotas | Completados. El wrapper separa `registered`, `duplicate`, `pending`, `storage_error`, `rejected`/`error` y `recovered`; solo presenta una victoria guardada cuando el Hub confirma journal durable y milestone persistido. La recuperación emitida por startup/focus/tick informa al jugador sin volver a ejecutar pagos ni loot. Verificado con Hub real en fixtures VM aisladas y con el sondeo nativo parcial previo; no es QA de navegador ni loop integral. |
| D.3 — Redada/retorno | 6 `fp`, `__DD_BRIDGE`; 29 `update`, `enter`, `exitToRun`; 32 `showResults` | No iniciado. Beacon solo tras IDs de milestone permitidos; cualquier redada futura reutiliza el motor master, no una simulación alternativa. |
| E — Relato/replay | 29 `speak`/`triggerStation`; 19 `DD_REFUGE_RECORD` (solo si se aprueba separar un flag realmente refuge-only); 30 `playIntro` y API; 32 `showDialogue`/archivo | Mantener voces/flags independientes. `DD_OPENING` sigue siendo nueva partida; `DD_CINE.playIntro` se restringe a replay y debe evitar su efecto lateral de entrar al HUB durante replay. Incorporar `intro_turno_001` como replay/archivo, nunca autostart. |
| F — Patrones | 6 `Ye`, `Ao`, helpers `wh`/`Th`/`Sh`/`du`, telemetría de boss | Añadidos por Residente de la tabla §8; mantener orden, atributos, caps, colisiones, cámara y roll. Sin funciones devidead. |
| G — Recursos | 16 `MANIFEST.entries`, `wireToEngine`, `DD_ASSETS.request/get/ensure/integrity`; registros HD master del script 6; render `DD_WORLD`/`DD_CINE`/`DD_HUB_LAYOUT` | Añadir 50 aliases y dos frames exclusivos, validar fallback/IDs/dimensiones y el caso inactivo del elevador. No reescribir imágenes por bloque. |
| H — Cierre QA | Inline scripts y estados públicos | Pruebas estáticas por script y matriz runtime de §11; sin build nuevo. |

### Contrato de datos del Bloque A implementado

El progreso de campaña vive en `dd_campaign_progress_v1` (`v: 1`). Su esquema es `unlockedCircles`, `defeatedResidents`, `milestones`, `claims`, `claimJournal`, `frequencies`, `treasureCircles`, `echoes`, `confidences`, `narrativeFlags`, `hintsSeen`, `pactWins`, `routeCounts` y `lastCircleSelected`. `claims` es el índice redundante del journal de premios; los círculos abiertos se recalculan desde el prefijo consecutivo `resident_clear_c1..c9` y nunca se confía en `unlockedCircles` recibido. `final_core_clear` requiere los nueve clears, y `secret_architect_clear` requiere además el clear del Núcleo. Las selecciones de Pacto/Ruta siguen siendo de sesión.

El journal separado `dd_campaign_death_journal_v1` tiene `v: 1`, una lista `pending` de IDs permitidos (hasta once eventos únicos) y un límite de 4096 caracteres. No mezcla eventos de pago. Su parser preserva JSON corrupto, esquema inválido y versiones futuras en modo de solo lectura. `persistCampaignDeathJournal()` compara el raw observado, escribe y verifica readback exacto. Recovery aplica el milestone secuencial en el registro principal, vuelve a leerlo y solo entonces elimina el evento pendiente. El journal se enumera junto a la campaña en `DD_UI.STORAGE.PERMANENT`, por lo que el borrado completo confirmado lo elimina; `resetRunState()` no toca ninguna de las dos claves.

La normalización del progreso admite solo campos/IDs conocidos, listas únicas y acotadas, contadores enteros no negativos con tope, índices 0–9 y payloads JSON acotados en profundidad/tamaño; rechaza claves peligrosas (`__proto__`, `prototype`, `constructor`) en payloads de claims. La lectura no sobrescribe el registro: v1 se sanea en memoria y se persiste solo ante una mutación válida. JSON/versión/tamaño/límite corruptos y versión futura se preservan sin reescritura y quedan en solo lectura. Las escrituras del registro comparan el raw observado y verifican el readback exacto. Un fallo transitorio puede reintentarse mediante la cola/reconciliador de derrotas; si falla la escritura del propio journal, solo queda respaldo en memoria hasta que el proceso de página termine.

`DD_HUB.getCampaignState()` devuelve una copia con estado `new`, `ready`, `unavailable`, `read_only_future` o `read_only_corrupt`. `recordCampaignEvent(id)` registra milestones generales; los clears de muerte requieren `recordCampaignEvent(id, entity, accepted)` y validación de identidad canónica/aceptación. `enter()` intenta registrar `first_hub_visit`. `recoverPendingCampaignEvents()` reconcilia el journal de derrotas; se invoca al cargar, en `focus` y desde el tick master con throttle de 1 s. `awardOnce(id, {reward, validate, adapter})` no acepta callbacks de pago arbitrarios ni validadores asíncronos: exige adaptador síncrono marcado `idempotent`/`durableReceipts`, con `getReceipt` y `applyOnce`; guarda y verifica primero `pending`, reserva espacio para el recibo máximo dentro del límite de 64 KiB, aplica solo con permiso y recibo duradero, y guarda/verifica después `completed`. `recoverPendingClaims(resolveAdapter)` reconsulta el recibo durable y reconcilia pendientes/completados; claims legacy ambiguos, recibos no disponibles o inconsistentes no se pagan ni se confirman. Esta garantía depende de que el adaptador real cumpla honestamente el contrato de idempotencia/durabilidad; aún no hay adaptador de premio de producción conectado ni verificado.

`canEnterCircle`/`missingRequirement` validan Refugio, almacenamiento escribible, unlock previo y condiciones de commit. `startCampaignFromHub` y `returnToHubFromMilestone` permanecen intencionalmente fail-closed mientras falten los puentes de los bloques B/D; no invocan cine/motor ni mutan campaña.

**Propietarios y funciones que se dejan quietas:** `DD_REFUGE_RECORD` conserva hallazgos/restauraciones/talks; `DD_BOOT` conserva su FSM y contrato de validación; `DD_HUB_LAYOUT.walkable`/solids no se rediseñan; `DD_OPENING.playIntro/playDescent` conserva la intro; `DD_DICE` y la clave `dd.dice.v1` se retienen intactos únicamente por compatibilidad legacy hasta una tarea de aislamiento/eliminación aprobada. La campaña nueva no usa ese sistema. Motor/cámara/físicas/colisiones master no se reemplazan. No se copian `recordMilestoneUnlock`/`DMO_PROG` de v8.8.

---

## 11. Criterios de aceptación y pruebas por fase

**Registro de verificación (2026-12-10):** los resultados A1–A8 (8/8) y A.3 (12/12) proceden de fixtures aislados contra el Hub actual, con `localStorage` tipo mapa efímero; no se leyeron ni tocaron guardados reales. Son resultados registrados en una pasada anterior: los harnesses estaban en `/tmp` y no estaban presentes en este cierre, así que esas dos suites no se volvieron a ejecutar durante la consolidación. El parseo inline y `git diff --check` sí se repitieron en el cierre; el registro final de cada control aparece en la sección «Cierre de implementación y consolidación». El script 7 es fuente tipográfica, no JS. No se ejecutó navegador ni loop completo del motor; no se afirma QA visual ni integración productiva de premios. Las 13 filas de la matriz A inmediatamente debajo son resultados históricos de una suite de contrato anterior, no una repetición de A1–A8/A.3; la aserción histórica `0 !== 1` fue un error del harness y ya se había corregido. Esto no habilita B, C ni D.3.

**Resultados de las 13 pruebas requeridas**

| # | Caso | Resultado |
|---:|---|---|
| 1 | Primera entrada a `DD_HUB`: persiste `first_hub_visit` una sola vez. | PASS |
| 2 | Segunda entrada/reinstancia: conserva un único hito y no vuelve a escribir. | PASS |
| 3 | Esquema por defecto completo, tipos esperados, círculos iniciales `[0]` y contadores en cero. | PASS |
| 4 | Saneado v1: IDs/campos desconocidos y duplicados se filtran, unlocks se derivan del prefijo; leer no reescribe el raw. | PASS |
| 5 | Clears fuera de orden se rechazan; `resident_clear_c1..c9` desbloquean solo la cadena consecutiva. | PASS |
| 6 | Evento repetido no escribe de nuevo; Núcleo no pasa antes de Traidor y `final_core_clear` requiere los nueve clears. | PASS |
| 7 | Claim elegible paga una vez; duplicado y no elegible no producen un segundo pago ni guardan claim falso. | PASS |
| 8 | Callback legado, adaptador no idempotente/asíncrono, validador asíncrono, payload cíclico y reentrada del mismo ID fallan de forma segura; la reentrada externa solo paga una vez. | PASS |
| 9 | Fallo al guardar el intent previo: no se invoca el pago; tras reinicializar el Hub (fixture equivalente a una recarga) se puede reintentar una vez. | PASS |
| 10 | Interrupción después de guardar intent y fallo de verificación de lectura: el pending sobrevive y la recuperación lo aplica una vez. | PASS |
| 11 | ACK perdido, fallo al confirmar, completed sin recibo del dueño, recibo no coincidente y registro cercano a 64 KiB: se recupera por recibo, queda en reconciliación o no inicia el pago sin margen seguro; no duplica. | PASS |
| 12 | JSON/versión futura/claim legacy ambiguo, journal parcial y clave `__proto__`: no se sobrescribe ni se paga un claim ambiguo; un pending recuperable se liquida por su recibo. | PASS |
| 13 | Storage de lectura/escritura bloqueado; reset de run conserva campaña; el helper de borrado está conectado al callback confirmado y enumera campaña/journal; puentes de inicio/retorno y sondas de estado que fallan no llaman cine/motor; el fixture solo lee/escribe las claves de campaña y journal. | PASS |

Las 13 filas anteriores son resultados de una suite de contrato aislada registrada en una pasada previa; no se repitieron como parte del control actual. En este cierre se regeneró el Hub actual y se ejecutó la parte A1–A8 en `/tmp/test_campaign_persistence_audit_a1_a8.js`: 8/8 escenarios PASS con `DD_HUB`, DOM y `localStorage` simulados. Ese harness llama directamente a `recordCampaignEvent()` con bosses sintéticos y no cubre motor, adaptador real de premios ni navegador; es efímero y no se añade al repositorio.

### Resultados de control (2026-12-10)

**A — persistencia de campaña.** Se regeneró el extracto del Hub desde el HTML actual y se ejecutó la suite aislada A1–A8 `/tmp/test_campaign_persistence_audit_a1_a8.js` (Node VM; `DD_HUB`, DOM y `localStorage` simulados; llamada directa a `recordCampaignEvent()`, bosses sintéticos). Los ocho escenarios requeridos pasaron:

| Escenario | Resultado actual |
|---|---|
| A1. Storage disponible: journal verificado, milestone confirmado y desbloqueo consecutivo. | PASS |
| A2/A5. Fallo temporal de `dd_campaign_progress_v1` con journal durable: no unlock prematuro; una nueva instancia recupera el evento y lo confirma. | PASS |
| A3/A5. Fallo de escritura del journal: respuesta `pending=true`, `durable=false`; repetición en la misma página sigue pendiente; cierre/reapertura pierde el evento no persistido y no desbloquea. | PASS — límite de recuperación documentado, sin promesa tras cierre |
| A4. Storage restaurado en la misma página: recuperación confirma exactamente una vez; un segundo recovery no añade escrituras. | PASS |
| A6. Evento ya confirmado repetido: `already_recorded`, sin nuevas escrituras/desbloqueos. | PASS |
| A7. Journal malformado, ID inválido, versión futura y registro principal corrupto: datos corruptos preservados/read-only; el progreso no concede el unlock. | PASS |
| A8. Journal pendiente al iniciar con C2 antes de C1: reconciliación en orden de dependencia C1→C2. | PASS |
| Recuperación disparada por `focus` o tick master throttled al volver el storage. | NO PROBADO en esta suite; solo se probó startup y llamada directa al recovery API. |

### Cierre funcional A.3 — visibilidad y reconciliación de victorias

D.1 ahora consume el contrato completo de `DD_HUB.recordCampaignEvent()`: un `.ok` verdadero por sí solo no basta. `registered` exige `durable === true`, estado writable con el milestone y una confirmación nueva (`changed` y razón reconocida); `duplicate` exige `already_recorded` sin cambio y milestone persistido; `pending` conserva el evento en el journal durable pero no afirma progreso/unlock; `storage_error` separa fallos de persistencia del pending durable y advierte cuando el evento solo queda en memoria (no garantizado tras cierre); resultados/reasons no reconocidos fallan cerrados (`error` o `rejected`), nunca se anuncian como victoria guardada. La respuesta recuperada del Hub se etiqueta `recovered` por evento.

Los mensajes reutilizan `DD_UI.showDialogue("CAMPAÑA", …, …, null, "campaign")`, cuyo DOM existente tiene `role="status"` y `aria-live="polite"`; si la recuperación de arranque ocurre antes de cargar el script de UI, usa `Es()` en el elemento master `#msg` existente y vuelve a mostrar la misma nota con el diálogo accesible en `DOMContentLoaded`. No se creó HUD, elemento persistente ni saldo nuevo. “Victoria registrada/recuperada y guardada” exige milestone leído desde progreso writable y respuesta durable; “Desbloqueo confirmado” se agrega únicamente si el estado confirmado incluye el círculo derivado. Los duplicados no vuelven a anunciar unlock. Si el evento se guardó pero no pudo limpiarse el journal, el mensaje aclara que el progreso sí está guardado y que solo queda esa limpieza; no lo llama una victoria sin confirmar.

`DD_HUB.recoverPendingCampaignEvents()` conserva resultados por evento y publica `dd-campaign-recovery` para milestones recién recuperados y para eventos que siguen sin confirmar. D.1 muestra el resultado sin reejecutar muerte, loot, pago ni `Ep`; avisos repetidos del mismo conjunto/causa pendiente se limitan a uno cada 30 s para que el tick de 1 s no inunde el diálogo. El recovery silencioso dentro de la grabación inmediata no emite notificación duplicada. Si el milestone quedó guardado pero el journal no pudo limpiarse, el Hub evita reintentos repetidos en la misma pasada y conserva el estado “recuperada” para el aviso. Startup, el listener `focus` y `tickCampaignRecovery()` (invocado por el tick master `Qf`, throttle de 1 s) siguen siendo los tres disparadores; al restaurar storage, cualquiera puede resolver la cola sin volver a matar al jefe.

**Suite aislada A.3 (Node VM, `DD_HUB` actual, fixture de almacenamiento `Map`, UI/DOM simulados; no se accedió a datos reales):**

| # | Caso | Resultado |
|---:|---|---|
| 1 | Victoria normal C1: escritura/readback del journal, milestone persistido, círculo 1 derivado y aviso exacto. | PASS |
| 2 | Duplicado C1: `already_recorded`, ninguna escritura extra ni nuevo aviso de unlock. | PASS |
| 3 | Falla temporal del progreso con journal durable: estado pendiente + error de almacenamiento, sin milestone/unlock falso. | PASS |
| 4 | Falla del journal: error de almacenamiento; evento solo en memoria, pérdida tras cerrar documentada, sin éxito falso. | PASS |
| 5 | Respuesta positiva desconocida o esquema inválido (`ok` no booleano): `error`, jamás guardada ni desbloqueo. | PASS |
| 6 | Nueve identidades canónicas, Núcleo y Arquitecto conservan su mapeo/requisitos secuenciales; journal vacío al confirmar. | PASS |
| 7 | Journal durable pendiente al arranque con storage disponible: mensaje “recuperada y guardada” y unlock verificado, con fallback master anterior a `DD_UI`. | PASS |
| 8 | Journal durable pendiente en startup: aviso visible sin unlock; el mismo fallo no se repite por tick; tras restaurar storage, `focus` confirma milestone/unlock y comunica recovery. | PASS |
| 9 | Journal durable pendiente en startup; tras restaurar storage, el tick master throttled confirma y comunica recovery. | PASS |
| 10 | Cola no durable en memoria se escribe y recupera al volver el storage y recuperar foco, dentro de la misma página. | PASS |
| 11 | Campaña confirmada pero falla limpieza de journal: conserva aviso de recuperada/guardada y no declara falsamente un evento sin confirmar. | PASS |
| 12 | Comprobación del canal UI existente: `DD_UI.showDialogue`, `role=status`, `aria-live=polite` y fallback `Es/#msg`. | PASS |

Resultado: **12/12 PASS**. El harness efímero fue `/tmp/test_campaign_a3.js` y no se añadió al repositorio. La suite A1–A8 previa también se volvió a correr con Hub actual (8/8 PASS). No se probó navegador, lectura de voz real ni el loop/foco del browser real; el tick/startup/focus se invocaron desde fixtures aisladas.

**Límites que permanecen intencionalmente:** no hay adaptador real de premios, ni se modifican CR, Fichas de Neón, claims legacy o pagos; `awardOnce` sigue fail-closed hasta conectar al propietario existente del premio (`Dt.credits` para CR y el dueño master de `dmodisco_currency_v1` para Fichas de Neón, según la frontera documentada). Esa futura conexión requiere API síncrona `applyOnce` y `getReceipt`; `idempotent` y `durableReceipts` explícitos; recibo durable antes de confirmar el efecto, único por `claimId` y coincidente con el payload exacto; la misma solicitud repetida devuelve el mismo recibo sin segundo pago; ACK perdido/reinicio permite consultar y reconciliar, no re-pagar; y persistencia/readback de `pending` antes del efecto y `completed` tras validación. Un resultado asíncrono, desconocido, discrepante o sin recibo se queda pendiente/fail-closed. No hay adaptador implementado ni prueba de ese contrato con los propietarios reales.

El evento que no consigue persistir el journal solo vive en memoria de esa página y no se puede prometer tras cerrarla. No se altera el contrato de campaña, los guardados reales, `DD_DICE`, combate de acción, cámara, movimiento ni controles. A.3 queda cerrado; esto no certifica la integración productiva de recompensas ni reemplaza QA visual de navegador.

**Archivos del cambio acumulado:**

- `DEADBEAT24.html`: solo difieren los scripts inline 6, 29 y 32. El 6 integra el wrapper D.1, mensajes accesibles y llamada al recovery tick; el cuerpo nativo de `Ep(e)`/`na(e)` y el hook previo de Secret Boss/Núcleo se preservan. El 29 añade el contrato/API de campaña al `DD_HUB`, los milestones y la recuperación del journal. El 32 solo añade `dd_campaign_progress_v1` y `dd_campaign_death_journal_v1` a `STORAGE.PERMANENT` para el borrado explícito; conserva la entrada preexistente `dd.dice.v1`. La estructura y los datos HTML fuera de los scripts permanecen iguales a la línea base.
- `docs/DEADBEAT_DISCO_FASE_01_ARQUITECTURA.md`: arquitectura y acta de cierre, resultados, límites, pendientes, inventario de cambios y validación parcial.
- `docs/DEADBEAT_DISCO_FASE_01_SHA256SUMS.txt`: manifiesto con los SHA-256 de los dos archivos anteriores; se usa porque un documento no puede contener sin alterarse el hash completo de sus propios bytes.
- Harnesses efímeros no incorporados: `/tmp/test_campaign_a3.js`, `/tmp/test_campaign_persistence_audit_a1_a8.js` y `/tmp/test_native_ep_current.js` (no presentes en el cierre; resultados y límites se conservan arriba).

**Sondeo diagnóstico del límite muerte→campaña (no cierre de B).** El harness efímero `/tmp/test_native_ep_current.js` usó cuerpos actuales extraídos de script 6: `lu.applyBoss`, branch de muerte de proyectil, guard contra duplicados, cuerpos nativos completos de `Ep(e)`/`na(e)` y wrapper/helper D.1; el Hub de script 29 fue real. Se simularon dependencias externas del motor, DOM, física, reloj y loot. Pasaron nueve IDs de Residente, Núcleo y Arquitecto; las repeticiones de Core/Arquitecto no repitieron pago/loot/evento/escrituras; y un fallo único del storage principal se recuperó sin volver a ejecutar `Ep`/`na`/loot. En ese fixture los contadores fueron 11 `na`, 10 consultas de loot, 33 drops y 1530 CR. **No** es el loop real: no ejecuta `Tf/Qf`, el reloj/física/IA de motor ni la muerte desde navegador. Es evidencia parcial de la frontera D.1/D.2, no una prueba integral ni la matriz de aceptación B; B selector/arranque sigue sin iniciar.

| Comprobación de este control | Resultado y límite |
|---|---|
| Parseo de scripts inline actuales con `vm.Script`. | 31/31 scripts JavaScript ejecutables PASS; el script inline 7 es licencia/fuente tipográfica, no JavaScript. |
| `git diff --check`. | PASS al cierre de la edición documental. |
| Control de input y copy de dados. | Auditoría estática: la aparente discrepancia Q/LB queda resuelta vía `Bu("bomb") → tp()`; no hubo prueba de mando/navegador. |
| Navegador, recorrido visual, loop completo del motor o ejecución con dados desconectados. | NO EJECUTADO. No se encontró browser/driver en los binarios y módulos consultados; el runtime legacy continúa activo. |

Las 13 filas de contrato A anteriores en este documento corresponden a resultados de una suite aislada registrada en una pasada previa; no deben confundirse con la suite A1–A8 recién repetida. Las suites de `/tmp` son efímeras y no se añaden al repositorio. La auditoría de dados encuentra consumidores activos, así que **no** declara que retirarlos sea inocuo para el combate de acción. No se retiró dependencia alguna. El journal durable recupera fallos de escritura del registro principal; si falla la escritura del propio journal, solo queda el fallback en memoria de la página y se pierde al cerrar/recargar. El borrado total confirmado incluye ambas claves de campaña y recarga la página; `resetRunState()` conserva ambas.

| Fase | Criterios de aceptación | Verificación requerida |
|---|---|---|
| A. Guardado/contratos — **A.3 CERRADO** (estado/visibilidad/recovery); claims de producción permanecen fail-closed sin adaptador real. | Esquema completo/saneado; journal corrupt/future read-only; clears secuenciales/idempotentes y recuperables; reset conserva campaña; borrado explícito confirmado; puentes fail-closed; estado guardada/duplicada/pendiente/error/recuperada y unlock confirmado comunicables. | Suite A1–A8 **8/8 PASS** y suite A.3 **12/12 PASS** (Node VM/fixtures aisladas); parseo inline **31/31 PASS** y `git diff --check` PASS. Sin QA navegador ni adaptador productivo; no se afirman pagos reales. Las 13 filas de contrato anteriores son suite histórica. |
| B. Selector/arranque — **PENDIENTE (no iniciado)** | Integrar el selector existente con `DD_HUB.canEnterCircle`/`missingRequirement`, cine y commit al motor master; 10 celdas y requisito visible; índice 0 siempre arranca Limbo; índices inválidos/bloqueados no llaman cine ni motor; la selección válida llega al círculo/sala correcto; Núcleo exige Traidor; Arquitecto no aparece como índice de campaña. | Casos 0, 1 bloqueado/abierto, 8/9, `-1`, `10`, decimal, `NaN`, cadena, unlock que cambia entre render y click, callback doble, cine saltada/cancelada/fallida y motor que rechaza arranque. |
| C. Progresión/economía — **PENDIENTE (no iniciado)** | Cuatro Pactos mutuamente excluyentes; sello al pisar primera sala; rutas fijadas por planta; seis frecuencias exactas y únicas; 9 Ecos sin pago; `caja` con floor y sin ✦; `eco` +2 solo por frecuencia; no duplicar cámara/arma; no conceder marcas legacy. | Test de cada condición true/false, reload y repetición de eventos; rutas rota/completa; tesoros en 1/2/3 círculos; cuatro estaciones únicas vs repetidas; caps de consumible; fallos de storage y claims. Verificar saldo CR y ✦; `dd.dice.v1` solo como save legacy preservado, no como dependencia de premio. |
| D.1/D.2 — Derrotas y validación | Nueve IDs canónicos secuenciales e idempotentes; Núcleo condicionado al Traidor; Arquitecto separado; journal durable/recovery y fallback en memoria documentado; sin duplicar pagos/loot ni tocar dados. **COMPLETADO en código/contrato, no integralmente en motor.** | Hub actual y ruta diagnóstica parcial con `lu.applyBoss`, branch nativo de proyectil, guard, `Ep`/`na` y wrapper D.1 probados en Node/VM con dependencias simuladas; `na(e)` comparado con baseline en una pasada previa; 31/31 scripts y `git diff --check` PASS. Falta QA de navegador y loop completo; no se afirman. |
| D.3 — Redada/retorno | No iniciado. | Sigue pendiente: condiciones de redada y beacon/retorno; no forma parte de este control. |
| E. Narrativa/replay | Tempo≠Virgilio; Bartender≠Caronte Jr.; Armera≠Mudo; ramas, rumores, flags, notas y confidencias reproducibles; cuatro estaciones en una visita; nueva partida solo `DD_OPENING`; replay no altera run/HUB ni autoarranca. | Tabla de combinaciones de flags/residentes; probar todas las dos variantes de 10 rumores; intro completa/saltada, `DD_CINE.playIntro` replay y escena archivada; probar con campaña vacía, veterana y store read-only. |
| F. Combate | Las 10 secuencias/reglas master permanecen; cada nuevo ataque tiene aviso, salida, respuesta y exposición; no incrementa límites de adds/zonas; roll sigue con 0,32/0,9/0,2; cámara/física/colliders no cambian. | Un combate controlado por Residente; pruebas de esquiva, atravesar/evitar, no-corredor (patrón aplazado), colisiones en bordes, daño, móvil/mando, reduced-motion y lectura sin color. Comparar atributos master pre/post. |
| G. Assets/regresión | 50/50 aliases, conteo 50; 2 frames Fusión cargan a sus dimensiones; todo cae al loader/fallback master; elevador catalogado pero fuera de la escena; no se reemplaza HD existente. | `DD_ASSETS.integrity()`/status; simular una URL 404 por grupo; comprobar pixel/aspecto y memoria; recorrido completo de HUB, sala, cinemática y boss con cache fría/caliente. |
| H. Cierre | Ningún segundo Hub/loop/build; no cambios de saldo cruzados; progreso bloqueado nunca inicia run; controles y guardado master sobreviven. | `node --check` de cada script inline ejecutable extraído, `git diff --check`, matriz de smoke test navegador teclado/mando; guardar informe de resultados por bloque antes de pasar al siguiente. |

### Registro de aprobación del gate previo a código

El usuario aprobó explícitamente la arquitectura el 2026-12-10. Esa aprobación no equivale al cierre total de la fase A ni autoriza saltarse la validación por bloques. En este control, el alcance **A.3 queda CERRADO**: se cubrió el hueco de visibilidad/recovery con el UI existente y fixtures aisladas. El adaptador real de premios sigue ausente deliberadamente y `awardOnce`/claims permanecen fail-closed hasta que el propietario real garantice idempotencia, recibo durable, consulta/reconciliación y confirmación verificable; no hubo QA de navegador. D.1/D.2 cuentan con contrato Hub probado y un sondeo de la ruta nativa parcial con dependencias simuladas; no hubo loop completo. Esto no constituye la matriz B ni cambia su estado: B (selector/arranque), C (progresión/economía) y D.3 siguen sin iniciar. La auditoría de dados es inventario/propuesta estática y no autoriza borrado/limpieza: el runtime legacy sigue activo y su retirada requiere una futura tarea aprobada. La ejecución se detiene en A.3. Las decisiones aprobadas que delimitan el alcance son:

1. Crear `dd_campaign_progress_v1` aditivamente, propiedad de `DD_HUB`; no reciclar `dd_save_v1` ni importar saves v8.8.
2. Al elegir un círculo abierto se inicia una run nueva en su primera sala; una run suspendida se reanuda con **Continuar campaña** y solo se descarta tras confirmación.
3. Beacon opcional después de cada Resident clear, Núcleo y Arquitecto; nunca en salas corrientes o por salida arbitraria.
4. Adaptar la redada única de Refugio con el motor master; si no puede ejecutarse sin romper la pausa/seguridad del Hub, no sustituirla por otro motor: parar ese bloque y pedir decisión.
5. Mantener las voces/personajes v8.8 como archivo/perfiles narrativos separados en estaciones master, sin asumir que sean las mismas personas.
6. `hub_hell_elevator` queda integrado en catálogo/manifiesto, pero no se dibuja en el Refugio activo porque la fuente lo retira en favor de grieta/escalera.

## Cierre de implementación y consolidación (2026-12-10)

**Estado: IMPLEMENTACIÓN CONSOLIDADA — VALIDACIÓN PARCIAL.** Este cierre documenta únicamente el trabajo de campaña A/D.1/D.2 consolidado; no declara completa la validación del juego ni adelanta los bloques expresamente pendientes.

### Auditoría de alcance y preservación

- La comparación con la línea base encontró diferencias solo en los scripts inline **6, 29 y 32**. La estructura y los datos HTML fuera de scripts coinciden. El script 29 es aditivo respecto al código previo; el 6 sustituye el hook de muerte por el wrapper D.1 y la comunicación/recovery solicitados; el 32 solo registra las dos claves de campaña en la lista de borrado explícito.
- El wrapper llama una vez al `Ep` master y no registra campaña si el guard nativo rechaza una muerte duplicada. Los cuerpos nativos de `Ep(e)` y `na(e)`, su pago/botín y el hook previo de Secret Boss/Núcleo permanecen preservados. El sondeo histórico aislado cubre esta frontera parcialmente; no equivale al loop real del motor.
- La progresión usa claves nuevas de campaña, IDs canónicos secuenciales, requisito del Traidor para Núcleo, Arquitecto separado, journal/recovery y resultados visibles. No se añade un HUD; se usa el diálogo existente y su fallback master.
- `STORAGE.PERMANENT` conserva `dd.dice.v1`; `DD_DICE` y sus consumidores siguen activos. El cambio no borra, migra ni reescribe ese guardado. No se modificaron pagos de CR/Fichas, recompensas reales, guardados reales, combate de acción, cámara, movimiento, controles, recursos ni otros archivos de runtime.
- Preflight Git: rama fuente `arena/26c8ac89-combicompleta`, base/destino local `main` y `origin/main` en `bd09acaf4fe2f2ae2c787a795d9e0799bfec219c`; no había PR ni commits de feature antes del cierre. La ruta prevista es un fast-forward local de `main`; no se autoriza ni se hará push.

### Resultados de validación

| Batería/control | Resultado registrado | Alcance y limitación |
|---|---|---|
| Contrato A1–A8 | **8/8 PASS** | Node VM y almacenamiento `Map` aislado. Resultado de una pasada anterior; el harness temporal no estaba disponible para repetirlo en este cierre. |
| Visibilidad/recovery A.3 | **12/12 PASS** | Node VM con Hub actual y UI/DOM simulados; fixtures aisladas. Resultado de una pasada anterior, no repetido durante este cierre. |
| Frontera de muerte D.1/D.2 (`Ep`/`na`) | **PASS parcial** | Nueve IDs de Residentes/Núcleo/Arquitecto y duplicados; fallo de storage recuperado sin repetir muerte, pago ni loot, con dependencias de motor/DOM/física/reloj simuladas. Contadores del fixture: 11 `na`, 10 consultas de loot, 33 drops y 1530 CR. El harness no estaba disponible para repetirlo. |
| Sintaxis inline ejecutable | **31/31 PASS** | Reejecutado sobre el HTML final: se extrajeron 32 scripts; el script 7 es un bloque de licencia/fuente tipográfica y no JavaScript, por eso se excluye. |
| Integridad del diff | **PASS** | `git diff --check` y `git diff --cached --check` sin errores en la revisión previa a commit. |
| Auditoría de alcance | **PASS estático** | Scripts modificados limitados a 6/29/32; el cambio de 32 queda limitado a las dos claves permanentes; HTML exterior a scripts idéntico. |

Los resultados 8/8, 12/12 y el sondeo de muerte son evidencia histórica con harnesses efímeros ausentes; se identifican como tales y no se presentan como una regresión reproducible en este checkout. Las comprobaciones actuales de sintaxis/diff tampoco prueban ejecución de juego.

### Límites y trabajo pendiente

- No se ejecutaron navegador, recorrido visual, controles reales ni loop completo del motor (`Tf/Qf`/física/IA). **No se afirma validación completa del juego**, ni se certifica el recorrido de campaña en producción.
- No existe adaptador real de premios: `awardOnce` y los claims permanecen fail-closed. Conectar más adelante los propietarios reales y sus recibos idempotentes/durables; no alterar pagos o saldos en este cierre.
- **B — selector/arranque:** integración con `canEnterCircle`/`missingRequirement`, cine y arranque del motor sigue pendiente; no iniciado.
- **C — progresión/economía:** pendiente; no iniciado.
- **D.3 — redada/retorno:** pendiente; no iniciado.
- **Retirada de `DD_DICE`:** futuro trabajo explícito. No se eliminó ni se empezó a desconectar el sistema.
- Si no se puede persistir el journal, el evento queda solo en memoria de la página y no se garantiza tras cerrarla/recargarla.

### SHA-256 finales de los artefactos

- `DEADBEAT24.html`: `13193ab5ef7e91462f7a6ac3fb90d37205a1f64049b9ad69744f8ee89e34f360`.
- Este informe y el HTML quedan fijados con sus sumas exactas en `docs/DEADBEAT_DISCO_FASE_01_SHA256SUMS.txt`. El checksum de este propio informe no se incrusta en su contenido porque cualquier cambio para incluirlo alteraría ese mismo checksum; el manifiesto externo registra ambos valores finales.
