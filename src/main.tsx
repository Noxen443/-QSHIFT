import "./polyfills";
import "@/lib/logger";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import { TRPCProvider } from "@/providers/trpc"
import { Toaster } from "sonner";
import { WalletProvider } from "@/providers/wallet";
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TRPCProvider>
        <WalletProvider>
          <App />
          <Toaster position="bottom-right" theme="dark" richColors closeButton />
        </WalletProvider>
      </TRPCProvider>
    </BrowserRouter>
  </StrictMode>,
)
