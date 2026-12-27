"use client";

import clsx from "clsx";
import { StickyFooterPortal } from "@/components/layout/StickyFooterPortal";

type MobileFooterBarProps = {
  children: React.ReactNode;
  className?: string;
};

export default function MobileFooterBar({ children, className }: MobileFooterBarProps) {
  return (
    <StickyFooterPortal>
      <div
        id="mobile-footer"
        className={clsx(
          "app-footer-fixed pointer-events-none px-3 pb-3",
          className,
        )}
        style={{ touchAction: "manipulation" }}
      >
        <div className="glass pointer-events-auto mx-auto flex w-full max-w-xl items-center gap-5 rounded-[2.25rem] p-2 shadow-[var(--shadow-pop)]">
          {children}
        </div>
      </div>
    </StickyFooterPortal>
  );
}
