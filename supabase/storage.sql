-- Supabase Storage Policies for quest-proofs bucket
-- Run this in Supabase SQL Editor

-- Create the quest-proofs bucket (if not exists via dashboard)
-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES ('quest-proofs', 'quest-proofs', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
-- ON CONFLICT (id) DO NOTHING;

-- Storage policies for quest-proofs bucket

-- Allow authenticated users to upload to their own folder
create policy "Users can upload own quest proofs"
  on storage.objects for insert
  with check (
    bucket_id = 'quest-proofs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow authenticated users to read any quest proof (for verification)
create policy "Authenticated users can read quest proofs"
  on storage.objects for select
  using (
    bucket_id = 'quest-proofs'
    and auth.role() = 'authenticated'
  );

-- Allow users to delete their own quest proofs
create policy "Users can delete own quest proofs"
  on storage.objects for delete
  using (
    bucket_id = 'quest-proofs'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow service role to delete old proofs (for 30-day cleanup)
create policy "Service role can delete any quest proof"
  on storage.objects for delete
  using (
    bucket_id = 'quest-proofs'
    and auth.role() = 'service_role'
  );