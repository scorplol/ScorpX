globalThis.MathSolverMemory = (() => {
  const STORAGE_KEY = "mathSolverMemory";
  const DAY = 24 * 60 * 60 * 1000;
  const LIMITS = Object.freeze({
    maxKeys: 300,          // per map
    maxWrongPerKey: 8,     // rejected answers remembered for one task
    maxLessons: 40,        // stored lessons
    promptLessons: 12,     // lessons sent to the model with every request
    wrongTtl: 14 * DAY,
    correctTtl: 90 * DAY,
    lessonTtl: 180 * DAY
  });

  const empty = () => ({
    version: 3,
    enabled: true,                 // "learn from mistakes" switch (options page)
    fillIndex: 0,                  // which way of typing answers into fields worked last (see FILL_STRATEGIES in the side panel)
    mistakes: [],                  // [key, [rejected answers], savedAt]
    correct: [],                   // [key, accepted answer, savedAt]
    gameWrong: [],                 // [signature, [option texts], savedAt]
    gameCorrect: [],               // [signature, option text, savedAt]
    lessons: []                    // { lesson, cause, task, hint, count, savedAt }
  });

  let queue = Promise.resolve();

  function normalize(raw) {
    const data = { ...empty(), ...(raw && typeof raw === "object" ? raw : {}) };
    for (const field of ["mistakes", "correct", "gameWrong", "gameCorrect", "lessons"]) {
      if (!Array.isArray(data[field])) {
        data[field] = [];
      }
    }
    if (!raw || raw.version !== 3 || !Number.isInteger(data.fillIndex) || data.fillIndex < 0) {
      data.fillIndex = 0;
    }
    data.version = 3;
    return data;
  }

  async function read() {
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      return normalize(stored[STORAGE_KEY]);
    } catch (error) {
      console.warn("Could not read the long-term memory:", error);
      return empty();
    }
  }

  function update(mutator) {
    const run = queue.then(async () => {
      const data = await read();
      await mutator(data);
      await chrome.storage.local.set({ [STORAGE_KEY]: data });
      return data;
    });
    queue = run.catch((error) => console.warn("Could not save the long-term memory:", error));
    return run;
  }

  const fresh = (entries, ttl, now) => entries.filter((entry) => now - (entry[2] || 0) <= ttl).slice(-LIMITS.maxKeys);

  async function loadMaps() {
    const data = await read();
    const now = Date.now();
    return {
      mistakes: new Map(fresh(data.mistakes, LIMITS.wrongTtl, now).map(([key, list]) => [key, list])),
      correct: new Map(fresh(data.correct, LIMITS.correctTtl, now).map(([key, value]) => [key, value])),
      gameWrong: new Map(fresh(data.gameWrong, LIMITS.wrongTtl, now).map(([key, list]) => [key, new Set(list)])),
      gameCorrect: new Map(fresh(data.gameCorrect, LIMITS.correctTtl, now).map(([key, value]) => [key, value])),
      fillIndex: data.fillIndex,
      enabled: data.enabled !== false
    };
  }

  function merge(previous, map, toStored, same) {
    const before = new Map(previous.map(([key, value, savedAt]) => [key, { value, savedAt }]));
    const now = Date.now();
    return [...map.entries()].slice(-LIMITS.maxKeys).map(([key, value]) => {
      const stored = toStored(value);
      const old = before.get(key);
      return [key, stored, old && same(old.value, stored) ? old.savedAt : now];
    });
  }

  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function saveMaps({ mistakes, correct, gameWrong, gameCorrect }) {
    return update((data) => {
      data.mistakes = merge(data.mistakes, mistakes, (list) => list.slice(-LIMITS.maxWrongPerKey), sameJson);
      data.correct = merge(data.correct, correct, (value) => value, sameJson);
      data.gameWrong = merge(data.gameWrong, gameWrong, (set) => [...set], sameJson);
      data.gameCorrect = merge(data.gameCorrect, gameCorrect, (value) => value, sameJson);
    });
  }

  const clip = (text, length) => String(text || "").replace(/\s+/g, " ").trim().slice(0, length);

  function addLesson({ lesson, cause, task, hint, scope = "" }) {
    const text = clip(lesson, 320);
    if (!text) {
      return Promise.resolve(null);
    }
    const taskScope = clip(scope, 1000);
    return update((data) => {
      const key = text.toLowerCase();
      const existing = data.lessons.find((item) =>
        item.lesson.toLowerCase() === key && (item.scope || "") === taskScope
      );
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.savedAt = Date.now();
        existing.task = clip(task, 200) || existing.task;
      } else {
        data.lessons.push({
          lesson: text,
          cause: clip(cause, 200),
          task: clip(task, 200),
          hint: clip(hint, 400),
          scope: taskScope,
          count: 1,
          savedAt: Date.now()
        });
      }
      const now = Date.now();
      data.lessons = data.lessons
        .filter((item) => now - (item.savedAt || 0) <= LIMITS.lessonTtl)
        .sort((a, b) => (a.count || 1) - (b.count || 1) || (a.savedAt || 0) - (b.savedAt || 0))
        .slice(-LIMITS.maxLessons);
    });
  }

  async function lessonsBlock(scope) {
    const data = await read();
    const taskScope = clip(scope, 1000);
    if (data.enabled === false || !taskScope || !data.lessons.length) {
      return "";
    }
    const best = [...data.lessons]
      .filter((item) => item.scope === taskScope)
      .sort((a, b) => (b.count || 1) - (a.count || 1) || (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, LIMITS.promptLessons);
    if (!best.length) {
      return "";
    }
    return [
      "LESSONS LEARNED FROM YOUR EARLIER MISTAKES ON THIS SITE (the checker rejected answers because of these; apply them and never repeat the same mistake):",
      ...best.map((item) => `- ${item.lesson}`)
    ].join("\n");
  }

  async function getLessons() {
    const data = await read();
    return { lessons: data.lessons, enabled: data.enabled !== false };
  }

  async function setEnabled(enabled) {
    await update((data) => {
      data.enabled = Boolean(enabled);
    });
  }

  async function setFillIndex(index) {
    await update((data) => {
      data.fillIndex = Number.isInteger(index) && index >= 0 ? index : 0;
    });
  }

  async function clearAll() {
    await update((data) => {
      const keep = data.enabled;
      Object.assign(data, empty(), { enabled: keep });
    });
  }

  return Object.freeze({ LIMITS, loadMaps, saveMaps, addLesson, lessonsBlock, getLessons, setEnabled, setFillIndex, clearAll });
})();
