import { translate } from '../i18n/translate';

export const USER_ROLES = ['ADMIN', 'USER', 'GUEST'] as const;

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  ADMIN: translate('roles.ADMIN'),
  USER: translate('roles.USER'),
  GUEST: translate('roles.GUEST'),
};

export type UserRole = (typeof USER_ROLES)[number];

export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly role: UserRole;
  readonly organizationId: number | null;
  readonly expiresAt: number;
}
