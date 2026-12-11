# RECUPERACIÓN E INTEGRACIÓN — INFORME DE INVESTIGACIÓN

**Estado: INVESTIGACIÓN COMPLETADA. Ninguna operación de escritura ejecutada.**
No se ha mergeado, rebasado ni empujado nada. `HEAD` sigue en `0ef4f84`, árbol
de trabajo limpio, verificado con `git status --short` vacío.

**Conclusión en una línea:** no hay nada perdido ni nada que integrar. Mi rama
contiene **más** trabajo que el remoto y es **estrictamente superior**; el
"conflicto" que reporté era un artefacto de un clon superficial, no una
divergencia de contenido.

---

## 1. Grafo de historia

```
                    (grafted: clon superficial, profundidad 1)
                             ↓
  0133b3a ● main, origin/main, origin/HEAD   "Fase 01: consolidación"
          │
          ├──────────── RAMA A · remota (origin/arena/cc4231e7-combicompleta)
          │   a596d64  feat(combat): restore native pistol firing
          │   efc5bbe  P1 FASE 02: correcciones de la auditoría
          │   936dd6d  docs(P1): manifiesto SHA-256
          │   168fdb1  P2 FASE 02: equipar por cd() y geometría a bocajarro
          │   dde7024  FASE 02: combate cuerpo a cuerpo de DEVICDEAD
          │   d2ea07a  FASE 02 - P3: seis comportamientos de armas
          │   a0accc0  docs(P3): hash del commit de P3
          │   1f7656a  docs(P3): cerrar P3
          │   57f0fdb  docs(P3): ubicación de la suite       ← origin/rama
          │
          └──────────── RAMA B · local (arena/cc4231e7-combicompleta)
              1b18d35  P4.1: arquetipos hostigador y guardián
                       (capturó P1+P2+P3+P3.1+P3.2+P4.0+P4.0.1+P4.0.2+P4.1)
              0ef4f84  P4.2: matriz T01–T12                  ← HEAD
```

**Ancestro común:** `0133b3a`. Es el único punto de unión, y es el borde del
clon superficial (`.git/shallow` contiene exactamente `0133b3a`). No hay ningún
otro ancestro compartido porque el historial anterior a `0133b3a` no está en el
clon.

**Divergencia real:** `merge-base --is-ancestor` da **NO** en ambos sentidos, de
ahí que `git push` rechazara por fast-forward. Pero esa divergencia es de
**commits**, no de **contenido** — ver §3.

**Ramas solicitadas que NO existen** (ni local ni remotamente, ni en
`packed-refs`, ni en tags, ni en objetos sueltos):

| Rama pedida | Estado |
|---|---|
| `main` / `origin/main` | existen, ambos en `0133b3a` |
| `arena/cc4231e7-combicompleta` | local `0ef4f84`, remoto `57f0fdb` |
| **`arena/p402-damage-normalization`** | **NO EXISTE en ningún sitio** |
| **`arena/p41-enemy-archetypes`** | **NO EXISTE** (el remoto `09ded51` que citaba mi memoria anterior tampoco está en el clon) |

Las refs del clon son exactamente cinco: las tres de arriba más `origin/HEAD`.

---

## 2. Procedencia de cada fase

Punto clave: **los commits de P3.1 a P4.0.2 nunca llegaron a este repositorio.**
Comprobado con `git cat-file -e` sobre cada hash:

| Fase | Commit esperado | ¿Existe objeto? | Dónde vive el contenido |
|---|---|---|---|
| P1 | `efc5bbe`, `936dd6d` | **SÍ** | rama remota + rama local |
| P2 | `168fdb1` | **SÍ** | rama remota + rama local |
| P3 | `d2ea07a`, `a0accc0`, `1f7656a`, `57f0fdb` | **SÍ** | rama remota + rama local |
| P3 (combate cuerpo a cuerpo) | `dde7024` | **SÍ** | rama remota + rama local |
| **P3.1** | `5c06b38` | **NO** | sólo como contenido dentro de `1b18d35` |
| **P3.2** | `e876d21` | **NO** | sólo como contenido dentro de `1b18d35` |
| **P4.0** | `5401e5c` | **NO** | sólo como contenido dentro de `1b18d35` |
| **P4.0.1** | `038c847` | **NO** | sólo como contenido dentro de `1b18d35` |
| **P4.0.2** | `83fc81f` | **NO** | sólo como contenido dentro de `1b18d35` |
| P4.1 | `1b18d35` | SÍ | rama local |
| P4.2 | `0ef4f84` | SÍ | rama local |

