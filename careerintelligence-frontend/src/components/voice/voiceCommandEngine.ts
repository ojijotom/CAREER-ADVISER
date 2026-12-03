export interface VoiceField {
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  label: string;
  type: string;
  required: boolean;
  options: string[];
}

export interface VoiceTarget {
  element: HTMLElement;
  label: string;
}

const FIELD_SELECTOR = [
  "input:not([type='hidden'])",
  "textarea",
  "select"
].join(",");

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "[role='button']",
  "[role='menuitem']",
  "[role='tab']",
  "[role='combobox']",
  "[role='option']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='treeitem']",
  "[role='gridcell']",
  "[aria-haspopup]",
  "input[type='submit']",
  "input[type='reset']",
  "input[type='button']",
  "input[type='image']",
  "summary",
  "input[type='checkbox']",
  "input[type='radio']",
  "[role='checkbox']",
  "[role='radio']",
  "[role='switch']"
].join(",");

export function isVisible(element: HTMLElement): boolean {
  const style = window.getComputedStyle(element);

  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    element.getClientRects().length > 0 &&
    !element.closest("[hidden], [aria-hidden='true']")
  );
}

export function isVoiceControlAvailable(element: HTMLElement): boolean {
  if (!isVisible(element)) return false;

  // Exclude controls inside inert or ARIA-disabled containers.
  if (element.closest("[inert], [aria-disabled='true']")) return false;

  // Respect native disabled states, including disabled fieldsets.
  if (element.matches(":disabled")) return false;

  if (
    (element instanceof HTMLInputElement ||
      element instanceof HTMLTextAreaElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLButtonElement) &&
    (element.disabled || ("readOnly" in element && element.readOnly))
  ) {
    return false;
  }

  return true;
}
export function getAccessibleName(element: HTMLElement): string {
  const ariaLabel = element.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = element.getAttribute("aria-labelledby");

  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map(id => document.getElementById(id)?.textContent?.trim() || "")
      .filter(Boolean)
      .join(" ");

    if (text) return text;
  }

  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  ) {
    const wrappingLabel = element.closest("label");

    if (wrappingLabel?.textContent?.trim()) {
      return wrappingLabel.textContent.trim();
    }

    if (element.id) {
      const label = document.querySelector(
        `label[for="${CSS.escape(element.id)}"]`
      );

      if (label?.textContent?.trim()) {
        return label.textContent.trim();
      }
    }

    return (
      element.getAttribute("placeholder") ||
      element.getAttribute("title") ||
      element.getAttribute("name") ||
      element.id ||
      ""
    ).trim();
  }

  const descriptiveAttributes = [
    "title",
    "aria-description",
    "data-tooltip",
    "data-tip"
  ];

  for (const attribute of descriptiveAttributes) {
    const value = element.getAttribute(attribute)?.trim();
    if (value) return value;
  }

  const svgTitle = element.querySelector("svg title")?.textContent?.trim();
  if (svgTitle) return svgTitle;

  const imageAlt = element.querySelector("img[alt]")?.getAttribute("alt")?.trim();
  if (imageAlt) return imageAlt;

  const text = element.textContent?.trim();
  if (text) return text.replace(/\s+/g, " ");

  return (
    element.getAttribute("alt") ||
    element.getAttribute("value") ||
    element.getAttribute("name") ||
    element.id ||
    ""
  ).trim();
}
export function getFormFields(): VoiceField[] {
  return Array.from(
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      FIELD_SELECTOR
    )
  )
    .filter(element => {
      if (!isVoiceControlAvailable(element)) return false;
      if (element.disabled) return false;
  if (!(element instanceof HTMLSelectElement) && element.readOnly) return false;

      if (
        element instanceof HTMLInputElement &&
        ["password", "hidden", "submit", "reset", "button", "image", "checkbox", "radio", "file"].includes(
          element.type
        )
      ) {
        return false;
      }

      return true;
    })
    .map(element => ({
      element,
      label: getAccessibleName(element) || "Unnamed field",
      type:
        element instanceof HTMLInputElement
          ? element.type
          : element instanceof HTMLSelectElement
            ? "select"
            : "textarea",
      required: element.required,
      options:
        element instanceof HTMLSelectElement
          ? Array.from(element.options)
              .filter(option => !option.disabled)
              .map(option => option.text.trim())
              .filter(Boolean)
          : []
    }));
}

