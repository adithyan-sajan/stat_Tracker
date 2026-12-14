import { supabase } from './supabase';
import { createCharacter } from './character';

export interface AuthResult {
  userId: string | null;
  error: string | null;
}

export async function signInWithGoogle(): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  if (error) return { userId: null, error: error.message };
  return { userId: null, error: null }; // OAuth redirect; userId available on callback
}

export async function signOut(): Promise<AuthResult> {
  const { error } = await supabase.auth.signOut();
  if (error) return { userId: null, error: error.message };
  return { userId: null, error: null };
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) return { user: null, error: error.message };
  return { user: data.session?.user ?? null, error: null };
}

export function onAuthStateChange(callback: (user: any) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return data?.subscription;
}

export async function ensureCharacter(userId: string): Promise<void> {
  const { data: existing } = await supabase
    .from('characters')
    .select('id')
    .eq('user_id', userId)
    .single();

  if (existing) return;

  const { error } = await supabase.from('characters').insert({
    user_id: userId,
    name: 'Hunter',
    level: 1,
    xp: 0,
    strength: 10,
    agility: 10,
    intelligence: 10,
    skill_points: 0,
  });

  // Also create locally for offline-first operation
  await createCharacter(userId);

  if (error) console.error('[auth] ensureCharacter failed:', error.message);
}
