import { useEffect, useRef, useState } from "react";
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
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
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

    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setInstallPrompt(event as InstallPromptEvent);
      setVisible(true);

      timerRef.current = setTimeout(() => {
        setVisible(false);
      }, 60_000);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setInstallPrompt(null);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };

    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const dismissPrompt = () => {
    setVisible(false);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
  };

  const handleInstall = async () => {
    if (!installPrompt) return;

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
    } finally {
      setVisible(false);
      setInstallPrompt(null);

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    }
  };

  if (installed || !visible || !installPrompt) {
    return null;
  }

  return (
    <div className="pwa-install-prompt" role="region" aria-label="Install application">
      <button
        type="button"
        className="pwa-install-dismiss"
        onClick={dismissPrompt}
        aria-label="Dismiss install prompt"
        title="Dismiss"
      >
        {"\u00D7"}
      </button>

      <button
        type="button"
        className="pwa-install-button"
        onClick={handleInstall}
        aria-label="Install Career Intelligence application"
      >
        <span className="pwa-install-icon" aria-hidden="true">
          {"\u2193"}
        </span>
        <span>Install Career Intelligence</span>
      </button>
    </div>
  );
}
