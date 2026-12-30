import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

console.log("[main] boot");
console.log("[SW] supported:", "serviceWorker" in navigator);
console.log("[SW] readyState:", document.readyState);

createRoot(document.getElementById("root")!).render(<App />);

const registerSW = () => {
  console.log("[SW] registering...");
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        console.log("[SW] registered, scope:", reg.scope);
        console.log("[SW] active:", Boolean(reg.active));
        console.log("[SW] installing:", Boolean(reg.installing));
        console.log("[SW] waiting:", Boolean(reg.waiting));
      })
      .catch((err) => {
        console.error("[SW] registration failed:", err);
      });
  }
};

if ("serviceWorker" in navigator) {
  if (document.readyState === "complete") {
    // load event already fired — register immediately
    registerSW();
  } else {
    window.addEventListener("load", registerSW, { once: true });
  }
}
