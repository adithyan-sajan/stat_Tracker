import { dbRun, dbAll } from './db';

export const XP_PER_LEVEL = 1000; // single tuning knob: level N needs N * XP_PER_LEVEL

export interface Character {
  id: string;
  user_id: string;
  name: string;
  level: number;
  xp: number;
  strength: number;
  agility: number;
  intelligence: number;
  skill_points: number;
  updated_at: string;
}

export async function getCharacter(userId: string): Promise<Character | null> {
  const rows = await dbAll('select * from characters where user_id = ?', [userId]);
  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id,
    user_id: r.user_id,
    name: r.name,
    level: r.level,
    xp: r.xp,
    strength: r.strength,
    agility: r.agility,
    intelligence: r.intelligence,
    skill_points: r.skill_points,
    updated_at: r.updated_at,
  };
}

/** Award XP and stat deltas. Handles level-ups and grants +1 skill point per level. */
export async function awardXP(
  userId: string,
  xpGain: number,
  statDeltas: Record<string, number>
): Promise<void> {
  const char = await getCharacter(userId);
  if (!char) return;

  let newXp = char.xp + xpGain;
  let newLevel = char.level;
  let newSkillPoints = char.skill_points;

  // Level up while XP meets threshold
  while (newXp >= newLevel * XP_PER_LEVEL) {
    newLevel += 1;
    newSkillPoints += 1;
  }

  const newStrength = char.strength + (statDeltas.strength || 0);
  const newAgility = char.agility + (statDeltas.agility || 0);
  const newIntelligence = char.intelligence + (statDeltas.intelligence || 0);
  const now = new Date().toISOString();

  await dbRun(
    `update characters set
      xp = ?, level = ?, strength = ?, agility = ?, intelligence = ?,
      skill_points = ?, updated_at = ?
    where user_id = ?`,
    [newXp, newLevel, newStrength, newAgility, newIntelligence, newSkillPoints, now, userId]
  );

  // Enqueue character update for sync
  await dbRun(
    `insert into sync_queue (id, operation, table, record_id, payload, sync_status, attempts)
     values (?, 'update', 'characters', ?, ?, 'pending', 0)
     on conflict(id) do nothing`,
    [crypto.randomUUID(), userId, JSON.stringify({ xp: newXp, level: newLevel, strength: newStrength, agility: newAgility, intelligence: newIntelligence, skill_points: newSkillPoints, updated_at: now })]
  );
}

export async function createCharacter(
  userId: string,
  name: string = 'Hunter'
): Promise<void> {
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await dbRun(
    `insert into characters (id, user_id, name, level, xp, strength, agility, intelligence, skill_points, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, name, 1, 0, 10, 10, 10, 0, now]
  );
}
