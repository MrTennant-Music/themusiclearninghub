(function trackHubLayoutViewport(root) {
  "use strict";

  const storageKey = "mlh:layout-viewport";
  const page = document.documentElement;
  const visualViewport = root.visualViewport;
  let previous;
  let zoom = 1;
  let updatePending = false;

  function measure() {
    return {
      width: root.innerWidth,
      height: root.innerHeight,
      outerWidth: root.outerWidth,
      outerHeight: root.outerHeight,
      pixelRatio: root.devicePixelRatio || 1,
      visualScale: visualViewport?.scale || 1,
    };
  }

  function sameWindow(before, after) {
    return before.outerWidth > 0 && before.outerHeight > 0 &&
      before.outerWidth === after.outerWidth && before.outerHeight === after.outerHeight;
  }

  // Carry the current zoom across Hub pages in the same browser tab.
  try {
    const saved = JSON.parse(root.sessionStorage.getItem(storageKey));
    const current = measure();
    if (saved && sameWindow(saved, current) && saved.pixelRatio === current.pixelRatio &&
        Math.abs(saved.width - current.width) <= 2 && saved.zoom > 0) {
      zoom = saved.zoom;
    }
  } catch {}

  function update() {
    updatePending = false;
    const current = measure();
    if (!current.width || !current.height) return;
    if (previous && previous.width > 0 && current.width !== previous.width && sameWindow(previous, current)) {
      const widthRatio = previous.width / current.width;
      const heightRatio = previous.height / current.height;
      const pixelRatio = current.pixelRatio / previous.pixelRatio;
      if (pixelRatio !== 1 && Math.abs(widthRatio - pixelRatio) < 0.02) {
        zoom *= pixelRatio;
      } else if (!root.matchMedia?.("(any-pointer: coarse)").matches &&
          current.visualScale === previous.visualScale &&
          Math.abs(widthRatio - 1) > 0.03 && Math.abs(widthRatio - heightRatio) < 0.02) {
        // Desktop Safari can keep DPR constant. On iPad, a window resize can
        // report the same outer dimensions and must still change the fit.
        zoom *= widthRatio;
      }
    }
    if (Math.abs(zoom - 1) < 0.01) zoom = 1;
    previous = current;
    const scale = zoom * current.visualScale;
    const width = (visualViewport?.width || current.width) * scale;
    root.MLHLayoutViewport = { width, scale };
    page.style.setProperty("--mlh-browser-layout-width", `${width}px`);
    page.style.setProperty("--mlh-browser-layout-scale", String(1 / scale));
    page.toggleAttribute("data-mlh-viewport-scaled", scale !== 1);
    try {
      if (zoom === 1) root.sessionStorage.removeItem(storageKey);
      else root.sessionStorage.setItem(storageKey, JSON.stringify({ ...current, zoom }));
    } catch {}
    root.dispatchEvent(new Event("mlh:viewportchange"));
  }

  function scheduleUpdate() {
    if (updatePending) return;
    updatePending = true;
    root.requestAnimationFrame(update);
  }

  function preventGestureZoom(event) {
    event.preventDefault();
  }

  // WebKit can handle pinch gestures separately from CSS touch-action.
  root.addEventListener("gesturestart", preventGestureZoom, { capture: true, passive: false });
  root.addEventListener("gesturechange", preventGestureZoom, { capture: true, passive: false });
  root.addEventListener("wheel", event => {
    if (event.ctrlKey) event.preventDefault();
  }, { capture: true, passive: false });

  update();
  root.addEventListener("resize", scheduleUpdate, { passive: true });
  root.addEventListener("pageshow", scheduleUpdate, { passive: true });
  visualViewport?.addEventListener("resize", scheduleUpdate, { passive: true });
})(window);
