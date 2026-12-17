const CAR_FRAME_GAP_MS = 520;
const CAR_KEY_GAP_MS = 150;
const CAR_THINK_MS = 1000;     // one look at the screen (and one decision) every second
const CAR_STILL_LOOKS = 3;     // looks in a row without any movement before ArrowUp is pressed
const CAR_MAX_BOUNCES = 8;

let carRun = null;
let carLastCaptureAt = 0;
let carAnalysisCanvas = null;

function carStop() {
  if (carRun) {
    carRun.stop = true;
  }
}

const carAlive = (run) => !run.stop && autoSolveEnabled && carRun === run;

async function carWait(run, milliseconds) {
  const end = Date.now() + milliseconds;
  while (carAlive(run) && Date.now() < end) {
    await sleep(Math.min(100, end - Date.now()));
  }
}

async function pressArrowKeysInPage(key, count, holdMs, gapMs) {
  const codes = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const keyCode = codes[key];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const active = document.activeElement;
  const canvas = Array.from(document.querySelectorAll("canvas"))
    .filter((element) => element.getClientRects().length > 0)
    .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
  const target = active && active !== document.body && active !== document.documentElement
    ? active
    : (canvas || document.body);
  const fire = (type) => {
    const event = new KeyboardEvent(type, {
      key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true, composed: true
    });
    target.dispatchEvent(event);
  };
  for (let i = 0; i < count; i += 1) {
    fire("keydown");
    await wait(holdMs);
    fire("keyup");
    if (i < count - 1) {
      await wait(gapMs);
    }
  }
  return true;
}

async function carKey(run, key, count = 1) {
  if (!carAlive(run)) {
    return;
  }
  await chrome.scripting.executeScript({
    target: { tabId: run.tabId },
    func: pressArrowKeysInPage,
    args: [key, count, 70, CAR_KEY_GAP_MS]
  });
}

const carSteerKey = (run, direction) => {
  const left = direction === "left";
  return (left !== run.invert) ? "ArrowLeft" : "ArrowRight";
};

async function carCapture(run, format) {
  const wait = CAR_FRAME_GAP_MS - (Date.now() - carLastCaptureAt);
  if (wait > 0) {
    await sleep(wait);
  }
  carLastCaptureAt = Date.now();
  return chrome.tabs.captureVisibleTab(
    run.windowId,
    format === "png" ? { format: "png" } : { format: "jpeg", quality: 60 }
  );
}

async function carAnalyze(dataUrl) {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const width = 320;
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width));
  carAnalysisCanvas = carAnalysisCanvas || document.createElement("canvas");
  carAnalysisCanvas.width = width;
  carAnalysisCanvas.height = height;
  const context = carAnalysisCanvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);

  const columns = new Array(40).fill(0);
  let total = 0;
  const x0 = Math.round(width * 0.2);
  const x1 = Math.round(width * 0.8);
  for (let y = 0; y < Math.round(height * 0.16); y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * width + x) * 4;
      if (Math.min(data[i], data[i + 1], data[i + 2]) >= 225) {
        columns[Math.min(39, Math.floor(((x - x0) / (x1 - x0)) * 40))] += 1;
        total += 1;
      }
    }
  }

  const road = [];
  for (let y = Math.round(height * 0.62); y < Math.round(height * 0.95); y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (x > width * 0.36 && x < width * 0.64) {
        continue; // the car itself may wobble
      }
      const i = (y * width + x) * 4;
      road.push((data[i] + data[i + 1] + data[i + 2]) / 3);
    }
  }
  return { columns, total, road };
}

function carQuestionChanged(a, b) {
  if (Math.max(a.total, b.total) < 15) {
    return false;
  }
  let difference = 0;
  for (let i = 0; i < a.columns.length; i += 1) {
    difference += Math.abs(a.columns[i] - b.columns[i]);
  }
  return difference / (a.total + b.total + 8) > 0.25;
}

function carMotion(a, b) {
  const length = Math.min(a.road.length, b.road.length);
  if (!length) {
    return 1;
  }
  let changed = 0;
  for (let i = 0; i < length; i += 1) {
    if (Math.abs(a.road[i] - b.road[i]) > 30) {
      changed += 1;
    }
  }
  return changed / length;
}

async function carReadScene(screenshotUrl, strong = false) {
  const response = await chrome.runtime.sendMessage({ type: "MATH_SOLVER_CAR_READ", screenshotUrl, strong });
  if (!response?.ok) {
    throw new Error(response?.message || "Could not read the game scene.");
  }
  return response.scene;
}

