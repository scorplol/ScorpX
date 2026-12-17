
let sortState = null; // { zoneKey, key, plan, total, moved, preferTrusted }
let sortStuckRounds = 0; // consecutive ticks that could not move the last cards

async function sortInPage(action, args) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const isVisible = (element) => {
    const style = window.getComputedStyle(element);
    return element.getClientRects().length > 0 &&
      style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
  };
  const labelRe = /^([A-ZĄČĘĖĮŠŲŪŽ])\s*=\s*[{(\[]/;
  const ignored = /^(patikrinti|kitas|kitas pratimas|grįžti į pamoką|bandyti dar kart\S*|bandykite dar kart\S*|atgal|toliau|pradėti|uždaryti|išeiti)$/i;

  const scan = () => {
    const all = Array.from(document.body.querySelectorAll("*")).filter(isVisible);
    const cache = new Map();
    const text = (element) => {
      if (!cache.has(element)) {
        let value = "";
        if ((element.textContent || "").length <= 120) {
          const clone = element.cloneNode(true);
          clone.querySelectorAll(".katex").forEach((math) => {
            const tex = math.querySelector('annotation[encoding="application/x-tex"]');
            math.replaceWith(document.createTextNode(tex ? ` ${tex.textContent} ` : math.textContent));
          });
          value = (clone.textContent || "").replace(/\s+/g, " ").trim();
        }
        cache.set(element, value);
      }
      return cache.get(element);
    };

    const labelEls = all.filter((element) =>
      labelRe.test(text(element)) && !Array.from(element.children).some((child) => labelRe.test(text(child))));

    const dashed = all.filter((element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const bd = [
        style.borderTopStyle, style.borderRightStyle,
        style.borderBottomStyle, style.borderLeftStyle,
        style.outlineStyle, style.borderStyle
      ];
      const isDashed = bd.some((s) => /dashed|dotted/.test(s || ""));
      return isDashed && rect.width >= 80 && rect.height >= 20 && rect.height <= 700;
    });

    const zones = [];
    const seen = new Set();
    for (const label of labelEls) {
      const letter = text(label).match(labelRe)[1];
      if (seen.has(letter)) {
        continue;
      }
      seen.add(letter);
      const lr = label.getBoundingClientRect();
      const centerX = lr.left + lr.width / 2;
      const below = (list) => list
        .map((element) => ({ element, rect: element.getBoundingClientRect() }))
        .filter(({ element, rect }) => !label.contains(element) && !element.contains(label) &&
          rect.top >= lr.bottom - 8 && centerX >= rect.left - 4 && centerX <= rect.right + 4)
        .sort((a, b) => (a.rect.top - b.rect.top) || (b.rect.width * b.rect.height - a.rect.width * a.rect.height));
      let found = below(dashed)[0];
      if (!found) {
        found = below(all.filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.width >= Math.min(lr.width, 200) * 0.6 && rect.height >= 24 && rect.height <= 400 &&
            rect.top - lr.bottom <= 60 && !labelRe.test(text(element));
        }))[0];
      }
      if (found) {
        zones.push({
          letter,
          label: text(label),
          element: found.element,
          left: found.rect.left, top: found.rect.top, width: found.rect.width, height: found.rect.height
        });
      }
    }

    if (!zones.length && dashed.length >= 2) {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      let zIdx = 0;
      const usedLabelEls = new Set();
      for (const dashEl of dashed) {
        const dr = dashEl.getBoundingClientRect();
        const dCenterX = dr.left + dr.width / 2;
        const aboveEls = all.filter((el) => {
          if (usedLabelEls.has(el)) return false;
          if (el.contains(dashEl) || dashEl.contains(el)) return false;
          const r = el.getBoundingClientRect();
          const t = text(el);
          return t && t.length >= 2 && t.length <= 60 &&
            !ignored.test(t) && !/suskirstykite/i.test(t) &&
            r.bottom <= dr.top + 10 && dr.top - r.bottom <= 100 &&
            Math.abs(r.left + r.width / 2 - dCenterX) <= Math.max(dr.width / 2 + 40, 120);
        });
        const sortedAbove = aboveEls.sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return (rb.bottom - ra.bottom) || (ra.width * ra.height - rb.width * rb.height);
        });
        const bestLabelEl = sortedAbove[0];
        if (bestLabelEl) {
          usedLabelEls.add(bestLabelEl);
        }
        const labelText = bestLabelEl ? text(bestLabelEl) : `Grupė ${zIdx + 1}`;
        const letter = alphabet[zIdx % alphabet.length];
        zIdx += 1;
        zones.push({
          letter,
          label: `${letter} = {${labelText}}`,
          headingText: labelText,
          element: dashEl,
          left: dr.left, top: dr.top, width: dr.width, height: dr.height
        });
      }
    }

    const zoneElements = zones.map((zone) => zone.element);
    const sized = all.filter((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width < 40 || rect.width > 760 || rect.height < 16 || rect.height > 180) {
        return false;
      }
      if (zoneElements.includes(element) || zoneElements.some((zone) => element.contains(zone))) {
        return false;
      }
      const value = text(element);
      const isZoneHeading = zones.some((z) => {
        const heading = z.headingText || "";
        return heading && (value === heading || value === z.label);
      });
      return value && value.length <= 120 && !isZoneHeading && !labelRe.test(value) && !ignored.test(value) && !/suskirstykite/i.test(value);
    });
    const outer = sized.filter((element) => !sized.some((other) => other !== element && other.contains(element)));
    const insideZone = (rect) => {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      return zones.some((zone) => cx >= zone.left - 2 && cx <= zone.left + zone.width + 2 &&
        cy >= zone.top - 2 && cy <= zone.top + zone.height + 2);
    };
    const boxes = outer.map((element) => ({ element, rect: element.getBoundingClientRect() }));
    const placedBoxes = boxes.filter(({ rect }) => insideZone(rect));
    const freeBoxes = boxes.filter(({ rect }) => !insideZone(rect));
    const similar = (a, b) =>
      Math.abs(a.rect.width - b.rect.width) <= 0.15 * Math.max(a.rect.width, b.rect.width) &&
      Math.abs(a.rect.height - b.rect.height) <= 0.15 * Math.max(a.rect.height, b.rect.height);
    let group = freeBoxes;
    if (freeBoxes.length > 40) {
      group = [];
      for (const seed of freeBoxes) {
        const members = freeBoxes.filter((box) => similar(seed, box));
        if (members.length > group.length) {
          group = members;
        }
      }
    }

    const handleOf = (element, rect) => {
      const parts = Array.from(element.querySelectorAll("*")).filter(isVisible)
        .map((part) => ({ part, box: part.getBoundingClientRect() }))
        .filter(({ box }) => box.width >= 8 && box.width <= 70 && box.height >= 10 && box.left >= rect.left + rect.width * 0.75);
      if (parts.length) {
        const grab = parts.find(({ part }) => /grab|move/.test(window.getComputedStyle(part).cursor));
        const pick = grab || parts.sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height)[0];
        return { x: pick.box.left + pick.box.width / 2, y: pick.box.top + pick.box.height / 2 };
      }
      return { x: rect.right - 13, y: rect.top + rect.height / 2 };
    };

    const cards = [...group.map((box) => ({ ...box, placed: false })), ...placedBoxes.map((box) => ({ ...box, placed: true }))].map(({ element, rect, placed }) => {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const handle = handleOf(element, rect);
      return {
        text: text(element),
        placed,
        x: Math.round(cx), y: Math.round(cy), w: Math.round(rect.width), h: Math.round(rect.height),
        hx: Math.round(handle.x), hy: Math.round(handle.y)
      };
    }).sort((a, b) => (Math.abs(a.y - b.y) > 10 ? a.y - b.y : a.x - b.x));

    return {
      ok: true,
      cards,
      zones: zones.map(({ element, headingText, ...zone }) => zone).sort((a, b) => (Math.abs(a.top - b.top) > 10 ? a.top - b.top : a.left - b.left))
    };
  };

  if (action === "scan") {
    return scan();
  }

  if (action === "prepare") {
    let state = scan();
    const find = (current) => {
      const card = current.cards.find((item) => !item.placed && item.text === args.text);
      const zone = current.zones.find((item) => item.letter === args.letter);
      return card && zone ? { card, zone } : null;
    };
    let pair = find(state);
    if (!pair) {
      return { ok: false };
    }
    const span = (item) => ({
      top: Math.min(item.card.y - item.card.h / 2, item.zone.top),
      bottom: Math.max(item.card.y + item.card.h / 2, item.zone.top + item.zone.height)
    });
    let { top, bottom } = span(pair);
    if (top < 8 || bottom > window.innerHeight - 8) {
      const fits = bottom - top <= window.innerHeight - 16;
      window.scrollBy(0, fits ? (top + bottom) / 2 - window.innerHeight / 2 : top - 8);
      await wait(200);
      state = scan();
      pair = find(state);
      if (!pair) {
        return { ok: false };
      }
    }
    const fx = pair.card.hx;
    const fy = pair.card.hy;
    const offset = Math.max(-0.4, Math.min(0.4, Number(args.offsetX) || 0));
    const tx = Math.round(pair.zone.left + pair.zone.width * (0.5 + offset));
    const ty = Math.round(pair.zone.top + pair.zone.height / 2);
    const onScreen = (x, y) => x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight;
    return { ok: onScreen(fx, fy) && onScreen(tx, ty), fx, fy, tx, ty };
  }
  return { ok: false };
}

