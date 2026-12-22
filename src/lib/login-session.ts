type SignInResult = { error?: { message?: string } | null };
type SessionResult = { data?: { user?: unknown } | null; error?: unknown };

export async function confirmLoginSession(
  signIn: () => Promise<SignInResult>,
  getSession: () => Promise<SessionResult>,
): Promise<'confirmed' | 'no-session'> {
  const result = await signIn();
  if (result.error) throw new Error(result.error.message || 'Sign-in failed.');
  const session = await getSession();
  if (session.error) throw new Error('Could not verify the session. Please retry.');
  return session.data?.user ? 'confirmed' : 'no-session';
}
