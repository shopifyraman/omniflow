import { createClient } from '@supabase/supabase-js';

// Browser client. The publishable key is public by design: row-level security in
// Postgres decides what each signed-in team member (or share link) can reach.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
);
