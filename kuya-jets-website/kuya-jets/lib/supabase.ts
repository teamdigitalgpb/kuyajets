import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

import { supabaseEnabled } from "./config";
export { supabaseEnabled };

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!supabaseEnabled) throw new Error("Supabase is not configured");
  client ??= createClient(url!, key!);
  return client;
}

/** Database row (snake_case) <-> app Product (camelCase). */
export interface ProductRow {
  id: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  quantity: number;
  low_stock_at: number | null;
  image_url: string | null;
  available: boolean;
  featured: boolean;
  updated_at: string;
}
