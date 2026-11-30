# Admin del libro de reclamaciones

Panel interno para recibir, revisar, tramitar y responder las hojas del libro
de reclamaciones (`/libro-de-reclamaciones`).

## Qué exige la norma (resumen)

- Responder en **15 días hábiles improrrogables** desde el registro (Ley 31435).
  No cuentan sábados, domingos ni feriados nacionales.
- La respuesta se envía **solo al consumidor**, por escrito, y hay que poder
  probar qué se respondió y cuándo. No es pública.
- Conservar cada hoja con su respuesta **al menos 2 años**.
- Reclamo = disconformidad con el producto o servicio. Queja = malestar con la
  atención. Las dos se responden en el mismo plazo.

Pendiente de confirmar con el área legal: si la empresa está obligada a
reportar a Indecopi por el SIREC, y que la hoja recoge todos los campos del
formato oficial.

## Dónde está

En **`/suitezero`** (https://www.humanolima.com/suitezero). La ruta es
fija y evita las palabras que rastrean los bots (admin, panel, login,
dashboard…), pero está en el código y el repositorio es público: la
protección real es la contraseña.

- Las páginas llevan `noindex`, no se guardan en caché, no envían Referer y
  no cargan Google Analytics (ver `src/proxy.ts`).
- Sin `ADMIN_SESSION_SECRET` el panel queda apagado (404).

## Acceso

Usuario (el correo) y contraseña. Solo entran los correos de `admin_users`
marcados como activos.

- **Primera vez u olvido:** «Crear u olvidé mi contraseña» manda un enlace al
  correo. Caduca en 15 minutos, sirve una vez y se gasta al guardar la
  contraseña. Máximo 3 enlaces cada 15 minutos por correo.
- La contraseña se guarda como hash scrypt con sal, mínimo 10 caracteres.
- 5 intentos fallidos bloquean la cuenta 15 minutos.
- La sesión dura 12 horas. Desactivar a alguien le corta el acceso al momento.
- La pantalla responde igual esté o no autorizado un correo, para no revelar
  quién tiene acceso.

```sql
-- Dar acceso (luego la persona crea su contraseña desde el enlace)
insert into public.admin_users (email, name) values ('persona@humanohoteles.com', 'Nombre');
-- Quitar acceso (el historial se conserva)
update public.admin_users set active = false where email = 'persona@humanohoteles.com';
```

## Flujo de una hoja

1. **Recibido**: llega del formulario con su número correlativo.
2. **En revisión**: alguien la está trabajando. Las notas internas quedan en
   el historial y el consumidor no las ve.
3. **Respondido**: solo se llega enviando la respuesta desde el panel. Sale por
   Mailjet al consumidor, con copia oculta al buzón del libro, y se guardan el
   texto, la fecha, quién la envió y el id del mensaje en Mailjet. Después no
   se puede editar.
4. **Cerrado**: trámite terminado. También sirve para registros duplicados o
   de prueba.

Además:
- **Ver para imprimir / PDF**: la hoja completa con su respuesta, para archivo.
- **Exportar CSV**: todas las hojas con su trámite (abre en Excel).
- **Aviso diario** (`/api/cron/claims-deadlines`, días hábiles a las 8:00 de
  Lima): manda al buzón del libro las hojas sin responder que vencen en 5 días
  hábiles o menos, o ya vencidas. Si no hay ninguna, no se manda nada.

Los feriados están en `src/lib/admin/business-days.ts`. Si una ley crea un
feriado nuevo, se añade ahí.

## Variables de entorno

| Variable | Para qué | Dónde |
|---|---|---|
| `ADMIN_SESSION_SECRET` | Firma de la sesión (32+ caracteres) | Vercel, sensible |
| `CRON_SECRET` | Vercel lo manda al cron; si existe, se exige | Vercel, sensible |
| `ADMIN_ORIGIN` | Opcional: dominio de los enlaces de acceso (por defecto www.humanolima.com) | Vercel |
| `CLAIMS_RESPONSE_TEST_TO` | **Solo local**: las respuestas van a este correo en vez de al consumidor | `.env.local` |

Fuera de producción (`VERCEL_ENV` distinto de `production`), las respuestas
**nunca** salen hacia el consumidor: van a `CLAIMS_RESPONSE_TEST_TO`, y si no
existe no se envían. Así se puede probar en local contra la base real.

Para generar valores:

```sh
node -e 'console.log(require("crypto").randomBytes(48).toString("base64url"))'  # secretos
```

## Base de datos

`docs/supabase-claims-admin.sql` y luego `docs/supabase-admin-password.sql`.
El primero crea `admin_users`, `admin_login_tokens`,
`claim_cases` (estado y respuesta) y `claim_events` (historial); el segundo añade la contraseña y el bloqueo por
intentos. La hoja
original en `form_submissions` no se modifica nunca.
