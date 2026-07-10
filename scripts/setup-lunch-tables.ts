/**
 * Creates lunch management tables in the database.
 * Usage: npx tsx scripts/setup-lunch-tables.ts
 */
import "../env";
import mysql from "mysql2/promise";

const TABLES = [
  `CREATE TABLE IF NOT EXISTS lunch_managers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    employee_id INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    calories INT,
    is_vegetarian BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_menus (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    menu_date DATE NOT NULL,
    title VARCHAR(255),
    status VARCHAR(20) DEFAULT 'draft',
    created_by_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_menu_day_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    menu_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    available_qty INT DEFAULT 100
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    employee_id INT NOT NULL,
    menu_id INT,
    order_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    total_amount DECIMAL(10,2) DEFAULT 0,
    subsidy_amount DECIMAL(10,2) DEFAULT 0,
    net_amount DECIMAL(10,2) DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_order_lines (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL,
    employee_id INT NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_meals INT DEFAULT 0,
    gross_amount DECIMAL(10,2) DEFAULT 0,
    subsidy_amount DECIMAL(10,2) DEFAULT 0,
    net_amount DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS lunch_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    org_id INT NOT NULL UNIQUE,
    order_cutoff_time VARCHAR(10) DEFAULT '11:00',
    default_subsidy DECIMAL(10,2) DEFAULT 50.00,
    company_contribution_pct DECIMAL(5,2) DEFAULT 30.00,
    billing_cycle_day INT DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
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

  await conn.end();
  console.log("\nLunch tables ready.");
  process.exit(0);
}

main().catch((e) => { console.error(e); process.exit(1); });
