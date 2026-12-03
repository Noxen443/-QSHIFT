import { Route, Routes } from "react-router";
import { AppShell } from "@/components/AppShell";
import Dashboard from "@/pages/Dashboard";
import Home from "@/pages/Home";
import Monitoring from "@/pages/Monitoring";
import NotFound from "@/pages/NotFound";
import Security from "@/pages/Security";
import TokenPage from "@/pages/TokenPage";
import Vaults from "@/pages/Vaults";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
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
