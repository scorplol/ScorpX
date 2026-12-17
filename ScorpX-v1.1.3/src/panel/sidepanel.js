const selectButton = document.getElementById("select-button");
const redoButton = document.getElementById("redo-button");
const copyNumberButton = document.getElementById("copy-number-button");
const copySolutionButton = document.getElementById("copy-solution-button");
const optionsButton = document.getElementById("options-button");
const spooferButton = document.getElementById("spoofer-button");
const spooferOverlay = document.getElementById("spoofer-overlay");
const spooferStatus = document.getElementById("spoofer-status");
const spooferApplyButton = document.getElementById("spoofer-apply");
let spooferLastApplyAt = 0;
let spooferAppliedForPage = false;
const spooferCancelButton = document.getElementById("spoofer-cancel");
const spooferInputs = {
  diamonds: document.getElementById("spoofer-diamonds"),
  gold: document.getElementById("spoofer-gold"),
  silver: document.getElementById("spoofer-silver"),
  bronze: document.getElementById("spoofer-bronze")
};
const SPOOFER_FIELDS = [
  { key: "diamonds", selector: 'div[aria-label*="Deimantai"] .text-3xl.font-bold' },
  { key: "gold", selector: 'div[aria-label*="Auksas"] .text-3xl.font-bold' },
  { key: "silver", selector: 'div[aria-label*="Sidabras"] .text-3xl.font-bold' },
  { key: "bronze", selector: 'div[aria-label*="Bronza"] .text-3xl.font-bold' }
];
const websiteDetectedElement = document.getElementById("website-detected");
const websiteNameElement = document.getElementById("website-name");
const loginOverlayElement = document.getElementById("login-overlay");
const loginTitleElement = document.getElementById("login-title");
const loginMessageElement = document.getElementById("login-message");
const apiKeyStatus = document.getElementById("api-key-status");
const statusElement = document.getElementById("status");
const answerElement = document.getElementById("answer");
const autoCopyToggle = document.getElementById("auto-copy-toggle");
const autoFillToggle = document.getElementById("auto-fill-toggle");
const autoSolveToggle = document.getElementById("auto-solve-toggle");
const appLoader = document.getElementById("app-loader");
const loaderTipElement = document.getElementById("loader-tip");
const extensionVersion = (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getManifest) ? chrome.runtime.getManifest().version : "1.1.3";
function applyBrandVersion() {
  document.title = `ScorpX v${extensionVersion}`;
  document.querySelectorAll(".brand-name").forEach((element) => {
    element.textContent = `ScorpX v${extensionVersion}`;
  });
}
applyBrandVersion();
const SESSION_START_KEY = "scorpSessionStart";
const SESSION_LENGTH_MS = 12 * 60 * 60 * 1000;
const FIRST_SESSION_LOADER_MS = 4000;
const SESSION_TIPS = ["Tip : Just cheat"];
let sessionStartedAt = 0;
let isFirstSession = false;
let loaderHideAt = 0;
const keyGate = document.getElementById("key-gate");
const appMain = document.getElementById("app-main");
const keyForm = document.getElementById("key-form");
const keyInput = document.getElementById("key-input");
const keySubmit = document.getElementById("key-submit");
const keyStatusElement = document.getElementById("key-status");
let keyGateTimer;

let currentAnswer = "";
let finalAnswer = "";
let copyAnswer = "";
let fieldAnswers = [];
let copiedTimeout;
let autoCopyEnabled = false;
let autoFillEnabled = false;
let activeTabId;
let currentTabUrl = "";
let websiteCheckBusy = false;
let overlayMode = "";
let spooferAutoApply = false;
let spooferSavedValues = null;

const AUTO_CLICK_DELAY_MS = 1500;
const AUTO_NEXT_DELAY_MS = 0;
const AUTO_SETTLE_MS = 700;
let autoSolveEnabled = false;
let manualSelectionActive = false;
const SUPPORTED_HOST = "app.eduten.com";
const LOGIN_HOST = "login.eduten.com";
let siteSupported = false;
let autoSolveTimer;
let autoSolveBusy = false;
let autoSolveErrors = 0;
let autoBlockedUntil = 0;
let autoLastClickAt = 0;
let autoPressedCheckAt = 0;
let autoNextSeenAt = 0;
const AUTO_RESULTS_MIN_MS = 1000;
const AUTO_RESULTS_MAX_MS = 6000;
const GAME_JUMP_TIMEOUT_MS = 5000;
let autoExerciseSeenAt = 0;
let autoPlayClickAt = 0;
let autoPlayClicks = 0;
let autoStartClickAt = 0;
let autoStartClicks = 0;
let autoDifficultyClickAt = 0;
let autoDifficultyClicks = 0;
let autoIdleSince = 0;
let autoIdleNotified = false;
let gameSignature = "";
let gameExcluded = new Set();
let gameAttempts = 0;
let imagePickKey = "";
let imagePickPressedAt = 0;
const PAIRS_RESULT_WAIT_MS = 6000;
let pairsAttempts = new Map();
let pairsDoneSignature = "";
let pairsDoneAt = 0;
const MAX_RELOADS_IN_A_ROW = 10;
let mistakeMemory = new Map(); // "text|task" or "pairs|cards" -> answers the checker rejected
let correctMemory = new Map(); // same keys -> answers that were accepted
let matrixFeedback = new Map(); // "matrix|task" -> { previous, okRows, wrongRows } read from the checker's row marks
let gameMemory = new Map(); // game question -> Set of option texts that did not make the ball jump
let gameCorrect = new Map(); // game question -> option text that made the ball jump
let lastAttempt = null; // { memoryKey, summary, data } of the answer that is being checked right now
let reloadStreak = 0;
const copyFeedbackTimers = new WeakMap();

const caretForm = (value) => superscriptsToCaret(value);
const spacedForm = (value) => /[\d^²³⁴⁵⁶⁷⁸⁹]/.test(value)
  ? caretForm(value).replace(/(?<=[0-9A-Za-z)])(?=[A-Za-z(])/g, " ")
  : value;
const reversedForm = (value) => {
  const caret = caretForm(value);
  const [, coefficient = "", rest = ""] = caret.match(/^([-+]?[\d.,/]*)(.*)$/) || [];
  const tokens = rest.match(/[a-zA-Z](?:\^-?\d+)?/g);
  return tokens && tokens.length > 1 && tokens.join("") === rest ? coefficient + [...tokens].reverse().join("") : caret;
};
const WRITING_VARIANTS = Object.freeze([
  caretForm,                                                       // 3x^2z
  (value) => value,                                                // 3x²z (superscript characters)
  (value) => caretForm(value).replace(/\^(-?\d+)/g, "^{$1}"),      // 3x^{2}z
  (value) => spacedForm(value),                                    // 3 x^2 z
  (value) => spacedForm(value).replace(/ /g, "*"),                 // 3*x^2*z
  (value) => spacedForm(value).replace(/ /g, "·"),                 // 3·x^2·z
  (value) => caretForm(value).replace(/\^(-?\d+)/g, "^($1)"),      // 3x^(2)z
  reversedForm                                                     // 3zx^2
]);
const FILL_STRATEGIES = Object.freeze(
  ["typed", "direct"].flatMap((method) => WRITING_VARIANTS.map((write, variant) => ({ variant, method, write })))
);
const MATH_DOLLAR_STRATEGY = Object.freeze({
  variant: -1,
  method: "typed",
  write: (value) => "$$$" + String(value ?? "").trim() + "$$$"
});
const dollarRetryTried = new Set();
const dollarRetryPending = new Set();
const typedHistory = new Map(); // task key -> texts that were already typed (and rejected)
const lockedWriter = (value) => FILL_STRATEGIES[preferredFill].write(value);
const writeValues = (values, strategy, locked) =>
  values.map((value, index) => formatInputValue(locked && locked.has(index) ? lockedWriter(value) : strategy.write(value)));
const typedText = (values, strategy, locked) => `${strategy.method}|${writeValues(values, strategy, locked).join("\n")}`;

function formatInputValue(value) {
  const text = String(value ?? "").trim();
  const unwrapped = text.replace(/^\$\$([\s\S]*)\$\$$/, "$1").trim();
  const expression = caretForm(unwrapped)
    .replace(/\^\{([+-]?\d+)\}/g, "^$1")
    .replace(/\^\(([+-]?\d+)\)/g, "^$1")
    .replace(/\s+/g, "");
  const isQuantity = /^[+-]?\d+(?:[.,]\d+)?[·*×⋅]?(?:mm|cm|dm|dam|hm|km|m|ha|a)(?:\^?2|²)?$/i.test(expression);
  if (
    !isQuantity &&
    /[A-Za-z]/.test(expression) &&
    /\^[+-]?\d+/.test(expression) &&
    !/[A-Za-z]{3,}/.test(unwrapped) &&
    !/[A-Za-z]\s+[A-Za-z]/.test(unwrapped) &&
    /^[A-Za-z0-9_{}^+\-*/().\s]+$/.test(expression)
  ) {
    return expression;
  }
  return text;
}

function pickStrategy(memoryKey, values, locked) {
  const seen = typedHistory.get(memoryKey) || new Set();
  for (let step = 0; step < FILL_STRATEGIES.length; step += 1) {
    const index = (preferredFill + step) % FILL_STRATEGIES.length;
    if (!seen.has(typedText(values, FILL_STRATEGIES[index], locked))) {
      return index;
    }
  }
  return preferredFill;
}
let preferredFill = 0;
let retryMemoryKey = "";
const pendingFix = new Map(); // task key -> corrected answer worked out right after a rejection
const exactKeys = new Set(); // task keys whose answer was computed exactly (only the way of typing it can be wrong)
const memoryReady = MathSolverMemory.loadMaps()
  .then((loaded) => {
    mistakeMemory = loaded.mistakes;
    correctMemory = loaded.correct;
    gameMemory = loaded.gameWrong;
    gameCorrect = loaded.gameCorrect;
    preferredFill = loaded.fillIndex % FILL_STRATEGIES.length;
  })
  .catch((error) => console.warn("Could not load the long-term memory:", error));

function persistMemory() {
  return MathSolverMemory.saveMaps({ mistakes: mistakeMemory, correct: correctMemory, gameWrong: gameMemory, gameCorrect })
    .catch((error) => console.warn("Could not save the long-term memory:", error));
}

function superscriptsToCaret(value) {
  const plain = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };
  return value.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) => `^${[...run].map((character) => plain[character]).join("")}`);
}

function canonicalValue(value) {
  return MathSolverUtils.normalizeAnswerText(String(value || "")).replace(/[\s·×*]/g, "").toLowerCase();
}

function isPlainNumericValue(value) {
  const rest = String(value || "").replace(/[\d\s.,/+\-−×·^²³%°]/g, "").toLowerCase();
  return /^(mm|cm|dm|m|km|a|ha|ml|l|g|kg|t|s|min|h|eur|€)?$/.test(rest);
}

const settingsReady = loadAutomationSettings();
void updateDetectedWebsite();
void settingsReady.then(() => updateDetectedWebsite());
void updateRedoAvailability();

chrome.tabs.onActivated.addListener(() => {
  void updateDetectedWebsite();
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (tabId === activeTabId && (changeInfo.url || changeInfo.status === "complete")) {
    void updateDetectedWebsite();
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === "loading") {
    if (!activeTabId) {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      activeTabId = activeTab?.id;
    }
    if (tabId === activeTabId) {
      spooferAppliedForPage = false;
    }
    return;
  }
  if (changeInfo.status !== "complete") {
    return;
  }
  if (!activeTabId) {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = activeTab?.id;
  }
  if (tabId !== activeTabId) {
    return;
  }
  currentTabUrl = tab?.url || currentTabUrl;
  if (!isCoursePage(currentTabUrl)) {
    return;
  }
  if (!spooferAutoApply || !spooferSavedValues || spooferAppliedForPage) {
    return;
  }
  spooferAppliedForPage = true;
  spooferLastApplyAt = Date.now();
  for (const field of SPOOFER_FIELDS) {
    if (spooferInputs[field.key] && spooferSavedValues[field.key] !== undefined) {
      spooferInputs[field.key].value = spooferSavedValues[field.key];
    }
  }
  void applySpooferValuesWhenReady();
});
window.setInterval(() => {
  void updateDetectedWebsite();
}, 1000);

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) {
    return;
  }
  const button = event.target.closest("button");
  if (!button || button.disabled) {
    return;
  }

  button.classList.remove("is-clicking");
  void button.offsetWidth;
  button.classList.add("is-clicking");
  window.setTimeout(() => button.classList.remove("is-clicking"), 450);
});

function isDisabledClickable(element) {
  if (!element) return true;
  if (element.disabled === true) return true;
  if (element.getAttribute("aria-disabled") === "true") return true;
  if (element.classList.contains("disabled")) return true;
  if (element.closest("fieldset:disabled")) return true;
  if (element.matches(".switch")) {
    const input = element.querySelector("input");
    if (input && input.disabled) return true;
  }
  const button = element.closest("button");
  if (button && button.disabled) return true;
  return false;
}

const clickSound = new Audio("../../assets/audio/click.mp3");
clickSound.volume = 0.6;
const keyValidSound = new Audio("../../assets/audio/valid.mp3");
keyValidSound.volume = 0.6;
const keyInvalidSound = new Audio("../../assets/audio/notvalid.mp3");
keyInvalidSound.volume = 0.6;
function playKeyResultSound(valid) {
  const sound = valid ? keyValidSound : keyInvalidSound;
  try {
    sound.currentTime = 0;
    void sound.play().catch(() => {});
  } catch (error) {
  }
}
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const clickable = event.target.closest("button, .switch, [role='button']");
  if (!clickable || isDisabledClickable(clickable)) return;
  try {
    clickSound.currentTime = 0;
    void clickSound.play().catch(() => {});
  } catch (error) {
  }
}, true);

async function readSpooferCounts() {
  if (!activeTabId) {
    return null;
  }
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: (fields) => {
        const values = {};
        for (const field of fields) {
          const element = document.querySelector(field.selector);
          values[field.key] = element ? String(element.textContent || "").trim() : "";
        }
        return values;
      },
      args: [SPOOFER_FIELDS]
    });
    return result?.result || null;
  } catch (error) {
    console.error("Could not read spoofer values:", error);
    return null;
  }
}

function closeSpooferOverlay() {
  if (spooferOverlay) {
    spooferOverlay.hidden = true;
  }
}

async function openSpooferOverlay() {
  if (!spooferOverlay) {
    return;
  }
  for (const field of SPOOFER_FIELDS) {
    if (spooferInputs[field.key]) {
      spooferInputs[field.key].value = "";
    }
  }
  if (spooferStatus) {
    spooferStatus.textContent = "Reading current values...";
  }
  spooferOverlay.hidden = false;
  const values = await readSpooferCounts();
  if (values) {
    for (const field of SPOOFER_FIELDS) {
      if (spooferInputs[field.key]) {
        spooferInputs[field.key].value = values[field.key] || "";
      }
    }
    if (spooferStatus) {
      spooferStatus.textContent = "Change a value, then press Apply.";
    }
  } else {
    if (spooferStatus) {
      spooferStatus.textContent = "Could not read the current values. You can still type new ones.";
    }
  }
  const firstInput = spooferInputs.diamonds;
  if (firstInput) {
    firstInput.focus();
    firstInput.select();
  }
}

async function applySpooferValues(options = {}) {
  const silent = options.silent === true;
  if (!activeTabId) {
    if (!silent && spooferStatus) {
      spooferStatus.textContent = "No supported page is active.";
    }
    return 0;
  }
  if (!isCoursePage(currentTabUrl)) {
    if (!silent && spooferStatus) {
      spooferStatus.textContent = "Open a course page to use Stats Spoofer.";
    }
    return 0;
  }
  const values = spooferSavedValues || {};
  for (const field of SPOOFER_FIELDS) {
    if (spooferInputs[field.key]) {
      const input = String(spooferInputs[field.key].value || "").trim();
      if (input) {
        values[field.key] = input;
      }
      if (values[field.key] === undefined) {
        values[field.key] = "";
      }
    }
  }
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: (fields, nextValues) => {
        let changed = 0;
        for (const field of fields) {
          const element = document.querySelector(field.selector);
          if (!element) {
            continue;
          }
          element.textContent = nextValues[field.key];
          const container = element.closest("[aria-label]");
          if (container) {
            const label = container.getAttribute("aria-label") || "";
            container.setAttribute("aria-label", label.replace(/\d[\d\s,.]*/, nextValues[field.key]));
          }
          changed += 1;
        }
        return { changed, loading: document.readyState !== "complete" };
      },
      args: [SPOOFER_FIELDS, values]
    });
    const resultValue = result?.result && typeof result.result === "object" ? result.result : { changed: Number(result?.result) || 0, loading: false };
    const changed = Number(resultValue.changed) || 0;
    const loading = resultValue.loading === true;
    if (loading) {
      if (!silent && spooferStatus) {
        spooferStatus.textContent = "Waiting for the page to load...";
      }
      return changed;
    }
    if (changed < SPOOFER_FIELDS.length) {
      if (!silent && spooferStatus) {
        spooferStatus.textContent = "Values doesn't found.";
      }
      return changed;
    }
    spooferSavedValues = values;
    spooferAutoApply = true;
    spooferAppliedForPage = true;
    try {
      await chrome.storage.local.set({ spooferAutoApply: true, spooferSavedValues: values });
    } catch (error) {
    }
    if (!silent) {
      setStatus(`Stats Spoofer updated ${changed} values.`, false);
      closeSpooferOverlay();
    }
    return changed;
  } catch (error) {
    console.error("Could not apply spoofer values:", error);
    if (!silent && spooferStatus) {
      spooferStatus.textContent = "Could not update the page. Try again.";
    }
    return 0;
  }
}

if (spooferButton) {
  spooferButton.addEventListener("click", () => {
    void openSpooferOverlay();
  });
}
async function applySpooferValuesWhenReady() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt === 1 ? 300 : 700));
    }
    const changed = await applySpooferValues({ silent: true });
    if (changed === SPOOFER_FIELDS.length) {
      return;
    }
  }
}

if (spooferApplyButton) {
  spooferApplyButton.addEventListener("click", () => {
    void applySpooferValues();
  });
}
if (spooferCancelButton) {
  spooferCancelButton.addEventListener("click", closeSpooferOverlay);
}
if (spooferOverlay) {
  spooferOverlay.addEventListener("click", (event) => {
    if (event.target === spooferOverlay) {
      closeSpooferOverlay();
    }
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && spooferOverlay && !spooferOverlay.hidden) {
    closeSpooferOverlay();
  }
});

selectButton.addEventListener("click", async () => {
  manualSelectionActive = true;
  currentAnswer = "";
  finalAnswer = "";
  copyAnswer = "";
  fieldAnswers = [];
  updateCopyButtons();
  setStatus("Starting selection...", false, "solving");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      throw new Error("No active browser tab is available.");
    }
    if (!isSupportedPage(tab.url)) {
      throw new Error(`Open ${SUPPORTED_HOST} first. ScorpX works on that website only.`);
    }
    if (!isLessonPage(tab.url)) {
      throw new Error("Please enter a lesson first. Open an exercise, then press Select equation or problem again.");
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        document.querySelectorAll("#math-solver-selection-overlay, [data-math-solver-overlay]").forEach((node) => node.remove());
        for (const node of Array.from(document.documentElement.children)) {
          const style = node.getAttribute("style") || "";
          if (style.includes("2147483647") && style.includes("crosshair")) {
            node.remove();
          }
        }
      }
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["src/core/constants.js", "src/content/content-script.js"]
    });
    await chrome.tabs.sendMessage(tab.id, { type: "MATH_SOLVER_START_SELECTION" });
    setStatus("Drag around the equation on the page.", false);
  } catch (error) {
    manualSelectionActive = false;
    console.error("Could not start equation selection:", error);
    setStatus(getSelectionError(error), true);
  }
});

redoButton.addEventListener("click", async () => {
  redoButton.disabled = true;
  setStatus("Redoing the last problem...", false, "solving");
  try {
    const response = await chrome.runtime.sendMessage({ type: "MATH_SOLVER_REDO" });
    if (!response?.ok) {
      throw new Error(response?.message || "Could not redo the last problem.");
    }
  } catch (error) {
    console.error("Could not request a redo:", error);
    setStatus(error instanceof Error ? error.message : String(error), true);
    void updateRedoAvailability();
  }
});

copyNumberButton.addEventListener("click", () => void copyText(copyAnswer, "Answer", copyNumberButton));
copySolutionButton.addEventListener("click", () => void copyText(currentAnswer, "Full solution", copySolutionButton));
autoCopyToggle.addEventListener("change", () => {
  animateSwitch(autoCopyToggle);
  void saveAutomationSetting("autoCopyAnswer", autoCopyToggle);
});
autoFillToggle.addEventListener("change", () => {
  animateSwitch(autoFillToggle);
  void saveAutomationSetting("autoFillAnswer", autoFillToggle);
});

autoSolveToggle.addEventListener("change", () => {
  animateSwitch(autoSolveToggle);
  if (autoSolveToggle.checked) {
    startAutoSolve();
  } else {
    stopAutoSolve("Auto-solve is off.", false);
  }
});

optionsButton.addEventListener("click", () => {
  void chrome.runtime.openOptionsPage();
});

answerElement.addEventListener("scroll", updateAnswerOverflow);
window.addEventListener("resize", updateAnswerOverflow);
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && (changes.aiProvider || changes.openaiApiKey || changes.geminiApiKey)) {
    void updateApiKeyStatus();
    void checkStoredKey();
  }
  if (areaName !== "local" || !changes.mathSolverMemory) {
    return;
  }
  const next = changes.mathSolverMemory.newValue;
  const empty = !next || ["lessons", "mistakes", "correct", "gameWrong", "gameCorrect"]
    .every((field) => !Array.isArray(next[field]) || next[field].length === 0);
  if (empty) {
    mistakeMemory = new Map();
    correctMemory = new Map();
    gameMemory = new Map();
    gameCorrect = new Map();
    typedHistory.clear();
    pendingFix.clear();
    exactKeys.clear();
    lastAttempt = null;
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type !== "MATH_SOLVER_UPDATE") {
    return;
  }

  if (message.status === "solving") {
    currentAnswer = "";
    finalAnswer = "";
    copyAnswer = "";
    fieldAnswers = [];
    redoButton.disabled = true;
    renderLoadingAnswer();
    updateCopyButtons();
    setStatus(message.message || "Solving...", false, "solving");
  } else if (message.status === "answer") {
    redoButton.disabled = message.redoAvailable !== true;
    if (manualSelectionActive) {
      void showAnswer(message).finally(() => {
        manualSelectionActive = false;
      });
    } else {
      void showAnswer(message);
    }
  } else if (message.status === "error") {
    manualSelectionActive = false;
    currentAnswer = "";
    finalAnswer = "";
    copyAnswer = "";
    fieldAnswers = [];
    void updateRedoAvailability();
    renderAnswer("Your solution will appear here.");
    updateCopyButtons();
    setStatus(message.message || "Something went wrong. Please try again.", true);
    if (/\bapi key\b|key ended|key was deleted|key is not valid|rejected this api key|key stopped working/i.test(message.message || "")) {
      showKeyGate(message.message);
      void updateApiKeyStatus();
    }
  }
});

async function loadAutomationSettings() {
  try {
    const settings = await chrome.storage.local.get(["autoCopyAnswer", "autoFillAnswer", "aiProvider", "openaiApiKey", "geminiApiKey"]);
    autoCopyEnabled = settings.autoCopyAnswer === true;
    autoFillEnabled = settings.autoFillAnswer === true;
    autoCopyToggle.checked = autoCopyEnabled;
    autoFillToggle.checked = autoFillEnabled;
    const provider = settings.aiProvider === "gemini" ? "gemini" : "openai";
    const apiKey = provider === "gemini" ? settings.geminiApiKey : settings.openaiApiKey;
    setApiKeyStatus(typeof apiKey === "string" && Boolean(apiKey.trim()), provider);
  } catch (error) {
    console.error("Could not load automation settings:", error);
    setApiKeyStatus(null);
    setStatus("Could not load automation settings. Reload the side panel and try again.", true);
  } finally {
    autoCopyToggle.disabled = !siteSupported;
    autoFillToggle.disabled = !siteSupported;
    try {
      const spooferSettings = await chrome.storage.local.get(["spooferAutoApply", "spooferSavedValues"]);
      spooferAutoApply = spooferSettings.spooferAutoApply === true;
      spooferSavedValues = spooferSettings.spooferSavedValues && typeof spooferSettings.spooferSavedValues === "object" ? spooferSettings.spooferSavedValues : null;
      if (spooferSavedValues) {
        for (const field of SPOOFER_FIELDS) {
          if (spooferInputs[field.key] && spooferSavedValues[field.key] !== undefined) {
            spooferInputs[field.key].value = spooferSavedValues[field.key];
          }
        }
      }
    } catch (error) {
    }
  }
}

async function saveAutomationSetting(key, toggle) {
  const previousValue = key === "autoCopyAnswer" ? autoCopyEnabled : autoFillEnabled;
  const enabled = toggle.checked;
  try {
    await chrome.storage.local.set({ [key]: enabled });
    if (key === "autoCopyAnswer") {
      autoCopyEnabled = enabled;
    } else {
      autoFillEnabled = enabled;
    }
    setStatus(`${enabled ? "Enabled" : "Disabled"}: ${key === "autoCopyAnswer" ? "auto-copy." : "auto-fill."}`, false);
  } catch (error) {
    console.error(`Could not save ${key} setting:`, error);
    toggle.checked = previousValue;
    setStatus("Could not save this setting. Please try again.", true);
  }
}

async function showAnswer(message) {
  await settingsReady;
  currentAnswer = MathSolverUtils.normalizeAnswerText(message.answer || "").replace(/\$/g, "");
  fieldAnswers = parseFieldAnswers(currentAnswer);
  if (fieldAnswers.length) {
    currentAnswer = fieldAnswers.map((value, index) => `[${index + 1}] ${value}`).join("\n");
    finalAnswer = fieldAnswers.join("\n");
    copyAnswer = finalAnswer;
  } else {
    finalAnswer = getFinalAnswer(currentAnswer);
    copyAnswer = getCopyAnswer(finalAnswer);
  }
  renderAnswer(currentAnswer || "No answer was returned.");
  updateCopyButtons();

  if (!currentAnswer) {
    setStatus("No answer was returned.", true);
    return;
  }
  if (!finalAnswer) {
    setStatus("No final answer was returned.", true);
    return;
  }

  let outcome = { filled: 0, checked: false };
  if (message.forceFill === true && manualSelectionActive) {
    setStatus("Auto-solve paused while you select an equation.", false);
    return outcome;
  }
  const updates = [];
  if (autoCopyEnabled) {
    try {
      const copied = await writeClipboardText(copyAnswer, message.tabId);
      if (copied) {
        updates.push("Final answer copied.");
      } else {
        console.error("Could not auto-copy the final answer: clipboard write failed.");
        updates.push("Auto-copy failed; check clipboard permissions.");
      }
    } catch (error) {
      console.error("Could not auto-copy the final answer:", error);
      updates.push("Auto-copy failed; check clipboard permissions.");
    }
  }

  if (autoFillEnabled || message.forceFill === true) {
    if (!Number.isInteger(message.tabId)) {
      updates.push("Could not identify the page to fill.");
    } else {
      try {
        const strategy = message.fillStrategy || FILL_STRATEGIES[preferredFill];
        const valuesToFill = writeValues(fieldAnswers.length ? fieldAnswers : [copyAnswer], strategy, message.lockedFields);
        let fillResult = null;
        let trustedFill = false;
        if (message.trustedFill !== false) {
          try {
            const trusted = await fillAnswersTrusted(message.tabId, valuesToFill);
            if (trusted && !trusted.unavailable) {
              fillResult = trusted;
              trustedFill = true;
            }
          } catch (error) {
            console.warn("Could not type with real keyboard input; falling back:", error);
          }
        }
        if (!fillResult) {
          const [result] = await chrome.scripting.executeScript({
            target: { tabId: message.tabId },
            func: fillEmptyAnswerFields,
            args: [valuesToFill, strategy.method]
          });
          fillResult = result?.result || {};
        }
        const filledCount = Number(fillResult.filled) || 0;
        let checkedNow = fillResult.checked === true;
        let unitsPicked = Number(fillResult.units) || 0;
        const unitPending = Number(fillResult.unitPending) || 0;
        outcome = { filled: filledCount, checked: checkedNow };
        const reverted = Number(fillResult.reverted) || 0;
        if (filledCount > 0 && unitPending > 0) {
          try {
            const trusted = await pickUnitsTrusted(message.tabId);
            unitsPicked += trusted?.picked || 0;
            if (trusted?.failed > 0) {
              updates.push(`Warning: the unit was not chosen in ${trusted.failed} menu${trusted.failed === 1 ? "" : "s"}.`);
            } else {
              await new Promise((resolve) => setTimeout(resolve, 250));
              await blurActiveAnswerField(message.tabId);
              const [click] = await chrome.scripting.executeScript({
                target: { tabId: message.tabId },
                func: clickExerciseButton,
                args: ["Patikrinti"]
              });
              if (click?.result === true) {
                checkedNow = true;
                outcome.checked = true;
              }
            }
          } catch (error) {
            console.warn("Could not use real mouse input for the unit menu:", error);
          }
        } else if (trustedFill && filledCount > 0 && !checkedNow) {
          await blurActiveAnswerField(message.tabId);
          await new Promise((resolve) => setTimeout(resolve, 180));
          const [click] = await chrome.scripting.executeScript({
            target: { tabId: message.tabId },
            func: clickExerciseButton,
            args: ["Patikrinti"]
          });
          if (click?.result === true) {
            checkedNow = true;
            outcome.checked = true;
          }
        }
        updates.push(filledCount > 0
          ? `Filled ${filledCount} answer field${filledCount === 1 ? "" : "s"}${unitsPicked ? ` and chose the unit in ${unitsPicked} menu${unitsPicked === 1 ? "" : "s"}` : ""}${checkedNow ? " and pressed Patikrinti" : ""}.`
          : "No visible empty answer field was found.");
        if (reverted > 0) {
          updates.push(`Warning: the page kept putting an old value back into ${reverted} field${reverted === 1 ? "" : "s"}.`);
        }
      } catch (error) {
        console.error("Could not auto-fill an answer field:", error);
        updates.push("Could not auto-fill this page.");
      }
    }
  }

  setStatus(updates.length ? updates.join(" ") : "Solution ready.", false);
  return outcome;
}