async function sortDragSynthetic(fx, fy, tx, ty) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const source = document.elementFromPoint(fx, fy);
  if (!source) {
    return { ok: false };
  }
  const draggable = source.closest('[draggable="true"]');
  let transfer = null;
  try {
    transfer = new DataTransfer();
  } catch (error) {
    transfer = null;
  }
  const common = (x, y) => ({ bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y });
  const pointer = (type, x, y, buttons) => new PointerEvent(type, {
    ...common(x, y), button: 0, buttons, pointerId: 1, pointerType: "mouse", isPrimary: true, width: 1, height: 1, pressure: buttons ? 0.5 : 0
  });
  const mouse = (type, x, y, buttons) => new MouseEvent(type, { ...common(x, y), button: 0, buttons });
  const drag = (type, x, y) => new DragEvent(type, { ...common(x, y), dataTransfer: transfer });
  const at = (x, y) => document.elementFromPoint(x, y) || document.body;
  const fire = (element, event) => element.dispatchEvent(event);

  fire(source, pointer("pointerover", fx, fy, 0));
  fire(source, mouse("mouseover", fx, fy, 0));
  fire(source, pointer("pointerdown", fx, fy, 1));
  fire(source, mouse("mousedown", fx, fy, 1));
  await wait(60);

  const steps = 16;
  let started = false;
  for (let i = 1; i <= steps; i += 1) {
    const x = fx + ((tx - fx) * i) / steps;
    const y = fy + ((ty - fy) * i) / steps;
    const element = at(x, y);
    fire(element, pointer("pointermove", x, y, 1));
    fire(element, mouse("mousemove", x, y, 1));
    if (draggable) {
      if (!started) {
        fire(draggable, drag("dragstart", fx, fy));
        started = true;
      }
      fire(draggable, drag("drag", x, y));
      fire(element, drag("dragenter", x, y));
      fire(element, drag("dragover", x, y));
    }
    await wait(28);
  }
  const destination = at(tx, ty);
  for (let i = 0; i < 3; i += 1) {
    fire(destination, pointer("pointermove", tx, ty, 1));
    fire(destination, mouse("mousemove", tx, ty, 1));
    if (draggable) {
      fire(destination, drag("dragover", tx, ty));
    }
    await wait(40);
  }
  if (draggable) {
    fire(destination, drag("drop", tx, ty));
  }
  fire(destination, pointer("pointerup", tx, ty, 0));
  fire(destination, mouse("mouseup", tx, ty, 0));
  if (draggable) {
    fire(draggable, drag("dragend", tx, ty));
  }
  await wait(60);
  return { ok: true, native: Boolean(draggable) };
}

