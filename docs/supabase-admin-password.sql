-- Acceso a /suitezero con usuario (correo) y contraseña.
-- Ejecutar una vez en Supabase → SQL Editor, después de supabase-claims-admin.sql.
--
-- La contraseña se guarda como hash scrypt con sal, nunca en claro.
-- El enlace por correo (admin_login_tokens) queda para crearla o recuperarla.

alter table public.admin_users
  add column if not exists password_hash   text,
  add column if not exists password_set_at timestamptz,
  add column if not exists failed_attempts integer not null default 0,
  add column if not exists locked_until    timestamptz,
  add column if not exists last_login_at   timestamptz;

-- Avisar a la API de Supabase de las columnas nuevas
notify pgrst, 'reload schema';
