/** XP required per level (level N requires N * XP_PER_LEVEL total XP) */
export const XP_PER_LEVEL = 1000;

/** Rank thresholds by level */
export const RANK_THRESHOLDS: { rank: string; minLevel: number }[] = [
  { rank: 'E', minLevel: 1 },
  { rank: 'D', minLevel: 10 },
  { rank: 'C', minLevel: 25 },
  { rank: 'B', minLevel: 50 },
  { rank: 'A', minLevel: 100 },
  { rank: 'S', minLevel: 200 },
];

/** Get rank for a given level */
export function getRankForLevel(level: number): string {
  for (let i = RANK_THRESHOLDS.length - 1; i >= 0; i--) {
    if (level >= RANK_THRESHOLDS[i].minLevel) {
      return RANK_THRESHOLDS[i].rank;
    }
  }
  return 'E';
}

/** XP required to reach a specific level */
export function xpForLevel(level: number): number {
  return level * XP_PER_LEVEL;
}

/** XP required to reach next level from current level */
export function xpToNextLevel(currentLevel: number): number {
  return (currentLevel + 1) * XP_PER_LEVEL;
}

/** Derived stat formulas */
export function calculateHP(level: number, strength: number): number {
  return level * 10 + strength;
}

export function calculateMP(level: number, intelligence: number): number {
  return level * 5 + intelligence;
}

export function calculateDodge(agility: number): number {
  return agility * 0.005; // 0.5% per agility
}

export function calculateCrit(agility: number): number {
  return agility * 0.003; // 0.3% per agility
}

export function calculateSpeed(agility: number): number {
  return agility;
}

/** Calculate all derived stats */
export function calculateDerivedStats(character: {
  level: number;
  strength: number;
  agility: number;
  intelligence: number;
}): {
  hp: number;
  mp: number;
  dodge: number;
  crit: number;
  speed: number;
} {
  return {
    hp: calculateHP(character.level, character.strength),
    mp: calculateMP(character.level, character.intelligence),
    dodge: calculateDodge(character.agility),
    crit: calculateCrit(character.agility),
    speed: calculateSpeed(character.agility),
  };
}

/** Levels at which new skill slots unlock */
export const SKILL_SLOT_LEVELS = [10, 25, 50];

/** Get number of skill slots for a level */
export function getSkillSlotsForLevel(level: number): number {
  let slots = 1; // base slot
  for (const threshold of SKILL_SLOT_LEVELS) {
    if (level >= threshold) slots++;
  }
  return Math.min(slots, 4); // max 4 slots
}