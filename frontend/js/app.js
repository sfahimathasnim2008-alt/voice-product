/* Apply the saved or system theme before the shared stylesheet is loaded. */
(function () {
  "use strict";

  const THEME_KEY = "ooruvoice_theme";
  const validTheme = function (value) { return value === "light" || value === "dark"; };
  let savedTheme = "";
  try {
    savedTheme = localStorage.getItem(THEME_KEY) || "";
  } catch (error) {
    savedTheme = "";
  }

  const systemPrefersDark = typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = validTheme(savedTheme) ? savedTheme : (systemPrefersDark ? "dark" : "light");

  function applyTheme(theme, persist) {
    if (!validTheme(theme)) return;
    document.documentElement.setAttribute("data-theme", theme);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#111a1d" : "#123b43");
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        // The current page still changes theme if browser storage is unavailable.
      }
    }
    updateThemeButtons(theme);
  }

  function updateThemeButtons(theme) {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (toggleBtn) {
      const isDark = theme === "dark";
      const label = toggleBtn.querySelector("[data-theme-label]");
      const moonIcon = toggleBtn.querySelector(".theme-icon-moon");
      const sunIcon = toggleBtn.querySelector(".theme-icon-sun");
      toggleBtn.setAttribute("aria-pressed", String(isDark));
      if (label) label.textContent = isDark ? "Light" : "Dark";
      if (moonIcon) moonIcon.hidden = isDark;
      if (sunIcon) sunIcon.hidden = !isDark;
    });
  }

  window.OoruVoiceTheme = {
    getTheme: function () { return document.documentElement.getAttribute("data-theme") || "light"; },
    setTheme: function (theme) { applyTheme(theme, true); }
  };

  applyTheme(initialTheme, false);
  document.addEventListener("DOMContentLoaded", function () {
    updateThemeButtons(document.documentElement.getAttribute("data-theme") || initialTheme);
    document.querySelectorAll("[data-theme-toggle]").forEach(function (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const nextTheme = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        applyTheme(nextTheme, true);
      });
    });
  });

  window.addEventListener("storage", function (event) {
    if (event.key !== THEME_KEY) return;
    const nextTheme = validTheme(event.newValue) ? event.newValue : (systemPrefersDark ? "dark" : "light");
    applyTheme(nextTheme, false);
  });

  // Shared, keyboard-free voice navigation mounted on every page that loads app.js.
  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("ooruvoice-global-voice")) return;
    const onPagesRoute = /\/pages\//i.test(window.location.pathname);
    const pagePrefix = onPagesRoute ? "" : "pages/";
    const bar = document.createElement("aside");
    bar.id = "ooruvoice-global-voice";
    bar.setAttribute("aria-label", "Voice assistant");
    bar.style.cssText = "position:fixed;z-index:10000;left:50%;bottom:14px;transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);padding:10px 14px;border-radius:999px;background:#123b43;color:#fff;box-shadow:0 8px 28px #0004;font:600 14px/1.35 system-ui,sans-serif";
    const button = document.createElement("button");
    button.type = "button"; button.textContent = "🎙 Say a command";
    button.setAttribute("aria-label", "Start voice assistant");
    button.style.cssText = "border:0;border-radius:999px;background:#f1c75b;color:#182b2e;padding:10px 15px;font:700 14px system-ui;cursor:pointer;white-space:nowrap";
    const hint = document.createElement("span");
    hint.textContent = "Report issue · Check status · Dashboard · Dark mode";
    hint.setAttribute("role", "status"); hint.setAttribute("aria-live", "polite");
    bar.append(button, hint); document.body.appendChild(bar);

    function say(message, onEnd) {
      hint.textContent = message;
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { if (onEnd) onEnd(); return; }
      window.speechSynthesis.cancel();
      const speech = new SpeechSynthesisUtterance(message); speech.lang = "en-IN"; if (onEnd) speech.onend = onEnd; window.speechSynthesis.speak(speech);
    }
    function startDemo() {
      const demoButton = document.getElementById("judge-demo-login");
      if (demoButton) { demoButton.click(); return; }
      if (window.OoruVoice && window.OoruVoice.saveUser) {
        window.OoruVoice.saveUser({ name: "Demo Commuter", contact: "9876543210", mobile: "9876543210", area: "Bengaluru / Chennai", email: "judge@ooruvoice.demo", accountId: "demo-commuter", isGuest: true });
      }
      window.location.href = pagePrefix + "dashboard.html";
    }
    function navigate(target, message) {
      let navigated = false;
      const go = function () { if (navigated) return; navigated = true; window.location.href = pagePrefix + target; };
      say(message, go);
      window.setTimeout(go, 3000);
    }
    button.addEventListener("click", function () {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Recognition) { say("Voice recognition is not available in this browser."); return; }
      const recognition = new Recognition(); recognition.lang = "en-IN"; recognition.continuous = false; recognition.interimResults = false;
      button.textContent = "Listening…"; hint.textContent = "Say: Report issue, Check status, Open dashboard, or Dark mode.";
      recognition.onresult = function (event) {
        const command = String(event.results[0][0].transcript || "").toLowerCase();
        button.textContent = "🎙 Say a command";
        if (/\b(start demo|guest login|demo login|judge demo)\b/.test(command)) say("Starting the guest demo.", startDemo);
        else if (/\b(dark mode|turn dark|enable dark)\b/.test(command)) { window.OoruVoiceTheme.setTheme("dark"); say("Dark mode is on."); }
        else if (/\b(light mode|turn light|enable light)\b/.test(command)) { window.OoruVoiceTheme.setTheme("light"); say("Light mode is on."); }
        else if (/\b(track report|check status|status)\b/.test(command)) navigate("tracking.html", "Opening report tracking.");
        else if (/\b(open dashboard|dashboard)\b/.test(command)) navigate("dashboard.html", "Opening the dashboard.");
        else if (/\b(report issue|new report|start report)\b/.test(command)) {
          const languages = { english: ["en-IN", "English"], hindi: ["hi-IN", "हिन्दी"], tamil: ["ta-IN", "தமிழ்"], kannada: ["kn-IN", "ಕನ್ನಡ"], telugu: ["te-IN", "తెలుగు"], malayalam: ["ml-IN", "മലയാളം"] };
          const selected = Object.keys(languages).find(function (name) { return command.includes(name); });
          const saved = window.OoruVoice && window.OoruVoice.getSelectedLanguage ? window.OoruVoice.getSelectedLanguage() : null;
          const language = selected ? languages[selected] : saved ? [saved.code, saved.label] : ["en-IN", "English"];
          if (window.OoruVoice && window.OoruVoice.saveSelectedLanguage) window.OoruVoice.saveSelectedLanguage(language[0], language[1]);
          navigate("report.html", "Opening a new report in " + language[1] + ".");
        } else if (/read neighborhood alerts|neighborhood alerts/.test(command)) navigate("dashboard.html", "Opening neighborhood alerts.");
        else say("I didn't catch that. Say report issue, check status, open dashboard, or dark mode.");
      };
      recognition.onerror = function () { button.textContent = "🎙 Say a command"; say("I couldn't hear that command. Please try again."); };
      recognition.onend = function () { button.textContent = "🎙 Say a command"; };
      try { recognition.start(); } catch (error) { button.textContent = "🎙 Say a command"; say("Voice input could not start. Try again."); }
    });
  });
})();

