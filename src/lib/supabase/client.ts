import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "./config";

let browserClient: SupabaseClient | null = null;

export function getBrowserSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config) return null;
  browserClient ??= createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      experimental: { appendPkceFlowIdToRedirects: true },
      flowType: "pkce",
      persistSession: true,
    },
  });
  return browserClient;
}
