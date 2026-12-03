
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AccessibilityToolbar.css";
import VoiceControl from "./VoiceControl";
import { applyPreferredVoice } from "./voice/speechVoice";
import {
  ACCESSIBILITY_DISPLAY_EVENT,
  loadAccessibilityDisplayPreferences,
  saveAccessibilityDisplayPreferences,
  type AccessibilityDisplayPreferences,
} from "../utils/accessibilityDisplayPreferences";

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  [index: number]: RecognitionAlternative;
  length: number;
}

interface RecognitionEvent {
  results: {
    [index: number]: RecognitionResult;
    length: number;
  };
}

interface VoiceRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface VoiceWindow extends Window {
  SpeechRecognition?: new () => VoiceRecognition;
  webkitSpeechRecognition?: new () => VoiceRecognition;
}

interface AccessibilityPreferences {
  textSize: number;
  highContrast: boolean;
  readableFont: boolean;
  reducedMotion: boolean;
  pointToRead: boolean;
}

const ACCESSIBILITY_PREFERENCE_KEY = "career_intelligence_accessibility";

function loadAccessibilityPreferences(): AccessibilityPreferences {
  const defaults: AccessibilityPreferences = {
    textSize: 100,
    highContrast: false,
    readableFont: false,
    reducedMotion: false,
    pointToRead: false,
  };

  try {
    const raw = localStorage.getItem(ACCESSIBILITY_PREFERENCE_KEY);
    if (!raw) return defaults;

    const saved = JSON.parse(raw) as Partial<AccessibilityPreferences>;

    return {
      textSize: typeof saved.textSize === "number"
        ? Math.min(150, Math.max(80, saved.textSize))
        : defaults.textSize,
      highContrast: typeof saved.highContrast === "boolean"
        ? saved.highContrast : defaults.highContrast,
      readableFont: typeof saved.readableFont === "boolean"
        ? saved.readableFont : defaults.readableFont,
      reducedMotion: typeof saved.reducedMotion === "boolean"
        ? saved.reducedMotion : defaults.reducedMotion,
      pointToRead: typeof saved.pointToRead === "boolean"
        ? saved.pointToRead : defaults.pointToRead,
    };
  } catch {
    return defaults;
  }
}
export default function AccessibilityToolbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [displayPreferences, setDisplayPreferences] =
    useState<AccessibilityDisplayPreferences>(
      loadAccessibilityDisplayPreferences
    );

  useEffect(() => {
    const handleDisplayPreferenceChange = (event: Event) => {
      const detail =
        (event as CustomEvent<AccessibilityDisplayPreferences>).detail;
      if (detail) setDisplayPreferences(detail);
    };

    window.addEventListener(ACCESSIBILITY_DISPLAY_EVENT, handleDisplayPreferenceChange);
    return () => {
      window.removeEventListener(ACCESSIBILITY_DISPLAY_EVENT, handleDisplayPreferenceChange);
    };
  }, []);
  const [textSize, setTextSize] = useState(() => loadAccessibilityPreferences().textSize);
  const [highContrast, setHighContrast] = useState(() => loadAccessibilityPreferences().highContrast);
  const [readableFont, setReadableFont] = useState(() => loadAccessibilityPreferences().readableFont);
  const [reducedMotion, setReducedMotion] = useState(() => loadAccessibilityPreferences().reducedMotion);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [pointToRead, setPointToRead] = useState(() => loadAccessibilityPreferences().pointToRead);
  const [message, setMessage] = useState("");

  const recognitionRef = useRef<VoiceRecognition | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHoveredRef = useRef<Element | null>(null);

  // Apply accessibility settings throughout the application.
  useEffect(() => {
    const root = document.documentElement;

    root.style.fontSize = `${textSize}%`;
    root.classList.toggle("a11y-high-contrast", highContrast);
    root.classList.toggle("a11y-readable-font", readableFont);
    root.classList.toggle("a11y-reduced-motion", reducedMotion);

  return () => {
      root.style.fontSize = "";
      root.classList.remove(
        "a11y-high-contrast",
        "a11y-readable-font",
        "a11y-reduced-motion"
      );
    };
  }, [textSize, highContrast, readableFont, reducedMotion]);

  // Allow voice commands to control accessibility settings.
  useEffect(() => {
    const handleVoiceAccessibility = (event: Event) => {
      const action = (event as CustomEvent<{ action?: string }>).detail?.action;

      switch (action) {
        case "open": setOpen(true); break;
        case "close": setOpen(false); break;
        case "high-contrast-on": setHighContrast(true); break;
        case "high-contrast-off": setHighContrast(false); break;
        case "readable-font-on": setReadableFont(true); break;
        case "readable-font-off": setReadableFont(false); break;
        case "reduced-motion-on": setReducedMotion(true); break;
        case "reduced-motion-off": setReducedMotion(false); break;
        case "text-increase": setTextSize(size => Math.min(size + 10, 150)); break;
        case "text-decrease": setTextSize(size => Math.max(size - 10, 80)); break;
        case "point-read-on": setPointToRead(true); break;
        case "point-read-off": setPointToRead(false); break;
        case "read-page": readPage(); break;
        case "stop-reading": stopReading(); break;
        case "pause-reading": pauseReading(); break;
        case "resume-reading": resumeReading(); break;
        case "reset": resetSettings(); break;
      }
    };

    window.addEventListener("career-a11y-command", handleVoiceAccessibility);
    return () => window.removeEventListener("career-a11y-command", handleVoiceAccessibility);
  }, []);

  // Read text aloud.
  const speakText = (text: string, status = "Reading text.") => {
    if (!("speechSynthesis" in window)) {
      setMessage("Text-to-speech is not supported by this browser.");
      return;
    }

    const cleanText = text.replace(/\s+/g, " ").trim();
    if (!cleanText) return;

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(cleanText);
    speech.lang = "en-KE";
    speech.rate = 0.9;
    applyPreferredVoice(speech);

    speech.onstart = () => {
      setSpeaking(true);
      setMessage(status);
    };

    speech.onend = () => {
      setSpeaking(false);
      setMessage("Reading completed.");
    };

    speech.onerror = () => {
      setSpeaking(false);
      setMessage("Unable to read this text.");
    };

    window.speechSynthesis.speak(speech);
  };

  // Read the current page.
  const readPage = () => {
    const page =
      document.querySelector("main") ||
      document.querySelector("#root");

    if (!page) {
      setMessage("Page content could not be found.");
      return;
    }

    const copy = page.cloneNode(true) as HTMLElement;

    copy.querySelectorAll(
      ".accessibility-toolbar, script, style, svg, [aria-hidden='true']"
    ).forEach((element) => element.remove());

    const text = copy.innerText || copy.textContent || "";
    speakText(text, "Reading the current page.");
  };

  const pauseReading = () => {
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setSpeaking(false);
      setMessage("Reading paused.");
    }
  };

  const resumeReading = () => {
    window.speechSynthesis.resume();
    setSpeaking(true);
    setMessage("Reading resumed.");
  };

  const stopReading = () => {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setMessage("Reading stopped.");
  };

  // Find readable text under the pointer or keyboard focus.
  const getReadableElement = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    if (target.closest(".accessibility-toolbar")) return null;

    return target.closest(
      "h1, h2, h3, h4, h5, h6, p, li, a, button, label, td, th, legend, summary"
    );
  };

  // Point-to-read: hover, click, or keyboard focus.
  useEffect(() => {
    if (!pointToRead) {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }

      lastHoveredRef.current = null;
      return;
    }

    const handlePoint = (target: EventTarget | null) => {
      const element = getReadableElement(target);

      if (!element || element === lastHoveredRef.current) return;

      lastHoveredRef.current = element;

      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }

      hoverTimerRef.current = setTimeout(() => {
        const text =
          element.getAttribute("aria-label") ||
          element.textContent ||
          "";

        speakText(text, "Reading selected text.");
      }, 500);
    };

    const handlePointerMove = (event: MouseEvent) => {
      handlePoint(event.target);
    };

    const handleClick = (event: MouseEvent) => {
      handlePoint(event.target);
    };

    const handleFocus = (event: FocusEvent) => {
      handlePoint(event.target);
    };

    const handlePointerLeave = () => {
      lastHoveredRef.current = null;
    };

    document.addEventListener("mouseover", handlePointerMove);
    document.addEventListener("click", handleClick);
    document.addEventListener("focusin", handleFocus);
    document.addEventListener("mouseout", handlePointerLeave);

  return () => {
      document.removeEventListener("mouseover", handlePointerMove);
      document.removeEventListener("click", handleClick);
      document.removeEventListener("focusin", handleFocus);
      document.removeEventListener("mouseout", handlePointerLeave);

      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, [pointToRead]);

  // Announce page changes while voice navigation is active.
  useEffect(() => {
    if (!listening) return;

    const timer = setTimeout(() => {
      const heading = document.querySelector("main h1, main h2");
      const pageName = heading?.textContent?.trim();

      if (pageName) {
        speakText(`You are now on ${pageName}.`);
      }
    }, 500);

  return () => clearTimeout(timer);
  }, [location.pathname, listening]);

  // Open a visible link by its displayed text.
  const openVisibleLink = (command: string) => {
    const requestedName = command
      .replace(/^(please )?(open|go to|select) /, "")
      .trim();

    const links = Array.from(
      document.querySelectorAll("a[href]")
    ).filter((link) => !link.closest(".accessibility-toolbar"));

    const match = links.find((link) => {
      const name = (link.textContent || "").trim().toLowerCase();

  return (
        name === requestedName ||
        name.includes(requestedName)
      );
    });

    const href = match?.getAttribute("href");

    if (href?.startsWith("/")) {
      navigate(href);
      return true;
    }

    return false;
  };

  // Process spoken commands.
  const handleVoiceCommand = (
    command: string,
    speechRecognition: VoiceRecognition
  ) => {
    const result = command.toLowerCase().trim();

    setMessage(`Command received: ${result}`);

    // Stop voice recognition.
    if (
      result.includes("stop listening") ||
      result.includes("stop voice navigation") ||
      result.includes("stop voice control")
    ) {
      speechRecognition.stop();
      return;
    }

    // Open or close the accessibility panel.
    if (
      result.includes("open accessibility") ||
      result.includes("show accessibility")
    ) {
      setOpen(true);
      speakText("Accessibility tools opened.");
      return;
    }

    if (
      result.includes("close accessibility") ||
      result.includes("hide accessibility")
    ) {
      setOpen(false);
      speakText("Accessibility tools closed.");
      return;
    }

    // The microphone is already active when a voice command is received.
    if (
      result.includes("start voice recording") ||
      result.includes("start voice navigation") ||
      result.includes("start voice control")
    ) {
      setMessage("Voice control is already active and listening.");
      speakText("Voice control is already active.");
      return;
    }

    // Page reading commands.
    if (
      result.includes("read this page") ||
      result.includes("read the page") ||
      result.includes("read page")
    ) {
      readPage();
      return;
    }

    if (result.includes("stop reading")) {
      stopReading();
      return;
    }

    if (result.includes("pause reading")) {
      pauseReading();
      return;
    }

    if (result.includes("resume reading")) {
      resumeReading();
      return;
    }

    // Public pages.
    if (
      result.includes("go home") ||
      result.includes("home page")
    ) {
      navigate("/");
      return;
    }

    if (result.includes("open public skills")) {
      navigate("/skills");
      return;
    }

    if (
      result.includes("open jobs") ||
      result.includes("browse jobs")
    ) {
      navigate("/jobs");
      return;
    }

    if (
      result.includes("open careers") ||
      result.includes("career pathways")
    ) {
      navigate("/student/careers");
      return;
    }

    if (result.includes("open skills")) {
      navigate("/student/skills");
      return;
    }

    if (
      result.includes("open login") ||
      result.includes("sign in")
    ) {
      navigate("/login");
      return;
    }

    if (
      result.includes("register") ||
      result.includes("sign up")
    ) {
      navigate("/register");
      return;
    }

    if (result.includes("forgot password")) {
      navigate("/forgot-password");
      return;
    }

    // Student pages.
    if (result.includes("student dashboard")) {
      navigate("/student/dashboard");
      return;
    }

    if (
      result.includes("student profile") ||
      result.includes("my profile")
    ) {
      navigate("/student/profile");
      return;
    }

    if (result.includes("student settings")) {
      navigate("/student/settings");
      return;
    }

    if (
      result.includes("student jobs") ||
      result.includes("my applications")
    ) {
      navigate("/student/jobs");
      return;
    }

    if (result.includes("skill gap")) {
      navigate("/student/skill-gap");
      return;
    }

    if (result.includes("evidence")) {
      navigate("/student/evidence");
      return;
    }

    if (
      result.includes("upload cv") ||
      result.includes("cv upload")
    ) {
      navigate("/student/cv-upload");
      return;
    }

    if (
      result.includes("upload transcript") ||
      result.includes("transcript upload")
    ) {
      navigate("/student/transcript-upload");
      return;
    }

    if (
      result.includes("upload certificate") ||
      result.includes("certificate upload")
    ) {
      navigate("/student/certificate-upload");
      return;
    }

    // Employer pages.
    if (result.includes("employer dashboard")) {
      navigate("/employer/dashboard");
      return;
    }

    if (result.includes("company profile")) {
      navigate("/employer/company");
      return;
    }

    if (
      result.includes("post a job") ||
      result.includes("post job")
    ) {
      navigate("/employer/post-job");
      return;
    }

    if (
      result.includes("employer jobs") ||
      result.includes("my jobs")
    ) {
      navigate("/employer/jobs");
      return;
    }

    if (result.includes("candidates")) {
      navigate("/employer/candidates");
      return;
    }

    if (result.includes("applications")) {
      navigate("/employer/applications");
      return;
    }

    if (result.includes("talent search")) {
      navigate("/employer/talent-search");
      return;
    }

    if (result.includes("employer settings")) {
      navigate("/employer/settings");
      return;
    }

    // University pages.
    if (result.includes("university dashboard")) {
      navigate("/university/dashboard");
      return;
    }

    if (result.includes("university students")) {
      navigate("/university/students");
      return;
    }

    if (result.includes("skill discovery")) {
      navigate("/university/skill-discovery");
      return;
    }

    // Browser navigation and scrolling.
    if (result.includes("go back")) {
      navigate(-1);
      return;
    }

    if (result.includes("scroll down")) {
      window.scrollBy({ top: 500, behavior: "smooth" });
      return;
    }

    if (result.includes("scroll up")) {
      window.scrollBy({ top: -500, behavior: "smooth" });
      return;
    }

    if (result.includes("go to top")) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (result.includes("go to bottom")) {
      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
      return;
    }

    // Open a visible link by speaking its name.
    if (
      result.startsWith("open ") ||
      result.startsWith("go to ")
    ) {
      if (openVisibleLink(result)) return;
    }

    setMessage(
      "Command not recognised. Try: open accessibility, open jobs, student dashboard, read this page, or go home."
    );
  };

  // Start microphone-based voice navigation.
  const startVoiceNavigation = () => {
    if (recognitionRef.current) {
      setMessage("Voice control is already active.");
      return;
    }

    const voiceWindow = window as VoiceWindow;

    const Recognition =
      voiceWindow.SpeechRecognition ||
      voiceWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setMessage(
        "Voice navigation is not supported by this browser. Try Chrome or Edge."
      );
      return;
    }

    const speechRecognition = new Recognition();

    speechRecognition.lang = "en-KE";
    speechRecognition.continuous = true;
    speechRecognition.interimResults = false;

    speechRecognition.onresult = (event) => {
      const latestResult =
        event.results[event.results.length - 1];

      if (!latestResult) return;

      const transcript = latestResult[0].transcript;
      handleVoiceCommand(transcript, speechRecognition);
    };

    speechRecognition.onerror = () => {
      recognitionRef.current = null;
      setListening(false);
      setMessage(
        "Voice recognition encountered an error. Check microphone permission and try again."
      );
    };

    speechRecognition.onend = () => {
      if (recognitionRef.current === speechRecognition) {
        recognitionRef.current = null;
        setListening(false);
      }
    };

    try {
      recognitionRef.current = speechRecognition;
      speechRecognition.start();

      setListening(true);
      setMessage(
        "Voice control is active. Try saying: open accessibility, open jobs, or read this page."
      );
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setMessage("Could not start voice navigation. Please try again.");
    }
  };

  const stopVoiceNavigation = () => {
    const activeRecognition = recognitionRef.current;

    recognitionRef.current = null;
    setListening(false);

    if (activeRecognition) {
      activeRecognition.stop();
    }

    setMessage("Voice navigation stopped.");
  };

  // Clean up when the component is removed.
  useEffect(() => {
  return () => {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop();

      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  // Save accessibility preferences between visits and page refreshes.
  useEffect(() => {
    try {
      localStorage.setItem(
        ACCESSIBILITY_PREFERENCE_KEY,
        JSON.stringify({
          textSize,
          highContrast,
          readableFont,
          reducedMotion,
          pointToRead,
        })
      );
    } catch {
      setMessage("Accessibility preferences could not be saved in this browser.");
    }
  }, [textSize, highContrast, readableFont, reducedMotion, pointToRead]);
  const resetSettings = () => {
    stopReading();
    stopVoiceNavigation();

    setTextSize(100);
    setHighContrast(false);
    setReadableFont(false);
    setReducedMotion(false);
    setPointToRead(false);

    setMessage("Accessibility settings restored to default.");
  };

  return (
    <div className="accessibility-toolbar">
      {/* Advanced voice accessibility controller */}
      <VoiceControl
        showButton={displayPreferences.showMicrophone}
        onHideButton={() => {
          const updated = {
            ...displayPreferences,
            showMicrophone: false,
          };
          setDisplayPreferences(updated);
          saveAccessibilityDisplayPreferences(updated);
        }}
      />



      {displayPreferences.showAccessibility && (
        <div className="accessibility-control-row">
          <button
            type="button"
            className="accessibility-trigger"
            aria-label="Open accessibility settings"
            aria-expanded={open}
            aria-controls="accessibility-panel"
            onClick={() => setOpen((current) => !current)}
          >
            <span aria-hidden="true">{"\u267F"}</span>
            <span className="accessibility-trigger-label">
              Accessibility
            </span>
          </button>

          <button
            type="button"
            className="accessibility-dismiss"
            aria-label="Hide accessibility button"
            title="Hide accessibility button"
            onClick={() => {
              setOpen(false);
              const updated = {
                ...displayPreferences,
                showAccessibility: false,
              };
              setDisplayPreferences(updated);
              saveAccessibilityDisplayPreferences(updated);
            }}
          >
            {"\u00D7"}
          </button>
        </div>
      )}
      {open && (
        <section
          id="accessibility-panel"
          className="accessibility-panel"
          aria-label="Accessibility settings"
        >
          <div className="accessibility-heading">
            <h2>Accessibility tools</h2>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close accessibility settings"
            >
              {"\u00D7"}
            </button>
          </div>

          <div className="accessibility-group">
            <h3>Voice assistance</h3>

            <button type="button" onClick={readPage}>
              Read page aloud
            </button>

            <div className="accessibility-button-row">
              <button
                type="button"
                onClick={pauseReading}
                disabled={!speaking}
              >
                Pause
              </button>

              <button
                type="button"
                onClick={resumeReading}
              >
                Resume
              </button>

              <button type="button" onClick={stopReading}>
                Stop
              </button>
            </div>

            <button
              type="button"
              onClick={
                listening
                  ? stopVoiceNavigation
                  : startVoiceNavigation
              }
            >
              {listening
                ? "Stop voice navigation"
                : "Start voice navigation"}
            </button>

            <p>
              You can also use the microphone button beside
              Accessibility to start or stop voice control.
            </p>
          </div>

          <div className="accessibility-group">
            <h3>Point and click to read</h3>

            <button
              type="button"
              aria-pressed={pointToRead}
              onClick={() => {
                setPointToRead(!pointToRead);
                setMessage(
                  !pointToRead
                    ? "Point-to-read enabled. Move over text to hear it."
                    : "Point-to-read disabled."
                );
              }}
            >
              {pointToRead
                ? "Turn off point-to-read"
                : "Turn on point-to-read"}
            </button>

            <p>
              When enabled, move your pointer over text, click text,
              or use your keyboard to focus text to hear it.
            </p>
          </div>

          <div className="accessibility-group">
            <h3>Visual assistance</h3>

            <div className="accessibility-button-row">
              <button
                type="button"
                onClick={() =>
                  setTextSize((size) => Math.min(size + 10, 150))
                }
                disabled={textSize >= 150}
              >
                A+ Increase text
              </button>

              <button
                type="button"
                onClick={() =>
                  setTextSize((size) => Math.max(size - 10, 80))
                }
                disabled={textSize <= 80}
              >
                A- Decrease text
              </button>
            </div>

            <button
              type="button"
              aria-pressed={highContrast}
              onClick={() => setHighContrast(!highContrast)}
            >
              {highContrast ? "Disable" : "Enable"} high contrast
            </button>

            <button
              type="button"
              aria-pressed={readableFont}
              onClick={() => setReadableFont(!readableFont)}
            >
              {readableFont ? "Disable" : "Enable"} readable font
            </button>
          </div>

          <div className="accessibility-group">
            <h3>Reading and movement</h3>

            <button
              type="button"
              aria-pressed={reducedMotion}
              onClick={() => setReducedMotion(!reducedMotion)}
            >
              {reducedMotion ? "Disable" : "Enable"} reduced motion
            </button>
          </div>

          <button
            type="button"
            className="accessibility-reset"
            onClick={resetSettings}
          >
            Reset all settings
          </button>

          <p
            className="accessibility-message"
            role="status"
            aria-live="polite"
          >
            {message}
          </p>
        </section>
      )}
    </div>
  );
}
