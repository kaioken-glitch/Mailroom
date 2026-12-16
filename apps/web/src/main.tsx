import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App";
import "./styles/styles.css";
import "./styles/cards.css";
import "./styles/Themes.css";
import "./styles/ally.css";
import "./styles/platform.css";
import "./styles/polish.css";
import "./styles/ticket-page.css";
import "./styles/native.css";
import "./styles/Landing.css";
import "./styles/modern.css";
import "./styles/Reply.css";
import "./styles/support.css";
import "./styles/premium.css";
import "./styles/principles.css";
import "./styles/composer.css";
import "./styles/arc-bridge.css";
import "./styles/design.css";
import "./styles/arc-look.css";
import "./styles/mobile.css";
import "./styles/app-pages.css";
import "./styles/clean.css";
import "./styles/foundation.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import AuthProvider from "./components/auth/AuthProvider";
import { applyAppearance, loadSettings, watchSystemTheme } from "./lib/settings";

applyAppearance(loadSettings());
watchSystemTheme();

// The desktop app loads from file://, where path routes like /ticket/123 don't work,
// so it uses hash routes (#/ticket/123). The website keeps normal paths.
const Router = import.meta.env.VITE_TARGET === "desktop" ? HashRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthProvider>
          <App />
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  </StrictMode>,
);