import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={`topbar ${menuOpen ? "mobile-nav-open" : ""}`}>
      <Link to="/" className="brand" onClick={closeMenu}>
        <span className="brand-mark">CI</span>
        <span>Career Intelligence</span>
      </Link>

      <button
        type="button"
        className="mobile-nav-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
        aria-expanded={menuOpen}
      >
        {menuOpen ? <X size={23} /> : <Menu size={23} />}
      </button>

      <nav className="topnav">
        <Link to="/" onClick={closeMenu}>Home</Link>
        <Link to="/jobs" onClick={closeMenu}>Jobs</Link>
        <Link to="/student/careers" onClick={closeMenu}>Careers</Link>
        <Link to="/skills" onClick={closeMenu}>Skills</Link>
        <Link to="/register" className="nav-button" onClick={closeMenu}>Get started</Link>
        <Link to="/login" className="nav-button" onClick={closeMenu}>Sign in</Link>
      </nav>
    </header>
  );
}
