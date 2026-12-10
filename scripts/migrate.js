import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool } = pg;
const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(here, '../migrations');

if (!process.env.DB_URL) {
    throw new Error('DB_URL is required to run database migrations.');
}

const ssl = process.env.DB_CA
    ? { ca: process.env.DB_CA.replace(/\\\\n/g, '\\n') }
    : process.env.DB_SSL_INSECURE === 'true'
        ? { rejectUnauthorized: false }
        : true;

const pool = new Pool({ connectionString: process.env.DB_URL, ssl });
const client = await pool.connect();

try {
    await client.query('SELECT pg_advisory_lock($1)', [3402026]);
    await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            migration_id VARCHAR(255) PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    `);

    const files = (await readdir(migrationsDir))
        .filter((name) => name.endsWith('.sql'))
        .sort();

    for (const filename of files) {
        const alreadyApplied = await client.query(
            'SELECT 1 FROM schema_migrations WHERE migration_id = $1',
            [filename]
        );

        if (alreadyApplied.rowCount > 0) {
            console.log(`Skipping already applied migration: ${filename}`);
            continue;
        }

        const sql = await readFile(path.join(migrationsDir, filename), 'utf8');
        await client.query('BEGIN');
        try {
            await client.query(sql);
            await client.query(
                'INSERT INTO schema_migrations (migration_id) VALUES ($1)',
                [filename]
            );
            await client.query('COMMIT');
            console.log(`Applied migration: ${filename}`);
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        }
    }
} finally {
    try {
        await client.query('SELECT pg_advisory_unlock($1)', [3402026]);
    } finally {
        client.release();
        await pool.end();
    }
}
