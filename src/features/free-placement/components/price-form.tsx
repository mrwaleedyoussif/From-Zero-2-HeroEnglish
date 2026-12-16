"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setWritingPrice } from "../correction-actions";

/** Owner: the price of one writing correction, shown to learners before they ask. */
export function PriceForm({ price }: { price: number }) {
  const t = useTranslations("Corrections");
  const te = useTranslations("Errors");
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState(String(price));
  const [note, setNote] = useState<string | null>(null);
  const save = async () => {
    const r = await setWritingPrice({ price: Number(value) });
    setNote(r.ok ? t("saved") : te(r.error));
    router.refresh();
  };
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium">
          {t("price")}
        </label>
        <Input
          id={id}
          type="number"
          min={0}
          max={1000}
          step="0.5"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-32"
          dir="ltr"
        />
      </div>
      <Button variant="secondary" onClick={save}>
        {t("savePrice")}
      </Button>
      {note && (
        <span className="text-sm" aria-live="polite">
          {note}
        </span>
      )}
    </div>
  );
}
