/**
 * Creates lunch staff, monthly sheets, and team meeting tables.
 * Usage: npx tsx scripts/setup-lunch-staff-tables.ts
 */
import "../env";
import mysql from "mysql2/promise";

const TABLES = [
  `CREATE TABLE IF NOT EXISTS lunch_staff (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    employee_id INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_monthly_sheets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    \`year_month\` VARCHAR(7) NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'draft',
    submitted_by_id INT,
    approved_by_id INT,
    submitted_at TIMESTAMP NULL,
    approved_at TIMESTAMP NULL,
    rejection_reason TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_sheet_entries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sheet_id INT NOT NULL,
    employee_id INT NOT NULL,
    days_present INT DEFAULT 0,
    total_meals INT DEFAULT 0,
    gross_amount DECIMAL(10,2) DEFAULT 0,
    subsidy_amount DECIMAL(10,2) DEFAULT 0,
    net_amount DECIMAL(10,2) DEFAULT 0,
    notes TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_team_meetings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    meeting_date TIMESTAMP NOT NULL,
    location VARCHAR(255),
    status VARCHAR(20) DEFAULT 'scheduled',
    attendee_ids TEXT,
    created_by_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
];

const ALTERS = [
  `ALTER TABLE lunch_bills ADD COLUMN IF NOT EXISTS monthly_sheet_id INT NULL`,
];

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    port: Number(process.env.DB_PORT) || 3306,
  });

  for (const sql of TABLES) {
    await conn.query(sql);
    const name = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
    console.log(`  ✓ ${name}`);
  }

  for (const sql of ALTERS) {
    try {
      await conn.query(sql);
      console.log(`  ✓ altered lunch_bills.monthly_sheet_id`);
    } catch {
      try {
        await conn.query(`ALTER TABLE lunch_bills ADD COLUMN monthly_sheet_id INT NULL`);
        console.log(`  ✓ added lunch_bills.monthly_sheet_id`);
      } catch {
        console.log(`  · lunch_bills.monthly_sheet_id already exists`);
      }
    }
  }

  await conn.end();
  console.log("\nLunch staff tables ready.");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
