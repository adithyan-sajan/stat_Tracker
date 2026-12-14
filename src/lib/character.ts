import { supabase } from './supabase';
import { 
  calculateDerivedStats, 
  getRankForLevel, 
  XP_PER_LEVEL,
  calculateHP,
  calculateMP,
  calculateDodge,
  calculateCrit,
  calculateSpeed
} from './constants';

/**
 * Get character for a user
 */
export async function getCharacter(userId: string): Promise<any> {
  const { data, error } = await supabase
    .from('characters')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !data) return null;

  // Calculate derived stats
  const derived = calculateDerivedStats({
    level: data.level,
    strength: data.strength,
    agility: data.agility,
    intelligence: data.intelligence,
  });

  return {
    ...data,
    ...derived,
  };
}

/**
 * Create a new character for a user
 */
export async function createCharacter(userId: string): Promise<any> {
  const derived = calculateDerivedStats({
    level: 1,
    strength: 10,
    agility: 10,
    intelligence: 10,
  });

  const { data, error } = await supabase
    .from('characters')
    .insert({
      user_id: userId,
      name: 'Hunter',
      level: 1,
      xp: 0,
      strength: 10,
      agility: 10,
      intelligence: 10,
      skill_points: 0,
      rank: 'E',
      hp: derived.hp,
      mp: derived.mp,
      dodge: derived.dodge,
      crit: derived.crit,
      speed: derived.speed,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create character: ${error.message}`);

  return {
    ...data,
    ...derived,
  };
}

/**
 * Add XP and handle level up
 */
export async function addXP(userId: string, xpGain: number): Promise<any> {
  const { data: character, error } = await supabase
    .from('characters')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !character) throw new Error('Character not found');

  let newXP = character.xp + xpGain;
  let newLevel = character.level;
  let skillPointsGained = 0;

  // Check for level ups
  while (newXP >= (newLevel + 1) * 1000) { // XP_PER_LEVEL = 1000
    newLevel++;
    skillPointsGained++;
  }

  const newSkillPoints = character.skill_points + skillPointsGained;
  const newRank = getRankForLevel(newLevel);
  const derived = calculateDerivedStats({
    level: newLevel,
    strength: character.strength,
    agility: character.agility,
    intelligence: character.intelligence,
  });

  const { data: updateData, error: updateError } = await supabase
    .from('characters')
    .update({
      xp: newXP,
      level: newLevel,
      skill_points: newSkillPoints,
      rank: newRank,
      hp: derived.hp,
      mp: derived.mp,
      dodge: derived.dodge,
      crit: derived.crit,
      speed: derived.speed,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select()
    .single();

  if (updateError) throw new Error(`Failed to add XP: ${updateError.message}`);

  return {
    ...data,
    ...derived,
    leveledUp: skillPointsGained > 0,
    skillPointsGained,
  };
}

/**
 * Add stat points (from quest completion)
 */
export async function addStat(userId: string, stat: 'strength' | 'agility' | 'intelligence', amount: number): Promise<any> {
  const { data: character, error } = await supabase
    .from('characters')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !character) throw new Error('Character not found');

  const newStatValue = character[stat] + amount;
  const derived = calculateDerivedStats({
    level: character.level,
    strength: stat === 'strength' ? newStatValue : character.strength,
    agility: stat === 'agility' ? newStatValue : character.agility,
    intelligence: stat === 'intelligence' ? newStatValue : character.intelligence,
  });

  const { data: updateData, error: updateError } = await supabase
    .from('characters')
    .update({
      [stat]: newStatValue,
      hp: derived.hp,
      mp: derived.mp,
      dodge: derived.dodge,
      crit: derived.crit,
      speed: derived.speed,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select()
    .single();

  if (updateError) throw new Error(`Failed to add stat: ${updateError.message}`);

  return {
    ...data,
    ...derived,
  };
}

/**
 * Check and update rank based on level
 */
export function checkRankUp(character: { level: number; rank: string }): { rank: string; changed: boolean } {
  const newRank = getRankForLevel(character.level);
  return {
    rank: newRank,
    changed: newRank !== character.rank,
  };
}

/**
 * Spend skill points
 */
export async function spendSkillPoints(userId: string, amount: number): Promise<any> {
  const { data: character, error } = await supabase
    .from('characters')
    .select('skill_points')
    .eq('user_id', userId)
    .single();

  if (error || !character) throw new Error('Character not found');

  if (character.skill_points < amount) {
    throw new Error('Not enough skill points');
  }

  const { data: updateData, error: updateError } = await supabase
    .from('characters')
    .update({
      skill_points: character.skill_points - amount,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .select()
    .single();

  if (updateError) throw new Error(`Failed to spend skill points: ${updateError.message}`);

  return data;
}