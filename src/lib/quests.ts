import { dbRun, dbAll } from './db';

const STAT_BY_CATEGORY: Record<string, string> = {
  workout: 'strength',
  study: 'intelligence',
  other: 'strength', // default: small strength bump for any real-life action
};

const XP_PER_QUEST = 100;
const STAT_GAIN_PER_QUEST = 5;

export interface Quest {
  id: string;
  user_id: string;
  type: 'daily' | 'one_time';
  title: string;
  description: string | null;
  category: string;
  xp_reward: number;
  stat_reward: Record<string, number>;
  is_active: boolean;
  resets_at: string | null;
  completed_at: string | null;
}

/** Seed starter quests for a new user */
export async function seedStarterQuests(userId: string): Promise<void> {
  const now = new Date();
  const resetsAt = nextMidnight(now).toISOString();

  const dailyQuests = [
    { title: 'Do 20 pushups', category: 'workout' as const },
    { title: 'Read 10 pages', category: 'study' as const },
    { title: 'Walk 30 minutes', category: 'workout' as const },
  ];

  const oneTimeQuests = [
    { title: 'Complete your first quest', category: 'other' as const },
    { title: 'Work out 3 days in a row', category: 'workout' as const },
  ];

  for (const q of dailyQuests) {
    await dbRun(
      `insert into quests (id, user_id, type, title, description, category, xp_reward, stat_reward, is_active, resets_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [
        crypto.randomUUID(),
        userId,
        'daily',
        q.title,
        null,
        q.category,
        XP_PER_QUEST,
        JSON.stringify({ [STAT_BY_CATEGORY[q.category]]: STAT_GAIN_PER_QUEST }),
        resetsAt,
      ]
    );
  }

  for (const q of oneTimeQuests) {
    await dbRun(
      `insert into quests (id, user_id, type, title, description, category, xp_reward, stat_reward, is_active, resets_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, 1, null)`,
      [
        crypto.randomUUID(),
        userId,
        'one_time',
        q.title,
        null,
        q.category,
        XP_PER_QUEST,
        JSON.stringify({ [STAT_BY_CATEGORY[q.category]]: STAT_GAIN_PER_QUEST }),
      ]
    );
  }
}

function nextMidnight(date: Date): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  next.setHours(0, 0, 0, 0);
  return next;
}

export async function getActiveQuests(userId: string): Promise<Quest[]> {
  const now = new Date();

  // Reset any daily quests whose resets_at is in the past
  await dbRun(
    `update quests
     set completed_at = null, resets_at = ?, updated_at = ?
     where type = 'daily' and user_id = ? and (completed_at is not null or resets_at < ?)`,
    [nextMidnight(now).toISOString(), now.toISOString(), userId, now.toISOString()]
  );

  const rows = await dbAll(
    `select * from quests where user_id = ? and is_active = 1 order by type desc, created_at asc`,
    [userId]
  );

  return rows.map((r) => ({
    id: r.id,
    user_id: r.user_id,
    type: r.type as 'daily' | 'one_time',
    title: r.title,
    description: r.description,
    category: r.category,
    xp_reward: r.xp_reward,
    stat_reward: typeof r.stat_reward === 'string' ? JSON.parse(r.stat_reward) : r.stat_reward,
    is_active: r.is_active === 1,
    resets_at: r.resets_at,
    completed_at: r.completed_at,
  }));
}

/** Complete a quest — idempotent via quest_log dedupe. Returns whether XP was actually awarded. */
export async function completeQuest(userId: string, questId: string): Promise<{ awarded: boolean }> {
  // Idempotency: check if already completed
  const existing = await dbAll(
    'select * from quest_log where quest_id = ? and user_id = ?',
    [questId, userId]
  );
  if (existing.length > 0) {
    return { awarded: false };
  }

  const questRow = await dbAll('select * from quests where id = ? and user_id = ?', [questId, userId]);
  if (questRow.length === 0) return { awarded: false };
  const quest = questRow[0];

  const logId = crypto.randomUUID();
  const now = new Date().toISOString();

  const statReward: Record<string, number> =
    typeof quest.stat_reward === 'string' ? JSON.parse(quest.stat_reward) : quest.stat_reward;

  // Insert quest_log locally
  await dbRun(
    `insert into quest_log (id, user_id, quest_id, completed_at, xp_awarded, stats_awarded, device_id)
     values (?, ?, ?, ?, ?, ?, ?)`,
    [logId, userId, questId, now, quest.xp_reward, JSON.stringify(statReward), 'device-local']
  );

  // Mark quest completed
  const resetsAt = quest.type === 'daily' ? nextMidnight(new Date()).toISOString() : null;
  await dbRun(
    `update quests set completed_at = ?, resets_at = ?, updated_at = ? where id = ?`,
    [now, resetsAt, now, questId]
  );

  // Award XP and stats via character lib (additive, local-first)
  const { awardXP } = await import('./character');
  await awardXP(userId, quest.xp_reward, statReward);

  // Enqueue sync operation (idempotent by logId)
  await dbRun(
    `insert into sync_queue (id, operation, table, record_id, payload, sync_status, attempts)
     values (?, 'insert', 'quest_log', ?, ?, 'pending', 0)
     on conflict(id) do nothing`,
    [logId, questId, JSON.stringify({ quest_id: questId, xp_awarded: quest.xp_reward, stats_awarded: statReward, completed_at: now })]
  );

  return { awarded: true };
}

/** Reset daily quests at midnight local time. Call on app open. */
export async function resetDailyQuests(userId: string): Promise<void> {
  const now = new Date();
  await dbRun(
    `update quests
     set completed_at = null, resets_at = ?, updated_at = ?
     where type = 'daily' and user_id = ? and completed_at is not null`,
    [nextMidnight(now).toISOString(), now.toISOString(), userId]
  );
}
