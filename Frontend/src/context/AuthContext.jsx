import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api.js";

const AuthContext = createContext(null);
let csrfToken = null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  async function restoreSession() {
    setLoading(true);
    try {
      const response = await apiRequest("/api/auth/me");
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  async function ensureCsrfToken(forceRefresh = false) {
    if (csrfToken && !forceRefresh) return csrfToken;
    const response = await apiRequest("/api/auth/csrf");
    csrfToken = response.data.csrfToken;
    return csrfToken;
  }

  useEffect(() => {
    restoreSession();
  }, []);

  async function register(values) {
    const token = await ensureCsrfToken();
    const response = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(values),
      headers: { "X-CSRF-Token": token },
    });
    csrfToken = response.data.csrfToken;
    setUser(response.data.user);
    return response.data.user;
  }

  async function login(values) {
    const token = await ensureCsrfToken();
    const response = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(values),
      headers: { "X-CSRF-Token": token },
    });
    csrfToken = response.data.csrfToken;
    setUser(response.data.user);
    return response.data.user;
  }

  async function updateProfile(fullName) {
    const token = await ensureCsrfToken();
    const response = await apiRequest("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify({ fullName }),
      headers: { "X-CSRF-Token": token },
    });
    setUser(response.data.user);
    return response.data.user;
  }

  async function logout() {
    const token = await ensureCsrfToken();
    await apiRequest("/api/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": token },
    });
    csrfToken = null;
    setUser(null);
  }

  const value = useMemo(
    () => ({ user, loading, register, login, logout, updateProfile, restoreSession, ensureCsrfToken }),
    [user, loading],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
