const fs = require('fs'), vm = require('vm'), path = require('path');
const s = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
const re = /<script(?![^>]*\ssrc)[^>]*>([\s\S]*?)<\/script>/g; let m, n = 0;
while ((m = re.exec(s))) { new vm.Script(m[1]); n++; }
if (/(api[_-]?key|secret|token|password)\s*[:=]\s*['"][A-Za-z0-9_\-]{16,}/i.test(s)) { console.error('Posible clave secreta en el código'); process.exit(1); }
console.log('Sintaxis OK en', n, 'scripts; sin claves secretas evidentes');
