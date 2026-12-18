# Registro de coparentalidad

Aplicación web **local-first** (sin servidores, sin nube) para llevar un registro personal y probatorio de coparentalidad: reparto real de pernoctas y comidas (*résidence habituelle*), seguimiento escolar, gastos (*frais exceptionnels*, *reste à charge*), incidencias de comunicación, publicaciones en redes y archivo de mensajes. Pensada para generar un informe ordenado ante un mediador o el JAF en Francia.

## Características

- **Privacidad total**: todos los datos (incluidos adjuntos PDF/JPG/PNG) se guardan en IndexedDB, dentro de tu propio navegador. Nada se envía a ningún servidor.
- **7 secciones + ajustes**: Panel resumen, Calendario de pernoctas/comidas, Seguimiento escolar, Gastos y facturas, Incidencias de llamadas, Redes/YouTube, Emails y mensajes.
- **Botón "Generar informe / Exportar"**: documento imprimible (guardable como PDF) con totales por categoría, reparto real de residencia, cronologías por sección y anexo numerado de adjuntos.
- **Copia de seguridad**: exportación e importación de un único archivo JSON con todos los registros y adjuntos.
- **Datos de ejemplo**: al abrir por primera vez se cargan datos ficticios con un aviso para borrarlos con un clic.
- **Interfaz móvil**: navegación inferior, botón flotante "＋" para añadir registros en segundos y calendario marcable con un toque.

## Uso

Abre `index.html` directamente en el navegador o sirve la carpeta con cualquier servidor estático:

```bash
npx serve .
```

## Despliegue gratuito

### GitHub Pages

1. Sube esta carpeta a un repositorio de GitHub (rama `main`).
2. En el repositorio: **Settings → Pages → Source: Deploy from a branch → `main` / root**.
3. La app quedará en `https://<usuario>.github.io/<repo>/`.

### Cloudflare Pages

1. En el panel de Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**.
2. Selecciona el repositorio; **build command**: vacío; **output directory**: `/`.
3. Despliega. No requiere ningún proceso de compilación.

## Estructura

```
index.html        Página única (SPA) con las 7 secciones y los modales
css/styles.css    Estilos (móvil primero, sobrio)
js/db.js          Capa IndexedDB (almacenes: config, dias, gastos, escolar, incidencias, redes, mensajes)
js/ui.js          Utilidades: formato, chips, modales, formularios, adjuntos
js/views.js       Vistas y formularios de las secciones
js/informe.js     Informe imprimible, copia de seguridad, menú rápido
js/app.js         Datos de ejemplo e inicialización
```

## Notas

- Los días sin registro manual usan la **configuración base** editable en Ajustes (por defecto: *résidence habituelle* con la madre; comidas y recogida 16:30 con el padre).
- El informe cuenta solo los días ya transcurridos y aplica la configuración base a los días sin registro, indicándolo en el documento.
- La aplicación no constituye asesoramiento jurídico.
