import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import { getCurrentUser, setCurrentUser as saveCurrentUser, initializeSampleData, signOutUser } from '../services/backend';
import { auth } from '../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';

interface AuthContextType {
  user: User | null;
  login: (user: User) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const BACKEND_SERVICE = process.env.EXPO_PUBLIC_BACKEND_SERVICE || 'local';
    
    if (BACKEND_SERVICE === 'firebase' && auth) {
      // Listen to Firebase Auth state changes
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        try {
          if (firebaseUser) {
            // Initialize sample data on first run
            await initializeSampleData();
            
            // Add a small delay to ensure auth state is fully established
            await new Promise(resolve => setTimeout(resolve, 100));
            
            const user = await getCurrentUser();
            if (user) {
              setUser(user);
            } else {
              // User authenticated but Firestore document not found
              console.warn('User authenticated but Firestore document not found');
              setUser(null);
            }
          } else {
            setUser(null);
          }
        } catch (error) {
          console.error('Error loading user:', error);
          // If there's an error, still set loading to false and user to null
          setUser(null);
        } finally {
          setIsLoading(false);
        }
      });
      
      return () => unsubscribe();
    } else {
      // Use local storage (or Firebase not configured - e.g. Expo Go without .env)
      loadUser();
    }
  }, []);

  const loadUser = async () => {
    try {
      // Initialize sample data on first run
      await initializeSampleData();
      
      const BACKEND_SERVICE = process.env.EXPO_PUBLIC_BACKEND_SERVICE || 'local';
      if (BACKEND_SERVICE === 'firebase' && auth) {
        // Firebase Auth state listener will handle this
        return;
      }

      const currentUser = await getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      console.error('Error loading user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (user: User) => {
    await saveCurrentUser(user);
    setUser(user);
  };

  const logout = async () => {
    await signOutUser();
    await saveCurrentUser(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}



