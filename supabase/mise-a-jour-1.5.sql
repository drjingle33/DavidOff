-- DavidOff V1.5.0 : canal privé pour l'appel vidéo, à exécuter une seule fois.
drop policy if exists davidoff_call_receive on realtime.messages;
create policy davidoff_call_receive on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'davidoff-call-' || (select auth.uid())::text);
drop policy if exists davidoff_call_send on realtime.messages;
create policy davidoff_call_send on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) = 'davidoff-call-' || (select auth.uid())::text);
