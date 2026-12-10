export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  REALTOR: 'REALTOR',
  BUYER: 'BUYER',
} as const;

export const PERMISSIONS = {
  MANAGE_SYSTEM: 'manage_system',
  VIEW_PLATFORM_ANALYTICS: 'view_platform_analytics',
  APPROVE_REALTORS: 'approve_realtors',
  APPROVE_LISTINGS: 'approve_listings',
  REVIEW_DOCUMENTS: 'review_documents',

  CREATE_LISTING: 'create_listing',
  EDIT_OWN_LISTING: 'edit_own_listing',
  VIEW_OWN_PERFORMANCE: 'view_own_performance',

  MANAGE_OWN_PROPERTIES: 'manage_own_properties',

  VIEW_PROPERTIES: 'view_properties',
  SAVE_FAVORITES: 'save_favorites',
} as const;

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: Object.values(PERMISSIONS).filter(
    (permission) => permission !== PERMISSIONS.SAVE_FAVORITES,
  ),

  [ROLES.REALTOR]: [
    PERMISSIONS.VIEW_PROPERTIES,
    PERMISSIONS.CREATE_LISTING,
    PERMISSIONS.EDIT_OWN_LISTING,
    PERMISSIONS.VIEW_OWN_PERFORMANCE,
  ],

  [ROLES.BUYER]: [PERMISSIONS.VIEW_PROPERTIES, PERMISSIONS.SAVE_FAVORITES],
};

// SELLER is retired (ADR-0003). Old accounts that hold only that role are home buyers: not every
// one was given BUYER, and without it the whole app answered "Access Restricted" (Amendment 2).
export const BUYER_ROLES: string[] = [ROLES.BUYER, 'SELLER'];
const NON_BUYER_APP_ROLES = [ROLES.SUPER_ADMIN, ROLES.REALTOR];

// Bug 11: a dual-role account (e.g. BUYER + REALTOR) can hold the BUYER role without the
// buyer *experience* being active (activeRole !== 'buyer'). Contact/inquiry actions on a
// property are authorized purely by role membership on the backend (@PreAuthorize
// hasRole('BUYER') on reveal-contact) — they should not disappear just because the account
// happens to be browsing in agent mode. Use this for that class of check; use
// isBuyerExperience for UI that should only show in the dedicated buyer app-mode (e.g. Favorites).
export const hasBuyerRole = (userRoles: string[] | undefined | null): boolean =>
  (userRoles ?? []).some((role) => BUYER_ROLES.includes(role));

// Product decision (2026-07-12): realtors may contact/message other realtors (and any other
// listing owner) — e.g. co-brokerage, referrals, professional inquiries — not just buyers.
// Used to gate the contact footer (call/reveal-contact + Send Enquiry) on PropertyDetailsScreen.
// Deliberately separate from hasBuyerRole: buyer-only UI (Favorites) must NOT also open up to
// realtors, so don't reuse this for that.
export const canContactPropertyOwner = (userRoles: string[] | undefined | null): boolean => {
  const roles = userRoles ?? [];
  return hasBuyerRole(roles) || roles.includes(ROLES.REALTOR);
};

export const isBuyerExperience = (
  userRoles: string[] | undefined | null,
  activeRole?: string | null,
): boolean => {
  const roles = userRoles ?? [];
  if (!hasBuyerRole(roles)) return false;

  if (activeRole === 'buyer') return true;

  return !roles.some((role) => NON_BUYER_APP_ROLES.includes(role as any));
};

export const hasPermission = (
  userRoles: string[],
  permission: string,
  activeRole?: string | null,
) => {
  if (permission === PERMISSIONS.SAVE_FAVORITES) {
    return isBuyerExperience(userRoles, activeRole);
  }
  return userRoles.some((role) =>
    (ROLE_PERMISSIONS[role as keyof typeof ROLE_PERMISSIONS] as readonly string[])?.includes(
      permission,
    ),
  );
};

export const hasAnyRole = (userRoles: string[], allowedRoles: string[]) => {
  return userRoles.some((role) => allowedRoles.includes(role));
};