function updateCopyButtons() {
  copyNumberButton.disabled = !copyAnswer || copyFeedbackTimers.has(copyNumberButton);
  copySolutionButton.disabled = !currentAnswer || copyFeedbackTimers.has(copySolutionButton);
}

async function updateRedoAvailability() {
  try {
    const { lastMathSolverImage } = await chrome.storage.session.get("lastMathSolverImage");
    redoButton.disabled = !siteSupported || !lastMathSolverImage;
  } catch (error) {
    console.error("Could not load redo availability:", error);
    redoButton.disabled = true;
  }
}

async function updateApiKeyStatus() {
  try {
    const settings = await chrome.storage.local.get(["aiProvider", "openaiApiKey", "geminiApiKey"]);
    const provider = settings.aiProvider === "gemini" ? "gemini" : "openai";
    const apiKey = provider === "gemini" ? settings.geminiApiKey : settings.openaiApiKey;
    const configured = typeof apiKey === "string" && Boolean(apiKey.trim());
    if (configured) {
      const license = await MathSolverLicense.status();
      setApiKeyStatus(true, provider, MathSolverLicense.describe(license));
      return;
    }
    setApiKeyStatus(false, provider);
  } catch (error) {
    console.error("Could not update the AI provider status:", error);
    setApiKeyStatus(null);
  }
}

function setApiKeyStatus(isConfigured, provider = "openai", extra = "") {
  const providerName = provider === "gemini" ? "Gemini" : "OpenAI";
  apiKeyStatus.classList.toggle("ready", isConfigured === true);
  apiKeyStatus.classList.toggle("missing", isConfigured === false);
  apiKeyStatus.classList.toggle("unknown", isConfigured === null);
  const label = isConfigured === true
    ? `${providerName} API key is set${extra ? `. ${extra}` : ""}`
    : isConfigured === false
      ? `${providerName} API key is not set`
      : "AI provider API key status unavailable";
  apiKeyStatus.setAttribute("aria-label", label);
  apiKeyStatus.title = label;
}

function setKeyGateStatus(message, isError) {
  keyStatusElement.textContent = message || "";
  keyStatusElement.classList.toggle("error", isError === true);
}

const FADE_MS = 320;
function showWithFade(element) {
  element.hidden = false;
  element.style.opacity = "0";
  element.style.transform = "translateY(8px)";
  element.style.transition = `opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease`;
  requestAnimationFrame(() => {
    element.style.opacity = "1";
    element.style.transform = "translateY(0)";
  });
}
function hideWithFade(element) {
  return new Promise((resolve) => {
    element.style.transition = `opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease`;
    element.style.opacity = "0";
    element.style.transform = "translateY(-8px)";
    window.setTimeout(() => {
      element.hidden = true;
      element.style.opacity = "";
      element.style.transform = "";
      resolve();
    }, FADE_MS);
  });
}

function showKeyGate(message = "") {
  appMain.hidden = true;
  window.clearTimeout(keyGateTimer);
  const remaining = Math.max(0, loaderHideAt - Date.now());
  keyGateTimer = window.setTimeout(async () => {
    keyGateTimer = undefined;
    if (!appLoader.hidden) await hideWithFade(appLoader);
    keyGate.hidden = false;
    setKeyGateStatus(message, Boolean(message));
    showWithFade(keyGate);
    window.setTimeout(() => keyInput.focus(), FADE_MS + 30);
  }, remaining);
}

async function hideKeyGate() {
  setKeyGateStatus("", false);
  window.clearTimeout(keyGateTimer);
  keyGateTimer = undefined;
  const remaining = Math.max(0, loaderHideAt - Date.now());
  await new Promise((resolve) => window.setTimeout(resolve, remaining));
  if (!appLoader.hidden) await hideWithFade(appLoader);
  if (!keyGate.hidden) await hideWithFade(keyGate);
  appMain.hidden = false;
  showWithFade(appMain);
}

async function ensureSession() {
  try {
    const stored = await chrome.storage.local.get(SESSION_START_KEY);
    const start = Number(stored && stored[SESSION_START_KEY] ? stored[SESSION_START_KEY] : 0);
    const now = Date.now();
    if (!start || now - start > SESSION_LENGTH_MS) {
      isFirstSession = true;
      sessionStartedAt = now;
      loaderHideAt = now + FIRST_SESSION_LOADER_MS;
      await chrome.storage.local.set({ [SESSION_START_KEY]: now });
    } else {
      isFirstSession = false;
      sessionStartedAt = start;
      loaderHideAt = 0;
    }
  } catch (error) {
    isFirstSession = false;
    loaderHideAt = 0;
  }
  if (loaderTipElement) {
    loaderTipElement.textContent = SESSION_TIPS[0];
  }
}

async function checkStoredKey() {
  const license = await MathSolverLicense.status();
  if (!license.active) {
    showKeyGate(MathSolverLicense.inactiveMessage(license));
    return false;
  }
  const { apiKey } = await MathSolverKeys.stored();
  if (!apiKey) {
    showKeyGate("");
    return false;
  }
  const result = await MathSolverKeys.validate(apiKey);
  if (!result.ok) {
    showKeyGate(result.message);
    return false;
  }
  await hideKeyGate();
  return true;
}

async function unlockWithKey(key) {
  if (!MathSolverLicense.parseLocalKey(key)) {
    return { ok: false, message: "This is not a ScorpX key. Paste the full ScorpX key." };
  }
  return MathSolverLicense.activate({ key });
}

keyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const key = keyInput.value.trim();
  if (!key) {
    setKeyGateStatus("Paste your key first.", true);
    keyInput.focus();
    return;
  }
  keySubmit.disabled = true;
  setKeyGateStatus("Checking the key...", false);
  try {
    const result = await unlockWithKey(key);
    if (!result.ok) {
      playKeyResultSound(false);
      setKeyGateStatus(result.message, true);
      return;
    }
    playKeyResultSound(true);
    keyInput.value = "";
    setKeyGateStatus(result.message || "The key is ready.", false);
    await hideKeyGate();
    void updateApiKeyStatus();
  } catch (error) {
    console.error("Could not save the key:", error);
    setKeyGateStatus("Could not save the key. Try again.", true);
  } finally {
    keySubmit.disabled = false;
  }
});

void (async () => {
  await ensureSession();
  try {
    await checkStoredKey();
  } catch (error) {
    console.error("Could not check the saved API key:", error);
    showKeyGate("Could not check the saved key. Try again.");
  }
})();
window.setTimeout(() => {
  if (appLoader.hidden === false) {
    showKeyGate("The key check takes too long. Check your internet, then try the key again.");
  }
}, 20000);

function animateSwitch(toggle) {
  const track = toggle.nextElementSibling;
  track.classList.remove("is-toggling", "is-on");
  if (toggle.checked) {
    track.classList.add("is-on");
  }
  void track.offsetWidth;
  track.classList.add("is-toggling");
  window.setTimeout(() => track.classList.remove("is-toggling"), 420);
}

function renderAnswer(text) {
  answerElement.setAttribute("aria-busy", "false");
  answerElement.replaceChildren();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\$/g, "");
    const lineElement = document.createElement("div");
    lineElement.className = "answer-line";
    const fractionPattern = /([+-]?\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\d+(?:[.,]\d+)?)/g;
    let lastIndex = 0;
    let match;

    while ((match = fractionPattern.exec(line))) {
      lineElement.append(document.createTextNode(line.slice(lastIndex, match.index)));
      const rawNumerator = match[1].trim();
      const rawDenominator = match[2].trim();
      const isNegative = rawNumerator.startsWith("-") !== rawDenominator.startsWith("-");
      const numeratorValue = rawNumerator.replace(/^[+-]/, "");
      const denominatorValue = rawDenominator.replace(/^[+-]/, "");
      const fraction = document.createElement("span");
      fraction.className = "math-fraction";
      fraction.setAttribute("aria-label", `${isNegative ? "negative " : ""}${numeratorValue} over ${denominatorValue}`);
      const numerator = document.createElement("span");
      numerator.className = "fraction-numerator";
      numerator.textContent = numeratorValue;
      const denominator = document.createElement("span");
      denominator.className = "fraction-denominator";
      denominator.textContent = denominatorValue;
      fraction.append(numerator, denominator);
      if (isNegative) {
        lineElement.append(document.createTextNode("-"));
      }
      lineElement.append(fraction);
      lastIndex = fractionPattern.lastIndex;
    }

    lineElement.append(document.createTextNode(line.slice(lastIndex)));
    answerElement.append(lineElement);
  }
  requestAnimationFrame(updateAnswerOverflow);
}

function renderLoadingAnswer() {
  answerElement.setAttribute("aria-busy", "true");
  answerElement.replaceChildren();
  const loading = document.createElement("div");
  loading.className = "answer-loading";
  const dots = document.createElement("span");
  dots.className = "loading-dots";
  dots.setAttribute("aria-hidden", "true");
  for (const delay of ["0s", ".15s", ".3s"]) {
    const dot = document.createElement("span");
    dot.className = "dot-pulse";
    dot.style.setProperty("--d", delay);
    dots.append(dot);
  }
  const label = document.createElement("span");
  label.textContent = "Solving...";
  loading.append(dots, label);
  answerElement.append(loading);
  requestAnimationFrame(updateAnswerOverflow);
}

function updateAnswerOverflow() {
  const overflows = answerElement.scrollHeight > answerElement.clientHeight + 1;
  const atBottom = !overflows || answerElement.scrollTop + answerElement.clientHeight >= answerElement.scrollHeight - 2;
  answerElement.dataset.overflows = String(overflows);
  answerElement.dataset.atBottom = String(atBottom);
}

const UNIT_GROUPS = {
  plotas: ["mm²", "cm²", "dm²", "m²", "km²", "a", "ha"],
  ilgis: ["mm", "cm", "dm", "m", "dam", "hm", "km"]
};
const ALL_UNITS = ["mm²", "cm²", "dm²", "km²", "m²", "dam", "ha", "mm", "cm", "dm", "hm", "km", "a", "m"];
const plainUnit = (value) => String(value ?? "").replace(/²/g, "2").replace(/[\s›‹<>▾▼]/g, "").toLowerCase();

async function fillEmptyAnswerFields(answers, method = "typed") {
  const selector = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="tel"], input[type="email"], input[type="url"], textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const UNIT_GROUPS = {
    plotas: ["mm²", "cm²", "dm²", "m²", "km²", "a", "ha"],
    ilgis: ["mm", "cm", "dm", "m", "dam", "hm", "km"]
  };
  const ALL_UNITS = ["mm²", "cm²", "dm²", "km²", "m²", "dam", "ha", "mm", "cm", "dm", "hm", "km", "a", "m"];
  const plainUnit = (value) => String(value ?? "").replace(/²/g, "2").replace(/[\s›‹<>▾▼]/g, "").toLowerCase();
  const activeElement = document.activeElement;
  const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

  const readValue = (field) =>
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : field.textContent;

  const isFillable = (field) => {
    const style = window.getComputedStyle(field);
    if (
      field.getClientRects().length === 0 ||
      style.visibility === "hidden" ||
      style.display === "none" ||
      style.opacity === "0" ||
      field.matches(":disabled, [readonly]")
    ) {
      return false;
    }
    const isInput = field instanceof HTMLInputElement;
    const isTextarea = field instanceof HTMLTextAreaElement;
    const isEditable = field.isContentEditable || field.getAttribute("role") === "textbox";
    if (!isInput && !isTextarea && !isEditable) {
      return false;
    }
    return !readValue(field)?.trim();
  };

  const keyCodeFor = (character) => {
    if (/^[0-9]$/.test(character)) return `Digit${character}`;
    if (/^[a-z]$/i.test(character)) return `Key${character.toUpperCase()}`;
    const named = { "-": "Minus", "+": "Equal", ".": "Period", ",": "Comma", "/": "Slash", " ": "Space", Backspace: "Backspace" };
    return named[character] || "";
  };

  const fireKey = (field, type, character) => field.dispatchEvent(new KeyboardEvent(type, {
    key: character,
    code: keyCodeFor(character),
    bubbles: true,
    cancelable: true,
    composed: true
  }));

  const setValueDirectly = (field, value) => {
    if (field instanceof HTMLInputElement) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, value);
    } else if (field instanceof HTMLTextAreaElement) {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, value);
    } else {
      field.textContent = value;
    }
    field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
  };

  const typeCharacter = async (field, character) => {
    const keydownAllowed = fireKey(field, "keydown", character);
    const keypressAllowed = keydownAllowed && fireKey(field, "keypress", character);
    if (keypressAllowed) {
      document.execCommand("insertText", false, character);
    }
    fireKey(field, "keyup", character);
    await wait(12);
  };

  const typeValue = async (field, value) => {
    field.focus({ preventScroll: true });
    if (method === "direct") {
      setValueDirectly(field, value);
      await wait(80);
      field.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    for (const character of value) {
      await typeCharacter(field, character);
    }
    if (!readValue(field)?.trim()) {
      setValueDirectly(field, value);
    }

    await wait(40);
    const typedText = readValue(field) || "";
    const lastCharacter = Array.from(typedText).pop();
    if (lastCharacter) {
      if (fireKey(field, "keydown", "Backspace")) {
        document.execCommand("delete");
      }
      fireKey(field, "keyup", "Backspace");
      await wait(20);
      if (readValue(field) !== typedText) {
        await typeCharacter(field, lastCharacter);
      }
      if (readValue(field) !== typedText) {
        setValueDirectly(field, typedText);
      }
    }
    field.dispatchEvent(new Event("change", { bubbles: true }));
  };

  function splitUnitValue(value) {
    const raw = String(value ?? "").trim();
    const cleaned = raw.replace(/[*·×⋅]/g, " ").replace(/\s+/g, " ").trim();
    const lower = cleaned.toLowerCase();
    const units = ALL_UNITS.slice().sort((a, b) => b.length - a.length);
    const formsFor = (unit) => {
      if (!unit.includes("²")) return [unit.toLowerCase()];
      const base = unit.toLowerCase().replace("²", "");
      return [`${base}²`, `${base}2`, `${base}^2`, `${base}^{2}`, `${base}^(2)`].sort((a, b) => b.length - a.length);
    };
    for (const unit of units) {
      for (const form of formsFor(unit)) {
        if (!lower.endsWith(form)) continue;
        const before = cleaned.slice(0, cleaned.length - form.length);
        if (/[a-z]$/i.test(before)) continue;
        const number = before.replace(/[\s,+]+$/, "").trim();
        if (!number) continue;
        return { value: number, unit };
      }
    }
    return { value: raw, unit: "" };
  }

  function unitButtonFor(field) {
    const rect = field.getBoundingClientRect();
    if (!rect.height) return null;
    let best = null;
    let bestDistance = Infinity;
    for (const button of Array.from(document.querySelectorAll('button, [role="button"], [aria-haspopup]'))) {
      if (button === field || button.contains(field)) continue;
      const text = plainUnit(button.textContent || button.getAttribute("aria-label") || "");
      if (!text.startsWith("skyrius") && !ALL_UNITS.some((unit) => text === plainUnit(unit))) continue;
      const buttonRect = button.getBoundingClientRect();
      if (buttonRect.width < 10 || buttonRect.height < 10) continue;
      const style = window.getComputedStyle(button);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      if (Math.abs((buttonRect.top + buttonRect.height / 2) - (rect.top + rect.height / 2)) > Math.max(48, rect.height)) continue;
      if (buttonRect.left < rect.right - 8) continue;
      const distance = buttonRect.left - rect.right;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = button;
      }
    }
    return best;
  }

  function menuEntries() {
    const entries = [];
    for (const element of Array.from(document.querySelectorAll("body *"))) {
      const text = plainUnit(element.textContent || "");
      if (!text || text.length > 12) continue;
      if (Array.from(element.children).some((child) => plainUnit(child.textContent || "") === text)) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 6 || rect.height < 6) continue;
      const style = window.getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      entries.push({ element, text, rect });
    }
    return entries;
  }

  function firePointer(element, { hover = false } = {}) {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const target = document.elementFromPoint(x, y) || element;
    const base = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX: x,
      clientY: y,
      screenX: x,
      screenY: y,
      button: 0
    };
    const pointer = { ...base, pointerId: 1, pointerType: "mouse", isPrimary: true, buttons: hover ? 0 : 1 };
    const fire = (Type, type, init) => {
      try {
        target.dispatchEvent(new Type(type, init));
      } catch (error) {
      }
    };
    fire(PointerEvent, "pointerover", pointer);
    fire(MouseEvent, "mouseover", base);
    fire(PointerEvent, "pointerenter", pointer);
    fire(MouseEvent, "mouseenter", base);
    fire(PointerEvent, "pointermove", pointer);
    fire(MouseEvent, "mousemove", base);
    if (hover) {
      return;
    }
    fire(PointerEvent, "pointerdown", pointer);
    fire(MouseEvent, "mousedown", base);
    fire(PointerEvent, "pointerup", { ...pointer, buttons: 0 });
    fire(MouseEvent, "mouseup", { ...base, buttons: 0 });
    fire(MouseEvent, "click", { ...base, buttons: 0 });
  }

  async function waitFor(find, timeout = 2000) {
    const deadline = Date.now() + timeout;
    do {
      const found = find();
      if (found) return found;
      await wait(120);
    } while (Date.now() < deadline);
    return null;
  }

  function closeUnitMenu() {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  }

  const entryKey = (entry) => `${entry.text}|${Math.round(entry.rect.left)}|${Math.round(entry.rect.top)}|${Math.round(entry.rect.width)}|${Math.round(entry.rect.height)}`;

  async function chooseUnitOnce(field, unit) {
    const button = unitButtonFor(field);
    if (!button) return false;
    const group = UNIT_GROUPS.plotas.includes(unit) ? "plotas" : "ilgis";
    const baseline = new Set(menuEntries().map(entryKey));
    const freshEntry = (text) => {
      const matches = menuEntries().filter((entry) => entry.text === text);
      return matches.find((entry) => !baseline.has(entryKey(entry))) || null;
    };
    firePointer(button);
    let groupEntry = await waitFor(() => freshEntry(group), 1800);
    if (!groupEntry) {
      button.click();
      groupEntry = await waitFor(() => freshEntry(group), 1500);
    }
    if (!groupEntry) {
      groupEntry = menuEntries().find((entry) => entry.text === group) || null;
    }
    if (!groupEntry) {
      closeUnitMenu();
      return false;
    }
    const groupKey = entryKey(groupEntry);
    const freshUnit = (text) => {
      const matches = menuEntries().filter((entry) => entry.text === text);
      return matches.find((entry) => entryKey(entry) !== groupKey && !baseline.has(entryKey(entry))) || null;
    };
    firePointer(groupEntry.element, { hover: true });
    await wait(180);
    firePointer(groupEntry.element);
    let unitEntry = await waitFor(() => freshUnit(plainUnit(unit)), 2000);
    if (!unitEntry) {
      firePointer(groupEntry.element, { hover: true });
      unitEntry = await waitFor(() => freshUnit(plainUnit(unit)), 1500);
    }
    if (!unitEntry) {
      unitEntry = menuEntries().find((entry) => entry.text === plainUnit(unit)) || null;
    }
    if (!unitEntry) {
      closeUnitMenu();
      return false;
    }
    firePointer(unitEntry.element, { hover: true });
    await wait(150);
    firePointer(unitEntry.element);
    const shown = await waitFor(() => {
      const text = plainUnit(unitButtonFor(field)?.textContent || "");
      return text && !text.startsWith("skyrius") ? text : null;
    }, 1200);
    if (!shown) {
      closeUnitMenu();
      return false;
    }
    return shown === plainUnit(unit);
  }

  async function chooseUnit(field, unit) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (await chooseUnitOnce(field, unit)) {
        return true;
      }
      closeUnitMenu();
      await wait(200);
    }
    return false;
  }

  let empties = Array.from(document.querySelectorAll(selector)).filter(isFillable);
  const activeIndex = empties.indexOf(activeElement);
  if (activeIndex > 0) {
    empties = empties.slice(activeIndex);
  }

  if (answers.length > empties.length && empties.length > 0) {
    const everyField = Array.from(document.querySelectorAll(selector)).filter((field) => {
      const style = window.getComputedStyle(field);
      return field.getClientRects().length > 0 && style.visibility !== "hidden" && style.display !== "none";
    });
    if (everyField.length === answers.length) {
      answers = answers.filter((_, index) => empties.includes(everyField[index]));
    } else {
      answers = answers.slice(answers.length - empties.length);
    }
  }

  const positional = answers.length > 1;
  let filled = 0;
  let nextAnswer = 0;
  const typedFields = [];
  const unitJobs = [];
  const trustedJobs = [];
  for (const field of empties) {
    if (nextAnswer >= answers.length) {
      break;
    }

    let value = answers[nextAnswer].replace(/[\u2212\u2012\u2013\u2014]/g, "-");
    let unit = "";
    if (unitButtonFor(field)) {
      const split = splitUnitValue(value);
      value = split.value;
      unit = split.unit;
    }
    if (field instanceof HTMLInputElement && field.type === "number") {
      value = value.replace(/\s+/g, "").replace(",", ".");
      if (!/^[+-]?\d+(?:\.\d+)?$/.test(value)) {
        if (positional) {
          nextAnswer += 1;
        }
        continue;
      }
    }

    if (method === "trusted") {
      const rect = field.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        if (positional) {
          nextAnswer += 1;
        }
        continue;
      }
      trustedJobs.push({
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
        value
      });
      if (unit) {
        field.setAttribute("data-scorp-unit", unit);
        unitJobs.push({ field, unit });
      }
      filled += 1;
      nextAnswer += 1;
      continue;
    }

    await typeValue(field, value);
    typedFields.push({ field, value });
    if (unit) unitJobs.push({ field, unit });
    filled += 1;
    nextAnswer += 1;
    await wait(positional ? 350 : 15);
  }

  if (method === "trusted") {
    return {
      filled,
      checked: false,
      reverted: 0,
      units: 0,
      unitPending: unitJobs.length,
      jobs: trustedJobs
    };
  }

  const plain = (text) => String(text || "").replace(/[\u2212\u2012\u2013\u2014]/g, "-").replace(/\s+/g, "");
  const sameText = (a, b) => plain(a) === plain(b);
  let reverted = 0;
  for (let round = 0; round < 3 && typedFields.length; round += 1) {
    await wait(350);
    const lost = typedFields.filter(({ field, value }) => !sameText(readValue(field), value));
    reverted = lost.length;
    if (!lost.length) {
      break;
    }
    for (const { field, value } of lost) {
      field.focus({ preventScroll: true });
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
        field.select();
      } else {
        document.execCommand("selectAll");
      }
      document.execCommand("insertText", false, value);
      if (!sameText(readValue(field), value)) {
        setValueDirectly(field, value);
      }
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  let units = 0;
  for (const job of unitJobs) {
    let done = false;
    try {
      done = await chooseUnit(job.field, job.unit);
    } catch (error) {
      console.warn("Could not pick the unit:", error);
    }
    if (done) {
      units += 1;
    } else {
      job.field.setAttribute("data-scorp-unit", job.unit);
    }
    await wait(180);
  }

  let checked = false;
  const allFieldsFilled = empties.every((field) => readValue(field)?.trim());
  const allUnitsChosen = units === unitJobs.length;
  if (filled > 0 && allUnitsChosen && (filled === answers.length || filled === empties.length) && allFieldsFilled) {
    await wait(positional ? 100 : 50);
    const buttonText = (element) =>
      (element instanceof HTMLInputElement ? element.value : element.textContent || "").replace(/\s+/g, " ").trim();
    const findCheckButton = () => Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]'))
      .find((element) => {
        const style = window.getComputedStyle(element);
        return /^patikrinti$/i.test(buttonText(element)) &&
          element.getClientRects().length > 0 &&
          style.visibility !== "hidden" &&
          style.display !== "none" &&
          !element.disabled &&
          element.getAttribute("aria-disabled") !== "true";
      });
    let checkButton = findCheckButton();
    for (let i = 0; i < 10 && !checkButton; i += 1) {
      await wait(100);
      checkButton = findCheckButton();
    }
    if (checkButton) {
      for (const { field } of typedFields) {
        if (document.activeElement === field) {
          field.blur();
        }
      }
      await wait(120);
      checkButton.focus({ preventScroll: true });
      checkButton.click();
      checked = true;
    }
  }
  return { filled, checked, reverted, units, unitPending: unitJobs.length - units };
}

