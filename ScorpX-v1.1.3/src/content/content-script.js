(function () {
  globalThis.__mathSolverContentScript?.dispose?.();
  const { MIN_SELECTION_SIZE } = MathSolverConstants;
  const OVERLAY_ID = "math-solver-selection-overlay";

  let activeSelection = null;

  function onMessage(message) {
    if (message?.type === "MATH_SOLVER_START_SELECTION") {
      beginSelection();
    }
  }
  chrome.runtime.onMessage.addListener(onMessage);

  function dispose() {
    try {
      chrome.runtime.onMessage.removeListener(onMessage);
    } catch (error) {
    }
    activeSelection?.cleanup();
    document.querySelectorAll(`#${OVERLAY_ID}, [data-math-solver-overlay]`).forEach((node) => node.remove());
  }

  globalThis.__mathSolverContentScript = { dispose };

  function removeLeftoverOverlays() {
    document.querySelectorAll(`#${OVERLAY_ID}, [data-math-solver-overlay]`).forEach((node) => node.remove());
    for (const node of Array.from(document.documentElement.children)) {
      const style = node.getAttribute("style") || "";
      if (style.includes("2147483647") && style.includes("crosshair")) {
        node.remove();
      }
    }
  }

  function beginSelection() {
    if (activeSelection) {
      activeSelection.cleanup();
    }
    removeLeftoverOverlays();

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("data-math-solver-overlay", "1");
    const selectionBox = document.createElement("div");
    const selectionFrame = document.createElement("div");
    const instruction = document.createElement("div");

    Object.assign(overlay.style, {
      position: "fixed",
      inset: "0",
      zIndex: "2147483647",
      cursor: "crosshair",
      background: "transparent",
      userSelect: "none",
      touchAction: "none"
    });
    Object.assign(instruction.style, {
      position: "fixed",
      top: "16px",
      left: "50%",
      transform: "translateX(-50%)",
      padding: "9px 14px",
      borderRadius: "6px",
      background: "#202124",
      color: "#fff",
      font: "14px/1.4 Arial, sans-serif",
      boxShadow: "0 2px 8px rgba(0,0,0,.3)",
      pointerEvents: "none",
      whiteSpace: "nowrap"
    });
    instruction.textContent = "Drag around the equation · Press Esc to cancel";
    Object.assign(selectionBox.style, {
      display: "none",
      position: "fixed",
      background: "transparent",
      boxShadow: "0 0 0 9999px rgba(0,0,0,.22)",
      pointerEvents: "none",
      boxSizing: "border-box"
    });
    const frameGradient = "linear-gradient(120deg, #ffffff 0%, #8a8a8a 22%, #000000 50%, #8a8a8a 78%, #ffffff 100%)";
    Object.assign(selectionFrame.style, {
      display: "none",
      position: "fixed",
      padding: "3px",
      background: frameGradient,
      WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
      WebkitMaskComposite: "xor",
      mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
      maskComposite: "exclude",
      pointerEvents: "none",
      boxSizing: "border-box"
    });
    overlay.append(selectionBox, selectionFrame, instruction);
    document.documentElement.appendChild(overlay);

    let startX = 0;
    let startY = 0;
    let isDragging = false;

    function cleanup() {
      overlay.remove();
      removeLeftoverOverlays();
      document.removeEventListener("mousemove", onMouseMove, true);
      document.removeEventListener("mouseup", onMouseUp, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchCancel, true);
      document.removeEventListener("keydown", onKeyDown, true);
      if (activeSelection?.cleanup === cleanup) {
        activeSelection = null;
      }
    }

    function onMouseDown(event) {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      startSelection(event.clientX, event.clientY);
    }

    function onTouchStart(event) {
      const touch = event.touches[0];
      if (!touch) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      startSelection(touch.clientX, touch.clientY);
    }

    function startSelection(x, y) {
      isDragging = true;
      startX = x;
      startY = y;
      updateSelectionBox(startX, startY, startX, startY);
      selectionBox.style.display = "block";
      selectionFrame.style.display = "block";
    }

    function onMouseMove(event) {
      if (isDragging) {
        updateSelectionBox(startX, startY, event.clientX, event.clientY);
      }
    }

    function onTouchMove(event) {
      const touch = event.touches[0];
      if (isDragging && touch) {
        event.preventDefault();
        updateSelectionBox(startX, startY, touch.clientX, touch.clientY);
      }
    }

    function onMouseUp(event) {
      if (!isDragging) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      finishSelection(event.clientX, event.clientY);
    }

    function onTouchEnd(event) {
      if (!isDragging) {
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      finishSelection(touch.clientX, touch.clientY);
    }

    function onTouchCancel() {
      if (isDragging) {
        cleanup();
      }
    }

    function finishSelection(endX, endY) {
      isDragging = false;
      const x = Math.min(startX, endX);
      const y = Math.min(startY, endY);
      const width = Math.abs(endX - startX);
      const height = Math.abs(endY - startY);
      cleanup();

      if (width < MIN_SELECTION_SIZE || height < MIN_SELECTION_SIZE) {
        void sendRuntimeMessage({
          type: "MATH_SOLVER_SELECTION_ERROR",
          message: "That selection was too small. Drag around a larger area containing the equation."
        });
        return;
      }

      void sendRuntimeMessage({
        type: "MATH_SOLVER_SELECTION",
        selection: {
          x,
          y,
          width,
          height,
          devicePixelRatio: window.devicePixelRatio || 1
        }
      });
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        cleanup();
        void sendRuntimeMessage({
          type: "MATH_SOLVER_SELECTION_ERROR",
          message: "Selection cancelled. Choose an area when you are ready."
        });
      }
    }

    function updateSelectionBox(x1, y1, x2, y2) {
      const box = {
        left: `${Math.min(x1, x2)}px`,
        top: `${Math.min(y1, y2)}px`,
        width: `${Math.abs(x2 - x1)}px`,
        height: `${Math.abs(y2 - y1)}px`
      };
      Object.assign(selectionBox.style, box);
      Object.assign(selectionFrame.style, box);
    }

    overlay.addEventListener("mousedown", onMouseDown, true);
    overlay.addEventListener("touchstart", onTouchStart, { capture: true, passive: false });
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("mouseup", onMouseUp, true);
    document.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    document.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
    document.addEventListener("touchcancel", onTouchCancel, true);
    document.addEventListener("keydown", onKeyDown, true);
    activeSelection = { cleanup };
  }

  async function sendRuntimeMessage(message) {
    try {
      await chrome.runtime.sendMessage(message);
    } catch (error) {
      console.error("Could not send selection to ScorpX:", error);
    }
  }
})();
