import { supabase } from './supabase';
import { createCharacter, getCharacter } from './character';
import { getActiveQuests } from './quests';

/**
 * Sign in with Google OAuth
 */
export async function signInWithGoogle(): Promise<{ error: string | null }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
    },
  });
  return { error: error?.message ?? null };
}

/**
 * Sign out the current user
 */
export async function signOut(): Promise<{ error: string | null }> {
  const { error } = await supabase.auth.signOut();
  return { error: error?.message ?? null };
}

/**
 * Get the current session
 */
export async function getSession(): Promise<{ user: { id: string; email: string } | null; error: string | null }> {
  const { data, error } = await supabase.auth.getSession();
  if (error) return { user: null, error: error.message };
  if (!data.session?.user) return { user: null, error: null };
  return {
    user: { id: data.session.user.id, email: data.session.user.email ?? '' },
    error: null,
  };
}

/**
 * Subscribe to auth state changes
 */
export function onAuthStateChange(callback: (user: { id: string; email: string } | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null);
  });
  return data?.subscription;
}

/**
 * Ensure a character exists for the user, creating one if needed
 */
export async function ensureCharacter(userId: string): Promise<any> {
  // Try to get existing character
  const { data: existing } = await supabase
    .from('characters')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (existing) return existing;

  // Create new character
  const character = await createCharacter(userId);
  return character;
}