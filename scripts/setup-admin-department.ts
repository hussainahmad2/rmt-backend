/**
 * Sets up Admin department with Asad as Admin Manager.
 * Usage: npx tsx scripts/setup-admin-department.ts
 */
import "../env";
import { db } from "../db";
import { departments, organizations, roles } from "@shared/schema";
import { eq } from "drizzle-orm";
import { storage } from "../storage";

const NEW_ROLES = [
  { name: "Admin Manager", slug: "admin_manager", description: "Administration Department Manager" },
  { name: "Manager", slug: "manager", description: "Department or Team Manager" },
  { name: "Head of Department", slug: "head_of_department", description: "Head of Department" },
  { name: "Deputy Director", slug: "deputy_director", description: "Deputy Director" },
];

async function ensureRoles() {
  for (const role of NEW_ROLES) {
    const existing = await db.select().from(roles).where(eq(roles.slug, role.slug));
    if (existing.length === 0) {
      await db.insert(roles).values(role);
      console.log(`  Created role: ${role.name}`);
    }
  }
}

async function ensureAdminPermissions() {
  const allPerms = await storage.getAllPermissions();
  if (allPerms.length === 0) {
    await storage.seedDefaultPermissions();
    return;
  }
  const perms = await storage.getAllPermissions();
  await storage.updateRolePermissions("Admin Manager", perms.map((p) => p.id));

  const managerPerms = perms.filter(
    (p) =>
      ["employees", "departments", "tasks", "analytics", "settings"].includes(p.resource) &&
      ["read", "view", "create", "update", "manage"].includes(p.action)
  );
  for (const role of ["Manager", "Head of Department", "Deputy Director"]) {
    await storage.updateRolePermissions(role, managerPerms.map((p) => p.id));
  }
  console.log("  Admin & manager role permissions configured");
}

async function main() {
  console.log("Setting up Admin department...\n");

  await ensureRoles();
  await ensureAdminPermissions();

  let orgs = await storage.getAllOrganizations();
  let org = orgs[0];
  if (!org) {
    org = await storage.createOrganization("OMS", "oms");
    console.log(`  Created organization: ${org.name}`);
  } else {
    console.log(`  Using organization: ${org.name}`);
  }

  let depts = await storage.getDepartments(org.id);
  let adminDept = depts.find((d) => d.name.toLowerCase() === "admin");
  if (!adminDept) {
    adminDept = await storage.createDepartment(org.id, "Admin");
    console.log("  Created department: Admin");
  } else {
    console.log("  Admin department already exists");
  }

  const employees = await storage.getEmployees(org.id);
  const existingAsad = employees.find(
    (e) => e.user?.firstName?.toLowerCase() === "asad" || e.user?.username?.toLowerCase() === "asad"
  );

  let asadEmployee = existingAsad;
  if (!asadEmployee) {
    asadEmployee = await storage.createEmployee(
      {
        orgId: org.id,
        departmentId: adminDept.id,
        role: "Admin Manager",
        designation: "Admin Department Manager",
        joiningDate: new Date(),
        employmentType: "full-time",
        workType: "onsite",
        salary: "75000",
        isActive: true,
      },
      {
        username: "asad",
        password: "admin123",
        email: "asad@oms.com",
        firstName: "Asad",
        lastName: "Manager",
      }
    );
    console.log("  Created employee: Asad Manager (Admin Manager)");
    console.log("    Username: asad");
    console.log("    Password: admin123");
  } else {
    await db.update(departments).set({ managerId: asadEmployee.id }).where(eq(departments.id, adminDept.id));
    console.log("  Asad already exists — skipped user creation");
  }

  await db.update(departments).set({ managerId: asadEmployee!.id }).where(eq(departments.id, adminDept.id));
  console.log("  Set Asad as Admin department manager");

  console.log("\nSetup complete!");
  process.exit(0);
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
