/** Every seed database loads into sql.js (the browser's SQLite) and has the tables the catalog lists. */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import initSqlJs from 'sql.js';
import { PYTHON_SETUPS, SQL_SEEDS } from '../../../src/lib/runners/seeds';
import { formatSqlResults } from '../../../src/lib/runners/sqlformat';

const ROOT = join(__dirname, '../../..');

describe('seed databases', async () => {
  const SQL = await initSqlJs({ locateFile: (f: string) => join(ROOT, 'node_modules/sql.js/dist', f) });

  for (const seed of SQL_SEEDS) {
    it(`"${seed.id}" loads and has the catalogued tables`, () => {
      const db = new SQL.Database();
      db.exec(readFileSync(join(ROOT, 'public/seeds', `${seed.id}.sql`), 'utf8'));
      const tables = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")[0]!.values.map((r) => r[0]);
      expect(tables).toEqual([...seed.tables].sort());
      for (const t of seed.tables) {
        const n = db.exec(`SELECT COUNT(*) FROM ${t}`)[0]!.values[0]![0] as number;
        expect(n, `${seed.id}.${t} has rows`).toBeGreaterThan(0);
      }
      expect(db.exec('PRAGMA foreign_key_check')).toEqual([]);
      db.close();
    });
  }

  it('formats a join exactly as the ```output text', () => {
    const db = new SQL.Database();
    db.exec(readFileSync(join(ROOT, 'public/seeds/shop.sql'), 'utf8'));
    const res = db.exec('SELECT c.name, COUNT(o.id) AS orders FROM customers c LEFT JOIN orders o ON o.customer_id = c.id GROUP BY c.id ORDER BY c.id LIMIT 2');
    expect(formatSqlResults(res)).toBe('name         | orders\n-------------+-------\nAda Lovelace | 3\nAlan Turing  | 1');
    db.close();
  });

  it('every Python setup module exists', () => {
    for (const s of PYTHON_SETUPS) expect(existsSync(join(ROOT, 'public/seeds/python', `${s.id}.py`))).toBe(true);
  });
});
