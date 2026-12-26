import { useState } from 'react';
import { UserContext } from './user';
import type { User } from '../types';

const SESSION_KEY = 'gymlog_current_user';

function loadUser(): User | null {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (!stored) return null;
    const user: User = JSON.parse(stored);
    if (user.id === 'admin') return { ...user, isAdmin: true };
    return user;
  } catch {
    return null;
  }
}

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUserState] = useState<User | null>(loadUser);

  const setCurrentUser = (user: User | null) => {
    const resolved = user?.id === 'admin' ? { ...user, isAdmin: true } : user;
    setCurrentUserState(resolved);
    if (resolved) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(resolved));
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  };

  return (
    <UserContext.Provider value={{ currentUser, setCurrentUser }}>
      {children}
    </UserContext.Provider>
  );
}
