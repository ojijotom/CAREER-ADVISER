import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Menu, X } from "lucide-react";
import Sidebar from "../components/Sidebar";

export default function StudentLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={`app-shell ${menuOpen ? "mobile-menu-open" : ""}`}>
      <button
        type="button"
        className="mobile-menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="student-sidebar"
      >
        {menuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {menuOpen && (
        <button
          type="button"
          className="mobile-menu-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <Sidebar
        id="student-sidebar"
        onNavigate={() => setMenuOpen(false)}
      />

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