**Qué pasó exactamente:** al crear `1b18d35`, el índice contenía ya P1–P4.1
completos (15239 inserciones, 27 ficheros, incluidos `p31_integration.js`,
`p32_lifecycle.js`, `p402_damage_scale.js`, `p40_CONTRATO_IA.md`). Es decir, el
árbol de trabajo arrastraba todo el trabajo previo sin commitear, y ese commit lo
capturó de golpe.

**Consecuencia que hay que decir sin adornos:** la granularidad de la historia
de P3.1→P4.0.2 **se perdió**; no es recuperable desde este clon porque los
objetos no existen. El *contenido* sí está íntegro y verificado (§3). Si en
algún momento existió otro clon con esos commits, sólo desde allí se podrían
recuperar como objetos.

---

## 3. Integridad — verificado por contenido, no por presencia en Git

Regla que pediste aplicar: no basta que el commit aparezca. Cada sistema se ha
comprobado **ejecutando su suite** contra el árbol actual.

### 3.1 Suites (todas en verde sobre `0ef4f84`)

| Sistema | Suite | Resultado |
|---|---|---|
| P1 · puesta en marcha | `p1_boot_engine.js` | **PASS 17/17** |
| P1 · disparo | `p1_weapon_fire.js` | **PASS 51/51** |
| P2 · equipar y bocajarro | `p2_devicdead_combat.js` | **PASS 10/10** |
| P3 · arsenal DEVICDEAD | `p3_devicdead_weapons.js` | **PASS 28/28** |
| P3.1 · reinicio | `p31_integration.js` | **PASS 12/12** |
| P3.2 · ciclo de vida / melee | `p32_lifecycle.js` | **PASS 18/18** |
| P4.0.2 · escala de daño | `p402_damage_scale.js` | **PASS 17/17** |
| P4.0.2 · precisión IA | `p402_ai_accuracy.js` | **PASS 8/8** |
| P4.1 · arquetipos | `p41_archetypes.js` | **PASS 26/26** |
| P4.2 · matriz T01–T12 | `p42_contract_matrix.js` | **PASS 12/12** |

Total: **199 asertos en verde, 0 en rojo.**

### 3.2 Marcadores directos en el motor (`DEADBEAT24.html`)

| Marca | Esperado | Encontrado |
|---|---|---|
| `cone.dmgScale` (P4.0.2) | 3,68 | `cone: { dmgScale: 3.68` ✔ |
| `rocket.dmgScale` (P4.0.2) | 2,6 | `rocket: { radius: 100, dmgScale: 2.6` ✔ |
| constante `unit` (P4.0.2) | 23 | `unit: 23` ✔ |
| `ddMeleeResetState` (P3.2) | presente | 2 apariciones ✔ |
| `DD_ARCHETYPES` (P4.1/P4.2) | presente | 17 apariciones ✔ |

### 3.3 Veredicto de integridad

**Ningún sistema falta y ninguno está degradado.** La única diferencia de
contenido entre las dos ramas en todo el repositorio es *una*, y va a favor de
mi rama:

`tools/qa/p3_devicdead_weapons.js` — mi versión incorpora la corrección de
P4.0.2 (V1 deja de comparar `rocketMul` contra 0,7 y lo compara contra 2,6, con
la justificación en el comentario). **La versión remota es la anterior a
P4.0.2.** Fusionar tomando el remoto habría retrocedido esa corrección: eso es
exactamente lo que detecté en el intento previo y por lo que lo revertí.

---

## 4. Archivos divergentes

Comparación `origin/rama` ↔ `HEAD`:

