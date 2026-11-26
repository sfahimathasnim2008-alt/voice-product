/* Shared browser storage helpers for OoruVoice pages. */
(function () {
  "use strict";

  const LANGUAGE_KEY = "ooruVoice.selectedLanguage";
  const DRAFT_KEY = "ooruVoice.draftReport";
  const ALLOWED_LANGUAGES = ["en-IN", "hi-IN", "ta-IN"];

  function saveSelectedLanguage(code, label) {
    if (!ALLOWED_LANGUAGES.includes(code) || typeof label !== "string" || !label.trim()) {
      return false;
    }

    try {
      localStorage.setItem(LANGUAGE_KEY, JSON.stringify({ code: code, label: label.trim() }));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getSelectedLanguage() {
    try {
      const savedLanguage = localStorage.getItem(LANGUAGE_KEY);
      if (!savedLanguage) return null;

      const language = JSON.parse(savedLanguage);
      if (!language || !ALLOWED_LANGUAGES.includes(language.code) || typeof language.label !== "string") {
        return null;
      }
      return language;
    } catch (error) {
      return null;
    }
  }

  function saveDraftReport(draft) {
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) return false;

    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getDraftReport() {
    try {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (!savedDraft) return null;

      const draft = JSON.parse(savedDraft);
      return draft && typeof draft === "object" && !Array.isArray(draft) ? draft : null;
    } catch (error) {
      return null;
    }
  }

  function clearDraftReport() {
    try {
      localStorage.removeItem(DRAFT_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  function selectLanguageAndContinue(code, label) {
    if (!saveSelectedLanguage(code, label)) return false;
    window.location.href = "report.html";
    return true;
  }

  window.OoruVoice = {
    saveSelectedLanguage: saveSelectedLanguage,
    getSelectedLanguage: getSelectedLanguage,
    saveDraftReport: saveDraftReport,
    getDraftReport: getDraftReport,
    clearDraftReport: clearDraftReport,
    selectLanguageAndContinue: selectLanguageAndContinue
  };

  document.addEventListener("DOMContentLoaded", function () {
    const languageCards = document.querySelectorAll("[data-language-code]");
    const errorMessage = document.getElementById("language-error");

    languageCards.forEach(function (card) {
      card.addEventListener("click", function () {
        const didContinue = selectLanguageAndContinue(
          card.dataset.languageCode,
          card.dataset.languageLabel
        );

        if (!didContinue && errorMessage) errorMessage.hidden = false;
      });
    });
  });
})();