function scorpUnitProbe() {
  const units = ["mm²", "cm²", "dm²", "km²", "m²", "dam", "ha", "mm", "cm", "dm", "hm", "km", "a", "m"];
  const plain = (value) => String(value ?? "").replace(/²/g, "2").replace(/[\s›‹<>▾▼]/g, "").toLowerCase();
  const place = (element) => {
    const rect = element.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  };
  const isVisible = (element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width < 6 || rect.height < 6) return false;
    const style = window.getComputedStyle(element);
    return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity) !== 0;
  };
  const unitButtonFor = (field) => {
    const rect = field.getBoundingClientRect();
    if (!rect.height) return null;
    let best = null;
    let bestDistance = Infinity;
    for (const button of Array.from(document.querySelectorAll('button, [role="button"], [aria-haspopup]'))) {
      if (button === field || button.contains(field)) continue;
      const text = plain(button.textContent || button.getAttribute("aria-label") || "");
      if (!text.startsWith("skyrius") && !units.some((unit) => text === plain(unit))) continue;
      const buttonRect = button.getBoundingClientRect();
      if (buttonRect.width < 10 || buttonRect.height < 10) continue;
      const style = window.getComputedStyle(button);
      if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
      if (Math.abs((buttonRect.top + buttonRect.height / 2) - (rect.top + rect.height / 2)) > Math.max(48, rect.height)) continue;
      if (buttonRect.left < rect.right - 8) continue;
      const distance = buttonRect.left - rect.right;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = button;
      }
    }
    return best;
  };
  const jobs = [];
  for (const field of Array.from(document.querySelectorAll("[data-scorp-unit]"))) {
    const unit = field.getAttribute("data-scorp-unit") || "";
    if (!field.dataset.scorpUnitId) {
      field.dataset.scorpUnitId = Math.random().toString(36).slice(2, 10);
    }
    const button = unitButtonFor(field);
    if (!button) {
      field.removeAttribute("data-scorp-unit");
      continue;
    }
    const state = plain(button.textContent || button.getAttribute("aria-label") || "");
    if (state === plain(unit)) {
      field.removeAttribute("data-scorp-unit");
      continue;
    }
    const rect = button.getBoundingClientRect();
    if (rect.top < 8 || rect.bottom > window.innerHeight - 8 || rect.left < 4 || rect.right > window.innerWidth - 4) {
      button.scrollIntoView({ block: "center", inline: "center" });
    }
    jobs.push({ id: field.dataset.scorpUnitId, unit, state, ...place(button) });
  }
  const entries = [];
  if (jobs.length) {
    for (const element of Array.from(document.querySelectorAll("body *"))) {
      if (element.closest("[data-scorp-unit]")) continue;
      const text = plain(element.textContent || "");
      if (!text || text.length > 12) continue;
      if (Array.from(element.children).some((child) => plain(child.textContent || "") === text)) continue;
      if (!isVisible(element)) continue;
      entries.push({ text, ...place(element) });
    }
  }
  return { jobs, entries };
}

function scorpDropUnitJob(id) {
  for (const field of Array.from(document.querySelectorAll("[data-scorp-unit]"))) {
    if (field.dataset.scorpUnitId === id) {
      field.removeAttribute("data-scorp-unit");
    }
  }
  return true;
}

function scorpClearUnitMarks() {
  for (const field of Array.from(document.querySelectorAll("[data-scorp-unit]"))) {
    field.removeAttribute("data-scorp-unit");
  }
  return true;
}

async function pickUnitsTrusted(tabId) {
  const target = { tabId };
  const probe = async () => {
    const [result] = await chrome.scripting.executeScript({ target: { tabId }, func: scorpUnitProbe });
    return result?.result || { jobs: [], entries: [] };
  };
  let initial;
  try {
    initial = await probe();
  } catch (error) {
    console.warn("Could not look for unit menus:", error);
    return { picked: 0, failed: 0 };
  }
  if (!initial.jobs.length) {
    return { picked: 0, failed: 0 };
  }
  const mouse = (type, x, y, buttons) => chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", {
    type,
    x,
    y,
    button: type === "mouseMoved" ? "none" : "left",
    buttons,
    clickCount: type === "mouseMoved" ? 0 : 1
  });
  const move = async (x, y) => {
    await mouse("mouseMoved", x, y, 0);
    await sleep(90);
  };
  const press = async (x, y) => {
    await move(x, y);
    await mouse("mousePressed", x, y, 1);
    await sleep(80);
    await mouse("mouseReleased", x, y, 0);
    await sleep(260);
  };
  const escape = async () => {
    for (const type of ["keyDown", "keyUp"]) {
      await chrome.debugger.sendCommand(target, "Input.dispatchKeyEvent", {
        type,
        key: "Escape",
        code: "Escape",
        windowsVirtualKeyCode: 27,
        nativeVirtualKeyCode: 27
      });
    }
    await sleep(200);
  };
  const keyOf = (entry) => `${entry.text}|${entry.x}|${entry.y}`;
  let picked = 0;
  const failures = [];
  try {
    await chrome.debugger.attach(target, "1.3");
  } catch (error) {
    let remaining = initial.jobs.length;
    try {
      remaining = (await probe()).jobs.length || remaining;
    } catch (probeError) {
    }
    try {
      await chrome.scripting.executeScript({ target: { tabId }, func: scorpClearUnitMarks });
    } catch (cleanupError) {
    }
    return { picked: 0, failed: remaining, unavailable: true };
  }
  try {
    await escape();
    const attempts = new Map();
    for (let guard = 0; guard < 24; guard += 1) {
      const start = await probe();
      const job = start.jobs[0];
      if (!job) break;
      const tries = attempts.get(job.id) || 0;
      if (tries >= 2) {
        failures.push(job);
        await escape();
        await chrome.scripting.executeScript({ target: { tabId }, func: scorpDropUnitJob, args: [job.id] });
        continue;
      }
      attempts.set(job.id, tries + 1);
      const baseline = new Set(start.entries.map(keyOf));
      const fresh = (entries, text) => entries.find((entry) => entry.text === text && !baseline.has(keyOf(entry)));
      await press(job.x, job.y);
      const group = UNIT_GROUPS.plotas.includes(job.unit) ? "plotas" : "ilgis";
      let groupEntry = null;
      for (let i = 0; i < 12 && !groupEntry; i += 1) {
        groupEntry = fresh((await probe()).entries, group);
        if (!groupEntry) await sleep(160);
      }
      if (!groupEntry) {
        await escape();
        continue;
      }
      await move(groupEntry.x, groupEntry.y);
      await press(groupEntry.x, groupEntry.y);
      let unitEntry = null;
      for (let i = 0; i < 12 && !unitEntry; i += 1) {
        unitEntry = fresh((await probe()).entries, plainUnit(job.unit));
        if (!unitEntry) await sleep(160);
      }
      if (!unitEntry) {
        await escape();
        continue;
      }
      await move(unitEntry.x, unitEntry.y);
      await press(unitEntry.x, unitEntry.y);
      const after = await probe();
      if (!after.jobs.some((pending) => pending.id === job.id)) {
        picked += 1;
      } else {
        await escape();
      }
    }
    let leftover = 0;
    try {
      leftover = (await probe()).jobs.length;
    } catch (probeError) {
    }
    await chrome.scripting.executeScript({ target: { tabId }, func: scorpClearUnitMarks });
    return { picked, failed: failures.length + leftover };
  } catch (error) {
    console.warn("Could not pick the unit with real mouse input:", error);
    return { picked, failed: failures.length };
  } finally {
    try {
      await chrome.debugger.detach(target);
    } catch (error) {
    }
  }
}

function cdpKeyInfo(character) {
  if (/^[0-9]$/.test(character)) {
    return { key: character, code: `Digit${character}`, vk: 48 + Number(character), modifiers: 0 };
  }
  if (/^[a-z]$/i.test(character)) {
    const upper = character.toUpperCase();
    return {
      key: character,
      code: `Key${upper}`,
      vk: upper.charCodeAt(0),
      modifiers: /^[A-Z]$/.test(character) ? 8 : 0
    };
  }
  const named = {
    "-": { key: "-", code: "Minus", vk: 189, modifiers: 0 },
    "+": { key: "+", code: "Equal", vk: 187, modifiers: 8 },
    "=": { key: "=", code: "Equal", vk: 187, modifiers: 0 },
    ".": { key: ".", code: "Period", vk: 190, modifiers: 0 },
    ",": { key: ",", code: "Comma", vk: 188, modifiers: 0 },
    "/": { key: "/", code: "Slash", vk: 191, modifiers: 0 },
    " ": { key: " ", code: "Space", vk: 32, modifiers: 0 },
    "(": { key: "(", code: "Digit9", vk: 57, modifiers: 8 },
    ")": { key: ")", code: "Digit0", vk: 48, modifiers: 8 },
    "^": { key: "^", code: "Digit6", vk: 54, modifiers: 8 },
    "*": { key: "*", code: "Digit8", vk: 56, modifiers: 8 },
    "_": { key: "_", code: "Minus", vk: 189, modifiers: 8 },
    ":": { key: ":", code: "Semicolon", vk: 186, modifiers: 8 },
    ";": { key: ";", code: "Semicolon", vk: 186, modifiers: 0 },
    "!": { key: "!", code: "Digit1", vk: 49, modifiers: 8 },
    "<": { key: "<", code: "Comma", vk: 188, modifiers: 8 },
    ">": { key: ">", code: "Period", vk: 190, modifiers: 8 }
  };
  return named[character] || null;
}

async function typeJobsTrusted(tabId, jobs) {
  const list = Array.isArray(jobs)
    ? jobs.filter((job) => job && Number.isFinite(job.x) && Number.isFinite(job.y))
    : [];
  if (!list.length) {
    return { ok: true, typed: 0 };
  }
  const target = { tabId };
  try {
    await chrome.debugger.attach(target, "1.3");
  } catch (error) {
    return { ok: false, unavailable: true };
  }
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params);
  const pressKey = async (info, text) => {
    const data = {
      key: info.key,
      code: info.code,
      windowsVirtualKeyCode: info.vk,
      nativeVirtualKeyCode: info.vk,
      modifiers: info.modifiers || 0
    };
    await send("Input.dispatchKeyEvent", text === undefined
      ? { type: "rawKeyDown", ...data }
      : { type: "keyDown", ...data, text, unmodifiedText: text });
    await sleep(18);
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...data });
    await sleep(18);
  };
  try {
    for (const job of list) {
      const x = Math.round(job.x);
      const y = Math.round(job.y);
      const value = String(job.value ?? "");
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0, clickCount: 0 });
      await sleep(40);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
      await sleep(60);
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
      await sleep(160);
      await pressKey({ key: "a", code: "KeyA", vk: 65, modifiers: 2 });
      await sleep(50);
      await pressKey({ key: "Backspace", code: "Backspace", vk: 8, modifiers: 0 });
      await sleep(70);
      for (const character of Array.from(value)) {
        const info = cdpKeyInfo(character);
        if (info) {
          await pressKey(info, character);
        } else {
          await send("Input.insertText", { text: character });
          await sleep(30);
        }
      }
      await sleep(160);
    }
    return { ok: true, typed: list.length };
  } catch (error) {
    console.warn("Could not type with real keyboard input:", error);
    return { ok: false, error };
  } finally {
    try {
      await chrome.debugger.detach(target);
    } catch (error) {
    }
  }
}

function blurActiveFieldInPage() {
  const active = document.activeElement;
  if (!active || active === document.body) {
    return false;
  }
  const isField = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ||
    active.isContentEditable || active.getAttribute("role") === "textbox";
  if (!isField) {
    return false;
  }
  active.blur();
  return true;
}

async function blurActiveAnswerField(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: blurActiveFieldInPage });
    await sleep(140);
  } catch (error) {
    console.warn("Could not blur the answer field:", error);
  }
}

async function fillAnswersTrusted(tabId, values) {
  try {
    await chrome.scripting.executeScript({ target: { tabId }, func: scrollEmptyFieldsIntoView });
    await sleep(180);
  } catch (error) {
    console.warn("Could not scroll the answer field into view:", error);
  }
  const [prep] = await chrome.scripting.executeScript({
    target: { tabId },
    func: fillEmptyAnswerFields,
    args: [values, "trusted"]
  });
  const data = prep?.result || {};
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];
  if (!jobs.length) {
    return { filled: 0, checked: false, reverted: 0, units: 0, unitPending: 0 };
  }
  const typed = await typeJobsTrusted(tabId, jobs);
  if (!typed?.ok) {
    return { unavailable: true };
  }
  return {
    filled: Number(data.filled) || jobs.length,
    checked: false,
    reverted: 0,
    units: 0,
    unitPending: Number(data.unitPending) || 0
  };
}

function startAutoSolve() {
  autoSolveEnabled = true;
  autoSolveErrors = 0;
  autoBlockedUntil = 0;
  autoLastClickAt = 0;
  autoPressedCheckAt = 0;
  autoNextSeenAt = 0;
  resetGameState();
  pairsAttempts = new Map();
  pairsDoneSignature = "";
  resetExerciseMemory();
  autoExerciseSeenAt = 0;
  autoPlayClickAt = 0;
  autoPlayClicks = 0;
  autoStartClickAt = 0;
  autoStartClicks = 0;
  autoDifficultyClickAt = 0;
  autoDifficultyClicks = 0;
  autoIdleSince = 0;
  autoIdleNotified = false;
  clearInterval(autoSolveTimer);
  autoSolveTimer = setInterval(() => void autoSolveTick(), 250);
  setStatus("Auto-solve is on. Open an exercise and it will take it from there.", false);
}

function stopAutoSolve(message, isError) {
  autoSolveEnabled = false;
  carStop();
  clearInterval(autoSolveTimer);
  autoSolveTimer = undefined;
  if (autoSolveToggle.checked) {
    autoSolveToggle.checked = false;
    animateSwitch(autoSolveToggle);
  }
  setStatus(message, isError);
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function scrollSetPictureIntoView() {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let best = null;
  for (const element of document.querySelectorAll("img, canvas")) {
    if (!element.getClientRects().length) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 220 || rect.height < 110) continue;
    if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= window.innerWidth || rect.top >= window.innerHeight) continue;
    const area = rect.width * rect.height;
    if (!best || area > best.area) best = { element, area };
  }
  if (!best) return false;
  const rect = best.element.getBoundingClientRect();
  if (rect.top < 30 || rect.bottom > window.innerHeight - 30) {
    best.element.scrollIntoView({ block: "center", inline: "center" });
    await wait(300);
  }
  return true;
}

async function clickPointsTrusted(tabId, points) {
  const target = { tabId };
  try {
    await chrome.debugger.attach(target, "1.3");
  } catch (error) {
    return false;
  }
  try {
    for (const point of points) {
      const x = Math.round(point.x);
      const y = Math.round(point.y);
      await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0, clickCount: 0 });
      await sleep(45);
      await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
      await sleep(55);
      await chrome.debugger.sendCommand(target, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
      await sleep(140);
    }
    return true;
  } catch (error) {
    console.warn("Could not click the picture with trusted input:", error);
    return false;
  } finally {
    try {
      await chrome.debugger.detach(target);
    } catch (error) {
    }
  }
}

async function playImagePickStep(tab, page) {
  const pressCheck = async () => {
    for (let i = 0; i < 8; i += 1) {
      const [click] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickExerciseButton, args: ["Patikrinti"] });
      if (click?.result === true) {
        return true;
      }
      await sleep(150);
    }
    return false;
  };
  const question = page.gridQuestion || page.gridTitle || "";
  const key = `image|${question || page.gridSignature || ""}`;
  if (imagePickKey === key) {
    if (imagePickPressedAt > 0 && Date.now() - imagePickPressedAt > 12000) {
      imagePickKey = "";
      imagePickPressedAt = 0;
      await handleMistake(tab, "the checker rejected the marked values", { skipReview: true });
      return;
    }
    if (imagePickPressedAt === 0 && await pressCheck()) {
      imagePickPressedAt = Date.now();
      autoPressedCheckAt = imagePickPressedAt;
      autoLastClickAt = imagePickPressedAt;
      setStatus('Auto: marked the values and pressed "Patikrinti".', false, "solving");
    }
    return;
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scrollSetPictureIntoView });
    await sleep(300);
  } catch (error) {
  }
  const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: inspectExercisePage });
  const fresh = injection?.result;
  if (!autoSolveEnabled) {
    return;
  }
  const info = fresh?.imagePick;
  if (!info) {
    handleAutoFailure("I cannot find the picture of this exercise any more.");
    return;
  }
  const task = fresh.gridQuestion || question;
  let picks = [];
  if (info.source === "dom" && info.points.length >= 3) {
    const valuePoints = info.points.filter((point) => parseNumberValue(point.text));
    const usable = valuePoints.length >= 3 ? valuePoints : info.points;
    const texts = usable.map((point) => point.text);
    const local = typeof solveGridSetMembershipLocally === "function" ? solveGridSetMembershipLocally(task, texts) : null;
    if (local) {
      picks = usable.filter((point) => local.includes(point.text));
      setStatus("Auto: worked out every value on the picture and marked the ones in the set.", false, "solving");
    } else {
      try {
        const response = await chrome.runtime.sendMessage({
          type: "MATH_SOLVER_GRID_SOLVE",
          windowId: tab.windowId,
          question: task,
          title: fresh.gridTitle || "",
          tiles: texts,
          rejected: [],
          retry: true
        });
        if (response?.ok && Array.isArray(response.numbers)) {
          const wanted = new Set(response.numbers.map((value) => String(value)));
          picks = info.points.filter((point) => wanted.has(point.text));
        }
      } catch (error) {
        console.warn("Could not ask the model which values to mark:", error);
      }
    }
  }
  if (!picks.length) {
    setStatus("Auto: reading the values on the picture...", false, "solving");
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_IMAGE_PICK",
        windowId: tab.windowId,
        question: task,
        rect: info.rect,
        taskRect: info.taskRect || null,
        viewportWidth: fresh.viewportWidth || window.innerWidth
      });
    } catch (error) {
      console.warn("Could not read the values on the picture:", error);
    }
    if (!autoSolveEnabled) {
      return;
    }
    if (!response?.ok || !Array.isArray(response.items) || !response.items.length) {
      handleAutoFailure(response?.message || "Could not read the values on the picture.");
      return;
    }
    const readQuestion = response.question || task;
    const local = typeof solveGridSetMembershipLocally === "function"
      ? solveGridSetMembershipLocally(readQuestion, response.items.map((item) => item.text))
      : null;
    const chosen = local
      ? response.items.filter((item) => local.includes(item.text))
      : response.items.filter((item) => item.ok === true);
    picks = chosen
      .map((item) => ({
        x: Math.round(info.rect.x + Number(item.cx) * info.rect.width),
        y: Math.round(info.rect.y + Number(item.cy) * info.rect.height)
      }))
      .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
    if (picks.length) {
      setStatus("Auto: found the values on the picture and marked the ones in the set.", false, "solving");
    }
  }
  picks = picks.filter((point, index) =>
    picks.findIndex((other) => Math.abs(other.x - point.x) <= 6 && Math.abs(other.y - point.y) <= 6) === index
  );
  if (!picks.length) {
    handleAutoFailure("None of the values on the picture fit the task.");
    return;
  }
  if (!(await clickPointsTrusted(tab.id, picks))) {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickManyPointsInPage, args: [picks, 140] });
  }
  imagePickKey = key;
  imagePickPressedAt = 0;
  autoLastClickAt = Date.now();
  await sleep(220);
  if (await pressCheck()) {
    imagePickPressedAt = Date.now();
    autoPressedCheckAt = imagePickPressedAt;
    autoLastClickAt = imagePickPressedAt;
    setStatus('Auto: marked the values and pressed "Patikrinti".', false, "solving");
  }
}

async function autoSolveTick() {
  if (!autoSolveEnabled || autoSolveBusy || manualSelectionActive || Date.now() < autoBlockedUntil) {
    return;
  }
  autoSolveBusy = true;
  try {
    await memoryReady;
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !isSupportedPage(tab.url) || !isLessonPage(tab.url)) {
      return;
    }
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: inspectExercisePage
    });
    const page = injection?.result;
    if (!page || !autoSolveEnabled || manualSelectionActive) {
      return;
    }

    const now = Date.now();
    if (!page.startButton) {
      autoStartClickAt = 0;
      autoStartClicks = 0;
    }
    if (!page.difficultyButton) {
      autoDifficultyClickAt = 0;
      autoDifficultyClicks = 0;
    }

    if (page.hasNextExercise || page.hasNext || page.hasRetry) {
      carStop();
    } else if (carRun || page.carStart) {
      autoIdleSince = 0;
      if (!carRun) {
        void carGameLoop(tab);
      }
      return;
    }

    if (page.isIncorrect && page.healthRemaining === 0) {
      autoIdleSince = 0;
      if (now - autoLastClickAt >= 1500) {
        await handleMistake(tab, "no tries remain", { skipReview: true });
      }
      return;
    }

    if (page.hasNextExercise) {
      autoIdleSince = 0;
      if (!autoExerciseSeenAt) {
        autoExerciseSeenAt = now;
      }
      const seenFor = now - autoExerciseSeenAt;
      const readyToLeave = seenFor >= AUTO_RESULTS_MIN_MS && (page.saved || seenFor >= AUTO_RESULTS_MAX_MS);
      if (readyToLeave && now - autoLastClickAt >= AUTO_CLICK_DELAY_MS) {
        const [click] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: clickExerciseButton,
          args: ["Kitas pratimas"]
        });
        if (click?.result) {
          autoLastClickAt = Date.now();
          autoExerciseSeenAt = 0;
          autoPlayClicks = 0;
          resetExerciseMemory();
          resetGameState();
          setStatus('Auto: pressed "Kitas pratimas". Waiting for the next exercise...', false, "solving");
        }
      }
      return;
    }
    autoExerciseSeenAt = 0;

    if (page.hasRetry) {
      autoIdleSince = 0;
      if (now - autoLastClickAt < 1500) {
        return;
      }
      await handleMistake(tab, "the checker rejected the answer");
      return;
    }

    if (page.hasNext) {
      if (!autoNextSeenAt) {
        autoNextSeenAt = now;
      }
      const pressedRecently = autoPressedCheckAt > 0 && now - autoPressedCheckAt < 20000;
      const waitStart = pressedRecently ? autoPressedCheckAt : autoNextSeenAt;
      if (now - waitStart < AUTO_NEXT_DELAY_MS || now - autoLastClickAt < AUTO_NEXT_DELAY_MS) {
        return;
      }
      const [click] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickExerciseButton,
        args: ["Kitas"]
      });
      if (click?.result) {
        autoLastClickAt = Date.now();
        autoPressedCheckAt = 0;
        autoNextSeenAt = 0;
        rememberAccepted();
        reloadStreak = 0;
        setStatus('Auto: pressed "Kitas". Waiting for the next exercise...', false, "solving");
      }
      return;
    }
    autoNextSeenAt = 0;

    if (page.hasCheck && page.emptyFields > 0 && page.grid.length < 4 && now - autoLastClickAt >= AUTO_SETTLE_MS) {
      autoIdleSince = 0;
      await solveCurrentExercise(tab, page);
      return;
    }

    if (page.hasCheck && page.emptyFields === 0 && page.grid.length < 4 && !page.hasNext && !page.hasRetry &&
        (!autoPressedCheckAt || now - autoPressedCheckAt > 20000) && now - autoLastClickAt >= AUTO_SETTLE_MS) {
      autoIdleSince = 0;
      const [click] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickExerciseButton,
        args: ["Patikrinti"]
      });
      if (click?.result) {
        autoPressedCheckAt = Date.now();
        autoLastClickAt = autoPressedCheckAt;
        setStatus('Auto: pressed "Patikrinti".', false, "solving");
      }
      return;
    }

    if (now - autoLastClickAt < AUTO_SETTLE_MS) {
      return;
    }

    if (page.difficultyButton) {
      autoIdleSince = 0;
      await pressDifficultyButton(tab, page.difficultyButton);
      return;
    }

    if (page.isSort) {
      autoIdleSince = 0;
      await playSortStep(tab, page);
      return;
    }

    if (page.imagePick) {
      autoIdleSince = 0;
      await playImagePickStep(tab, page);
      return;
    }

    if (page.grid.length >= 4 && (page.gridQuestion || page.gridVisual)) {
      autoIdleSince = 0;
      await playGridStep(tab, page);
      return;
    }

    if (page.matrix?.rows.length >= 3) {
      autoIdleSince = 0;
      await playMatrixStep(tab, page);
      return;
    }

    if (page.choices.length >= 2) {
      autoIdleSince = 0;
      await playChoiceStep(tab, page);
      return;
    }

    if (page.isPairs && page.bubbles.length >= 2) {
      autoIdleSince = 0;
      if (autoPressedCheckAt > 0 && now - autoPressedCheckAt < PAIRS_RESULT_WAIT_MS) {
        return;
      }
      const signature = bubbleSignature(page.bubbles);
      if (pairsDoneSignature === signature) {
        if (page.hasCheck) {
          const [click] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: clickExerciseButton,
            args: ["Patikrinti"]
          });
          if (click?.result) {
            autoPressedCheckAt = Date.now();
            autoLastClickAt = autoPressedCheckAt;
            pairsDoneSignature = "";
            setStatus('Auto: pressed "Patikrinti".', false, "solving");
          }
          return;
        }
        if (now - pairsDoneAt < 8000) {
          return;
        }
        pairsDoneSignature = "";
      }
      if (page.bubbles.length === 2) {
        await pairLastTwo(tab, page, signature);
      } else if (page.bubbles.length >= 4) {
        await solvePairsStep(tab, page);
      }
      return;
    }

    if (page.startButton) {
      autoIdleSince = 0;
      await pressStartButton(tab, page.startButton);
      return;
    }

    if (page.options.length >= 2) {
      autoIdleSince = 0;
      autoPlayClicks = 0;
      await playGameStep(tab, page);
      return;
    }

    if (page.playButton) {
      autoIdleSince = 0;
      await pressPlayButton(tab, page.playButton);
      return;
    }

    if (!autoIdleSince) {
      autoIdleSince = now;
      autoIdleNotified = false;
    } else if (!autoIdleNotified && now - autoIdleSince > 10000) {
      autoIdleNotified = true;
      setStatus(`Auto: waiting. This screen is not a type I can solve yet (found ${page.grid.length} tiles, ${page.choices.length} choices, ${page.bubbles.length} cards, ${page.options.length} answers).`, false);
    }
  } catch (error) {
    console.error("Auto-solve step failed:", error);
  } finally {
    autoSolveBusy = false;
  }
}

function verifyDependentFields(taskKey, answerText, formIndex = 0, acceptedText) {
  const fields = parseFieldAnswers(MathSolverUtils.normalizeAnswerText(answerText || ""));
  if (fields.length !== 2) {
    return null;
  }
  const text = String(taskKey || "").replace(/[\u2212\u2012\u2013\u2014]/g, "-");
  const definition = text.match(/[A-Za-z]\s*\(\s*([a-z](?:\s*,\s*[a-z])*)\s*\)\s*=/);
  const call = text.match(/[A-Za-z]\s*\(\s*(-?\d+(?:[.,]\d+)?(?:\s*,\s*-?\d+(?:[.,]\d+)?)*)\s*\)\s*=/);
  if (!definition || !call) {
    return null;
  }
  const names = definition[1].split(",").map((name) => name.trim());
  const numbers = call[1].split(",").map((value) => MathSolverUtils.parseRationalText(value));
  if (names.length !== numbers.length || numbers.some((value) => !value)) {
    return null;
  }
  const variables = Object.fromEntries(names.map((name, index) => [name, numbers[index]]));
  const value = MathSolverUtils.evaluateExpression(fields[0], variables);
  if (!value) {
    return null;
  }
  const forms = MathSolverUtils.rationalForms(value, /[.,]\d/.test(call[1]));
  if (formIndex >= forms.length) {
    return { exhausted: true, forms, computed: forms[forms.length - 1], answer: answerText, changed: false };
  }
  let computed = forms[formIndex];
  if (formIndex === 0 && typeof acceptedText === "string") {
    const accepted = parseFieldAnswers(MathSolverUtils.normalizeAnswerText(acceptedText));
    const acceptedValue = accepted.length === 2 ? MathSolverUtils.parseRationalText(accepted[1]) : null;
    if (acceptedValue && acceptedValue.n === value.n && acceptedValue.d === value.d) {
      computed = accepted[1];
    }
  }
  const given = MathSolverUtils.parseRationalText(fields[1]);
  const changed = !given || given.n !== value.n || given.d !== value.d;
  return { answer: `[1] ${fields[0]}\n[2] ${computed}`, changed, computed };
}

