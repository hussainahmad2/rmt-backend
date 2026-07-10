/**
 * Clears all data from the database except `users` and `roles` tables.
 * Usage: npx tsx scripts/clear-database.ts
 */
import "../env";
import mysql from "mysql2/promise";

const KEEP_TABLES = new Set(["users", "roles"]);

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    user: process.env.DB_USERNAME || "root",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE || "oms",
    port: Number(process.env.DB_PORT) || 3306,
  });

  try {
    const dbName = process.env.DB_DATABASE || "oms";
    const [tables] = await connection.query<mysql.RowDataPacket[]>(
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [dbName]
    );

    const toClear = tables
      .map((row) => row.TABLE_NAME as string)
      .filter((name) => !KEEP_TABLES.has(name));

    console.log(`Database: ${dbName}`);
    console.log(`Keeping: ${[...KEEP_TABLES].join(", ")}`);
    console.log(`Clearing ${toClear.length} tables...\n`);

    await connection.query("SET FOREIGN_KEY_CHECKS = 0");

    for (const table of toClear) {
      await connection.query(`TRUNCATE TABLE \`${table}\``);
      console.log(`  ✓ Cleared ${table}`);
    }

    await connection.query("SET FOREIGN_KEY_CHECKS = 1");

    const [userCount] = await connection.query<mysql.RowDataPacket[]>("SELECT COUNT(*) as c FROM users");
    const [roleCount] = await connection.query<mysql.RowDataPacket[]>("SELECT COUNT(*) as c FROM roles");

    console.log(`\nDone.`);
    console.log(`  users: ${userCount[0].c} rows kept`);
    console.log(`  roles: ${roleCount[0].c} rows kept`);
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error("Failed to clear database:", err);
  process.exit(1);
});
