document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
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

const apiKeyInput = document.getElementById("api-key");
const optionsForm = document.getElementById("options-form");
const statusElement = document.getElementById("status");
const detectedProvider = document.getElementById("detected-provider");
const licenseStatus = document.getElementById("license-status");
const licenseCountdown = document.getElementById("license-countdown");
const saveButton = optionsForm.querySelector('button[type="submit"]');

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const { provider, apiKey } = await MathSolverKeys.stored();
    apiKeyInput.value = apiKey;
    showDetectedProvider(apiKey ? provider : "");
    await showLicenseStatus(apiKey);
  } catch (error) {
    console.error("Could not load the saved API key:", error);
    setStatus("Could not load the saved API key. Please reload this page.", true);
  }
});

function showDetectedProvider(provider) {
  detectedProvider.textContent = provider
    ? `Provider: ${MathSolverKeys.providerName(provider)}`
    : "Provider: not saved yet";
}

let licenseTicker = null;
function stopLicenseTicker() {
  if (licenseTicker) {
    window.clearInterval(licenseTicker);
    licenseTicker = null;
  }
}

function padNumber(value) {
  return String(value).padStart(2, "0");
}

function renderLicenseStatus(license) {
  if (!license || !license.active && license.reason === "missing") {
    stopLicenseTicker();
    licenseStatus.textContent = "End date: not saved yet";
    licenseCountdown.textContent = "";
    return;
  }
  if (!license.hasDate || !license.expiresAt) {
    stopLicenseTicker();
    licenseStatus.textContent = "End date: none (the key has no end date)";
    licenseCountdown.textContent = "";
    return;
  }
  const endsAt = MathSolverLicense.formatDate(license.expiresAt);
  const left = MathSolverLicense.remaining(license.expiresAt);
  licenseStatus.textContent = `End date: ${endsAt}`;
  if (left.totalMs <= 0) {
    stopLicenseTicker();
    licenseCountdown.textContent = "Time left: ended";
    return;
  }
  licenseCountdown.textContent = `Time left: ${left.days}d ${padNumber(left.hours)}h ${padNumber(left.minutes)}m ${padNumber(left.seconds)}s`;
  if (!licenseTicker) {
    licenseTicker = window.setInterval(async () => {
      try {
        renderLicenseStatus(await MathSolverLicense.status());
      } catch (error) {
      }
    }, 1000);
  }
}

async function showLicenseStatus(apiKey) {
  if (!apiKey) {
    stopLicenseTicker();
    licenseStatus.textContent = "End date: not saved yet";
    licenseCountdown.textContent = "";
    return;
  }
  renderLicenseStatus(await MathSolverLicense.status());
}

optionsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const apiKey = MathSolverKeys.decodeKeyInput(apiKeyInput.value);
  if (!apiKey) {
    setStatus("Enter an OpenAI or Gemini API key before saving.", true);
    return;
  }

  saveButton.disabled = true;
  setStatus("Checking the key...", false);
  try {
    const result = await MathSolverKeys.validate(apiKey);
    if (!result.ok) {
      playKeyResultSound(false);
      showDetectedProvider("");
      setStatus(result.message, true);
      return;
    }
    playKeyResultSound(true);
    await MathSolverKeys.save(apiKey, result.provider);
    apiKeyInput.value = apiKey;
    showDetectedProvider(result.provider);
    await showLicenseStatus(apiKey);
    setStatus(`${MathSolverKeys.providerName(result.provider)} key checked and saved locally.`, false);
  } catch (error) {
    console.error("Could not save the API key:", error);
    setStatus("Could not save the API key. Please try again.", true);
  } finally {
    saveButton.disabled = false;
  }
});

function setStatus(message, isError) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", isError);
}

const learnToggle = document.getElementById("learn-toggle");
const lessonsList = document.getElementById("lessons");
const lessonsEmpty = document.getElementById("lessons-empty");
const clearButton = document.getElementById("clear-memory");

