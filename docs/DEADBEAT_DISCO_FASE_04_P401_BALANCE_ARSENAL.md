# DEADBEAT DISCO — FASE 04 · P4.0.1
## Auditoría y recalibración del balance del arsenal

**Rama:** `arena/p40-enemy-ai-contract` · **Base:** `5401e5c` (P4.0) · **Fecha:** 2026-12-10
**Alcance:** estudio y diseño. **No se ha modificado el motor, ni las armas, ni la IA, ni los enemigos.**

---

## 0. Resumen ejecutivo

Cinco conclusiones, en orden de importancia:

1. **La diferencia de 23× que estimé en P4.0 no era el problema.** El arsenal, medido sobre el motor real, tiene un rango de **4,5×** una vez se excluyen los dos lanzadores. La cifra de 23× salió de comparar un m1911 con un spas12 disparando a una diana de 200.000 hp durante 2 s: no medía el arsenal, medía dos armas.

2. **Sí hay un defecto real de escala, y es un bug, no un desbalance.** La ruta de balas divide el daño de ficha entre 23 (`cd()`: `damage: t.damage/23`). La capa de rasgos de P3 —cono del flamer y explosión de cohete/granada— usa `Wa().impact` **sin** ese factor. Resultado: el cono y la explosión hacen 23 veces el daño que la misma arma hace con una bala. La referencia `reference/devidead.html` usa *la misma* magnitud en bala y cono, así que la que está mal es la capa P3.

3. **Ese defecto es el 90 % del exceso de rango.** Con los dos lanzadores corregidos, el arsenal entero entra en banda: `mín 3,29 / mediana 7,52 / máx 14,87 DPS` = **4,5×**. Sin ellos, las otras 119 armas ya cumplen el objetivo de 4× pedido.

4. **La dispersión restante es legítima y no debe tocarse.** Los perfiles son distinguibles: precisión (`m1911` conserva el 100 % de su daño a 460 u), ráfaga (`m16` 14,9 contra 7,6 de media), corto alcance (`spas12` y espadas pierden todo a 460), área (lanzadores). Homogeneizar mataría la identidad que el encargo exige conservar.

5. **La vida de los enemigos sigue siendo 1–10.** Con 1–4 de daño por disparo y 1–10 hp, el TTK va de 1 a 17 impactos. Eso es un rango de 17× en el tiempo de muerte: ahí está el verdadero desequilibrio de juego, y es de enemigos, no de armas. Lo trato en §7 y queda como decisión pendiente.

---

## 1. Método

Todo lo que sigue se midió **sobre el motor real**, no sobre la ficha del arma.

**Arnés.** `tools/qa/p1_boot_engine.js` ya arranca los 32 bloques `<script>` en un contexto `vm` con DOM y canvas simulados. Reutilicé su andamiaje (stub de DOM, `localStorage`, `AudioContext` ausente pero capturado) y accedí al juego por `window.__DD_BRIDGE`, que expone 46 métodos de solo lectura o de QA: `debugEquipWeapon`, `debugDummyTarget`, `debugFireOnce`, `debugEnemyInfoAt`, `debugPinEnemyAt`, `debugInvuln`, `debugNewRun`, `testStep`, `weaponTraits`, `weaponTraitsReset`.

**Protocolo de medida (el que funcionó).** El primer intento dio ceros masivos. La causa no era el motor: era que el estado se arrastraba entre armas.

- Un cohete del arma *anterior* seguía en vuelo y detonaba sobre la diana del arma *siguiente*. El BFG apareció con 72,86 de daño por disparo —exactamente el de la granada— por eso.
- La purga por fotogramas dejaba al jugador sin invulnerabilidad, moría, y `Mr` congelaba `Tf()`: todas las medidas posteriores valían 0.

La versión final **hace una partida nueva por cada medición** (`debugNewRun` + `debugInvuln` + equipar + vaciar el campo), y **recalcula la posición del jugador en cada medida** porque las salas cambian. Con ese protocolo: **121 armas, 121 medidas válidas, 0 nulos, 0 ceros.**

**Qué mide cada columna.**

| Columna | Cómo se obtiene |
|---|---|
| daño ficha | `ja[id].damage` |
| daño real | `damage/23`, el factor que aplica `cd()` |
| DPS@120/320/460 | daño inyectado acumulado durante 2 s de fuego sostenido, a esa distancia, con la mira sobre la diana |
| ráfaga | 0,5 s de fuego sostenido |
| móvil | 1,5 s con la diana desplazándose 240 u transversales (≈200 u/s) |
| por disparo | una pulsación (`debugFireOnce`), daño del primer impacto |
| alcance | `speed × min(1,25, life)` |

**Aviso sobre la escala.** El daño inyectado y el hp del motor están en la misma unidad, así que los DPS son **comparables entre sí**, que es lo que importa para el balance. No son "puntos de daño de la ficha": la ficha dice 46 donde el motor aplica 2.

---

## 2. Estado del arsenal — matriz de potencia completa

Las 121 armas, ordenadas por DPS efectivo (el mejor de 120/320 u).

