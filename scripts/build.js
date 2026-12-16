// Regenera vendor/tailwind.css a partir de index.html.
// Ejecutar SIEMPRE tras cambiar clases de Tailwind o actualizar librerías:  npm run build
const { execSync } = require('child_process'), fs = require('fs'), crypto = require('crypto');
execSync('npx --yes tailwindcss@3.4.17 -c scripts/tailwind.config.js -i scripts/in.css -o vendor/tailwind.css --minify', { stdio: 'inherit' });
console.log('CSS regenerado (las librerías van en vendor/ sin SRI para que funcione también al abrir index.html desde el disco)');
