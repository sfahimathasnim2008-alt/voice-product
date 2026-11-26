/* Voice reporting controls for the OoruVoice report page. */
(function () {
  "use strict";

  const LANGUAGE_LABELS = {
    "en-IN": "English",
    "hi-IN": "हिन्दी",
    "ta-IN": "தமிழ்"
  };

  document.addEventListener("DOMContentLoaded", function () {
    const startButton = document.getElementById("start-recording");
    const stopButton = document.getElementById("stop-recording");
    const retryButton = document.getElementById("retry-recording");
    const status = document.getElementById("speech-status");
    const liveTranscription = document.getElementById("live-transcription");
    const reportText = document.getElementById("report-text");
    const reportForm = document.getElementById("report-form");
    const saveError = document.getElementById("save-error");
    const languageBadge = document.getElementById("selected-language");
    const language = window.OoruVoice ? window.OoruVoice.getSelectedLanguage() : null;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    let recognition = null;
    let isListening = false;
    let manualEdit = false;
    let stopWasRequested = false;

    if (language && LANGUAGE_LABELS[language.code]) {
      languageBadge.textContent = language.label || LANGUAGE_LABELS[language.code];
    }

    const savedDraft = window.OoruVoice ? window.OoruVoice.getDraftReport() : null;
    if (savedDraft && typeof savedDraft.transcript === "string") {
      reportText.value = savedDraft.transcript;
      liveTranscription.value = savedDraft.transcript;
      manualEdit = true;
    }

    function setStatus(message, state) {
      status.textContent = message;
      status.dataset.state = state || "info";
    }

    function focusTypingFallback() {
      reportText.focus();
      reportText.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function setListening(listening) {
      isListening = listening;
      startButton.disabled = listening || !Recognition || !language;
      stopButton.disabled = !listening;
      retryButton.disabled = !Recognition || !language;
      startButton.classList.toggle("is-listening", listening);
    }

    function showSpeechError(errorCode) {
      setListening(false);
      const messages = {
        "not-allowed": "Microphone permission was not granted. You can type your report below.",
        "service-not-allowed": "Speech recognition is blocked by the browser. You can type your report below.",
        "no-speech": "No speech was heard. Try again or type your report below.",
        "network": "Speech recognition had a network problem. Try again or type your report below.",
        "audio-capture": "No microphone was found. You can type your report below.",
        "language-not-supported": "Speech recognition does not support this language here. You can type your report below."
      };
      setStatus(messages[errorCode] || "Voice input stopped. You can try again or type your report below.", "error");
      focusTypingFallback();
    }

    function createRecognition() {
      if (!Recognition || !language || !LANGUAGE_LABELS[language.code]) return null;

      try {
        const speech = new Recognition();
        speech.lang = language.code;
        speech.continuous = true;
        speech.interimResults = true;

        speech.onstart = function () {
          stopWasRequested = false;
          setListening(true);
          setStatus("Listening…", "listening");
        };

        speech.onresult = function (event) {
          let finalText = "";
          let interimText = "";

          for (let index = 0; index < event.results.length; index += 1) {
            const result = event.results[index];
            if (result.isFinal) finalText += result[0].transcript + " ";
            else interimText += result[0].transcript + " ";
          }

          const heardText = (finalText + interimText).trim();
          liveTranscription.value = heardText;
          if (!manualEdit) reportText.value = heardText;
        };

        speech.onerror = function (event) {
          showSpeechError(event.error || "unknown");
        };

        speech.onend = function () {
          setListening(false);
          if (stopWasRequested) setStatus("Stopped. You can review or edit your report below.", "stopped");
          else if (status.dataset.state === "listening") setStatus("Stopped. You can start again or type your report below.", "stopped");
        };

        return speech;
      } catch (error) {
        return null;
      }
    }

    function startListening(clearPreviousSpeech) {
      if (!language) {
        setStatus("Choose a language before using voice input. You can still type below.", "error");
        focusTypingFallback();
        return;
      }

      if (!Recognition) {
        setStatus("Voice is not available in this browser. You can type your report below.", "error");
        focusTypingFallback();
        return;
      }

      if (clearPreviousSpeech) {
        liveTranscription.value = "";
        if (!manualEdit) reportText.value = "";
      }

      recognition = createRecognition();
      if (!recognition) {
        setStatus("Voice could not start in this browser. You can type your report below.", "error");
        focusTypingFallback();
        return;
      }

      try {
        recognition.start();
        setStatus("Starting microphone…", "info");
      } catch (error) {
        setListening(false);
        setStatus("Voice could not start. Try again or type your report below.", "error");
        focusTypingFallback();
      }
    }

    if (!language) {
      setStatus("Choose a language before using voice input. You can still type below.", "error");
      startButton.disabled = true;
      retryButton.disabled = true;
    } else if (!Recognition) {
      setStatus("Voice is not available in this browser. You can type your report below.", "error");
      startButton.disabled = true;
      retryButton.disabled = true;
      focusTypingFallback();
    }

    startButton.addEventListener("click", function () {
      startListening(false);
    });

    stopButton.addEventListener("click", function () {
      if (!recognition || !isListening) return;
      stopWasRequested = true;
      setListening(false);
      setStatus("Stopped. You can review or edit your report below.", "stopped");
      recognition.stop();
    });

    retryButton.addEventListener("click", function () {
      if (recognition && isListening) recognition.stop();
      startListening(true);
    });

    reportText.addEventListener("input", function () {
      manualEdit = true;
      saveError.hidden = true;
    });

    reportForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const transcript = reportText.value.trim() || liveTranscription.value.trim();
      if (!transcript) {
        reportText.focus();
        return;
      }

      const existingDraft = window.OoruVoice ? window.OoruVoice.getDraftReport() || {} : {};
      const didSave = window.OoruVoice && window.OoruVoice.saveDraftReport({
        ...existingDraft,
        transcript: transcript
      });

      if (!didSave) {
        saveError.hidden = false;
        return;
      }

      window.location.href = "review.html";
    });
  });
})();
