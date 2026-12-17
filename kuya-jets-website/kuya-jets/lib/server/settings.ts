import "server-only";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db, schema } from "@/db";
import {
  DEFAULT_INVENTORY,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_FLAGS,
  DEFAULT_SALES,
  DEFAULT_STORE,
  type FlagSettings,
  type InventorySettings,
  type NotificationSettings,
  type SalesSettings,
  type StoreInfo,
} from "@/lib/store-defaults";

type SettingsMap = {
  store: StoreInfo;
  inventory: InventorySettings;
  notifications: NotificationSettings;
  sales: SalesSettings;
  flags: FlagSettings;
};
const DEFAULTS: SettingsMap = {
  store: DEFAULT_STORE,
  inventory: DEFAULT_INVENTORY,
  notifications: DEFAULT_NOTIFICATIONS,
  sales: DEFAULT_SALES,
  flags: DEFAULT_FLAGS,
};

/** All settings, merged over defaults. Cached for the duration of one request. */
export const getSettings = cache(async (): Promise<SettingsMap> => {
  // Settings live in the database, so pages that show them are rendered per request
  // (always current after an edit, and builds don't need a database).
  await connection();
  const rows = await db.select().from(schema.settings);
  const out = { ...DEFAULTS } as Record<string, unknown>;
  for (const r of rows) {
    if (r.key in DEFAULTS) out[r.key] = { ...(DEFAULTS as Record<string, object>)[r.key], ...(r.value as object) };
  }
  return out as SettingsMap;
});

export const getStore = async () => (await getSettings()).store;

export async function saveSetting<K extends keyof SettingsMap>(key: K, value: SettingsMap[K], userId: string) {
  await db
    .insert(schema.settings)
    .values({ key, value, updatedBy: userId })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedBy: userId, updatedAt: new Date() } });
}

export async function getSetting<K extends keyof SettingsMap>(key: K): Promise<SettingsMap[K]> {
  const [r] = await db.select().from(schema.settings).where(eq(schema.settings.key, key));
  return { ...DEFAULTS[key], ...((r?.value as object) ?? {}) } as SettingsMap[K];
}
