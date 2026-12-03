import { useEffect, useState } from "react";
import {
  ACCESSIBILITY_DISPLAY_EVENT,
  loadAccessibilityDisplayPreferences,
  saveAccessibilityDisplayPreferences,
  type AccessibilityDisplayPreferences,
} from "../utils/accessibilityDisplayPreferences";

export default function AccessibilityDisplaySettings() {
  const [preferences, setPreferences] =
    useState<AccessibilityDisplayPreferences>(
      loadAccessibilityDisplayPreferences
    );

  useEffect(() => {
    const handlePreferenceChange = (event: Event) => {
      const detail = (event as CustomEvent<AccessibilityDisplayPreferences>).detail;
      if (detail) setPreferences(detail);
    };

    window.addEventListener(
      ACCESSIBILITY_DISPLAY_EVENT,
      handlePreferenceChange
    );

    return () => {
      window.removeEventListener(
        ACCESSIBILITY_DISPLAY_EVENT,
        handlePreferenceChange
      );
    };
  }, []);

  const updatePreference = (
    key: keyof AccessibilityDisplayPreferences,
    checked: boolean
  ) => {
    const updated = { ...preferences, [key]: checked };
    setPreferences(updated);
    saveAccessibilityDisplayPreferences(updated);
  };

  return (
    <section className="card settings-list">
      <h2>Accessibility controls</h2>
      <p>
        Choose whether the floating accessibility and microphone controls
        appear on your pages. You can change these settings again at any time.
      </p>

      <label className="settings-item">
        <span>
          <strong>Show microphone button</strong>
          <small>Display the floating voice-control button.</small>
        </span>
        <input
          type="checkbox"
          checked={preferences.showMicrophone}
          onChange={(event) =>
            updatePreference("showMicrophone", event.target.checked)
          }
        />
      </label>

      <label className="settings-item">
        <span>
          <strong>Show accessibility button</strong>
          <small>Display the floating accessibility settings button.</small>
        </span>
        <input
          type="checkbox"
          checked={preferences.showAccessibility}
          onChange={(event) =>
            updatePreference("showAccessibility", event.target.checked)
          }
        />
      </label>
    </section>
  );
}
