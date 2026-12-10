insert into storage.buckets (id, name, public, file_size_limit)
values ('xp-checkpoints', 'xp-checkpoints', true, 10485760);

-- This is an intentionally shared demo: room links grant access to their VM.
create policy "Read shared XP checkpoints" on storage.objects
for select to anon, authenticated
using (bucket_id = 'xp-checkpoints');

create policy "Save shared XP checkpoints" on storage.objects
for insert to anon, authenticated
with check (bucket_id = 'xp-checkpoints');

create policy "Replace shared XP checkpoint manifests" on storage.objects
for update to anon, authenticated
using (bucket_id = 'xp-checkpoints')
with check (bucket_id = 'xp-checkpoints');