export function getInteractiveElements(): VoiceTarget[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>(INTERACTIVE_SELECTOR)
  )
    .filter(element => {
      if (!isVoiceControlAvailable(element)) return false;

      if (
        element instanceof HTMLButtonElement ||
        element instanceof HTMLInputElement
      ) {
        return !element.disabled;
      }

      return element.getAttribute("aria-disabled") !== "true";
    })
    .map(element => ({
      element,
      label: getAccessibleName(element)
    }))
    .filter(target => target.label.length > 0);
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function findBestMatch<T extends { label: string }>(
  query: string,
  targets: T[]
): T | null {
  const normalizedQuery = normalize(query);

  if (!normalizedQuery || targets.length === 0) return null;

  const normalizedTargets = targets
    .map(target => ({
      target,
      label: normalize(target.label)
    }))
    .filter(item => item.label.length > 0);

  const exactMatches = normalizedTargets.filter(
    item => item.label === normalizedQuery
  );

  if (exactMatches.length === 1) return exactMatches[0].target;
  if (exactMatches.length > 1) return null;

  const phraseMatches = normalizedTargets.filter(
    item => item.label.includes(normalizedQuery)
  );

  if (phraseMatches.length === 1) return phraseMatches[0].target;
  if (phraseMatches.length > 1) return null;

  const queryWords = [...new Set(normalizedQuery.split(" "))];

  const wordMatches = normalizedTargets.filter(item => {
    const labelWords = new Set(item.label.split(" "));
    return queryWords.every(word => labelWords.has(word));
  });

  return wordMatches.length === 1 ? wordMatches[0].target : null;
}
export function focusVoiceField(field: VoiceField): void {
  field.element.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  field.element.focus();
}

export function setVoiceFieldValue(
  field: VoiceField,
  value: string
): boolean {
  const element = field.element;

  if (element.disabled) return false;
  if (!(element instanceof HTMLSelectElement) && element.readOnly) return false;

  if (element instanceof HTMLSelectElement) {
    const option = Array.from(element.options).find(item => {
      return (
        !item.disabled &&
        (
          normalize(item.text) === normalize(value) ||
          normalize(item.value) === normalize(value)
        )
      );
    });

    if (!option) return false;

    const previousValue = element.value;
    element.value = option.value;

    if (element.value !== option.value) {
      element.value = previousValue;
      return false;
    }

    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));

    return true;
  }

  if (
    element instanceof HTMLInputElement &&
    ["checkbox", "radio", "file", "submit", "reset", "button", "image"].includes(element.type)
  ) {
    return false;
  }

  const prototype =
    element instanceof HTMLInputElement
      ? HTMLInputElement.prototype
      : HTMLTextAreaElement.prototype;

  const setter = Object.getOwnPropertyDescriptor(
    prototype,
    "value"
  )?.set;

  if (!setter) return false;

  const previousValue = element.value;
  const cleanedValue = value.trim();

  // Do not silently accept malformed values for browser-specific input types.
  if (
    element instanceof HTMLInputElement &&
    cleanedValue &&
    ["number", "date", "time", "datetime-local", "month", "week"].includes(element.type)
  ) {
    setter.call(element, cleanedValue);

    if (!element.value) {
      setter.call(element, previousValue);
      return false;
    }
  } else {
    setter.call(element, value);
  }

  // Check native constraints without preventing users from clearing a field.
  if (element.value && !element.validity.valid) {
    setter.call(element, previousValue);
    return false;
  }

  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));

  return true;
}

export function activateVoiceTarget(target: VoiceTarget): void {
  target.element.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  target.element.focus();
  target.element.click();
}

export function getSafeFieldReadback(field: VoiceField): string {
  const element = field.element;

  if (
    element instanceof HTMLInputElement &&
    ["password", "file"].includes(element.type)
  ) {
    return `${field.label}: value not read aloud`;
  }

  if (element instanceof HTMLSelectElement) {
    const selected = element.selectedOptions[0]?.text || "not selected";
    return `${field.label}: ${selected}`;
  }

  const value = element.value.trim();

  return `${field.label}: ${value || "empty"}`;
}