| Tipo | Ficheros |
|---|---|
| **Idénticos** | `p1_boot_engine.js`, `p1_weapon_fire.js`, `p2_devicdead_combat.js`, `reference/devidead.html`, todas las docs de P1/P2/P3 |
| **Sólo en mi rama** | 9 ficheros de P3.1–P4.2: `p31_integration.js`, `p32_lifecycle.js`, `p402_damage_scale.js`, `p402_ai_accuracy.js`, `p41_archetypes.js`, `p41_balance.js`, `p41_harness.js`, `p42_contract_matrix.js`, `p42_t10_child.js`, más 6 documentos de FASE 04 |
| **Divergente (1)** | `tools/qa/p3_devicdead_weapons.js` — remoto = pre-P4.0.2, mío = post-P4.0.2 |
| **Divergente mayor** | `DEADBEAT24.html` — 533 líneas de diferencia; mío tiene P1–P4.2, el remoto sólo hasta P3 (0 apariciones de `DD_ARCHETYPES`) |

### Manifiesto SHA-256

`docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt` verificado entero (17 entradas):

- **16 correctas.**
- **1 desfasada:** `tools/qa/p3_devicdead_weapons.js` — el manifiesto fija el
  hash **anterior** a P4.0.2 (`2bef0b5e…`) y el fichero real es `b06900fd…`.

No hay ficheros ausentes. El manifiesto **no incluye el motor** por diseño (es un
manifiesto de FASE 02, no del binario), así que no hay que regenerar el hash de
`DEADBEAT24.html` ahí; sí hay que **reparar esa única línea** para que el
manifiesto vuelva a cuadrar consigo mismo.

---

## 5. Riesgos de las cuatro estrategias

| | Estrategia | Riesgo | Veredicto |
|---|---|---|---|
| **A** | Recuperar línea desde `main` | **Nulo**, pero inútil: `main` = `0133b3a`, el ancestro común. Recuperar desde ahí significaría **rehacer P1→P4.2 entero** (199 asertos) partiendo de cero. | Descartada |
| **B** | Rebase selectivo sobre `origin/rama` | **Alto y sin beneficio.** Rebase reescribe `1b18d35` y `0ef4f84`; los 11 conflictos caen sobre el motor minificado (1,8 MB), que es justo lo que prohibiste resolver automáticamente. Y el resultado sería *peor*: `origin/rama` está 9 commits por detrás en contenido. | Descartada |
| **C** | Cherry-pick de commits identificados | **Imposible en parte.** Los commits de P3.1–P4.0.2 **no existen** como objetos: no hay nada que hacer cherry-pick. De los que existen (P1/P2/P3), su contenido **ya está** en mi rama; el cherry-pick daría "empty commit" en 9 de 9. | Descartada |
| **D** | Fusionar ramas completas | **Riesgo real y evitable.** Un merge de `origin/rama` en `HEAD` produciría los mismos 11 conflictos del motor, y una resolución mal hecha revierte P4.0.2 (ya pasa en el intento previo: V1 vuelve a comparar `rocketMul` con 0,7). | **No recomendada** |

### El problema real no es de integración de código

Es de **relación entre ramas**. `origin/arena/cc4231e7-combicompleta` está 9
commits **por detrás** en contenido. Recuperar esa historia (P1–P3 como commits
propios) no añade ni una línea de código nueva; sólo recupera **granularidad de
autoría** (P1, P2, P3 aparecerían como commits separados en vez de disueltos
dentro de `1b18d35`).

### Estrategia recomendada: **D acotada — merge con `-s ours` sobre la historia, y sólo si te importa la autoría**

Hay que elegir entre dos cosas incompatibles:

1. **Contenido correcto ya** (mi rama es la buena) → basta publicarla.
2. **Autoría preservada** (P1/P2/P3 como commits) → hay que hacer un merge que
   una las dos historias **sin tocar el árbol**.

La forma de conseguir ambas sin conflicto ni pérdida:

```
git merge -s ours origin/arena/cc4231e7-combicompleta -m "unir historia P1-P3 con P1-P4.2; el árbol se queda en P4.2 (contenido superior: incluye P4.0.2)"
```

`-s ours` (estrategia `ours`, **no** `-X ours`) declara el merge resuelto a favor
de mi árbol **sin mirar el otro lado**, así que **no hay conflicto del motor y
no hay riesgo de revertir nada**. `origin/rama` pasa a ser ancestro, el `push`
deja de necesitar `--force`, y la historia de P1–P3 se conserva como commits
alcanzables.

