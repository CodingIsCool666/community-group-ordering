"use client";

import Link from "next/link";
import { Printer } from "lucide-react";
import { buttonClasses } from "@/components/ui/button-classes";
import { useTranslations } from "@/components/language-provider";

type Props = {
  orderId: string;
};

export function PrintOrderButton({ orderId }: Props) {
  const t = useTranslations();

  return (
    <Link
      href={`/admin/kitchen/print/${orderId}`}
      target="_blank"
      rel="noopener"
      className={buttonClasses({
        variant: "outline",
        size: "sm",
        className: "no-print inline-flex items-center gap-2 px-3",
      })}
    >
      <Printer className="h-4 w-4" aria-hidden />
      {t("Print")}
    </Link>
  );
}
