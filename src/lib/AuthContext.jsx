import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as Auth from './auth.js';
import { redirect } from './router.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => Auth.currentUser());

  const login = useCallback(async (credentials) => {
    const result = await Auth.login(credentials);
    if (result.ok) {
      setUser(result.user);
      redirect(Auth.HOME_PAGE);
    }
    return result;
  }, []);

  const logout = useCallback(() => {
    Auth.logout();
    setUser(null);
    redirect('#login');
  }, []);

  const updateName = useCallback((name) => {
    const result = Auth.updateName(name);
    if (result.ok) setUser(Auth.currentUser());
    return result;
  }, []);

  const value = useMemo(
    () => ({ user, login, logout, updateName, register: Auth.register }),
    [user, login, logout, updateName]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
