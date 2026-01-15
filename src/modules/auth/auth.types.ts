export type USER_ROLE = 'user';

export interface AuthUser {
  id: string;
  email: string;
  password?: string;
  role: USER_ROLE;
}
