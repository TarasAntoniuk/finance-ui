export const USER_ROLES = ['ADMIN', 'USER', 'GUEST'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly role: UserRole;
  readonly organizationId: number | null;
  readonly expiresAt: number;
}
