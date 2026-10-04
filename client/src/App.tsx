import { useEffect } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { useAuth } from "@/lib/auth";
import { ScrollToTop } from "@/components/scroll-to-top";
import { ErrorBoundary } from "@/components/error-boundary";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { TooltipProvider } from "@/components/ui/tooltip";

import HomePage from "@/pages/home";
import PlansPage from "@/pages/plans";
import LocationPage from "@/pages/location";
import LoginPage from "@/pages/login";
import OrdersPage from "@/pages/orders";
import LockerPage from "@/pages/locker";
import MyPlanPage from "@/pages/my-plan";
import ContactPage from "@/pages/contact";
import AdminDashboard from "@/pages/admin-dashboard";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/plans" component={PlansPage} />
      <Route path="/location" component={LocationPage} />
      <Route path="/login" component={LoginPage} />
      <Route path="/pedidos" component={OrdersPage} />
      <Route path="/casillero" component={LockerPage} />
      <Route path="/mi-plan" component={MyPlanPage} />
      {/* Rutas anteriores: se conservan como redireccion para enlaces y marcadores existentes */}
      <Route path="/tracking">{() => <Redirect to="/pedidos" />}</Route>
      <Route path="/packages">{() => <Redirect to="/pedidos" />}</Route>
      <Route path="/contact" component={ContactPage} />
      <Route path="/admin/dashboard" component={AdminDashboard} />
      <Route component={NotFound} />
    </Switch>
  );
}

/** key={ruta}: si una pagina falla, al navegar a otra el ErrorBoundary se reinicia solo. */
function RoutedContent() {
  const [location] = useLocation();
  return (
    <ErrorBoundary key={location}>
      <Router />
    </ErrorBoundary>
  );
}

function App() {
  useEffect(() => {
    useAuth.getState().init();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ScrollToTop />
        <Layout>
          <RoutedContent />
        </Layout>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
