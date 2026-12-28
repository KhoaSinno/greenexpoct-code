export type AdminRole = "SUPER_ADMIN" | "ADMIN";

export type Permission =
  | "products:read"
  | "products:write"
  | "products:publish"
  | "products:delete"
  | "tours:read"
  | "tours:write"
  | "tours:publish"
  | "tours:delete"
  | "news:read"
  | "news:write"
  | "news:publish"
  | "news:delete"
  | "news:categories"
  | "media:upload"
  | "media:read"
  | "media:cleanup"
  | "users:read"
  | "users:manage"
  | "audit:read"
  | "system:configure";

const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<Permission>> = {
  SUPER_ADMIN: new Set<Permission>([
    "products:read",
    "products:write",
    "products:publish",
    "products:delete",
    "tours:read",
    "tours:write",
    "tours:publish",
    "tours:delete",
    "news:read",
    "news:write",
    "news:publish",
    "news:delete",
    "news:categories",
    "media:upload",
    "media:read",
    "media:cleanup",
    "users:read",
    "users:manage",
    "audit:read",
    "system:configure",
  ]),
  ADMIN: new Set<Permission>([
    "products:read",
    "products:write",
    "products:publish",
    "products:delete",
    "tours:read",
    "tours:write",
    "tours:publish",
    "tours:delete",
    "news:read",
    "news:write",
    "news:publish",
    "news:delete",
    "media:upload",
    "media:read",
  ]),
};

export function isAdminRole(value: unknown): value is AdminRole {
  return value === "SUPER_ADMIN" || value === "ADMIN";
}

export function hasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

/**
 * Only SUPER_ADMIN can create, modify, suspend, or revoke ADMIN accounts.
 * Nobody can demote or deactivate themselves via the user management endpoint.
 */
export function canManageUser(params: {
  actorId: string;
  actorRole: AdminRole;
  targetId?: string;
  targetRole?: AdminRole;
}): boolean {
  if (params.actorRole !== "SUPER_ADMIN") return false;
  if (params.targetId && params.targetId === params.actorId) return false;
  if (params.targetRole === "SUPER_ADMIN") return false;
  return true;
}
