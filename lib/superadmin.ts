export function isSuperadmin(role?: string | null): boolean {
  return role?.toLowerCase() === "superadmin";
}
