(function () {
  const { useEffect, useState } = React;

  window.MLH.useCompositionWindowMode = function (host) {
    const [nativeFullscreen, setNativeFullscreen] = useState(false);
    const [windowExpanded, setWindowExpanded] = useState(false);

    useEffect(() => {
      const sync = () => setNativeFullscreen(document.fullscreenElement === host.current);
      document.addEventListener('fullscreenchange', sync);
      return () => document.removeEventListener('fullscreenchange', sync);
    }, [host]);

    useEffect(() => {
      if (!windowExpanded) return;
      const close = event => {
        if (event.key === 'Escape' && !event.defaultPrevented) setWindowExpanded(false);
      };
      window.addEventListener('keydown', close);
      return () => window.removeEventListener('keydown', close);
    }, [windowExpanded]);

    async function toggle() {
      const panel = host.current;
      if (!panel) return;
      if (windowExpanded) {
        setWindowExpanded(false);
        return;
      }
      if (document.fullscreenElement === panel) {
        await document.exitFullscreen();
        return;
      }

      const iPad = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
      if (!iPad && !window.matchMedia('(pointer: coarse)').matches &&
          document.fullscreenEnabled && panel.requestFullscreen) {
        try {
          await panel.requestFullscreen();
          return;
        } catch {
          // Browser or iframe restrictions can prevent native fullscreen.
        }
      }
      if (host.current === panel) setWindowExpanded(true);
    }

    return { fullscreen: nativeFullscreen || windowExpanded, windowExpanded, toggle };
  };
})();
