import { AuthUser } from '../../modules/auth/auth.types';

const tokenStore = new Map<string, AuthUser>();

export function issueMockToken(user: AuthUser): string {
  const token = `mock-token-${user.id}`;
  tokenStore.set(token, user);
  return token;
}

export function getUserByToken(token: string): AuthUser | undefined {
  return tokenStore.get(token);
}