const API_BASE_URL = "http://127.0.0.1:8000";
const OFFICIAL_PORTAL_URL = "https://erp.chennaicorporation.gov.in/pgr/";

/* Shared browser storage helpers for OoruVoice pages. */
(function () {
  "use strict";

  const LANGUAGE_KEY = "ooruVoice.selectedLanguage";
  const DRAFT_KEY = "ooruVoice.draftReport";
  const ALLOWED_LANGUAGES = ["en-IN", "hi-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "mr-IN", "bn-IN"];

  async function prepareOfficialPortalRelay(report) {
    if (!report || !report.id) throw new Error("A saved OoruVoice report ID is required.");

    // This creates a clearly marked local simulation reference. It does not contact a government portal.
    // Once an authorized backend endpoint is connected, replace the simulation below with:
    // return fetch(`${API_BASE_URL}/api/reports/${encodeURIComponent(report.id)}/escalate`, {
    //   method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(report)
    // });
    return {
      referenceId: "GCC-SIM-" + new Date().getFullYear() + "-" + String(Math.floor(Math.random() * 10000)).padStart(4, "0"),
      status: "Forwarded to Official Civic Portal (Prototype Relay)",
      simulated: true,
      createdAt: new Date().toISOString()
    };
  }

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
    selectLanguageAndContinue: selectLanguageAndContinue,
    officialPortalUrl: OFFICIAL_PORTAL_URL,
    prepareOfficialPortalRelay: prepareOfficialPortalRelay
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

/* Offline demo account creation, OTP screens, and password sign-in. */
(function () {
  "use strict";

  const ACCOUNTS_KEY = "ooruvoice_accounts";
  const CURRENT_USER_KEY = "ooruvoice_current_user";
  const OTP_LIFETIME_MS = 10 * 60 * 1000;

  document.addEventListener("DOMContentLoaded", function () {
    const loginForm = document.getElementById("existing-login-form");
    if (!loginForm) return;

    const judgeDemoButton = document.getElementById("judge-demo-login");
    if (judgeDemoButton) judgeDemoButton.addEventListener("click", function () {
      const profile = { name: "Demo Commuter", contact: "9876543210", mobile: "9876543210", area: "Bengaluru / Chennai", email: "judge@ooruvoice.demo", accountId: "demo-commuter", isGuest: true };
      if (window.OoruVoice && window.OoruVoice.saveUser(profile)) window.location.href = "pages/dashboard.html";
    });

    document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
      const input = document.getElementById(button.dataset.passwordToggle);
      const openEye = button.querySelector(".password-eye-open");
      const closedEye = button.querySelector(".password-eye-off");
      if (!input || !openEye || !closedEye) return;

      button.addEventListener("click", function () {
        const showingPassword = input.type === "password";
        input.type = showingPassword ? "text" : "password";
        button.setAttribute("aria-pressed", String(showingPassword));
        button.setAttribute("aria-label", showingPassword ? "Hide password" : "Show password");
        openEye.hidden = showingPassword;
        closedEye.hidden = !showingPassword;
      });
    });

    const tabs = Array.from(document.querySelectorAll("[data-auth-tab]"));
    const views = {
      login: document.getElementById("login-view"),
      signup: document.getElementById("signup-view"),
      forgot: document.getElementById("forgot-view")
    };
    let signupDraft = null;
    let signupOtp = "";
    let signupOtpExpires = 0;
    let forgotAccountId = "";
    let forgotOtp = "";
    let forgotOtpExpires = 0;
    const validateLoginMobile = attachPhoneInput("login-identifier", "login-mobile-error", true);
    const validateSignupMobile = attachPhoneInput("signup-mobile", "signup-mobile-error", false);
    const validateForgotMobile = attachPhoneInput("forgot-identifier", "forgot-mobile-error", true);

    function readAccounts() {
      try {
        const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]");
        return Array.isArray(accounts) ? accounts : [];
      } catch (error) { return []; }
    }

    function writeAccounts(accounts) {
      try {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
        return true;
      } catch (error) { return false; }
    }

    function setMessage(id, message) {
      const output = document.getElementById(id);
      if (!output) return;
      output.textContent = message;
      output.hidden = !message;
    }

    function openView(name) {
      Object.keys(views).forEach(function (key) {
        views[key].hidden = key !== name;
      });
      tabs.forEach(function (tab) {
        const active = tab.dataset.authTab === name;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      setMessage("login-error", "");
      setMessage("signup-error", "");
      setMessage("forgot-error", "");
    }

    function normalizedEmail(value) { return String(value || "").trim().toLowerCase(); }
    function normalizedPhone(value) {
      let digits = String(value || "").replace(/\D/g, "");
      if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
      return digits;
    }
    function validPhone(value) {
      return /^[\d\s()+.-]+$/.test(String(value || "")) && /^[6-9]\d{9}$/.test(normalizedPhone(value));
    }
    function attachPhoneInput(inputId, errorId, allowEmail) {
      const input = document.getElementById(inputId);
      const error = document.getElementById(errorId);
      if (!input || !error) return null;
      function validate() {
        const value = input.value.trim();
        if (!value || (allowEmail && /[A-Za-z@]/.test(value))) {
          error.hidden = true;
          error.textContent = "";
          return true;
        }
        const valid = validPhone(value);
        error.textContent = valid ? "" : "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.";
        error.hidden = valid;
        return valid;
      }
      input.addEventListener("input", function () {
        const value = input.value;
        if (!allowEmail || (/^[+\d]/.test(value) && !/[A-Za-z@]/.test(value))) {
          let digits = value.replace(/\D/g, "");
          if (digits.startsWith("91") && digits.length > 10) digits = digits.slice(2);
          input.value = digits.slice(0, 10);
        }
        validate();
      });
      input.addEventListener("blur", validate);
      return validate;
    }
    function validEmail(value) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim()); }
    function newOtp() { return String(100000 + Math.floor(Math.random() * 900000)); }

    function makePasswordSalt() {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes).map(function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
    }

    async function hashPassword(password, salt) {
      if (!window.crypto || !window.crypto.subtle || !window.TextEncoder) {
        throw new Error("Secure password hashing needs a modern browser on localhost or HTTPS.");
      }
      const bytes = new TextEncoder().encode(salt + ":" + password);
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest)).map(function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("");
    }

    function setDemoOtp(bannerId, code) {
      const banner = document.getElementById(bannerId);
      banner.textContent = "Demo OTP: " + code + " — shown for local testing; no SMS or email is sent.";
      banner.hidden = false;
    }

    function findDuplicateAccount(email, mobile, accounts) {
      return accounts.find(function (account) {
        return normalizedEmail(account.email) === normalizedEmail(email)
          || normalizedPhone(account.mobile) === normalizedPhone(mobile);
      });
    }

    function accountToCurrentUser(account) {
      return {
        name: account.fullName,
        contact: account.email,
        email: account.email,
        mobile: account.mobile,
        area: account.ward || "",
        accountId: account.id,
        isGuest: false
      };
    }

    function signInAccount(account) {
      if (!window.OoruVoice || !window.OoruVoice.saveUser(accountToCurrentUser(account))) return false;
      return true;
    }

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () { openView(tab.dataset.authTab); });
    });
    document.getElementById("forgot-password-link").addEventListener("click", function (event) {
      event.preventDefault();
      openView("forgot");
    });
    document.querySelectorAll("[data-return-login]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        openView("login");
      });
    });

    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const identifier = document.getElementById("login-identifier").value.trim();
      const password = document.getElementById("login-password").value;
      if (!identifier.includes("@") && !validPhone(identifier)) {
        const error = document.getElementById("login-mobile-error");
        if (error) { error.textContent = "Enter a valid email address or a 10-digit Indian mobile number starting with 6, 7, 8, or 9."; error.hidden = false; }
        document.getElementById("login-identifier").focus();
        return;
      }
      const account = readAccounts().find(function (item) {
        return normalizedEmail(item.email) === normalizedEmail(identifier)
          || (validPhone(identifier) && normalizedPhone(item.mobile) === normalizedPhone(identifier));
      });
      if (!account) {
        setMessage("login-error", "We couldn’t find a local account with that email or mobile number. Create an account first.");
        return;
      }
      try {
        const passwordHash = await hashPassword(password, account.passwordSalt);
        if (passwordHash !== account.passwordHash) {
          setMessage("login-error", "That password doesn’t match this local demo account.");
          return;
        }
        if (!signInAccount(account)) {
          setMessage("login-error", "This browser couldn’t save your session. Please try again.");
          return;
        }
        window.location.href = "pages/dashboard.html";
      } catch (error) {
        setMessage("login-error", error.message || "Sign-in could not be completed in this browser.");
      }
    });

    document.getElementById("signup-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const fullName = document.getElementById("signup-name").value.trim();
      const mobile = document.getElementById("signup-mobile").value.trim();
      const email = document.getElementById("signup-email").value.trim();
      const password = document.getElementById("signup-password").value;
      const ward = document.getElementById("signup-ward").value.trim();

      if (!validPhone(mobile)) {
        if (validateSignupMobile) validateSignupMobile();
        setMessage("signup-error", "Check the mobile number highlighted above.");
        document.getElementById("signup-mobile").focus();
        return;
      }
      const accounts = readAccounts();
      if (findDuplicateAccount(email, mobile, accounts)) {
        setMessage("signup-error", "You already have an account with this email/number. Please switch to Existing User Login.");
        return;
      }

      signupDraft = { fullName: fullName, mobile: normalizedPhone(mobile), email: email, password: password, ward: ward };
      signupOtp = newOtp();
      signupOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("signup-demo-otp", signupOtp);
      document.getElementById("signup-form").hidden = true;
      document.getElementById("signup-otp-step").hidden = false;
      setMessage("signup-error", "");
      document.getElementById("signup-otp").focus();
    });

    document.getElementById("signup-resend-otp").addEventListener("click", function () {
      if (!signupDraft) return;
      signupOtp = newOtp();
      signupOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("signup-demo-otp", signupOtp);
      setMessage("signup-error", "A new demo code is ready.");
    });

    document.getElementById("signup-verify-form").addEventListener("submit", async function (event) {
      event.preventDefault();
      const entered = document.getElementById("signup-otp").value.trim();
      if (!signupDraft || Date.now() > signupOtpExpires || entered !== signupOtp) {
        setMessage("signup-error", Date.now() > signupOtpExpires ? "That demo code expired. Resend a new code." : "That code doesn’t match. Check the demo OTP and try again.");
        return;
      }
      const accounts = readAccounts();
      if (findDuplicateAccount(signupDraft.email, signupDraft.mobile, accounts)) {
        setMessage("signup-error", "You already have an account with this email/number. Please switch to Existing User Login.");
        return;
      }
      try {
        const account = {
          id: "acct-" + Date.now().toString(36) + "-" + newOtp(),
          fullName: signupDraft.fullName,
          mobile: signupDraft.mobile,
          email: signupDraft.email,
          ward: signupDraft.ward,
          passwordSalt: makePasswordSalt(),
          createdAt: new Date().toISOString()
        };
        account.passwordHash = await hashPassword(signupDraft.password, account.passwordSalt);
        if (!writeAccounts(accounts.concat(account))) {
          setMessage("signup-error", "This browser couldn’t save the demo account. Please try again.");
          return;
        }
        if (!signInAccount(account)) {
          setMessage("signup-error", "The account was saved, but this browser couldn’t start the session. Try Existing User Login.");
          return;
        }
        window.location.href = "pages/dashboard.html";
      } catch (error) {
        setMessage("signup-error", error.message || "Account creation could not be completed in this browser.");
      }
    });

    document.getElementById("forgot-send-form").addEventListener("submit", function (event) {
      event.preventDefault();
      const identifier = document.getElementById("forgot-identifier").value.trim();
      if (!identifier.includes("@") && !validPhone(identifier)) {
        const error = document.getElementById("forgot-mobile-error");
        if (error) { error.textContent = "Enter a valid email address or a 10-digit Indian mobile number starting with 6, 7, 8, or 9."; error.hidden = false; }
        document.getElementById("forgot-identifier").focus();
        return;
      }
      const account = readAccounts().find(function (item) {
        return normalizedEmail(item.email) === normalizedEmail(identifier)
          || (validPhone(identifier) && normalizedPhone(item.mobile) === normalizedPhone(identifier));
      });
      if (!account) {
        setMessage("forgot-error", "No local account matched that email or mobile number.");
        return;
      }
      forgotAccountId = account.id;
      forgotOtp = newOtp();
      forgotOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("forgot-demo-otp", forgotOtp);
      document.getElementById("forgot-send-form").hidden = true;
      document.getElementById("forgot-reset-form").hidden = false;
      document.getElementById("reset-password").focus();
      setMessage("forgot-error", "");
    });

    document.getElementById("forgot-resend-otp").addEventListener("click", function () {
      if (!forgotAccountId) return;
      forgotOtp = newOtp();
      forgotOtpExpires = Date.now() + OTP_LIFETIME_MS;
      setDemoOtp("forgot-demo-otp", forgotOtp);
      setMessage("forgot-error", "A new demo code is ready.");
    });

    document.getElementById("forgot-reset-form-inner").addEventListener("submit", async function (event) {
      event.preventDefault();
      const entered = document.getElementById("forgot-otp").value.trim();
      if (!forgotAccountId || Date.now() > forgotOtpExpires || entered !== forgotOtp) {
        setMessage("forgot-error", Date.now() > forgotOtpExpires ? "That demo code expired. Resend a new code." : "That code doesn’t match. Check the demo OTP and try again.");
        return;
      }
      const accounts = readAccounts();
      const index = accounts.findIndex(function (item) { return item.id === forgotAccountId; });
      if (index < 0) {
        setMessage("forgot-error", "That local account is no longer available.");
        return;
      }
      try {
        accounts[index].passwordSalt = makePasswordSalt();
        accounts[index].passwordHash = await hashPassword(document.getElementById("reset-password").value, accounts[index].passwordSalt);
        if (!writeAccounts(accounts)) {
          setMessage("forgot-error", "This browser couldn’t save the new password. Please try again.");
          return;
        }
        document.getElementById("login-identifier").value = accounts[index].email;
        document.getElementById("login-password").value = "";
        document.getElementById("forgot-send-form").hidden = false;
        document.getElementById("forgot-reset-form").hidden = true;
        openView("login");
        setMessage("login-error", "Password updated in this browser. Sign in with your new password.");
      } catch (error) {
        setMessage("forgot-error", error.message || "Password reset could not be completed in this browser.");
      }
    });
  });
})();

