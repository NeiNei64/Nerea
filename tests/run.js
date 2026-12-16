// Sirve la app por HTTP (la comprobación SRI exige http/https) y lanza las pruebas en orden.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  const env = { ...process.env, BASE_URL: 'http://127.0.0.1:' + srv.address().port };
  let ok = true;
  for (const t of ['check-syntax.js', 'xss.e2e.js', 'pin-cifrado.e2e.js', 'copias.e2e.js', 'funcional.e2e.js', 'a11y.e2e.js', 'carpeta.e2e.js', 'migracion.e2e.js']) {
    let code = 1;
    for (let intento = 1; intento <= (t.endsWith('.e2e.js') ? 2 : 1) && code !== 0; intento++) {   // un reintento solo para pruebas de navegador (tiempos)
      if (intento > 1) console.warn('↻ reintento de', t);
      code = await new Promise(r => spawn('node', [path.join(__dirname, t)], { env, stdio: 'inherit' }).on('exit', r));
    }
    if (code !== 0) { ok = false; console.error('✗', t); } else console.log('✓', t);
  }
  srv.close(); process.exit(ok ? 0 : 1);
});
