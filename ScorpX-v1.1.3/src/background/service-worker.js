importScripts("../core/constants.js", "../core/utils.js", "../core/ledger.js", "../core/memory.js", "../core/keys.js", "../core/license.js");
const { MIN_SELECTION_SIZE } = MathSolverConstants;

let lastSelectionKey = "";
let lastSelectionAt = 0;
let creatingOffscreen = null;
const AI_TIMEOUT_MS = 120000;
const AI_CHECK_CACHE_MS = 60000;
let aiCheckCache = { apiKey: "", at: 0 };

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => {
    console.error("Could not enable side panel action behavior:", error);
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "MATH_SOLVER_COPY_TEXT") {
    void copyTextWithOffscreen(message.text)
      .then((ok) => sendResponse({ ok }))
      .catch((error) => {
        console.error("Could not copy with the offscreen document:", error);
        sendResponse({ ok: false });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_SELECTION_ERROR") {
    if (sender.tab) {
      void notifyPanel({ status: "error", message: message.message });
    }
    return;
  }

  if (message?.type === "MATH_SOLVER_REDO") {
    void redoLastSolution()
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("Could not redo the last problem:", error);
        const friendlyMessage = getFriendlyError(error);
        void notifyPanel({ status: "error", message: friendlyMessage });
        sendResponse({ ok: false, message: friendlyMessage });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_REFLECT") {
    void reflectOnMistake(message)
      .then((review) => sendResponse({ ok: true, review }))
      .catch((error) => {
        console.error("Reflection on the mistake failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_AUTO_PAIRS") {
    void choosePairs(message)
      .then((pairs) => sendResponse({ ok: true, pairs }))
      .catch((error) => {
        console.error("Auto-pairs failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_AUTO_CHOOSE_MULTI") {
    void chooseOptions(message)
      .then((choices) => sendResponse({ ok: true, choices }))
      .catch((error) => {
        console.error("Auto-choose (multi) failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_MATRIX_CHOOSE") {
    void chooseMatrix(message)
      .then((columns) => sendResponse({ ok: true, columns }))
      .catch((error) => {
        console.error("Auto-choose (matrix) failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_GRID_SOLVE") {
    void solveGrid(message)
      .then((numbers) => sendResponse({ ok: true, numbers }))
      .catch((error) => {
        console.error("Solving the number grid failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_IMAGE_PICK") {
    void solveImagePick(message)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((error) => {
        console.error("Reading the picture values failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_SORT_SOLVE") {
    void solveSort(message)
      .then((map) => sendResponse({ ok: true, map }))
      .catch((error) => {
        console.error("Solving the sorting exercise failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_CAR_READ") {
    void readCarScene(message)
      .then((scene) => sendResponse({ ok: true, scene }))
      .catch((error) => {
        console.error("Reading the car scene failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_AUTO_CHOOSE") {
    void chooseOption(message)
      .then((choice) => sendResponse({ ok: true, choice }))
      .catch((error) => {
        console.error("Auto-choose failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type === "MATH_SOLVER_AUTO_SOLVE") {
    void solveVisibleTab(message.windowId, message.tabId, message.wrongAnswers, {
      figure: message.figure === true,
      taskContext: message.taskContext,
      taskScope: message.taskScope,
      focusRect: message.focusRect,
      viewportWidth: message.viewportWidth
    })
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((error) => {
        console.error("Auto-solve failed:", error);
        sendResponse({ ok: false, message: getFriendlyError(error) });
      });
    return true;
  }

  if (message?.type !== "MATH_SOLVER_SELECTION" || !sender.tab?.id) {
    return;
  }

  const s = message.selection || {};
  const key = `${sender.tab.id}|${s.x}|${s.y}|${s.width}|${s.height}`;
  const now = Date.now();
  if (key === lastSelectionKey && now - lastSelectionAt < 1500) {
    return;
  }
  lastSelectionKey = key;
  lastSelectionAt = now;

  void solveSelection(message.selection, sender.tab)
    .then(() => sendResponse({ ok: true }))
    .catch((error) => {
      console.error("Unexpected math-solving failure:", error);
      void notifyPanel({
        status: "error",
        message: "Something went wrong while solving the selection. Please try again."
      });
      sendResponse({ ok: false });
    });

  return true;
});

async function notifyPanel(update) {
  try {
    await chrome.runtime.sendMessage({ type: "MATH_SOLVER_UPDATE", ...update });
  } catch (error) {
    console.info("ScorpX side panel is not currently listening:", error.message);
  }
}

async function ensureOffscreenClipboardDocument() {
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
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: "src/offscreen/offscreen.html",
      reasons: ["CLIPBOARD"],
      justification: "Copy the solved answer to the clipboard when the side panel is not focused."
    }).catch((error) => {
      if (!/single offscreen document/i.test(String(error?.message || error))) {
        throw error;
      }
    }).finally(() => {
      creatingOffscreen = null;
    });
  }
  try {
    await creatingOffscreen;
    return true;
  } catch (error) {
    console.error("Could not create the clipboard document:", error);
    return false;
  }
}

async function copyTextWithOffscreen(text) {
  if (!(await ensureOffscreenClipboardDocument())) {
    return false;
  }
  const response = await chrome.runtime.sendMessage({
    type: "SCORPX_OFFSCREEN_COPY",
    target: "offscreen",
    text: String(text ?? "")
  });
  return response?.ok === true;
}

async function getAIConfig() {
  const license = await MathSolverLicense.status();
  if (!license.active) {
    throw new Error(MathSolverLicense.inactiveMessage(license));
  }
  const { provider, apiKey } = await MathSolverKeys.stored();
  if (apiKey) {
    const cached = aiCheckCache.apiKey === apiKey && Date.now() - aiCheckCache.at < AI_CHECK_CACHE_MS;
    if (!cached) {
      const check = await MathSolverKeys.validate(apiKey);
      if (!check.ok) {
        throw new Error(check.message);
      }
      aiCheckCache = { apiKey, at: Date.now() };
    }
  }
  return { provider, apiKey };
}

async function fetchAI(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("The AI provider took too long to answer. Check your internet and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function missingApiKeyMessage(provider) {
  return `Please set your ${provider === "gemini" ? "Gemini" : "OpenAI"} API key in the extension options.`;
}

async function solveSelection(selection, tab) {
  await notifyPanel({ status: "solving", message: "Solving your equation..." });

  try {
    validateSelection(selection);
    const aiConfig = await getAIConfig();
    if (!aiConfig.apiKey) {
      await notifyPanel({
        status: "error",
        message: missingApiKeyMessage(aiConfig.provider)
      });
      return;
    }

    const screenshotUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png"
    });
    const croppedImage = await cropScreenshot(screenshotUrl, selection);
    let redoAvailable = false;
    try {
      await chrome.storage.session.set({
        lastMathSolverImage: croppedImage,
        lastMathSolverTabId: tab.id
      });
      redoAvailable = true;
    } catch (error) {
      console.warn("Could not cache the problem for redo:", error);
    }
    const answer = await requestAISolution(aiConfig, croppedImage);
    await notifyPanel({ status: "answer", answer, tabId: tab.id, redoAvailable });
  } catch (error) {
    console.error("Could not solve the selected equation:", error);
    await notifyPanel({ status: "error", message: getFriendlyError(error) });
  }
}

async function redoLastSolution() {
  await notifyPanel({ status: "solving", message: "Redoing the last problem..." });
  const [cached, aiConfig] = await Promise.all([
    chrome.storage.session.get(["lastMathSolverImage", "lastMathSolverTabId"]),
    getAIConfig()
  ]);
  if (!cached.lastMathSolverImage) {
    throw new Error("There is no saved problem to redo. Select a problem first.");
  }
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }

  const answer = await requestAISolution(aiConfig, cached.lastMathSolverImage);
  await notifyPanel({
    status: "answer",
    answer,
    tabId: cached.lastMathSolverTabId,
    redoAvailable: true
  });
}

function validateSelection(selection) {
  if (
    !selection ||
    ![selection.x, selection.y, selection.width, selection.height, selection.devicePixelRatio]
      .every(Number.isFinite) ||
    selection.width < MIN_SELECTION_SIZE ||
    selection.height < MIN_SELECTION_SIZE ||
    selection.devicePixelRatio <= 0
  ) {
    throw new Error("Please select a larger area containing the equation.");
  }
}

const MAX_CROP_WIDTH = 2400;
const UPSCALE_BELOW_WIDTH = 1000;
function cropCanvasSize(width, height) {
  const factor = width < UPSCALE_BELOW_WIDTH ? 2 : 1;
  const targetWidth = Math.min(MAX_CROP_WIDTH, Math.round(width * factor));
  return { width: targetWidth, height: Math.max(1, Math.round(height * (targetWidth / width))) };
}
function drawCropEnlarged(context, bitmap, left, top, width, height) {
  const size = cropCanvasSize(width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, left, top, width, height, 0, 0, size.width, size.height);
}

async function cropScreenshot(screenshotUrl, selection) {
  const dataUrlPrefix = "data:image/png;base64,";
  if (!screenshotUrl.startsWith(dataUrlPrefix)) {
    throw new Error("Could not read the page screenshot. Please select the area again.");
  }
  const binary = atob(screenshotUrl.slice(dataUrlPrefix.length));
  const screenshotBytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const screenshotBlob = new Blob([screenshotBytes], { type: "image/png" });
  const bitmap = await createImageBitmap(screenshotBlob);
  const scale = selection.devicePixelRatio;
  const left = Math.max(0, Math.min(bitmap.width, Math.floor(selection.x * scale)));
  const top = Math.max(0, Math.min(bitmap.height, Math.floor(selection.y * scale)));
  const right = Math.max(0, Math.min(bitmap.width, Math.ceil((selection.x + selection.width) * scale)));
  const bottom = Math.max(0, Math.min(bitmap.height, Math.ceil((selection.y + selection.height) * scale)));
  const width = right - left;
  const height = bottom - top;

  if (width <= 0 || height <= 0) {
    bitmap.close();
    throw new Error("The selected area is outside the visible page. Please select it again.");
  }

  const size = cropCanvasSize(width, height);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Image processing is unavailable in this browser.");
  }

  drawCropEnlarged(context, bitmap, left, top, width, height);
  bitmap.close();
  const croppedBlob = await canvas.convertToBlob({ type: "image/png" });
  const bytes = new Uint8Array(await croppedBlob.arrayBuffer());
  return bytesToBase64(bytes);
}

async function cropScreenshotToRect(screenshotUrl, rect, viewportWidth) {
  const dataUrlPrefix = "data:image/png;base64,";
  if (!screenshotUrl.startsWith(dataUrlPrefix)) {
    throw new Error("Could not read the page screenshot.");
  }
  const binary = atob(screenshotUrl.slice(dataUrlPrefix.length));
  const screenshotBytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([screenshotBytes], { type: "image/png" }));
  const scale = bitmap.width / Math.max(1, viewportWidth);
  const left = Math.max(0, Math.min(bitmap.width, Math.floor(Number(rect.x) * scale)));
  const top = Math.max(0, Math.min(bitmap.height, Math.floor(Number(rect.y) * scale)));
  const right = Math.max(0, Math.min(bitmap.width, Math.ceil((Number(rect.x) + Number(rect.width)) * scale)));
  const bottom = Math.max(0, Math.min(bitmap.height, Math.ceil((Number(rect.y) + Number(rect.height)) * scale)));
  const width = right - left;
  const height = bottom - top;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 40 || height < 40) {
    bitmap.close();
    return null;
  }
  const size = cropCanvasSize(width, height);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return null;
  }
  drawCropEnlarged(context, bitmap, left, top, width, height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

function bytesToBase64(bytes) {
  let binaryString = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binaryString += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binaryString);
}

async function screenshotToBase64(screenshotUrl, maxWidth = 1100) {
  const dataUrlPrefix = "data:image/png;base64,";
  if (!screenshotUrl.startsWith(dataUrlPrefix)) {
    throw new Error("Could not read the page screenshot. Please try again.");
  }
  const binary = atob(screenshotUrl.slice(dataUrlPrefix.length));
  const screenshotBytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([screenshotBytes], { type: "image/png" }));
  const scale = Math.min(1, maxWidth / bitmap.width);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Image processing is unavailable in this browser.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

async function solveVisibleTab(windowId, tabId, wrongAnswers = [], { figure = false, taskContext = "", taskScope = "", focusRect = null, viewportWidth = 0 } = {}) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  let image = null;
  if (focusRect && Number(focusRect.width) >= 40 && Number(focusRect.height) >= 40 && Number(viewportWidth) > 0) {
    image = await cropScreenshotToRect(screenshotUrl, focusRect, Number(viewportWidth)).catch((error) => {
      console.warn("Could not crop the exercise screenshot, using the whole page:", error);
      return null;
    });
  }
  if (!image) {
    image = await screenshotToBase64(screenshotUrl, 2000);
  }
  try {
    await chrome.storage.session.set({ lastMathSolverImage: image, lastMathSolverTabId: tabId });
  } catch (error) {
    console.warn("Could not cache the problem for redo:", error);
  }
  return solveRobust(aiConfig, image, {
    figure,
    wrongAnswers: Array.isArray(wrongAnswers) ? wrongAnswers : [],
    taskContext: String(taskContext || "").slice(0, 1200),
    taskScope: String(taskScope || "").slice(0, 1000)
  });
}

async function solveRobust(aiConfig, image, { figure, wrongAnswers, taskContext, taskScope }) {
  const C = MathSolverConstants;
  const L = MathSolverLedger;
  const ledger = L.build(wrongAnswers);
  const retrying = wrongAnswers.length > 0;
  const strong = retrying || (figure && C.STRONG_FOR_FIGURES);
  const effort = retrying ? "high" : (figure ? C.GEOMETRY_EFFORT : undefined);
  const verifyTwice = retrying || figure;

  let facts = "";
  if (figure) {
    try {
      facts = await requestAISolution(aiConfig, image, { prompt: C.FIGURE_READ_PROMPT, raw: true, strong: true, effort: "medium", lessons: false });
    } catch (error) {
      console.warn("Could not transcribe the figure, solving without it:", error);
    }
  }

  const tried = wrongAnswers.map((answer, index) => `Attempt ${index + 1}:\n${answer}`).join("\n");
  const blocks = [
    C.SOLVER_PROMPT,
    taskContext ? `TEXT AND MATH TRANSCRIBED FROM THE EXERCISE PAGE (use this to read the screenshot accurately):\n${taskContext}` : "",
    figure ? C.GEOMETRY_PROMPT : "",
    facts ? C.FACTS_BLOCK.replaceAll("{FACTS}", () => facts) : "",
    retrying ? C.RETRY_HINT.replaceAll("{WRONG}", () => tried) : "",
    L.promptBlock(ledger)
  ].filter(Boolean);
  const ask = async (...extra) => L.applyLocks(
    await requestAISolution(aiConfig, image, {
      prompt: [...blocks, ...extra.filter(Boolean)].join("\n\n"),
      strong,
      effort,
      lessonScope: taskScope
    }),
    ledger
  );

  let answer = await ask(figure || retrying ? C.METHOD_A : "");
  if (verifyTwice) {
    const second = await ask(C.METHOD_B);
    if (!L.same(answer, second)) {
      const arbiter = C.ARBITER_PROMPT.replaceAll("{A}", () => answer).replaceAll("{B}", () => second);
      answer = await ask(arbiter);
    }
  }

  for (let round = 0; round < 3; round += 1) {
    const { hard, soft } = L.violations(answer, ledger);
    if (!hard.length && (!soft.length || round >= 2)) {
      return answer;
    }
    const fields = L.parseFields(answer);
    const names = [...new Set([...hard, ...soft])].map((index) => (index < 0 ? "the whole answer" : `[${index + 1}] "${fields[index]}"`)).join(", ");
    answer = await ask(C.METHOD_B, C.REPEAT_HINT.replaceAll("{REPEATED}", () => names));
  }
  if (L.violations(answer, ledger).hard.length) {
    answer = await alternativeAnswer(aiConfig, image, answer, ledger, blocks, strong, taskScope);
  }
  return answer;
}

async function alternativeAnswer(aiConfig, image, answer, ledger, blocks, strong, taskScope) {
  const L = MathSolverLedger;
  const fields = L.parseFields(answer);
  if (!fields.length) {
    return answer;
  }
  let candidates = {};
  try {
    const reply = await requestAISolution(aiConfig, image, {
      prompt: [...blocks, MathSolverConstants.ALTERNATIVES_PROMPT].join("\n\n"),
      raw: true,
      strong,
      effort: "high",
      lessonScope: taskScope
    });
    candidates = JSON.parse(reply.match(/\{[\s\S]*\}/)?.[0] || "{}");
  } catch (error) {
    console.warn("Could not get alternative candidates:", error);
    return answer;
  }
  const result = fields.map((value, index) => {
    if (ledger.locked.has(index)) {
      return ledger.locked.get(index);
    }
    const bannedHere = ledger.banned.get(index);
    const list = Array.isArray(candidates[String(index + 1)]) ? candidates[String(index + 1)].map(String) : [];
    const fresh = list.find((candidate) => !bannedHere?.has(L.canon(candidate)));
    return bannedHere?.has(L.canon(value)) ? (fresh ?? value) : value;
  });
  return result.map((value, index) => `[${index + 1}] ${value}`).join("\n");
}

async function reflectOnMistake({ windowId, task = "", attempt = "", hint = "" }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await screenshotToBase64(screenshotUrl);
  const prompt = MathSolverConstants.REFLECT_PROMPT
    .replaceAll("{TASK}", () => String(task || "(not readable, use the screenshot)").slice(0, 600))
    .replaceAll("{ATTEMPT}", () => String(attempt || "(unknown, use the screenshot)").slice(0, 800))
    .replaceAll("{HINT}", () => String(hint || "(not readable, use the screenshot)").slice(0, 1200));
  const reply = await requestAISolution(aiConfig, image, { prompt, raw: true, effort: "high", strong: true });
  return parseReview(reply);
}

function parseReview(reply) {
  let cause = "";
  let lesson = "";
  let section = "";
  const fields = [];
  for (const line of reply.split(/\r?\n/)) {
    let match;
    if ((match = line.match(/^\s*CAUSE\s*[:：]\s*(.*)$/i))) {
      cause = match[1].trim();
      section = "cause";
    } else if ((match = line.match(/^\s*LESSON\s*[:：]\s*(.*)$/i))) {
      lesson = match[1].trim();
      section = "lesson";
    } else if ((match = line.match(/^\s*\[(\d+)\]\s*(.+?)\s*$/))) {
      fields[Number(match[1]) - 1] = match[2];
      section = "fields";
    } else if (section === "lesson" && line.trim()) {
      lesson += ` ${line.trim()}`;
    }
  }
  const complete = fields.length > 0 && Array.from(fields).every((value) => typeof value === "string" && value);
  return { cause, lesson: lesson.trim(), fields: complete ? fields : [] };
}

async function choosePairs({ windowId, labels = [], wrongAttempts = [] }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const count = labels.length;
  if (count < 2) {
    throw new Error("Could not find the bubbles on the page.");
  }
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await screenshotToBase64(screenshotUrl);
  const prompt = MathSolverConstants.PAIRS_PROMPT
    .replaceAll("{COUNT}", String(count))
    .replaceAll("{LIST}", labels.map((label, index) => `${index + 1}: ${label}`).join("\n"));
  const failed = Array.isArray(wrongAttempts) ? wrongAttempts : [];
  const tried = failed.map((attempt, index) => `Attempt ${index + 1}:\n${attempt}`).join("\n");
  const reply = await requestAISolution(aiConfig, image, {
    prompt: failed.length
      ? `${prompt}\n\n${MathSolverConstants.PAIRS_RETRY_HINT.replaceAll("{WRONG}", () => tried)}`
      : prompt,
    raw: true,
    effort: failed.length ? "high" : undefined,
    strong: failed.length > 0
  });
  if (/^\s*NONE\b/i.test(reply)) {
    throw new Error("This does not look like a matching exercise.");
  }
  const used = new Set();
  const pairs = [];
  for (const match of reply.matchAll(/\[\s*(\d+)\s*,\s*(\d+)\s*\]/g)) {
    const a = Number(match[1]);
    const b = Number(match[2]);
    if (a === b || a < 1 || b < 1 || a > count || b > count || used.has(a) || used.has(b)) {
      continue;
    }
    used.add(a);
    used.add(b);
    pairs.push([a, b]);
  }
  if (!pairs.length) {
    throw new Error("The model did not return any valid pairs.");
  }
  return pairs;
}

async function chooseOptions({ windowId, optionCount, excluded = [], retry = false }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const count = Number(optionCount);
  if (!Number.isInteger(count) || count < 2) {
    throw new Error("Could not find the answer options on the page.");
  }
  const banned = (Array.isArray(excluded) ? excluded : [])
    .map((combo) => (Array.isArray(combo) ? combo.map(Number).sort((a, b) => a - b).join(",") : ""))
    .filter(Boolean);
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await screenshotToBase64(screenshotUrl);
  const excludedSentence = banned.length
    ? `These combinations were already tried and the checker rejected them, so never answer with any of them: ${banned.map((combo) => `[${combo}]`).join(" ")}. Recompute the task from scratch and check every option and every combination again. `
    : "";
  const prompt = MathSolverConstants.CHOICE_MULTI_PROMPT
    .replaceAll("{COUNT}", String(count))
    .replaceAll("{EXCLUDED}", excludedSentence);
  const reply = await requestAISolution(aiConfig, image, {
    prompt,
    raw: true,
    effort: retry ? "high" : "medium",
    strong: Boolean(retry)
  });
  const picked = [...new Set([...reply.matchAll(/\d+/g)].map((match) => Number(match[0])).filter((n) => n >= 1 && n <= count))]
    .sort((a, b) => a - b);
  if (!picked.length) {
    throw new Error("The model did not pick any valid options.");
  }
  return picked;
}

async function chooseMatrix({ windowId, rowCount, columnCount, excluded = [], locked = [], wrongRows = [], retry = false }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const rows = Number(rowCount);
  const columns = Number(columnCount);
  if (!Number.isInteger(rows) || rows < 2 || !Number.isInteger(columns) || columns < 2) {
    throw new Error("Could not read the checkbox table.");
  }
  const banned = (Array.isArray(excluded) ? excluded : [])
    .filter((selection) =>
      Array.isArray(selection) &&
      selection.length === rows &&
      selection.every((column) => Number.isInteger(Number(column)) && Number(column) >= 1 && Number(column) <= columns)
    )
    .map((selection) => selection.map(Number).join(","));
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await screenshotToBase64(screenshotUrl);
  const excludedSentence = banned.length
    ? `These complete row-to-column selections were already rejected: ${banned.map((selection) => `[${selection}]`).join(" ")}. Recompute every row and do not repeat any of them. `
    : "";
  const lockedPair = (Array.isArray(locked) ? locked : [])
    .filter((entry) => Array.isArray(entry) && entry.length === 2 &&
      Number.isInteger(Number(entry[0])) && Number.isInteger(Number(entry[1])))
    .map(([row, column]) => `row ${Number(row)} = column ${Number(column)}`);
  const wrongList = (Array.isArray(wrongRows) ? wrongRows : [])
    .map(Number)
    .filter((row) => Number.isInteger(row));
  const feedbackSentence = lockedPair.length
    ? `The checker already judged this table. These rows are CORRECT and must keep exactly their column: ${lockedPair.join(", ")}. These rows are WRONG and must change: ${wrongList.join(", ") || "none"}. Recompute only the wrong rows (which is the narrowest set that contains that row's number) and do not change the correct ones. `
    : "";
  const prompt = MathSolverConstants.MATRIX_CHOICE_PROMPT
    .replaceAll("{ROWS}", String(rows))
    .replaceAll("{COLUMNS}", String(columns))
    .replaceAll("{EXCLUDED}", `${excludedSentence}${feedbackSentence}`);
  const reply = await requestAISolution(aiConfig, image, {
    prompt,
    raw: true,
    effort: retry || banned.length || lockedPair.length ? "high" : "medium",
    strong: Boolean(retry || banned.length || lockedPair.length),
    lessons: false
  });
  const array = reply.match(/\[[\s\S]*?\]/);
  let selected;
  try {
    selected = array ? JSON.parse(array[0]) : null;
  } catch (error) {
    selected = null;
  }
  if (
    !Array.isArray(selected) ||
    selected.length !== rows ||
    selected.some((column) => !Number.isInteger(column) || column < 1 || column > columns)
  ) {
    throw new Error("The model did not return one valid column for every table row.");
  }
  return selected;
}

async function solveGrid({ windowId, question = "", title = "", tiles = [], rejected = [], retry = false }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const rejectedSentence = rejected.length
    ? `These selections were already tried and are WRONG, so never answer with any of them (recompute from scratch): ${rejected.map((item) => `[${item}]`).join("; ")}. `
    : "";
  const numbered = (tiles || []).some((tile) => /^#\d+$/.test(String(tile)));
  const tilesText = tiles && tiles.length
    ? numbered
      ? `The grid has ${tiles.length} tiles, numbered 1 to ${tiles.length} in reading order (left to right, top to bottom). The same red numbers are drawn on the tiles in the screenshot.`
      : tiles.map((t, idx) => `${idx + 1}. "${t}"`).join("\n")
    : "Numbers from 1 to 100";
  const numberedSentence = numbered
    ? "THE TILES COULD NOT BE READ AS TEXT from the page: read every tile from the screenshot and answer with the tile NUMBERS (the red numbers drawn on them), not with their text.\n"
    : "";
  const questionSentence = question
    ? ""
    : "The task is written on the screenshot above the tiles; read it from there.\n";
  const prompt = MathSolverConstants.GRID_PROMPT
    .replaceAll("{TITLE}", () => String(title || "-"))
    .replaceAll("{QUESTION}", () => String(question || "(read the task from the screenshot)"))
    .replaceAll("{TILES}", () => tilesText)
    .replaceAll("{NUMBERED}", () => numberedSentence + questionSentence)
    .replaceAll("{REJECTED}", () => rejectedSentence);
  let image = null;
  try {
    const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
    image = await screenshotToBase64(screenshotUrl, 1500);
  } catch (error) {
    console.warn("Could not capture the screenshot for the tile exercise:", error);
  }
  const reply = await requestAISolution(aiConfig, image, {
    prompt,
    raw: true,
    effort: retry || rejected.length ? "high" : "medium",
    strong: retry || rejected.length > 0,
    lessons: false
  });
  let parsed = [];
  try {
    const jsonMatch = reply.match(/\[[\s\S]*?\]/);
    if (jsonMatch) {
      const arr = JSON.parse(jsonMatch[0]);
      if (Array.isArray(arr)) {
        parsed = arr.map((item) => String(item).trim()).filter(Boolean);
      }
    }
  } catch (err) {
    parsed = [];
  }
  if (!parsed.length) {
    const quoted = [...reply.matchAll(/"([^"]+)"/g)].map((m) => m[1].trim()).filter(Boolean);
    if (quoted.length) {
      parsed = [...new Set(quoted)];
    } else {
      parsed = [...new Set((reply.match(/-?\d+(?:[.,]\d+)?/g) || []))];
    }
  }
  if (!parsed.length) {
    throw new Error("The model did not pick any items.");
  }
  return parsed;
}

async function solveImagePick({ windowId, question = "", rect = null, taskRect = null, viewportWidth = 0 }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  let promptQuestion = String(question || "").replace(/\s+/g, " ").trim();
  if (taskRect && Number(viewportWidth) > 0) {
    const taskImage = await cropScreenshotToRect(screenshotUrl, taskRect, Number(viewportWidth)).catch(() => null);
    if (taskImage) {
      const read = await requestAISolution(aiConfig, taskImage, {
        prompt: MathSolverConstants.IMAGE_QUESTION_PROMPT,
        raw: true,
        effort: "medium",
        strong: false,
        lessons: false
      }).catch(() => "");
      const transcribed = String(read || "")
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300);
      if (transcribed && !/^none$/i.test(transcribed) && (transcribed.length >= 8 || !promptQuestion)) {
        promptQuestion = transcribed;
      }
    }
  }
  let image = null;
  if (rect && Number(viewportWidth) > 0) {
    image = await cropScreenshotToRect(screenshotUrl, rect, Number(viewportWidth)).catch((error) => {
      console.warn("Could not crop the picture, using the whole page:", error);
      return null;
    });
  }
  if (!image) {
    image = await screenshotToBase64(screenshotUrl, 1600);
  }
  const prompt = MathSolverConstants.IMAGE_PICK_PROMPT
    .replaceAll("{QUESTION}", () => promptQuestion || "(read the task written above the picture in the screenshot)");
  const reply = await requestAISolution(aiConfig, image, {
    prompt,
    raw: true,
    effort: "high",
    strong: true,
    lessons: false
  });
  const arrayText = reply.match(/\[[\s\S]*\]/)?.[0] || "";
  let parsed = [];
  try {
    parsed = JSON.parse(arrayText);
  } catch (error) {
    parsed = [];
  }
  const items = (Array.isArray(parsed) ? parsed : [])
    .map((item) => {
      const text = String(item?.text ?? "").replace(/\s+/g, " ").trim();
      let cx = Number(item?.cx);
      let cy = Number(item?.cy);
      if (Array.isArray(item?.box) && item.box.length === 4) {
        const [x1, y1, x2, y2] = item.box.map(Number);
        if ([x1, y1, x2, y2].every(Number.isFinite)) {
          cx = (x1 + x2) / 2;
          cy = (y1 + y2) / 2;
        }
      }
      if ((Math.abs(cx) > 1.5 || Math.abs(cy) > 1.5) && Math.abs(cx) <= 100 && Math.abs(cy) <= 100) {
        cx /= 100;
        cy /= 100;
      }
      return { text, cx, cy, ok: item?.ok === true };
    })
    .filter((item) => item.text && item.text.length <= 60 &&
      Number.isFinite(item.cx) && Number.isFinite(item.cy) &&
      item.cx >= -0.02 && item.cx <= 1.02 && item.cy >= -0.02 && item.cy <= 1.02)
    .map((item) => ({ ...item, cx: Math.min(1, Math.max(0, item.cx)), cy: Math.min(1, Math.max(0, item.cy)) }));
  if (!items.length) {
    throw new Error("The model did not find any values on the picture.");
  }
  return { question: promptQuestion, items };
}

async function solveSort({ cards = [], zones = [], known = {}, rejected = [], retry = false }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  if (!cards.length || zones.length < 2) {
    throw new Error("Could not find the cards and boxes on the page.");
  }
  const knownEntries = Object.entries(known);
  const knownSentence = knownEntries.length
    ? `These cards are already settled (do not include them): ${knownEntries.map(([text, letter]) => `${text} -> ${letter}`).join("; ")}.\n`
    : "";
  const rejectedSentence = rejected.length
    ? `These complete placements were already tried and the checker said at least one card was in the wrong box, so think again carefully and do not repeat them: ${rejected.map((item) => `[${item}]`).join("; ")}. `
    : "";
  const prompt = MathSolverConstants.SORT_PROMPT
    .replaceAll("{ZONES}", () => zones.map((zone) => zone.label).join("\n"))
    .replaceAll("{CARDS}", () => cards.map((text, index) => `${index + 1}: ${text}`).join("\n"))
    .replaceAll("{KNOWN}", () => knownSentence)
    .replaceAll("{REJECTED}", () => rejectedSentence);
  const reply = await requestAISolution(aiConfig, null, {
    prompt,
    raw: true,
    effort: retry || rejected.length ? "high" : "medium",
    strong: retry || rejected.length > 0,
    lessons: false
  });
  const letters = new Set(zones.map((zone) => zone.letter));
  const map = {};
  const add = (key, letter) => {
    const index = Number(key);
    const upper = String(letter).trim().toUpperCase();
    if (index >= 1 && index <= cards.length && letters.has(upper)) {
      map[index] = upper;
    }
  };
  try {
    const object = JSON.parse(reply.match(/\{[\s\S]*\}/)?.[0] || "");
    Object.entries(object).forEach(([key, letter]) => add(key, letter));
  } catch (error) {
    for (const match of reply.matchAll(/"?(\d+)"?\s*[:=\-]>?\s*"?([A-ZĄČĘĖĮŠŲŪŽ])\b/g)) {
      add(match[1], match[2]);
    }
  }
  if (!Object.keys(map).length) {
    throw new Error("The model did not place any cards.");
  }
  return map;
}

async function readCarScene({ screenshotUrl, strong = false }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const image = await screenshotToBase64(screenshotUrl, 1000);
  const reply = await requestAISolution(aiConfig, image, {
    prompt: MathSolverConstants.CAR_PROMPT,
    raw: true,
    effort: strong ? "high" : "low",
    strong,
    lessons: false
  });
  const json = reply.match(/\{[\s\S]*\}/);
  let parsed = null;
  try {
    parsed = json ? JSON.parse(json[0]) : null;
  } catch (error) {
    parsed = null;
  }
  if (!parsed || !Array.isArray(parsed.cards)) {
    throw new Error("Could not read the game scene.");
  }
  const cards = parsed.cards
    .map((card) => ({
      text: String(card?.text ?? "").trim(),
      cx: Number(card?.cx),
      cut: card?.cut === true,
      ok: card?.ok === true
    }))
    .filter((card) => card.text && Number.isFinite(card.cx) && card.cx >= -0.2 && card.cx <= 1.2)
    .sort((a, b) => a.cx - b.cx);
  return {
    question: String(parsed.question || "").trim(),
    cards,
    carCx: Number.isFinite(Number(parsed.car_cx)) ? Number(parsed.car_cx) : 0.5,
    readable: parsed.readable !== false && cards.length > 0
  };
}

async function chooseOption({ windowId, optionCount, excluded = [], retry = false, layout = "row" }) {
  const aiConfig = await getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error(missingApiKeyMessage(aiConfig.provider));
  }
  const count = Number(optionCount);
  if (!Number.isInteger(count) || count < 2) {
    throw new Error("Could not find the answer options on the page.");
  }
  const banned = new Set((excluded || []).map(Number));
  const screenshotUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  const image = await screenshotToBase64(screenshotUrl);
  const excludedSentence = banned.size
    ? `Option(s) ${[...banned].join(", ")} were already tried and are WRONG, so never choose them. Recompute the task from scratch and check every remaining option carefully. `
    : "";
  const promptSource = layout === "sign"
    ? MathSolverConstants.SIGN_CHOICE_PROMPT
    : layout === "list"
      ? MathSolverConstants.CHOICE_LIST_PROMPT
      : MathSolverConstants.CHOICE_PROMPT;
  const prompt = promptSource
    .replaceAll("{COUNT}", String(count))
    .replaceAll("{EXCLUDED}", excludedSentence);
  const reply = await requestAISolution(aiConfig, image, {
    prompt,
    raw: true,
    effort: retry ? "high" : "low",
    strong: Boolean(retry)
  });
  for (const match of reply.matchAll(/\d+/g)) {
    const number = Number(match[0]);
    if (number >= 1 && number <= count && !banned.has(number)) {
      return number;
    }
  }
  throw new Error("The model did not pick a valid option.");
}

async function requestAISolution(aiConfig, imageBase64, options = {}) {
  const basePrompt = options.prompt || MathSolverConstants.SOLVER_PROMPT;
  const lessons = options.lessons === false || !options.lessonScope
    ? ""
    : await MathSolverMemory.lessonsBlock(options.lessonScope);
  const prompt = lessons ? `${basePrompt}\n\n${lessons}` : basePrompt;
  if (aiConfig.provider === "gemini") {
    return requestGeminiSolution(aiConfig.apiKey, imageBase64, prompt, options);
  }

  const effort = options.effort || MathSolverConstants.OPENAI_REASONING_EFFORT;
  const { OPENAI_MODEL_FAST: fastModel, OPENAI_MODEL_STRONG: strongModel } = MathSolverConstants;
  let model = options.strong ? strongModel : fastModel;

  let result;
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetchAI(MathSolverConstants.OPENAI_CHAT_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiConfig.apiKey}`
      },
      body: JSON.stringify({
        model,
        ...(/^(o\d|gpt-[5-9])/i.test(model)
          ? { reasoning_effort: effort }
          : { temperature: 0 }),
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            ...(imageBase64
              ? [{ type: "image_url", image_url: { url: `data:image/png;base64,${imageBase64}`, detail: "high" } }]
              : [])
          ]
        }]
      })
    });

    result = await response.json().catch(() => null);
    if (response.ok) {
      break;
    }
    const apiMessage = result?.error?.message;
    if (attempt === 0 && model !== strongModel && /does not exist|do not have access|model_not_found/i.test(apiMessage || "")) {
      console.warn(`Model ${model} is not available, falling back to ${strongModel}.`);
      model = strongModel;
      continue;
    }
    throw new Error(apiMessage || `OpenAI returned HTTP ${response.status}.`);
  }

  const answer = result?.choices?.[0]?.message?.content?.trim();

  if (!answer) {
    throw new Error("OpenAI did not return a solution. Try selecting a clearer image.");
  }
  return options.raw ? answer : MathSolverUtils.normalizeAnswerText(answer);
}

async function requestGeminiSolution(apiKey, imageBase64, prompt, options) {
  const { GEMINI_MODEL: fastModel, GEMINI_MODEL_STRONG: strongModel } = MathSolverConstants;
  let model = options.strong && strongModel ? strongModel : fastModel;
  let response;
  let result;
  for (let attempt = 0; ; attempt += 1) {
    const endpoint = `${MathSolverConstants.GEMINI_MODELS_ENDPOINT}/${model}:generateContent`;
    response = await fetchAI(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [
            { text: prompt },
            ...(imageBase64 ? [{ inline_data: { mime_type: "image/png", data: imageBase64 } }] : [])
          ]
        }],
        generationConfig: { temperature: 0 }
      })
    });
    result = await response.json().catch(() => null);
    if (response.ok) {
      break;
    }
    const apiMessage = result?.error?.message || "";
    const otherModel = model === fastModel ? strongModel : fastModel;
    if (attempt === 0 && otherModel && otherModel !== model &&
      (response.status === 404 || /not found|not supported|does not exist|unknown model/i.test(apiMessage))) {
      console.warn(`Gemini model ${model} is not available, falling back to ${otherModel}.`);
      model = otherModel;
      continue;
    }
    throw new Error(apiMessage || `Gemini returned HTTP ${response.status}.`);
  }
  const answer = result?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!answer) {
    throw new Error("Gemini did not return a solution. Try selecting a clearer image.");
  }
  return options.raw ? answer : MathSolverUtils.normalizeAnswerText(answer);
}

function getFriendlyError(error) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("Please select a larger area")) {
    return message;
  }
  if (message.includes("outside the visible page")) {
    return message;
  }
  if (/key ended or was deleted|key stopped working|rejected this API key|Neither OpenAI nor Gemini accepted/i.test(message)) {
    return message;
  }
  if (message.includes("Failed to fetch")) {
    return "Could not reach the selected AI provider. Check your internet connection and API key.";
  }
  if (/Gemini returned HTTP (401|403)/.test(message) || /API_KEY_INVALID|API key not valid|invalid API key/i.test(message)) {
    return "Gemini rejected the API key. Check or replace it in extension options.";
  }
  if (/Gemini returned HTTP 429|RESOURCE_EXHAUSTED|rate limit/i.test(message)) {
    return "Gemini rate limit or quota reached. Wait a little, check your Google AI Studio limits, and try again.";
  }
  if (/Gemini returned HTTP 404|not found|is not found/i.test(message) && /gemini|models/i.test(message)) {
    return "The selected Gemini model is unavailable for this API key.";
  }
  if (/Incorrect API key|invalid_api_key/i.test(message)) {
    return "The OpenAI API key was rejected. Check or replace it in extension options.";
  }
  if (/OpenAI returned HTTP (401|403)/.test(message)) {
    return "OpenAI rejected the request. Check that your API key is valid and has API access.";
  }
  if (/exceeded your current quota|insufficient_quota/i.test(message)) {
    return "Your OpenAI account is out of credit. Add billing or credits on the OpenAI platform.";
  }
  if (/rate limit/i.test(message)) {
    return "OpenAI rate limit hit. Wait a few seconds and try again.";
  }
  if (/does not exist|do not have access|model_not_found/i.test(message)) {
    return "Your OpenAI account cannot use this model. Set OPENAI_MODEL_FAST / OPENAI_MODEL_STRONG in src/core/constants.js to models your account can use.";
  }
  return message || "OpenAI could not solve this selection. Please try again.";
}
