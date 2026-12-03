export function applyPreferredVoice(utterance: SpeechSynthesisUtterance): void {
  const voices = window.speechSynthesis.getVoices();
  const englishVoices = voices.filter(voice => /^en([_-]|$)/i.test(voice.lang));

  const femaleHints =
    /\b(zira|aria|jenny|sonia|susan|heera|libby|sara|ava|emma|olivia|karen|samantha|victoria|moira|tessa|hazel|female)\b/i;

  const preferred =
    englishVoices.find(voice => /^en-KE\b/i.test(voice.lang) && femaleHints.test(voice.name)) ||
    englishVoices.find(voice => femaleHints.test(voice.name)) ||
    englishVoices.find(voice => /^en-GB\b/i.test(voice.lang)) ||
    englishVoices.find(voice => /^en-US\b/i.test(voice.lang)) ||
    englishVoices[0];

  if (preferred) {
    utterance.voice = preferred;
    utterance.lang = preferred.lang;
  } else {
    utterance.lang = "en-KE";
  }
}
