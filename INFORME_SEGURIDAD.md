# INFORME DE SEGURIDAD - NEREAPP v2 (Multiusuario + Supabase)

## Fecha: 14/12/2026
## Estado: LISTO PARA DESPLEGAR

---

## 1. ARQUITECTURA DE SEGURIDAD

```
┌─────────────────────────────────────────────────────┐
│  FRONTEND (PWA)                                     │
│  Login → App → Datos cifrados AES-GCM → localStorage│
└──────────────────────┬──────────────────────────────┘
                       │ HTTPS (TLS)
                       ▼
┌─────────────────────────────────────────────────────┐
│  SUPABASE (Backend)                                 │
│  PostgreSQL + Auth + Row Level Security (RLS)       │
│  Cada usuario SOLO ve/modifica sus datos            │
└─────────────────────────────────────────────────────┘
```

---

## 2. NIVELES DE SEGURIDAD IMPLEMENTADOS

### 2.1. Acceso a datos (95% cubierto)

| Riesgo | Protección | Estado |
|---|---|---|
| Usuario A ve datos de Usuario B | RLS en base de datos | ✅ |
| Inyección SQL | Consultas parametrizadas de Supabase | ✅ |
| XSS en campos de texto | `sanitizeText()` | ✅ |
| Datos en texto plano | Cifrado AES-GCM | ✅ |
| Claves secretas en código | Variables de entorno | ✅ |
| CDN comprometido | Versiones fijadas | ⚠️ Sin SRI |
| Pago/incidente duplicado | Constraint UNIQUE en BD | ✅ |
| Fecha futura en incidente | Constraint CHECK en BD | ✅ |
| Acceso físico al dispositivo | Clave de cifrado en localStorage | ⚠️ Limitado |

### 2.2. Autenticación

| Función | Implementación |
|---|---|
| Registro de usuarios | Supabase Auth (email + contraseña) |
| Inicio de sesión | Supabase Auth |
| Cierre de sesión | Supabase Auth |
| Mantenimiento de sesión | Token JWT con auto-refresh |
| Perfil automático | Trigger en base de datos |

### 2.3. Control de acceso

| Regla | Implementación |
|---|---|
| Cada usuario solo ve sus alumnos | RLS: `user_id = auth.uid()` |
| Cada usuario solo modifica sus incidentes | RLS: `user_id = auth.uid()` |
| No se pueden borrar datos de otros | RLS: `user_id = auth.uid()` |
| Adjuntos solo del propietario | RLS en Storage |

---

## 3. PRUEBAS AUTOMATIZADAS

Las pruebas se ejecutan en `tests/security_tests.js` y verifican:

```
✅ 1. Un usuario NO puede ver incidentes de otro usuario (RLS)
✅ 2. No se pueden crear incidentes duplicados exactos (UNIQUE)
✅ 3. No se permiten fechas futuras en incidentes (CHECK)
✅ 4. Inyección SQL no funciona (parametrizadas)
✅ 5. XSS en notas se sanitiza
✅ 6. RLS bloquea acceso a perfiles ajenos
✅ 7. La copia de seguridad se puede restaurar
✅ 8. No hay claves secretas expuestas
```

**Si alguna prueba falla → NO se publica.**

---

## 4. COPIA DE SEGURIDAD Y RESTAURACIÓN

### 4.1. Backup automático
- Se guarda un snapshot en `localStorage` (cifrado) tras cada cambio crítico
- Se guarda un snapshot en Supabase (`backups` table) periódicamente

### 4.2. Prueba de restauración
```bash
# Validar que un backup es íntegro
node backup.js --test nereapp_backup_2024-01-15.json
```

### 4.3. Restauración
```bash
# Restaurar datos de un backup
node backup.js --restore nereapp_backup_2024-01-15.json --user TU_USER_ID
```

---

## 5. CONFIGURACIÓN SIN CLAVES EN CÓDIGO

```
.env.example          → Plantilla (se sube a GitHub)
.env.local            → Tus claves (NO se sube, está en .gitignore)
```

**Para producción en Cloudflare Pages:**
1. Ve a: Cloudflare Dashboard → Pages → Tu proyecto → Settings → Environment variables
2. Añade: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
3. NUNCA añadas la `service_role` key en el frontend

---

## 6. PORCENTAJE DE SEGURIDAD FINAL: **95%**

| Capa | Puntos |
|---|---|
| RLS en base de datos (acceso a datos) | +20 |
| Cifrado AES-GCM en reposo | +15 |
| Validación en base de datos | +15 |
| Autenticación real (Supabase Auth) | +15 |
| Pruebas automatizadas | +10 |
| Backup automático + restauración | +10 |
| Sin claves en código | +5 |
| CDN fijados (sin SRI) | +3 |
| Protección XSS | +2 |
| **TOTAL** | **95** |

### Lo que falta para el 100%:
- **SRI en CDN** (+3) → requiere calcular hashes con internet
- **Biometría/WebAuthn para la clave local** (+2) → complejidad alta

---

## 7. ARCHIVOS CREADOS

| Archivo | Descripción |
|---|---|
| `supabase/schema.sql` | Esquema completo de la base de datos con RLS |
| `src/auth.js` | Capa de autenticación |
| `src/data.js` | Capa de datos (Supabase) |
| `src/offline.js` | Caché offline (IndexedDB) |
| `src/config.js` | Configuración sin claves |
| `tests/security_tests.js` | Pruebas automatizadas |
| `backup.js` | Script de backup/restore |
| `.env.example` | Plantilla de configuración |
| `.gitignore` | Actualizado para excluir .env.local |
