"use client";

import Link from "next/link";
import { useI18n } from "@/context/I18nContext";
import { Button, Empty } from "@/components/ui";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Empty
      text="404"
      action={
        <Link href="/">
          <Button>{t("nav.home")}</Button>
        </Link>
      }
    />
  );
}
