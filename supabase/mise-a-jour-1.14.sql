-- DavidOff V1.14.0 : anniversaires et fonds des tuiles. À exécuter une seule fois dans le SQL Editor.
alter table public.davidoff_settings
  add column if not exists birthdays jsonb not null default '{}'::jsonb,
  add column if not exists tile_backgrounds jsonb not null default '{}'::jsonb;
