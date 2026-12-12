import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth, getUserPermissions, Permission } from "@/context/AuthContext";
import { StoreProvider } from "@/context/StoreContext";
import Login from "./pages/Login";
import AppLayout from "./components/AppLayout";
import NotFound from "./pages/NotFound";
import { lazy, Suspense } from "react";

// Cada pantalla se descarga al abrirla (la web inicial pesa mucho menos).
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Sales = lazy(() => import("./pages/Sales"));
const Clients = lazy(() => import("./pages/Clients"));
const SalesHistory = lazy(() => import("./pages/SalesHistory"));
const CashRegister = lazy(() => import("./pages/CashRegister"));
const Materials = lazy(() => import("./pages/Materials"));
const Organicos = lazy(() => import("./pages/Organicos"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const Reports = lazy(() => import("./pages/Reports"));
const TomarMedidas = lazy(() => import("./pages/TomarMedidas"));
const SpiderAdminDashboard = lazy(() => import("./pages/SpiderAdminDashboard"));
const Configuracion = lazy(() => import("./pages/Configuracion"));
const EntregasPendientes = lazy(() => import("./pages/EntregasPendientes"));
const PagosPendientes = lazy(() => import("./pages/PagosPendientes"));

const queryClient = new QueryClient();

const LoadingSpinner = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
);

function ProtectedRoute({ children, requiredPermission }: { children: React.ReactNode; requiredPermission?: Permission }) {
  const { user } = useAuth();
  
  if (!user) return <Navigate to="/login" replace />;
  
  if (user.role === "Spider Admin") return <>{children}</>;
  
  if (requiredPermission) {
    const permissions = getUserPermissions(user);
    if (!permissions.includes(requiredPermission)) {
      return <Navigate to="/" replace />;
    }
  }
  
  return <>{children}</>;
}

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/*" element={<ProtectedRoutes />} />
    </Routes>
  );
}

function ProtectedRoutes() {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;

  // Spider Admin - dashboard especial sin AppLayout
  if (user.role === "Spider Admin") {
    return (
      <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        <Route path="/" element={<SpiderAdminDashboard />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    );
  }

  // Medidor - solo vista de Tomar Medidas, redirigir a /medidas
  if (user.role === "Medidor") {
    return (
      <Routes>
        <Route path="/" element={<Navigate to="/medidas" replace />} />
        <Route path="/medidas" element={
          <AppLayout>
            <Suspense fallback={<LoadingSpinner />}>
              <TomarMedidas />
            </Suspense>
          </AppLayout>
        } />
        <Route path="*" element={<Navigate to="/medidas" replace />} />
      </Routes>
    );
  }

  // Administrador y Vendedor - con AppLayout normal
  return (
    <AppLayout>
      <Suspense fallback={<LoadingSpinner />}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        
        <Route path="/ventas" element={
          <ProtectedRoute requiredPermission="ventas">
            <Sales />
          </ProtectedRoute>
        } />
        
        <Route path="/entregas" element={
          <ProtectedRoute requiredPermission="entregas">
            <EntregasPendientes />
          </ProtectedRoute>
        } />
        
        <Route path="/pagos" element={
          <ProtectedRoute requiredPermission="pagos">
            <PagosPendientes />
          </ProtectedRoute>
        } />
        
        <Route path="/medidas" element={
          <ProtectedRoute requiredPermission="medidas">
            <TomarMedidas />
          </ProtectedRoute>
        } />
        
        <Route path="/clientes" element={
          <ProtectedRoute requiredPermission="clientes">
            <Clients />
          </ProtectedRoute>
        } />
        
        <Route path="/historial" element={
          <ProtectedRoute requiredPermission="historial">
            <SalesHistory />
          </ProtectedRoute>
        } />
        
        <Route path="/caja" element={
          <ProtectedRoute requiredPermission="caja">
            <CashRegister />
          </ProtectedRoute>
        } />
        
        <Route path="/materiales" element={
          <ProtectedRoute requiredPermission="materiales">
            <Materials />
          </ProtectedRoute>
        } />
        
        <Route path="/organicos" element={
          <ProtectedRoute requiredPermission="organicos">
            <Organicos />
          </ProtectedRoute>
        } />
        
        <Route path="/usuarios" element={
          <ProtectedRoute requiredPermission="usuarios">
            <UsersPage />
          </ProtectedRoute>
        } />
        
        <Route path="/reportes" element={
          <ProtectedRoute requiredPermission="reportes">
            <Reports />
          </ProtectedRoute>
        } />
        
        <Route path="/configuracion" element={
          <ProtectedRoute requiredPermission="configuracion">
            <Configuracion />
          </ProtectedRoute>
        } />
        
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </AppLayout>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <StoreProvider>
            <AppContent />
          </StoreProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;