async function solveCurrentExercise(tab, page) {
  const memoryKey = retryMemoryKey || `text|${page.taskKey || ""}`;
  retryMemoryKey = "";
  const accepted = correctMemory.get(memoryKey);
  const rejected = mistakeMemory.get(memoryKey) || [];
  let pending = pendingFix.get(memoryKey);
  if (pending && !exactKeys.has(memoryKey)) {
    const ledger = MathSolverLedger.build(rejected);
    pending = MathSolverLedger.applyLocks(pending, ledger);
    if (MathSolverLedger.hasHardViolation(pending, ledger)) {
      pending = undefined;
      pendingFix.delete(memoryKey);
    }
  }
  setStatus(
    typeof accepted === "string"
      ? "Auto: I have solved this one before, using the accepted answer..."
      : pending
        ? "Auto: using the corrected answer from my review of the mistake..."
        : rejected.length
          ? `Auto: rethinking (${rejected.length} earlier answer${rejected.length === 1 ? " was" : "s were"} wrong)...`
          : "Auto: solving...",
    false,
    "solving"
  );
  renderLoadingAnswer();
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: scrollEmptyFieldsIntoView });
  await sleep(150);

  pendingFix.delete(memoryKey);
  const localProduct = !rejected.length && page.emptyFields === 1
    ? MathSolverUtils.solveMonomialProductLocally(`${page.taskContext || ""}\n${page.taskKey || ""}`)
    : null;
  const response = typeof accepted === "string"
    ? { ok: true, answer: accepted }
    : pending
      ? { ok: true, answer: pending }
      : localProduct
        ? { ok: true, answer: localProduct.answer }
        : await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_AUTO_SOLVE",
        tabId: tab.id,
        windowId: tab.windowId,
        wrongAnswers: rejected,
        figure: page.hasFigure === true,
        taskContext: page.taskContext,
        taskScope: memoryKey,
        focusRect: page.focusRect,
        viewportWidth: page.viewportWidth
      });
  if (!autoSolveEnabled || manualSelectionActive) {
    return;
  }
  if (!response?.ok) {
    const problem = response?.message || "Could not solve this exercise.";
    autoSolveErrors += 1;
    renderAnswer("Your solution will appear here.");
    if (autoSolveErrors >= 3 || /API key|out of credit|cannot use this model/i.test(problem)) {
      stopAutoSolve(`Auto-solve stopped: ${problem}`, true);
    } else {
      autoBlockedUntil = Date.now() + 8000;
      setStatus(`Auto: ${problem} Trying again in a few seconds.`, true);
    }
    return;
  }

  autoSolveErrors = 0;
  redoButton.disabled = false;
  if (localProduct) {
    setStatus(`Auto: ${localProduct.expression} = ${localProduct.answer} (computed exactly).`, false, "solving");
  }
  const verification = verifyDependentFields(
    page.taskKey,
    response.answer,
    typedHistory.get(memoryKey)?.size || 0,
    accepted
  );
  if (verification?.exhausted) {
    stopAutoSolve(`Auto-solve paused: the value was typed as ${verification.forms.join(", ")} and the checker rejected every notation. Finish this one by hand, then switch auto-solve on again.`, true);
    return;
  }
  if (verification) {
    response.answer = verification.answer;
    if (verification.changed) {
      setStatus(`Auto: the value of the expression is ${verification.computed} (computed exactly).`, false, "solving");
    }
  }
  const answerFields = parseFieldAnswers(MathSolverUtils.normalizeAnswerText(response.answer || ""));
  const lockedFields = verification && answerFields.length > 1
    ? new Set(answerFields.map((_, index) => index).slice(0, -1))
    : undefined;
  const strategyIndex = pickStrategy(memoryKey, answerFields.length ? answerFields : [response.answer || ""], lockedFields);
  const useDollarRetry = dollarRetryPending.has(memoryKey) && !dollarRetryTried.has(memoryKey);
  if (useDollarRetry) {
    dollarRetryPending.delete(memoryKey);
    dollarRetryTried.add(memoryKey);
  }
  const fillStrategy = useDollarRetry ? MATH_DOLLAR_STRATEGY : FILL_STRATEGIES[strategyIndex];
  if (useDollarRetry) {
    setStatus("Auto: the answer was wrong. Trying it once with $$$...$$$ format...", false, "solving");
  } else if (typedHistory.get(memoryKey)?.size) {
    setStatus("Auto: writing the answer differently from the rejected one...", false, "solving");
  }
  const outcome = await showAnswer({
    answer: response.answer,
    tabId: tab.id,
    forceFill: true,
    fillStrategy,
    lockedFields
  });
  lastAttempt = {
    memoryKey,
    summary: currentAnswer,
    data: currentAnswer,
    fields: fieldAnswers.slice(),
    strategyIndex: useDollarRetry ? preferredFill : strategyIndex,
    verified: Boolean(verification),
    answerText: response.answer,
    typedKey: typedText(fieldAnswers.length ? fieldAnswers : [currentAnswer], fillStrategy, lockedFields)
  };
  if (!autoSolveEnabled) {
    return;
  }
  if (outcome?.checked) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
  } else {
    stopAutoSolve("Auto-solve paused: this exercise could not be filled and checked automatically. Finish it by hand, then switch auto-solve on again.", true);
  }
}

function resetExerciseMemory() {
  lastAttempt = null;
  retryMemoryKey = "";
  sortState = null;
  imagePickKey = "";
  imagePickPressedAt = 0;
  reloadStreak = 0;
  pendingFix.clear();
  exactKeys.clear();
  typedHistory.clear();
  dollarRetryPending.clear();
  dollarRetryTried.clear();
}

function rememberAccepted() {
  if (lastAttempt?.choiceSig) {
    gameCorrect.set(lastAttempt.choiceSig, lastAttempt.choiceText);
    lastAttempt = null;
    void persistMemory();
    return;
  }
  if (lastAttempt) {
    correctMemory.set(lastAttempt.memoryKey, lastAttempt.data);
    if (Number.isInteger(lastAttempt.strategyIndex) && lastAttempt.strategyIndex !== preferredFill) {
      preferredFill = lastAttempt.strategyIndex;
      void MathSolverMemory.setFillIndex(preferredFill);
    }
    lastAttempt = null;
    void persistMemory();
  }
}

function resetPageAttemptState() {
  autoPressedCheckAt = 0;
  autoNextSeenAt = 0;
  imagePickKey = "";
  imagePickPressedAt = 0;
  autoPlayClicks = 0;
  autoPlayClickAt = 0;
  autoExerciseSeenAt = 0;
  pairsDoneSignature = "";
  pairsAttempts = new Map();
  lastAttempt = null;
  sortState = null;
  resetGameState();
}

async function reloadTabAndWait(tabId) {
  await chrome.tabs.reload(tabId);
  await sleep(400);
  for (let i = 0; i < 80; i += 1) {
    const current = await chrome.tabs.get(tabId);
    if (current.status === "complete") {
      break;
    }
    await sleep(250);
  }
  await sleep(700);
}

async function refreshAfterMistake(tab, reason) {
  if (!autoSolveEnabled) {
    return;
  }
  reloadStreak += 1;
  if (reloadStreak > MAX_RELOADS_IN_A_ROW) {
    stopAutoSolve(`Auto-solve paused: ${MAX_RELOADS_IN_A_ROW} refreshes in a row without getting further. Finish this one by hand, then switch auto-solve on again.`, true);
    return;
  }
  setStatus(`Auto: ${reason}. Refreshing the page (#${reloadStreak}) and thinking again...`, true, "solving");
  resetPageAttemptState();
  try {
    await reloadTabAndWait(tab.id);
  } catch (error) {
    console.error("Could not refresh the page:", error);
  }
  autoLastClickAt = Date.now();
}

async function retryExerciseAfterMistake(tab, reason) {
  setStatus(`Auto: ${reason}. Pressing "Bandyti dar kartą" and redoing the answers...`, true, "solving");
  try {
    const [click] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: clickRetryButtonInPage
    });
    if (!click?.result) {
      throw new Error('The "Bandyti dar kartą" button is no longer available.');
    }
  } catch (error) {
    console.error("Could not retry the current exercise:", error);
    stopAutoSolve(`Auto-solve paused: could not retry this exercise. ${error.message}`, true);
    return;
  }

  resetPageAttemptState();
  let page = null;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    await sleep(250);
    if (!autoSolveEnabled) {
      return;
    }
    page = await inspectTab(tab.id);
    if (page && !page.retryAvailable && (!page.hasRetry || page.hasCheck)) {
      break;
    }
  }
  if (!page || page.retryAvailable || (page.hasRetry && !page.hasCheck)) {
    stopAutoSolve('Auto-solve paused: the exercise did not reset after pressing "Bandyti dar kartą".', true);
    return;
  }

  if (page.hasCheck && page.emptyFields === 0) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clearAnswerFieldsInPage
      });
    } catch (error) {
      console.error("Could not clear the previous answers after retry:", error);
      stopAutoSolve("Auto-solve paused: could not clear the previous answers for a retry.", true);
      return;
    }
  }
  autoLastClickAt = Date.now();
  setStatus('Auto: retry started. Rethinking and re-entering the answers...', false, "solving");
}

async function recoverAfterMistake(tab, reason, taskMemoryKey = "") {
  if (!autoSolveEnabled) {
    return;
  }
  const page = await inspectTab(tab.id);
  if (page?.healthRemaining === 0) {
    await refreshAfterMistake(tab, reason);
    return;
  }
  if (page?.healthRemaining > 0 && !page.retryAvailable) {
    stopAutoSolve(`Auto-solve paused: ${page.healthRemaining} tries remain, but the retry button could not be found.`, true);
    return;
  }
  if (page?.retryAvailable) {
    retryMemoryKey = taskMemoryKey;
    await retryExerciseAfterMistake(tab, reason);
    return;
  }
  await refreshAfterMistake(tab, reason);
}

async function handleMistake(tab, reason, { skipReview = false } = {}) {
  const attempt = lastAttempt;
  let memoryKey = attempt?.memoryKey || "";
  let summary = attempt?.summary || "";
  let learnedNote = "";
  let triedFields = attempt?.fields || [];
  let keepAnswer = false;
  if (!skipReview && attempt?.verified && attempt.answerText && memoryKey.startsWith("text|")) {
    try {
      const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readMistakeFeedbackInPage });
      const fields = injection?.result?.fields || [];
      const wrong = fields.map((field, index) => (field.state === "wrong" ? index : -1)).filter((index) => index >= 0);
      keepAnswer = wrong.length > 0 && wrong.every((index) => index >= 1);
    } catch (error) {
      console.warn("Could not read the checker's feedback:", error);
    }
  }
  if (keepAnswer) {
    pendingFix.set(memoryKey, attempt.answerText);
    exactKeys.add(memoryKey);
    learnedNote = "the value is right for my expression, so I will type it a different way";
  } else if (!skipReview && (!attempt || memoryKey.startsWith("text|"))) {
    try {
      const learned = await learnFromMistake(tab, attempt);
      if (learned) {
        memoryKey = learned.memoryKey || memoryKey;
        summary = learned.summary || summary;
        learnedNote = learned.note || "";
        if (learned.tried?.length) {
          triedFields = learned.tried;
        }
      }
    } catch (error) {
      console.warn("Could not learn from this mistake:", error);
    }
  }
  if (attempt?.choiceSig) {
    const wrongSet = gameMemory.get(attempt.choiceSig) || new Set();
    wrongSet.add(attempt.choiceText);
    gameMemory.set(attempt.choiceSig, wrongSet);
    gameCorrect.delete(attempt.choiceSig);
    memoryKey = "";
  }
  if (attempt?.memoryKey?.startsWith("matrix|")) {
    try {
      const page = await inspectTab(tab.id);
      if (page?.matrix?.rows?.length) {
        const [marks] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: readMatrixRowVerdictsInPage,
          args: [page.matrix.rows.map((row) => row.map((cell) => ({ x: cell.x, y: cell.y })))]
        });
        const verdicts = Array.isArray(marks?.result) ? marks.result : [];
        const okRows = verdicts.map((verdict, index) => (verdict === "ok" ? index : -1)).filter((index) => index >= 0);
        const wrongRows = verdicts.map((verdict, index) => (verdict === "wrong" ? index : -1)).filter((index) => index >= 0);
        let previous = null;
        try {
          previous = attempt.data ? JSON.parse(attempt.data) : null;
        } catch (error) {
          previous = null;
        }
        if (Array.isArray(previous) && previous.length === page.matrix.rowCount && okRows.length && wrongRows.length) {
          matrixFeedback.set(attempt.memoryKey, { previous, okRows, wrongRows });
          setStatus(`Auto: the checker marked rows ${wrongRows.map((index) => index + 1).join(", ")} wrong. Only those will be changed...`, true, "solving");
        }
      }
    } catch (error) {
      console.warn("Could not read the table's row marks:", error);
    }
  }
  if (attempt?.typedKey && memoryKey) {
    const seen = typedHistory.get(memoryKey) || new Set();
    seen.add(attempt.typedKey);
    typedHistory.set(memoryKey, seen);
  }
  if (!skipReview && memoryKey.startsWith("text|") && !dollarRetryTried.has(memoryKey)) {
    dollarRetryPending.add(memoryKey);
  }
  if (memoryKey && summary) {
    const list = mistakeMemory.get(memoryKey) || [];
    if (!list.includes(summary)) {
      list.push(summary);
    }
    mistakeMemory.delete(memoryKey);
    mistakeMemory.set(memoryKey, list.slice(-MathSolverMemory.LIMITS.maxWrongPerKey));
    correctMemory.delete(memoryKey);
  }
  await persistMemory();
  await recoverAfterMistake(tab, learnedNote ? `${reason}. ${learnedNote}` : reason, memoryKey);
}

async function learnFromMistake(tab, attempt) {
  let feedback = null;
  try {
    const [injection] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readMistakeFeedbackInPage });
    feedback = injection?.result || null;
  } catch (error) {
    console.warn("Could not read the checker's feedback:", error);
  }

  const fields = feedback?.fields || [];
  const tried = fields.length ? fields.map((field) => field.value) : (attempt?.fields || []);
  const hint = feedback?.hint || "";
  const memoryKey = attempt?.memoryKey || (feedback?.taskKey ? `text|${feedback.taskKey}` : "");
  if (!tried.length && !hint) {
    return null;
  }

  const annotated = tried.map((value, index) => {
    const field = fields[index];
    const verdict = field?.state === "wrong" ? "rejected" : field?.state === "ok" ? "accepted" : "verdict unknown";
    return `[${index + 1}] ${value}  (${verdict}${field?.label ? `, field "${field.label}"` : ""})`;
  }).join("\n");
  const summary = [annotated, hint ? `Checker's explanation: ${hint.slice(0, 500)}` : ""].filter(Boolean).join("\n");
  const result = { memoryKey, summary, note: "", tried };

  const { enabled } = await MathSolverMemory.getLessons();
  if (!enabled) {
    return result;
  }

  setStatus("Auto: the checker rejected the answer. Looking at what went wrong...", true, "solving");
  let review = null;
  try {
    const response = await chrome.runtime.sendMessage({
      type: "MATH_SOLVER_REFLECT",
      windowId: tab.windowId,
      task: feedback?.task || "",
      attempt: annotated,
      hint
    });
    review = response?.ok ? response.review : null;
  } catch (error) {
    console.warn("The review of the mistake failed:", error);
  }
  if (!review) {
    return result;
  }

  if (review.lesson) {
    await MathSolverMemory.addLesson({
      lesson: review.lesson,
      cause: review.cause,
      task: feedback?.task,
      hint,
      scope: memoryKey
    });
    result.note = `Learned: ${review.lesson}`;
    renderAnswer([review.cause ? `✗ ${review.cause}` : "", `💡 ${review.lesson}`].filter(Boolean).join("\n"));
  }

  if (memoryKey && review.fields.length && review.fields.length === tried.length) {
    let wrongIndexes = fields.map((field, index) => (field.state === "wrong" ? index : -1)).filter((index) => index >= 0);
    if (!wrongIndexes.length) {
      wrongIndexes = tried.map((_, index) => (fields[index]?.state === "ok" ? -1 : index)).filter((index) => index >= 0);
    }
    const mathWasRight = wrongIndexes.length > 0 &&
      wrongIndexes.every((index) => canonicalValue(review.fields[index]) === canonicalValue(tried[index]));
    if (mathWasRight && wrongIndexes.every((index) => isPlainNumericValue(tried[index]))) {
      result.note = `${result.note ? `${result.note} ` : ""}The review kept the same number, but the checker said it is wrong, so I will solve it again from scratch.`;
      return result;
    }
    if (mathWasRight) {
      result.note = `${result.note ? `${result.note} ` : ""}The value was right, so I will type it a different way.`;
    }
    const repeated = tried.every((value, index) => canonicalValue(value) === canonicalValue(review.fields[index]));
    if (!repeated || mathWasRight) {
      const ledger = MathSolverLedger.build([...(mistakeMemory.get(memoryKey) || []), summary]);
      const fixed = MathSolverLedger.applyLocks(review.fields.map((value, index) => `[${index + 1}] ${value}`).join("\n"), ledger);
      if (MathSolverLedger.hasHardViolation(fixed, ledger)) {
        result.note = `${result.note ? `${result.note} ` : ""}The review went back to a value that was already rejected, so I will solve it again from scratch.`;
      } else {
        pendingFix.set(memoryKey, fixed);
      }
    }
  }
  return result;
}

function resetGameState() {
  gameSignature = "";
  gameExcluded = new Set();
  gameAttempts = 0;
}

async function inspectTab(tabId) {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId },
      func: inspectExercisePage
    });
    return injection?.result || null;
  } catch (error) {
    return null;
  }
}

let lastFailureProblem = "";
let lastFailureAt = 0;
let failureStreak = 0;

function handleAutoFailure(problem) {
  autoSolveErrors += 1;
  renderAnswer("Your solution will appear here.");
  const repeated = problem === lastFailureProblem && Date.now() - lastFailureAt < 120000;
  failureStreak = repeated ? failureStreak + 1 : 1;
  lastFailureProblem = problem;
  lastFailureAt = Date.now();
  const hopeless = /already rejected|kept giving/i.test(problem) && failureStreak >= 2;
  if (hopeless || autoSolveErrors >= 3 || /API key|out of credit|cannot use this model/i.test(problem)) {
    stopAutoSolve(`Auto-solve stopped: ${problem} Finish this one by hand, then switch auto-solve on again.`, true);
  } else {
    autoBlockedUntil = Date.now() + 8000;
    if (!repeated) {
      setStatus(`Auto: ${problem} Trying again in a few seconds.`, true);
    }
  }
}

async function pressPlayButton(tab, point) {
  const now = Date.now();
  if (now - autoPlayClickAt < 2500) {
    return;
  }
  if (autoPlayClicks >= 6) {
    stopAutoSolve("Auto-solve paused: the play button did not start the game. Press it by hand, then switch auto-solve on again.", true);
    return;
  }
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: clickPointInPage,
    args: [point.x, point.y]
  });
  autoPlayClickAt = Date.now();
  autoPlayClicks += 1;
  setStatus("Auto: pressed the play button. Waiting for the game...", false, "solving");
}

async function pressDifficultyButton(tab, point) {
  const now = Date.now();
  if (now - autoDifficultyClickAt < 2500) {
    return;
  }
  if (autoDifficultyClicks >= 6) {
    stopAutoSolve('Auto-solve paused: the difficulty level did not open. Press "Pradedantysis" by hand, then switch auto-solve on again.', true);
    return;
  }
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: clickPointInPage,
    args: [point.x, point.y]
  });
  autoDifficultyClickAt = Date.now();
  autoDifficultyClicks += 1;
  setStatus('Auto: chose the beginner level ("Pradedantysis"). Waiting for the exercise...', false, "solving");
}

async function pressStartButton(tab, point) {
  const now = Date.now();
  if (now - autoStartClickAt < 2500) {
    return;
  }
  if (autoStartClicks >= 6) {
    stopAutoSolve('Auto-solve paused: the "Pradėti" button did not open the exercise. Press it by hand, then switch auto-solve on again.', true);
    return;
  }
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: clickPointInPage,
    args: [point.x, point.y]
  });
  autoStartClickAt = Date.now();
  autoStartClicks += 1;
  setStatus('Auto: pressed "Pradėti". Waiting for the exercise...', false, "solving");
}

async function playGameStep(tab, page) {
  if (page.signature !== gameSignature) {
    gameSignature = page.signature;
    gameAttempts = 0;
  }
  gameExcluded = gameMemory.get(page.signature) || new Set();
  gameMemory.set(page.signature, gameExcluded);
  const options = page.options;
  let remaining = options.map((_, index) => index).filter((index) => !gameExcluded.has(options[index].text));
  if (!remaining.length) {
    gameExcluded.clear();
    gameAttempts = 0;
    void persistMemory();
    remaining = options.map((_, index) => index);
  }

  let choice;
  const knownCorrect = options.findIndex((option) => option.text === gameCorrect.get(page.signature));
  if (knownCorrect >= 0 && remaining.includes(knownCorrect)) {
    choice = knownCorrect;
  } else if (remaining.length === 1) {
    choice = remaining[0];
  } else {
    const excludedPositions = options
      .map((option, index) => (gameExcluded.has(option.text) ? index + 1 : 0))
      .filter(Boolean);
    setStatus(
      gameAttempts ? `Auto: rethinking the jump task (attempt ${gameAttempts + 1})...` : "Auto: solving the jump task...",
      false,
      "solving"
    );
    renderLoadingAnswer();
    const response = await chrome.runtime.sendMessage({
      type: "MATH_SOLVER_AUTO_CHOOSE",
      windowId: tab.windowId,
      optionCount: options.length,
      excluded: excludedPositions,
      retry: gameAttempts > 0 || excludedPositions.length > 0
    });
    if (!autoSolveEnabled) {
      return;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not solve this jump task.");
      return;
    }
    autoSolveErrors = 0;
    choice = Number(response.choice) - 1;
    if (!remaining.includes(choice)) {
      choice = remaining[0];
    }
  }

  const fresh = await inspectTab(tab.id);
  if (!autoSolveEnabled || !fresh || fresh.signature !== page.signature || fresh.options.length !== options.length) {
    return;
  }

  renderAnswer(`Teisingas variantas: ${choice + 1}`);
  const target = fresh.options[choice];
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: clickPointInPage,
    args: [target.x, target.y]
  });
  gameAttempts += 1;
  autoLastClickAt = Date.now();
  setStatus(`Auto: clicked option ${choice + 1}. Checking the jump...`, false, "solving");

  const outcome = await waitForGameProgress(tab.id, page.signature);
  if (outcome === "wrong") {
    gameExcluded.add(options[choice].text);
    gameCorrect.delete(page.signature);
    void persistMemory();
    await recoverAfterMistake(tab, `option ${choice + 1} was wrong (no jump)`);
  } else if (outcome === "progress") {
    gameCorrect.set(page.signature, options[choice].text);
    void persistMemory();
    reloadStreak = 0;
    resetGameState();
    setStatus("Auto: the ball jumped. Next task...", false, "solving");
  }
}

async function playChoiceStep(tab, page) {
  if (page.multi) {
    await playMultiChoiceStep(tab, page);
    return;
  }
  const signature = page.signature;
  const options = page.choices;
  const signAnswer = (() => {
    if (!page.signTask) return "";
    const left = MathSolverUtils.evaluateExpression(page.signTask.left || "");
    const right = MathSolverUtils.evaluateExpression(page.signTask.right || "");
    if (!left || !right) return "";
    const diff = left.n * right.d - right.n * left.d;
    return diff > 0n ? ">" : diff < 0n ? "<" : "=";
  })();
  const pressCheck = async () => {
    if (!page.hasCheck) return false;
    for (let i = 0; i < 8; i += 1) {
      const [click] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickExerciseButton, args: ["Patikrinti"] });
      if (click?.result === true) {
        return true;
      }
      await sleep(150);
    }
    return false;
  };

  if (lastAttempt?.choiceSig === signature) {
    if (autoPressedCheckAt > 0 && Date.now() - autoPressedCheckAt > 12000) {
      await handleMistake(tab, "the checker rejected the answer");
      return;
    }
    if (await pressCheck()) {
      autoPressedCheckAt = Date.now();
      autoLastClickAt = autoPressedCheckAt;
    } else if (Date.now() - lastAttempt.at > 8000) {
      lastAttempt = null;
    }
    return;
  }

  const excluded = gameMemory.get(signature) || new Set();
  gameMemory.set(signature, excluded);
  let remaining = options.map((_, index) => index).filter((index) => !excluded.has(options[index].text));
  if (!remaining.length) {
    excluded.clear();
    remaining = options.map((_, index) => index);
  }

  let choice;
  const signIndex = signAnswer ? options.findIndex((option) => option.text === signAnswer) : -1;
  const known = options.findIndex((option) => option.text === gameCorrect.get(signature));
  if (signIndex >= 0 && remaining.includes(signIndex)) {
    choice = signIndex;
  } else if (known >= 0 && remaining.includes(known)) {
    choice = known;
  } else if (remaining.length === 1) {
    choice = remaining[0];
  } else {
    const excludedPositions = options.map((option, index) => (excluded.has(option.text) ? index + 1 : 0)).filter(Boolean);
    setStatus(excludedPositions.length ? "Auto: rethinking the multiple-choice question..." : "Auto: solving the multiple-choice question...", false, "solving");
    renderLoadingAnswer();
    const response = await chrome.runtime.sendMessage({
      type: "MATH_SOLVER_AUTO_CHOOSE",
      windowId: tab.windowId,
      optionCount: options.length,
      excluded: excludedPositions,
      retry: excludedPositions.length > 0,
      layout: page.choiceLayout || "list"
    });
    if (!autoSolveEnabled) {
      return;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not solve this question.");
      return;
    }
    autoSolveErrors = 0;
    choice = Number(response.choice) - 1;
    if (!remaining.includes(choice)) {
      choice = remaining[0];
    }
  }

  const fresh = await inspectTab(tab.id);
  if (!autoSolveEnabled || !fresh || fresh.signature !== signature || fresh.choices.length !== options.length) {
    return;
  }
  renderAnswer(`Teisingas variantas: ${choice + 1}\n${options[choice].text}`);
  const target = fresh.choices[choice];
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickPointInPage, args: [target.x, target.y] });
  autoLastClickAt = Date.now();
  lastAttempt = {
    memoryKey: `choice|${signature}`,
    summary: `Chose "${options[choice].text}"`,
    data: options[choice].text,
    choiceSig: signature,
    choiceText: options[choice].text,
    at: Date.now()
  };
  await sleep(200);
  if (await pressCheck()) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
    setStatus(`Auto: chose option ${choice + 1} and pressed "Patikrinti".`, false, "solving");
  } else if (!page.hasCheck) {
    setStatus(`Auto: chose option ${choice + 1}.`, false, "solving");
  }
}

const COMBO_SEPARATOR = " \u241F ";
const comboKey = (texts) => texts.slice().sort().join(COMBO_SEPARATOR);

function normalizeMathText(raw) {
  return String(raw ?? "")
    .replace(/\\notin\b/g, " ∉ ")
    .replace(/\\in\b/g, " ∈ ")
    .replace(/\\sqrt\s*\{(\d+)\}/g, "√$1")
    .replace(/\\pi\b/g, "π")
    .replace(/(\d+)\s*\\frac\s*\{(\d+)\}\s*\{(\d+)\}/g, "$1 $2/$3")
    .replace(/\\frac\s*\{(\d+)\}\s*\{(\d+)\}/g, "$1/$2")
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/(\d),(?=\d)/g, "$1.")
    .replace(/\s+/g, " ")
    .trim();
}

function reduceFraction(numerator, denominator) {
  if (!denominator) {
    return null;
  }
  let p = numerator;
  let q = denominator;
  if (q < 0) {
    p = -p;
    q = -q;
  }
  let a = Math.abs(p);
  let b = q;
  while (b) {
    [a, b] = [b, a % b];
  }
  const divisor = a || 1;
  return { p: p / divisor, q: q / divisor };
}

function rationalValue(p, q, decimal = false) {
  const reduced = reduceFraction(p, q);
  return reduced ? { kind: "rational", p: reduced.p, q: reduced.q, decimal } : null;
}

function rationalFromDecimal(text) {
  const negative = text.startsWith("-");
  const body = text.replace(/^[+-]/, "");
  const [whole, fraction = ""] = body.split(".");
  const scale = 10 ** fraction.length;
  const numerator = (Number(whole || "0") * scale + Number(fraction || "0")) * (negative ? -1 : 1);
  return rationalValue(numerator, scale, true);
}