async function renderLessons() {
  try {
    const { lessons, enabled } = await MathSolverMemory.getLessons();
    learnToggle.checked = enabled;
    lessonsList.replaceChildren();
    for (const item of [...lessons].reverse()) {
      const entry = document.createElement("li");
      entry.textContent = item.lesson;
      const detail = document.createElement("small");
      const parts = [];
      if (item.count > 1) parts.push(`happened ${item.count}×`);
      if (item.cause) parts.push(item.cause);
      if (item.task) parts.push(`task: ${item.task}`);
      detail.textContent = parts.join(" · ");
      if (parts.length) entry.append(detail);
      lessonsList.append(entry);
    }
    lessonsEmpty.hidden = lessons.length > 0;
  } catch (error) {
    console.error("Could not load the learned lessons:", error);
  }
}

learnToggle.addEventListener("change", async () => {
  await MathSolverMemory.setEnabled(learnToggle.checked);
  setStatus(learnToggle.checked ? "Learning from mistakes is on." : "Learning from mistakes is off.", false);
});

clearButton.addEventListener("click", async () => {
  clearButton.disabled = true;
  try {
    await MathSolverMemory.clearAll();
    await chrome.storage.local.remove("mathSolverMemory");
    await renderLessons();
    setStatus("Everything it learned was cleared.", false);
  } catch (error) {
    console.error("Could not clear the learned memory:", error);
    setStatus("Could not clear the learned memory. Please try again.", true);
  } finally {
    clearButton.disabled = false;
  }
});

const clearDataButton = document.getElementById("clear-data");
const passwordForm = document.getElementById("password-form");
const clearPasswordInput = document.getElementById("clear-password");
const passwordCancel = document.getElementById("password-cancel");
const passwordStatus = document.getElementById("password-status");

const PASSWORD_SALT = "a122c752aa319c7f5879de8ecdf758aa";
const PASSWORD_HASH = "573eea9e6df0bb6673003215b3bec5b540fa891e91144e9d526c3a3f069027dd";
const PASSWORD_ITERATIONS = 210000;

function passwordHexToBytes(value) {
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function passwordMatches(value) {
  if (!value) return false;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(value), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({
      name: "PBKDF2",
      salt: passwordHexToBytes(PASSWORD_SALT),
      iterations: PASSWORD_ITERATIONS,
      hash: "SHA-256"
    }, key, 256);
    const actual = [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    let diff = 0;
    for (let index = 0; index < actual.length; index += 1) {
      diff |= actual.charCodeAt(index) ^ PASSWORD_HASH.charCodeAt(index);
    }
    return diff === 0;
  } catch (error) {
    return false;
  }
}

function closePasswordOverlay() {
  passwordForm.hidden = true;
  clearPasswordInput.value = "";
  passwordStatus.textContent = "";
  passwordStatus.classList.remove("error");
}

clearDataButton.addEventListener("click", () => {
  clearPasswordInput.value = "";
  passwordStatus.textContent = "";
  passwordStatus.classList.remove("error");
  passwordForm.hidden = false;
  clearPasswordInput.focus();
});

passwordCancel.addEventListener("click", closePasswordOverlay);

passwordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!(await passwordMatches(clearPasswordInput.value))) {
    passwordStatus.textContent = "Wrong password. The saved key and data were not cleared.";
    passwordStatus.classList.add("error");
    clearPasswordInput.focus();
    clearPasswordInput.select();
    return;
  }
  closePasswordOverlay();
  clearDataButton.disabled = true;
  try {
    await MathSolverKeys.clearAll();
    apiKeyInput.value = "";
    showDetectedProvider("");
    stopLicenseTicker();
    licenseStatus.textContent = "End date: not saved yet";
    licenseCountdown.textContent = "";
    learnToggle.checked = true;
    await renderLessons();
    setStatus("The saved key and all extension data were cleared.", false);
  } catch (error) {
    console.error("Could not clear the extension data:", error);
    setStatus("Could not clear the extension data. Please try again.", true);
  } finally {
    clearDataButton.disabled = false;
  }
});

document.addEventListener("DOMContentLoaded", () => void renderLessons());
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.mathSolverMemory) {
    void renderLessons();
  }
});
