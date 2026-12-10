# DEADBEAT DISCO — FASE 02
## Auditoría de `DD_DICE` y plan de transformación a RPG de acción

**Estado del documento (2026-12-10): AUDITORÍA Y PLANIFICACIÓN. Cero cambios de runtime.**
Este documento no modifica `DEADBEAT24.html`, ni recursos, ni guardados, ni interfaces. No implementa el combate de acción ni retira el sistema de dados. Todos los hallazgos proceden de lectura estática del checkout (extracción de los 32 bloques `<script>`, búsqueda de símbolos y consumidores) y de las comprobaciones reproducibles del §0. Las hipótesis se marcan explícitamente como **[HIPÓTESIS]** y los hallazgos comprobados como **[VERIFICADO]**.

---

## 0. Estado real del repositorio y commit de partida

| Comprobación | Resultado |
|---|---|
| Rama de trabajo | `arena/cc4231e7-combicompleta` |
| Base / HEAD | `0133b3aae868ee4c10fd4d0cd575c75c8538bf88` (`main` y `origin/main` apuntan al mismo commit) |
| Mensaje del commit | `DEADBEAT DISCO — Fase 01: consolidación de la infraestructura de campaña` |
| PR de FASE 01 | **PR #1 fusionada** (`MERGED`, merge commit `0133b3a`, 2026-12-10) — coincide con el commit de consolidación |
| Profundidad del clon | **Clon shallow (`grafted`, 1 commit)**. El commit `793f7cf` citado en el encargo **no está verificable localmente** por ausencia de historial. El contenido sí está verificado por hash (§abajo). |
| `DEADBEAT24.html` | 24.175 líneas, 24.930.353 bytes, 32 etiquetas `<script>` |
| SHA-256 actual | `13193ab5ef7e91462f7a6ac3fb90d37205a1f64049b9ad69744f8ee89e34f360` |
| SHA-256 declarado en FASE 01 | `13193ab5…e34f360` — **coincide exactamente** con `docs/DEADBEAT_DISCO_FASE_01_SHA256SUMS.txt` |
| `docs/DEADBEAT_DISCO_FASE_01_ARQUITECTURA.md` | 619 líneas; SHA-256 `52f557f4…4b278c8`, coincide con el manifiesto |
| Árbol de trabajo | Limpio (`git status --short` vacío) |
| Sintaxis inline | **31/31 scripts JavaScript parsean con `node --check`**; el script 7 es la licencia tipográfica (`type="text/plain"`), no JS |

**Conclusión [VERIFICADO]:** la base de trabajo **es** la FASE 01 fusionada. Las incoherencias de hash de la FASE 01 (`e4bdf731…`, `be597dd7…`, `3e22531…`) quedan explicadas en ese documento como checkpoints intermedios; el hash de cierre es único y coincidente.

### Índice de los 32 bloques inline (mapa de módulos)

| # | Líneas | Módulo (origen declarado) | Refs a dados |
|---:|---|---|---:|
| 1 | 43-71 | shim de recursos portables (`dd-portable-assets`) | 0 |
| 2 | 72-869 | `DD_ROOM_GENERATION` (prefabs) | 0 |
| 3 | 4835 | polyfills (`Array.at`, `String.at`) | 0 |
| 4 | 5007 | `__HD_DATA` (WebP en base64) | 0 |
| 5 | 5008-6477 | floorgen (bolsa de salas prefabricadas) | 0 |
| **6** | **6478-11373** | **motor master** (física, cámara, combate nativo, `__DD_BRIDGE`, D.1) | **45** |
| 7 | 11374-11468 | licencia Pixelify Sans (no JS) | 0 |
| 8 | 11501 | `ddc-cover-js` (portada legacy) | 0 |
| **9** | **11501-11668** | `src/dd_dice_geometry.js` → `DD_DICE_GEOMETRY` | 1 (export) |
| **10** | **11669-11942** | `src/dd_combat_feel.js` → `DD_COMBAT_FEEL` | 4 |
| **11** | **11943-12091** | `src/dd_dice_rules.js` → `DD_DICE_RULES` | 3 |
| **12** | **12092-12327** | `src/dd_dice_motion.js` → `DD_DICE_MOTION` | 2 |
| **13** | **12328-12491** | `src/dd_dice_feedback.js` → `DD_DICE_FEEDBACK` | 4 |
| **14** | **12492-12902** | `src/dd_dice.js` → `DD_DICE` | 7 |
| 15 | 12903-14038 | `src/dd_boot.js` → `DD_BOOT` (FSM de aplicación) | 0 |
| 16 | 14039-14320 | `src/dd_asset_registry.js` → `DD_ASSETS` (277 entradas) | 0 |
| 17 | 14321-14476 | `src/dd_appearance.js` → `DD_APPEARANCE` | 0 |
| **18** | **14477-16503** | `src/dd_world_renderer.js` → `DD_WORLD` | **9** |
| 19 | 16504-16665 | `src/dd_refuge_record.js` → `DD_REFUGE_RECORD` | 0 |
| 20 | 16666-16744 | `src/dd_hangar_pilot.js` | 0 |
| 21 | 16745-17018 | `src/dd_prefab_world.js` | 0 |
| 22 | 17019-17125 | `src/dd_hub_layout.js` | 0 |
| 23-26 | 17126-17850 | `previews/vestibulo/*` (materials, organic, relief, scene) | 0 |
| 27 | 17851-17886 | `src/dd_hub_live.js` | 0 |
| 28 | 17887-17956 | `src/dd_hub_range.js` → `DD_HUB_RANGE` (práctica aislada) | 0 |
| **29** | **17957-19363** | `src/dd_hub_system.js` → `DD_HUB` (campaña FASE 01) | 1 |
| 30 | 19364-20526 | `src/dd_cinematic_camera.js` → `DD_CINE` | 0 |
| 31 | 20527-21580 | `src/dd_opening.js` → `DD_OPENING` | 0 |
| **32** | **21581-24173** | `src/dd_ui_system.js` → `DD_UI` (HUD, menús, tienda) | 5 |

`<meta name="version" content="3.3.0">`; el motor declara `rev "2.81.0"` y añade capas *combat-art* 2.82–2.87.

---

## 1. Inventario de módulos y sistemas existentes

### 1.1 Motor master (script 6) — lo que ya existe y es reutilizable

El motor es una sola función minificada (`!function(){…}()`) con **662 funciones únicas** (768 declaraciones incluyendo reutilización de nombres en ámbitos distintos) y un tramo de parches legibles al final. Capas declaradas por el propio archivo (líneas 306-311 de `s06`):

- **Módulo 1 —** FSM del protagonista y renderer alineado a columna.
- **Módulo 2 —** *120-Weapon Organic Rig*, articulación a dos manos, arcos y **cuerpo a cuerpo** (`WEAPON_OVERRIDES`, `WEAPON_ANIMATION_STATES`, `WEAPON_OVERRIDES[].cat11`).
- **Módulo 3 —** fluidez general (enemigos, jefes HD, puertas).
- **Módulo 4 —** *DJ-Director* y intervenciones de arena con aviso (láser, embestidas).
- **Módulo 5 —** jefe secreto (El Arquitecto / Fusión Cósmica) y final alternativo.
- **Módulo 6 —** panel de depuración del rig.