function parseNumberValue(raw) {
  const spaced = normalizeMathText(raw).trim();
  if (!spaced) {
    return null;
  }
  const mixed = spaced.match(/^([+-]?\d+) (\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    const whole = Number(mixed[1]);
    const value = Math.abs(whole) + Number(mixed[2]) / denominator;
    return rationalValue((whole < 0 ? -1 : 1) * Math.round(value * denominator), denominator);
  }
  const text = spaced.replace(/\s+/g, "").replace(/^\+/, "");
  const decimal = text.includes(".");
  let match = text.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (match) {
    return decimal ? rationalFromDecimal(match[1]) : rationalValue(Number(match[1]), 1);
  }
  match = text.match(/^([+-]?\d+)\/(\d+)$/);
  if (match) {
    return rationalValue(Number(match[1]), Number(match[2]));
  }
  match = text.match(/^([+-]?\d*(?:\.\d+)?)[πΠ]$/u);
  if (match) {
    const coefficient = match[1] === "" || match[1] === "+" ? 1 : match[1] === "-" ? -1 : Number(match[1]);
    return coefficient === 0 ? rationalValue(0, 1) : { kind: "irrational", sign: coefficient < 0 ? -1 : 1 };
  }
  match = text.match(/^([+-]?\d*(?:\.\d+)?)√(\d+)$/u);
  if (match) {
    const coefficient = match[1] === "" || match[1] === "+" ? 1 : match[1] === "-" ? -1 : Number(match[1]);
    const radicand = Number(match[2]);
    const root = Math.sqrt(radicand);
    if (coefficient === 0) {
      return rationalValue(0, 1);
    }
    if (Number.isInteger(root)) {
      return rationalValue(coefficient * root, 1);
    }
    return { kind: "irrational", sign: coefficient < 0 ? -1 : 1 };
  }
  return null;
}

function isPrimeNumber(n) {
  if (!Number.isInteger(n) || n < 2) {
    return false;
  }
  for (let divisor = 2; divisor * divisor <= n; divisor += 1) {
    if (n % divisor === 0) {
      return false;
    }
  }
  return true;
}

function setFlagsForValue(value) {
  if (value.kind === "irrational") {
    return { natural: false, prime: false, integer: false, rational: false, real: true, irrational: true };
  }
  const integer = value.q === 1;
  const positive = value.p > 0;
  return {
    natural: integer && positive && !value.decimal,
    prime: integer && positive && !value.decimal && isPrimeNumber(value.p),
    integer,
    rational: true,
    real: true,
    irrational: false
  };
}

function setCategoryOfOption(raw) {
  const text = normalizeMathText(raw).replace(/[.;:]$/, "").trim().toLowerCase();
  if (!text) {
    return "";
  }
  const tail = "(?:\\s+(?:skai\\p{L}*|numbers?))?";
  const patterns = [
    ["natural", new RegExp(`^(?:n|ℕ|nat[ūu]ral\\p{L}*|natural\\p{L}*)${tail}$`, "u")],
    ["prime", new RegExp(`^(?:p|ℙ|pirmin\\p{L}*|prime\\p{L}*)${tail}$`, "u")],
    ["integer", new RegExp(`^(?:z|ℤ|sveik\\p{L}*|integers?)${tail}$`, "u")],
    ["rational", new RegExp(`^(?:q|ℚ|racional\\p{L}*|rational\\p{L}*)${tail}$`, "u")],
    ["real", new RegExp(`^(?:r|ℝ|real\\p{L}*)${tail}$`, "u")],
    ["irrational", new RegExp(`^(?:iracional\\p{L}*|irrational\\p{L}*)${tail}$`, "u")]
  ];
  for (const [category, pattern] of patterns) {
    if (pattern.test(text)) {
      return category;
    }
  }
  return "";
}

function solveSetMembershipLocally(question, optionTexts) {
  const texts = Array.isArray(optionTexts) ? optionTexts.map((text) => String(text ?? "")) : [];
  const categories = texts.map(setCategoryOfOption);
  if (categories.filter(Boolean).length < 3) {
    return null;
  }
  const normalized = normalizeMathText(question);
  if (!/[∈∉]/u.test(normalized)) {
    return null;
  }
  const [left] = normalized.split(/[∈∉]/u);
  const tail = left.match(/[\d.,/\-+√π\s]+$/u);
  if (!tail) {
    return null;
  }
  const value = parseNumberValue(tail[0]);
  if (!value) {
    return null;
  }
  const flags = setFlagsForValue(value);
  const belongs = normalized.includes("∈");
  const indexes = [];
  categories.forEach((category, index) => {
    if (category && Boolean(flags[category]) === belongs) {
      indexes.push(index);
    }
  });
  if (belongs && !indexes.length) {
    return null;
  }
  return indexes;
}

const SET_CATEGORY_BY_LETTER = { n: "natural", p: "prime", z: "integer", q: "rational", r: "real" };

function setTargetFromQuestion(question) {
  const text = normalizeMathText(question);
  const membership = text.match(/[∈∉]/u);
  if (!membership) {
    return null;
  }
  const after = text.slice(membership.index + 1).trim();
  const belongs = membership[0] === "∈";
  const symbol = after.match(/^(?:\\*mathbb\s*\{?\s*([A-Za-zℝℕℤℚℙ])\s*\}?|([A-Za-zℝℕℤℚℙ]))/u);
  const SET_LETTERS = { "ℝ": "r", "ℕ": "n", "ℤ": "z", "ℚ": "q", "ℙ": "p" };
  const letter = ((symbol?.[1] || symbol?.[2] || "").replace(/[ℝℕℤℚℙ]/gu, (symbolLetter) => SET_LETTERS[symbolLetter]) || "").toLowerCase();
  let category = SET_CATEGORY_BY_LETTER[letter] || "";
  if (!category && /^iracional/iu.test(after)) {
    category = "irrational";
  }
  if (!category) {
    return null;
  }
  const afterSet = after.replace(/^(?:\\*mathbb\s*\{?\s*)?[A-Za-zℝℕℤℚℙ]\}?/u, "");
  const positive = /^\s*(?:\^?\s*\{?\s*[+⁺₊]\s*\}?)/u.test(afterSet) || /[⁺₊]/u.test(after);
  const negative = /^\s*(?:\^?\s*\{?\s*[-−⁻₋]\s*\}?)/u.test(afterSet) || /[⁻₋]/u.test(after);
  return { category, positive, negative, belongs };
}

function solveGridSetMembershipLocally(question, tileTexts) {
  const target = setTargetFromQuestion(question || "");
  if (!target) {
    return null;
  }
  const texts = Array.isArray(tileTexts) ? tileTexts.map((text) => String(text ?? "")) : [];
  if (texts.length < 2) {
    return null;
  }
  const picks = [];
  for (const text of texts) {
    const value = parseNumberValue(text);
    if (!value) {
      return null;
    }
    const flags = setFlagsForValue(value);
    let inSet = Boolean(flags[target.category]);
    if (inSet && (target.positive || target.negative)) {
      const sign = value.kind === "irrational" ? (value.sign || 1) : Math.sign(value.p);
      if (target.positive) {
        inSet = sign > 0;
      }
      if (target.negative) {
        inSet = sign < 0;
      }
    }
    if (inSet === target.belongs) {
      picks.push(text);
    }
  }
  return picks.length ? picks : null;
}

async function playMatrixStep(tab, page) {
  const matrix = page.matrix;
  const memoryKey = `matrix|${matrix.signature}`;
  const pressCheck = async () => {
    for (let i = 0; i < 8; i += 1) {
      const [click] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickExerciseButton,
        args: ["Patikrinti"]
      });
      if (click?.result === true) {
        return true;
      }
      await sleep(150);
    }
    return false;
  };

  if (lastAttempt?.memoryKey === memoryKey) {
    if (autoPressedCheckAt > 0 && Date.now() - autoPressedCheckAt > 12000) {
      await handleMistake(tab, "the checker rejected the selection", { skipReview: true });
      return;
    }
    if (await pressCheck()) {
      autoPressedCheckAt = Date.now();
      autoLastClickAt = autoPressedCheckAt;
    } else if (Date.now() - lastAttempt.at > 8000) {
      lastAttempt = null;
    }
    return;
  }

  const isValidSelection = (selection) =>
    Array.isArray(selection) &&
    selection.length === matrix.rowCount &&
    selection.every((column) => Number.isInteger(column) && column >= 1 && column <= matrix.columnCount);
  const rejected = mistakeMemory.get(memoryKey) || [];
  const excluded = rejected
    .map((item) => item.match(/^Selected columns:\s*(.*)$/)?.[1])
    .filter(Boolean)
    .map((value) => value.split(",").map((column) => Number(column.trim())))
    .filter(isValidSelection);
  let selected = null;
  const feedback = matrixFeedback.get(memoryKey);
  const lockedRows = feedback && excluded.length && Array.isArray(feedback.previous) &&
    feedback.previous.length === matrix.rowCount ? feedback : null;

  const accepted = correctMemory.get(memoryKey);
  if (typeof accepted === "string") {
    try {
      const cached = JSON.parse(accepted);
      if (isValidSelection(cached)) {
        selected = cached;
        setStatus("Auto: reusing the accepted answers for this table...", false, "solving");
      }
    } catch (error) {
      console.warn("Could not read the saved matrix answer:", error);
    }
  }

  if (!selected) {
    renderLoadingAnswer();
    for (let attempt = 0; attempt < 4 && !selected; attempt += 1) {
      setStatus(excluded.length || attempt ? "Auto: rethinking the table answers..." : "Auto: solving the table...", false, "solving");
      const response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_MATRIX_CHOOSE",
        windowId: tab.windowId,
        rowCount: matrix.rowCount,
        columnCount: matrix.columnCount,
        excluded,
        locked: lockedRows ? lockedRows.okRows.map((index) => [index + 1, lockedRows.previous[index]]) : [],
        wrongRows: lockedRows ? lockedRows.wrongRows.map((index) => index + 1) : [],
        retry: excluded.length > 0 || attempt > 0 || Boolean(lockedRows)
      });
      if (!autoSolveEnabled) {
        return;
      }
      if (!response?.ok) {
        handleAutoFailure(response?.message || "Could not solve this table.");
        return;
      }
      if (!isValidSelection(response.columns)) {
        handleAutoFailure("The model did not return one valid choice for every row.");
        return;
      }
      const columns = response.columns.slice();
      if (lockedRows) {
        for (const index of lockedRows.okRows) {
          columns[index] = lockedRows.previous[index];
        }
      }
      if (!isValidSelection(columns)) {
        continue;
      }
      if (excluded.some((selection) => selection.join(",") === columns.join(","))) {
        excluded.push(columns);
        continue;
      }
      selected = columns;
    }
    if (!selected) {
      handleAutoFailure("The model repeated a table answer that was already rejected.");
      return;
    }
    autoSolveErrors = 0;
  }

  const fresh = await inspectTab(tab.id);
  if (
    !autoSolveEnabled ||
    !fresh?.matrix ||
    fresh.matrix.signature !== matrix.signature ||
    fresh.matrix.rowCount !== matrix.rowCount ||
    fresh.matrix.columnCount !== matrix.columnCount
  ) {
    return;
  }

  renderAnswer(`Selected columns by row: ${selected.join(", ")}`);
  for (let rowIndex = 0; rowIndex < fresh.matrix.rows.length; rowIndex += 1) {
    const row = fresh.matrix.rows[rowIndex];
    for (let columnIndex = 0; columnIndex < row.length; columnIndex += 1) {
      const shouldBeChecked = selected[rowIndex] === columnIndex + 1;
      if (row[columnIndex].checked === shouldBeChecked || (row[columnIndex].checked === null && !shouldBeChecked)) {
        continue;
      }
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickPointInPage,
        args: [row[columnIndex].x, row[columnIndex].y]
      });
      await sleep(150);
    }
  }

  autoLastClickAt = Date.now();
  const choiceText = selected.join(",");
  lastAttempt = {
    memoryKey,
    summary: `Selected columns: ${choiceText}`,
    data: JSON.stringify(selected),
    at: Date.now()
  };
  await sleep(200);
  if (await pressCheck()) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
    setStatus('Auto: selected one category in each row and pressed "Patikrinti".', false, "solving");
  }
}

async function playMultiChoiceStep(tab, page) {
  const signature = page.signature;
  const options = page.choices;
  const pressCheck = async () => {
    for (let i = 0; i < 8; i += 1) {
      const [click] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickExerciseButton, args: ["Patikrinti"] });
      if (click?.result === true) {
        return true;
      }
      await sleep(150);
    }
    return false;
  };

  if (lastAttempt?.choiceSig === signature) {
    if (autoPressedCheckAt > 0 && Date.now() - autoPressedCheckAt > 12000) {
      await handleMistake(tab, "the checker rejected the answer");
      return;
    }
    if (await pressCheck()) {
      autoPressedCheckAt = Date.now();
      autoLastClickAt = autoPressedCheckAt;
    } else if (Date.now() - lastAttempt.at > 8000) {
      lastAttempt = null;
    }
    return;
  }

  const excluded = gameMemory.get(signature) || new Set();
  gameMemory.set(signature, excluded);
  const texts = options.map((option) => option.text);
  let repeatedAnswer = 0;
  const indexesOf = (key) => {
    const wanted = key.split(COMBO_SEPARATOR);
    const used = new Set();
    const indexes = [];
    for (const text of wanted) {
      const index = texts.findIndex((candidate, position) => candidate === text && !used.has(position));
      if (index < 0) {
        return null;
      }
      used.add(index);
      indexes.push(index);
    }
    return indexes.sort((a, b) => a - b);
  };

  let chosen = null;
  const knownKey = gameCorrect.get(signature);
  if (typeof knownKey === "string" && !excluded.has(knownKey)) {
    chosen = indexesOf(knownKey);
  }
  if (!chosen) {
    const local = solveSetMembershipLocally(page.question, texts);
    if (local && local.length && !excluded.has(comboKey(local.map((index) => texts[index])))) {
      chosen = local;
      setStatus("Auto: worked out the value first and ticked the sets it belongs to.", false, "solving");
    }
  }
  if (!chosen) {
    const excludedCombos = [...excluded].map(indexesOf).filter(Boolean).map((indexes) => indexes.map((index) => index + 1));
    for (let attempt = 0; attempt < 4 && !chosen; attempt += 1) {
      setStatus(excludedCombos.length || attempt ? "Auto: rethinking the multiple-answer question..." : "Auto: solving the multiple-answer question...", false, "solving");
      renderLoadingAnswer();
      const response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_AUTO_CHOOSE_MULTI",
        windowId: tab.windowId,
        optionCount: options.length,
        excluded: excludedCombos,
        retry: excludedCombos.length > 0 || attempt > 0
      });
      if (!autoSolveEnabled) {
        return;
      }
      if (!response?.ok) {
        handleAutoFailure(response?.message || "Could not solve this question.");
        return;
      }
      const indexes = response.choices.map((number) => number - 1).filter((index) => index >= 0 && index < options.length);
      if (!indexes.length) {
        continue;
      }
      if (excluded.has(comboKey(indexes.map((index) => texts[index])))) {
        excludedCombos.push(indexes.map((index) => index + 1));
        if (++repeatedAnswer >= 2) {
          break;
        }
        continue;
      }
      chosen = indexes;
    }
    if (!chosen) {
      handleAutoFailure("The model kept giving an answer that was already rejected.");
      return;
    }
    autoSolveErrors = 0;
  }

  const fresh = await inspectTab(tab.id);
  if (!autoSolveEnabled || !fresh || fresh.signature !== signature || fresh.choices.length !== options.length) {
    return;
  }
  renderAnswer(`Teisingi variantai: ${chosen.map((index) => index + 1).join(", ")}\n${chosen.map((index) => options[index].text).join("\n")}`);

  for (let index = 0; index < fresh.choices.length; index += 1) {
    const target = fresh.choices[index];
    const wanted = chosen.includes(index);
    if (target.checked === wanted) {
      continue;
    }
    if (target.checked === null && !wanted) {
      continue;
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickPointInPage, args: [target.x, target.y] });
    await sleep(250);
  }
  autoLastClickAt = Date.now();
  const choiceText = comboKey(chosen.map((index) => texts[index]));
  lastAttempt = {
    memoryKey: `choice|${signature}`,
    summary: `Chose ${chosen.map((index) => `"${texts[index]}"`).join(" + ")}`,
    data: choiceText,
    choiceSig: signature,
    choiceText,
    at: Date.now()
  };
  await sleep(200);
  if (await pressCheck()) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
    setStatus(`Auto: ticked options ${chosen.map((index) => index + 1).join(", ")} and pressed "Patikrinti".`, false, "solving");
  }
}

async function waitForGameProgress(tabId, signature) {
  const startedAt = Date.now();
  let sawGap = false;
  while (autoSolveEnabled) {
    await sleep(300);
    const page = await inspectTab(tabId);
    if (!page) {
      continue;
    }
    if (page.hasNextExercise || page.hasNext || page.hasCheck) {
      return "progress";
    }
    const elapsed = Date.now() - startedAt;
    if (page.options.length < 2) {
      sawGap = true;
      if (elapsed > 15000) {
        return "progress";
      }
      continue;
    }
    if (page.signature !== signature) {
      return "progress";
    }
    if (sawGap || elapsed >= GAME_JUMP_TIMEOUT_MS) {
      return "wrong";
    }
  }
  return "stopped";
}

function bubbleSignature(bubbles) {
  return bubbles.map((bubble) => bubble.text).sort().join("|");
}

function findBubble(bubbles, text, occurrence) {
  const same = bubbles.filter((bubble) => bubble.text === text);
  return same[occurrence] || same[0] || null;
}

async function solvePairsStep(tab, page) {
  const signature = bubbleSignature(page.bubbles);
  const attempts = pairsAttempts.get(signature) || 0;
  if (attempts >= 2) {
    stopAutoSolve("Auto-solve paused: could not finish this matching exercise. Finish it by hand, then switch auto-solve on again.", true);
    return;
  }
  pairsAttempts.set(signature, attempts + 1);

  setStatus("Auto: solving the matching exercise...", false, "solving");
  renderLoadingAnswer();
  const labels = page.bubbles.map((bubble) => bubble.text);
  const memoryKey = `pairs|${signature}`;
  const rejected = mistakeMemory.get(memoryKey) || [];

  let pairs = null;
  const accepted = correctMemory.get(memoryKey);
  if (Array.isArray(accepted)) {
    const taken = new Set();
    const indexOf = (label) => {
      const index = labels.findIndex((text, i) => text === label && !taken.has(i));
      if (index >= 0) {
        taken.add(index);
      }
      return index + 1;
    };
    const rebuilt = accepted.map(([a, b]) => [indexOf(a), indexOf(b)]);
    if (rebuilt.every((pair) => pair[0] > 0 && pair[1] > 0)) {
      pairs = rebuilt;
    }
  }

  if (!pairs) {
    if (rejected.length) {
      setStatus(`Auto: rethinking the matching exercise (${rejected.length} earlier attempt${rejected.length === 1 ? " was" : "s were"} wrong)...`, false, "solving");
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: showBadgesInPage,
      args: [page.bubbles]
    });
    let response;
    try {
      await sleep(150);
      response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_AUTO_PAIRS",
        windowId: tab.windowId,
        labels,
        wrongAttempts: rejected
      });
    } finally {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: hideBadgesInPage });
      } catch (error) {
        console.warn("Could not remove the number badges:", error);
      }
    }
    if (!autoSolveEnabled) {
      return;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not solve this matching exercise.");
      return;
    }
    autoSolveErrors = 0;
    pairs = response.pairs;
  }

  const usedNumbers = new Set(pairs.flat());
  const leftover = labels.map((_, index) => index + 1).filter((number) => !usedNumbers.has(number));
  if (leftover.length === 2) {
    pairs.push(leftover);
  }
  renderAnswer(pairs.map(([a, b]) => `${labels[a - 1]}  ↔  ${labels[b - 1]}`).join("\n"));
  if (!lastAttempt) {
    lastAttempt = {
      memoryKey,
      summary: pairs.map(([a, b]) => `${labels[a - 1]} ↔ ${labels[b - 1]}`).join("\n"),
      data: pairs.map(([a, b]) => [labels[a - 1], labels[b - 1]])
    };
  }

  const seen = new Map();
  const occurrences = labels.map((text) => {
    const n = seen.get(text) || 0;
    seen.set(text, n + 1);
    return n;
  });

  for (const pair of pairs) {
    for (const number of pair) {
      if (!autoSolveEnabled) {
        return;
      }
      const fresh = await inspectTab(tab.id);
      const bubble = fresh && findBubble(fresh.bubbles, labels[number - 1], occurrences[number - 1]);
      if (!bubble) {
        setStatus("Auto: a bubble disappeared before it could be clicked. Trying again...", true);
        return;
      }
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: clickPointInPage,
        args: [bubble.x, bubble.y]
      });
      await sleep(200);
    }
    await sleep(200);
  }

  await finishPairs(tab, signature);
}

async function finishPairs(tab, signature) {
  let pressed = false;
  for (let i = 0; i < 10 && !pressed && autoSolveEnabled; i += 1) {
    await sleep(300);
    const [click] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: clickExerciseButton,
      args: ["Patikrinti"]
    });
    pressed = click?.result === true;
  }
  autoLastClickAt = Date.now();
  if (pressed) {
    autoPressedCheckAt = autoLastClickAt;
    setStatus('Auto: paired everything and pressed "Patikrinti".', false, "solving");
  } else {
    pairsDoneSignature = signature;
    pairsDoneAt = autoLastClickAt;
    setStatus("Auto: paired everything. Waiting for the page to continue...", false, "solving");
  }
}

async function pairLastTwo(tab, page, signature) {
  const attempts = pairsAttempts.get(signature) || 0;
  if (attempts >= 2) {
    stopAutoSolve("Auto-solve paused: could not pair the last two cards. Finish it by hand, then switch auto-solve on again.", true);
    return;
  }
  pairsAttempts.set(signature, attempts + 1);
  setStatus("Auto: pairing the last two cards...", false, "solving");
  const labels = page.bubbles.map((bubble) => bubble.text);
  for (let index = 0; index < 2; index += 1) {
    const fresh = await inspectTab(tab.id);
    const occurrence = index === 1 && labels[0] === labels[1] ? 1 : 0;
    const bubble = fresh && findBubble(fresh.bubbles, labels[index], occurrence);
    if (!bubble) {
      return;
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: clickPointInPage,
      args: [bubble.x, bubble.y]
    });
    await sleep(200);
  }
  await finishPairs(tab, signature);
}


function readMistakeFeedbackInPage() {
  const fieldSelector = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="tel"], input[type="email"], input[type="url"], textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const isVisible = (element) => {
    const style = window.getComputedStyle(element);
    return element.getClientRects().length > 0 && style.visibility !== "hidden" && style.display !== "none";
  };
  const readValue = (field) =>
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : field.textContent;
  const clean = (text) => String(text || "").replace(/\s+/g, " ").trim();
  const retryPattern = /bandy(?:ti|kite)\s+dar\s+kart/i;

  let panel = null;
  let panelLength = Infinity;
  for (const element of document.querySelectorAll("div, section, aside, article, p")) {
    if (!isVisible(element)) {
      continue;
    }
    const text = (element.innerText || "").trim();
    if (/^neteisingai/i.test(text) && text.length <= 1500 && text.length < panelLength) {
      panel = element;
      panelLength = text.length;
    }
  }
  let hint = "";
  if (panel) {
    hint = panel.innerText.split(/\r?\n/).map(clean).filter((line) => line && !retryPattern.test(line)).join("\n");
  }
  if (!hint || !hint.replace(/^neteisingai!?\s*/i, "").trim()) {
    const holder = Array.from(document.querySelectorAll("div, section, aside, article, p"))
      .find((element) => isVisible(element) && /užuomina/i.test(element.innerText || "") && (element.innerText || "").length < 1500);
    if (holder) {
      hint = holder.innerText.split(/\r?\n/).map(clean).filter(Boolean).join("\n");
    }
  }

  const parseColor = (value) => {
    const match = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(value || "");
    return match ? { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: match[4] === undefined ? 1 : Number(match[4]) } : null;
  };
  const verdictOfColor = (color, strong) => {
    if (!color || color.a < 0.3) {
      return "";
    }
    const { r, g, b } = color;
    if (strong) {
      if (r >= 150 && r - Math.max(g, b) >= 70) return "wrong";
      if (g >= 110 && g - r >= 40 && g >= b - 25) return "ok";
    } else {
      if (r - Math.max(g, b) >= 8) return "wrong";
      if (g - r >= 6 && g >= b - 6) return "ok";
    }
    return "";
  };
  const stateOf = (field) => {
    const fieldRect = field.getBoundingClientRect();
    let node = field;
    for (let depth = 0; node && node !== document.body && depth < 4; depth += 1, node = node.parentElement) {
      const rect = node.getBoundingClientRect();
      if (depth > 0 && rect.height > Math.max(fieldRect.height * 2.5, 90)) {
        break;
      }
      if (node.getAttribute("aria-invalid") === "true") {
        return "wrong";
      }
      const className = String(typeof node.className === "string" ? node.className : node.className?.baseVal || "");
      if (/incorrect|wrong|error|invalid|danger/i.test(className)) {
        return "wrong";
      }
      if (/(^|[\s_-])(correct|success|valid|right)/i.test(className)) {
        return "ok";
      }
      const style = window.getComputedStyle(node);
      if (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none") {
        const verdict = verdictOfColor(parseColor(style.borderTopColor), true);
        if (verdict) return verdict;
      }
      if (parseFloat(style.outlineWidth) > 0 && style.outlineStyle !== "none") {
        const verdict = verdictOfColor(parseColor(style.outlineColor), true);
        if (verdict) return verdict;
      }
      const verdict = verdictOfColor(parseColor(style.backgroundColor), false);
      if (verdict) return verdict;
    }
    return "unknown";
  };
  const labelOf = (field) => {
    if (field.id) {
      const label = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
      if (label) return clean(label.innerText);
    }
    const aria = field.getAttribute("aria-label");
    if (aria) return clean(aria);
    const value = clean(readValue(field));
    let node = field.parentElement;
    for (let depth = 0; node && node !== document.body && depth < 4; depth += 1, node = node.parentElement) {
      if (node.querySelectorAll(fieldSelector).length !== 1) {
        break;
      }
      const line = (node.innerText || "").split(/\r?\n/).map(clean).find((text) => text && text !== value);
      if (line && line.length >= 3 && line.length <= 90) {
        return line.replace(/[:：]\s*$/, "");
      }
    }
    return "";
  };

  const fields = Array.from(document.querySelectorAll(fieldSelector))
    .filter((field) => isVisible(field) && !(panel && panel.contains(field)))
    .map((field) => ({ value: clean(readValue(field)), state: stateOf(field), label: labelOf(field) }));

  const figureSignature = () => {
    const skip = (element) => element.closest('.katex, button, [role="button"]') || (typeof panel !== "undefined" && panel && panel.contains(element));
    const bits = [];
    for (const image of document.querySelectorAll("img")) {
      const rect = image.getBoundingClientRect();
      if (rect.width < 60 || rect.height < 60 || !isVisible(image) || skip(image)) continue;
      bits.push(`img:${(image.currentSrc || image.src || "").split(/[?#]/)[0]}:${image.naturalWidth}x${image.naturalHeight}`);
    }
    for (const svg of document.querySelectorAll("svg")) {
      const rect = svg.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80 || !isVisible(svg) || skip(svg)) continue;
      const shapes = svg.querySelectorAll("path, line, circle, polygon, polyline, rect, ellipse").length;
      const geometry = Array.from(svg.querySelectorAll("path, line, circle, polygon, polyline, rect, ellipse"))
        .map((shape) => ["d", "points", "x1", "y1", "x2", "y2", "cx", "cy", "r", "width", "height"].map((name) => shape.getAttribute(name) || "").join(","))
        .join(";");
      bits.push(`svg:${(svg.textContent || "").replace(/\s+/g, " ").trim()}/${shapes}/${geometry.length}:${geometry.slice(0, 300)}`);
    }
    for (const canvas of document.querySelectorAll("canvas")) {
      if (isVisible(canvas) && !skip(canvas)) bits.push(`canvas:${canvas.width}x${canvas.height}`);
    }
    if (!bits.length) return "";
    let hash = 5381;
    for (const character of bits.join("|")) hash = ((hash * 33) ^ character.codePointAt(0)) >>> 0;
    return hash.toString(36);
  };
  const parts = [];
  for (const math of document.querySelectorAll(".katex")) {
    if (math.closest('input, textarea, [contenteditable], [role="textbox"]') || (panel && panel.contains(math))) {
      continue;
    }
    const tex = math.querySelector('annotation[encoding="application/x-tex"]');
    parts.push(clean(tex ? tex.textContent : math.textContent));
  }
  const task = parts.join(" | ");
  const figure = figureSignature();
  return { hint: hint.slice(0, 1200), fields, task: task.slice(0, 600), taskKey: task.slice(0, 400) + (figure ? ` §fig:${figure}` : "") };
}

