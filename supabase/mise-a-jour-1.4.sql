-- DavidOff V1.4.0 : à exécuter une seule fois dans le SQL Editor.
alter table public.davidoff_contacts add column if not exists missed_at timestamptz;