| Sistema nativo | Evidencia (símbolo / línea) | ¿Apto para RPG de acción? |
|---|---|---|
| Física y colisiones 2D | `ic`, `rc`, `lc`, `Fc`, `nc`, `jc.inGap`, `Ps` (arena), `tc` (props sólidos) | **Sí, base** — no tocar |
| Movimiento y velocidad | `ye` (jugador: `vx,vy,speed,baseSpeed,aimAngle`), `sh()` (input de dirección), `Qr` (velocidad suavizada) | Sí |
| Cámara | `N={zoom:1.16,base:1.16,min:1.06,max:1.34,lead:44,look:{x,y}}`, `B,L`, `Q()`, seguimiento con *lead* en `aimAngle` | Sí (top-down 2.5D con zoom dinámico) |
| Sacudida de cámara | `pe` (trauma) en el render; `zi.st.shake` conmuta; `window.DD_DICE_FEEDBACK?.camera(g)` **solo** si `zi.st.shake` | Reutilizable, **con acoplamiento al dado** |
| *Hit-stop* y *slow-motion* | `ge` (`hitStopTimer`), `fe`/`he` (`slowMoTimer`/`slowMoFactor`), `Cs()`, `es()` | Sí, ya existen |
| Esquiva/roll direccional | `zt={duration:.32,cooldown:.9,iFrames:.2,startSpeed:650,endSpeed:350,direction:"move",key:"Space"}`; `dh()`, `ch()` (i-frames), `ye.rollT/rollDX/rollDY` | **Sí, exactamente el sistema pedido** |
| Boost | `op()`, `Sr`, `Ir=1.1`, `ye.speed=3.2*baseSpeed` | Sí (consumible/energía) |
| Disparo con armas de fuego | `Oa={fireRate,bulletSpeed,damage,multishot,pierce,spread,bounces}`, `ja` (catálogo), `cd()` armar, `Wa()` métricas, `ph()`, `Ih()` colisión bala-enemigo, `wa` balas propias | **Sí, motor completo** — pero **la ruta de disparo está neutralizada** (§2) |
| Cuerpo a cuerpo | `pAnim.meleeT/meleeDur/meleeSwingDir/meleeCombo`, animación de 3 fases (anticipación → arco de 145° → recuperación), IDs `c085_espada_laser, c086_katana, c089_guadana, c094_lanza, c095_cuchillo, c096_alabarda, c111_devoracaos, c112_harvester, c113_espada_de_energia, c114_espada_caos, c115_lanza_espectral` | **Solo presentación** — **no hay resolución de golpe** (§2) |
| Daño genérico (independiente de arma) | `lu.applyEnemy(e,dmg,opts)`, `lu.applyBoss`, `lu.compute`, `lu.profileOfTypes`, `lu.rollVariant`, `lu.onDeath`, matriz `dmg86` | **Sí — es el punto de entrada que debe usar la espada** |
| Muerte y campaña | `Ep(e, a, t)` → hook D.1 `recordCampaignBossDefeat`; `na(e)`; `secretRoute` | Sí, ya neutral al arma |
| Combo de kill | `we`, `Te`, `Cs()`, `Tp(...)`, `Pl()`, `maxCombo 12` | Sí (combos de puntuación, no de ataque) |
| Enemigos e IA | `Ta`, tipos `dancer|sprinter|tank|speaker`, `Cd={dancer:360,sprinter:380,tank:330,speaker:430}`, estados `st: windup|charge`, `mState: roam|chargeWind|ringWind` | Sí |
| Jefes / Residentes | `Ue` (10 círculos con `name/sala/final/bpm/accent`), `Ye`/`Ao` (patrones), `sr`, `ir`, `wh/Th/Sh/du`, `cf.warn/fire/fade` | Sí |
| Proyectiles enemigos | `Ia`, `Da`, `Ra` (anillos), `wa` (propias) | Sí |
| Director de dificultad | `Gr`, `Xr`, perfiles `CAMPING/MOBILE/STRUGGLING/DOMINATION`, `vi()` | Sí |
| Audio procedural | `di(freq,dur,wave,vol,delay,bus)`, `gi()`, `Xl.duck`, `Xl.music` | Sí |
| Texto flotante / partículas | `Tp(x,y,txt,color,size,persist)`, `vs(x,y,color,n,size)`, `Sa`, `Ra`, `Da` | Sí |
| Persistencia del motor | `dmodisco_best_v5`, `dmodisco_best_round_v1`, `dmodisco_hist_v3`, `dmodisco_currency_v1`, `dmodisco_upgrades_v1`, `dmodisco_ach_v1`, `dmodisco_best_combo_v216`, `dmo_victories_v214`, `dmo_secret_route_v32`, `dmodisco_weapon_prestige_v1`, `dmo_roll_v271`, `dmo_floor_v32` | Sí, se conserva |
| Arsenal y economía CR | `Dt={slots,owned:["m1911"],credits,serial}`, `cd()`, `zh()` (cofre), `Eo()` (cambio), `pd()` (HUD de arma) | Sí, se conserva |
| Puente público | `__DD_BRIDGE` congelado: `isRunning, startRun, getSnapshot, getSurvey, getCircles, setPaused, isPaused, invalidateRoomCache, invalidateWeaponCache, drawPlayerAt, getWeaponsList, getActors, debugPoseEnemies, getBoss, debugPoseBoss, killBoss, renderNow, getProps, killAllEnemies, getWeaponStats, buyOrEquipWeapon, getCanvasInfo, testStep` | Sí, contrato estable |
| *Companion* / torreta | `Dr` (`companionTimer`), `zr` (posición/orbe), `Pa` (torretas, `Fr=2`), `Vf()` dibujo, pickup `"companion"`/`"turret"` | **Parcial (§2.6)** |

### 1.2 Infraestructura de campaña FASE 01 (scripts 6, 29, 32)

| Pieza | Ubicación | Contrato verificado |
|---|---|---|
| `dd_campaign_progress_v1` | `DD_HUB` (script 29) | `v:1`, `unlockedCircles, defeatedResidents, milestones, claims, claimJournal, frequencies, treasureCircles, echoes, confidences, narrativeFlags, hintsSeen, pactWins, routeCounts, lastCircleSelected` |
| `dd_campaign_death_journal_v1` | `DD_HUB` | journal durable de derrotas, `pending` acotado, 4096 caracteres |
| `DD_HUB.recordCampaignEvent(id, entity, accepted)` | script 29 | única autoridad de hitos/desbloqueos; devuelve `ok/pending/durable/changed/reason/state` |
| Wrapper de muerte D.1 | script 6 (`Ep` → `recordCampaignBossDefeat` → `announceCampaignClearOutcome`) | mapea `anden→resident_clear_c1 … traidor→resident_clear_c9`, `nucleo`+`final`→`final_core_clear`, `secretBoss`→`secret_architect_clear` |
| Recuperación | `recoverPendingCampaignEvents()` en arranque, `focus` y tick master `Qf` (1 s) | publica `dd-campaign-recovery` |
| Claims | `awardOnce(id,{reward,validate,adapter})`, `recoverPendingClaims` | **fail-closed**: no hay adaptador de producción |
| Selector/arranque | `DD_HUB.canEnterCircle/missingRequirement`, `DD_CINE.playCircleDescent`, `DD_UI.startRunWithDescent`, `__DD_BRIDGE.startRun` | **B pendiente**: `startRunAt(idx)` no existe |
| Borrado explícito | `DD_UI.STORAGE.PERMANENT` (script 32) incluye ambas claves y `dd.dice.v1` | sólo borrado confirmado |