function inspectExercisePage() {
  const fieldSelector = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="tel"], input[type="email"], input[type="url"], textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const buttonSelector = 'button, [role="button"], input[type="button"], input[type="submit"]';
  const clickableSelector = 'button, [role="button"], [role="option"], [role="radio"], [role="menuitem"], a[href], label';
  const isVisible = (element) => {
    const style = window.getComputedStyle(element);
    return element.getClientRects().length > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      style.opacity !== "0";
  };
  const readValue = (field) =>
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : field.textContent;
  const buttonText = (element) =>
    (element instanceof HTMLInputElement ? element.value : element.textContent || "").replace(/\s+/g, " ").trim();

  const emptyFields = Array.from(document.querySelectorAll(fieldSelector)).filter((field) =>
    isVisible(field) && !field.matches(":disabled, [readonly]") && !readValue(field)?.trim()
  ).length;
  const buttons = Array.from(document.querySelectorAll(buttonSelector)).filter(isVisible);
  const hasButton = (label) => buttons.some((element) => buttonText(element).toLowerCase() === label.toLowerCase());
  const hasCheck = hasButton("Patikrinti");
  const hasNext = hasButton("Kitas");
  const hasNextExercise = hasButton("Kitas pratimas");
  const retryPattern = /bandy(?:ti|kite)\s+dar\s+kart/i;
  const retryAvailable = buttons.some((element) =>
    retryPattern.test(buttonText(element)) &&
    !element.disabled &&
    element.getAttribute("aria-disabled") !== "true"
  );
  const pageText = document.body?.innerText || "";
  const hasRetry = buttons.some((element) => retryPattern.test(buttonText(element))) ||
    (/^\s*neteisingai!/im.test(pageText) && !hasNext && !hasNextExercise);
  const isIncorrect = /neteisingai/i.test(pageText);
  const readRemainingHealth = () => {
    const healthWords = /health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|tries|attempts?|bandym\p{L}*|♥|❤/iu;
    const labelPattern = /(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|tries|attempts?|bandym\p{L}*)\D{0,20}(\d+)|(\d+)\D{0,20}(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|tries|attempts?|bandym\p{L}*)/iu;
    const parseCount = (value) => {
      const text = String(value || "").replace(/\s+/g, " ").trim();
      const labeled = labelPattern.exec(text);
      if (labeled) {
        return Number(labeled[1] || labeled[2]);
      }
      const standalone = /^[^\d]{0,8}(\d+)(?:\s*\/\s*\d+)?[^\d]{0,8}$/u.exec(text);
      return standalone ? Number(standalone[1]) : null;
    };
    const candidates = [];
    const addCandidate = (value, priority, length = 0) => {
      const count = parseCount(value);
      if (count !== null) {
        candidates.push({ count, priority, length });
      }
    };
    const selectors = "body *";
    for (const element of document.querySelectorAll(selectors)) {
      const className = typeof element.className === "string"
        ? element.className
        : element.className?.baseVal || "";
      const descriptors = [
        className,
        element.id,
        element.getAttribute("aria-label"),
        element.getAttribute("title"),
        element.getAttribute("alt")
      ].filter(Boolean).join(" ");
      if (!healthWords.test(descriptors)) {
        continue;
      }
      if (!isVisible(element)) {
        continue;
      }
      for (const attribute of ["data-health", "data-health-count", "data-lives", "data-life", "data-tries", "data-attempts", "data-remaining", "data-count"]) {
        addCandidate(element.getAttribute(attribute), 5);
      }
      addCandidate(element.getAttribute("aria-label"), 4);
      addCandidate(element.getAttribute("title"), 4);
      addCandidate(element.getAttribute("alt"), 4);
      for (let node = element, depth = 0; node && depth < 3; node = node.parentElement, depth += 1) {
        const text = (node.innerText || node.textContent || "").replace(/\s+/g, " ").trim();
        if (text.length <= 48) {
          addCandidate(text, depth === 0 ? 3 : 2, text.length);
        }
      }
    }
    candidates.sort((a, b) => b.priority - a.priority || a.length - b.length);
    return candidates[0]?.count ?? null;
  };
  const healthRemaining = isIncorrect ? readRemainingHealth() : null;
  const saved = /viskas išsaugota/i.test(pageText);
  const isPairs = /pasirinkite\s+poras/i.test(pageText);
  const setSelectionTask =
    /kurie?\s*[∈∉]/iu.test(pageText.replace(/\s+/g, " ")) ||
    /pasirinkite\s+visus\s+(?:skai\u010di\u0173|skai\u010dius|reik\u0161mes|teiginius)/iu.test(pageText.replace(/\s+/g, " "));
  const setValueTask =
    /kurie?\s*[∈∉]/iu.test(pageText.replace(/\s+/g, " ")) ||
    /pasirinkite\s+visus\s+(?:skai\u010di\u0173|skai\u010dius|reik\u0161mes)/iu.test(pageText.replace(/\s+/g, " "));
  const pairsLike = isPairs || /pasirinkite\s+poras|sujunkite|priskirkite/i.test(pageText);
  const pairsMode = hasCheck || isPairs;
  const carStart = /naudokite\s+rodykli/i.test(pageText);
  const isSort = /suskirstykite|surūšiuokite|sugrupuokite/i.test(pageText);
  const isSignTask = /pasirinkite\s+teising[aą]\s+ženkl[aą]|choose\s+the\s+correct\s+sign/i.test(pageText);
  const startControl = buttons.find((element) =>
    /^(?:pradėti|pradėk|pradėkime|pradėsime|pradėti pratimą|start|sākt)$/iu.test(buttonText(element)) &&
    !element.disabled &&
    element.getAttribute("aria-disabled") !== "true"
  );
  let startPoint = null;
  if (startControl) {
    const rect = startControl.getBoundingClientRect();
    if (rect.width >= 40 && rect.height >= 24) {
      startPoint = { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
    }
  }
  const result = { isSort, carStart, emptyFields, hasCheck, hasNext, hasNextExercise, hasRetry, retryAvailable, isIncorrect, unitPickers: 0, healthRemaining, saved, isPairs, startButton: startPoint, difficultyButton: null, multi: false, choiceLayout: "", signTask: null, options: [], choices: [], matrix: null, grid: [], gridQuestion: "", gridTitle: "", bubbles: [], signature: "", taskKey: "", taskContext: "", playButton: null, gridVisual: false, gridSignature: "", hasFigure: false, imagePick: null, viewportWidth: 0 };

  const pagePanel = typeof panel !== "undefined" && panel ? panel : null;

  const findPlayButton = () => {
    const playCenterX = window.innerWidth / 2;
    const playCenterY = window.innerHeight / 2;
    const hit = document.elementFromPoint(playCenterX, playCenterY);
    let target = null;
    for (let node = hit; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
      if (node.matches('button, [role="button"], a[href]') || window.getComputedStyle(node).cursor === "pointer") {
        target = node;
      } else if (target) {
        break;
      }
    }
    if (!target) {
      return null;
    }
    const rect = target.getBoundingClientRect();
    const text = (target.innerText || target.textContent || "").replace(/\s+/g, " ").trim();
    const aria = `${target.getAttribute("aria-label") || ""} ${target.getAttribute("title") || ""}`;
    const centered = Math.abs(rect.left + rect.width / 2 - playCenterX) < window.innerWidth * 0.15 &&
      Math.abs(rect.top + rect.height / 2 - playCenterY) < window.innerHeight * 0.25;
    const buttonSized = rect.width >= 60 && rect.width <= 520 && rect.height >= 30 && rect.height <= 260;
    if (centered && buttonSized) {
      let lookalikes = 0;
      for (const element of document.body.querySelectorAll("*")) {
        if (element === target || element.contains(target)) continue;
        const other = element.getBoundingClientRect();
        if (Math.abs(other.width - rect.width) <= 0.12 * rect.width &&
          Math.abs(other.height - rect.height) <= 0.12 * rect.height) {
          lookalikes += 1;
          if (lookalikes >= 2) break;
        }
      }
      if (lookalikes >= 2) {
        return null;
      }
    }
    const iconOnly = !text ||
      /play|paleisti|žiūrėti|rodyti|pradėti|start|▶/iu.test(aria) ||
      /^(?:▶|►|\u25b6|\u25ba)$/u.test(text);
    if (centered && buttonSized && iconOnly) {
      return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
    }
    return null;
  };

  const findDifficultyBeginner = () => {
    const labels = Array.from(document.querySelectorAll("body *"))
      .filter((element) => !(pagePanel && pagePanel.contains(element)))
      .filter((element) => /^(?:pradedantysis|pradedančioji|beginner|easy)$/i.test((element.textContent || "").replace(/\s+/g, " ").trim()))
      .filter((element) => isVisible(element))
      .sort((a, b) => (a.textContent || "").length - (b.textContent || "").length);
    const label = labels[0];
    if (!label) {
      return null;
    }
    let card = label;
    for (let depth = 0; depth < 6 && card.parentElement && card.parentElement !== document.body; depth += 1) {
      const parentRect = card.parentElement.getBoundingClientRect();
      if (parentRect.width > window.innerWidth * 0.9 || parentRect.height > window.innerHeight * 0.45) {
        break;
      }
      card = card.parentElement;
      const style = window.getComputedStyle(card);
      if ((style.cursor === "pointer" || card.matches('button, [role="button"]')) &&
        parentRect.width >= 120 && parentRect.height >= 50) {
        break;
      }
    }
    const rect = card.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 20 || !isVisible(card)) {
      return null;
    }
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  };

  if (!hasCheck && emptyFields === 0 && !hasNext && !hasNextExercise) {
    if (/sudėtingumo\s+lyg|choose\s+(?:the\s+)?difficulty|passirinkite\s+lyg/i.test(pageText)) {
      const beginner = findDifficultyBeginner();
      if (beginner) {
        result.difficultyButton = beginner;
        return result;
      }
    }
    const splashPlay = setSelectionTask ? null : findPlayButton();
    if (splashPlay) {
      result.playButton = splashPlay;
      return result;
    }
  }

  const figureSignature = () => {
    const skip = (element) => element.closest('.katex, button, [role="button"]') || (typeof panel !== "undefined" && panel && panel.contains(element));
    const bits = [];
    for (const image of document.querySelectorAll("img")) {
      const rect = image.getBoundingClientRect();
      if (rect.width < 60 || rect.height < 60 || !isVisible(image) || skip(image)) continue;
      bits.push(`img:${(image.currentSrc || image.src || "").split(/[?#]/)[0]}:${image.naturalWidth}x${image.naturalHeight}`);
    }
    for (const svg of document.querySelectorAll("svg")) {
      const rect = svg.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80 || !isVisible(svg) || skip(svg)) continue;
      const shapes = svg.querySelectorAll("path, line, circle, polygon, polyline, rect, ellipse").length;
      const geometry = Array.from(svg.querySelectorAll("path, line, circle, polygon, polyline, rect, ellipse"))
        .map((shape) => ["d", "points", "x1", "y1", "x2", "y2", "cx", "cy", "r", "width", "height"].map((name) => shape.getAttribute(name) || "").join(","))
        .join(";");
      bits.push(`svg:${(svg.textContent || "").replace(/\s+/g, " ").trim()}/${shapes}/${geometry.length}:${geometry.slice(0, 300)}`);
    }
    for (const canvas of document.querySelectorAll("canvas")) {
      if (isVisible(canvas) && !skip(canvas)) bits.push(`canvas:${canvas.width}x${canvas.height}`);
    }
    if (!bits.length) return "";
    let hash = 5381;
    for (const character of bits.join("|")) hash = ((hash * 33) ^ character.codePointAt(0)) >>> 0;
    return hash.toString(36);
  };
  if (hasCheck && emptyFields > 0) {
    const parts = [];
    for (const math of document.querySelectorAll(".katex")) {
      if (math.closest('input, textarea, [contenteditable], [role="textbox"]')) {
        continue;
      }
      const tex = math.querySelector('annotation[encoding="application/x-tex"]');
      parts.push((tex ? tex.textContent : math.textContent).replace(/\s+/g, " ").trim());
    }
    const contextRoot = document.body.cloneNode(true);
    contextRoot.querySelectorAll(`${buttonSelector}, input, textarea, select, [contenteditable], [role="textbox"], script, style`)
      .forEach((element) => element.remove());
    const contextHealthWords = /health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|♥|❤/iu;
    for (const element of contextRoot.querySelectorAll("body *")) {
      const className = typeof element.className === "string"
        ? element.className
        : element.className?.baseVal || "";
      const descriptors = [
        className,
        element.id,
        element.getAttribute("aria-label"),
        element.getAttribute("title"),
        element.getAttribute("alt")
      ].filter(Boolean).join(" ");
      if (contextHealthWords.test(descriptors)) {
        element.remove();
      }
    }
    let feedbackPanel = null;
    let feedbackLength = Infinity;
    for (const element of contextRoot.querySelectorAll("div, section, aside, article, p")) {
      const text = (element.innerText || element.textContent || "").trim();
      if (/^neteisingai/i.test(text) && text.length <= 1500 && text.length < feedbackLength) {
        feedbackPanel = element;
        feedbackLength = text.length;
      }
    }
    feedbackPanel?.remove();
    let taskHintPanel = null;
    let taskHintLength = Infinity;
    for (const element of contextRoot.querySelectorAll("div, section, aside, article, p")) {
      const text = (element.innerText || element.textContent || "").trim();
      if (/užuomina/i.test(text) && text.length <= 1500 && text.length < taskHintLength) {
        taskHintPanel = element;
        taskHintLength = text.length;
      }
    }
    taskHintPanel?.remove();
    const contextText = contextRoot.innerText || contextRoot.textContent || pageText;
    const taskText = contextText.split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter((line) =>
        line &&
        !/^(?:\d+|[♥❤❤️]\s*\d*(?:\s*\/\s*\d+)?)$/u.test(line) &&
        !/(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|♥|❤)/iu.test(line) &&
        !/^neteisingai!?$/i.test(line)
      )
      .join(" ");
    const taskContext = [taskText, parts.length ? `Math source: ${parts.join(" | ")}` : ""]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1200);
    const figure = figureSignature();
    result.taskContext = taskContext;
    result.taskKey = `${taskContext.slice(0, 900)}${figure ? ` §fig:${figure}` : ""}`;
    const unitButtons = buttons.filter((button) => /^skyrius/i.test(buttonText(button)));
    result.unitPickers = unitButtons.length;
    if (unitButtons.length) {
      result.taskContext = `${taskContext}\nUnit menu ("Skyrius") next to the answer field: Ilgis = mm, cm, dm, m, dam, hm, km; Plotas = mm², cm², dm², m², a, ha, km². Choose the right quantity and write the unit right after the number, exactly as the menu writes it.`.slice(0, 1500);
      result.taskKey = `${result.taskContext.slice(0, 900)}${figure ? ` §fig:${figure}` : ""}`;
    }
    result.hasFigure = Boolean(figure);
    const fieldBoxes = Array.from(document.querySelectorAll(fieldSelector))
      .filter((field) => isVisible(field) && !field.matches(":disabled, [readonly]") && !readValue(field)?.trim())
      .map((field) => field.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    if (fieldBoxes.length) {
      const fieldTop = Math.min(...fieldBoxes.map((rect) => rect.top));
      const fieldBottom = Math.max(...fieldBoxes.map((rect) => rect.bottom));
      const fieldLeft = Math.min(...fieldBoxes.map((rect) => rect.left));
      const fieldRight = Math.max(...fieldBoxes.map((rect) => rect.right));
      const boxes = fieldBoxes.slice();
      for (const math of document.querySelectorAll(".katex")) {
        if (pagePanel && pagePanel.contains(math)) continue;
        const rect = math.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) continue;
        if (rect.bottom < fieldTop - 560 || rect.top > fieldBottom + 220) continue;
        if (rect.right < fieldLeft - 60 || rect.left > fieldRight + 60) continue;
        boxes.push(rect);
      }
      const left = Math.max(0, Math.min(...boxes.map((rect) => rect.left)) - 24);
      const top = Math.max(0, Math.min(...boxes.map((rect) => rect.top)) - 24);
      const right = Math.min(window.innerWidth, Math.max(...boxes.map((rect) => rect.right)) + 24);
      const bottom = Math.min(window.innerHeight, Math.max(...boxes.map((rect) => rect.bottom)) + 24);
      if (right - left >= 120 && bottom - top >= 100) {
        result.focusRect = { x: left, y: top, width: right - left, height: bottom - top };
        result.viewportWidth = window.innerWidth;
      }
    }
  }

  if (hasNext || hasNextExercise || hasRetry || (emptyFields > 0 && !setSelectionTask)) {
    return result;
  }

  if (isSort) {
    return result;
  }

  const ignoredLabels = /^(patikrinti|kitas|kitas pratimas|grįžti į pamoką|bandyti dar kart\S*|atgal|toliau|pradėti|uždaryti|išeiti)$/i;
  const allElements = Array.from(document.querySelectorAll("body *"));
  const cleanText = (element) => {
    const clone = element.cloneNode(true);
    clone.querySelectorAll(".katex").forEach((math) => {
      const tex = math.querySelector('annotation[encoding="application/x-tex"]');
      math.replaceWith(document.createTextNode(tex ? ` ${tex.textContent} ` : math.textContent));
    });
    return (clone.textContent || "").replace(/\s+/g, " ").trim();
  };
  const minWidth = pairsMode ? 30 : 60;
  const minHeight = pairsMode ? 30 : 28;
  const sizedLikeAnswer = (rect) =>
    rect.width >= minWidth && rect.width <= 700 && rect.height >= minHeight && rect.height <= 220 &&
    rect.bottom > 0 && rect.top < window.innerHeight;
  const toBoxes = (elements) => {
    const sized = elements
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => sizedLikeAnswer(rect));
    return sized
      .filter(({ element }) => !sized.some((other) => other.element !== element && other.element.contains(element)))
      .map(({ element, rect }) => ({
        element,
        rect,
        text: cleanText(element)
      }))
      .filter(({ text }) => text && !ignoredLabels.test(text));
  };
  const similar = (a, b) =>
    Math.abs(a.rect.width - b.rect.width) <= 0.15 * Math.max(a.rect.width, b.rect.width) &&
    Math.abs(a.rect.height - b.rect.height) <= 0.15 * Math.max(a.rect.height, b.rect.height);
  const pickGroup = (boxes) => {
    let best = [];
    for (const seed of boxes) {
      const members = boxes.filter((box) => similar(seed, box));
      if (members.length > best.length) {
        best = members;
      }
    }
    return best;
  };
  const readQuestion = (group) => {
    const optionElements = group.map((box) => box.element);
    const containsOption = (element) => optionElements.some((option) => element.contains(option));
    const centerX = group.reduce((sum, box) => sum + box.rect.left + box.rect.width / 2, 0) / group.length;
    const topY = Math.min(...group.map((box) => box.rect.top));
    for (let y = topY - 8; y >= 0; y -= 12) {
      const hit = document.elementFromPoint(centerX, y);
      if (!hit || containsOption(hit)) {
        continue;
      }
      let best = hit;
      while (best.parentElement && best.parentElement !== document.body) {
        const parent = best.parentElement;
        const parentRect = parent.getBoundingClientRect();
        if (containsOption(parent) || parentRect.width > window.innerWidth * 0.9 || parentRect.height > window.innerHeight * 0.5) {
          break;
        }
        best = parent;
      }
      const text = (best.innerText || "").replace(/\s+/g, " ").trim();
      if (text) {
        return text;
      }
    }
    return "";
  };

  const clickable = allElements.filter((element) => {
    if (!isVisible(element)) {
      return false;
    }
    const parent = element.parentElement;
    const pointerTop = window.getComputedStyle(element).cursor === "pointer" &&
      (!parent || window.getComputedStyle(parent).cursor !== "pointer");
    return pointerTop || element.matches(clickableSelector);
  });

  if (isSignTask) {
    const signSymbols = /^(?:>|=|<|≥|≤|≠)$/;
    const signValueLike = (value) => {
      const text = String(value || "").replace(/\s+/g, " ").trim();
      return text.length > 0 && text.length <= 40 && /[0-9]/.test(text) &&
        /^[\d\s.,+\-−–—/^()×·*:√π²³⁴⁵⁶⁷⁸⁹⁰¹]+$/u.test(text);
    };
    const signFromElement = (element) => {
      const text = cleanText(element).replace(/\s+/g, "");
      if (signSymbols.test(text)) {
        return text === "≥" ? ">" : text === "≤" ? "<" : text;
      }
      const labels = [
        element.getAttribute("aria-label"),
        element.getAttribute("title"),
        element.getAttribute("data-value"),
        element.getAttribute("data-sign"),
        element.getAttribute("data-testid")
      ].filter(Boolean).join(" ").toLowerCase();
      if (!labels) return "";
      if (/(?:>|›|daugiau|didesn|greater|more)/i.test(labels)) return ">";
      if (/(?:<|‹|mažiau|maziau|mažesn|mazesn|less|smaller)/i.test(labels)) return "<";
      if (/(?:=|lygu|lygus|equal)/i.test(labels)) return "=";
      return "";
    };
    const readSignPair = (raw) => {
      const text = String(raw || "").replace(/\s+/g, " ").trim();
      const direct = text.match(/^(.+?)\s*\?\s*(.+)$/);
      if (direct) {
        const left = direct[1].trim();
        const right = direct[2].trim();
        if (signValueLike(left) && signValueLike(right)) {
          return { left, right, question: `${left} ? ${right}` };
        }
      }
      const numeric = text.match(/([0-9][0-9\s.,+\-−–—/^()×·*:√π²³⁴⁵⁶⁷⁸⁹⁰¹]*?)\s*\?\s*([0-9][0-9\s.,+\-−–—/^()×·*:√π²³⁴⁵⁶⁷⁸⁹⁰¹]*)/u);
      if (!numeric) return null;
      const left = numeric[1].trim();
      const right = numeric[2].trim();
      return signValueLike(left) && signValueLike(right) ? { left, right, question: `${left} ? ${right}` } : null;
    };
    const collectSignBoxes = (elements) => elements
      .map((element) => ({
        element,
        rect: element.getBoundingClientRect(),
        text: signFromElement(element)
      }))
      .filter(({ element, rect, text }) =>
        text && isVisible(element) &&
        rect.width >= 18 && rect.height >= 18 && rect.width <= 260 && rect.height <= 180 &&
        rect.bottom > 0 && rect.top < window.innerHeight
      );
    let signBoxes = collectSignBoxes(clickable);
    if (signBoxes.length < 2) signBoxes = collectSignBoxes(buttons);
    if (signBoxes.length < 2) signBoxes = collectSignBoxes(allElements);
    const sameSignRow = (a, b) =>
      Math.abs((a.rect.top + a.rect.height / 2) - (b.rect.top + b.rect.height / 2)) <= Math.max(16, Math.min(a.rect.height, b.rect.height) * 0.4) &&
      Math.abs(a.rect.height - b.rect.height) <= Math.max(a.rect.height, b.rect.height) * 0.5;
    let bestSignRow = [];
    for (const seed of signBoxes) {
      const row = signBoxes.filter((box) => box === seed || sameSignRow(seed, box));
      const distinct = new Set(row.map((box) => box.text)).size;
      const bestDistinct = new Set(bestSignRow.map((box) => box.text)).size;
      if (distinct > bestDistinct || (distinct === bestDistinct && row.length > bestSignRow.length)) {
        bestSignRow = row;
      }
    }
    const uniqueSigns = [];
    for (const box of bestSignRow.slice().sort((a, b) =>
      (a.rect.left - b.rect.left) || (a.rect.width * a.rect.height - b.rect.width * b.rect.height)
    )) {
      if (!uniqueSigns.some((other) => other.text === box.text)) uniqueSigns.push(box);
    }
    if (uniqueSigns.length < 2) {
      const rowPool = [...new Set([...buttons, ...clickable])]
        .filter((element) => isVisible(element) && !element.disabled && element.getAttribute("aria-disabled") !== "true")
        .map((element) => ({
          element,
          rect: element.getBoundingClientRect(),
          text: cleanText(element).replace(/\s+/g, " ").trim()
        }))
        .filter(({ rect, text }) =>
          rect.width >= 24 && rect.height >= 24 && rect.width <= 220 && rect.height <= 160 &&
          rect.bottom > 0 && rect.top < window.innerHeight &&
          rect.width / rect.height > 0.35 && rect.width / rect.height < 3.5 &&
          !ignoredLabels.test(text)
        );
      const sameButtonRow = (a, b) =>
        Math.abs((a.rect.top + a.rect.height / 2) - (b.rect.top + b.rect.height / 2)) <= Math.max(16, Math.min(a.rect.height, b.rect.height) * 0.4) &&
        Math.abs(a.rect.width - b.rect.width) <= Math.max(a.rect.width, b.rect.width) * 0.35 &&
        Math.abs(a.rect.height - b.rect.height) <= Math.max(a.rect.height, b.rect.height) * 0.35;
      const rows = [];
      for (const seed of rowPool) {
        const row = rowPool.filter((box) => box === seed || sameButtonRow(seed, box));
        const seen = [];
        for (const box of row.slice().sort((a, b) => a.rect.left - b.rect.left)) {
          const cx = box.rect.left + box.rect.width / 2;
          const cy = box.rect.top + box.rect.height / 2;
          if (!seen.some((entry) => Math.abs(entry.cx - cx) < 8 && Math.abs(entry.cy - cy) < 8)) {
            seen.push({ box, cx, cy });
          }
        }
        if (seen.length >= 2) rows.push(seen);
      }
      const rowSeen = rows
        .map((seen) => {
          const avgX = seen.reduce((sum, entry) => sum + entry.cx, 0) / seen.length;
          const score = (seen.length === 3 ? 100000 : seen.length * 1000) - Math.abs(avgX - window.innerWidth / 2);
          return { seen, score };
        })
        .sort((a, b) => b.score - a.score)[0]?.seen || [];
      if (rowSeen.length === 3) {
        const order = [">", "=", "<"];
        uniqueSigns.length = 0;
        rowSeen.forEach((seen, index) => uniqueSigns.push({ ...seen.box, text: order[index] }));
      }
    }
    if (uniqueSigns.length >= 2 && uniqueSigns.length <= 6) {
      const lines = pageText.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
      const nearText = readQuestion(uniqueSigns);
      let pair = readSignPair(nearText);
      if (!pair) {
        for (let index = 0; index < lines.length; index += 1) {
          const line = lines[index];
          if (!line.includes("?")) continue;
          const parts = line.split("?");
          const left = parts[0].trim();
          const right = parts.slice(1).join(" ").trim();
          if (signValueLike(left) && signValueLike(right)) {
            pair = { left, right, question: `${left} ? ${right}` };
            break;
          }
          if (!left && !right) {
            const previous = lines[index - 1] || "";
            const next = lines[index + 1] || "";
            if (signValueLike(previous) && signValueLike(next)) {
              pair = { left: previous, right: next, question: `${previous} ? ${next}` };
              break;
            }
          }
        }
      }
      if (!pair) {
        const titleIndex = lines.findIndex((line) => /pasirinkite\s+teising[aą]\s+ženkl[aą]|choose\s+the\s+correct\s+sign/i.test(line));
        if (titleIndex >= 0) {
          const values = lines.slice(titleIndex + 1).filter((line) =>
            line !== "?" && !signSymbols.test(line) && signValueLike(line) && !ignoredLabels.test(line)
          );
          if (values.length >= 2) {
            pair = { left: values[0], right: values[1], question: `${values[0]} ? ${values[1]}` };
          }
        }
      }
      if (!pair) {
        const signTop = Math.min(...uniqueSigns.map((box) => box.rect.top));
        const numericBoxes = allElements
          .filter((element) => isVisible(element) && !uniqueSigns.some((box) =>
            box.element === element || box.element.contains(element) || element.contains(box.element)
          ))
          .map((element) => ({
            element,
            rect: element.getBoundingClientRect(),
            text: cleanText(element).replace(/\s+/g, " ").trim()
          }))
          .filter(({ element, rect, text }) => {
            if (!text || text.length > 40 || !signValueLike(text)) return false;
            if (rect.width <= 0 || rect.height <= 0 || rect.bottom > signTop + 10 || rect.top < signTop - 320) return false;
            return !Array.from(element.children).some((child) => signValueLike(cleanText(child).trim()));
          });
        const numericRows = [];
        for (const box of numericBoxes) {
          const center = box.rect.top + box.rect.height / 2;
          const row = numericRows.find((entry) => Math.abs(entry.center - center) <= Math.max(18, box.rect.height * 0.6));
          if (row) row.items.push(box);
          else numericRows.push({ center, items: [box] });
        }
        const valueRow = numericRows
          .map((row) => {
            const distinct = [];
            for (const item of row.items.slice().sort((a, b) => a.rect.left - b.rect.left)) {
              if (!distinct.some((other) => other.text === item.text && Math.abs(other.rect.left - item.rect.left) < 12)) {
                distinct.push(item);
              }
            }
            return { ...row, distinct };
          })
          .filter((row) => new Set(row.distinct.map((item) => item.text)).size >= 2)
          .sort((a, b) => Math.abs(a.center - signTop) - Math.abs(b.center - signTop))[0];
        if (valueRow) {
          const values = [];
          for (const item of valueRow.distinct) {
            if (!values.some((other) => other.text === item.text)) values.push(item);
          }
          if (values.length >= 2) {
            pair = { left: values[0].text, right: values[1].text, question: `${values[0].text} ? ${values[1].text}` };
          }
        }
      }
      const question = pair?.question || nearText || lines[0] || "";
      result.choices = uniqueSigns.map(({ rect, text }) => ({
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
        text
      }));
      result.multi = false;
      result.choiceLayout = "sign";
      result.signTask = { left: pair?.left || "", right: pair?.right || "", question };
      result.question = question;
      result.signature = `sign||${question}||${result.choices.map((choice) => choice.text).join("|")}`;
      return result;
    }
  }

  const matrixLike = /smallest.{0,100}(?:set|number)|most narrow.{0,100}(?:set|number)|mažiausi[aą].{0,100}aib|siauriausi[aą].{0,100}aib|aib[eė].{0,100}priklauso/i.test(pageText.replace(/\s+/g, " ").trim());
  const checkboxCount = document.querySelectorAll('input[type="checkbox"], [role="checkbox"]').length;
  if (!pairsLike && (!matrixLike || checkboxCount < 9)) {
    const cellText = (el) => {
      const clone = el.cloneNode(true);
      clone.querySelectorAll(".katex").forEach((math) => {
        const tex = math.querySelector('annotation[encoding="application/x-tex"]');
        math.replaceWith(document.createTextNode(tex ? ` ${tex.textContent} ` : math.textContent));
      });
      return (clone.textContent || "").replace(/\s+/g, " ").trim();
    };

    const looksLikeMathValue = (s) => {
      if (!s || s.length > 40) return false;
      const stripped = s
        .replace(/\\?(?:frac|dfrac|tfrac|sqrt|pi|cdot|times|div|pm|mp|mathbb|infty|overline|subset|notin|cup|cap)(?![A-Za-z])/g, " ")
        .replace(/\\(?:left|right|mathrm|text|le|ge|ne|in)\b/g, " ")
        .replace(/✓|✔/gu, " ");
      if (!/[\dπ∞]|\\?pi(?![A-Za-z])/i.test(s)) return false;
      if (/[a-zA-ZąčęėįšųūžĄČĘĖĮŠŲŪŽ]{3,}/.test(stripped)) return false;
      return true;
    };

    const ignoredButtons = /^(patikrinti|kitas|kitas pratimas|grįžti į pamoką|bandyti dar kart\S*|bandykite dar kart\S*|atgal|toliau|pradėti|uždaryti|išeiti)$/i;
    const panelEl = typeof panel !== "undefined" ? panel : null;
    const rectCache = new Map();
    const textCache = new Map();
    const rectOf = (element) => {
      let rect = rectCache.get(element);
      if (!rect) {
        rect = element.getBoundingClientRect();
        rectCache.set(element, rect);
      }
      return rect;
    };
    const textOf = (element) => {
      if (!textCache.has(element)) {
        textCache.set(element, cellText(element));
      }
      return textCache.get(element);
    };
    const visibleFast = (element) => typeof element.checkVisibility === "function"
      ? element.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })
      : isVisible(element);
    const collectTiles = (accept) => {
      const found = new Map();
      const fieldQuery = 'textarea, select, input:not([type="checkbox"]):not([type="radio"])';
      for (const element of document.body.querySelectorAll("*")) {
        if (element.childElementCount > 12) continue;
        if (panelEl && panelEl.contains(element)) continue;
        const quick = (element.textContent || "").replace(/\s+/g, " ").trim();
        if (!quick || quick.length > 240 || ignoredButtons.test(quick) || !accept(quick)) continue;
        if (element.matches(fieldQuery) || element.querySelector(fieldQuery)) continue;
        if (!visibleFast(element)) continue;
        const rect = rectOf(element);
        const maxSide = setSelectionTask ? 420 : 280;
        const minRatio = setSelectionTask ? 0.2 : 0.3;
        const maxRatio = setSelectionTask ? 5.0 : 3.0;
        if (
          rect.width < 22 || rect.width > maxSide ||
          rect.height < 22 || rect.height > maxSide ||
          rect.width / rect.height <= minRatio || rect.width / rect.height >= maxRatio ||
          rect.bottom <= 0 || rect.top >= window.innerHeight
        ) {
          continue;
        }
        const raw = textOf(element) || (element.getAttribute("aria-label") || "").trim();
        if (!raw || raw.length > 240 || ignoredButtons.test(raw) || !accept(raw)) continue;
        found.set(element, { rect, text: raw });
      }
      return [...found.entries()].filter(([box]) =>
        ![...found.keys()].some((other) => other !== box && other.contains(box))
      );
    };
    const tilesOfLargestGroup = (entries) => {
      const sizes = new Map();
      for (const [, { rect }] of entries) {
        const key = `${Math.round(rect.width / 8)}x${Math.round(rect.height / 8)}`;
        sizes.set(key, (sizes.get(key) || 0) + 1);
      }
      const best = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0];
      if (!best || best[1] < 4) {
        return null;
      }
      const bestKey = best[0];
      const group = entries
        .filter(([, { rect }]) => `${Math.round(rect.width / 8)}x${Math.round(rect.height / 8)}` === bestKey)
        .map(([, { rect, text }]) => ({ rect, text }));
      const cells = group
        .map(({ rect, text }) => ({
          x: Math.round(rect.left + rect.width / 2),
          y: Math.round(rect.top + rect.height / 2),
          top: Math.round(rect.top),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
          text
        }))
        .filter((cell) => cell.x > 0 && cell.y > 0 && cell.x < window.innerWidth && cell.y < window.innerHeight)
        .sort((a, b) => (Math.abs(a.y - b.y) > 12 ? a.y - b.y : a.x - b.x));
      if (cells.length < 4) {
        return null;
      }
      const widths = group.map(({ rect }) => rect.width).sort((a, b) => a - b);
      const medianWidth = widths[Math.floor(widths.length / 2)] || 0;
      const xs = [...new Set(cells.map((cell) => cell.x))].sort((a, b) => a - b);
      const columns = xs.reduce((count, x, index) =>
        count + (index === 0 || x - xs[index - 1] > medianWidth * 0.6 ? 1 : 0), 0);
      return columns >= 2 ? cells : null;
    };
    const readTileQuestion = (cells) => {
      const verbs = /^(pasirinkite|pasirink|pažymėkite|pažymėk|raskite|surask|nurodykite|išsirinkite|atrinkite|nuspalvinkite|spustelėkite)/i;
      const centerX = cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length;
      const gridTop = Math.min(...cells.map((cell) => cell.top ?? cell.y));
      const probeX = Math.min(Math.max(Math.round(centerX), 1), window.innerWidth - 1);
      for (let y = gridTop - 6; y >= 0; y -= 10) {
        const hit = document.elementFromPoint(probeX, y);
        if (!hit || hit.closest("[data-mathsolver-badge]")) {
          continue;
        }
        let best = hit;
        while (best.parentElement && best.parentElement !== document.body) {
          const parent = best.parentElement;
          const rect = parent.getBoundingClientRect();
          if (rect.height > window.innerHeight * 0.5 || rect.width > window.innerWidth * 0.98 || rect.bottom >= gridTop - 2) {
            break;
          }
          best = parent;
        }
        const text = cellText(best);
        if (text.length >= 8) {
          const named = cells.map((cell) => cell.text).filter((cellText) => cellText && cellText.length >= 2);
          const dumped = named.filter((cellText) => text.includes(cellText)).length;
          if (named.length >= 2 && dumped >= Math.max(2, Math.ceil(cells.length / 3))) {
            continue;
          }
          return text.slice(0, 300);
        }
      }
      const questionEl = Array.from(document.body.querySelectorAll("p, h1, h2, h3, h4, div, span"))
        .filter((el) => isVisible(el) && !(panelEl && panelEl.contains(el)))
        .map((el) => ({ el, txt: cellText(el), bottom: el.getBoundingClientRect().bottom }))
        .filter(({ bottom, txt }) => bottom <= gridTop + 20 && txt.length >= 8 && txt.length <= 260 &&
          verbs.test(txt) && !/klausimui|pasirinkimą/i.test(txt))
        .sort((a, b) => b.bottom - a.bottom || a.txt.length - b.txt.length)[0];
      const lines = pageText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      return questionEl?.txt || lines.find((line) => verbs.test(line) && !/klausimui|pasirinkimą/i.test(line)) || "";
    };

    const lines = pageText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    let setTiles = null;
    if (setSelectionTask) {
      const mathNodes = document.querySelectorAll(".katex, mjx-container, .MathJax, math, [data-latex]");
      const tileCandidates = new Map();
      for (const math of mathNodes) {
        if (panelEl && panelEl.contains(math)) continue;
        if (!visibleFast(math)) continue;
        let node = math;
        for (let depth = 0; depth < 8; depth += 1) {
          const parent = node.parentElement;
          if (!parent || parent === document.body) break;
          const parentRect = rectOf(parent);
          if (parentRect.width > 420 || parentRect.height > 320) break;
          node = parent;
          if (node.matches(clickableSelector) || window.getComputedStyle(node).cursor === "pointer") break;
        }
        const rect = rectOf(node);
        if (rect.width < 26 || rect.height < 20 || rect.width > 420 || rect.height > 320) continue;
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
        const text = (textOf(node) || "").trim();
        if (!text || text.length > 60) continue;
        tileCandidates.set(node, { rect, text });
      }
      const outermost = [...tileCandidates.entries()].filter(([node]) =>
        ![...tileCandidates.keys()].some((other) => other !== node && other.contains(node))
      );
      if (outermost.length >= 4) {
        setTiles = tilesOfLargestGroup(outermost);
      }
    }
    if (!setTiles && setValueTask) {
      const picture = (() => {
        let best = null;
        for (const element of document.querySelectorAll("img, canvas")) {
          if (panelEl && panelEl.contains(element)) continue;
          if (!visibleFast(element)) continue;
          const rect = rectOf(element);
          if (rect.width < 220 || rect.height < 110) continue;
          if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= window.innerWidth || rect.top >= window.innerHeight) continue;
          const natural = element.tagName === "IMG"
            ? { w: element.naturalWidth || rect.width, h: element.naturalHeight || rect.height }
            : { w: element.width || rect.width, h: element.height || rect.height };
          if (natural.w < 120 || natural.h < 80) continue;
          let draw = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
          const fit = window.getComputedStyle(element).objectFit;
          if (fit === "contain" && natural.w > 0 && natural.h > 0) {
            const scale = Math.min(rect.width / natural.w, rect.height / natural.h);
            const w = natural.w * scale;
            const h = natural.h * scale;
            draw = {
              left: rect.left + (rect.width - w) / 2,
              top: rect.top + (rect.height - h) / 2,
              width: w,
              height: h
            };
          }
          const area = draw.width * draw.height;
          if (!best || area > best.area) best = { element, rect: draw, area };
        }
        return best;
      })();
      if (picture) {
        const above = lines.filter((line) => line.length >= 6 && line.length <= 220 &&
          !ignoredButtons.test(line) && !/(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|♥|❤)/iu.test(line));
        let task = above.find((line) => /[∈∉]/u.test(line)) ||
          above.find((line) => /pasirinkite\s+visus\s+skai/iu.test(line)) ||
          above.find((line) => /^(?:pasirinkite|pažymėkite|raskite|nurodykite)\s+visus/iu.test(line)) || "";
        if (!/[∈∉]/u.test(task)) {
          const mathSources = [...document.querySelectorAll(".katex")]
            .filter((math) => !(panelEl && panelEl.contains(math)))
            .filter((math) => rectOf(math).bottom <= picture.rect.top + 8)
            .map((math) => math.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim() || "")
            .filter((source) => /\\in|\\notin|∈|∉/u.test(source));
          if (mathSources.length) task = `${task} ${mathSources.join(" ")}`.trim();
        }
        let taskRect = null;
        const taskElements = Array.from(document.body.querySelectorAll("p, div, span, h1, h2, h3, h4"))
          .filter((element) => !(panelEl && panelEl.contains(element)) && isVisible(element))
          .map((element) => ({ element, rect: element.getBoundingClientRect() }))
          .filter(({ rect }) => rect.height > 8 && rect.height <= 240 && rect.width >= 80 &&
            rect.bottom <= picture.rect.top + 12 && rect.top >= picture.rect.top - 420)
          .map(({ element, rect }) => ({ text: cellText(element), rect }))
          .filter(({ text, rect }) => text.length >= 6 && text.length <= 260 &&
            (/[∈∉]/u.test(text) || /pasirinkite\s+visus\s+skai/iu.test(text)))
          .sort((a, b) => (b.rect.bottom - a.rect.bottom) || (a.rect.width * a.rect.height - b.rect.width * b.rect.height))[0];
        if (taskElements) {
          const r = taskElements.rect;
          taskRect = {
            x: Math.max(0, Math.round(r.left - 16)),
            y: Math.max(0, Math.round(r.top - 12)),
            width: Math.min(window.innerWidth, Math.round(r.width + 32)),
            height: Math.round(r.height + 24)
          };
        } else {
          const strip = Math.min(180, Math.max(0, Math.round(picture.rect.top)));
          if (strip >= 40) {
            taskRect = {
              x: Math.max(0, Math.round(picture.rect.left)),
              y: Math.round(picture.rect.top) - strip,
              width: Math.round(picture.rect.width),
              height: strip
            };
          }
        }
        const points = [];
        let container = picture.element.parentElement;
        for (let depth = 0; depth < 4 && container && container !== document.body; depth += 1) {
          const rect = rectOf(container);
          if (rect.width >= picture.rect.width * 1.05 && rect.height >= picture.rect.height * 1.05) break;
          container = container.parentElement;
        }
        const scope = container || picture.element.parentElement || document.body;
        for (const element of scope.querySelectorAll(".katex, mjx-container, .MathJax, math, [data-latex]")) {
          if (panelEl && panelEl.contains(element)) continue;
          if (!visibleFast(element)) continue;
          const rect = rectOf(element);
          const px = rect.left + rect.width / 2;
          const py = rect.top + rect.height / 2;
          if (px < picture.rect.left || px > picture.rect.right || py < picture.rect.top || py > picture.rect.bottom) continue;
          const tex = element.querySelector('annotation[encoding="application/x-tex"]')?.textContent;
          const text = (tex || textOf(element) || "").trim();
          if (!text || text.length > 40) continue;
          points.push({ x: Math.round(px), y: Math.round(py), text });
        }
        if (points.length < 3) {
          for (const element of scope.querySelectorAll("span, div, p")) {
            if (panelEl && panelEl.contains(element)) continue;
            if (element.childElementCount > 1) continue;
            if (!visibleFast(element)) continue;
            const text = (textOf(element) || "").trim();
            if (!text || text.length > 40 || !looksLikeMathValue(text)) continue;
            const rect = rectOf(element);
            if (rect.width < 4 || rect.height < 4) continue;
            const px = rect.left + rect.width / 2;
            const py = rect.top + rect.height / 2;
            if (px < picture.rect.left || px > picture.rect.right || py < picture.rect.top || py > picture.rect.bottom) continue;
            points.push({ x: Math.round(px), y: Math.round(py), text });
          }
        }
        const unique = [];
        for (const point of points) {
          if (!unique.some((other) => Math.abs(other.x - point.x) <= 8 && Math.abs(other.y - point.y) <= 8)) {
            unique.push(point);
          }
        }
        result.imagePick = {
          rect: {
            x: Math.round(picture.rect.left),
            y: Math.round(picture.rect.top),
            width: Math.round(picture.rect.width),
            height: Math.round(picture.rect.height)
          },
          taskRect,
          points: unique.slice(0, 80),
          source: unique.length >= 3 ? "dom" : "vision"
        };
        result.viewportWidth = window.innerWidth;
        result.gridQuestion = task.slice(0, 300);
        result.gridTitle = lines.find((line) => /lentel|aib/i.test(line) && line !== task) || "";
        return result;
      }
    }

    let cells = setTiles || tilesOfLargestGroup(collectTiles(looksLikeMathValue));
    let question = cells ? readTileQuestion(cells) : "";
    if (!cells && !setValueTask) {
      const statementCells = tilesOfLargestGroup(
        collectTiles((raw) => raw.length <= 160 && /[\p{L}\p{N}]/u.test(raw))
      );
      if (statementCells && new Set(statementCells.map((cell) => Math.round(cell.y / 24))).size >= 2) {
        cells = statementCells;
        question = readTileQuestion(cells);
      }
    }
    if (!cells && setSelectionTask) {
      const byNode = new Map();
      for (const math of document.querySelectorAll(".katex")) {
        if (panelEl && panelEl.contains(math)) continue;
        if (!visibleFast(math)) continue;
        let node = math;
        for (let depth = 0; depth < 6; depth += 1) {
          const parent = node.parentElement;
          if (!parent || parent === document.body) break;
          const parentRect = rectOf(parent);
          if (parentRect.width > 300 || parentRect.height > 300) break;
          node = parent;
        }
        const rect = rectOf(node);
        if (rect.width < 30 || rect.height < 24) continue;
        byNode.set(node, { rect, text: textOf(node) || cellText(node) });
      }
      const mathCells = byNode.size >= 4 ? tilesOfLargestGroup([...byNode.entries()]) : null;
      if (mathCells) {
        cells = mathCells;
        question = readTileQuestion(cells);
      }
    }
    let geometricSignature = "";
    if (!cells) {
      const deepElements = [];
      const walkDeep = (root) => {
        for (const element of root.querySelectorAll("*")) {
          deepElements.push(element);
          if (element.shadowRoot) {
            walkDeep(element.shadowRoot);
          }
        }
      };
      walkDeep(document.body);
      const boxes = [];
      for (const element of deepElements) {
        if (pagePanel && pagePanel.contains(element)) continue;
        if (element.closest('button, input, textarea, select, [role="button"]')) continue;
        const rect = rectOf(element);
        if (rect.width < 40 || rect.width > 320 || rect.height < 40 || rect.height > 320) continue;
        if (rect.width / rect.height <= 0.4 || rect.width / rect.height >= 2.5) continue;
        if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
        if (!visibleFast(element)) continue;
        boxes.push({ element, rect });
      }
      const outer = boxes.filter(({ element }) =>
        !boxes.some((other) => other.element !== element && other.element.contains(element))
      );
      const sizeKey = ({ rect }) => `${Math.round(rect.width / 10)}x${Math.round(rect.height / 10)}`;
      const sizeCounts = new Map();
      for (const box of outer) {
        sizeCounts.set(sizeKey(box), (sizeCounts.get(sizeKey(box)) || 0) + 1);
      }
      const bestSize = [...sizeCounts.entries()].sort((a, b) => b[1] - a[1])[0];
      if (bestSize && bestSize[1] >= 4) {
        const members = outer.filter((box) => sizeKey(box) === bestSize[0]);
        const widths = members.map(({ rect }) => rect.width).sort((a, b) => a - b);
        const medianWidth = widths[Math.floor(widths.length / 2)] || 0;
        const xs = [...new Set(members.map(({ rect }) => Math.round(rect.left + rect.width / 2)))]
          .sort((a, b) => a - b);
        const columns = xs.reduce((count, x, index) =>
          count + (index === 0 || x - xs[index - 1] > medianWidth * 0.6 ? 1 : 0), 0);
        const labels = deepElements
          .filter((element) => !(pagePanel && pagePanel.contains(element)))
          .map((element) => ({ element, text: (element.textContent || "").replace(/\s+/g, " ").trim() }))
          .filter(({ text }) => text && text.length <= 60);
        if (columns >= 2) {
          const geometric = members
            .map(({ element, rect }) => {
              const rounded = {
                x: Math.round(rect.left + rect.width / 2),
                y: Math.round(rect.top + rect.height / 2),
                top: Math.round(rect.top),
                w: Math.round(rect.width),
                h: Math.round(rect.height)
              };
              const inside = labels.filter(({ element: labelElement }) => {
                if (element.contains(labelElement)) return true;
                const labelRect = rectOf(labelElement);
                if (labelRect.width > rect.width || labelRect.height > rect.height) return false;
                const lx = labelRect.left + labelRect.width / 2;
                const ly = labelRect.top + labelRect.height / 2;
                return lx >= rect.left && lx <= rect.right && ly >= rect.top && ly <= rect.bottom;
              }).sort((a, b) => b.text.length - a.text.length);
              const text = inside.length ? (textOf(inside[0].element) || inside[0].text) : "";
              return { ...rounded, text: text && text.length <= 60 ? text : "" };
            })
            .filter((cell) => cell.x > 0 && cell.y > 0 && cell.x < window.innerWidth && cell.y < window.innerHeight)
            .sort((a, b) => (Math.abs(a.y - b.y) > 12 ? a.y - b.y : a.x - b.x));
          const heights = geometric.map((cell) => cell.h).sort((a, b) => a - b);
          const medianHeight = heights[Math.floor(heights.length / 2)] || 0;
          const ys = [...new Set(geometric.map((cell) => cell.y))].sort((a, b) => a - b);
          const rows = ys.reduce((count, y, index) =>
            count + (index === 0 || y - ys[index - 1] > medianHeight * 0.6 ? 1 : 0), 0);
          if (geometric.length >= 6 && rows >= 2) {
            const rawLabels = geometric.map((cell) => cell.text);
            const labelsUsable = rawLabels.every(Boolean) && new Set(rawLabels).size === rawLabels.length;
            geometricSignature = rawLabels.join(" | ");
            cells = geometric.map((cell, index) =>
              labelsUsable ? cell : { ...cell, text: `#${index + 1}` }
            );
            question = readTileQuestion(cells);
            if (!question) {
              const gridTop = Math.min(...cells.map((cell) => cell.top));
              const verbLine = deepElements
                .filter((element) => !(pagePanel && pagePanel.contains(element)))
                .map((element) => ({
                  element,
                  text: (element.textContent || "").replace(/\s+/g, " ").trim(),
                  rect: rectOf(element)
                }))
                .filter(({ text, rect }) => text.length >= 8 && text.length <= 300 && rect.width > 0 &&
                  rect.bottom <= gridTop + 20 &&
                  /^(?:pasirinkite|pasirink|pažymėkite|pažymėk|raskite|suraskite|nurodykite|išsirinkite)/i.test(text))
                .sort((a, b) => a.text.length - b.text.length);
              question = verbLine[0] ? cellText(verbLine[0].element) : "";
            }
            if (!question) {
              question = lines.find((line) =>
                /^(?:pasirinkite|pažymėkite|raskite|nurodykite)/i.test(line) && line.length >= 8
              ) || "";
            }
          }
        }
      }
    }
    if (cells && question) {
      const named = cells.map((cell) => cell.text).filter((cellText) => cellText && cellText.length >= 2);
      const dumped = named.filter((cellText) => question.includes(cellText)).length;
      if (named.length >= 2 && dumped >= Math.max(2, Math.ceil(cells.length / 3))) {
        question = "";
      }
      if (question && setSelectionTask && !/[∈∉]|\\in|\\notin/u.test(question)) {
        const setLine = lines.find((line) => /[∈∉]/u.test(line) && line.length <= 200);
        if (setLine) {
          question = setLine;
        } else {
          const gridTop = Math.min(...cells.map((cell) => cell.top ?? cell.y));
          const membershipMath = [...document.querySelectorAll(".katex")]
            .filter((math) => !(panelEl && panelEl.contains(math)))
            .filter((math) => rectOf(math).bottom <= gridTop + 6)
            .map((math) => math.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim() || "")
            .filter((tex) => /\\in|\\notin|∈|∉/u.test(tex));
          if (membershipMath.length) {
            question = `${question} ${membershipMath.join(" ")}`.trim();
          }
        }
      }
    }
    if (cells && !question) {
      const candidates = lines.filter((line) => line.length >= 8 && !ignoredButtons.test(line) &&
        !/(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|♥|❤)/iu.test(line));
      question = (candidates.find((line) => /[∈∉]/u.test(line)) || candidates.slice(0, 2).join(" ")).slice(0, 300);
    }
    if (cells && question) {
      result.gridQuestion = question;
      result.gridTitle = lines.find((line) => /lentel|aib/i.test(line) && line !== question) || "";
      result.grid = cells;
      result.gridVisual = cells.some((cell) => /^#\d+$/.test(cell.text));
      result.gridSignature = geometricSignature;
      return result;
    }
    if (cells && cells.length >= 4) {
      result.gridQuestion = "";
      result.gridTitle = lines[0] || document.title || "";
      result.grid = cells;
      result.gridVisual = true;
      result.gridSignature = geometricSignature;
      return result;
    }
  }

  const matrixTaskText = pageText.replace(/\s+/g, " ").trim();
  const isSetClassification = /smallest.{0,100}(?:set|number)|most narrow.{0,100}(?:set|number)|mažiausi[aą].{0,100}aib|siauriausi[aą].{0,100}aib|aib[eė].{0,100}priklauso/i.test(matrixTaskText);
  if (isSetClassification) {
    const controls = Array.from(document.querySelectorAll('input[type="checkbox"], [role="checkbox"]'))
      .filter((element) => !(element instanceof HTMLInputElement && element.parentElement?.closest('[role="checkbox"]')))
      .map((element) => {
        const label = element instanceof HTMLInputElement ? element.closest("label") : null;
        const target = isVisible(element) ? element : label && isVisible(label) ? label : null;
        if (!target) {
          return null;
        }
        const rect = target.getBoundingClientRect();
        const stateControl = element instanceof HTMLInputElement
          ? element
          : element.querySelector('input[type="checkbox"]') || element;
        return {
          target,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          width: rect.width,
          height: rect.height,
          checked: stateControl instanceof HTMLInputElement
            ? stateControl.checked
            : stateControl.hasAttribute("aria-checked")
              ? stateControl.getAttribute("aria-checked") === "true"
              : null
        };
      })
      .filter(Boolean)
      .filter((control) =>
        control.width > 0 &&
        control.height > 0 &&
        control.x > 0 &&
        control.y > 0 &&
        control.x < window.innerWidth &&
        control.y < window.innerHeight
      );
    const median = (values) => {
      const sorted = values.slice().sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)] || 0;
    };
    const clusterAxis = (items, axis, tolerance) => {
      const sorted = items.slice().sort((a, b) => a[axis] - b[axis]);
      const clusters = [];
      for (const item of sorted) {
        const last = clusters[clusters.length - 1];
        if (last && Math.abs(item[axis] - last.center) <= tolerance) {
          last.items.push(item);
          last.center = last.items.reduce((sum, member) => sum + member[axis], 0) / last.items.length;
        } else {
          clusters.push({ center: item[axis], items: [item] });
        }
      }
      return clusters;
    };
    const rowTolerance = Math.max(8, median(controls.map((control) => control.height)) * 0.75);
    const columnTolerance = Math.max(8, median(controls.map((control) => control.width)) * 0.75);
    const rowClusters = clusterAxis(controls, "y", rowTolerance);
    const columnClusters = clusterAxis(controls, "x", columnTolerance);
    const rows = rowClusters.map((row) => {
      const rowControls = controls.filter((control) => Math.abs(control.y - row.center) <= rowTolerance);
      const cells = columnClusters.map((column) =>
        rowControls
          .filter((control) => Math.abs(control.x - column.center) <= columnTolerance)
          .sort((a, b) => Math.abs(a.x - column.center) - Math.abs(b.x - column.center))[0]
      );
      return cells.every(Boolean)
        ? cells.map((control) => ({
          x: Math.round(control.x),
          y: Math.round(control.y),
          checked: control.checked
        }))
        : null;
    });
    if (
      rowClusters.length >= 3 &&
      columnClusters.length >= 3 &&
      controls.length === rowClusters.length * columnClusters.length &&
      rows.every(Boolean)
    ) {
      const stableLines = pageText.split(/\r?\n/)
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter((line) => line && !/^(?:patikrinti|kitas(?: pratimas)?|bandy(?:ti|kite)\s+dar\s+kart\S*|teisingai!?|neteisingai!?|šaunu!?)$/i.test(line))
        .filter((line) => !/(?:health|heart|lives?|life|gyvyb\p{L}*|šird\p{L}*|♥|❤)/iu.test(line));
      if (Number.isInteger(healthRemaining)) {
        const healthIndex = stableLines.findIndex((line) => line === String(healthRemaining));
        if (healthIndex >= 0) {
          stableLines.splice(healthIndex, 1);
        }
      }
      const signature = `${stableLines.join(" ")}||${rowClusters.length}x${columnClusters.length}`;
      result.matrix = {
        rows,
        rowCount: rowClusters.length,
        columnCount: columnClusters.length,
        question: matrixTaskText.slice(0, 300),
        signature
      };
      return result;
    }
  }

  if (!isPairs) {
    let rows = [];
    const choiceControlSelector = 'input[type="radio"], [role="radio"], input[type="checkbox"], [role="checkbox"]';
    const radios = Array.from(document.querySelectorAll(choiceControlSelector)).filter(isVisible);
    if (radios.length >= 2) {
      rows = radios.map((radio) => {
        let row = radio.closest("label") || radio;
        while (row.parentElement && row.parentElement !== document.body &&
          row.parentElement.querySelectorAll(choiceControlSelector).length <= 1 &&
          row.parentElement.getBoundingClientRect().width <= window.innerWidth * 0.98) {
          row = row.parentElement;
        }
        return { element: row, rect: row.getBoundingClientRect() };
      });
    } else {
      const wide = clickable
        .map((element) => ({ element, rect: element.getBoundingClientRect() }))
        .filter(({ rect }) => rect.width >= window.innerWidth * 0.4 && rect.height >= 30 && rect.height <= 200 &&
          rect.bottom > 0 && rect.top < window.innerHeight);
      const outer = wide.filter(({ element }) => !wide.some((other) => other.element !== element && other.element.contains(element)));
      const seed = outer.reduce((best, item) => {
        const same = outer.filter((other) => Math.abs(other.rect.left - item.rect.left) <= 12 &&
          Math.abs(other.rect.width - item.rect.width) <= 0.1 * item.rect.width);
        return same.length > best.length ? same : best;
      }, []);
      const stacked = seed.every((item, index) => index === 0 || Math.abs(item.rect.top - seed[index - 1].rect.top) > 20);
      rows = seed.length >= 2 && seed.length <= 8 && stacked ? seed : [];
    }
    rows = rows.filter((row) => row.rect.width > 0).sort((a, b) => a.rect.top - b.rect.top);
    if (rows.length >= 2 && rows.length <= 8) {
      const group = rows.map((row) => ({ ...row, text: cleanText(row.element) }));
      const rowElements = group.map((row) => row.element);
      const task = [];
      for (const math of document.querySelectorAll(".katex")) {
        if (rowElements.some((row) => row.contains(math))) continue;
        const tex = math.querySelector('annotation[encoding="application/x-tex"]');
        task.push((tex ? tex.textContent : math.textContent).replace(/\s+/g, " ").trim());
      }
      const question = readQuestion(group);
      const isMulti = /pasirinkite\s+vien[ąa]\s+ar\s+daugiau|pasirink\w*\s+visus|pasirinkite\s+visus|select\s+all/i.test(pageText) ||
        radios.some((radio) => radio.matches('input[type="checkbox"], [role="checkbox"]')) ||
        group.some(({ element }) => element.querySelector('input[type="checkbox"], [role="checkbox"]'));
      const tickState = (element) => {
        const control = element.matches('input, [role="checkbox"], [role="radio"]')
          ? element
          : element.querySelector('input[type="checkbox"], input[type="radio"], [role="checkbox"], [role="radio"], [aria-checked]');
        if (!control) {
          return null;
        }
        if (control instanceof HTMLInputElement) {
          return control.checked;
        }
        const aria = control.getAttribute("aria-checked");
        return aria === null ? null : aria === "true";
      };
      result.multi = isMulti;
      result.question = question;
      result.choices = group.map(({ element, rect, text }) => ({
        x: Math.round(rect.left + Math.min(rect.width / 2, 120)),
        y: Math.round(rect.top + rect.height / 2),
        text,
        checked: tickState(element)
      }));
      result.signature = `${isMulti ? "multi" : "choice"}||${question}||${task.join(" | ")}||${result.choices.map((choice) => choice.text).join("|")}`;
      return result;
    }
  }

  if (pairsMode) {
    const isBubble = ({ text, rect }) =>
      text.length <= 60 &&
      rect.width >= 56 && rect.height >= 28 &&
      !/^[?!×✕✓✗←→↑↓<>…•·:;,./\\|\s]+$/u.test(text) &&
      !/^(?:patikrinti|kitas|atgal|toliau|pradėti|uždaryti|išeiti|pagalba)$/i.test(text);
    let bubbles = toBoxes(clickable).filter(isBubble);
    if (bubbles.length < 2 && isPairs && allElements.length <= 3000) {
      const textElements = allElements.filter((element) => isVisible(element) && element.textContent.trim());
      bubbles = toBoxes(textElements).filter(isBubble);
    }
    const cardGroup = bubbles.length >= 2 ? pickGroup(bubbles) : [];
    if (cardGroup.length >= 2 && cardGroup.length <= 24) {
      bubbles = cardGroup;
    }
    if (bubbles.length >= 2 && bubbles.length <= 24) {
      bubbles.sort((a, b) => {
        const ay = a.rect.top + a.rect.height / 2;
        const by = b.rect.top + b.rect.height / 2;
        return Math.abs(ay - by) > Math.min(a.rect.height, b.rect.height) * 0.5 ? ay - by : a.rect.left - b.rect.left;
      });
      result.bubbles = bubbles.map(({ rect, text }) => ({
        x: Math.round(rect.left + rect.width / 2),
        y: Math.round(rect.top + rect.height / 2),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        text
      }));
    }
    return result;
  }

  let group = pickGroup(toBoxes(clickable));
  let question = group.length >= 2 ? readQuestion(group) : "";
  let found = group.length >= 2 && group.length <= 8;

  if (!found && allElements.length <= 3000) {
    const textElements = allElements.filter((element) => isVisible(element) && element.textContent.trim());
    group = pickGroup(toBoxes(textElements));
    question = group.length >= 3 ? readQuestion(group) : "";
    found = group.length >= 3 && group.length <= 8 && Boolean(question);
  }

  if (found) {
    const averageHeight = group.reduce((sum, box) => sum + box.rect.height, 0) / group.length;
    group.sort((a, b) => {
      const ay = a.rect.top + a.rect.height / 2;
      const by = b.rect.top + b.rect.height / 2;
      return Math.abs(ay - by) > averageHeight * 0.5 ? ay - by : a.rect.left - b.rect.left;
    });
    result.options = group.map(({ rect, text }) => ({
      x: Math.round(rect.left + rect.width / 2),
      y: Math.round(rect.top + rect.height / 2),
      text
    }));
    result.signature = `${question}||${result.options.map((option) => option.text).join("|")}`;
    return result;
  }

  result.playButton = findPlayButton();
  return result;
}