async function sortDragTrusted(tabId, fx, fy, tx, ty) {
  const target = { tabId };
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params);
  let intercepted = null;
  const listener = (source, method, params) => {
    if (source.tabId === tabId && method === "Input.dragIntercepted") {
      intercepted = params.data;
    }
  };
  chrome.debugger.onEvent.addListener(listener);
  try {
    await chrome.debugger.attach(target, "1.3");
  } catch (error) {
    chrome.debugger.onEvent.removeListener(listener);
    throw error;
  }
  try {
    await send("Input.setInterceptDrags", { enabled: true });
    const mouse = (type, x, y, buttons) => send("Input.dispatchMouseEvent", {
      type,
      x: Math.round(x),
      y: Math.round(y),
      button: type === "mouseMoved" ? "none" : "left",
      buttons,
      clickCount: type === "mouseMoved" ? 0 : 1
    });
    await mouse("mouseMoved", fx, fy, 0);
    await sleep(40);
    await mouse("mousePressed", fx, fy, 1);
    await sleep(60);
    const steps = 14;
    for (let i = 1; i <= steps && !intercepted; i += 1) {
      await mouse("mouseMoved", fx + ((tx - fx) * i) / steps, fy + ((ty - fy) * i) / steps, 1);
      await sleep(35);
    }
    await sleep(60);
    if (intercepted) {
      const data = intercepted;
      await send("Input.dispatchDragEvent", { type: "dragEnter", x: tx, y: ty, data });
      await send("Input.dispatchDragEvent", { type: "dragOver", x: tx, y: ty, data });
      await sleep(80);
      await send("Input.dispatchDragEvent", { type: "drop", x: tx, y: ty, data });
      await mouse("mouseReleased", tx, ty, 0);
    } else {
      await mouse("mouseMoved", tx, ty, 1);
      await sleep(120);
      await mouse("mouseReleased", tx, ty, 0);
    }
  } finally {
    try {
      await send("Input.setInterceptDrags", { enabled: false });
    } catch (error) {
    }
    try {
      await chrome.debugger.detach(target);
    } catch (error) {
    }
    chrome.debugger.onEvent.removeListener(listener);
  }
}

