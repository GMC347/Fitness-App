/**
 * index.js
 * --------
 * Entry point — mounts the App component into the DOM.
 */

import { createRoot } from "react-dom/client";
import App from "./App.jsx";

const root = createRoot(document.getElementById("root"));
root.render(<App />);
