import AccessibilityDisplaySettings from "../../components/AccessibilityDisplaySettings";

export default function UniversitySettings() {
  return (
    <div className="page narrow-page">
      <div className="page-header">
        <div>
          <span className="eyebrow">UNIVERSITY PORTAL</span>
          <h1>Settings</h1>
          <p>Manage how you access and use Career Intelligence.</p>
        </div>
      </div>

      <AccessibilityDisplaySettings />
    </div>
  );
}
