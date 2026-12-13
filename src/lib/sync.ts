import { dbRun, dbAll } from './db';
import { supabase } from './supabase';

const MAX_ATTEMPTS = 5;
const SUPABASE_REST = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1`;

async function restHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? '';
  return {
    apikey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  };
}

export async function enqueue(
  operation: 'insert' | 'update' | 'delete',
  table: string,
  recordId: string,
  payload: any,
  idempotencyKey: string
): Promise<void> {
  await dbRun(
    `insert into sync_queue (id, operation, table, record_id, payload, sync_status, attempts)
     values (?, ?, ?, ?, ?, 'pending', 0)
     on conflict(id) do nothing`,
    [idempotencyKey, operation, table, recordId, JSON.stringify(payload)]
  );
}

export async function flush(): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;

  const pending = await dbAll(
    "select * from sync_queue where sync_status = 'pending' order by created_at asc"
  );

  for (const item of pending) {
    const headers = await restHeaders();
    const { table, operation, record_id, payload } = item as any;
    const p = JSON.parse(payload);

    let ok = false;

    if (operation === 'insert') {
      const res = await fetch(`${SUPABASE_REST}/${table}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...p, id: item.id }),
      });
      if (res.ok) {
        await dbRun("update sync_queue set sync_status = 'synced' where id = ?", [item.id]);
        ok = true;
      } else if (res.status === 409) {
        // Idempotency: record already exists on server (duplicate sync or another device)
        await dbRun("update sync_queue set sync_status = 'synced' where id = ?", [item.id]);
        ok = true;
      }
    } else if (operation === 'update') {
      const res = await fetch(`${SUPABASE_REST}/${table}?id=eq.${record_id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(p),
      });
      ok = res.ok;
      if (ok) await dbRun("update sync_queue set sync_status = 'synced' where id = ?", [item.id]);
    } else if (operation === 'delete') {
      const res = await fetch(`${SUPABASE_REST}/${table}?id=eq.${record_id}`, {
        method: 'DELETE',
        headers,
      });
      ok = res.ok;
      if (ok) await dbRun("update sync_queue set sync_status = 'synced' where id = ?", [item.id]);
    }

    if (!ok) {
      const attempts = (item.attempts as number) + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await dbRun(
          "update sync_queue set sync_status = 'failed', attempts = ? where id = ?",
          [attempts, item.id]
        );
        failed += 1;
      } else {
        await dbRun("update sync_queue set attempts = ? where id = ?", [attempts, item.id]);
      }
    } else {
      synced += 1;
    }
  }

  return { synced, failed };
}

export async function pull(): Promise<void> {
  const headers = await restHeaders();
  const userId = (await supabase.auth.getSession()).data.session?.user?.id;
  if (!userId) return;

  // Pull characters with additive merge for stat counters
  const charRes = await fetch(`${SUPABASE_REST}/characters?user_id=eq.${userId}`, { headers });
  const chars = (await charRes.json()) as any[];
  for (const c of chars) {
    const local = await dbAll('select * from characters where user_id = ?', [userId]);
    if (local.length === 0) {
      await dbRun(
        `insert into characters (id, user_id, name, level, xp, strength, agility, intelligence, skill_points, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [c.id, c.user_id, c.name, c.level, c.xp, c.strength, c.agility, c.intelligence, c.skill_points, c.updated_at]
      );
    } else {
      const l = local[0];
      // Additive merge: sum deltas from server since last sync
      await dbRun(
        `update characters set
          name = ?,
          level = ?,
          xp = xp + ?,
          strength = strength + ?,
          agility = agility + ?,
          intelligence = intelligence + ?,
          skill_points = skill_points + ?,
          updated_at = ?
        where user_id = ?`,
        [
          c.name,
          c.level,
          c.xp - (l.xp || 0),
          c.strength - (l.strength || 0),
          c.agility - (l.agility || 0),
          c.intelligence - (l.intelligence || 0),
          c.skill_points - (l.skill_points || 0),
          c.updated_at,
          userId,
        ]
      );
    }
  }

  // Pull quests (last-write-wins for timestamps/completed_at)
  const questRes = await fetch(`${SUPABASE_REST}/quests?user_id=eq.${userId}`, { headers });
  const quests = (await questRes.json()) as any[];
  for (const q of quests) {
    await dbRun(
      `insert or replace into quests (id, user_id, type, title, description, category, xp_reward, stat_reward, is_active, resets_at, completed_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [q.id, q.user_id, q.type, q.title, q.description, q.category, q.xp_reward, q.stat_reward, q.is_active ? 1 : 0, q.resets_at, q.completed_at, q.updated_at]
    );
  }

  // Pull skills
  const skillRes = await fetch(`${SUPABASE_REST}/skills?user_id=eq.${userId}`, { headers });
  const skills = (await skillRes.json()) as any[];
  for (const s of skills) {
    await dbRun(
      `insert or replace into skills (id, user_id, code, name, description, cost, effect, unlocked_at, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [s.id, s.user_id, s.code, s.name, s.description, s.cost, s.effect, s.unlocked_at, s.created_at]
    );
  }
}

export async function sync(): Promise<{ synced: number; failed: number; pulled: boolean }> {
  const { synced, failed } = await flush();
  await pull();
  return { synced, failed, pulled: true };
}
