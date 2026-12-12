// Keep the feedback and the selectable fallback scoped to the displayed QR code.
(function (root) {
  "use strict";
  const hub = root.MLH || (root.MLH = {});
  hub.bindQrCopy = function bindQrCopy(button, fallback, writeLink) {
    const label = button.querySelector("span");
    const field = fallback.querySelector("input");
    let link = "";
    let generation = 0;
    let timer;

    function reset(url = "") {
      generation++;
      clearTimeout(timer);
      link = url;
      label.textContent = "Copy Link";
      field.value = "";
      fallback.hidden = true;
    }

    button.addEventListener("click", async () => {
      if (!link) return;
      const request = ++generation;
      const previousFocus = document.activeElement;
      clearTimeout(timer);
      label.textContent = "Copy Link";
      try {
        // A browser may leave the clipboard permission request unanswered.
        await Promise.race([
          writeLink(link),
          new Promise((_, reject) => { timer = setTimeout(reject, 1800); })
        ]);
      } catch {
        if (generation !== request) return;
        clearTimeout(timer);
        field.value = link;
        fallback.hidden = false;
        if (document.activeElement === previousFocus) {
          field.focus();
          field.select();
        }
        return;
      }
      if (generation !== request) return;
      clearTimeout(timer);
      fallback.hidden = true;
      label.textContent = "Copied";
      timer = setTimeout(() => { label.textContent = "Copy Link"; }, 1800);
    });
    return reset;
  };
})(window);
