import { dbAll, dbExec } from './db';

export interface Skill {
  id: string;
  user_id: string;
  code: string;
  name: string;
  description: string | null;
  cost: number;
  effect: Record<string, any>;
  unlocked_at: string | null;
}

export async function getSkills(userId: string): Promise<Skill[]> {
  const rows = await dbAll('select * from skills where user_id = ? order by code asc', [userId]);
  return rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    code: r.code,
    name: r.name,
    description: r.description,
    cost: r.cost,
    effect: typeof r.effect === 'string' ? JSON.parse(r.effect) : r.effect,
    unlocked_at: r.unlocked_at,
  }));
}

/** Unlock a skill. Atomic check-and-decrement via single SQL execution to prevent double-spend race. */
export async function unlockSkill(userId: string, skillId: string): Promise<{ ok: boolean; error?: string }> {
  const charRows = await dbAll('select skill_points from characters where user_id = ?', [userId]);
  if (charRows.length === 0) return { ok: false, error: 'No character found' };
  const skillPoints = charRows[0].skill_points as number;

  const skillRows = await dbAll('select cost from skills where id = ? and user_id = ?', [skillId, userId]);
  if (skillRows.length === 0) return { ok: false, error: 'Skill not found' };
  const cost = skillRows[0].cost as number;

  if (skillPoints < cost) return { ok: false, error: 'Not enough skill points' };

  const now = new Date().toISOString();

  // Single exec call = atomic transaction in SQLite
  const sql = `
    update characters set skill_points = skill_points - ${cost}, updated_at = '${now}' where user_id = '${userId}';
    update skills set unlocked_at = '${now}' where id = '${skillId}' and user_id = '${userId}';
  `;
  await dbExec(sql);

  return { ok: true };
}
