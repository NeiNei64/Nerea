// scan-secrets.mjs
// -----------------------------------------------------------------------------
// AUDITORÍA DE SECRETOS: "Ninguna clave secreta en el código".
// Recorre el repositorio buscando patrones de credenciales y fallos.
// Se ejecuta en cada actualización; si encuentra algo, sale con código 1 (rojo).
//
// Uso:  node tests/scan-secrets.mjs
// -----------------------------------------------------------------------------
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Tipos de secretos buscados
const PATTERNS = [
  { name: 'JWT / Bearer token',  re: /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, level: 'error' },
  { name: 'Clave privada (PEM)', re: /-----BEGIN (RSA|EC|DSA|OPENSSH|PGP) PRIVATE KEY-----/, level: 'error' },
  { name: 'API key genérica',     re: /\b(api[_-]?key|apikey|secret[_-]?key|access[_-]?token|client[_-]?secret)\b\s*[:=]\s*['"][A-Za-z0-9+/_-]{16,}['"]/i, level: 'error' },
  { name: 'Conexión BD con credenciales', re: /:(?:mysql|postgres(ql)?|mongodb(\+srv)?|redis|amqp):\/\/[^:\s]+:[^@\s]+@/, level: 'error' },
  { name: 'AWS Access Key ID',   re: /\bAKIA[0-9A-Z]{16}\b/, level: 'error' },
  { name: 'GitHub token',        re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/, level: 'error' },
  { name: 'Slack token',         re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, level: 'error' },
  { name: 'Password en URL',     re: /https?:\/\/[^/\s]+:[^@\s]+@/, level: 'warn' },
];

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build']);
const SKIP_FILES = new Set(['mock-database.json']); // datos falsos de staging, no secretos

const findings = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (st.isFile() && !SKIP_FILES.has(name)) {
      const ext = p.split('.').pop().toLowerCase();
      if (!['js', 'mjs', 'ts', 'json', 'html', 'css', 'yml', 'yaml', 'env', 'sh', 'bat', 'ps1', 'py'].includes(ext)) continue;
      const text = readFileSync(p, 'utf8');
      PATTERNS.forEach(pat => {
        const lines = text.split('\n');
        lines.forEach((line, i) => {
          if (pat.re.test(line)) {
            findings.push({ file: relative(root, p), line: i + 1, kind: pat.name, level: pat.level, snippet: line.trim().slice(0, 80) });
          }
        });
      });
    }
  }
}

console.log('🔍 Escaneando en busca de secretos en el código…\n');
walk(root);

const errors = findings.filter(f => f.level === 'error');
const warns = findings.filter(f => f.level === 'warn');

findings.forEach(f => {
  console.log(`  [${f.level === 'error' ? 'FALLO' : 'aviso'}] ${f.kind}\n         ${f.file}:${f.line}\n         ${f.snippet}`);
});

if (!findings.length) {
  console.log('\n✅ No se han encontrado secretos. El código es limpio.');
  process.exit(0);
}
console.log(`\n${errors.length ? '❌' : '⚠️'}  Errores críticos: ${errors.length} · Avisos: ${warns.length}`);
if (errors.length) process.exit(1);   // rojo: no se publica
process.exit(0);
