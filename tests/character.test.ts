import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getCharacter, checkRankUp, createCharacter } from '../src/lib/character';
import { getRankForLevel, calculateDerivedStats, calculateHP, calculateMP, calculateDodge, calculateCrit, calculateSpeed } from '../src/lib/constants';

// Mock supabase
vi.mock('../src/lib/supabase', () => ({
  supabase: {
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

describe('Character', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateDerivedStats (from constants)', () => {
    it('calculates HP correctly: level * 10 + strength', () => {
      const stats = calculateDerivedStats({ level: 5, strength: 15, agility: 12, intelligence: 14 });
      expect(stats.hp).toBe(5 * 10 + 15); // 65
    });

    it('calculates MP correctly: level * 5 + intelligence', () => {
      const stats = calculateDerivedStats({ level: 5, strength: 15, agility: 12, intelligence: 14 });
      expect(stats.mp).toBe(5 * 5 + 14); // 39
    });

    it('calculates dodge correctly: agility * 0.005', () => {
      const stats = calculateDerivedStats({ level: 1, strength: 10, agility: 20, intelligence: 10 });
      expect(stats.dodge).toBe(0.1); // 20 * 0.005
    });

    it('calculates crit correctly: agility * 0.003', () => {
      const stats = calculateDerivedStats({ level: 1, strength: 10, agility: 20, intelligence: 10 });
      expect(stats.crit).toBe(0.06); // 20 * 0.003
    });

    it('calculates speed correctly: equals agility', () => {
      const stats = calculateDerivedStats({ level: 1, strength: 10, agility: 20, intelligence: 10 });
      expect(stats.speed).toBe(20);
    });
  });

  describe('getRankForLevel', () => {
    it('returns E for level 1-9', () => {
      expect(getRankForLevel(1)).toBe('E');
      expect(getRankForLevel(9)).toBe('E');
    });

    it('returns D for level 10-24', () => {
      expect(getRankForLevel(10)).toBe('D');
      expect(getRankForLevel(24)).toBe('D');
    });

    it('returns C for level 25-49', () => {
      expect(getRankForLevel(25)).toBe('C');
      expect(getRankForLevel(49)).toBe('C');
    });

    it('returns B for level 50-99', () => {
      expect(getRankForLevel(50)).toBe('B');
      expect(getRankForLevel(99)).toBe('B');
    });

    it('returns A for level 100-199', () => {
      expect(getRankForLevel(100)).toBe('A');
      expect(getRankForLevel(199)).toBe('A');
    });

    it('returns S for level 200+', () => {
      expect(getRankForLevel(200)).toBe('S');
      expect(getRankForLevel(250)).toBe('S');
    });
  });
});