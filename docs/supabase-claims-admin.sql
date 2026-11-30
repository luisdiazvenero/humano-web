-- Admin del libro de reclamaciones.
-- Ejecutar una vez en Supabase → SQL Editor, después de
-- supabase-form-submissions.sql y supabase-claim-number.sql.
--
-- Las hojas siguen viviendo en form_submissions (form = 'reclamaciones').
-- Aquí se añade lo que necesita el trámite: quién puede entrar al admin,
-- el estado de cada hoja, la respuesta enviada y un historial de acciones.

-- 1. Personas autorizadas a entrar al admin ---------------------------------
create table if not exists public.admin_users (
  email       text primary key,          -- en minúsculas
  name        text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- 2. Enlaces de acceso (un solo uso, caducan a los 15 minutos) ---------------
-- Se guarda el hash SHA-256 del token, nunca el token.
create table if not exists public.admin_login_tokens (
  token_hash  text primary key,
  email       text not null references public.admin_users (email) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);
create index if not exists admin_login_tokens_email_idx
  on public.admin_login_tokens (email, created_at desc);

-- 3. Trámite de cada hoja ----------------------------------------------------
-- Una fila por hoja, creada la primera vez que alguien la trabaja. Sin fila,
-- la hoja está en estado "recibido".
create table if not exists public.claim_cases (
  submission_id        uuid primary key references public.form_submissions (id) on delete restrict,
  status               text not null default 'recibido'
                       check (status in ('recibido', 'en_revision', 'respondido', 'cerrado')),
  response_body        text,
  response_sent_at     timestamptz,
  response_sent_by     text,
  response_sent_to     text,
  response_message_id  text,             -- id del envío en Mailjet, prueba de entrega
  updated_at           timestamptz not null default now()
);

-- 4. Historial: cambios de estado, notas internas y respuestas ---------------
-- Solo se inserta, nunca se edita ni se borra: es la traza del trámite.
create table if not exists public.claim_events (
  id             bigint generated always as identity primary key,
  submission_id  uuid not null references public.form_submissions (id) on delete restrict,
  created_at     timestamptz not null default now(),
  actor          text not null,           -- correo de quien hizo la acción
  kind           text not null check (kind in ('estado', 'nota', 'respuesta')),
  body           text,
  meta           jsonb not null default '{}'::jsonb
);
create index if not exists claim_events_submission_idx
  on public.claim_events (submission_id, created_at);

-- Sin políticas: solo el servidor (secret key) lee y escribe.
alter table public.admin_users        enable row level security;
alter table public.admin_login_tokens enable row level security;
alter table public.claim_cases        enable row level security;
alter table public.claim_events       enable row level security;

-- 5. Primeras personas autorizadas (cambiar por los correos reales) ----------
-- insert into public.admin_users (email, name) values
--   ('hola@humanohoteles.com', 'Recepción'),
--   ('persona@humanohoteles.com', 'Nombre Apellido');
--
-- Para quitar el acceso a alguien sin borrar su historial:
--   update public.admin_users set active = false where email = '...';
