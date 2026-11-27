// SELLER is retired (ADR-0003): it has no app of its own.
export type RoleKey = 'admin' | 'realtor' | 'buyer';

export interface RoleMeta {
  key: RoleKey;
  label: string;
  description: string;
  icon: string;
  color: string;
  requiredRole: string;
}

export const ROLE_META: Record<RoleKey, RoleMeta> = {
  admin: {
    key: 'admin',
    label: 'Super Admin',
    description: 'Manage the entire platform, users, listings & analytics',
    icon: 'shield-checkmark',
    color: '#E74C3C',
    requiredRole: 'SUPER_ADMIN',
  },
  realtor: {
    key: 'realtor',
    label: 'Agent',
    description: 'Create and manage property listings for clients',
    icon: 'briefcase',
    color: '#2980B9',
    requiredRole: 'REALTOR',
  },
  buyer: {
    key: 'buyer',
    label: 'Buyer',
    description: 'Browse, search and save properties',
    icon: 'search',
    color: '#F39C12',
    requiredRole: 'BUYER',
  },
};

const PRIORITY: RoleKey[] = ['admin', 'realtor', 'buyer'];

export const getAvailableRoles = (roles: string[] | undefined | null): RoleKey[] => {
  const r = roles ?? [];
  return PRIORITY.filter((key) => r.includes(ROLE_META[key].requiredRole));
};

export const pickRoleKey = (roles: string[] | undefined | null): RoleKey => {
  const available = getAvailableRoles(roles);
  return available[0] ?? 'buyer';
};

export const isRoleValid = (
  role: string | null,
  userRoles: string[] | undefined | null,
): role is RoleKey => {
  if (!role) return false;
  const available = getAvailableRoles(userRoles);
  return available.includes(role as RoleKey);
};
