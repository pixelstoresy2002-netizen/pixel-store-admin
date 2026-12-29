'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

// Only the user ID from get-session crosses the client-side login transition.
// A full page load starts with an empty provider.
const LoginTransition = createContext({ userId: '', setUserId: (_id: string) => { void _id; } });

export function LoginTransitionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState('');
  return <LoginTransition.Provider value={{ userId, setUserId }}>{children}</LoginTransition.Provider>;
}

export const useLoginTransition = () => useContext(LoginTransition);
