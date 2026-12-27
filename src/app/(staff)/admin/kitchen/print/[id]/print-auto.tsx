"use client";

import { useEffect } from "react";

export default function PrintAuto() {
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      window.print();
    }, 100);

    return () => {
      window.clearTimeout(timeout);
    };
  }, []);

  return null;
}
