"use client";

import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef } from "react";
import { StickyFooterPortal } from "@/components/layout/StickyFooterPortal";

type MobileFooterBarProps = {
  children: React.ReactNode;
  className?: string;
};

export default function MobileFooterBar({ children, className }: MobileFooterBarProps) {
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
      el.style.willChange = "bottom";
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
    <StickyFooterPortal>
      <div
        ref={ref}
        id="mobile-footer"
        className={clsx(
          "app-footer-fixed bg-white border-t border-slate-200 shadow-[0_-12px_32px_rgba(15,23,42,0.14)]",
          "dark:bg-slate-900 dark:border-slate-800",
          className,
        )}
        style={{ touchAction: "manipulation" }}
      >
        <div className="mx-auto flex w-full max-w-screen-md flex-col gap-2 px-4 py-3">
          {children}
        </div>
      </div>
    </StickyFooterPortal>
  );
}
