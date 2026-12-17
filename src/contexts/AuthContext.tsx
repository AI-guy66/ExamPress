import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from "../firebase";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  institutionName: string;
  departmentName: string;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateAcademicProfile: (
    institutionName: string,
    departmentName: string
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const userRef = doc(db, "users", firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;

  try {
    const snap = await getDoc(userRef);
    const displayName =
      firebaseUser.displayName?.trim() ||
      firebaseUser.email?.split("@")[0] ||
      "Academic Educator";
    const email = firebaseUser.email || "";
    const photoURL = firebaseUser.photoURL || "";

    if (!snap.exists()) {
      const initialProfile: UserProfile = {
        uid: firebaseUser.uid,
        email,
        displayName,
        photoURL,
        institutionName: "Maseno University",
        departmentName: "Department of Computer Science",
      };
      if (firebaseUser.emailVerified) {
        await setDoc(userRef, {
          ...initialProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return initialProfile;
    }

    const existing = snap.data() as Partial<UserProfile>;
    const merged: UserProfile = {
      uid: firebaseUser.uid,
      email: existing.email || email,
      displayName: existing.displayName || displayName,
      photoURL: existing.photoURL || photoURL,
      institutionName: existing.institutionName || "Maseno University",
      departmentName:
        existing.departmentName || "Department of Computer Science",
    };

    if (
      firebaseUser.emailVerified &&
      (existing.email !== email ||
        existing.displayName !== displayName ||
        existing.photoURL !== photoURL)
    ) {
      await updateDoc(userRef, {
        email,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    }

    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const loadedProfile = await ensureUserProfile(nextUser);
          setProfile(loadedProfile);
        } catch (err) {
          setProfile({
            uid: nextUser.uid,
            email: nextUser.email || "",
            displayName: nextUser.displayName || "Educator",
            photoURL: nextUser.photoURL || "",
            institutionName: "Maseno University",
            departmentName: "Department of Computer Science",
          });
          setAuthError(
            err instanceof Error
              ? "Signed in, but could not sync profile preferences."
              : null
          );
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (err) {
      const code =
        typeof err === "object" && err && "code" in err
          ? String((err as { code?: string }).code)
          : "";
      if (code === "auth/popup-closed-by-user") {
        setAuthError("Sign-in window was closed before completing login.");
      } else if (code === "auth/popup-blocked") {
        setAuthError(
          "Your browser blocked the sign-in popup. Please allow popups for this site and try again."
        );
      } else if (code === "auth/cancelled-popup-request") {
        setAuthError(null);
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : "Unable to sign in with Google right now."
        );
      }
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setProfile(null);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Failed to sign out."
      );
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const updateAcademicProfile = useCallback(
    async (institutionName: string, departmentName: string) => {
      if (!user || !user.emailVerified) return;
      const userRef = doc(db, "users", user.uid);
      const path = `users/${user.uid}`;
      try {
        await updateDoc(userRef, {
          institutionName: institutionName.slice(0, 200),
          departmentName: departmentName.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                institutionName,
                departmentName,
              }
            : prev
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authBusy,
        authError,
        clearAuthError: () => setAuthError(null),
        signInWithGoogle,
        logout,
        updateAcademicProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return ctx;
}
