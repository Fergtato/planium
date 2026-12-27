import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DialogProvider, installKeyboardInset, installPhoneMode } from "hexium";
// This order matters: phone sizes come after the base, the app's own styles last.
import "hexium/styles.css";
import "hexium/shell.css";
import "hexium/phone.css";
import "./app.css";
import { App } from "./App";
import { RouterProvider } from "./router";

installPhoneMode();
installKeyboardInset();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider>
      <DialogProvider>
        <App />
      </DialogProvider>
    </RouterProvider>
  </StrictMode>,
);
