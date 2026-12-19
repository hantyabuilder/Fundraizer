import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { clampString, SCHEMA_LIMITS } from '../lib/validation';
import type { UserProfile } from '../types/fundraising';

const BOOTSTRAPPED_ADMIN_EMAIL = 'bogorjasaiklan@gmail.com';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setUserProfile(null);
        setIsAdmin(false);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      const isBootstrapped =
        firebaseUser.emailVerified &&
        firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const userSnap = await getDoc(userRef);

        const safeName = clampString(
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengurus Yayasan',
          120
        );
        const safeEmail = clampString(firebaseUser.email || 'user@example.com', SCHEMA_LIMITS.EMAIL_MAX);
        const safePhoto = clampString(firebaseUser.photoURL || '', 500);

        let resolvedRole: 'admin' | 'staff' = isBootstrapped ? 'admin' : 'staff';

        if (!userSnap.exists()) {
          if (firebaseUser.emailVerified) {
            await setDoc(userRef, {
              uid: firebaseUser.uid,
              displayName: safeName,
              email: safeEmail,
              photoURL: safePhoto,
              role: resolvedRole,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          const existingData = userSnap.data() as Omit<UserProfile, 'id'>;
          resolvedRole = existingData.role === 'admin' || isBootstrapped ? 'admin' : 'staff';
          if (
            firebaseUser.emailVerified &&
            (existingData.displayName !== safeName || existingData.photoURL !== safePhoto)
          ) {
            await updateDoc(userRef, {
              displayName: safeName,
              photoURL: safePhoto,
              updatedAt: serverTimestamp(),
            });
          }
        }

        let adminRecordExists = false;
        if (!isBootstrapped && firebaseUser.emailVerified) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
            adminRecordExists = adminSnap.exists();
          } catch {
            adminRecordExists = false;
          }
        }

        const effectiveAdmin = isBootstrapped || adminRecordExists;
        setIsAdmin(effectiveAdmin);
        setUserProfile({
          id: firebaseUser.uid,
          uid: firebaseUser.uid,
          displayName: safeName,
          email: safeEmail,
          photoURL: safePhoto,
          role: effectiveAdmin ? 'admin' : resolvedRole,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}`);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan akun Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Gagal masuk dengan Google. Pastikan pop-up diizinkan.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await firebaseSignOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        isAdmin,
        authReady,
        authBusy,
        authError,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