**Estado pendiente declarado por FASE 01 (se conserva):** B (selector/arranque), C (progresión/economía), D.3 (redada/retorno), adaptador real de premios y **retirada de `DD_DICE`**.

---

## 2. Mapa completo de dependencias de `DD_DICE`

Total: **88 referencias** a los ocho símbolos, distribuidas en 10 de los 32 scripts.

| Símbolo | s06 | s09 | s10 | s11 | s12 | s13 | s14 | s18 | s29 | s32 | Total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `DD_DICE` | 26 | – | 2 | – | – | – | 1 | 4 | 1 | 3 | **37** |
| `DD_COMBAT_FEEL` | 12 | – | 1 | 2 | 1 | 3 | 1 | – | – | 1 | **21** |
| `DD_DICE_FEEDBACK` | 6 | – | 1 | – | – | 1 | 2 | 4 | – | – | **14** |
| `ddDiceWorld` | 5 | – | – | – | – | – | – | – | – | – | **5** |
| `DD_DICE_MOTION` | 1 | – | – | – | 1 | – | 1 | 1 | – | – | **4** |
| `DD_DICE_GEOMETRY` | – | 1 | – | – | – | – | 1 | – | – | 1 | **3** |
| `DD_DICE_RULES` | – | – | – | 1 | – | – | 1 | – | – | – | **2** |
| `dd.dice.v1` | – | – | – | – | – | – | 1 | – | – | 1 | **2** |

### 2.1 Grafo de dependencias (quién usa a quién)

```
script 9  DD_DICE_GEOMETRY ──────────────┐
                                          ▼
script 10 DD_COMBAT_FEEL ─────────────▶ script 11 DD_DICE_RULES
      ▲  ▲  ▲  ▲                            │  (contact / resolve)
      │  │  │  └────────── script 12 DD_DICE_MOTION
      │  │  └───────────── script 13 DD_DICE_FEEDBACK
      │  └──────────────── script 14 DD_DICE  ◀── ddDiceWorld (script 6)
      └─────────────────── script 6  motor     ──▶ DD_DICE_FEEDBACK.camera/react/poseClock (script 18)
                                               ──▶ DD_DICE_MOTION.body/hand/accents
script 18 DD_WORLD ──▶ DD_DICE.d (pose del protagonista) y DD_DICE_FEEDBACK (render de enemigos/jefes)
script 29 DD_HUB   ──▶ DD_DICE (sólo texto de estación `prepare`)
script 32 DD_UI    ──▶ DD_DICE / GEOMETRY / COMBAT_FEEL (tienda y HUD)
```

### 2.2 Frontera de callbacks `ddDiceWorld` (script 6, líneas 6478+)

`ddDiceWorld` es el adaptador entre la simulación del dado y el motor. Expone:

| Callback | Qué toca del motor | Riesgo al retirar |
|---|---|---|
| `rand()` | `ue.rand()` (RNG del run) | Bajo |
| `thrown()` | `DD_COMBAT_FEEL.begin`, `ye.vx/vy`, `un.shots*` | Bajo |
| `confirmed()` | `un.shotsHit/hitsMoving/hitsStill` | Bajo |
| `sound(hz)`, `readyTone`, `signal` | `di()` (audio), `catalog` | Bajo |
| `energy()` | `ye.rollCD` | **Medio** — toca la esquiva nativa |
| `cue(line)` | `Es()` (mensajes) | Bajo |
| `reach()` | `ye.diceReach` (alcance del dado) | Bajo |
| `targets()` | `Ta`, `sr`, `_o.targets` | **Alto** — lee entidades vivas |
| `tempo()` | `1 + ua.fire` | Bajo |
| `push(t,d,power)` | `ic()` (colisión), `Ta` | **Alto** — mueve enemigos |
| `visible(from,to)` | `rc()` (línea de visión) | Medio |
| `accent(t,recipe,hops,combo)` | `Tp`, `vs`, `di`, `gi`, `Xl.music`, `zi.flashAllowed` | Medio |
| **`hit(t,damage,type,rune,reaction,level)`** | **`lu.applyEnemy`, `lu.applyBoss`, `Ep(t,false,"dice")`, `As` (generadores), `Ta.splice`, `vs`, `ddLastKill`** | **CRÍTICO** — es la ruta de daño y de muerte real |

### 2.3 Puntos de entrada del dado en el motor (comprobados)

| Punto | Función / ubicación | Efecto |
|---|---|---|
| Tick | `ddDiceTick(dt, held, auto)` invocado **una vez por frame** desde `Tf()` con `held = !!(fa||Aa||Mu.fire)` | actualiza el dado y **consume el input de disparo** |
| Reinicio | `rp()` → `window.DD_DICE.reset()` | reinicia dado al empezar run |
| Pérdida de foco | `Hu()` → `window.DD_DICE?.cancelAim()` | cancela puntería al salir |
| Cancelación de puntero | `ddCancelPointer()` → `DD_DICE.cancelAim()` | cancela intención |
| Sobrecarga `Q` | `tp()` → `DD_DICE.prime()`, consume `Tr` (bombas) | **el botón de "bomba" sobrecarga el dado** |
| Inspeccionar cara `Z` | `Kh()` → lee `DD_DICE.d` y muestra runa | feedback |
| Pickups `turret`/`companion` | `xu()` → `DD_DICE.prime()` + "DADO SOBRECARGADO" | **dos pickups existentes no tienen efecto propio** |
| Opciones de runa | `et()` → `DD_DICE.offers(...)`, `at()` y `Xh()` → `DD_DICE.d.runes[face] = name` | selector de runas del motor |
| Botín `weapon`/`variant` | `ddEtching(id)` → `DD_DICE.catalog[d.id]`, `runes` | **el botín de armas graba runas del dado** |
| Dibujo Y-sort | `item.k === "die"` → `DD_DICE.draw(g, ye, ddDiceWorld.reach())` | render del dado |
| Instrumentación | `ddInstallMeter()` envuelve `ddDiceWorld.hit` y llama `DD_COMBAT_FEEL.observeNative` | telemetría |
| Beat musical | `ddFeelBeat()` → `DD_COMBAT_FEEL.intensity`, `config.music` | intensidad de la pista |
| Postura del héroe | `resolvePlayerPose` (s18) → `window.DD_DICE?.d` | brazo/torso del dado |

### 2.4 Superficies de UI y textos (scripts 29 y 32)

| Superficie | Ubicación | Dependencia |
|---|---|---|
| Tienda `DICE VAULT` / `#dd-shop-modal` | s32 `renderShop()` | `window.DD_DICE.{catalog,d,save,equip}`, `DD_DICE_GEOMETRY.draw`, `DD_COMBAT_FEEL.hint` |
| HUD de arma `#dd-hud-weapon-name` | s32 | `window.DD_DICE.d.runes`, `catalog[die.id].name`, `die.primed` |
| Rejilla `#dd-weapons-grid`, `#dd-etched`, `#dd-shop-credits`, `#dd-shop-context`, `#dd-shop-inspector` | s32 | idem |
| Tarjetas de habilidad `#dd-skill-bomb`, `#dd-skill-boost`, `#dd-skill-dodge` (+ `-key`, `-cnt`, `-img`) | s32 + HTML | copia «Sobrecargar dado», contadores `bombs`/`boosts`, etiqueta de esquiva |
| Estación `prepare` | s29 `speak()` | `` `${DD_APPEARANCE.current().name} · D${dice.d.id} · ${dice.catalog[dice.d.id].name}` `` |
| Voces de la Armera | s29 `voices.armorer` | «Prueba tu dado en la marca de ensayo…» |
| Estación `practice` | s29 | «Clic / RT lanza» (hoy lanza el dado) |
| Selector de runas `#shot-choice-overlay` | s06 `et/at/qh/Hh` | `DD_DICE.offers`, `.d.runes` |
| Ayuda de controles | s06 `El()` | «LB bomba · RB boost …» |
| Borrado explícito | s32 `STORAGE.PERMANENT` | `{ key: "dd.dice.v1", label: "Colección de dados" }` |

