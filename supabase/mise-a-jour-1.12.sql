-- DavidOff V1.12.0 : autorise plus de 4 contacts. À exécuter une seule fois dans le SQL Editor.
alter table public.davidoff_contacts drop constraint if exists davidoff_contacts_slot_check;
alter table public.davidoff_contacts add constraint davidoff_contacts_slot_check check (slot >= 1);
