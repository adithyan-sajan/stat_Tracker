import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Defer the error to runtime so the module can still import in tests/dev
  console.warn('[supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY env vars');
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl ?? '',
  supabaseAnonKey ?? ''
);

/**
 * Upload a photo to Supabase Storage and return the public URL
 */
export async function uploadPhoto(
  file: File,
  userId: string
): Promise<string> {
  const fileExt = file.name.split('.').pop() ?? 'jpg';
  const fileName = `${crypto.randomUUID()}.${fileExt}`;
  const filePath = `${userId}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('quest-proofs')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Failed to upload photo: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from('quest-proofs').getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * Delete a photo from Supabase Storage
 */
export async function deletePhoto(userId: string, fileName: string): Promise<void> {
  const filePath = `${userId}/${fileName}`;
  const { error } = await supabase.storage.from('quest-proofs').remove([filePath]);
  if (error) {
    console.warn(`Failed to delete photo: ${error.message}`);
  }
}

/**
 * Get the public URL for a photo
 */
export function getPhotoUrl(userId: string, fileName: string): string {
  const filePath = `${userId}/${fileName}`;
  const { data } = supabase.storage.from('quest-proofs').getPublicUrl(filePath);
  return data.publicUrl;
}