import { DurableObject } from 'cloudflare:workers';
import type { Env } from './index';

import { type IngestBatch, kstDay } from './events';

const KEEP_DAYS = 180;

export class DangguStats extends DurableObject<Env> {
  private sql: SqlStorage;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS counts (
      day TEXT, ev TEXT, plat TEXT, ver TEXT, mode TEXT, game TEXT, k TEXT, n INTEGER,
      PRIMARY KEY (day, ev, plat, ver, mode, game, k))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS devices (day TEXT, plat TEXT, ver TEXT, did TEXT, PRIMARY KEY (day, plat, did))`);
  }

  async ingest(batch: IngestBatch, now: number): Promise<void> {
    const day = kstDay(now);
    this.sql.exec('INSERT OR IGNORE INTO devices (day, plat, ver, did) VALUES (?, ?, ?, ?)', day, batch.plat, batch.ver, batch.did);
    for (const e of batch.events) {
      this.sql.exec(
        `INSERT INTO counts (day, ev, plat, ver, mode, game, k, n) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT (day, ev, plat, ver, mode, game, k) DO UPDATE SET n = n + 1`,
        day, e.e, batch.plat, batch.ver, e.mode, e.game, e.k,
      );
    }
    // 오래된 기록은 가끔 지운다
    if (Math.random() < 0.02) {
      const cut = kstDay(now - KEEP_DAYS * 86400_000);
      this.sql.exec('DELETE FROM counts WHERE day < ?', cut);
      this.sql.exec('DELETE FROM devices WHERE day < ?', cut);
    }
  }

  async read(days: number, now: number): Promise<{ counts: unknown[]; devices: unknown[]; from: string; to: string }> {
    const from = kstDay(now - (days - 1) * 86400_000), to = kstDay(now);
    const counts = this.sql.exec('SELECT day, ev, plat, ver, mode, game, k, n FROM counts WHERE day >= ? ORDER BY day', from).toArray();
    const devices = this.sql.exec('SELECT day, plat, ver, COUNT(*) AS n FROM devices WHERE day >= ? GROUP BY day, plat, ver ORDER BY day', from).toArray();
    return { counts, devices, from, to };
  }
}
