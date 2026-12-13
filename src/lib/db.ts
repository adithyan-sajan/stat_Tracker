// Local-first SQLite layer (sql.js) with migration runner and sync queue.
// Mirrors the Supabase schema locally for offline-first operation.

import initSqlJs from 'sql.js';

let dbPromise: Promise<any> | null = null;

const MIGRATION_VERSION = 1;

// Stat counters that get additive merge on pull (never last-write-wins)
export const ADDITIVE_FIELDS = new Set(['strength', 'agility', 'intelligence', 'xp', 'skill_points']);

const MIGRATION_SQL = `
create table if not exists schema_version (version integer primary key);
create table if not exists profiles (id text primary key, email text, timezone text, updated_at text);
create table if not exists characters (id text primary key, user_id text not null unique, name text not null default 'Hunter', level integer not null default 1, xp integer not null default 0, strength integer not null default 10, agility integer not null default 10, intelligence integer not null default 10, skill_points integer not null default 0, updated_at text);
create table if not exists stats (id text primary key, code text unique not null, label text not null, description text);
create table if not exists quests (id text primary key, user_id text not null, type text not null, title text not null, description text, category text not null, xp_reward integer not null default 100, stat_reward text not null default '{}', is_active integer not null default 1, resets_at text, completed_at text, created_at text, updated_at text);
create table if not exists quest_log (id text primary key, user_id text not null, quest_id text not null, completed_at text default (datetime('now')), xp_awarded integer not null default 0, stats_awarded text not null default '{}', device_id text, created_at text default (datetime('now')));
create table if not exists skills (id text primary key, user_id text not null, code text not null, name text not null, description text, cost integer not null default 1, effect text not null default '{}', unlocked_at text, created_at text default (datetime('now')));
create table if not exists sync_queue (id text primary key, operation text not null, table text not null, record_id text, payload text not null, sync_status text not null default 'pending', attempts integer not null default 0, created_at text default (datetime('now')));
insert or ignore into stats (id, code, label, description) values ('stat-strength', 'strength', 'Strength', 'Physical power. Gained from workout quests.'), ('stat-agility', 'agility', 'Agility', 'Speed and reflexes.'), ('stat-intelligence', 'intelligence', 'Intelligence', 'Knowledge and wisdom. Gained from study quests.');
insert or ignore into schema_version (version) values (${MIGRATION_VERSION});
`;

async function getDb(): Promise<any> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await initSqlJs({
        locateFile: (file: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`,
      });
      const db = new SQL.Database();

      const currentVersion = getUserVersion(db);
      if (currentVersion < MIGRATION_VERSION) {
        db.exec(MIGRATION_SQL);
      }

      return db;
    })();
  }
  return dbPromise;
}

function getUserVersion(db: any): number {
  try {
    const res = db.exec("SELECT version FROM schema_version ORDER BY version DESC LIMIT 1");
    return res.length > 0 ? (res[0].values[0][0] as number) : 0;
  } catch {
    return 0;
  }
}

function rowToObject(columns: string[], values: any[]): any {
  const obj: any = {};
  columns.forEach((col, i) => {
    obj[col] = values[i];
  });
  return obj;
}

export async function dbRun(sql: string, params: any[] = []): Promise<void> {
  const database = await getDb();
  const stmt = database.prepare(sql);
  try {
    stmt.bind(params);
    stmt.run();
  } finally {
    stmt.free();
  }
}

export async function dbAll(sql: string, params: any[] = []): Promise<any[]> {
  const database = await getDb();
  const stmt = database.prepare(sql);
  try {
    stmt.bind(params);
    const result = stmt.run();
    return (result.values as any[][]).map((row: any[]) => rowToObject(result.columns, row));
  } finally {
    stmt.free();
  }
}

export async function dbExec(sql: string): Promise<void> {
  const database = await getDb();
  database.exec(sql);
}

export async function closeDb() {
  if (dbPromise) {
    const database = await dbPromise;
    database.close();
    dbPromise = null;
  }
}
