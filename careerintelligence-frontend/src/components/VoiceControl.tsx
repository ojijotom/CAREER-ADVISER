import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  findBestMatch,
  focusVoiceField,
  getFormFields,
  getInteractiveElements,
  getSafeFieldReadback,
  setVoiceFieldValue,
  type VoiceField,
} from "./voice/voiceCommandEngine";
import { applyPreferredVoice } from "./voice/speechVoice";

interface Alternative { transcript: string }
interface Result { 0: Alternative; length: number }
interface RecognitionEvent { results: ArrayLike<Result> }
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
interface RecognitionWindow extends Window {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
}

interface VoiceControlProps {
  showButton?: boolean;
  onHideButton?: () => void;
}

export default function VoiceControl({
  showButton = true,
  onHideButton,
}: VoiceControlProps) {
  const navigate = useNavigate();
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("Voice control is off.");
  const recognitionRef = useRef<Recognition | null>(null);
  const shouldListen = useRef(false);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dictationRef = useRef<VoiceField | null>(null);
  const pendingRef = useRef<(() => void) | null>(null);
  const pendingType = useRef<"submit" | "action" | null>(null);
  const isSpeakingRef = useRef(false);
  const speechSequenceRef = useRef(0);
  const resumeListeningRef = useRef<(() => void) | null>(null);

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;

    const speechId = ++speechSequenceRef.current;
    isSpeakingRef.current = true;

    if (retryRef.current) {
      clearTimeout(retryRef.current);
      retryRef.current = null;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // Recognition may already have stopped.
    }

    recognitionRef.current = null;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    applyPreferredVoice(utterance);

    const resumeAfterSpeech = () => {
      if (speechId !== speechSequenceRef.current) return;

      isSpeakingRef.current = false;

      if (shouldListen.current) {
        retryRef.current = setTimeout(() => {
          resumeListeningRef.current?.();
        }, 500);
      }
    };

    utterance.onend = resumeAfterSpeech;
    utterance.onerror = resumeAfterSpeech;

    window.speechSynthesis.speak(utterance);
  };

  const stop = () => {
    shouldListen.current = false;
    isSpeakingRef.current = false;
    speechSequenceRef.current++;
    window.speechSynthesis.cancel();
    if (retryRef.current) clearTimeout(retryRef.current);
    const active = recognitionRef.current;
    recognitionRef.current = null;
    setListening(false);
    try { active?.stop(); } catch { /* Recognition may already have stopped. */ }
    setStatus("Voice control stopped.");
  };

  const askConfirmation = (
    type: "submit" | "action",
    action: () => void,
    description: string
  ) => {
    pendingType.current = type;
    pendingRef.current = action;
    setStatus(`Confirm before proceeding: ${description}. Say "confirm ${type}" or "cancel".`);
    speak(`Please confirm: ${description}. Say confirm ${type}, or cancel.`);
  };

  const dispatchAccessibility = (
    action: string,
    confirmation: string,
    announce = true
  ) => {
    window.dispatchEvent(
      new CustomEvent("career-a11y-command", { detail: { action } })
    );
    setStatus(confirmation);

    // Reading controls must not interrupt the toolbar's own speech.
    if (announce) speak(confirmation);
  };
  const command = (spoken: string) => {
    const value = spoken.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w\s'-]/g, " ").replace(/\s+/g, " ").trim().replace(/\bmenyu\b/g, "menu").replace(/\bmen-you\b/g, "menu").replace(/^(please\s+|could you\s+|can you\s+|would you\s+|i want to\s+|i want you to\s+|take me to\s+|navigate to\s+)/, "");
    if (!value) return;


    // The next spoken sentence after selecting a field is entered as its value.
    // Global commands must work even while a field is awaiting dictation.
    if (value.includes("stop listening") || value.includes("stop voice control")) {
      dictationRef.current = null;
      stop();
      return;
    }

    if (value === "help" || value.includes("what can i say")) {
      speak("You can navigate pages, open menus, fill and review fields, move between fields, submit forms, and control accessibility. You can also change text size, enable high contrast, use readable font, reduce motion, and read page content aloud.");
      return;
    }

    // Handle cancellation and confirmation before interpreting speech as field input.
    if (["cancel", "stop dictation", "never mind"].includes(value)) {
      if (dictationRef.current) {
        dictationRef.current = null;
        setStatus("Dictation cancelled.");
        speak("Dictation cancelled.");
      } else {
        pendingType.current = null;
        pendingRef.current = null;
        setStatus("Pending action cancelled.");
        speak("Cancelled.");
      }
      return;
    }

    if (["confirm", "confirm submit", "confirm submission", "confirm action"].includes(value)) {
      if (!pendingType.current) {
        speak("There is no action waiting for confirmation.");
        return;
      }

      const action = pendingRef.current;
      pendingType.current = null;
      pendingRef.current = null;
      action?.();
      setStatus("Confirmed. The action has been requested.");
      return;
    }
    // Accessibility settings and reading controls.
    if (/^(open|show|display) (the )?accessibility( settings| toolbar)?$/.test(value)) {
      dispatchAccessibility("open", "Accessibility settings opened.");
      return;
    }

    if (/^(close|hide) (the )?accessibility( settings| toolbar)?$/.test(value)) {
      dispatchAccessibility("close", "Accessibility settings closed.");
      return;
    }

    if (/^(enable|turn on|activate) high contrast$/.test(value)) {
      dispatchAccessibility("high-contrast-on", "High contrast enabled.");
      return;
    }

    if (/^(disable|turn off|deactivate) high contrast$/.test(value)) {
      dispatchAccessibility("high-contrast-off", "High contrast disabled.");
      return;
    }

    if (/^(enable|turn on|activate) readable font$/.test(value)) {
      dispatchAccessibility("readable-font-on", "Readable font enabled.");
      return;
    }

    if (/^(disable|turn off|deactivate) readable font$/.test(value)) {
      dispatchAccessibility("readable-font-off", "Readable font disabled.");
      return;
    }

    if (/^(enable|turn on|activate) reduced motion$/.test(value)) {
      dispatchAccessibility("reduced-motion-on", "Reduced motion enabled.");
      return;
    }

    if (/^(disable|turn off|deactivate) reduced motion$/.test(value)) {
      dispatchAccessibility("reduced-motion-off", "Reduced motion disabled.");
      return;
    }

    if (/^(increase|enlarge|make bigger) (the )?text( size)?$/.test(value) ||
        value === "increase text size" || value === "make text bigger") {
      dispatchAccessibility("text-increase", "Text size increased.");
      return;
    }

    if (/^(decrease|reduce|make smaller) (the )?text( size)?$/.test(value) ||
        value === "decrease text size" || value === "make text smaller") {
      dispatchAccessibility("text-decrease", "Text size decreased.");
      return;
    }

    if (/^(enable|turn on|start) point to read$/.test(value)) {
      dispatchAccessibility("point-read-on", "Point to read enabled.");
      return;
    }

    if (/^(disable|turn off|stop) point to read$/.test(value)) {
      dispatchAccessibility("point-read-off", "Point to read disabled.");
      return;
    }

    if (["read this page", "read page", "read the page", "read this page aloud", "read page aloud"].includes(value)) {
      dispatchAccessibility("read-page", "Reading the page.", false);
      return;
    }

    if (["stop speaking", "stop reading", "stop page reading"].includes(value)) {
      dispatchAccessibility("stop-reading", "Page reading stopped.", false);
      return;
    }

    if (["pause speaking", "pause reading", "pause page reading"].includes(value)) {
      dispatchAccessibility("pause-reading", "Page reading paused.", false);
      return;
    }

    if (["resume speaking", "resume reading", "resume page reading"].includes(value)) {
      dispatchAccessibility("resume-reading", "Page reading resumed.", false);
      return;
    }

    if (["reset accessibility", "reset accessibility settings", "reset settings", "restore accessibility defaults"].includes(value)) {
      dispatchAccessibility("reset", "Accessibility settings restored to defaults.");
      return;
    }
    // Submit registration and login forms using natural voice commands.
    if (
      window.location.pathname === "/register" &&
      /^(create account|create my account|register account|sign up)$/.test(value)
    ) {
      const form = document.querySelector("main form, form");

      if (form instanceof HTMLFormElement) {
        form.requestSubmit();
        speak("Submitting your account registration.");
      } else {
        speak("I could not find the registration form.");
      }
      return;
    }

    if (
      window.location.pathname === "/login" &&
      /^(sign in|log in|login|log into my account)$/.test(value)
    ) {
      const form = document.querySelector("main form, form");

      if (form instanceof HTMLFormElement) {
        form.requestSubmit();
        speak("Submitting your sign in details.");
      } else {
        speak("I could not find the sign in form.");
      }
      return;
    }
    const routes: Array<[string[], string]> = [
      [["home", "go home", "home page"], "/"],
      [["login", "sign in"], "/login"],
      [["register", "sign up"], "/register"],
      [["jobs", "open jobs", "browse jobs"], "/jobs"],
      [["careers", "open careers"], "/student/careers"],
      [["student dashboard", "my dashboard"], "/student/dashboard"],
      [["my profile", "student profile", "open profile"], "/student/profile"],
      [["my skills", "student skills"], "/student/skills"],
      [["my settings", "student settings"], "/student/settings"],
      [["my applications", "student jobs"], "/student/jobs"],
      [["skill gap"], "/student/skill-gap"],
      [["my evidence", "evidence"], "/student/evidence"],
      [["upload cv", "cv upload"], "/student/cv-upload"],
      [["upload transcript"], "/student/transcript-upload"],
      [["upload certificate"], "/student/certificate-upload"],
      [["employer dashboard"], "/employer/dashboard"],
      [["company profile"], "/employer/company"],
      [["post a job", "post job"], "/employer/post-job"],
      [["employer jobs", "my jobs"], "/employer/jobs"],
      [["candidates"], "/employer/candidates"],
      [["applications"], "/employer/applications"],
      [["talent search"], "/employer/talent-search"],
      [["university dashboard"], "/university/dashboard"],
      [["university students"], "/university/students"],
      [["skill discovery"], "/university/skill-discovery"],
    ];

    const route = routes.find(([phrases]) => phrases.some(phrase => value === phrase || value.includes(phrase)));
    if (route) {
      navigate(route[1]);
      setStatus(`Opening ${value}.`);
      return;
    }

    if (["go back", "back", "previous page", "return to previous page"].includes(value)) {
      navigate(-1);
      return;
    }

    if (value === "scroll down") {
      window.scrollBy({ top: 500, behavior: "smooth" });
      return;
    }
    if (value === "scroll up") {
      window.scrollBy({ top: -500, behavior: "smooth" });
      return;
    }
    if (value === "go to top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (value === "go to bottom") {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      return;
    }

    const fields = getFormFields();

    // Checkbox commands: "check terms", "uncheck newsletter".
    const checkboxCommand = value.match(/^(?:check|tick|enable|turn on|uncheck|untick|disable|turn off)\s+(.+)$/);
    if (checkboxCommand) {
      const requestedLabel = checkboxCommand[1];
      const checkboxes = getInteractiveElements().filter(target => {
        const element = target.element;

        return (
          (element instanceof HTMLInputElement && element.type === "checkbox") ||
          element.getAttribute("role") === "checkbox" ||
          element.getAttribute("role") === "switch"
        );
      });
      const target = findBestMatch(requestedLabel, checkboxes);

      if (!target) {
        speak("I could not uniquely identify that checkbox or switch.");
        return;
      }

      const shouldCheck = /^(check|tick|enable|turn on)\s/.test(value);
      const element = target.element;

      const currentState =
        element instanceof HTMLInputElement && element.type === "checkbox"
          ? element.checked
          : element.getAttribute("aria-checked") === "true"
            ? true
            : element.getAttribute("aria-checked") === "false"
              ? false
              : null;

      if (currentState === null) {
        speak(`I cannot determine the current state of ${target.label}.`);
        return;
      }

      if (currentState !== shouldCheck) {
        element.click();
      }

      speak(`${target.label}: ${shouldCheck ? "on" : "off"}.`);
      return;
    }

    // Radio commands: "choose undergraduate" or "select full time".
    const radioCommand = value.match(/^(?:choose|select radio option)\s+(.+)$/);
    if (radioCommand) {
      const radios = getInteractiveElements().filter(target => {
        const element = target.element;
        return (
          (element instanceof HTMLInputElement && element.type === "radio") ||
          element.getAttribute("role") === "radio"
        );
      });
      const target = findBestMatch(radioCommand[1], radios);

      if (!target) {
        speak("I could not uniquely identify that radio option.");
        return;
      }

      target.element.click();
      speak(`${target.label} selected.`);
      return;
    }

    // File inputs cannot always be opened by speech-recognition callbacks.
    if (/^(?:choose|select|browse for)\s+(?:a\s+)?file$/.test(value)) {
      const fileInput = Array.from(
        document.querySelectorAll<HTMLInputElement>('input[type="file"]')
      ).find(input => !input.disabled);

      if (!fileInput) {
        speak("There is no file upload control on this page.");
        return;
      }

      const uploadLabel = fileInput.closest("label");
      (uploadLabel || fileInput).scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      speak("The upload control is ready. For browser security, click the upload button to open the file picker, then choose your file.");
      return;
    }

    const currentIndex = fields.findIndex(f => f.element === document.activeElement);

    if (["next field", "next input", "move to next field", "go to next field"].includes(value)) {
      if (fields.length === 0) {
        speak("No form fields are available.");
        return;
      }

      const next = fields[(currentIndex + 1 + fields.length) % fields.length];
      dictationRef.current = next;
      focusVoiceField(next);
      speak(`${next.label}. Please say the value now.`);
      return;
    }

    if (["previous field", "previous input", "move to previous field", "go to previous field"].includes(value)) {
      if (fields.length === 0) {
        speak("No form fields are available.");
        return;
      }

      const previous = fields[currentIndex <= 0 ? fields.length - 1 : currentIndex - 1];
      dictationRef.current = previous;
      focusVoiceField(previous);
      speak(`${previous.label}. Please say the value now.`);
      return;
    }

    if (value === "read my answers" || value === "review my answers") {
      speak(fields.map(getSafeFieldReadback).join(". ") || "There are no form answers to read.");
      return;
    }

    if (value === "clear this field" || value === "clear field") {
      const field = fields.find(f => f.element === document.activeElement);
      if (field && setVoiceFieldValue(field, "")) speak(`${field.label} cleared.`);
      else speak("Focus a text field first.");
      return;
    }

    if (/^(submit form|save form|save my profile|submit application|submit my application|publish job|save changes)$/.test(value)) {
      const form = document.activeElement instanceof HTMLElement
        ? document.activeElement.closest("form")
        : null;
      const target = form || document.querySelector("main form, form");
      if (!(target instanceof HTMLFormElement)) {
        speak("I could not find a form to submit.");
        return;
      }
      askConfirmation("submit", () => target.requestSubmit(), "submit this form");
      return;
    }

    // Select registration roles using exact role identifiers.
    if (window.location.pathname === "/register") {
      const roleCommand = value.match(/^(?:select|choose|switch to)\s+(student|employer|employee|university|career adviser|career advisor)$/);

      if (roleCommand) {
        const spokenRole = roleCommand[1];
        const roleValue =
          spokenRole === "employee" ? "employer" :
          spokenRole === "university" || spokenRole === "career adviser" || spokenRole === "career advisor"
            ? "university"
            : spokenRole;

        const roleButton = document.querySelector<HTMLButtonElement>(
          `button[data-voice-role="${roleValue}"]`
        );

        if (!roleButton) {
          speak(`I could not find the ${spokenRole} registration option.`);
          return;
        }

        roleButton.click();
        speak(`${spokenRole} account selected.`);
        return;
      }
    }

    const fill = value.match(/^(?:fill|enter|type|write|focus|select)(?:\s+in|\s+into)?\s+(?:my\s+)?(.+)$/);
    if (fill) {
      const field = findBestMatch(fill[1], fields);
      if (!field) {
        speak(`I could not uniquely identify that field. Available fields: ${fields.map(f => f.label).join(", ")}.`);
        return;
      }
      dictationRef.current = field;
      focusVoiceField(field);
      speak(field.type === "select"
        ? `${field.label}. Available options: ${field.options.join(", ")}. Say the option you want.`
        : `${field.label}. Say the value you want entered.`);
      return;
    }

    // Handle navigation menus using their actual expanded state.
    const menuCommand = value.match(/^(open|show|close|hide)(?: the)? (?:navigation )?menu$/);

    if (menuCommand) {
      const shouldOpen = menuCommand[1] === "open" || menuCommand[1] === "show";

      const matchingMenuToggles = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          'button[aria-expanded][aria-label*="navigation menu" i]'
        )
      ).filter(button =>
        button.getClientRects().length > 0 &&
        window.getComputedStyle(button).visibility !== "hidden" &&
        window.getComputedStyle(button).display !== "none" &&
        button.getAttribute("aria-expanded") === (shouldOpen ? "false" : "true")
      );

      const menuTarget =
        matchingMenuToggles.find(button => button.hasAttribute("aria-controls")) ||
        matchingMenuToggles[0];

      if (!menuTarget) {
        speak(shouldOpen
          ? "I could not find a closed navigation menu."
          : "I could not find an open navigation menu.");
        return;
      }

      menuTarget.focus();
      menuTarget.click();

      speak(shouldOpen ? "Navigation menu opened." : "Navigation menu closed.");
      return;
    }

    const requested = value
      .replace(/^(click|press|activate|open|select|choose)\s+/, "")
      .replace(/^the\s+/, "")
      .replace(/\s+(?:button|link|tab|control|dropdown|menu)$/, "")
      .trim();
    if (requested !== value || value === "open menu" || value === "show menu") {
      const controls = getInteractiveElements();
      const target = findBestMatch(
        value === "open menu" || value === "show menu" ? "open navigation menu" : requested,
        controls
      );

      if (!target) {
        speak("I could not uniquely identify that control. Try its full visible name.");
        return;
      }

      const dangerous = /\b(delete|remove|logout|log out|sign out|withdraw|discard)\b/i.test(target.label);
      const activate = () => {
        target.element.scrollIntoView({ behavior: "smooth", block: "center" });
        target.element.focus();
        target.element.click();
      };

      if (dangerous) askConfirmation("action", activate, target.label);
      else {
        activate();
        setStatus(`${target.label} activated.`);
      }
      return;
    }

    if (value === "read this page" || value === "read page") {
      const main = document.querySelector("main") || document.querySelector("#root");
      speak(main?.textContent || "Page content unavailable.");
      return;
    }

    if (dictationRef.current) {
      const field = dictationRef.current;
      dictationRef.current = null;


      const dictatedValue = field.type === "email"
        ? spoken.trim()
            .replace(/\s+at\s+/gi, "@")
            .replace(/\s+dot\s+/gi, ".")
            .replace(/\s+underscore\s+/gi, "_")
            .replace(/\s+dash\s+/gi, "-")
            .replace(/\s+/g, "")
        : spoken.trim();

      const success = setVoiceFieldValue(field, dictatedValue);
      setStatus(success ? `${field.label} updated.` : `Could not update ${field.label}.`);
      speak(success ? `${field.label} updated.` : "I could not update that field.");
      return;
    }





    // Saying a field label focuses it and prepares it for dictation.
    const directlyRequestedField = findBestMatch(value, fields);

    if (directlyRequestedField) {
      dictationRef.current = directlyRequestedField;
      focusVoiceField(directlyRequestedField);
      speak(`${directlyRequestedField.label}. Please say the value now.`);
      return;
    }

    setStatus(`I heard: "${spoken}". Command not recognised. Say help for examples.`);

  };

  const start = () => {
    if (shouldListen.current) return;

    const voiceWindow = window as RecognitionWindow;
    const Constructor = voiceWindow.SpeechRecognition || voiceWindow.webkitSpeechRecognition;

    if (!Constructor) {
      setStatus("Voice recognition is unavailable. Please use Chrome or Edge.");
      return;
    }

    shouldListen.current = true;
    setListening(true);
    setStatus("Starting microphone. Allow browser microphone access if requested.");

    const createRecognition = () => {
      if (!shouldListen.current) return;

      const recognition = new Constructor();
      recognition.lang = "en-KE";
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = event => {
        if (isSpeakingRef.current || !shouldListen.current) return;
        const result = event.results[event.results.length - 1];
        if (result?.[0]?.transcript) command(result[0].transcript);
      };

      recognition.onerror = event => {
        const error = event?.error || "unknown";
        if (["not-allowed", "service-not-allowed", "audio-capture"].includes(error)) {
          shouldListen.current = false;
    isSpeakingRef.current = false;
    speechSequenceRef.current++;
    window.speechSynthesis.cancel();
          setListening(false);
          setStatus(error === "audio-capture"
            ? "No microphone detected. Check your microphone."
            : "Microphone permission denied. Allow access in browser settings.");
        } else if (!["no-speech", "aborted"].includes(error)) {
          setStatus(`Voice recognition issue: ${error}. Reconnecting.`);
        }
      };

      recognition.onend = () => {
        if (!shouldListen.current || isSpeakingRef.current) return;
        if (retryRef.current) clearTimeout(retryRef.current);
        retryRef.current = setTimeout(() => {
          if (shouldListen.current && !isSpeakingRef.current) createRecognition();
        }, 700);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setStatus("Listening. Say help to hear available commands.");
      } catch {
        retryRef.current = setTimeout(createRecognition, 1200);
      }
    };

    resumeListeningRef.current = createRecognition;

    createRecognition();

    };

  return (
    <div className="voice-control-engine">
      {showButton && (
        <div className="accessibility-control-row">
          <button
            type="button"
            className="accessibility-trigger accessibility-mic-trigger"
            aria-label={listening ? "Stop voice control" : "Start voice control"}
            aria-pressed={listening}
            onClick={listening ? stop : start}
          >
            <span aria-hidden="true">{listening ? "\u23F9\uFE0F" : "\u{1F399}\uFE0F"}</span>
            <span className="accessibility-trigger-label">
              {listening ? "Stop voice" : "Voice control"}
            </span>
          </button>

          <button
            type="button"
            className="accessibility-dismiss"
            aria-label="Hide microphone button"
            title="Hide microphone button"
            onClick={onHideButton}
          >
            {"\u00D7"}
          </button>
        </div>
      )}
      {showButton && (
        <span role="status" aria-live="polite" className="accessibility-message">
          {status}
        </span>
      )}
    </div>
  );
}
