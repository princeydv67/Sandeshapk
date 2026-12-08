import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../firebase';
import { doc, getDoc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { UserProfile } from '../types';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  }
  const serializedError = JSON.stringify(errInfo);
  console.error('Firestore Error Details: ', serializedError);
  return new Error(serializedError);
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, profile: null, loading: true });

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      try {
        setUser(authUser);
        if (authUser) {
          const userDoc = doc(db, 'users', authUser.uid);
          let userSnap;
          try {
            userSnap = await getDoc(userDoc);
          } catch (error) {
            throw handleFirestoreError(error, OperationType.GET, `users/${authUser.uid}`);
          }

          if (!userSnap.exists()) {
            const freshProfile: UserProfile = {
              uid: authUser.uid,
              email: authUser.email || '',
              phoneNumber: authUser.phoneNumber || '',
              displayName: authUser.displayName || authUser.phoneNumber || 'Anonymous',
              photoURL: authUser.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${authUser.uid}`,
              status: 'Hey there! I am using Sandesh.',
              isOnline: true,
            };
            try {
              await setDoc(userDoc, {
                ...freshProfile,
                lastSeen: Date.now(),
              });
            } catch (error) {
              throw handleFirestoreError(error, OperationType.WRITE, `users/${authUser.uid}`);
            }
            setProfile(freshProfile);
          } else {
            const data = userSnap.data() as UserProfile;
            setProfile(data);
            // Update online status and keep Google email/photo/uid synced if missing
            try {
              const updates: Record<string, unknown> = { isOnline: true, presenceStatus: 'online' };
              if (!data.uid) {
                updates.uid = authUser.uid;
              }
              if (!data.email && authUser.email) {
                updates.email = authUser.email;
              }
              if (!data.photoURL && authUser.photoURL) {
                updates.photoURL = authUser.photoURL;
              }
              await updateDoc(userDoc, updates);
            } catch (error) {
              console.warn("Could not update initial online status", error);
            }
          }
        } else {
          setProfile(null);
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Listen to profile changes in real-time
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    const userDoc = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userDoc, (snap) => {
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
    });
    return () => unsubscribe();
  }, [user]);

  const profileUid = profile?.uid;

  // Separate Presence Logic Effect
  useEffect(() => {
    if (!user || !profileUid || profileUid !== user.uid) return;

    const userDoc = doc(db, 'users', user.uid);
    let idleTimeout: ReturnType<typeof setTimeout>;
    let lastPresence: 'online' | 'away' | 'offline' | null = null;

    const handlePresence = async (status: 'online' | 'away' | 'offline') => {
      if (!auth.currentUser || auth.currentUser.uid !== user.uid) return;
      if (lastPresence === status) return;
      lastPresence = status;
      try {
        await updateDoc(userDoc, {
          isOnline: status !== 'offline',
          presenceStatus: status,
          lastSeen: status === 'offline' ? Date.now() : null,
        });
      } catch (error: any) {
        if (error?.code === 'permission-denied' && !auth.currentUser) {
          return;
        }
        console.error("Presence update error:", error);
      }
    };

    const resetIdleTimer = () => {
      clearTimeout(idleTimeout);
      if (document.visibilityState === 'visible') {
        handlePresence('online');
        idleTimeout = setTimeout(() => {
          handlePresence('away');
        }, 60000); // 1 minute of inactivity -> away
      } else {
        handlePresence('offline');
      }
    };

    const onVisibilityChange = () => {
      resetIdleTimer();
    };

    const onUnload = () => {
      if (!auth.currentUser || auth.currentUser.uid !== user.uid) return;
      updateDoc(userDoc, { isOnline: false, presenceStatus: 'offline', lastSeen: Date.now() }).catch(() => {});
    };

    const activityEvents = ['mousemove', 'keydown', 'mousedown', 'touchstart'];
    activityEvents.forEach(event => document.addEventListener(event, resetIdleTimer, { passive: true }));
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onUnload);

    // Set initial status
    resetIdleTimer();

    return () => {
      clearTimeout(idleTimeout);
      activityEvents.forEach(event => document.removeEventListener(event, resetIdleTimer));
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onUnload);
      if (auth.currentUser && auth.currentUser.uid === user.uid) {
        updateDoc(userDoc, {
          isOnline: false,
          presenceStatus: 'offline',
          lastSeen: Date.now(),
        }).catch(() => {});
      }
    };
  }, [user, profileUid]);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
