import { onlineFeaturesEnabled } from "@/lib/feature-flags";

export function getSupabaseConfig() {
  if (!onlineFeaturesEnabled) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error("Online features require the Supabase URL and publishable key.");
  }
  return { url, publishableKey };
}
