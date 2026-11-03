import { createContext, useContext } from "react";

/**
 * The signed-in user and their profile, loaded once by App.
 * ``{ user, profile, setProfile, signOut, navigate, openComposer }``.
 */
export const SessionContext = createContext(null);

export function useSession() {
  return useContext(SessionContext);
}
