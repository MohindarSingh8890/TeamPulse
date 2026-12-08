// =============================================
// TeamPulse Migration Runner
// Run: node src/config/migrations/runMigrations.js
// Creates all required tables in the database
// =============================================

const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");
const databaseConfig = require("../databaseConfig");

async function runMigrations() {
    const migrationPool = new Pool({
        ...databaseConfig,
        ...(process.env.DATABASE_URL_UNPOOLED
            ? { connectionString: process.env.DATABASE_URL_UNPOOLED }
            : {})
    });

    try {
        const migrationsDir = __dirname;
        const files = fs.readdirSync(migrationsDir)
            .filter(f => f.endsWith(".sql"))
            .sort(); // Ensure order (001, 002, ...)

        console.log("🚀 Running TeamPulse migrations...\n");

        await migrationPool.query(`
            CREATE TABLE IF NOT EXISTS migrations_log (
                id SERIAL PRIMARY KEY,
                filename VARCHAR(255) UNIQUE NOT NULL,
                applied_at TIMESTAMP DEFAULT NOW()
            )
        `);

        for (const file of files) {
            const check = await migrationPool.query(
                "SELECT * FROM migrations_log WHERE filename = $1",
                [file]
            );

            if (check.rows.length > 0) {
                console.log(`⏭️  Skipping ${file} (already applied)`);
                continue;
            }

            const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");

            try {
                console.log(`🔧 Applying ${file}...`);
                await migrationPool.query(sql);
                await migrationPool.query(
                    "INSERT INTO migrations_log (filename) VALUES ($1)",
                    [file]
                );
                console.log(`✅ Applied ${file}`);
            } catch (err) {
                console.error(`❌ Failed to apply ${file}:`, err.message);
                throw err;
            }
        }

        console.log("\n🎉 All migrations applied successfully!");
    } finally {
        await migrationPool.end();
    }
}

if (require.main === module) {
    runMigrations()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error("Migration runner error:", err.message);
            process.exit(1);
        });
}

module.exports = { runMigrations };