/**
 * Single source of truth for the permission matrix (UI + server actions).
 * The database enforces the same rules independently (RLS + RPC role checks
 * in supabase/migrations), so this file is a convenience, never the only guard.
 */
export const ROLES = ['storekeeper', 'purchasing_officer', 'manager', 'admin'] as const;
export type Role = (typeof ROLES)[number];

const ALL: readonly Role[] = ROLES;

export const PERMISSIONS = {
  'dashboard.view': ALL,
  'catalog.view': ALL,                                   // products, categories, suppliers, locations
  'catalog.manage': ['purchasing_officer', 'admin'],     // products, categories, suppliers
  'locations.manage': ['admin'],
  'stock.view': ALL,                                     // stock levels, low stock
  'movements.view': ['storekeeper', 'manager', 'admin'], // ledger + product history
  'stock.post': ['storekeeper', 'admin'],                // receive, issue, return, adjust
  'adjustment.review': ['manager', 'admin'],
  'po.view': ['purchasing_officer', 'manager', 'admin'],
  'po.manage': ['purchasing_officer', 'admin'],
  'reports.view': ['manager', 'admin'],
  'users.manage': ['admin'],
  'settings.view': ALL,
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && (PERMISSIONS[permission] as readonly Role[]).includes(role);
}
