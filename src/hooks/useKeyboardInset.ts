"use client";

import { useEffect } from "react";

/**
 * Updates the supplied CSS custom property with the current keyboard inset.
 * iOS visual viewport keeps hit regions cached when the layout viewport differs
 * from the visual viewport height. By tracking the inset we can realign panels.
 */
export function useKeyboardInset(varName = "--kb", enabled = true) {
  useEffect(() => {
    if (!enabled) {
      document.documentElement.style.removeProperty(varName);
      return;
    }
    const visualViewport = window.visualViewport;
    if (!visualViewport) return;

    const setInset = () => {
      const inset = Math.max(
        0,
        window.innerHeight - (visualViewport.height + visualViewport.offsetTop),
      );
      document.documentElement.style.setProperty(varName, `${inset}px`);

      if (inset === 0) {
        requestAnimationFrame(() => {
          const panel = document.getElementById("mobile-panel");
          if (!panel) return;
          panel.style.willChange = "transform";
          void panel.offsetHeight;
          panel.style.willChange = "";
        });
      }
    };

    setInset();
    visualViewport.addEventListener("resize", setInset);
    visualViewport.addEventListener("scroll", setInset);
    return () => {
      visualViewport.removeEventListener("resize", setInset);
      visualViewport.removeEventListener("scroll", setInset);
      document.documentElement.style.removeProperty(varName);
    };
  }, [enabled, varName]);
}
