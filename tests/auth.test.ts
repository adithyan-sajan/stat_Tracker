import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ensureCharacter, signInWithGoogle, signOut, getSession } from '../src/lib/auth';

// Mock supabase
vi.mock('../src/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithOAuth: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn(),
      insert: vi.fn(),
      upsert: vi.fn(),
    })),
    rpc: vi.fn(),
  },
}));

import { supabase } from '../src/lib/supabase';

describe('Auth', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('signInWithGoogle calls supabase auth with google provider', async () => {
    (supabase.auth.signInWithOAuth as any).mockResolvedValue({ error: null });
    const result = await signInWithGoogle();
    expect(supabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: expect.stringContaining('/auth/callback') },
    });
    expect(result.error).toBeNull();
  });

  it('signOut calls supabase auth signOut', async () => {
    (supabase.auth.signOut as any).mockResolvedValue({ error: null });
    const result = await signOut();
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(result.error).toBeNull();
  });

  it('getSession returns user when session exists', async () => {
    (supabase.auth.getSession as any).mockResolvedValue({
      data: { session: { user: { id: 'test-user', email: 'test@test.com' } } },
      error: null,
    });
    const result = await getSession();
    expect(result.user).toEqual({ id: 'test-user', email: 'test@test.com' });
    expect(result.error).toBeNull();
  });
});