function carPlan(scene, run) {
  const cards = scene.cards;
  if (!scene.readable || !cards.length) {
    return { action: "wait" };
  }
  const carCx = Math.abs(scene.carCx - 0.5) <= 0.12 ? scene.carCx : 0.5;
  const gaps = cards.slice(1).map((card, index) => card.cx - cards[index].cx).sort((a, b) => a - b);
  const spacing = gaps.length ? Math.max(0.02, gaps[Math.floor(gaps.length / 2)]) : 0.08;
  const correct = cards.filter((card) => card.ok);

  if (!correct.length) {
    const first = cards[0];
    const last = cards[cards.length - 1];
    let direction;
    if (first.cut !== last.cut) {
      direction = first.cut ? "left" : "right";
    } else {
      direction = first.cx < 1 - last.cx ? "left" : "right";
    }
    return { action: "pan", direction, cards };
  }

  const target = correct.reduce((best, card) => (Math.abs(card.cx - carCx) < Math.abs(best.cx - carCx) ? card : best));
  const lanes = (target.cx - carCx) / spacing;
  const delta = Math.round(lanes);
  return delta === 0
    ? { action: "aligned", target, lanes, cards }
    : { action: "steer", target, lanes, delta, cards };
}

async function carQuestion(run) {
  let baseline = null;
  let previous = null;
  let changedLooks = 0;
  let stillLooks = 0;
  let lastUpAt = 0;
  let unreadable = 0;
  let panCount = 0;
  let ignoredKeys = 0;
  let expectation = null;

  while (carAlive(run)) {
    const lookStartedAt = Date.now();
    const shot = await carCapture(run, "png");
    const frame = await carAnalyze(shot);
    if (!carAlive(run)) {
      return;
    }

    if (!baseline) {
      baseline = frame;
    } else if (carQuestionChanged(baseline, frame)) {
      changedLooks += 1;
      if (changedLooks >= 2) {
        setStatus("Auto: car game - passed the card, next question.", false, "solving");
        return;
      }
    } else {
      changedLooks = 0;
    }
    stillLooks = previous && carMotion(previous, frame) < 0.002 ? stillLooks + 1 : 0;
    previous = frame;

    const scene = await carReadScene(shot, unreadable >= 4);
    if (!carAlive(run)) {
      return;
    }
    const plan = carPlan(scene, run);

    if (expectation && plan.target && plan.target.text === expectation.text) {
      const moved = expectation.lanes - plan.lanes;
      if (Math.abs(moved) < 0.3) {
        ignoredKeys += 1;
        if (ignoredKeys >= 3) {
          throw new Error("The game does not react to the arrow keys. Click on the game once and try again.");
        }
      } else {
        ignoredKeys = 0;
        if (moved * expectation.sign < 0) {
          run.invert = !run.invert;
        }
      }
    }
    expectation = null;

    if (plan.action === "wait") {
      unreadable += 1;
      setStatus("Auto: car game - waiting until the cards are close enough to read...", false, "solving");
    } else {
      unreadable = 0;
      if (plan.action === "pan") {
        panCount += 1;
        setStatus(`Auto: car game - not all cards are visible, steering ${plan.direction} to see them...`, false, "solving");
        await carKey(run, carSteerKey(run, plan.direction), 1);
        if (panCount > 14) {
          throw new Error("Could not find the correct card in the car game.");
        }
      } else if (plan.action === "steer") {
        const direction = plan.delta > 0 ? "right" : "left";
        const presses = Math.min(Math.abs(plan.delta), 3);
        setStatus(`Auto: car game - steering ${direction} to "${plan.target.text}"...`, false, "solving");
        expectation = { text: plan.target.text, lanes: plan.lanes, sign: Math.sign(plan.delta) * presses };
        for (let i = 0; i < presses && carAlive(run); i += 1) {
          await carKey(run, carSteerKey(run, direction), 1);
          if (i < presses - 1) {
            await carWait(run, 200);
          }
        }
      } else {
        renderAnswer(`${scene.question}\n→ ${plan.target.text}`);
        setStatus(`Auto: car game - in the lane of "${plan.target.text}".`, false, "solving");
        if (stillLooks >= CAR_STILL_LOOKS && Date.now() - lastUpAt > 4000) {
          lastUpAt = Date.now();
          stillLooks = 0;
          run.bounces = (run.bounces || 0) + 1;
          if (run.bounces > CAR_MAX_BOUNCES) {
            throw new Error("The car keeps stopping in the car game.");
          }
          setStatus("Auto: car game - the car stopped, pressing ArrowUp to drive on.", false, "solving");
          await carKey(run, "ArrowUp", 1);
        }
      }
    }
    await carWait(run, CAR_THINK_MS - (Date.now() - lookStartedAt));
  }
}

async function carGameLoop(tab) {
  const run = { stop: false, tabId: tab.id, windowId: tab.windowId, invert: false, bounces: 0 };
  carRun = run;
  carLastCaptureAt = 0;
  try {
    setStatus("Auto: car game - starting (ArrowDown)...", false, "solving");
    await carKey(run, "ArrowDown", 1);
    await carWait(run, 1500);
    while (carAlive(run)) {
      await carQuestion(run);
      run.bounces = 0;
    }
  } catch (error) {
    console.error("Car game stopped:", error);
    if (autoSolveEnabled) {
      stopAutoSolve(error instanceof Error ? error.message : "The car game stopped.", true);
    }
  } finally {
    if (carRun === run) {
      carRun = null;
    }
  }
}
