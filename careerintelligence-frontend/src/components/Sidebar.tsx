import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Code,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  UserRound,
  FileText,
  Settings,
  LogOut,
} from "lucide-react";
import { useAuth } from "../auth/AuthContext";

const links = [
  { to: "/student/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/student/careers", label: "Careers", icon: BriefcaseBusiness },
  { to: "/student/skills", label: "Skills", icon: Code },
  { to: "/student/skill-gap", label: "Skill Gap", icon: ChartNoAxesColumnIncreasing },
  { to: "/student/jobs", label: "Jobs", icon: ClipboardList },
  { to: "/student/profile", label: "Profile", icon: UserRound },
  { to: "/student/evidence", label: "My Evidence", icon: FileText },
  { to: "/student/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  id?: string;
  onNavigate?: () => void;
}

export default function Sidebar({ id, onNavigate }: SidebarProps) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const displayName = user?.name?.trim() || user?.username || "User";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "U";

  const roleLabel = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : "Account";

  return (
    <aside id={id} className="sidebar">
      <Link to="/" className="brand sidebar-brand">
        <span className="brand-mark">CI</span>
        <span>Career Intelligence</span>
      </Link>

      <div className="sidebar-section-title">MAIN MENU</div>

      <nav className="sidebar-nav">
        {links.map((link) => {
          const Icon = link.icon;

          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onNavigate}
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
          <LogOut size={18} strokeWidth={2} aria-hidden="true" />
        </span>
        <span>Log out</span>
      </button>

      <div className="sidebar-footer">
        <div className="mini-profile">
          <div className="avatar">{initials}</div>
          <div>
            <strong>{displayName}</strong>
            <span>{roleLabel}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
