import type { Permission, Role } from '@/lib/auth/constants';

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  developer: ['dashboard:read', 'mood:use', 'focus:use', 'reviews:create'],
  viewer: ['dashboard:read', 'mood:use', 'focus:use'],
};

export function permissionsForRole(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role];
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
