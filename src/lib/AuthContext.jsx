import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import * as Auth from './auth.js';
import { redirect } from './router.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const user = useSyncExternalStore(Auth.subscribe, Auth.currentUser);
  const recovery = useSyncExternalStore(Auth.subscribe, Auth.isRecovery);

  const login = useCallback(async (credentials) => {
    const result = await Auth.login(credentials);
    if (result.ok) redirect(Auth.HOME_PAGE);
    return result;
  }, []);

  const register = useCallback(async (data) => {
    const result = await Auth.register(data);
    if (result.ok && result.signedIn) redirect(Auth.HOME_PAGE);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await Auth.logout();
    redirect('#login');
  }, []);

  const deleteAccount = useCallback(async (password) => {
    const result = await Auth.deleteAccount(password);
    if (result.ok) redirect('#login');
    return result;
  }, []);

  const setNewPassword = useCallback(async (data) => {
    const result = await Auth.setNewPassword(data);
    if (result.ok) redirect(Auth.HOME_PAGE);
    return result;
  }, []);

  const value = useMemo(
    () => ({
      user,
      recovery,
      login,
      logout,
      register,
      setNewPassword,
      deleteAccount,
      exportMyData: Auth.exportMyData,
      updateName: Auth.updateName,
      requestPasswordReset: Auth.requestPasswordReset,
    }),
    [user, recovery, login, logout, register, setNewPassword, deleteAccount]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