---

## 3. Clasificación del código: retirar · adaptar · conservar · sustituir

### 3.A — Código que debe **retirarse** (cuando se autorice)

| # | Elemento | Ubicación | Por qué |
|---|---|---|---|
| A1 | `window.DD_DICE` completo (`catalog, runes, prime, d, save, offers, reset, cancelAim, update, draw, radius, equip`) | script 14 (12492-12902) | es el arma-dado: proyectil, carga, rebotes, resolución, runas |
| A2 | `window.DD_DICE_RULES` (`contact`, `resolve`) | script 11 (11943-12091) | reglas de daño/área exclusivas del dado |
| A3 | `ddDiceTick`, `ddEtching`, `ddCancelPointer`, `ddRuneOffer`, `ddMovingThrow`, `ddInstallMeter`, `ddFeelBeat`, `ddLastKill`, `ddLastAccent`, `ddBeat`, `ddScope`, `ddMeter`, `ddTap` | script 6 | orquestación del dado |
| A4 | Casa/persecución del dado en `Tf()` (bloque `if (item.k === "die")` y la rama de dibujo) | script 6 | render del dado |
| A5 | `renderShop()` + `#dd-shop-modal`, `#dd-weapons-grid`, `#dd-etched`, `#dd-shop-*` | script 32 | tienda de dados |
| A6 | Selector `#shot-choice-overlay` (recompensa de runa tras sala) | script 6 `et/at/Hh/qh` | recompensa exclusiva del dado |
| A7 | Atajo `Kh()` (tecla `Z`: «D4 · CARA 3 · NORMAL») | script 6 | inspección de cara |
| A8 | Cadenas `"DADO SOBRECARGADO"` y su uso en `tp()` y pickups | script 6 | semántica obsoleta |
| A9 | `Ka` (twin/pierce/ricochet/rapid/caliber/focus) y `Za()`/`Wa()` **sólo si** la runa desaparece (ver 3.B/S3) | script 6 | modificadores de runa |

### 3.B — Código que debe **adaptarse**

| # | Elemento | Ubicación | Adaptación propuesta |
|---|---|---|---|
| B1 | Input de disparo en `Tf()`: `h=(ddDiceTick(e,!!(fa\|\|Aa\|\|Mu.fire),f),false)` | script 6 | sustituir por la ruta de arma real (§4.2) |
| B2 | `tp()` (tecla `Q` / botón `4`/LB) | script 6 | reasignar a una acción de acción (p. ej. ataque secundario/recarga) |
| B3 | Pickups `turret` y `companion` (`xu()`) | script 6 | darles efecto real (torreta ya existe en `Pa`; compañero en §4.7) |
| B4 | Botín `weapon`/`variant` vía `ddEtching` y `Xh()` | script 6 | sustituir la «runa temporal» por mejora de arma explícita |
| B5 | `DD_DICE_FEEDBACK.impact(...)` dentro de `ddDiceWorld.hit` | script 6 | sustituir por feedback nativo de golpe (§4.8) |
| B6 | `camera(g)` condicionado a `zi.st.shake` | script 6 | desacoplar: la sacudida existe pero **sólo la puede producir el dado** |
| B7 | `resolvePlayerPose` / `drawProtagonist`: `const armed = !window.DD_DICE && …` y `const die = … && window.DD_DICE?.d` | script 18 | invertir la condición; el arma debe dibujarse **por defecto** |
| B8 | `DD_WORLD` consulta `DD_DICE_FEEDBACK.poseClock/react` para enemigos y jefes | script 18 | conservar la API visual bajo un nombre neutral |
| B9 | Tarjetas `#dd-skill-bomb/boost/dodge` y su copia | script 32 | renombrar contenido según el arsenal de acción |
| B10 | `#dd-hud-weapon-name`, minimapa y HUD de armas | script 32 | leer `Oa`/`ja` (armas reales) en vez de `DD_DICE.d` |
| B11 | Estación `prepare` y voces `armorer` | script 29 | texto de arsenal, no de dado |
| B12 | Estación `practice` (`DD_HUB_RANGE`) | script 29 / script 28 | ya es independiente; reetiquetar |
| B13 | `STORAGE.PERMANENT` (`dd.dice.v1`) | script 32 | **conservar la entrada** mientras exista el save; decidir en una fase de datos aparte |
| B14 | `El()` (ayuda de controles) | script 6 | reescribir el mapa de teclado |
| B15 | Helpers `Ya()/Va()/Xa()/Wa()` (curvas de daño/DPS del arsenal) | script 6 | conservar: son genéricos de arma, no de dado |

### 3.C — Código que debe **conservarse intacto**

| # | Elemento | Ubicación |
|---|---|---|
| C1 | Persistencia y guardados: `dd_save_v1`, `dmo_floor_v32`, `dd_refuge_record_v1`, `dmodisco_currency_v1`, `dmodisco_upgrades_v1`, `dmodisco_ach_v1`, `dmodisco_best_*`, `dmodisco_hist_v3`, `dmo_victories_v214`, `dmo_secret_route_v32`, `dmodisco_weapon_prestige_v1`, `dmo_roll_v271`, **`dd.dice.v1`** | scripts 6, 16, 19, 29, 32 |
| C2 | Personajes, enemigos, jefes (`Ta`, `Ye`, `Ao`, `Ue`, `sr`, `ir`, `f`/`lu`) | script 6 |
| C3 | Escenarios, mazmorras, prefabs (`DD_ROOM_GENERATION`, floorgen, `DD_PREFAB_WORLD`, `DD_HUB_LAYOUT`) | scripts 2, 5, 21, 22 |
| C4 | Recursos (`__HD_DATA` 161 claves, `DD_ASSETS` 277 entradas, 14 categorías) | scripts 4, 16 |
| C5 | Sistemas narrativos (`DD_REFUGE_RECORD`, `DD_CINE`, `DD_OPENING`, `DD_HUB.speak`, rumores/flags) | scripts 19, 29, 30, 31 |
| C6 | Infraestructura de campaña FASE 01 (`DD_HUB`, journal, recovery, `STORAGE.PERMANENT`) | scripts 6, 29, 32 |
| C7 | Economía independiente CR (`Dt.credits`) y Fichas de Neón (`dmodisco_currency_v1`, `se`) | scripts 6, 32 |
| C8 | Física, cámara base, colisiones, roll, boost, hit-stop, slow-mo | script 6 |
| C9 | `lu` (daño86) como **pipeline único de daño** | script 6 |
| C10 | `__DD_BRIDGE` (contrato congelado) | script 6 |
| C11 | `DD_DICE_FEEDBACK.poseClock/react` (efecto visual usado por el renderer) — **reubicar, no borrar** | scripts 13, 18 |
| C12 | `DD_COMBAT_FEEL.config` (parámetros de *feedback*) mientras haya consumidores | scripts 10, 6, 13 |

### 3.D — Interfaces que deben **sustituirse**

