'use client';

import { supabase } from './supabase';

export const MAX_UPLOAD_MB = 50; // Supabase free plan limit per file

/** Uploads to the "media" bucket under the team's folder and returns a public URL. */
export async function uploadFile(file: File, workspaceId: string): Promise<string> {
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${workspaceId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('media').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw error;
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}
