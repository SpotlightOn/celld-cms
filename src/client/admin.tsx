import { createRoot } from "react-dom/client";
import { AdminApp } from "./admin/App";
import "./admin/admin.css";
// The Puck previews use the same block classes as the public page.
import "../../public/styles/puck-blocks.css";

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<AdminApp />);
}