/* Local-only citizen sign-in and protected report flow. */
(function () {
  "use strict";

  const USER_KEY = "ooruvoice_current_user";

  function saveUser(user) {
    if (!user || typeof user.name !== "string" || !user.name.trim()) return false;
    if (!user.isGuest && (typeof user.contact !== "string" || !user.contact.trim())) return false;
    const safeUser = {
      name: user.name.trim(),
      contact: typeof user.contact === "string" ? user.contact.trim() : "",
      area: typeof user.area === "string" ? user.area.trim() : "",
      isGuest: Boolean(user.isGuest),
      signedInAt: user.signedInAt || new Date().toISOString(),
      accountId: user.accountId || "",
      email: typeof user.email === "string" ? user.email : "",
      mobile: typeof user.mobile === "string" ? user.mobile : ""
    };
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
      return true;
    } catch (error) { return false; }
  }

  function getUser() {
    try {
      const value = localStorage.getItem(USER_KEY);
      if (!value) return null;
      const user = JSON.parse(value);
      if (!user || typeof user.name !== "string" || !user.name.trim()) return null;
      if (!user.isGuest && (typeof user.contact !== "string" || !user.contact.trim())) return null;
      return user;
    } catch (error) { return null; }
  }

  function clearUser() {
    try {
      localStorage.removeItem(USER_KEY);
      return true;
    } catch (error) { return false; }
  }

  function loginPath() {
    return "../index.html";
  }

  function protectReportingPage() {
    if (/\/pages\/login\.html$/i.test(window.location.pathname)) {
      if (document.body) document.body.hidden = true;
      window.location.replace("../index.html");
      return;
    }
    const isProtected = /\/pages\/(dashboard|language|report|review)\.html$/i.test(window.location.pathname);
    if (isProtected && !getUser()) {
      if (document.body) document.body.hidden = true;
      window.location.replace(loginPath());
      return;
    }
    if (/\/pages\/language\.html$/i.test(window.location.pathname) && getUser()) {
      window.location.replace("report.html");
    }
  }

  function updateNavigation() {
    const existingAuthArea = document.querySelector(".nav-auth");
    if (existingAuthArea) existingAuthArea.remove();
    const homeAction = document.getElementById("home-report-action");
    if (homeAction) {
      const user = getUser();
      homeAction.href = user ? "pages/language.html" : "pages/login.html";
      homeAction.innerHTML = user
        ? 'Report a Problem <span aria-hidden="true">→</span>'
        : 'Login to Report <span aria-hidden="true">→</span>';
    }
  }

  window.OoruVoice = Object.assign(window.OoruVoice || {}, {
    saveUser: saveUser,
    getUser: getUser,
    clearUser: clearUser
  });

  protectReportingPage();

  document.addEventListener("DOMContentLoaded", function () {
    updateNavigation();

    const loginForm = document.getElementById("login-form");
    const loginError = document.getElementById("login-error");
    if (!loginForm) return;

    const nameInput = document.getElementById("login-name");
    const contactInput = document.getElementById("login-contact");
    const areaInput = document.getElementById("login-area");

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!nameInput.value.trim()) {
        loginError.textContent = "Enter your name, or choose Continue as Guest.";
        loginError.hidden = false;
        nameInput.focus();
        return;
      }
      const contact = contactInput.value.trim();
      const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const digits = contact.replace(/\D/g, "");
      const phoneIsValid = digits.length >= 10 && digits.length <= 15;
      if (!emailIsValid && !phoneIsValid) {
        loginError.textContent = "Enter a valid email address or a mobile number with 10–15 digits.";
        loginError.hidden = false;
        contactInput.focus();
        return;
      }
      if (!saveUser({ name: nameInput.value, contact: contact, area: areaInput.value, isGuest: false })) {
        loginError.textContent = "We couldn’t save your sign-in in this browser. Please try again.";
        loginError.hidden = false;
        return;
      }
      window.location.href = "language.html";
    });

    loginForm.addEventListener("input", function () { loginError.hidden = true; });
    document.getElementById("continue-guest").addEventListener("click", function () {
      if (!saveUser({ name: "Guest", contact: "", area: "", isGuest: true })) {
        loginError.textContent = "We couldn’t save your guest session in this browser. Please try again.";
        loginError.hidden = false;
        return;
      }
      window.location.href = "language.html";
    });
  });
})();