function readMatrixRowVerdictsInPage(rows) {
  const isVisible = (element) => {
    const style = window.getComputedStyle(element);
    return element.getClientRects().length > 0 && style.visibility !== "hidden" &&
      style.display !== "none" && style.opacity !== "0";
  };
  const parseColor = (value) => {
    const match = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(value || "");
    return match ? { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]), a: match[4] === undefined ? 1 : Number(match[4]) } : null;
  };
  const verdictOfColor = (color) => {
    if (!color || color.a < 0.3) return "";
    const { r, g, b } = color;
    if (r - Math.max(g, b) >= 6) return "wrong";
    if (g - r >= 6 && g >= b - 10) return "ok";
    return "";
  };
  const centers = rows.map((row) => row[0]?.y ?? 0).sort((a, b) => a - b);
  const steps = centers.slice(1).map((y, index) => y - centers[index]).filter((step) => step > 0).sort((a, b) => a - b);
  const tolerance = Math.max(12, (steps[Math.floor(steps.length / 2)] || 60) * 0.5);
  const firstColumnX = Math.min(...rows.map((row) => row[0]?.x ?? Infinity));
  const verdicts = rows.map(() => "");
  const put = (index, verdict) => {
    if (verdict && !verdicts[index]) verdicts[index] = verdict;
  };
  for (const element of document.querySelectorAll("body *")) {
    if (!isVisible(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 3 || rect.height < 3) continue;
    if (rect.left >= firstColumnX - 4 || rect.right > firstColumnX - 4) continue;
    const centerY = rect.top + rect.height / 2;
    const index = rows.findIndex((row) => Math.abs((row[0]?.y ?? -9999) - centerY) <= tolerance);
    if (index < 0) continue;
    const text = (element.textContent || "").replace(/\s+/g, " ").trim();
    const label = `${element.getAttribute("aria-label") || ""} ${element.getAttribute("title") || ""}`;
    if (/[✓✔]/.test(text) || /teisingai|correct|right/i.test(label)) {
      put(index, "ok");
      continue;
    }
    if (/[✗✖✕]/.test(text) || /neteisingai|incorrect|wrong/i.test(label)) {
      put(index, "wrong");
    }
  }
  for (const element of document.querySelectorAll("body *")) {
    if (!isVisible(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 14 || rect.height > tolerance * 2.5) continue;
    if (rect.left >= firstColumnX - 4) continue;
    const centerY = rect.top + rect.height / 2;
    const index = rows.findIndex((row) => Math.abs((row[0]?.y ?? -9999) - centerY) <= tolerance);
    if (index < 0 || verdicts[index]) continue;
    let verdict = "";
    for (let node = element, depth = 0; node && node !== document.body && depth < 3 && !verdict; depth += 1, node = node.parentElement) {
      const style = window.getComputedStyle(node);
      verdict = verdictOfColor(parseColor(style.backgroundColor)) || verdictOfColor(parseColor(style.borderTopColor));
    }
    put(index, verdict);
  }
  return verdicts;
}

function showBadgesInPage(bubbles) {
  document.querySelectorAll("[data-mathsolver-badge]").forEach((node) => node.remove());
  bubbles.forEach((bubble, index) => {
    const badge = document.createElement("div");
    badge.setAttribute("data-mathsolver-badge", "1");
    badge.textContent = String(index + 1);
    Object.assign(badge.style, {
      position: "fixed",
      left: `${bubble.x - bubble.w / 2 - 6}px`,
      top: `${bubble.y - bubble.h / 2 - 6}px`,
      minWidth: "22px",
      height: "22px",
      padding: "0 4px",
      boxSizing: "border-box",
      borderRadius: "11px",
      background: "#d50000",
      color: "#fff",
      font: "bold 14px/22px Arial, sans-serif",
      textAlign: "center",
      zIndex: "2147483647",
      pointerEvents: "none"
    });
    document.documentElement.appendChild(badge);
  });
}

function hideBadgesInPage() {
  document.querySelectorAll("[data-mathsolver-badge]").forEach((node) => node.remove());
}

function clickPointInPage(x, y) {
  const target = document.elementFromPoint(x, y);
  if (!target) {
    return false;
  }
  const base = { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 0 };
  const pointer = { ...base, pointerId: 1, pointerType: "mouse", isPrimary: true };
  const fire = (EventType, type, init) => target.dispatchEvent(new EventType(type, init));
  fire(PointerEvent, "pointerover", pointer);
  fire(MouseEvent, "mouseover", base);
  fire(PointerEvent, "pointerdown", { ...pointer, buttons: 1 });
  fire(MouseEvent, "mousedown", { ...base, buttons: 1 });
  fire(PointerEvent, "pointerup", pointer);
  fire(MouseEvent, "mouseup", base);
  fire(MouseEvent, "click", base);
  return true;
}

async function clearAnswerFieldsInPage() {
  const selector = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="tel"], input[type="email"], input[type="url"], textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const readValue = (field) =>
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : field.textContent;
  let cleared = 0;
  for (const field of document.querySelectorAll(selector)) {
    const style = window.getComputedStyle(field);
    if (
      field.getClientRects().length === 0 || style.visibility === "hidden" || style.display === "none" ||
      field.matches(":disabled, [readonly]") || !readValue(field)?.trim()
    ) {
      continue;
    }
    field.focus({ preventScroll: true });
    document.execCommand("selectAll", false);
    document.execCommand("delete", false);
    if (readValue(field)?.trim()) {
      if (field instanceof HTMLInputElement) {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "");
      } else if (field instanceof HTMLTextAreaElement) {
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(field, "");
      } else {
        field.textContent = "";
      }
      field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContent" }));
    }
    cleared += 1;
  }
  return cleared;
}