async function sortExec(tabId, func, args) {
  const [injection] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return injection?.result;
}

async function sortScan(tabId) {
  try {
    const result = await sortExec(tabId, sortInPage, ["scan", {}]);
    return result?.ok ? result : null;
  } catch (error) {
    return null;
  }
}

async function extendSortPlan(scan, waitingTexts, plan, memoryKey) {
  const open = waitingTexts.filter((text) => !plan[text]);
  if (!open.length || !scan?.zones?.length) {
    return false;
  }
  const rejected = mistakeMemory.get(memoryKey) || [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    setStatus(attempt || rejected.length ? "Auto: rethinking the remaining cards..." : "Auto: placing the remaining cards...", false, "solving");
    renderLoadingAnswer();
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "MATH_SOLVER_SORT_SOLVE",
        cards: open,
        zones: scan.zones.map((zone) => ({ letter: zone.letter, label: zone.label })),
        known: plan,
        rejected,
        retry: attempt > 0 || rejected.length > 0
      });
    } catch (error) {
      return false;
    }
    if (!autoSolveEnabled) {
      return false;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not place the remaining cards.");
      return false;
    }
    autoSolveErrors = 0;
    const candidate = {};
    open.forEach((text, index) => {
      const letter = response.map?.[index + 1];
      if (letter) {
        candidate[text] = letter;
      }
    });
    if (!Object.keys(candidate).length) {
      continue;
    }
    if (rejected.includes(sortSummary({ ...plan, ...candidate }))) {
      continue;
    }
    Object.assign(plan, candidate);
    return true;
  }
  return false;
}

const sortSummary = (plan) =>
  `Placed: ${Object.entries(plan).sort((a, b) => a[0].localeCompare(b[0])).map(([text, letter]) => `${text}→${letter}`).join("; ")}`;

