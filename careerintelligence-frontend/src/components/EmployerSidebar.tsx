import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import {
  LayoutDashboard,
  Building2,
  PlusCircle,
  BriefcaseBusiness,
  Users,
  FileText,
  Search,
  Settings,
  LogOut,
} from "lucide-react";

const links = [
  { to: "/employer/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/employer/company", label: "Company Profile", icon: Building2 },
  { to: "/employer/post-job", label: "Post a Job", icon: PlusCircle },
  { to: "/employer/jobs", label: "My Jobs", icon: BriefcaseBusiness },
  { to: "/employer/candidates", label: "Candidates", icon: Users },
  { to: "/employer/applications", label: "Applications", icon: FileText },
  { to: "/employer/talent-search", label: "Talent Search", icon: Search },
  { to: "/employer/settings", label: "Settings", icon: Settings },
];

interface EmployerSidebarProps {
  id?: string;
  onNavigate?: () => void;
}

export default function EmployerSidebar({
  id,
  onNavigate,
}: EmployerSidebarProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const displayName =
    user?.name?.trim().split(/\s+/)[0] ||
    user?.username ||
    "Employer";

  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <aside id={id} className="employer-sidebar">
      <Link to="/employer/dashboard" className="employer-brand">
        <span className="brand-mark">CI</span>
        <span>Career Intelligence</span>
      </Link>

      <div className="portal-label">EMPLOYER PORTAL</div>

      <nav className="employer-nav" aria-label="Employer navigation">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                isActive ? "employer-nav-link active" : "employer-nav-link"
              }
            >
              <span className="nav-icon">
                <Icon size={18} strokeWidth={2} aria-hidden="true" />
              </span>
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <button
        type="button"
        className="employer-nav-link logout-link"
        onClick={() => {
          signOut();
          navigate("/login", { replace: true });
        }}
      >
        <span className="nav-icon">
          <LogOut size={18} aria-hidden="true" />
        </span>
        <span>Log out</span>
      </button>

      <div className="sidebar-help">
        <div className="help-icon">?</div>
        <div>
          <strong>Need help?</strong>
          <span>Contact support</span>
        </div>
      </div>

      <div className="employer-account">
        <div className="company-avatar">{initials}</div>
        <div>
          <strong>{displayName}</strong>
          <span>Employer</span>
        </div>
      </div>
    </aside>
  );
}