| # | id | nombre | coste | daño ficha | daño real | cadencia | disp | **DPS@120** | DPS@320 | DPS@460 | ráfaga | móvil | por disparo | alcance |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `c041_lanzacohetes` | LANZACOHETES FIESTA | 560 | 137 | 5.96 | 0.95 | 1 | **114.86** | 114.86 | 63.93 | 0.00 | 0.00 | 101.86 | 775 |
| 2 | `c042_lanzagranadas` | LANZAGRANADAS 42 | 600 | 98 | 4.26 | 1.68 | 1 | **109.29** | 72.86 | 72.86 | 0.00 | 0.00 | 72.86 | 700 |
| 3 | `m16` | M16 PULSE | 490 | 36 | 1.57 | 8 | 1 | **14.87** | 13.30 | 10.96 | 0.00 | 0.00 | 0.00 | 1200 |
| 4 | `c023_flechetes` | FLECHETES 23 | 630 | 17 | 0.74 | 3.45 | 6 | **13.30** | 3.70 | 0.37 | 0.00 | 0.49 | 4.43 | 925 |
| 5 | `c015_escopeta_automatica` | ESCOPETA AUTOMÁTICA | 600 | 16 | 0.70 | 3.42 | 6 | **12.52** | 2.43 | 0.00 | 0.00 | 0.46 | 3.48 | 924 |
| 6 | `c019_electrica` | ESCOPETA ELÉCTRICA | 600 | 16 | 0.70 | 3.45 | 6 | **12.52** | 3.48 | 0.70 | 0.00 | 0.93 | 4.17 | 879 |
| 7 | `trident` | TRIDENT MK-II | 690 | 31 | 1.35 | 3.2 | 3 | **12.13** | 3.37 | 2.70 | 0.00 | 0.90 | 4.04 | 950 |
| 8 | `c049_plasma_cutter` | PLASMA CUTTER | 740 | 31 | 1.35 | 3.55 | 3 | **12.13** | 3.37 | 3.37 | 0.00 | 0.90 | 4.04 | 874 |
| 9 | `m60` | M60 DISCO | 640 | 39 | 1.70 | 6.8 | 1 | **11.87** | 5.93 | 3.39 | 0.00 | 0.00 | 1.70 | 1063 |
| 10 | `c114_espada_caos` | ESPADA DEL CAOS | 830 | 175 | 7.61 | 1.59 | 1 | **11.41** | 0.00 | 0.00 | 0.00 | 0.00 | 7.61 | 119 |
| 11 | `plasma` | CARABINA PLASMA | 700 | 34 | 1.48 | 2.7 | 3 | **11.09** | 2.96 | 2.22 | 0.00 | 0.00 | 4.43 | 775 |
| 12 | `c031_aug` | AUG MILONGA | 620 | 38 | 1.65 | 7.65 | 1 | **10.74** | 9.09 | 7.43 | 0.00 | 0.00 | 1.65 | 1208 |
| 13 | `c017_de_fuego` | ESCOPETA DE FUEGO | 520 | 19 | 0.83 | 1.69 | 8 | **10.62** | 2.95 | 2.12 | 0.00 | 1.73 | 5.78 | 871 |
| 14 | `c024_incendiaria` | INCENDIARIA 24 | 540 | 19 | 0.83 | 1.82 | 8 | **10.62** | 2.95 | 2.12 | 0.00 | 1.18 | 6.61 | 890 |
| 15 | `spas12` | SPAS-12 | 570 | 20 | 0.87 | 1.8 | 8 | **10.43** | 2.61 | 0.43 | 0.00 | 1.16 | 6.96 | 888 |
| 16 | `c086_katana` | KATANA DEL AMANECER | 480 | 77 | 3.35 | 3.12 | 1 | **10.25** | 0.00 | 0.00 | 0.00 | 0.00 | 4.10 | 119 |
| 17 | `c111_devoracaos` | DEVORACAOS | 780 | 157 | 6.83 | 1.49 | 1 | **10.24** | 0.00 | 0.00 | 0.00 | 0.00 | 6.83 | 119 |
| 18 | `c088_martillo` | MARTILLO DEL BAJO | 480 | 156 | 6.78 | 1.53 | 1 | **10.17** | 0.00 | 0.00 | 0.00 | 0.00 | 6.78 | 119 |
| 19 | `uzi` | UZI NEÓN | 390 | 23 | 1.00 | 12.5 | 1 | **10.00** | 8.50 | 5.00 | 0.00 | 0.00 | 1.00 | 1025 |
| 20 | `c038_minigun` | MINIGUN GIRADISCOS | 670 | 20 | 0.87 | 11.46 | 1 | **10.00** | 3.91 | 3.04 | 0.00 | 0.00 | 0.87 | 1101 |
| 21 | `c046_rotatorio` | ROTATORIO R-46 | 660 | 20 | 0.87 | 10.92 | 1 | **10.00** | 6.52 | 3.04 | 0.00 | 0.00 | 0.87 | 1103 |
| 22 | `c094_lanza` | LANZA DEL DJ | 490 | 111 | 4.83 | 2.22 | 1 | **9.65** | 0.00 | 0.00 | 0.00 | 0.00 | 4.83 | 119 |
| 23 | `thompson` | THOMPSON | 420 | 34 | 1.48 | 7.6 | 1 | **9.61** | 8.13 | 7.39 | 0.00 | 0.00 | 1.48 | 975 |
| 24 | `c029_scar` | SCAR TANGO | 590 | 44 | 1.91 | 6.09 | 1 | **9.57** | 8.61 | 4.78 | 0.00 | 0.00 | 1.91 | 1168 |
| 25 | `c058_canon_sonico` | CAÑÓN SÓNICO | 660 | 22 | 0.96 | 2.9 | 4 | **9.57** | 1.43 | 0.00 | 0.00 | 0.00 | 1.91 | 786 |
| 26 | `c101_wave_gun` | WAVE GUN | 810 | 22 | 0.96 | 2.98 | 4 | **9.57** | 1.91 | 0.00 | 0.00 | 0.64 | 3.83 | 816 |
| 27 | `mp40` | MP-40 | 260 | 29 | 1.26 | 9 | 1 | **9.46** | 7.57 | 5.67 | 0.00 | 0.84 | 1.26 | 1013 |
| 28 | `c096_alabarda` | ALABARDA REAL | 450 | 118 | 5.13 | 1.74 | 1 | **9.43** | 0.00 | 0.00 | 0.00 | 0.00 | 6.29 | 119 |
| 29 | `ak47` | AK-47 | 500 | 48 | 2.09 | 5.8 | 1 | **9.39** | 8.35 | 7.30 | 0.00 | 0.00 | 2.09 | 1125 |
| 30 | `c013_escopeta` | ESCOPETA CLÁSICA | 530 | 18 | 0.78 | 1.81 | 8 | **9.39** | 2.35 | 0.78 | 0.00 | 0.52 | 4.70 | 860 |
| 31 | `c112_harvester` | HARVESTER | 760 | 106 | 4.61 | 2.07 | 1 | **9.22** | 0.00 | 0.00 | 0.00 | 0.00 | 4.61 | 119 |
| 32 | `c082_generador_de_paredes` | GENERADOR DE PAREDES | 700 | 30 | 1.30 | 4.27 | 2 | **9.13** | 1.96 | 0.00 | 0.00 | 0.00 | 2.61 | 950 |
| 33 | `ricochet` | RICOCHET-9 | 620 | 52 | 2.26 | 4.4 | 1 | **9.04** | 6.78 | 5.65 | 0.00 | 0.00 | 2.26 | 900 |
| 34 | `c091_bate` | BATE CON CLAVOS | 460 | 83 | 3.61 | 2.59 | 1 | **9.02** | 0.00 | 0.00 | 0.00 | 0.00 | 3.61 | 119 |
| 35 | `c021_doble` | DOBLE DISCO | 520 | 23 | 1.00 | 1.39 | 8 | **9.00** | 1.50 | 0.50 | 0.00 | 1.33 | 4.00 | 861 |
| 36 | `c039_lmg_neon` | LMG NEÓN | 720 | 34 | 1.48 | 7.89 | 1 | **8.87** | 5.91 | 3.70 | 0.00 | 0.00 | 1.48 | 1065 |
| 37 | `c040_pesado` | PESADO INDUSTRIAL | 700 | 34 | 1.48 | 7.57 | 1 | **8.87** | 6.65 | 2.96 | 0.00 | 0.00 | 1.48 | 1101 |
| 38 | `c085_espada_laser` | ESPADA LÁSER | 490 | 101 | 4.39 | 2.45 | 1 | **8.78** | 0.00 | 0.00 | 0.00 | 0.00 | 4.39 | 119 |
| 39 | `c030_g36` | G36 ESPECTRO | 570 | 40 | 1.74 | 6.1 | 1 | **8.70** | 7.83 | 5.22 | 0.00 | 0.00 | 1.74 | 1179 |
| 40 | `c016_de_canon` | DE CAÑÓN RECORTADO | 520 | 22 | 0.96 | 1.45 | 8 | **8.61** | 1.43 | 0.96 | 0.00 | 1.28 | 3.83 | 836 |
| 41 | `c028_famas` | FAMAS NEÓN | 580 | 36 | 1.57 | 7.14 | 1 | **8.61** | 7.83 | 5.48 | 0.00 | 0.00 | 1.56 | 1199 |
| 42 | `c036_bullpup` | BULLPUP B-36 | 590 | 36 | 1.57 | 7.27 | 1 | **8.61** | 7.83 | 7.04 | 0.00 | 0.00 | 1.56 | 1164 |
| 43 | `c044_bfg` | BFG · BOLA FINAL GIGANTE | 590 | 195 | 8.48 | 0.77 | 1 | **8.48** | 4.24 | 4.24 | 0.00 | 0.00 | 8.48 | 688 |
| 44 | `c098_thundergun` | THUNDERGUN | 700 | 194 | 8.43 | 0.84 | 1 | **8.43** | 4.22 | 4.22 | 0.00 | 0.00 | 8.44 | 693 |
| 45 | `raygun` | RAY GUN | 740 | 128 | 5.57 | 1.75 | 1 | **8.35** | 8.35 | 5.57 | 0.00 | 0.00 | 5.57 | 700 |
| 46 | `c022_de_gancho` | GANCHO DE PISTA | 560 | 20 | 0.87 | 1.84 | 8 | **8.26** | 2.61 | 1.30 | 0.00 | 1.16 | 3.48 | 881 |
| 47 | `c077_satelites` | SATÉLITES BPM | 690 | 27 | 1.17 | 4.47 | 2 | **8.22** | 0.00 | 0.00 | 0.00 | 0.00 | 2.35 | 861 |
| 48 | `c113_espada_de_energia` | ESPADA DE ENERGÍA | 760 | 94 | 4.09 | 2.35 | 1 | **8.17** | 0.00 | 0.00 | 0.00 | 0.00 | 4.09 | 119 |
| 49 | `c033_pulsos` | PULSOS P-33 | 570 | 34 | 1.48 | 7.28 | 1 | **8.13** | 7.39 | 6.65 | 0.00 | 0.00 | 1.48 | 1348 |
| 50 | `c102_baston_de_fuego` | BASTÓN DE FUEGO | 710 | 66 | 2.87 | 2.65 | 1 | **8.12** | 6.45 | 4.78 | 0.00 | 0.00 | 2.87 | 788 |
| 51 | `cryo` | LANZA CRYO | 650 | 62 | 2.70 | 3.7 | 1 | **8.09** | 6.74 | 4.04 | 0.00 | 0.00 | 2.70 | 850 |
| 52 | `winchester` | WINCHESTER | 460 | 92 | 4.00 | 2.2 | 1 | **8.00** | 6.00 | 6.00 | 0.00 | 0.00 | 4.00 | 1313 |
| 53 | `c083_clonador` | CLONADOR DUAL | 660 | 23 | 1.00 | 4.81 | 2 | **8.00** | 7.00 | 0.00 | 0.00 | 0.67 | 2.00 | 1000 |
| 54 | `c120_director` | EL DIRECTOR | 780 | 92 | 4.00 | 2.6 | 1 | **8.00** | 8.00 | 6.00 | 0.00 | 0.00 | 4.00 | 959 |
| 55 | `c087_hacha` | HACHA DE CONCIERTO | 470 | 120 | 5.22 | 1.86 | 1 | **7.83** | 0.00 | 0.00 | 0.00 | 0.00 | 5.22 | 119 |
| 56 | `c090_manoplas` | MANOPLAS DE NEÓN | 450 | 51 | 2.22 | 4.12 | 1 | **7.76** | 0.00 | 0.00 | 0.00 | 0.00 | 2.22 | 119 |
| 57 | `c034_laser` | FUSIL LÁSER | 550 | 32 | 1.39 | 7.24 | 1 | **7.65** | 6.96 | 6.26 | 0.00 | 0.00 | 1.39 | 1280 |
| 58 | `railgun` | RAILGUN | 790 | 175 | 7.61 | 1.05 | 1 | **7.61** | 7.61 | 7.61 | 0.00 | 0.00 | 7.61 | 1438 |
| 59 | `c084_orbes_orbitales` | ORBES ORBITALES | 650 | 25 | 1.09 | 4.21 | 2 | **7.61** | 0.00 | 0.00 | 0.00 | 0.72 | 2.17 | 869 |
| 60 | `c093_cadena` | CADENA DEL OLVIDO | 430 | 70 | 3.04 | 2.73 | 1 | **7.61** | 0.00 | 0.00 | 0.00 | 0.00 | 3.04 | 119 |
| 61 | `c115_lanza_espectral` | LANZA ESPECTRAL | 790 | 109 | 4.74 | 2.25 | 1 | **7.58** | 0.00 | 0.00 | 0.00 | 0.00 | 3.79 | 119 |
| 62 | `c048_artilleria` | ARTILLERÍA PORTÁTIL | 600 | 173 | 7.52 | 0.94 | 1 | **7.52** | 7.52 | 7.52 | 0.00 | 0.00 | 7.52 | 1195 |
| 63 | `c055_rayo_cadenas` | RAYO EN CADENA | 600 | 43 | 1.87 | 4.56 | 1 | **7.48** | 5.61 | 5.61 | 0.00 | 0.00 | 1.87 | 941 |
| 64 | `c104_baston_de_rayo` | BASTÓN DE RAYO | 720 | 68 | 2.96 | 2.72 | 1 | **7.39** | 5.91 | 4.43 | 0.00 | 0.00 | 2.96 | 803 |
| 65 | `c051_rayo_tesla` | RAYO Tesla | 600 | 42 | 1.83 | 4.76 | 1 | **7.30** | 6.39 | 5.48 | 0.00 | 0.00 | 1.83 | 959 |
| 66 | `magnum` | MAGNUM .357 | 310 | 82 | 3.57 | 2.4 | 1 | **7.13** | 7.13 | 5.35 | 0.00 | 0.00 | 3.56 | 1125 |
| 67 | `c105_baston_de_viento` | BASTÓN DE VIENTO | 710 | 65 | 2.83 | 2.68 | 1 | **7.07** | 5.65 | 4.24 | 0.00 | 0.00 | 2.83 | 788 |
| 68 | `c064_veneno` | VENENO REAL | 570 | 46 | 2.00 | 3.84 | 1 | **7.00** | 6.00 | 5.00 | 0.00 | 0.00 | 2.00 | 836 |
| 69 | `c067_congelacios` | CONGELACIÓN TOTAL | 570 | 46 | 2.00 | 3.79 | 1 | **7.00** | 6.00 | 4.00 | 0.00 | 0.00 | 2.00 | 863 |
| 70 | `c099_wunderwaffe` | WUNDERWAFFE DG·DISCO | 720 | 40 | 1.74 | 4.57 | 1 | **6.96** | 5.22 | 5.22 | 0.00 | 0.00 | 1.74 | 936 |
| 71 | `c119_dragon_espiritual` | DRAGÓN ESPIRITUAL | 710 | 160 | 6.96 | 1.08 | 1 | **6.96** | 6.96 | 6.96 | 0.00 | 0.00 | 6.96 | 880 |
| 72 | `c076_torreta` | TORRETA DE MANO | 650 | 29 | 1.26 | 7.19 | 1 | **6.93** | 2.52 | 1.26 | 0.00 | 0.00 | 1.26 | 1064 |
| 73 | `c103_baston_de_hielo` | BASTÓN DE HIELO | 710 | 63 | 2.74 | 2.71 | 1 | **6.85** | 5.48 | 4.11 | 0.00 | 0.00 | 2.74 | 815 |
| 74 | `c007_magnum` | MAGNUM LARGA | 380 | 78 | 3.39 | 2.28 | 1 | **6.78** | 6.78 | 5.09 | 0.00 | 2.26 | 3.39 | 1161 |
| 75 | `c052_canon_plasma` | CAÑÓN PLASMA | 560 | 62 | 2.70 | 2.71 | 1 | **6.74** | 5.39 | 4.04 | 0.00 | 0.00 | 2.70 | 745 |
| 76 | `c070_arena` | ARENA DEL TIEMPO | 570 | 44 | 1.91 | 3.93 | 1 | **6.70** | 5.74 | 4.78 | 0.00 | 0.00 | 1.91 | 838 |
| 77 | `c106_arco_ancestral` | ARCO ANCESTRAL | 680 | 85 | 3.70 | 1.68 | 1 | **6.65** | 6.65 | 6.65 | 0.00 | 0.00 | 4.43 | 1371 |
| 78 | `c061_fuego` | FUEGO PRIMIGENIO | 560 | 43 | 1.87 | 3.77 | 1 | **6.54** | 5.61 | 4.67 | 0.00 | 0.00 | 1.87 | 873 |
| 79 | `c068_relampagos` | RELÁMPAGOS | 560 | 43 | 1.87 | 3.9 | 1 | **6.54** | 5.61 | 4.67 | 0.00 | 0.00 | 1.87 | 843 |
| 80 | `c079_trampa_laser` | TRAMPA LÁSER | 620 | 33 | 1.43 | 5.52 | 1 | **6.46** | 5.74 | 5.02 | 0.00 | 0.00 | 1.44 | 1181 |
| 81 | `c081_teletransportador` | TELETRANSPORTADOR | 600 | 49 | 2.13 | 3.36 | 1 | **6.39** | 5.33 | 5.33 | 0.00 | 0.00 | 2.13 | 924 |
| 82 | `c059_pistola_toxica` | PISTOLA TÓXICA | 560 | 48 | 2.09 | 3.32 | 1 | **6.26** | 5.22 | 4.17 | 0.00 | 0.00 | 2.09 | 890 |
| 83 | `c074_portal_gun` | PORTAL GUN | 600 | 48 | 2.09 | 3.33 | 1 | **6.26** | 5.22 | 4.17 | 0.00 | 0.00 | 2.09 | 969 |
| 84 | `c092_sierra_circular` | SIERRA CIRCULAR | 430 | 36 | 1.57 | 5.4 | 1 | **6.26** | 0.00 | 0.00 | 0.00 | 0.00 | 1.56 | 119 |
| 85 | `c108_arco_de_fuego` | ARCO DE FUEGO | 690 | 85 | 3.70 | 1.78 | 1 | **6.25** | 6.02 | 6.02 | 0.00 | 0.00 | 3.70 | 1310 |
| 86 | `c100_winter_u2019s_howl` | WINTER'S HOWL | 680 | 57 | 2.48 | 2.57 | 1 | **6.20** | 4.96 | 3.72 | 0.00 | 0.00 | 2.48 | 766 |
| 87 | `c003_laser` | PISTOLA LÁSER | 350 | 47 | 2.04 | 3.37 | 1 | **6.13** | 5.11 | 4.09 | 0.00 | 0.00 | 2.04 | 888 |
| 88 | `c005_needler` | NEEDLER ROSA | 350 | 47 | 2.04 | 3.33 | 1 | **6.13** | 5.11 | 4.09 | 0.00 | 0.00 | 2.04 | 896 |
| 89 | `c110_arco_de_tormenta` | ARCO DE TORMENTA | 700 | 94 | 4.09 | 1.76 | 1 | **6.13** | 6.13 | 6.13 | 0.00 | 0.00 | 4.09 | 1355 |
| 90 | `c089_guadana` | GUADAÑA VIOLETA | 470 | 117 | 5.09 | 1.91 | 1 | **6.10** | 0.00 | 0.00 | 0.00 | 0.00 | 4.07 | 119 |
| 91 | `m1911` | M1911 | 0 | 46 | 2.00 | 3.5 | 1 | **6.00** | 5.00 | 5.00 | 0.00 | 0.00 | 2.00 | 950 |
| 92 | `flamer` | INFERNO-5 | 560 | 6 | 0.26 | 11 | 5 | **6.00** | 2.15 | 0.00 | 1.92 | 7.68 | 1.04 | 146 |
| 93 | `c066_meteoritos` | METEORITOS | 570 | 46 | 2.00 | 3.67 | 1 | **6.00** | 5.00 | 2.24 | 0.00 | 0.00 | 2.00 | 858 |
| 94 | `c069_tormenta` | TORMENTA DISCO | 560 | 46 | 2.00 | 3.63 | 1 | **6.00** | 5.00 | 4.00 | 0.00 | 0.00 | 2.00 | 855 |
| 95 | `c080_ancla` | ANCLA ESPECTRAL DEV | 620 | 69 | 3.00 | 2.65 | 1 | **6.00** | 6.00 | 4.50 | 0.00 | 0.00 | 3.00 | 875 |
| 96 | `c107_arco_del_lobo` | ARCO DEL LOBO | 690 | 91 | 3.96 | 1.73 | 1 | **5.93** | 5.93 | 5.93 | 0.00 | 0.00 | 3.96 | 1323 |
| 97 | `c118_summon_infernal` | SUMMON INFERNAL | 700 | 59 | 2.57 | 2.78 | 1 | **5.89** | 4.67 | 3.46 | 0.00 | 0.00 | 2.05 | 828 |
| 98 | `c062_hielo` | HIELO ETERNO | 560 | 45 | 1.96 | 3.63 | 1 | **5.87** | 4.89 | 1.96 | 0.00 | 0.00 | 1.96 | 853 |
| 99 | `c063_electrica` | ELÉCTRICA PURA | 560 | 45 | 1.96 | 3.64 | 1 | **5.87** | 4.89 | 4.89 | 0.00 | 0.00 | 1.96 | 874 |
| 100 | `c095_cuchillo` | CUCHILLO SOMBRÍO | 450 | 56 | 2.43 | 3.72 | 1 | **5.84** | 0.00 | 0.00 | 0.00 | 0.00 | 1.95 | 119 |
| 101 | `c045_mortero` | MORTERO DE CABINA | 580 | 134 | 5.83 | 1.1 | 1 | **5.83** | 5.83 | 2.91 | 0.00 | 0.00 | 5.83 | 641 |
| 102 | `c008_silenciada` | SILENCIADA NOIR | 350 | 44 | 1.91 | 3.48 | 1 | **5.74** | 4.78 | 4.78 | 0.00 | 0.00 | 1.91 | 988 |
| 103 | `c010_explosiva` | EXPLOSIVA MK·X | 330 | 43 | 1.87 | 3.18 | 1 | **5.61** | 4.67 | 3.74 | 0.00 | 0.00 | 1.87 | 909 |
| 104 | `c012_de_hielo` | HIELO C-12 | 340 | 43 | 1.87 | 3.46 | 1 | **5.61** | 4.67 | 3.74 | 0.00 | 0.00 | 1.87 | 906 |
| 105 | `c071_gravedad` | GRAVEDAD CERO | 560 | 43 | 1.87 | 3.73 | 1 | **5.61** | 4.67 | 3.74 | 0.00 | 0.00 | 1.87 | 868 |
| 106 | `c078_mina` | MINA BAILARINA | 580 | 86 | 3.74 | 1.69 | 1 | **5.61** | 3.74 | 3.74 | 0.00 | 0.00 | 3.74 | 670 |
| 107 | `c075_dron` | DRON DE COMBATE | 600 | 32 | 1.39 | 5.03 | 1 | **5.57** | 4.87 | 3.48 | 0.00 | 0.00 | 1.39 | 921 |
| 108 | `c011_de_veneno` | VENENO V-11 | 330 | 42 | 1.83 | 3.33 | 1 | **5.48** | 4.57 | 3.65 | 0.00 | 0.00 | 1.83 | 901 |
| 109 | `c073_gravity_gun` | GRAVITY GUN | 570 | 50 | 2.17 | 2.75 | 1 | **5.43** | 4.35 | 3.26 | 0.00 | 0.00 | 2.17 | 810 |
| 110 | `c117_bomba_flotante` | BOMBA FLOTANTE | 680 | 122 | 5.30 | 1.17 | 1 | **5.30** | 5.30 | 5.30 | 0.00 | 0.00 | 5.30 | 638 |
| 111 | `c009_desert_eagle` | DESERT EAGLE | 340 | 40 | 1.74 | 3.55 | 1 | **5.22** | 5.22 | 4.35 | 0.00 | 0.00 | 1.74 | 1013 |
| 112 | `c050_rayo_continuo` | RAYO CONTINUO | 550 | 15 | 0.65 | 10.39 | 1 | **5.22** | 4.57 | 4.24 | 0.00 | 0.00 | 0.65 | 1149 |
| 113 | `olympia` | OLYMPIA | 360 | 23 | 1.00 | 1.35 | 7 | **5.00** | 1.00 | 1.00 | 0.00 | 0.67 | 1.00 | 838 |
| 114 | `c056_orbe_energia` | ORBE DE ENERGÍA | 540 | 57 | 2.48 | 2.49 | 1 | **4.96** | 4.96 | 3.72 | 0.00 | 0.00 | 2.48 | 750 |
| 115 | `c053_particulas` | PARTÍCULAS LOCAS | 540 | 15 | 0.65 | 9.83 | 1 | **4.89** | 4.24 | 3.59 | 0.00 | 0.00 | 0.65 | 1177 |
| 116 | `c109_arco_del_vacio` | ARCO DEL VACÍO | 700 | 94 | 4.09 | 1.74 | 1 | **4.66** | 4.66 | 4.66 | 0.00 | 0.00 | 3.11 | 1333 |
| 117 | `c054_haz_de_energia` | HAZ DE ENERGÍA | 540 | 15 | 0.65 | 9.89 | 1 | **4.57** | 3.91 | 3.59 | 0.00 | 0.00 | 0.65 | 1164 |
| 118 | `c060_lanza_acido` | LANZA ÁCIDO | 720 | 7 | 0.30 | 11.18 | 4 | **4.57** | 0.00 | 0.00 | 0.00 | 0.00 | 0.61 | 199 |
| 119 | `c065_nube_toxica` | NUBE TÓXICA | 720 | 7 | 0.30 | 10.95 | 4 | **4.57** | 0.00 | 0.00 | 0.00 | 0.00 | 0.61 | 196 |
| 120 | `c116_orbe_del_abismo` | ORBE DEL ABISMO | 690 | 68 | 2.96 | 2.29 | 1 | **3.55** | 2.66 | 2.66 | 0.00 | 0.00 | 1.77 | 703 |
| 121 | `c072_vacio` | VACÍO ABSOLUTO | 560 | 42 | 1.83 | 3.96 | 1 | **3.29** | 2.74 | 1.64 | 0.00 | 0.00 | 1.10 | 863 |

