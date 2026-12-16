// 1) Compila Tailwind a partir de index.src.html  2) genera index.html AUTOCONTENIDO (CSS y librerías dentro)
// Así funciona igual desde HTTPS, desde un archivo local o en el móvil, sin depender de la carpeta vendor/.
// Edita SIEMPRE index.src.html y ejecuta:  npm run build
const { execSync } = require('child_process'), fs = require('fs');
execSync('npx --yes tailwindcss@3.4.17 -c scripts/tailwind.config.js -i scripts/in.css -o vendor/tailwind.css --minify', { stdio: 'inherit' });
let html = fs.readFileSync('index.src.html', 'utf8');
const safeJs = f => fs.readFileSync('vendor/' + f, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
html = html.replace(/<link rel="stylesheet" href="vendor\/tailwind\.css"[^>]*>/, () => '<style>' + fs.readFileSync('vendor/tailwind.css', 'utf8') + '</style>');
html = html.replace(/<script src="vendor\/([^"]+)"[^>]*><\/script>/g, (_, f) => '<script>' + safeJs(f) + '</script>');
if (/vendor\//.test(html.replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<script>[\s\S]*?<\/script>/g, ''))) throw new Error('quedan referencias a vendor/');
fs.writeFileSync('index.html', html);
console.log('index.html autocontenido:', (html.length / 1024).toFixed(0), 'KB');
