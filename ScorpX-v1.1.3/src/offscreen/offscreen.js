const textElement = document.getElementById("text");

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "SCORPX_OFFSCREEN_COPY" || message.target !== "offscreen") {
    return;
  }
  try {
    textElement.value = String(message.text ?? "");
    textElement.focus();
    textElement.select();
    const copied = document.execCommand("copy");
    sendResponse({ ok: copied === true });
  } catch (error) {
    sendResponse({ ok: false });
  }
});