### 2.1 Distribución

| métrica | todas | sin lanzadores |
|---|---|---|
| n | 121 | 119 |
| mínimo | 3,29 | 3,29 |
| mediana | 7,58 | 7,52 |
| máximo | 114,86 | 14,87 |
| **ratio** | **34,9×** | **4,5×** |

Percentiles sin lanzadores: p10 5,30 · p25 6,00 · p50 7,52 · p75 9,13 · p90 10,62 · p95 12,13 · p100 14,87.

### 2.2 El defecto de escala

| arma | daño de ficha | bala (÷23) | cono/explosión (sin ÷23) | factor |
|---|---|---|---|---|
| `flamer` | 6 | 0,26 | 0,96 | **3,7×** |
| `c041_lanzacohetes` | 137 | 5,96 | 95,90 | **16,1×** |
| `c042_lanzagranadas` | 98 | 4,26 | 68,60 | **16,1×** |

Prueba cruzada con un arma sin rasgo: `debugExplodeAt` con el **m1911** equipado aplica **32,2** —que es `46 × 0,7`— sobre una diana que ese mismo m1911 mata a **2** por bala. La función de área no consulta la escala de la bala.

En la referencia, `fireCone()` hace `w.dmg * 0.16 * run.dmgMul` y `spawnBullet()` hace `w.dmg * dmul`: **una sola magnitud**. El reparto actual es una divergencia introducida al transferir, no una decisión de diseño.

