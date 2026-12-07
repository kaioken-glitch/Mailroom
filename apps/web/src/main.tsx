import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles/styles.css";
import "./styles/cards.css";
import "./styles/Themes.css";
import "./styles/ally.css";
import "./styles/platform.css";
import "./styles/polish.css";
import "./styles/ticket-page.css";
import "./styles/native.css";
import "./styles/modern.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import AuthProvider from "./components/auth/AuthProvider";
import { applyAppearance, loadSettings, watchSystemTheme } from "./lib/settings";

applyAppearance(loadSettings());
watchSystemTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);