function clickExerciseButton(label, partial = false) {
  const buttonText = (element) =>
    (element instanceof HTMLInputElement ? element.value : element.textContent || "").replace(/\s+/g, " ").trim();
  const button = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]'))
    .find((element) => {
      const style = window.getComputedStyle(element);
      const text = buttonText(element).toLowerCase();
      const wanted = label.toLowerCase();
      return (partial ? text.includes(wanted) : text === wanted) &&
        element.getClientRects().length > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        !element.disabled &&
        element.getAttribute("aria-disabled") !== "true";
    });
  if (!button) {
    return false;
  }
  button.click();
  return true;
}

function clickRetryButtonInPage() {
  const retryPattern = /bandy(?:ti|kite)\s+dar\s+kart/i;
  const button = Array.from(document.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]'))
    .find((element) => {
      const style = window.getComputedStyle(element);
      const text = (element instanceof HTMLInputElement ? element.value : element.textContent || "")
        .replace(/\s+/g, " ")
        .trim();
      return retryPattern.test(text) &&
        element.getClientRects().length > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        !element.disabled &&
        element.getAttribute("aria-disabled") !== "true";
    });
  if (!button) {
    return false;
  }
  button.click();
  return true;
}

function scrollEmptyFieldsIntoView() {
  const fieldSelector = 'input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="tel"], input[type="email"], input[type="url"], textarea, [contenteditable="true"], [contenteditable=""], [role="textbox"]';
  const field = Array.from(document.querySelectorAll(fieldSelector)).find((element) => {
    const style = window.getComputedStyle(element);
    const value = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement ? element.value : element.textContent;
    return element.getClientRects().length > 0 &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      !element.matches(":disabled, [readonly]") &&
      !value?.trim();
  });
  if (!field) {
    return;
  }
  const rect = field.getBoundingClientRect();
  if (rect.top < 80 || rect.bottom > window.innerHeight - 80) {
    field.scrollIntoView({ block: "center" });
  }
}

function copyTextFromPanel(text) {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    Object.assign(area.style, {
      position: "fixed",
      top: "-1000px",
      left: "-1000px",
      opacity: "0",
      pointerEvents: "none"
    });
    document.body.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    area.remove();
    return copied === true;
  } catch (error) {
    return false;
  }
}

async function copyTextInPage(text) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    Object.assign(area.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "1px",
      height: "1px",
      padding: "0",
      border: "0",
      opacity: "0",
      pointerEvents: "none"
    });
    const active = document.activeElement;
    const selection = window.getSelection ? window.getSelection() : null;
    const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    (document.body || document.documentElement).appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (error) {
      copied = false;
    }
    area.remove();
    if (active && typeof active.focus === "function") {
      try {
        active.focus({ preventScroll: true });
      } catch (error) {
      }
    }
    if (selection) {
      try {
        selection.removeAllRanges();
        if (savedRange) selection.addRange(savedRange);
      } catch (error) {
      }
    }
    return copied === true;
  } catch (error) {
    return false;
  }
}

async function ensureClipboardOffscreenDocument() {
  if (!chrome.offscreen) {
    return false;
  }
  const url = chrome.runtime.getURL("src/offscreen/offscreen.html");
  if (chrome.runtime.getContexts) {
    try {
      const contexts = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
      if (contexts.some((context) => context.documentUrl === url || String(context.documentUrl || "").endsWith("/src/offscreen/offscreen.html"))) {
        return true;
      }
    } catch (error) {
    }
  }
  try {
    await chrome.offscreen.createDocument({
      url: "src/offscreen/offscreen.html",
      reasons: ["CLIPBOARD"],
      justification: "Copy the solved answer to the clipboard when the side panel is not focused."
    });
    return true;
  } catch (error) {
    return /single offscreen document/i.test(String(error?.message || error));
  }
}

async function copyTextWithOffscreen(value) {
  try {
    if (!(await ensureClipboardOffscreenDocument())) {
      return false;
    }
    const response = await chrome.runtime.sendMessage({
      type: "SCORPX_OFFSCREEN_COPY",
      target: "offscreen",
      text: value
    });
    return response?.ok === true;
  } catch (error) {
    return false;
  }
}

async function writeClipboardText(text, tabId) {
  const value = formatForClipboard(text);
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch (error) {
  }
  if (copyTextFromPanel(value)) {
    return true;
  }
  let targetTabId = Number.isInteger(tabId) ? tabId : null;
  if (!Number.isInteger(targetTabId)) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      targetTabId = Number.isInteger(tab?.id) ? tab.id : null;
    } catch (error) {
      targetTabId = null;
    }
  }
  if (Number.isInteger(targetTabId)) {
    try {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: targetTabId },
        func: copyTextInPage,
        args: [value]
      });
      if (injection?.result === true) {
        return true;
      }
    } catch (error) {
    }
  }
  if (await copyTextWithOffscreen(value)) {
    return true;
  }
  try {
    const response = await chrome.runtime.sendMessage({ type: "MATH_SOLVER_COPY_TEXT", text: value });
    if (response?.ok === true) {
      return true;
    }
  } catch (error) {
  }
  return false;
}

async function copyText(text, label, button) {
  if (!text) {
    return;
  }
  try {
    const copied = await writeClipboardText(text);
    if (!copied) {
      throw new Error("Clipboard write failed.");
    }
    const buttonLabel = button.querySelector("span");
    if (!buttonLabel) {
      throw new Error("Copy button label is unavailable.");
    }
    const defaultLabel = button.dataset.defaultLabel || buttonLabel.textContent;
    button.dataset.defaultLabel = defaultLabel;
    buttonLabel.textContent = "Nukopijuota!";
    button.disabled = true;
    const feedbackTimer = setTimeout(() => {
      buttonLabel.textContent = defaultLabel;
      copyFeedbackTimers.delete(button);
      updateCopyButtons();
    }, 1600);
    copyFeedbackTimers.set(button, feedbackTimer);
    setStatus(`${label} copied to clipboard.`, false);
    clearTimeout(copiedTimeout);
    copiedTimeout = setTimeout(() => setStatus("Solution ready.", false), 1800);
  } catch (error) {
    console.error(`Could not copy the ${label.toLowerCase()}:`, error);
    setStatus("Could not access the clipboard. Check clipboard permissions and try again.", true);
  }
}

function parseFieldAnswers(answer) {
  const values = [];
  let lastIndex = 0;
  for (const line of answer.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    const match = line.match(/^\s*\[(\d+)\]\s*(.+?)\s*$/);
    if (!match || (values.length && Number(match[1]) !== lastIndex + 1)) {
      if (values.length) {
        break;
      }
      continue;
    }
    lastIndex = Number(match[1]);
    values.push(stripFieldLabel(match[2]));
  }
  return values;
}

function stripFieldLabel(value) {
  const stripped = value.replace(/^\s*\p{L}[\p{L}\s]{3,60}[:：]\s*/u, "").trim();
  return (stripped || value).trim();
}

function getFinalAnswer(answer) {
  return answer.split(/\r?\n/, 1)[0]
    .replace(/^\s*(?:(?:(?:galutinis|final)\s+)?atsakymas|answer|solution)\s*[:：-]\s*/i, "")
    .trim();
}

function getCopyAnswer(answer) {
  const choice = answer.match(/^\s*(?:teisingas\s+variantas|correct\s+(?:option|answer))\s*:\s*(\d+|[A-Z])(?=[.)\s]|$)[.)]?\s*(.*)$/i);
  if (!choice) {
    return answer;
  }

  const unit = choice[2].match(/^((?:(?:km|hm|dam|dm|cm|mm|m|kg|hg|dag|dg|cg|mg|g|t|kl|hl|dal|dl|cl|ml|l|s|min|h|n|j|w|pa|°c|°f)(?:[²³])?)(?:\/(?:s|min|h))?)(?=$|[\s.,;:])/i);
  return unit ? `${choice[1]} ${unit[1]}` : choice[1];
}

function formatForClipboard(text) {
  const formatMemberships = (value) => value
    .replace(/\s*∈\s*/g, "\\in ")
    .replace(/\s*∉\s*/g, "\\notin ");
  const formatFractions = (value, wrapInMath = true) => value.replace(
    /([+-]?\d+(?:[.,]\d+)?)\s*\/\s*([+-]?\d+(?:[.,]\d+)?)/g,
    (_, numerator, denominator) => {
      const numeratorValue = numerator.trim();
      const denominatorValue = denominator.trim();
      const isNegative = numeratorValue.startsWith("-") !== denominatorValue.startsWith("-");
      const fraction = `\\frac{${numeratorValue.replace(/^[+-]/, "")}}{${denominatorValue.replace(/^[+-]/, "")}}`;
      const sign = isNegative ? "-" : "";
      return `${sign}${fraction}`;
    }
  );
  const sets = [];
  const textWithSetPlaceholders = text.replace(/\{([^{}]+)\}/g, (_, contents) => {
    sets.push(formatMemberships(formatFractions(contents, false)));
    return `\uE000${sets.length - 1}\uE001`;
  });
  const formattedText = textWithSetPlaceholders.split(/\r?\n/).map((line) => {
    if (/[∈∉]/.test(line)) {
      return `${formatMemberships(formatFractions(line, false)).trim()}`;
    }
    return formatInputValue(formatFractions(line));
  }).join("\n");
  return formattedText.replace(/\uE000(\d+)\uE001/g, (_, index) =>
    `\\left\\lbrace${sets[Number(index)]}\\right\\rbrace`
  ).replace(/\$/g, "");
}

async function updateDetectedWebsite() {
  if (websiteCheckBusy) return;
  websiteCheckBusy = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id;
    currentTabUrl = tab?.url || "";
    const hostname = tab?.url ? new URL(tab.url).hostname.replace(/^www\./i, "").toLowerCase() : "";
    const supported = isSupportedPage(tab?.url);
    const loginPage = isLoginPage(tab?.url);
    websiteNameElement.textContent = supported ? SUPPORTED_HOST : loginPage ? "Login required" : hostname || tab?.title || "No website detected";
    websiteDetectedElement.classList.toggle("unavailable", !supported);
    websiteDetectedElement.title = supported
      ? `Current website: ${SUPPORTED_HOST}`
      : loginPage
        ? `Please log in to Eduten. ScorpX works on ${SUPPORTED_HOST} after you log in.`
        : `ScorpX works on ${SUPPORTED_HOST} only${hostname ? `. This page is ${hostname}` : ""}.`;
    const otherWebsite = !supported && !loginPage && Boolean(tab?.url) && /^https?:/i.test(tab.url);
    const nextMode = loginPage ? "login" : otherWebsite ? "other" : "";
    if (loginOverlayElement && nextMode !== overlayMode) {
      overlayMode = nextMode;
      if (loginPage) {
        if (loginTitleElement) loginTitleElement.textContent = "Please log in to Eduten";
        if (loginMessageElement) loginMessageElement.innerHTML = 'When the page changes to <span class="login-host">app.eduten.com</span>, you can use ScorpX.';
      } else if (otherWebsite) {
        if (loginTitleElement) loginTitleElement.textContent = "Please go to Eduten";
        if (loginMessageElement) loginMessageElement.innerHTML = 'Open <span class="login-host">app.eduten.com</span> to use ScorpX.';
      }
      loginOverlayElement.classList.toggle("is-visible", Boolean(nextMode));
    }
    applySiteSupport(supported);
    if (spooferButton) {
      spooferButton.disabled = !supported || !isCoursePage(tab?.url);
    }
    if (spooferAutoApply && spooferSavedValues && supported && isCoursePage(tab?.url) && tab?.status === "complete" && !spooferAppliedForPage) {
      spooferAppliedForPage = true;
      spooferLastApplyAt = Date.now();
      for (const field of SPOOFER_FIELDS) {
        if (spooferInputs[field.key] && spooferSavedValues[field.key] !== undefined) {
          spooferInputs[field.key].value = spooferSavedValues[field.key];
        }
      }
      void applySpooferValuesWhenReady();
    }
  } catch (error) {
    console.error("Could not detect the active website:", error);
    websiteNameElement.textContent = "Unavailable";
    websiteDetectedElement.classList.add("unavailable");
    websiteDetectedElement.title = "Could not read the active website.";
    if (loginOverlayElement) {
      overlayMode = "";
      loginOverlayElement.classList.remove("is-visible");
    }
    applySiteSupport(false);
    if (spooferButton) {
      spooferButton.disabled = true;
    }
  } finally {
    websiteCheckBusy = false;
  }
}

function applySiteSupport(supported) {
  siteSupported = supported;
  selectButton.disabled = !supported;
  autoSolveToggle.disabled = !supported;
  autoCopyToggle.disabled = !supported;
  if (spooferButton) spooferButton.disabled = !supported;
  autoFillToggle.disabled = !supported;
  if (supported) {
    void updateRedoAvailability();
  } else {
    redoButton.disabled = true;
  }
}

function setStatus(message, isError, state = "") {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
  statusElement.classList.toggle("solving", state === "solving" && !isError);
}

function isLessonPage(url) {
  if (!isSupportedPage(url)) {
    return false;
  }
  try {
    const path = new URL(url).pathname.replace(/\/+$/, "");
    if (path === "") {
      return false;
    }
    return !/^\/course\/\d+$/i.test(path);
  } catch (error) {
    return false;
  }
}

function isLoginPage(url) {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === LOGIN_HOST) {
      return true;
    }
    if (/(^|\.)eduten\.com$/i.test(host) && /^login\./i.test(host)) {
      return true;
    }
    if (/(^|\.)eduten\.com$/i.test(host) && /\/(login|signin|sign-in|auth)(\/|$)/i.test(parsed.pathname)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isSupportedPage(url) {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname.toLowerCase() === SUPPORTED_HOST;
  } catch {
    return false;
  }
}

function isCoursePage(url) {
  if (!url) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname.toLowerCase() === SUPPORTED_HOST && /^\/course\/\d+\/?$/i.test(parsed.pathname);
  } catch {
    return false;
  }
}

function getSelectionError(error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/cannot access contents|cannot access a chrome|extensions gallery|chrome web store/i.test(message)) {
    return "Chrome blocks extensions on this page. Open a normal website tab and try again.";
  }
  if (/host permission|permission|cannot access/i.test(message)) {
    return "ScorpX does not have access to this site. Open chrome://extensions, open ScorpX's Details, set Site access to 'On all sites', then reload this page.";
  }
  if (/receiving end does not exist|could not establish connection/i.test(message)) {
    return "Could not connect to this page. Reload the webpage, then click Select equation again.";
  }
  return `Could not start selection: ${message}`;
}