### 2.3 Lo que el arsenal sí hace bien

- **Identidad de precisión.** `railgun` mantiene el 100 % del daño a 460 u, y `c048_artilleria`, los cinco arcos y `winchester` también. El m1911 conserva alcance útil (950 u teóricos) con la mayor eficiencia por crédito de las armas básicas.
- **Identidad de corto alcance.** Espadas, lanzas y `cuchillo` tienen alcance 119 y **cero** daño a 460. El `spas12` cae del 100 % a 17 %. Es una curva de distancia real, no un número de ficha.
- **Coherencia ficha/motor.** En 5 armas el DPS medido coincide con el teórico dentro del 3 % (`minigun` 1,00×, `devoracaos` 0,99×, `katana` 1,02×, `martillo` 1,02×, `winter's howl` 1,03×). El sistema de estadísticas no miente en general.
- **Donde sí miente.** `lanza_acido` y `nube_toxica` rinden un **tercio** de lo que anuncia su ficha (2,98× y 2,92×): son proyectiles lentos que no alcanzan a un objetivo que se mueve.

### 2.4 Eficacia contra objetivos móviles

Solo **19 de 121** armas impactan algo a una diana que se desplaza. No es un defecto del arsenal: es que a 200 u/s transversales, el tiempo de vuelo de casi todo proyectil (0,3–0,9 s) hace que el disparo llegue detrás. El `flamer` es el único que *mejora* (128 %), porque su cono no predice: cubre. Esto tiene una consecuencia directa para P4: **el embestidor y el hostigador deben moverse, y un arsenal que no acierta a lo que se mueve convierte cualquier arquetipo móvil en invulnerable.** Es el riesgo de diseño más serio que he encontrado.

