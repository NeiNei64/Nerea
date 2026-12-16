# NereApp — guía de publicación segura

## Estructura
- **`index.html` es lo que se publica**: un solo archivo autocontenido (estilos y librerías dentro). Funciona igual en el ordenador, en el móvil y como app instalada.
- Se genera desde `index.src.html` + `vendor/` con `npm run build`. **Edita siempre `index.src.html`**, nunca `index.html`.
- Sube también `sw.js`, `manifest.json`, `_headers` y tu carpeta `icons/` (no está en este paquete: usa la tuya).
- Hace falta **HTTPS** (o localhost) para que funcione el cifrado: no abras el archivo guardado en el móvil, sirve la app desde una dirección https:// e instálala.

## Antes de publicar
1. `npm install` y `npx playwright install chromium`
2. `npm run build` (regenera `vendor/tailwind.css`). Hacerlo siempre tras cambiar clases o librerías.
3. `npm test` — debe salir todo ✓ (sintaxis y secretos, XSS, PIN/cifrado, copias, integridad de librerías, funcional, accesibilidad).

## Publicación (obligatorio para que "en rojo no se publique")
- Sube el código a GitHub y activa **Settings → Branches → Branch protection** en `main`: exige pull request y que pase el check `test` de `ci`.
- Publica en **Cloudflare Pages** o **Netlify** desde `main` (leen `_headers` y aplican CSP, HSTS, etc.). GitHub Pages no aplica cabeceras.

## Sitio de pruebas (staging)
- En Cloudflare Pages / Netlify, cada rama y pull request genera una URL de vista previa: es tu sitio de pruebas.
- Nunca uses datos reales ahí: crea un usuario de prueba y usa **Configuración → Adibideak** (alumnos de ejemplo anónimos).
- Nada pasa a `main` sin haber pasado por esa URL y por `npm test`.

## Datos y claves
- No hay claves ni servidores: todo vive en el navegador, cifrado (AES-GCM, PIN de 6 a 12 cifras, PBKDF2 600 000).
- `gitleaks` revisa cada cambio en CI. No guardes contraseñas de copias en el repositorio.
- Haz una **prueba de restauración** cada 1–2 meses (Configuración → Babeskopia → Kopia bat egiaztatu).

## Copia automática y recuperación sin PIN
- En Configuración → Babeskopia → **Karpeta aukeratu** se elige dónde guardar. La app crea `NereappBakup` y escribe ahí, **cifrado**, `nereapp_ultima…` (se actualiza a cada cambio, ~6 s después) y una copia por día (las últimas 30).
- Al elegir la carpeta se genera un **código de copia** (`XXXX-XXXX-XXXX-XXXX-XXXX`). Guárdalo en papel o en un gestor de contraseñas, **no** en el mismo dispositivo. Es lo único que abre la copia si se olvidan el PIN y la pregunta.
- Para recuperar: instalar/abrir la app en un dispositivo limpio → **Ya tengo una copia de seguridad** → elegir `nereapp_ultima…` → escribir el código → crear un usuario/PIN nuevo.
- Solo funciona en Chrome, Edge y Android (API de carpetas). Conviene que la carpeta esté en OneDrive/Drive/USB, no solo en el mismo disco.
