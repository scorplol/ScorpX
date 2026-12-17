
async function clickManyPointsInPage(points, gapMs) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let clicked = 0;
  for (const { x, y } of points) {
    const target = document.elementFromPoint(x, y);
    if (target) {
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
      clicked += 1;
    }
    await wait(gapMs);
  }
  return clicked;
}

function gridExplicitSet(question) {
  if (!/elementus/i.test(question) || /[∩∪\\]|sankirt|jungin|skirtum/i.test(question)) {
    return null;
  }
  const groups = [...question.matchAll(/\{([^{}]*)\}/g)];
  if (groups.length !== 1 || !/^[\d\s,;.]+$/.test(groups[0][1])) {
    return null;
  }
  const numbers = groups[0][1].split(/[,;]/).map((part) => part.trim()).filter(Boolean).map(Number);
  return numbers.length && numbers.every((number) => Number.isInteger(number) && number >= 0)
    ? [...new Set(numbers)].sort((a, b) => a - b)
    : null;
}

async function playGridStep(tab, page) {
  const question = page.gridQuestion;
  const memoryKey = `grid|${question || page.gridSignature || page.gridTitle || ""}`;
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

  if (lastAttempt?.memoryKey === memoryKey) {
    if (autoPressedCheckAt > 0 && Date.now() - autoPressedCheckAt > 12000) {
      await handleMistake(tab, "the checker rejected the selection", { skipReview: true });
      return;
    }
    if (await pressCheck()) {
      autoPressedCheckAt = Date.now();
      autoLastClickAt = autoPressedCheckAt;
    } else if (Date.now() - lastAttempt.at > 15000) {
      handleAutoFailure("The Patikrinti button did not appear after the tiles were selected.");
    }
    return;
  }

  const rejected = mistakeMemory.get(memoryKey) || [];
  const listOf = (items) => (Array.isArray(items) ? items.join(", ") : String(items));
  let items = null;
  const accepted = correctMemory.get(memoryKey);
  if (typeof accepted === "string") {
    items = accepted.split(",").map((part) => part.trim()).filter(Boolean);
    setStatus("Auto: I have solved this one before, using the accepted selection...", false, "solving");
  }
  if (!items) {
    const explicit = gridExplicitSet(question);
    if (explicit && !rejected.includes(`Selected: ${listOf(explicit)}`)) {
      items = explicit.map(String);
      setStatus("Auto: the numbers are written in the task.", false, "solving");
    }
  }

  const tileTexts = page.grid.map((cell) => cell.text);
  if (!items && typeof solveGridSetMembershipLocally === "function") {
    const local = solveGridSetMembershipLocally(question, tileTexts);
    if (local && !rejected.includes(`Selected: ${listOf(local)}`)) {
      items = local;
      setStatus("Auto: worked out every tile and picked the ones in the set.", false, "solving");
    }
  }
  const numbered = page.gridVisual || tileTexts.some((text) => /^#\d+$/.test(text));
  const rejectedSelections = rejected.map((item) => item.replace(/^Selected:\s*/, ""));
  for (let attempt = 0; !items && attempt < 3; attempt += 1) {
    setStatus(rejected.length || attempt ? "Auto: rethinking the selection..." : "Auto: solving the math selection...", false, "solving");
    renderLoadingAnswer();
    let response;
    if (numbered) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: showBadgesInPage,
        args: [page.grid]
      });
    }
    try {
      if (numbered) {
        await sleep(150);
      }
      response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_GRID_SOLVE",
        windowId: tab.windowId,
        question,
        title: page.gridTitle,
        tiles: tileTexts,
        rejected: rejectedSelections,
        retry: attempt > 0 || rejectedSelections.length > 0
      });
    } finally {
      if (numbered) {
        try {
          await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: hideBadgesInPage });
        } catch (error) {
          console.warn("Could not remove the number badges:", error);
        }
      }
    }
    if (!autoSolveEnabled) {
      return;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not solve this exercise.");
      return;
    }
    autoSolveErrors = 0;
    const rawList = Array.isArray(response.numbers) ? response.numbers.map(String) : [];
    const mapped = [];
    for (const val of rawList) {
      const idx = Number(val);
      if (Number.isInteger(idx) && idx >= 1 && idx <= tileTexts.length && !tileTexts.includes(val)) {
        mapped.push(tileTexts[idx - 1]);
      } else {
        mapped.push(val);
      }
    }
    const cleanList = [...new Set(mapped)].filter(Boolean);
    if (!cleanList.length) {
      continue;
    }
    if (rejectedSelections.includes(listOf(cleanList))) {
      rejectedSelections.push(listOf(cleanList));
      continue;
    }
    items = cleanList;
  }
  if (!items) {
    handleAutoFailure("The model kept giving a selection that was already rejected.");
    return;
  }

  const fresh = await inspectTab(tab.id);
  if (!autoSolveEnabled || !fresh || fresh.gridQuestion !== question || fresh.grid.length < 4) {
    return;
  }
  const cleanStr = (s) => String(s || "")
    .replace(/\s+/g, "")
    .replace(/[\u2212\u2013\u2014]/g, "-")                 // Unicode minus/dashes -> ASCII -
    .replace(/,/g, ".")                                    // comma decimals -> dot
    .replace(/\\(?:dfrac|tfrac)\b/g, "\\frac")             // dfrac/tfrac -> frac
    .replace(/\\(?:left|right)\b/g, "")                    // strip \left \right
    .replace(/\\pi\b/g, "π")                               // \pi -> π
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1/$2")     // \frac{a}{b} -> a/b
    .replace(/\\sqrt\{?([^}]+)\}?/g, "√$1")                // \sqrt{x} -> √x
    .replace(/\{|\}/g, "")
    .toLowerCase();
  const wanted = new Set(items.map(cleanStr));
  const points = fresh.grid.filter((cell) => {
    const ct = cleanStr(cell.text);
    return wanted.has(ct);
  });
  if (!points.length) {
    handleAutoFailure("Could not match the answer to the tiles on the page.");
    return;
  }
  renderAnswer(`${question || page.gridTitle || "Pasirinkite tinkamus langelius"}\n→ ${listOf(items)}`);
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: clickManyPointsInPage, args: [points, 90] });
  autoLastClickAt = Date.now();
  lastAttempt = {
    memoryKey,
    summary: `Selected: ${listOf(items)}`,
    data: listOf(items),
    at: Date.now()
  };
  await sleep(150);
  if (await pressCheck()) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
    setStatus('Auto: selected the items and pressed "Patikrinti".', false, "solving");
  }
}
