import { useEffect, useState } from "react";
import "./PWAInstallButton.css";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

export default function PWAInstallButton() {
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);

  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    // Detect whether the app is already running in installed mode.
    const standalone = window.matchMedia(
      "(display-mode: standalone)"
    ).matches;

    const iosStandalone =
      "standalone" in window.navigator &&
      (window.navigator as Navigator & { standalone?: boolean })
        .standalone === true;

    if (standalone || iosStandalone) {
      setInstalled(true);
    }

    // Listen for the browser's installation prompt.
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();

      setInstallPrompt(event as InstallPromptEvent);
    };

    // Listen for successful installation.
    const handleAppInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleInstallPrompt
    );

    window.addEventListener(
      "appinstalled",
      handleAppInstalled
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleInstallPrompt
      );

      window.removeEventListener(
        "appinstalled",
        handleAppInstalled
      );
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      alert(
        "To install Career Intelligence, open your browser menu and select 'Install app' or 'Add to Home Screen', if available."
      );
      return;
    }

    await installPrompt.prompt();

    const choice = await installPrompt.userChoice;

    if (choice.outcome === "accepted") {
      setInstalled(true);
    }

    setInstallPrompt(null);
  };

  if (installed) {
    return null;
  }

  return (
    <button
      type="button"
      className="pwa-install-button"
      onClick={handleInstall}
      aria-label="Install Career Intelligence application"
    >
      <span className="pwa-install-icon" aria-hidden="true">
        ↓
      </span>

      <span>Install Career Intelligence</span>
    </button>
  );
}
