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
import AuthProvider from "./components/auth/AuthProvider";
import { applyAppearance, loadSettings, watchSystemTheme } from "./lib/settings";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

applyAppearance(loadSettings());
watchSystemTheme();