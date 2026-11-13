import { createRoot } from "react-dom/client";
import { RadixDemo } from "./RadixDemo";
import { MuiDemo } from "./MuiDemo";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root element");
createRoot(root).render(<main><h1>Choose a component boundary</h1><RadixDemo /><MuiDemo /></main>);
