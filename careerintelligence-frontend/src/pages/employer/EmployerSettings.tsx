import { useState } from "react";
import { Link } from "react-router-dom";
import AccessibilityDisplaySettings from "../../components/AccessibilityDisplaySettings";

const STORAGE_KEY = "career_intelligence_employer_preferences";

export default function EmployerSettings() {
  const [notifications, setNotifications] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        return JSON.parse(stored).notifications ?? true;
      }
    } catch {
      return true;
    }
    return true;
  });

  const saveNotifications = (value: boolean) => {
    setNotifications(value);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ notifications: value }));
    } catch {
      // Keep the current preference for this session if storage is unavailable.
    }
  };

  const resetSettings = () => {
    saveNotifications(true);
  };

  return (
    <div className="page narrow-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ACCOUNT</span>
          <h1>Settings</h1>
          <p>Manage your employer account preferences and responsible recruitment practices.</p>
        </div>
      </div>

      <section className="panel settings-list">
        <div className="setting-row">
          <div>
            <strong>Application notifications</strong>
            <span>Receive updates when candidates apply for your vacancies.</span>
          </div>
          <button
            type="button"
            className={notifications ? "toggle on" : "toggle"}
            onClick={() => saveNotifications(!notifications)}
            role="switch"
            aria-checked={notifications}
            aria-label="Application notifications"
          >
            <span />
          </button>
        </div>

        <div className="setting-row">
          <div>
            <strong>Candidate visibility</strong>
            <span>Candidate data access is governed by platform permissions and recruitment access policies.</span>
          </div>
          <span className="setting-value">Admin managed</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Responsible AI</strong>
            <span>AI-generated insights are decision-support tools. Candidates must be assessed fairly, and final recruitment decisions require human review.</span>
          </div>
          <span className="setting-value">Enabled</span>
        </div>

        <div className="setting-row">
          <div>
            <strong>Company profile</strong>
            <span>Update your company information, industry, website and description.</span>
          </div>
          <Link to="/employer/company" className="secondary-button">
            Manage profile
          </Link>
        </div>
      </section>

      <section className="panel" style={{ marginTop: 20 }}>
        <h3>Preferences</h3>
        <p>Your notification preference is saved in this browser and will persist after refreshing. It is not yet synchronized with the server.</p>
        <button type="button" className="secondary-button" onClick={resetSettings}>
          Restore defaults
        </button>
      </section>
      <AccessibilityDisplaySettings />
    </div>
  );
}
