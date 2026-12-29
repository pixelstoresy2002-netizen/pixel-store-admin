type SignInResult = { error?: { message?: string } | null };
type SessionResult = { data?: { user?: { id?: string } } | null; error?: unknown };

export async function confirmLoginSession(
  signIn: () => Promise<SignInResult>,
  getSession: () => Promise<SessionResult>,
  onConfirmed?: (id: string) => void,
): Promise<'confirmed' | 'no-session'> {
  const result = await signIn();
  if (result.error) throw new Error(result.error.message || 'Sign-in failed.');
  const session = await getSession();
  if (session.error) throw new Error('Could not verify the session. Please retry.');
  const id = session.data?.user?.id;
  if (typeof id !== 'string' || !id) return 'no-session';
  onConfirmed?.(id);
  return 'confirmed';
}
