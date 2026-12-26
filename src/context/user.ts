import { createContext } from 'react';
import type { User } from '../types';

interface UserContextValue {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
}

export const UserContext = createContext<UserContextValue | null>(null);
