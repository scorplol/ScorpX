globalThis.MathSolverKeys = (() => {
  const CHECK_TIMEOUT_MS = 12000;
  const OPENAI_KEY = /^sk-[A-Za-z0-9_-]{16,}$/;
  const GEMINI_KEY = /^(?:AIza[0-9A-Za-z_-]{20,}|AQ\.[0-9A-Za-z._-]{16,})$/;

  function providerName(provider) {
    return provider === "gemini" ? "Gemini" : "OpenAI";
  }

  function detectProvider(key) {
    const value = String(key ?? "").trim();
    if (GEMINI_KEY.test(value)) {
      return "gemini";
    }
    if (OPENAI_KEY.test(value)) {
      return "openai";
    }
    return "";
  }

  function decodeKeyInput(input) {
    const value = String(input ?? "").trim();
    if (!value) return "";
    if (detectProvider(value)) return value;
    try {
      const custom = globalThis.MathSolverLicense && typeof globalThis.MathSolverLicense.decodeKey === "function"
        ? globalThis.MathSolverLicense.decodeKey(value)
        : "";
      if (custom && detectProvider(custom)) return custom;
    } catch (error) {
    }
    const compact = value.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return value;
    try {
      const padded = compact + "=".repeat((4 - (compact.length % 4)) % 4);
      const decoded = atob(padded).trim();
      return detectProvider(decoded) ? decoded : value;
    } catch (error) {
      return value;
    }
  }

  async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkProvider(key, provider) {
    const gemini = provider === "gemini";
    const url = gemini ? MathSolverConstants.GEMINI_MODELS_ENDPOINT : MathSolverConstants.OPENAI_MODELS_ENDPOINT;
    const headers = gemini ? { "x-goog-api-key": key } : { Authorization: `Bearer ${key}` };
    let response;
    try {
      response = await fetchWithTimeout(url, { headers });
    } catch (error) {
      return {
        ok: false,
        provider,
        reason: "network",
        message: `Could not reach ${providerName(provider)}. Check your internet connection and try again.`
      };
    }
    if (response.ok) {
      return { ok: true, provider, reason: "", message: `The ${providerName(provider)} key works.` };
    }
    if (response.status === 429) {
      return { ok: true, provider, reason: "busy", message: `The ${providerName(provider)} key works, but it is rate limited right now.` };
    }
    if ([400, 401, 403].includes(response.status)) {
      return {
        ok: false,
        provider,
        reason: "invalid",
        message: `The ${providerName(provider)} key ended or was deleted. Enter a new key.`
      };
    }
    return {
      ok: false,
      provider,
      reason: "http",
      message: `${providerName(provider)} could not check the key (HTTP ${response.status}). Try again.`
    };
  }

  async function validate(key) {
    const value = String(key ?? "").trim();
    if (!value) {
      return { ok: false, provider: "", reason: "empty", message: "Paste your API key first." };
    }
    if (value.length < 20) {
      return { ok: false, provider: "", reason: "format", message: "This does not look like a full API key. Paste the whole key." };
    }
    const guess = detectProvider(value);
    if (guess) {
      return checkProvider(value, guess);
    }
    const openai = await checkProvider(value, "openai");
    if (openai.ok) {
      return openai;
    }
    const gemini = await checkProvider(value, "gemini");
    if (gemini.ok) {
      return gemini;
    }
    if (openai.reason === "network" || gemini.reason === "network") {
      return openai.reason === "network" ? openai : gemini;
    }
    return { ok: false, provider: "", reason: "invalid", message: "Neither OpenAI nor Gemini accepted this key. Check the key and try again." };
  }

  async function save(key, provider) {
    const value = String(key).trim();
    try {
      const { licenseInfo } = await chrome.storage.local.get("licenseInfo");
      if (licenseInfo && licenseInfo.key && licenseInfo.key !== value) {
        await chrome.storage.local.remove("licenseInfo");
      }
    } catch (error) {
    }
    await chrome.storage.local.set({
      aiProvider: provider,
      [provider === "gemini" ? "geminiApiKey" : "openaiApiKey"]: value
    });
  }

  async function stored() {
    const settings = await chrome.storage.local.get(["aiProvider", "openaiApiKey", "geminiApiKey"]);
    const provider = settings.aiProvider === "gemini" ? "gemini" : "openai";
    const apiKey = (provider === "gemini" ? settings.geminiApiKey : settings.openaiApiKey) || "";
    return { provider, apiKey: String(apiKey) };
  }

  async function clearAll() {
    await chrome.storage.local.clear();
  }

  return { detectProvider, providerName, validate, save, stored, decodeKeyInput, clearAll };
})();
