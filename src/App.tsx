import { Route, Routes } from "react-router";
import { AppShell } from "@/components/AppShell";
import Dashboard from "@/pages/Dashboard";
import EmailAlertAction from "@/pages/EmailAlertAction";
import ExitGuide from "@/pages/ExitGuide";
import Home from "@/pages/Home";
import Monitoring from "@/pages/Monitoring";
import NotFound from "@/pages/NotFound";
import Privacy from "@/pages/Privacy";
import Security from "@/pages/Security";
import Terms from "@/pages/Terms";
import TokenPage from "@/pages/TokenPage";
import Vaults from "@/pages/Vaults";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/exit" element={<ExitGuide />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/alerts/confirm" element={<EmailAlertAction mode="confirm" />} />
      <Route path="/alerts/unsubscribe" element={<EmailAlertAction mode="unsubscribe" />} />
      <Route path="/app" element={<AppShell />}>
        <Route index element={<Dashboard />} />
        <Route path="vaults" element={<Vaults />} />
        <Route path="security" element={<Security />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="token" element={<TokenPage />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
