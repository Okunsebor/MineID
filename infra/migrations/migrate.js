/**
 * MineID Database Migration Runner
 * Executes versioned SQL migrations in order against PostgreSQL database.
 */

const fs = require('fs');
const path = require('path');

async function runMigrations(client) {
  console.log('[MigrationRunner] Starting database schema migrations...');

  // Ensure tracking table exists
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) UNIQUE NOT NULL,
      executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const migrationFiles = fs
    .readdirSync(__dirname)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const res = await client.query(
      'SELECT filename FROM schema_migrations WHERE filename = $1',
      [file]
    );

    if (res.rows.length === 0) {
      console.log(`[MigrationRunner] Executing migration: ${file}...`);
      const sql = fs.readFileSync(path.join(__dirname, file), 'utf8');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (filename) VALUES ($1)',
          [file]
        );
        await client.query('COMMIT');
        console.log(`[MigrationRunner] Successfully executed ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`[MigrationRunner] Failed to execute ${file}:`, err);
        throw err;
      }
    } else {
      console.log(`[MigrationRunner] Migration ${file} already applied. Skipping.`);
    }
  }

  console.log('[MigrationRunner] All database migrations applied successfully!');
}

module.exports = { runMigrations };