function sortLocalLetter(text, zones) {
  if (!/^\d+$/.test(text)) {
    return null;
  }
  const number = Number(text);
  const hits = zones.filter((zone) => {
    const match = zone.label.match(/daugybos\s+lentel\S*\s+i[šs]\s+(\d+)/i);
    if (!match) {
      return false;
    }
    const factor = Number(match[1]);
    return factor > 0 && number % factor === 0 && number / factor >= 1 && number / factor <= 10;
  });
  return hits.length === 1 ? hits[0].letter : null;
}

async function buildSortPlan(scan, memoryKey) {
  const texts = [...new Set(scan.cards.map((card) => card.text))];
  const accepted = correctMemory.get(memoryKey);
  if (typeof accepted === "string") {
    try {
      const saved = JSON.parse(accepted);
      if (saved && typeof saved === "object" && texts.every((text) => saved[text])) {
        setStatus("Auto: I have solved this one before, using the accepted placement...", false, "solving");
        return saved;
      }
    } catch (error) {
    }
  }
  const rejected = mistakeMemory.get(memoryKey) || [];
  const plan = {};
  for (const text of texts) {
    const letter = sortLocalLetter(text, scan.zones);
    if (letter) {
      plan[text] = letter;
    }
  }
  const open = texts.filter((text) => !plan[text]);
  for (let attempt = 0; open.length && attempt < 2; attempt += 1) {
    setStatus(rejected.length || attempt ? "Auto: rethinking the sorting exercise..." : "Auto: solving the sorting exercise...", false, "solving");
    renderLoadingAnswer();
    const response = await chrome.runtime.sendMessage({
      type: "MATH_SOLVER_SORT_SOLVE",
      cards: open,
      zones: scan.zones.map((zone) => ({ letter: zone.letter, label: zone.label })),
      known: plan,
      rejected,
      retry: attempt > 0
    });
    if (!autoSolveEnabled) {
      return null;
    }
    if (!response?.ok) {
      handleAutoFailure(response?.message || "Could not solve this exercise.");
      return null;
    }
    autoSolveErrors = 0;
    const candidate = { ...plan };
    open.forEach((text, index) => {
      if (response.map?.[index + 1]) {
        candidate[text] = response.map[index + 1];
      }
    });
    if (!rejected.includes(sortSummary(candidate))) {
      Object.assign(plan, candidate);
      break;
    }
  }
  if (!texts.every((text) => plan[text])) {
    handleAutoFailure("The model did not place every card (or kept repeating a rejected placement).");
    return null;
  }
  return plan;
}

async function sortMoveCard(tab, card, letter, beforeCount) {
  const methods = sortState.preferTrusted ? ["trusted", "synthetic"] : ["synthetic", "trusted"];
  const offsets = [0, -0.28, 0.28, -0.14, 0.14];
  for (const offsetX of offsets) {
    for (const method of methods) {
      let prepared;
      try {
        prepared = await sortExec(tab.id, sortInPage, ["prepare", { text: card.text, letter, offsetX }]);
      } catch (error) {
        break;
      }
      if (!prepared?.ok) {
        break;
      }
      try {
        if (method === "synthetic") {
          await sortExec(tab.id, sortDragSynthetic, [prepared.fx, prepared.fy, prepared.tx, prepared.ty]);
        } else {
          await sortDragTrusted(tab.id, prepared.fx, prepared.fy, prepared.tx, prepared.ty);
        }
      } catch (error) {
        console.warn(`Sort drag (${method}) failed:`, error);
        continue;
      }
      await sleep(450);
      const after = await sortScan(tab.id);
      const stillWaiting = after ? after.cards.filter((item) => !item.placed) : [];
      const moved = after && (stillWaiting.length < beforeCount ||
        (!after.cards.length && beforeCount === 1) ||
        !stillWaiting.some((item) => item.text === card.text));
      if (moved) {
        if (method === "trusted") {
          sortState.preferTrusted = true;
        }
        return true;
      }
    }
  }
  return false;
}

