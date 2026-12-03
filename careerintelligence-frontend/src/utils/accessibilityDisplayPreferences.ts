export type AccessibilityDisplayPreferences = {
  showMicrophone: boolean;
  showAccessibility: boolean;
};

export const ACCESSIBILITY_DISPLAY_EVENT =
  "career-intelligence-accessibility-display-changed";

const STORAGE_KEY = "career_intelligence_floating_accessibility_controls";

export const DEFAULT_ACCESSIBILITY_DISPLAY_PREFERENCES: AccessibilityDisplayPreferences = {
  showMicrophone: true,
  showAccessibility: true,
};

export function loadAccessibilityDisplayPreferences(): AccessibilityDisplayPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ACCESSIBILITY_DISPLAY_PREFERENCES };

    const saved = JSON.parse(raw) as Partial<AccessibilityDisplayPreferences>;

    return {
      showMicrophone: typeof saved.showMicrophone === "boolean"
        ? saved.showMicrophone
        : true,
      showAccessibility: typeof saved.showAccessibility === "boolean"
        ? saved.showAccessibility
        : true,
    };
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_DISPLAY_PREFERENCES };
  }
}

export function saveAccessibilityDisplayPreferences(
  preferences: AccessibilityDisplayPreferences
): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Keep the current page usable if browser storage is unavailable.
  }

  window.dispatchEvent(
    new CustomEvent(ACCESSIBILITY_DISPLAY_EVENT, {
      detail: preferences,
    })
  );
}
