// src/context/AuthContext.tsx
import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import {
  loginUser,
  logoutUser,
  verifyToken,
  changePassword,
  getCurrentUser,
  UserData,
  StoreData,
  VerifyTokenResponse
} from "@/api/LoginApi";
import {
  User,
  UserRole,
  Permission,
  getUsers as apiGetUsers,
  getUserById as apiGetUserById,
  findUserByCarnet as apiFindUserByCarnet,
  createUser as apiCreateUser,
  updateUser as apiUpdateUser,
  deleteUser as apiDeleteUser,
  updateUserPermissions as apiUpdateUserPermissions,
  toggleUserStatus as apiToggleUserStatus,
  getUserStats as apiGetUserStats,
  getMaxUsersForStore as apiGetMaxUsersForStore,
  DEFAULT_PERMISSIONS_BY_ROLE,
} from "@/api/UsuariosApi";

export function getUserPermissions(user: User): Permission[] {
  const defaults = DEFAULT_PERMISSIONS_BY_ROLE[user.role] || [];
  const granted = (user.grantedPermissions || []) as Permission[];
  const revoked = (user.revokedPermissions || []) as Permission[];
  
  let permissions = [...defaults];
  
  granted.forEach((p: Permission) => {
    if (!permissions.includes(p)) {
      permissions.push(p);
    }
  });
  
  permissions = permissions.filter((p: Permission) => !revoked.includes(p));
  
  return permissions;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  loading: boolean;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  updateUserPermissions: (userId: string, granted: Permission[], revoked: Permission[]) => Promise<void>;
  getUsers: (tiendaId?: string, negocioId?: string) => Promise<User[]>;
  addUser: (userData: any) => Promise<User>;
  updateUser: (userId: string, userData: any) => Promise<User>;
  deleteUser: (userId: string) => Promise<void>;
  toggleUserStatus: (userId: string) => Promise<User>;
  getUserStats: () => Promise<{
    total: number;
    activos: number;
    inactivos: number;
    porRol: Record<UserRole, number>;
  }>;
  refreshUser: () => Promise<void>;
  userStores: StoreData[];
  loginError: string | null;
  clearLoginError: () => void;
  forceLogout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [userStores, setUserStores] = useState<StoreData[]>([]);
  const [loginError, setLoginError] = useState<string | null>(null);

  // ============================================
  // Cierre de sesión local forzado
  // ============================================
  const forceLogout = () => {
    setUser(null);
    setUserStores([]);
    setLoginError(null);
    localStorage.removeItem("opticavision_user");
    localStorage.removeItem("opticavision_token");
    localStorage.removeItem("selected_tienda");
    localStorage.removeItem("negocioId");
    localStorage.removeItem("tiendas_cache");
  };

  // ============================================
  // Escuchar evento global de token expirado (interceptor Axios)
  // ============================================
  useEffect(() => {
    const handleExpired = () => {
      console.warn("[AuthContext] Token expirado detectado. Cerrando sesión local.");
      forceLogout();
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    };

    window.addEventListener("auth:expired", handleExpired);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "opticavision_token" && e.newValue === null) {
        forceLogout();
        if (window.location.pathname !== "/login") {
          window.location.href = "/login";
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("auth:expired", handleExpired);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = localStorage.getItem("opticavision_token");
        const savedUser = localStorage.getItem("opticavision_user");

        if (!token) {
          setUser(null);
          setUserStores([]);
          setLoading(false);
          return;
        }

        if (savedUser) {
          try {
            const parsedUser = JSON.parse(savedUser);
            if (parsedUser.stores) {
              parsedUser.stores = parsedUser.stores.map((s: any) => ({
                ...s,
                logo: s.logo || null
              }));
            }
            setUser(parsedUser);
            setUserStores(parsedUser.stores || []);
          } catch (error) {
            console.error("Error parsing saved user:", error);
            localStorage.removeItem("opticavision_user");
          }
        }

        const result: VerifyTokenResponse = await verifyToken();

        if (result.success && result.user) {
          const stores = (result.stores || []).map((s: any) => ({
            ...s,
            logo: s.logo || null
          }));
          
          const userData: User = {
            id: result.user.id_usuario,
            username: result.user.username,
            name: result.user.name,
            lastname: result.user.lastname || "",
            role: result.user.role as UserRole,
            tiendaId: result.user.tiendaIds?.length > 0 ? result.user.tiendaIds[0] : undefined,
            tiendaNombre: result.user.tiendaNombre || null,
            tiendaIds: result.user.tiendaIds || [],
            grantedPermissions: (result.user.grantedPermissions || []) as Permission[],
            revokedPermissions: (result.user.revokedPermissions || []) as Permission[],
            phoneNumber: result.user.phoneNumber || "",
            status: (result.user.status === "active" ? "active" : "inactive") as "active" | "inactive",
            negocioId: result.user.negocioId || null,
            stores: stores,
            fechaPago: (result.user as any).fechaPago || null,
            fechaPagoVencida: (result.user as any).fechaPagoVencida || false
          } as User;

          setUser(userData);
          setUserStores(stores);
          localStorage.setItem("opticavision_user", JSON.stringify(userData));
        } else if (!result.isNetworkError) {
          console.warn("[AuthContext] Token inválido/expirado. Limpiando sesión.");
          setUser(null);
          setUserStores([]);
          localStorage.removeItem("opticavision_token");
          localStorage.removeItem("opticavision_user");
          localStorage.removeItem("selected_tienda");
        }
      } catch (error) {
        console.error("Error in initAuth:", error);
      } finally {
        setLoading(false);
      }
    };
    
    initAuth();
  }, []);

  const login = async (username: string, password: string): Promise<{ success: boolean; message?: string }> => {
    try {
      setLoginError(null);
      const result = await loginUser({ username, password });
      
      if (!result.success) {
        const errorMessage = result.message || "Credenciales incorrectas";
        setLoginError(errorMessage);
        return { success: false, message: errorMessage };
      }
      
      if (!result.user) {
        const errorMessage = "Error al obtener datos del usuario";
        setLoginError(errorMessage);
        return { success: false, message: errorMessage };
      }
      
      const stores = (result.stores || []).map((s: any) => ({
        ...s,
        logo: s.logo || null
      }));
      
      const userData: User = {
        id: result.user.id_usuario,
        username: result.user.username,
        name: result.user.name,
        lastname: result.user.lastname || "",
        role: result.user.role as UserRole,
        tiendaId: result.user.tiendaIds?.length > 0 ? result.user.tiendaIds[0] : undefined,
        tiendaNombre: result.user.tiendaNombre || null,
        tiendaIds: result.user.tiendaIds || [],
        grantedPermissions: (result.user.grantedPermissions || []) as Permission[],
        revokedPermissions: (result.user.revokedPermissions || []) as Permission[],
        phoneNumber: result.user.phoneNumber || "",
        status: (result.user.status === "active" ? "active" : "inactive") as "active" | "inactive",
        negocioId: result.user.negocioId || null,
        stores: stores,
        fechaPago: (result.user as any).fechaPago || null,
        fechaPagoVencida: (result.user as any).fechaPagoVencida || false
      } as User;
      
      setUser(userData);
      setUserStores(stores);
      localStorage.setItem("opticavision_user", JSON.stringify(userData));
      
      if (stores.length > 0) {
        const tiendasCache = stores.map((s: any) => ({
          id: String(s.id_tienda),
          nombre: s.nombre_tienda,
          negocioId: String(s.id_negocio),
          nombreNegocio: s.nombre_negocio,
          logo: s.logo || null
        }));
        localStorage.setItem("tiendas_cache", JSON.stringify(tiendasCache));
      }
      
      return { success: true };
    } catch (error: any) {
      const errorMessage = error.message || "Error al iniciar sesión";
      setLoginError(errorMessage);
      return { success: false, message: errorMessage };
    }
  };

  const clearLoginError = () => {
    setLoginError(null);
  };

  const logout = async (): Promise<void> => {
    try {
      await logoutUser();
    } catch (error) {
      console.error("Error en logout:", error);
    } finally {
      forceLogout();
    }
  };

  const refreshUser = async (): Promise<void> => {
    try {
      const result = await getCurrentUser();
      
      if (result.success && result.user) {
        const stores = (result.stores || []).map((s: any) => ({
          ...s,
          logo: s.logo || null
        }));
        
        const userData: User = {
          id: result.user.id_usuario,
          username: result.user.username,
          name: result.user.name,
          lastname: result.user.lastname || "",
          role: result.user.role as UserRole,
          tiendaId: result.user.tiendaIds?.length > 0 ? result.user.tiendaIds[0] : undefined,
          tiendaNombre: result.user.tiendaNombre || null,
          tiendaIds: result.user.tiendaIds || [],
          grantedPermissions: (result.user.grantedPermissions || []) as Permission[],
          revokedPermissions: (result.user.revokedPermissions || []) as Permission[],
          phoneNumber: result.user.phoneNumber || "",
          status: (result.user.status === "active" ? "active" : "inactive") as "active" | "inactive",
          negocioId: result.user.negocioId || null,
          stores: stores,
          fechaPago: (result.user as any).fechaPago || null,
          fechaPagoVencida: (result.user as any).fechaPagoVencida || false
        } as User;
        
        setUser(userData);
        setUserStores(stores);
        localStorage.setItem("opticavision_user", JSON.stringify(userData));
        
        if (stores.length > 0) {
          const tiendasCache = stores.map((s: any) => ({
            id: String(s.id_tienda),
            nombre: s.nombre_tienda,
            negocioId: String(s.id_negocio),
            nombreNegocio: s.nombre_negocio,
            logo: s.logo || null
          }));
          localStorage.setItem("tiendas_cache", JSON.stringify(tiendasCache));
        }
      }
    } catch (error) {
      console.error("Error refreshing user:", error);
    }
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    return await changePassword(currentPassword, newPassword);
  };

  const updateUserPermissions = async (userId: string, granted: Permission[], revoked: Permission[]) => {
    const updatedUser = await apiUpdateUserPermissions(userId, granted, revoked);

    if (user && user.id === userId) {
      const updatedUserData = {
        ...user,
        grantedPermissions: updatedUser.grantedPermissions || [],
        revokedPermissions: updatedUser.revokedPermissions || [],
      };
      setUser(updatedUserData);
      localStorage.setItem("opticavision_user", JSON.stringify(updatedUserData));
    }
  };

  const toggleUserStatus = async (userId: string): Promise<User> => {
    try {
      const updatedUser = await apiToggleUserStatus(userId);

      if (user && user.id === userId) {
        const updatedUserData = {
          ...user,
          status: updatedUser.status as "active" | "inactive",
        };
        setUser(updatedUserData);
        localStorage.setItem("opticavision_user", JSON.stringify(updatedUserData));
      }

      return updatedUser;
    } catch (error) {
      console.error("Error en toggleUserStatus:", error);
      throw error;
    }
  };

  const getUsers = async (tiendaId?: string, negocioId?: string): Promise<User[]> => {
    try {
      const users = await apiGetUsers(tiendaId, negocioId);
      return users;
    } catch (error) {
      console.error("Error loading users:", error);
      return [];
    }
  };

  const addUser = async (userData: any): Promise<User> => {
    return await apiCreateUser(userData);
  };

  const updateUser = async (userId: string, userData: any): Promise<User> => {
    const updatedUser = await apiUpdateUser(userId, userData);

    if (user && user.id === userId) {
      const updatedUserData = {
        ...user,
        ...updatedUser,
      };
      setUser(updatedUserData);
      localStorage.setItem("opticavision_user", JSON.stringify(updatedUserData));
    }

    return updatedUser;
  };

  const deleteUser = async (userId: string): Promise<void> => {
    await apiDeleteUser(userId);
  };

  const getUserStats = async () => {
    return await apiGetUserStats();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        logout,
        loading,
        changePassword: handleChangePassword,
        updateUserPermissions,
        getUsers,
        addUser,
        updateUser,
        deleteUser,
        toggleUserStatus,
        getUserStats,
        refreshUser,
        userStores,
        loginError,
        clearLoginError,
        forceLogout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export type { User, UserRole, Permission };
export { DEFAULT_PERMISSIONS_BY_ROLE };