import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Menu, X } from "lucide-react";
import EmployerSidebar from "../components/EmployerSidebar";
import EmployerTopbar from "../components/EmployerTopbar";

export default function EmployerLayout() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={`employer-portal employer-app ${menuOpen ? "mobile-menu-open" : ""}`}>
      <button
        type="button"
        className="employer-mobile-menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="employer-sidebar"
      >
        {menuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      {menuOpen && (
        <button
          type="button"
          className="employer-mobile-menu-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <EmployerSidebar
        id="employer-sidebar"
        onNavigate={() => setMenuOpen(false)}
      />

      <div className="employer-main">
        <EmployerTopbar />
        <main className="employer-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
