import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DialogProvider, installKeyboardInset, installPhoneMode, useTheme } from "hexium";
// This order matters: phone sizes come after the base, the app's own styles last.
import "hexium/styles.css";
import "hexium/shell.css";
import "hexium/phone.css";
import "./app.css";
import { App } from "./App";
import { usePrefs } from "./prefs";
import { RouterProvider } from "./router";
import { AuthGate } from "./SignIn";
import { Toasts } from "./toast";

installPhoneMode();
installKeyboardInset();

function Root() {
  useTheme(usePrefs().theme, "planium.theme");
  return <><AuthGate><App /></AuthGate><Toasts /></>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider>
      <DialogProvider>
        <Root />
      </DialogProvider>
    </RouterProvider>
  </StrictMode>,
);
