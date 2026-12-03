import { useState } from "react";
import { Outlet, Link, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Users, GraduationCap, Settings, LogOut, Menu, X } from "lucide-react";

import { useAuth } from "../auth/AuthContext";

const links = [
  { to: "/university/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/university/students", label: "Students", icon: Users },
  { to: "/university/skill-discovery", label: "Skill Discovery", icon: GraduationCap },
  { to: "/university/settings", label: "Settings", icon: Settings },
];

export default function UniversityLayout() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className={`app-shell ${menuOpen ? "mobile-menu-open" : ""}`}>
      <button
        type="button"
        className="mobile-menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
        aria-controls="university-sidebar"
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

      <aside id="university-sidebar" className="sidebar">
        <Link to="/university/dashboard" className="brand sidebar-brand">
          <span className="brand-mark">CI</span>
          <span>Career Intelligence</span>
        </Link>

        <div className="sidebar-section-title">UNIVERSITY PORTAL</div>

        <nav className="sidebar-nav" aria-label="University navigation">
          {links.map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === "/university/dashboard"}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  isActive ? "side-link active" : "side-link"
                }
              >
                <span className="side-icon">
                  <Icon size={18} strokeWidth={2} aria-hidden="true" />
                </span>
                <span>{link.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <button
          type="button"
          className="side-link logout-link"
          onClick={() => {
            signOut();
            navigate("/login", { replace: true });
          }}
        >
          <span className="side-icon">
            <LogOut size={18} aria-hidden="true" />
          </span>
          <span>Log out</span>
        </button>

        <div className="sidebar-footer">
          <div className="mini-profile">
            <div className="avatar">CA</div>
            <div>
              <strong>Career Adviser</strong>
              <span>University</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