| # | Interfaz actual | Sustituto propuesto | Notas |
|---|---|---|---|
| D1 | Ruta de disparo (dado) | Disparo con `ja`/`Oa` + `ph()`/`wa` + `Ih()` | §4.2 |
| D2 | `Q` = sobrecargar dado | Acción secundaria de arma (recarga/tiro de habilidad) | reasignación explícita |
| D3 | `Z` = inspeccionar cara | Cambio de arma (pistola ↔ espada) | §4.3 |
| D4 | Tarjeta «bomba» | Consumible real o habilidad de acción | depende de D.3 de campaña |
| D5 | Indicador de runas en HUD | Indicador de arma + combo + ventana de cancelación | §4.4 |
| D6 | Feedback de impacto «COMPÁS ×N» ligado al dado | Feedback genérico de impacto (§4.8) | ya existe `Tp/vs/di` |
| D7 | Indicadores de vida/escudo (`#dd-hud-hp-fill`, `#dd-hud-sh-fill`, `#dd-hud-hearts`) | **Se conservan**; sólo se desacopla su origen del dado | conservar |
| D8 | `#shot-choice-overlay` | Pantalla de mejora de arma/habilidad (o retirar) | decisión de diseño |
| D9 | Tienda de dados | Armería de acción (reutiliza `cd()`/`zh()`/`Eo()`) | no duplicar economía |

### 3.E — Dependencias críticas

| Tipo | Elemento | Estado |
|---|---|---|
| Callback crítico | `ddDiceWorld.hit` → `lu.applyEnemy/applyBoss` + `Ep(...,"dice")` | **única ruta de daño/muerte del dado**; no borrar sin sustituto |
| Evento | `Ep(e,a,t)` → `recordCampaignBossDefeat` → `DD_HUB.recordCampaignEvent` | intacto; el tag `"dice"` en el string de muerte no se usa para progresión |
| Evento DOM | `dd-campaign-recovery` | campaña |
| Variable global | `window.DD_DICE`, `window.DD_DICE_*`, `window.DD_COMBAT_FEEL` | 88 refs |
| Variable del motor | `ye` (jugador), `Ta`, `wa`, `Ia`, `Pa`, `zr`, `Dt`, `Oa`, `ja`, `Ha`, `Ka`, `mo`, `zt`, `pe`, `Yc`, `zi` | compartidas |
| Persistencia | `dd.dice.v1` (`{marks,id,runes}` vía `save`) | no migrar ni borrar |
| Muerte y recompensas | `Ep` (pago CR + loot), `na`, `Qh`, `Dt.credits` | preservar |
| Referencias entre scripts | s6→s10/11/12/13/14; s18→s12/13/14; s32→s9/10/14; s29→s14 | cadena completa en §2 |

---

## 4. Dependencias que podrían romperse durante la retirada

| # | Si se retira… | Se rompe… | Mitigación |
|---|---|---|---|
| R1 | `DD_DICE` sin tocar s18 | `drawProtagonist` calcula `armed = !window.DD_DICE && …`; al desaparecer el global **se activaría** la capa de arma, que hoy no está validada con la postura `die` | pasar a `armed` controlado por estado explícito, no por existencia del global |
| R2 | `ddDiceTick` | el frame pierde el único consumidor de `fa/Aa/Mu.fire`; **no queda disparo** | implementar disparo antes de retirar |
| R3 | `DD_DICE_FEEDBACK` | `DD_WORLD` (s18) llama `poseClock`/`react`; `pe`-shake sólo se aplica dentro de `camera(g)` | separar `shakeReact` neutral y registrar el shake en `pe` |
| R4 | `DD_DICE_FEEDBACK.reset()` | `fp()` y `ddDiceTick` lo llaman; si desaparece, `reset` de run lanza excepción | guardas `?.` explícitas + reubicar reset |
| R5 | `DD_COMBAT_FEEL` | `s11` (`modifier`), `s12` (`accents`), `s13` (`config.hold/lifetime/camera`), `s6` (`config.volume/music/comboStep`), `s32` (`hint`) | congelar `config` en un módulo de parámetros de *feedback* |
| R6 | `Ka.offered` / `DD_DICE.offers` | `et()` abre `#shot-choice-overlay`; retirar el overlay exige neutralizar `et/at/Hh/qh` juntos | retirar en bloque |
| R7 | `ddEtching` | `Hh()` y `Xh()` (botín `weapon`/`variant`) lo usan; sin él, el pago de botín lanza | sustituir antes de borrar |
| R8 | `tp()` | `KeyQ`, botón mando 4/LB y `xu()` (pickups) lo usan | reasignar acción y efecto de pickups |
| R9 | `window.DD_DICE.prime()` en `xu()` | pickups `turret`/`companion` quedan sin efecto | darles efecto real |
| R10 | Tienda de s32 | `DD_HUB.triggerStation('armory')` abre `DD_UI.openShop()`; sin tienda, la estación queda muerta | sustituir por armería de acción |
| R11 | `dd.dice.v1` | `DD_UI.STORAGE.PERMANENT` lo enumera para borrado; quitarlo deja un save huérfano no borrable | mantener la entrada o plan de datos aparte |
| R12 | `DD_DICE.d` en `resolvePlayerPose` | la rama `die` selecciona la postura de brazos; su desaparición cambia el aspecto por defecto | validar visualmente antes de retirar |
| R13 | `DD_DICE.update` en `ddDiceTick` | el RNG `ue` y el *beat* `ddFeelBeat` dependen del tick | desacoplar el *beat* musical del dado |

---

## 5. Sistemas reutilizables para el nuevo combate

Resumen ejecutivo: **la infraestructura de acción existe casi por completo; lo que falta es (a) volver a conectar el disparo y (b) añadir resolución de golpe cuerpo a cuerpo.** No hay que construir un motor nuevo.

| Necesidad (encargo §4) | Pieza existente | Reutilización | Hueco real |
|---|---|---|---|
| 1. Cuerpo a cuerpo con espada | rig `c085/c086/c089/c094/c095/c096/c111–c115`; `WEAPON_OVERRIDES.cat11="espadas_guadanas_asta"`; animación de 3 fases `meleeT/meleeDur/meleeCombo`; arco de 145° | **Animación y arte listos** | **No hay hitbox/daño**: `meleeT` sólo pinta el arco; no existe `meleeHit` ni llamada a `lu.applyEnemy` |
| 2. Combate a distancia con pistolas | `ja` (**121 armas**), `Oa`, `cd()`, `ph()`, `Ih()`, `wa`, `Ha.muzzle`, sprites HD `weapons/` | **Motor completo** | Ruta de disparo neutralizada (`wd` → dado) |
| 3. Alternancia y encadenamiento | `cd(wid)` (equipar con `swapT0`), `Dt.owned/slots`, `Ha.prevW` (animación de cambio) | Listo | Falta input de cambio (`Z` hoy es «inspeccionar cara») |
| 4. Combos y cancelación | `we/Te` (combo de kills, máx 12), `Cs()` hit-stop, `pAnim.meleeCombo % 3`, `fe/he` slow-mo | Parcial | No existe ventana de cancelación de ataque |
| 5. Esquiva direccional | `zt` (0.32 s, CD 0.9 s, i-frames 0.2 s, dirección por input), `dh()`, `ch()` | **Completo y ya validado por diseño §2 de FASE 01** | Nada (sólo `energy()` del dado toca `rollCD`) |
| 6. Movilidad y recuperación de control | `sh()`, `ye.vx/vy/speed`, `op()` boost, `jc.ejectFromGaps`, `lc/Fc` | Completo | Nada |
| 7. Detección de impactos y daño | `lu.applyEnemy/applyBoss/compute`, `Ih()` (swept-circle), `nu()` (multiplicador), `Ku/Zu` (daño directo) | **Completo** | Sólo falta invocarlo desde el cuerpo a cuerpo |
| 8. Feedback visual y sonoro | `Tp`, `vs`, `di`, `Ra/Da/Sa`, `pe` (shake), `ge` (hit-stop), `zi.flashAllowed`, `DD_DICE_FEEDBACK.react/poseClock` | Completo | Desacoplar de `DD_DICE_FEEDBACK` |
| 9. Cámara | `N` (zoom dinámico + *lead* por `aimAngle`), `Q()`, `setPaused`, cine `DD_CINE.camera` | **Top-down 2.5D ya implementada** | *Tercera persona en profundidad real*: **no existe** (§8, riesgo X2) |
| 10. IA de enemigos | `Ta`, tipos y estados, `cf` (láser con aviso y huida), `wh/Th/Sh/du`, `Gr` (director) | Completo | Los adds no tienen «ventana de exposición» explícita (§8, riesgo X4) |
| 11. Compañeros individuales | `Dr`/`zr` (orbe compañero, dispara a `Td()`), `Pa` (torretas), pickup `"companion"` | **Prototipo funcional** | No hay compañero «individual» con nombre/estado propio (§8, riesgo X5) |

