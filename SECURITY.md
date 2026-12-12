# NereApp — Modelo de seguridad y auditoría

Informe y normas de seguridad de la aplicación. **Última auditoría: 12/12/2026.**

## 1. Normas de acceso (la pantalla no es seguridad)

- Los permisos **no** viven en CSS ni en botones ocultos. Vivirán en la base de datos:
  - **Row Level Security (RLS)** en el backend (Supabase/PostgreSQL o Firestore):
    cada consulta se valida contra `auth.uid()` y las asignaciones del centro.
  - Un botón oculto es una ayuda de usabilidad, **no** un control de seguridad.
- Copias de seguridad importadas de terceros se tratan como **no confiables**:
  al merge (`mergeBackup`) se purgan todos los arrays a cadenas de texto plano.

## 2. Red-teaming periódico

La suite `tests/run-tests.mjs` ataca a la propia app en cada actualización:

| Ataque | Prueba | Estado |
| :--- | :--- | :--- |
| Datos de otra cuenta (IDOR) | Filtrado `i.student === activeStudent` + purge del merge | ✔ automatizado |
| Pago/envío duplicado | Deshabilitación del botón + anti-duplicado alumno+día+franja | ✔ automatizado |
| Importe/valor negativo | `Math.max(n, 1)` en ratios + normalización a cadena | ✔ automatizado |
| Inyección XSS vía backup | `escapeHtml` en todos los `data-id` y purga de arrays | ✔ automatizado |

Si sale en **rojo**, la versión no se publica (`.github/workflows/audit-ci.yml`).

## 3. Entorno de pruebas

- `node tests/generate-mock-db.mjs` genera `staging/mock-database.json`:
  datos **100 % ficticios y deterministas** (semilla fija).
- **Nada de producción ni datos de menores reales sale a staging** (RGPD/LOPD-GDD).
- Simulacro de restauración: `node tests/restore-drill.mjs` (se programa
  semanalmente; un fallo genera alerta).

## 4. Secretos

- `node tests/scan-secrets.mjs` barre el repositorio en cada CI
  (JWT, PEM, API keys, DSN con credenciales, tokens de servicios).
- Refuerzo de la cadena de suministro: dependencias de CDN con **versión fijada**
  (`chart.js@4.4.9`, `chartjs-plugin-datalabels@2.2.0`, …).
  Recomendación: añadir `integrity="sha384-…"` (SRI) cuando se pueda calcular el
  hash en el pipeline.

## 5. Copias de seguridad

- Exportación automática recordada cada 7 días (recordatorio en pantalla).
- `safeStore` avisa de forma visible si el navegador no puede guardar
  (cota ~5 MB con adjuntos en base64) — **no hay pérdida silenciosa**.
- A medio plazo: copias cifradas (AES-256-GCM) en la nube + simulacro semanal.

## 6. Cambios de esta auditoría (diff)

1. `manifest.json`: `orientation: "any"` (WCAG 1.3.4, no bloquear tablet en
   horizontal para usuarios con movilidad reducida).
2. `sw.js`: v9 — solo esquemas http(s), registro de fallos de caché,
   tope de 50 entradas, `fetch` seguro (no cachea `opaque-redirect`).
3. `index.html`:
   - Guardia anti-doble-envío + anti-duplicado (alumno+día+franja, ventana 60 s).
   - `safeStore` para todos los guardados → aviso visible si el almacenamiento
     está lleno.
   - `escapeHtml` en todos los `data-id` de incidentes y adjuntos.
   - Purga de entradas del backup (`strArr`) y rechazo de raíz array.
   - Eficacia: normalización a cadena y divisor ≥ 1 (sin `NaN`).
   - Límites de curso `parseCourse` (±5 años) contra basura acumulada.
   - Accesibilidad: tarjetas de alumno con `tabindex`/`role`/Enter/Espacio,
     botones de borrar reales con `aria-label`, enlace "saltar al contenido",
     `aria-hidden` en iconos, `--muted` oscuro para contraste ≥ 4.5:1,
     outline de foco visible.