Contrapartida honesta: `-s ours` **descarta los cambios del otro lado** en el
merge. En este caso eso es exactamente lo deseado (el otro lado está por detrás),
pero implica que los 9 commits de P1–P3 quedarán en el grafo como *no
efectivos*: su contenido real proviene de `1b18d35`, no de ellos. Si alguien
hiciera `git log` vería la historia duplicada. Es feo, pero es **seguro y
reversible**.

### Alternativa si prefieres historia limpia antes que autoría: **reconstruir**

Rehacer P1, P2 y P3 como commits propios aplicando parche a parche sobre
`origin/rama` y luego encima P3.1→P4.2 desde mi rama. Da una historia impecable,
pero exige resolver el motor a mano commit a commit y verificar los 199 asertos
en cada paso. Es la opción **más lenta y con más superficie de error**, y no
aporta nada funcional.

### Lo que NO recomiendo en ningún caso

- `git push --force`: prohibido por ti y además innecesario con la opción del merge.
- Merge normal (sin `-s ours`): 11 conflictos en el minificado, riesgo directo de
  revertir P4.0.2.
- Rebase: reescribe mis dos commits y me obliga a resolver el motor a mano para
  acabar con el mismo contenido.

---

## 6. Comandos exactos previstos (NO EJECUTADOS)

Pendientes de tu autorización expresa. Nada de esto se ha corrido.

**Paso 0 — reparar el manifiesto (independiente de todo lo demás):**
```
cd /home/user/combicompleta
sha256sum tools/qa/p3_devicdead_weapons.js
# sustituir en docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt la línea de
# tools/qa/p3_devicdead_weapons.js (2bef0b5e… -> b06900fd…)
git add docs/DEADBEAT_DISCO_FASE_02_SHA256SUMS.txt
git commit -m "docs(P3): actualizar el hash de la suite tras la corrección de escala de P4.0.2"
```

**Paso 1 — unir historia sin tocar el árbol (opción recomendada):**
```
git merge -s ours origin/arena/cc4231e7-combicompleta \
  -m "unir la historia de P1-P3 con P1-P4.2; el árbol se queda en P4.2"
```

**Paso 2 — verificación antes de publicar (199 asertos):**
```
for s in p1_boot_engine p1_weapon_fire p2_devicdead_combat p3_devicdead_weapons \
         p31_integration p32_lifecycle p402_damage_scale p402_ai_accuracy \
         p41_archetypes p42_contract_matrix; do
  printf '%-26s ' "$s"; node tools/qa/$s.js 2>&1 | grep -E '^PASS [0-9]+/|^asertos' | tail -1
done
git diff HEAD@{1} HEAD --stat   # debe estar vacío: el merge no cambia contenido
```

**Paso 3 — publicar sin forzar:**
```
git push origin arena/cc4231e7-combicompleta
```

**Criterio de aborto:** si en el paso 2 alguna suite baja de su cuenta actual
(17/51/10/28/12/18/17/8/26/12), se detiene y se vuelve con
`git reset --hard 0ef4f84`. El merge es de un solo commit y no toca el árbol, así
que la vuelta atrás es exacta.

---

## 7. Resumen para decidir

1. **No se ha perdido nada de código.** Los 199 asertos cubren P1, P2, P3, P3.1,
   P3.2, P4.0.2, P4.1 y P4.2, y todos pasan en mi rama.
2. **Lo único perdido es granularidad de commits** de P3.1→P4.0.2, y es
   irrecuperable desde este clon porque los objetos no existen.
3. **Las ramas `p402-damage-normalization` y `p41-enemy-archetypes` no existen**;
   sólo hay tres refs vivas además de `origin/HEAD`.
4. **El remoto está por detrás, no por delante.** Mi rama es la fuente de verdad.
5. **Hay un defecto menor real:** una línea del manifiesto SHA-256 apunta al
   hash anterior a P4.0.2.
6. **La única decisión que tienes que tomar** es si quieres preservar la autoría
   de P1/P2/P3 en el grafo (merge `-s ours`, 1 comando, riesgo nulo de contenido)
   o si te da igual y prefieres publicar mi rama tal cual (requiere `--force`,
   que está prohibido). Con la restricción de "no push forzado", **la opción del
   merge `-s ours` es la única que cumple todas tus condiciones y conserva los
   commits**.