async function playSortStep(tab, page) {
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

  const scan = await sortScan(tab.id);
  if (!autoSolveEnabled) {
    return;
  }
  if (!scan || scan.zones.length < 2) {
    setStatus("Auto: sorting exercise detected, but I cannot find the boxes yet.", false, "solving");
    return;
  }
  const zoneKey = scan.zones.map((zone) => zone.label).join("|");
  if (!sortState || sortState.zoneKey !== zoneKey) {
    sortStuckRounds = 0;
    sortState = {
      zoneKey,
      key: `sort|${zoneKey}||${scan.cards.map((card) => card.text).sort().join("|")}`,
      plan: null,
      total: scan.cards.filter((card) => !card.placed).length,
      moved: 0,
      preferTrusted: false
    };
  }
  const memoryKey = sortState.key;
  const remember = () => {
    if (sortState.plan && lastAttempt?.memoryKey !== memoryKey) {
      lastAttempt = { memoryKey, summary: sortSummary(sortState.plan), data: JSON.stringify(sortState.plan), at: Date.now() };
    }
  };
  const unplaced = scan.cards.filter((card) => !card.placed);

  if (!unplaced.length) {
    const reallyDone = scan.cards.length > 0 || (sortState.total > 0 && sortState.moved >= sortState.total);
    if (!reallyDone) {
      setStatus("Auto: sorting exercise detected, but I cannot find the cards.", false, "solving");
      return;
    }
    if (autoPressedCheckAt > 0 && Date.now() - autoPressedCheckAt < 3000) {
      return;
    }
    remember();
    if (await pressCheck()) {
      autoPressedCheckAt = Date.now();
      autoLastClickAt = autoPressedCheckAt;
      setStatus('Auto: placed all cards and pressed "Patikrinti".', false, "solving");
    }
    return;
  }

  if (!sortState.plan) {
    const plan = await buildSortPlan(scan, memoryKey);
    if (!plan) {
      return;
    }
    sortState.plan = plan;
  }
  const plan = sortState.plan;
  const letterLabel = Object.fromEntries(scan.zones.map((zone) => [zone.letter, zone.label]));
  renderAnswer(scan.zones
    .map((zone) => `${zone.label}\n→ ${Object.keys(plan).filter((text) => plan[text] === zone.letter).join(", ") || "-"}`)
    .join("\n"));

  for (let round = 0; round < 4 && autoSolveEnabled; round += 1) {
    const current = round === 0 ? scan : await sortScan(tab.id);
    if (!current) {
      break;
    }
    const waiting = current.cards.filter((card) => !card.placed);
    if (!waiting.length) {
      break;
    }
    let progressed = false;
    for (const card of waiting) {
      if (!autoSolveEnabled) {
        return;
      }
      const letter = plan[card.text];
      if (!letter || letterLabel[letter] === undefined) {
        continue;
      }
      setStatus(`Auto: dragging "${card.text}" to ${letter}...`, false, "solving");
      const moved = await sortMoveCard(tab, card, letter, waiting.length);
      if (moved) {
        sortState.moved += 1;
        progressed = true;
      }
    }
    const unplanned = current.cards
      .filter((card) => !card.placed && !plan[card.text])
      .map((card) => card.text);
    if (unplanned.length && await extendSortPlan(current, unplanned, plan, memoryKey)) {
      progressed = true;
    }
    if (!progressed) {
      break;
    }
  }
  if (!autoSolveEnabled) {
    return;
  }

  autoLastClickAt = Date.now();
  const after = await sortScan(tab.id);
  const leftover = after ? after.cards.filter((card) => !card.placed) : [];
  if (leftover.length > 0) {
    sortStuckRounds += 1;
    if (sortStuckRounds >= 4) {
      sortStuckRounds = 0;
      handleAutoFailure(`Could not drag ${leftover.length} card(s) into a box: ${leftover.map((card) => `"${card.text}"`).join(", ")}.`);
    }
    return;
  }
  sortStuckRounds = 0;
  remember();
  await sleep(250);
  if (await pressCheck()) {
    autoPressedCheckAt = Date.now();
    autoLastClickAt = autoPressedCheckAt;
    setStatus('Auto: placed all cards and pressed "Patikrinti".', false, "solving");
  }
}