---

## 6. Arquitectura propuesta del RPG de acción

> Diseño a nivel de integración. **No implementado.** Los nombres `DD_COMBAT`, `ddMelee`, `ddWeapon` son propuestas de nomenclatura, no código existente.

### 6.1 Principios

1. **Un único pipeline de daño** (`lu`) y **un único pipeline de muerte** (`Ep` → D.1). Nada de rutas paralelas.
2. **La campaña nunca aprende qué arma mató**: `Ep` ya recibe el tag y D.1 lo ignora. Se mantiene así.
3. **Sin segunda FSM**: el estado de combate se expresa en `pAnim` + `ye` + `Oa`, como hoy.
4. **Todo lo nuevo es aditivo y reversible** por bandera, para poder comparar contra el estado actual.

### 6.2 Flujo de ataque propuesto

```
input (clic/RT) ──▶ ddWeapon.fireRequested
                      │
        ┌─────────────┴──────────────┐
        ▼                            ▼
  arma tipo melee             arma tipo ranged
  (cat11 espadas/melee)       (cat11 pistolas/rifles/…)
        │                            │
  ddMelee.swing()              Oa.cooldown (Ba)
   · meleeT/meleeDur            · multishot/pierce/spread
   · meleeCombo (0..2)          · Oa.damage*(1+xo(w))*o
   · arcHit(aim, 145°, reach)   · instanciar en `wa` con
        │                         weaponId/weaponSerial
        ▼                            ▼
  lu.applyEnemy(t, dmg*nú(t), {weaponId})   ← MISMO pipeline
        │                            │
        └────────────┬───────────────┘
                     ▼
        if hp<=0 → Ep(t,false,"weapon:"+id+":"+serial)
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
  D.1 recordCampaignBossDefeat   pago CR + loot (nativo)
```

### 6.3 Alternancia y encadenamiento

- **Swap inmediato** con `cd(wid)`; `Ha.swapT0` ya produce la animación de cambio.
- **Cancelación**: `meleeT` interrumpible en la fase de recuperación (>78 % del arco); el disparo puede cancelar el `meleeT` restante si `Oa.cooldown ≤ 0`.
- **Encadenamiento espada→pistola**: el golpe melee incrementa `pAnim.meleeCombo`; el primer disparo tras `meleeCombo===2` recibe el multiplicador `nu()` sin crear estado nuevo.
- **Ventanas**: `zt` (esquiva) sigue siendo la única invulnerabilidad. No se introducen i-frames de combate.

### 6.4 Impacto, daño y feedback

- **Melee**: caja en arco (`hf`/`Zs` ya existen para el láser y el sweep del jefe) con `r = reach` y `arc = 145°` (constante ya usada por la animación).
- **Ranged**: `Ih(a, t)` (swept-circle) ya resuelve el barrido de `wa`.
- **Feedback**: `Tp` (texto), `vs` (partículas), `di` (audio), `ge` (hit-stop), `pe` (shake) — todos nativos y ajenos al dado.
- **Requisito de accesibilidad**: `Yc.reduced` y `zi.st.flash/shake` deben gobernar cada efecto nuevo (hoy parte del feedback del dado ya los respeta).

### 6.5 Cámara

- Se conserva el modelo actual (orto-2.5D con zoom + *lead*). Es coherente con un RPG de acción de arena.
- **[HIPÓTESIS]** Una «tercera persona con seguimiento real» (rotación de horizonte, profundidad 3D) exigiría rehacer el render 2D de todo el juego y rompería colisiones, prefabs y arte; **no se recomienda**. La propuesta es mantener la cámara actual y mejorar sólo el *shake*, el *lead* y el encuadre de combate.

### 6.6 IA enemiga compatible

- Se conservan tipos y estados. Se añade (fase F de la arquitectura de FASE 01) **ventana de exposición** tras ataque, sin nuevas velocidades ni dash.

### 6.7 Conexión con la campaña (lo que el nuevo combate necesitará)

| Hecho | Necesita |
|---|---|
| Victoria de Residente | nada nuevo: `Ep` ya lo emite (D.1 probado con el dado y con fixtures) |
| Victoria de Núcleo/Arquitecto | nada nuevo (mismo camino) |
| Progresión de círculos | `DD_HUB.recordCampaignEvent` (existe) |
| Recompensas | **PENDIENTE y fail-closed**: `awardOnce` sin adaptador real de CR/✦ |
| Arranque por círculo | **PENDIENTE (B)**: `startRunAt(idx)` no existe |
| Retorno desde hito | **PENDIENTE (D.3)** |
| Redada | **PENDIENTE (D.3)** |

**Regla de este plan:** el nuevo combate **no** debe implementar adaptadores de premio ni simular recompensas. Mientras C y el adaptador no existan, todo claim permanece fail-closed y visible como pendiente.

---

## 7. Riesgos técnicos y de compatibilidad

