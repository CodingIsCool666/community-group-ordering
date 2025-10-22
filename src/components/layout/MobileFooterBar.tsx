"use client";

import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";

type MobileFooterBarProps = {
  children: React.ReactNode;
  className?: string;
};

export default function MobileFooterBar({ children, className }: MobileFooterBarProps) {
  useKeyboardInset("--kb");
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      document.documentElement.style.setProperty("--footer-h", `${rect.height}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty("--footer-h");
    };
  }, []);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv || !ref.current) return;
    const bustCache = () => {
      const el = ref.current;
      if (!el) return;
      el.style.willChange = "transform";
      void el.offsetHeight;
      el.style.willChange = "";
    };
    vv.addEventListener("resize", bustCache);
    vv.addEventListener("scroll", bustCache);
    return () => {
      vv.removeEventListener("resize", bustCache);
      vv.removeEventListener("scroll", bustCache);
    };
  }, []);

  return (
    <div
      ref={ref}
      id="mobile-footer"
      className={clsx(
        "fixed left-0 right-0 z-40",
        "bottom-[max(env(safe-area-inset-bottom),var(--kb,0px))]",
        "bg-white shadow-[0_-10px_30px_rgba(15,23,42,0.18)] border-t border-slate-200",
        "supports-[backdrop-filter]:bg-white/90 dark:bg-slate-900 dark:supports-[backdrop-filter]:bg-slate-900/90",
        className,
      )}
      style={{ touchAction: "manipulation" }}
    >
      <div className="mx-auto flex w-full max-w-screen-md flex-col gap-2 px-4 py-3">
        {children}
      </div>
    </div>
  );
}
