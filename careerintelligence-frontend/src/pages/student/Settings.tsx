import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../../components/ToastProvider";
import AccessibilityDisplaySettings from "../../components/AccessibilityDisplaySettings";

type Preferences = {
  recommendationExplanations: boolean;
  profileVisibility: boolean;
  notifications: boolean;
};

const STORAGE_KEY = "career_intelligence_student_preferences";

const defaults: Preferences = {
  recommendationExplanations: true,
  profileVisibility: false,
  notifications: true,
};

export default function Settings() {
  const { showToast } = useToast();
  const [preferences, setPreferences] = useState<Preferences>(defaults);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setPreferences({ ...defaults, ...JSON.parse(stored) });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const updatePreference = (key: keyof Preferences, value: boolean) => {
    const updated = { ...preferences, [key]: value };
    setPreferences(updated);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      showToast("Could not save your preferences.", "error");
    }
  };

  const resetPreferences = () => {
    setPreferences(defaults);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    showToast("Settings restored to defaults.", "success");
  };

  return (
    <div className="page narrow-page">
      <div className="page-header">
        <div>
          <span className="eyebrow">ACCOUNT</span>
          <h1>Settings</h1>
          <p>Manage your preferences and how you interact with Career Intelligence.</p>
        </div>
      </div>

      <div className="card settings-list">
        <div>
          <div>
            <h3>Recommendation explanations</h3>
            <p>Prefer detailed explanations of career matches, skill gaps and recommendations.</p>
          </div>
          <input
            type="checkbox"
            checked={preferences.recommendationExplanations}
            onChange={(e) => updatePreference("recommendationExplanations", e.target.checked)}
            aria-label="Recommendation explanations"
          />
        </div>

        <div>
          <div>
            <h3>Profile visibility preference</h3>
            <p>Allow your profile to be considered for future matching features. This preference is saved locally and is not yet enforced by the server.</p>
          </div>
          <input
            type="checkbox"
            checked={preferences.profileVisibility}
            onChange={(e) => updatePreference("profileVisibility", e.target.checked)}
            aria-label="Profile visibility preference"
          />
        </div>

        <div>
          <div>
            <h3>Notifications</h3>
            <p>Enable your preference for updates about opportunities and career development.</p>
          </div>
          <input
            type="checkbox"
            checked={preferences.notifications}
            onChange={(e) => updatePreference("notifications", e.target.checked)}
            aria-label="Notifications preference"
          />
        </div>

        <div>
          <div>
            <h3>Review or correct your data</h3>
            <p>Update your education, experience, career interests and other profile information.</p>
          </div>
          <Link to="/student/profile" className="secondary-button">
            Review my profile
          </Link>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <h3>Preference storage</h3>
        <p>Your settings are stored in this browser. They are not yet synchronized with your account or other devices.</p>
        <button type="button" className="secondary-button" onClick={resetPreferences}>
          Restore default settings
        </button>
      </div>
      <AccessibilityDisplaySettings />
    </div>
  );
}
