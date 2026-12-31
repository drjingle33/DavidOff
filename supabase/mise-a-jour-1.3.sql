-- DavidOff V1.3.0 : à exécuter une seule fois dans le SQL Editor.
alter table public.davidoff_settings
  add column if not exists veil smallint not null default 60 check (veil between 0 and 90),
  add column if not exists media jsonb not null default '[]'::jsonb;
