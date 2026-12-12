(function (root) {
  "use strict";
  const MLH = root.MLH = root.MLH || {};

  // Open during the button press so popup blockers can associate the tab
  // with the user gesture. A window can navigate elsewhere during capture.
  MLH.createPdfPreview = function ({ title, message, print = false }) {
    const tab = root.open("", "_blank");
    if (!tab) throw new Error(`Allow pop-ups for The Music Learning Hub, then try ${print ? "Print" : "Share"} again.`);
    const placeholder = tab.document;
    placeholder.title = title;
    placeholder.body.style.cssText = "font: 16px system-ui; padding: 24px";
    placeholder.body.textContent = message;
    let delivered = false;

    function pending() {
      try {
        return !delivered && !tab.closed && tab.document === placeholder;
      } catch {
        // The user has opened a page from another site in the same tab.
        return false;
      }
    }

    function printWhenReady(url, remaining = 20) {
      try {
        if (tab.closed) return;
        if (tab.document !== placeholder) {
          if (tab.location.href !== url) return;
          if (tab.document.readyState === "complete") {
            tab.focus();
            tab.print();
            return;
          }
        }
        if (remaining > 0) root.setTimeout(() => printWhenReady(url, remaining - 1), 250);
      } catch {
        // Some native PDF viewers only allow printing from their own toolbar.
      }
    }

    return {
      pending,
      close() {
        if (pending()) tab.close();
      },
      fail(message) {
        if (!pending()) return;
        placeholder.title = "Feedback PDF unavailable";
        placeholder.body.textContent = message;
      },
      show(blob) {
        if (!pending()) return false;
        const url = root.URL.createObjectURL(blob);
        try {
          tab.location.replace(url);
          delivered = true;
        } catch (error) {
          root.URL.revokeObjectURL(url);
          throw error;
        }
        if (print) root.setTimeout(() => printWhenReady(url), 500);
        root.setTimeout(() => root.URL.revokeObjectURL(url), 300000);
        return true;
      },
    };
  };
})(window);
