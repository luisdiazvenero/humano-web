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

La dirección del panel **no está en el código** porque el repositorio es
público. Es `https://www.humanolima.com/<ADMIN_PATH>`, con `ADMIN_PATH`
definida en Vercel. Quien necesite entrar la recibe por un canal privado.

- `src/proxy.ts` reescribe `/<ADMIN_PATH>/…` a la carpeta real
  `src/app/bo-internal`, y esa carpeta da 404 si se pide con su nombre.
- Sin `ADMIN_PATH` el panel queda apagado (404).
- Las páginas llevan `noindex` y no cargan Google Analytics.
- `robots.txt` no la menciona a propósito: ahí sería pública.

Ocultar la ruta solo frena a curiosos y bots. La protección real es el acceso.

## Acceso

Enlace de un solo uso por correo (caduca en 15 minutos), solo para los
correos de la tabla `admin_users`. La sesión dura 12 horas.

```sql
-- Dar acceso
insert into public.admin_users (email, name) values ('persona@humanohoteles.com', 'Nombre');
-- Quitar acceso (corta la sesión al momento; el historial se conserva)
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
| `ADMIN_PATH` | Segmento secreto de la ruta (16-64 caracteres `A-Za-z0-9_-`) | Vercel, sensible |
| `ADMIN_SESSION_SECRET` | Firma de la sesión (32+ caracteres) | Vercel, sensible |
| `CRON_SECRET` | Vercel lo manda al cron; si existe, se exige | Vercel, sensible |
| `ADMIN_ORIGIN` | Opcional: dominio de los enlaces de acceso (por defecto www.humanolima.com) | Vercel |
| `CLAIMS_RESPONSE_TEST_TO` | **Solo local**: las respuestas van a este correo en vez de al consumidor | `.env.local` |

Fuera de producción (`VERCEL_ENV` distinto de `production`), las respuestas
**nunca** salen hacia el consumidor: van a `CLAIMS_RESPONSE_TEST_TO`, y si no
existe no se envían. Así se puede probar en local contra la base real.

Para generar valores:

```sh
node -e 'console.log(require("crypto").randomBytes(18).toString("base64url"))'  # ADMIN_PATH
node -e 'console.log(require("crypto").randomBytes(48).toString("base64url"))'  # secretos
```

## Base de datos

`docs/supabase-claims-admin.sql` crea `admin_users`, `admin_login_tokens`,
`claim_cases` (estado y respuesta) y `claim_events` (historial). La hoja
original en `form_submissions` no se modifica nunca.