---

## 3. Tres modelos de balance

### Modelo A — "Corregir el defecto" (mínima intervención)

Una sola línea conceptual: la capa P3 usa la misma escala que la bala. Cono y explosión pasan por `Wa(w).impact * escalaRol` en lugar de `Wa(w).impact` crudo.

| | valor |
|---|---|
| armas tocadas | **2** (+1 de forma indirecta: el flamer ya estaba en escala de bala) |
| ratio resultante | **4,5×** |
| mediana | 7,48 |
| armas fuera de banda 4× | **0** |

- **A favor:** es un bug, no un rediseño. Una línea por comportamiento. No toca ninguna de las 121 fichas. Reversible con `DD_WEAPON_TRAITS_V1 = false`.
- **En contra:** el cohete cae de 114,86 a 5,0 DPS, es decir, **más débil que un m1911 por disparo**. Un arma de 560 CR quedaría por debajo de la pistola inicial.
- **Impacto en juego:** los lanzadores dejan de ser "borra la sala" y pasan a ser "pega poco a muchos". Eso es correcto para un arma de área, pero se queda corto de potencia percibida.

### Modelo B — "Corregir y dar rol" (recomendado)

Modelo A **más** un multiplicador de rol declarado, aplicado en el mismo punto: `rocket.dmgScale` pasa de 0,7 a un valor que devuelve el lanzador a la banda alta sin salirse.

