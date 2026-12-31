-- Projet DavidOff : exécuter dans le SQL Editor du projet choisi.
create table if not exists public.davidoff_contacts (
 owner_id uuid not null references auth.users(id) on delete cascade,
 slot smallint not null check(slot between 1 and 4),
 name text not null check(char_length(name) between 1 and 60),
 phone text not null default '' check(char_length(phone)<=40),
 photo_path text,
 updated_at timestamptz not null default now(),
 primary key(owner_id,slot),
 constraint davidoff_photo_owner check(photo_path is null or split_part(photo_path,'/',1)=owner_id::text)
);
alter table public.davidoff_contacts enable row level security;
revoke all on public.davidoff_contacts from anon, authenticated;
grant select,insert,update,delete on public.davidoff_contacts to authenticated;
drop policy if exists davidoff_own_contacts on public.davidoff_contacts;
create policy davidoff_own_contacts on public.davidoff_contacts for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('davidoff-private','davidoff-private',false,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists davidoff_own_photos on storage.objects;
create policy davidoff_own_photos on storage.objects for all to authenticated using (bucket_id='davidoff-private' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='davidoff-private' and (storage.foldername(name))[1]=(select auth.uid())::text);

create table if not exists public.davidoff_settings (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 greeting text not null default 'Bonjour David, que veux-tu faire ?' check(char_length(greeting) between 1 and 100),
 updated_at timestamptz not null default now()
);
alter table public.davidoff_settings enable row level security;
revoke all on public.davidoff_settings from anon, authenticated;
grant select,insert,update,delete on public.davidoff_settings to authenticated;
drop policy if exists davidoff_own_settings on public.davidoff_settings;
create policy davidoff_own_settings on public.davidoff_settings for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