| # | Riesgo | Evidencia | Severidad | Mitigación |
|---|---|---|---|---|
| X1 | **Retirar el dado deja el juego sin arma.** `wd`/`nd` es el único productor de disparo; `ddDiceTick` es su único disparador | `wd=function(){return nd()}`; `ddDiceTick` en `Tf()` | **Crítica** | Implementar disparo real **antes** de tocar `DD_DICE` |
| X2 | «Tercera persona» no existe; el motor es top-down 2.5D | `N.zoom/look`, render 2D, prefabs 2D | **Alta (de expectativa)** | Acordar el alcance de cámara (§6.5) |
| X3 | El cuerpo a cuerpo es **solo visual** | `meleeT` no dispara daño | Alta | Añadir resolución de arco sobre `lu` |
| X4 | `DD_DICE_FEEDBACK` es a la vez *feedback* del dado y del render de enemigos/jefes | s18 `poseClock/react` | Media | Extraer `DD_HIT_FEEL` neutral antes de borrar |
| X5 | Compañero = orbe simple (`Dr`), no compañero individual con estado | `zr`, `Dr`, `Vf()` | Media | Diseñar entidad propia; el orbe no es suficiente |
| X6 | Modelo de vida por **vidas** (3 ♥) y escudo, no por barra de RPG | `ve/Me`, `Ee`, `#dd-hud-hearts` | Media (diseño) | Decisión de producto, no técnica |
| X7 | `dd.dice.v1` y su entrada en `STORAGE.PERMANENT` | s32 | Baja-media | Preservar; plan de datos con confirmación |
| X8 | `Ka` (runas) alimenta `Wa()/Za()` usados por `getWeaponStats` del puente | s06 | Media | Sustituir por mejoras explícitas si se retira `Ka` |
| X9 | Riesgo de **doble input** durante la transición (dado + arma) | `ddDiceTick` ya consume `fa/Aa/Mu.fire` | Alta | Conmutador exclusivo, nunca ambos |
| X10 | Guardado/récords: `dmodisco_best_*` miden puntuación con combo de dados | s06 | Baja | Conservar; redefinir sólo con autorización |
| X11 | Rendimiento: `Tf()` es un solo frame de ~1,7 MB minificado; añadir sistemas sin perfilado es arriesgado | tamaño de s06 | Media | Perfilar con `w.perf()` existente |
| X12 | Tests: **no hay runner** en el repo; los harness de FASE 01 eran efímeros en `/tmp` | FASE 01 §11 | Alta (proceso) | Fijar harness versionado antes de tocar código |
| X13 | Clon shallow: no se puede auditar el histórico previo a `0133b3a` | `.git/shallow` | Baja | Pedir `fetch --unshallow` si se necesita trazabilidad |

---

## 8. Orden recomendado de implementación

Diseñado para que **nunca** exista un estado en el que el juego no pueda atacar.

| Fase | Objetivo | Toca | Reversible | Criterio de salida |
|---|---|---|---|---|
| **P0 — Arnés de pruebas** | runner de sintaxis + smoke de puente | sólo `/tests` nuevo | sí | 31/31 parseo + smoke verde |
| **P1 — Armería conectada** | rehabilitar disparo real (`Oa`+`ph`+`wa`+`Ih`) **en paralelo** al dado | s06 (`Tf`) | sí (bandera) | matar enemigo con `M1911` y registrar campaña |
| **P2 — Melee con daño** | `ddMelee`: arco + `lu.applyEnemy` + `Ep` | s06 | sí | espada mata y registra `resident_clear_cN` |
| **P3 — Alternancia y cancelación** | `Z` = cambio de arma; cancelación de recuperación | s06, s32 | sí | swap espada↔pistola sin doble input |
| **P4 — Desacoplar feedback** | extraer `poseClock/react/config` del dado; shake neutral en `pe` | s06, s13, s18 | sí | enemigos y jefes reaccionan sin `DD_DICE` |
| **P5 — HUD/UI de acción** | tarjetas de habilidad, HUD de arma, estación `prepare` | s29, s32 | sí | HUD sin referencias a «dado» |
| **P6 — Retirada de `DD_DICE`** | scripts 9-14, `ddDiceTick`, tienda, overlay de runas | s06, s9-s14, s32 | **no** (por rama) | juego completo sin `DD_DICE` y sin regresión de guardados |
| **P7 — C (economía/claims) y B/D.3** | adaptador real de premios, `startRunAt`, retorno y redada | s06, s29, s30, s32 | sí | claims con recibo durable |

**No invertir P6 y P5:** retirar la UI antes de tener HUD de acción deja al jugador sin lectura de arma.

---

## 9. Plan de pruebas y criterios de aceptación

### 9.1 Pruebas estáticas (obligatorias en cada cambio)

1. `node --check` de los 32 bloques extraídos → **31 deben parsear** (7 es licencia).
2. Conteo de símbolos: al final de P6, `DD_DICE|DD_DICE_*|DD_COMBAT_FEEL|ddDiceWorld` = **0** fuera de comentarios.
3. `git diff --check`.
4. Verificación de SHA-256 de recursos (ningún cambio en `__HD_DATA`/`MANIFEST`).

### 9.2 Matriz funcional por fase

| Caso | Esperado | Fase |
|---|---|---|
| Disparo con `M1911` mata `dancer` y sube `Dt.credits` | sí | P1 |
| Combo de arma: 3 golpes de espada → tercer golpe con `nu()` | sí | P2 |
| Espada mata un Residente → `resident_clear_cN` **exactamente una vez** | sí | P2 |
| Swap espada↔pistola en 0.13 s sin segundo disparo fantasma | sí | P3 |
| Esquiva: `zt` 0.32/0.9/0.2 intactos | sí | P1-P3 |
| `prefers-reduced-motion` desactiva shake/flash nuevos | sí | P2-P4 |
| Enemigo muerte-duplicada **no** registra campaña (`Ep` devuelve `false`) | sí | P1-P2 |
| Fuga de storage: victoria queda `pending`, nunca `registered` | sí | P1-P2 |
| Guardados intactos tras P6: `dd_campaign_progress_v1`, `dd.dice.v1`, `dmodisco_*` | sí | P6 |
| Partida completa 10 círculos + Arquitecto sin `DD_DICE` | sí | P6 |
| Doble input prevenido (dado y arma nunca activos a la vez) | sí | P3 |
| Accesibilidad: todos los avisos nuevos legibles sin color | sí | P2-P5 |

### 9.3 Criterios de aceptación de la FASE 02 (sólo auditoría)

- [x] Estado del repo y commit verificados por hash.
- [x] 32 módulos inventariados con líneas y orígenes.
- [x] 88 referencias a dados localizadas y clasificadas.
- [x] Callbacks `ddDiceWorld` documentados uno a uno.
- [x] Clasificación A/B/C/D/E con rutas y funciones.
- [x] Riesgos de retirada enumerados.
- [x] Sistemas reutilizables mapeados con su hueco real.
- [x] Arquitectura propuesta y orden de implementación.
- [x] **Ningún archivo de runtime modificado.**

---

## 10. Diferencias entre hallazgos comprobados e hipótesis

**Comprobado (lectura estática reproducible + `node --check`):**
- `DD_DICE` es un arma funcional con daño real (`ddDiceWorld.hit` → `lu`).
- La ruta de disparo nativa está **neutralizada a propósito** (`wd = () => nd()` donde `nd = wd` original del dado); `Ha.shotSerial++` **no existe en el código**, por lo que `pAnim` nunca entra en estado `melee`/`shoot` por disparo.
- ~~El cuerpo a cuerpo tiene **animación pero no daño**.~~ **CORREGIDO el 2026-12-10 en §11: la espada SÍ hace daño** por la ruta nativa del proyectil (`melee50`, bala de vida corta + `lu.applyEnemy` + `Ep`). Lo que falta es el arco de tajo y el combo de tres golpes.
- La cámara es orto-2.5D con zoom y *lead*, no tercera persona.
- El render del protagonista usa `armed = !window.DD_DICE`, de modo que el arma sólo se dibuja **cuando el dado no existe**.
- `DD_DICE_FEEDBACK.camera` es la única fuente de sacudida de cámara en partida.
- Los pickups `turret`/`companion` hoy sólo sobrecargan el dado.
- Existe un compañero-orbe (`Dr`) y torretas (`Pa`), no un compañero individual.
- La campaña D.1/D.2 está desacoplada del arma y funciona con cualquier tag de muerte.