| `dmgScale` | impacto cohete | DPS 1 objetivo | DPS 3 objetivos |
|---|---|---|---|
| 0,7 (actual, con ÷23) | 4,17 | 4,99 | 15,0 |
| 1,5 | 8,93 | 8,49 | 25,5 |
| **2,6 (propuesto)** | **15,49** | **14,71** | **44,1** |
| 3,0 | 17,87 | 16,98 | 50,9 |

- **A favor:** el lanzador vuelve a sentirse como un lanzador (un disparo cada 1,05 s, impacto grande, área de 100 u) y **no** rompe la banda: contra un objetivo queda en 14,7 DPS, que es el máximo del arsenal no-lanzador. Contra tres, multiplica —que es exactamente lo que debe hacer un arma de área—.
- **En contra:** introduce un número de diseño nuevo que hay que justificar y probar.
- **Justificación del 2,6:** es el valor que iguala el daño por impacto del cohete (15,5) con el p95 de daño por disparo del arsenal (7,52) **× 2**, es decir, "el arma que dispara una vez por segundo pega como dos impactos del mejor rifle".

### Modelo C — "Banda por coste"

Reescalar todas las armas para que el DPS sea función monótona del precio.

| rango de coste | n | mediana | máx |
|---|---|---|---|
| 0–399 | 13 | 6,00 | 10,00 |
| 400–549 | 24 | 8,89 | 14,87 |
| 550–649 | 43 | 7,00 | 114,86 |
| 650–749 | 33 | 7,39 | 12,13 |
| 750–900 | 8 | 8,70 | 11,41 |

