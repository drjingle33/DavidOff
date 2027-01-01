-- V1.32 : autorise les musiques d'appel (10 Mo au maximum) dans le stockage privé.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg']
where id = 'davidoff-private';