**Hipótesis (requiere prueba en navegador antes de aceptar):**
- Que reactivar `wd` sin más baste para un disparo jugable (puede faltar el `shotSerial`/`Ha` que sí existía en la versión previa; **[HIPÓTESIS]** el incremento se perdió en la minificación o vive en una rama no alcanzable).
- Que `meleeT` con `meleeCombo` sea suficiente para animar combos de espada sin retoques de arte.
- Que el *orbe* compañero pueda evolucionar a compañero individual sin tocar IA de enemigos.
- Que la cámara actual satisfaga la expectativa de «tercera persona» del encargo.
- Que `Yc.reduced` cubra todos los efectos nuevos sin revisión manual.

---

## Anexo A — Correspondencia entre los 88 puntos de referencia y su consumidor

| Script | Refs | Consumidor concreto |
|---|---:|---|
| 6 | 45 | `ddDiceTick`, `ddEtching`, `tp`, `Kh`, `xu`, `Hu`, `ddCancelPointer`, `rp`, `fp`, `ddDiceWorld.*`, `Tf`, `Pf`, `et/at/Hh/Xh`, `ddInstallMeter`, `ddFeelBeat` |
| 9 | 1 | exporta `DD_DICE_GEOMETRY` |
| 10 | 4 | `api.inspect` (debug), `DD_COMBAT_FEEL` |
| 11 | 3 | `contact/resolve`, `DD_COMBAT_FEEL.modifier/resolve` |
| 12 | 2 | `DD_DICE_MOTION`, `DD_COMBAT_FEEL` en `accents` |
| 13 | 4 | `DD_DICE_FEEDBACK`, `DD_COMBAT_FEEL.config.hold/lifetime/camera` |
| 14 | 7 | `DD_DICE` (raíz), `DD_DICE_GEOMETRY`, `RULES`, `MOTION`, `FEEDBACK`, `COMBAT_FEEL`, `dd.dice.v1` |
| 18 | 9 | `resolvePlayerPose` (`die`), `drawProtagonist` (`armed`), `MELEE` choreography, `poseClock`, `react` |
| 29 | 1 | `speak('prepare')` |
| 32 | 5 | `renderShop`, `DD_DICE_GEOMETRY.draw`, `DD_COMBAT_FEEL.hint`, HUD (`die.runes`), `STORAGE.PERMANENT` |

## Anexo B — Artefactos de la auditoría (no incorporados al repositorio)

- Extracción de los 32 bloques: `/tmp/dd02/js/s01.js … s32.js`.
- Índice de bloques: `/tmp/dd02/blocks.json`.
- Mapa de las 88 referencias con contexto: `/tmp/dd02/refs.txt`.
- Estos artefactos son efímeros y no forman parte del entregable versionado; el presente documento es autocontenido.

---

**Este documento se detiene aquí. No se ha autorizado ni ejecutado ninguna modificación de código, recurso, guardado o interfaz. Se espera autorización expresa para comenzar la implementación por fases (P0 en adelante).**

---

## 11. Revisión de la auditoría tras la implementación de P1 y P2 (2026-12-10)

Este apartado se añade **después** de haber trabajado sobre el motor. Registra
las afirmaciones de este documento que la ejecución ha confirmado, matizado o
desmentido, para que el documento no siga afirmando cosas falsas.

| Afirmación de la auditoría | Estado tras la verificación |
|---|---|
| `wd()` no crea ninguna bala; `Wa`/`Za`/`tt`/`ot` sin consumidor | **Confirmado.** Corregido en P1. |
| `Ha.shotSerial++` no existe en el código | **Confirmado** (no existía en el motor); P1 lo incrementa en `ddWeaponFired`. |
| El cuerpo a cuerpo tiene animación pero **no daño** | **DESMENTIDO.** Las armas `melee50` disparan un proyectil de vida corta (espada láser: `dmg 101`, `speed 340`, `life .35`) que mata por `lu.applyEnemy` → `Ep`. Medido: impacto a 60/100/150/200 px, ninguno a 300 px; baja contabilizada. Falta el arco de tajo y el combo de 3 golpes, no el daño. |
| Reactivar `wd` basta para un disparo jugable | **Matizado.** Bastó para disparar, pero la firma real de `tt(e,a,t,o,r)` obligó a corregir el orden de argumentos: sin eso el abanico se abría 223,5° con perdigones hacia atrás. También hubo que retirar el `coldEcho71` forzado. |
| La campaña D.1/D.2 está desacoplada del arma y funciona con cualquier tag de muerte | **Confirmado y ampliado.** `Ep` está parcheado para llamar a `recordCampaignBossDefeat(e, true)` solo cuando el maestro acepta la muerte; el tag `weapon:<id>:<serial>` de P1 llega intacto. |
| Hipótesis: `meleeT`/`meleeCombo` basta para animar combos de espada | **Sigue siendo hipótesis.** `meleeCombo` existe y cicla 0→1→2, pero no dispara daño propio ni `nu()`. |

### 11.1 Defectos nuevos encontrados al auditar P1

| Id | Severidad | Defecto | Estado |
|---|---|---|---|
| N1 | **P0** | `weaponRig.setWeapon/equip` escribían `Yo.weapon` a mano: `Dt.slots[id]` quedaba sin crear y el siguiente `Tf()` moría en `Dt.slots[Yo.weapon].rank`, congelando la simulación. | **Corregido** (P2, ver `DEADBEAT_DISCO_FASE_02_P2_EQUIPAR_Y_BOCAJARRO.md`), B16/S21 |
| N2 | **P2** | El perdigón nacía en la boca del arma: un enemigo en contacto (entre hombro y boca) no recibía ningún impacto. M1911: inmune hasta ≈29 px del centro. | **Corregido** (ancla del tramo inicial al hombro), B17/S22 |
| N3 | P3 | `getWeaponsList()` cae al `[]` de reserva porque el rig congelado no expone `catalog`; el puente no tiene consumidores. | **No corregido** (sin impacto en runtime) |
| N4 | P3 | `Ih()` devuelve `0` (impacto) cuando el origen del segmento ya está dentro del círculo; el caso real de bocajarro lo cubre N2. | **No requiere cambio**; se cubre con B17 |
| N5 | P3 | `window.DD_WEAPON_FIRE_V1` desactiva el disparo; con el disparo desactivado el arma vuelve a ser decorativa **y la única fuente de daño es el dado**. La bandera se conserva a propósito (reversión). | Aceptado por diseño |

### 11.2 Alcance real de FASE 02 a esta fecha

| Fase del §8 | Estado |
|---|---|
| **P0** arnés de pruebas | **Hecho** (2 suites, 68 comprobaciones) |
| **P1** armería conectada | **Hecho** y publicado (PR #2) |
| **P2** melee con daño | **Parcial**: el daño ya existe por proyectil (arco y combo pendientes) |
| **P3** alternancia/cancelación con `Z` | **No hecho** (`Z` sigue en `Kh()`, el dado) |
| **P4** desacoplar feedback (`DD_DICE_FEEDBACK.camera`) | **No hecho** |
| **P5** HUD/UI de acción | **No hecho** |
| **P6** retirada de `DD_DICE` | **No hecho** (51 referencias en código) |
| **P7** economía/claims + B/D.3 | **No hecho** |

**Por tanto FASE 02 NO puede declararse cerrada:** de las ocho fases del plan hay
una hecha, una parcial y seis sin empezar; el juego sigue dependiendo de
`DD_DICE` para el `Z`, la sacudida de cámara y el HUD de acción.