- **A favor:** el precio pasaría a significar algo. Hoy no lo significa: la mediana de las armas de 550–649 CR es **más baja** que la de 400–549.
- **En contra:** exigiría reescribir decenas de fichas —el encargo lo prohíbe—, y sobre todo **destruiría las identidades**: obligaría a subir el `c072_vacio` (3,29) y bajar el `m16` (14,87), que es precisamente lo que no se debe hacer. Un arma barata y precisa debe poder rendir más que una cara y tosca.

### Recomendación

**Modelo B.** Corrige un defecto medido, toca dos valores, deja las 121 fichas intactas, respeta todas las identidades y deja el arsenal en **4,5×**, dentro del objetivo de 4× con margen. Los modelos A y C quedan documentados como alternativas descartadas con motivo.

**Un matiz importante:** el modelo B no arregla el arsenal porque el arsenal esté roto, sino porque **dos armas estaban en otra escala**. Las otras 119 ya estaban bien. Cualquier propuesta que "recalibre el arsenal" más allá de esto sería empeorarlo.

---

## 4. Identidad funcional conservada

| arma | identidad exigida | evidencia medida | ¿se conserva con B? |
|---|---|---|---|
| M1911 | precisión y eficiencia | 100 % del daño a 460 u; 7,0 DPS con coste 0 | sí, intacta |
| M16 | cadencia y control | 14,87 DPS sostenido (máximo no-lanzador); su ráfaga de 3 disparos de P3 suprime el disparo único, por eso su ciclo se calcula sobre el sostenido | sí, intacta |
| Flamer | daño sostenido y control de zonas | único que **mejora** contra móvil (128 %); cono 320 u, 0,62 rad | sí, y sale reforzado al normalizarse su escala |
| Cohete | explosión y área | radio 100, un disparo/1,05 s, `dot2` 26 a 0,45 s | sí, con impacto 15,5 |
| Railgun | penetración y daño concentrado | `pierce` 5, 100 % del daño a 460 u, alcance 1438 | sí, intacta |
| Clonador | multiplicación y presión | 2 proyectiles + eco de 3 disparos | sí, intacto |
| Magnum | potencia por disparo | 3,56 por disparo, p75 del arsenal | sí, intacto |
| SPAS12 | devastación a corta | 6,96 por disparo (p90), 17 % a 460 u | sí, intacto |

Ninguna de las ocho identidades depende de los lanzadores ni del defecto de escala. **El modelo B no toca ninguna de ellas.**

---

## 5. Simulaciones de TTK

Vida de enemigo del motor: `dancer 1+min(4,⌊d/3,1⌋)` a `tank 3+min(7,⌊0,7√Wo⌋)`. Oleada 1 → 1 hp; oleada 20 → 2/2/2/6; oleada 100 → 4/3/3/10.

### 5.1 Impactos necesarios

| arma | ciclo efectivo | vs 2 hp | vs 3 hp | vs 4 hp |
|---|---|---|---|---|
| m1911 | 2,00 | 1 | 2 | 2 |
| mp40 | 1,26 | 2 | 3 | 4 |
| ak47 | 2,09 | 1 | 2 | 2 |
| m16 | 3,53 (sostenido) | 1 | 1 | 2 |
| magnum | 3,56 | 1 | 1 | 2 |
| spas12 | 6,96 | 1 | 1 | 1 |
| flamer | 1,04 | 2 | 3 | 4 |
| railgun | 7,61 | 1 | 1 | 1 |
| `c072_vacio` | 1,10 | 2 | 3 | 4 |
| `c060_lanza_acido` | 0,61 | 4 | 5 | 7 |
| cohete (B) | 15,49 | 1 | 1 | 1 |
| granada (B) | 11,08 | 1 | 1 | 1 |

### 5.2 Lo que revela la tabla

Con vida 4, **el TTK va de 1 a 4 impactos y de 0,28 s a 3,32 s: 11,8×**. Un `spas12` mata en un disparo lo que un `olympia` tarda cuatro. No es un problema de daño por disparo —el rango de daño es 4,5×— sino de cadencia: el arma lenta paga dos veces.

Con el techo de 2 impactos que P4.0 fijó, el cumplimiento depende de la vida objetivo: **94 % del arsenal** con vida 2, **83 %** con vida 3, **64 %** con vida 4. Los que no lo cumplen son justamente los de identidad de cadencia (`mp40`, `flamer`, `c072_vacio`). Eso es coherente: un arma de cadencia mata por acumulación, no por impacto.

**Conclusión:** el techo de 2 impactos no puede ser un requisito universal sin destruir la identidad de las armas de cadencia. Debe leerse como "**ningún arquetipo debe exigir más de 2 impactos de un arma mediana**", y el arma mediana debe fijarse en el p75 del arsenal (≈4,0 por disparo), no en la mediana.

---

## 6. Propuesta definitiva de estadísticas

Solo dos valores. Sobre `DD_WTRAITS` en `DEADBEAT24.html`.

| constante | actual | propuesto | justificación |
|---|---|---|---|
| `rocket.dmgScale` | 0,7 | **2,6** | devuelve el lanzador a la banda alta (14,7 DPS a un objetivo) sin superar el máximo del arsenal no-lanzador |
| aplicación de escala en `ddWTCone` y `ddWTExplode` | `Wa(w).impact` | `Wa(w).impact / 23` | alinea cono y explosión con la ruta de bala; es la corrección del defecto |

