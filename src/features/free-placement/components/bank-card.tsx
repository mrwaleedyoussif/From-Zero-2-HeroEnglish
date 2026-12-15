import { createClient } from "@/lib/supabase/server";
import { freeSettings } from "../pool";
import { BankLoad } from "./bank-load";

/** Owner → Content: the placement bank's loader, once the database has its tables. */
export async function BankCard() {
  const settings = await freeSettings();
  if (!settings.ready) return null;
  const db = await createClient();
  const { count } = await db
    .from("placement_bank_items")
    .select("id", { count: "exact", head: true })
    .eq("status", "active");
  return <BankLoad count={count ?? 0} open={settings.open} levelTests={settings.levelTests} />;
}
