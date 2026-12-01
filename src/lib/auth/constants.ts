export const SESSION_COOKIE = 'devpulse_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export type Role = 'developer' | 'viewer';

export type Permission = 'dashboard:read' | 'mood:use' | 'focus:use' | 'reviews:create';

export type Session = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

export type PublicUser = Session;