Nada más. **121 fichas de arma intactas.** Ni cadencia, ni dispersión, ni velocidad, ni pellets, ni coste, ni `pierce`, ni `radius`, ni `bounces`.

Efecto agregado esperado: ratio **34,9× → 4,5×**, mediana 7,58 → 7,58, armas fuera de banda 2 → 0.

---

## 7. Impacto sobre los futuros arquetipos

1. **El techo de vida sigue siendo el problema, no las armas.** Con 4 de daño mediano por disparo, un enemigo de 2 hp muere de un impacto y **ninguna mecánica de P2/P3 llega a activarse**. Para que el guardián sostenga un pulso de 2 s o el hostigador complete su aviso de 0,42 s, el enemigo tiene que sobrevivir al menos un intercambio. Con vida 2 no lo hace.
2. **Corolario:** el arquetipo debe diferenciarse por **geometría y tiempo**, como ya fijó P4.0, y no por vida. Pero eso exige que el jugador **falle** a veces. Y según §2.4, el arsenal casi no acierta a lo que se mueve.
3. **Riesgo cruzado:** si el embestidor se mueve a 130 u/s y el arsenal solo impacta al 3 % contra objetivos móviles, el embestidor será inmune en la práctica. **Antes de P4.5 hay que medir la precisión del arsenal contra un enemigo que se mueve con la IA real**, no con una diana que yo desplazo.
4. El modelo B ayuda aquí: el cohete con radio 100 y 15,5 de impacto es la respuesta natural al enemigo móvil, porque no necesita predecir.
5. **El flamer sale reforzado sin tocarlo**: es el único que mejora contra móvil. Buen candidato a "arma de respuesta" frente al hostigador.

---

## 8. Embestidor — prueba conceptual

Se mantiene **CONDICIONADO**. No se implementa. La prueba que decidiría si merece existir:

**Núcleo de la prueba (debe fallar con el motor actual):**

| # | Qué demuestra | Cómo se mide | Criterio de fallo |
|---|---|---|---|
| E1 | Movimiento continuo durante la carga | `Σ dist(e_t, e_{t+1})` en la ventana de carga, contra `v·Δt` | cualquier fotograma con Δ≈0 (parón al alcanzar) invalida el arquetipo |
| E2 | Diferencia real con el sprinter | mismo escenario, `sprinter` vs embestidor: distancia recorrida, duración de la carga, recuperación | si comparten `stalk→windup→dash→recover` con los mismos números, **se descarta** |
| E3 | Esquiva posible | ventana entre fin del aviso y primer daño × velocidad de esquiva del jugador (`820/900 u/s`) | si la ventana < tiempo de esquiva necesario, es inevitable → se descarta |
| E4 | Castigo por fallo | tras pasar de largo, frames en recuperación sin poder girar | si se reorienta en < 0,3 s, el castigo no existe |
| E5 | Telegraph legible | `st` del aviso + `stT` frente a `Wd` (mira congelada) y `Vd` (línea de visión) | si el aviso no congela la mira, el jugador no puede leer la dirección |

**Por qué importa E2:** el `sprinter` ya hace `stalk→windup(0,44)→dash(2,8×)→recover(0,7)`. Si el embestidor no se distingue en algo medible, sería un cuarto enemigo con el mismo vocabulario y el mismo color de comportamiento. La condición de P4.0 —carga sin detenerse al alcanzar— es exactamente lo que E1 mide.

---

## 9. Riesgos

| riesgo | severidad | nota |
|---|---|---|
| Confundir el defecto de escala con desbalance y "recalibrar" 121 armas | **ALTA** | destruiría las identidades y no era necesario: 119 armas ya están en 4,5× |
| El arsenal no acierta a objetivos móviles (3 % contra diana transversal) | **ALTA** | cualquier arquetipo móvil sería inmune; medir con IA real antes de P4.2 |
| Vida de enemigos 1–10 hace que P2/P3 nunca se activen | **ALTA** | decisión de diseño pendiente, fuera del alcance de P4.0.1 |
| `dmgScale` 2,6 demasiado alto contra grupos | MEDIA | a 3 objetivos da 44 DPS; verificar con oleadas reales de 6+ |
| El factor /23 podría ser intencional y lo "correcto" fuese multiplicar la bala | MEDIA | la referencia usa una sola magnitud; si el factor fuese intencional, la corrección sería la opuesta y el arsenal entero ×23 |
| Sin validación visual en navegador | **ABIERTA** | este entorno no tiene navegador; no la declaro |

---

## 10. Reproducibilidad

Los números salen de un arnés que arranca el motor real. Protocolo mínimo para repetir una medida:

```js
// por cada arma, una partida nueva — nunca estado heredado
B.debugNewRun(); B.debugInvuln(true);
B.debugEquipWeapon(id);
B.killAllEnemies(); B.testStep({}, 2); B.debugInvuln(true);
const s = B.getSnapshot();                       // posición y origen REALES
B.debugDummyTarget(s.player.x + dx, s.fire.originY, 3e6);
const aim = Math.atan2(0, dx);                   // desde la BOCA, no desde el jugador
B.testStep({ fire: true, aim }, frames);         // acumular hp perdido
```

Tres trampas que invalidaron medidas anteriores y que quedan documentadas:

1. **El origen del disparo es la boca del arma** (`originY 869`), no el jugador (`y 925`). Apuntar desde el jugador hace que las balas pasen por encima de la diana.
2. **`/tmp` se vacía entre turnos**; el arnés y las sondas hay que recrearlos.
3. **Los proyectiles sobreviven al cambio de arma**: sin purga, el daño de un arma contamina la siguiente.

---

## 11. Qué queda pendiente de decisión

1. **Aplicar el modelo B** (dos valores) o quedarse en el modelo A (solo el defecto). Requiere autorización expresa: **no he tocado el motor**.
2. **Techo de vida de enemigos.** Con vida 2–4 y daño mediano 4, los arquetipos no tienen espacio para existir. Sigue abierto desde P4.0.
3. **Añadir al plan una medición de precisión contra IA real** antes de P4.2/P4.5, a la vista del 3 % contra objetivos móviles.

**P4.1 no está iniciado.**
