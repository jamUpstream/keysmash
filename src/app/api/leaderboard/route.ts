import { onlineFeaturesEnabled } from "@/lib/feature-flags";
import { createPublicServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!onlineFeaturesEnabled) {
    return Response.json({ error: "Online features are disabled." }, { status: 404 });
  }
  const parameters = new URL(request.url).searchParams;
  const period = parameters.get("period") === "all" ? "all" : "daily";
  const seconds = parameters.get("seconds") === "60" ? 60 : 15;
  const client = createPublicServerClient();
  if (!client) return Response.json({ error: "Online features are disabled." }, { status: 404 });
  const view = period === "all" ? "leaderboard_all_time" : "leaderboard_daily";
  const { data, error } = await client
    .from(view)
    .select("rank,result_id,display_name,mode_seconds,wpm,raw_wpm,accuracy,consistency,completed_at,profile_handle,tag,tag_description")
    .eq("mode_seconds", seconds)
    .order("rank", { ascending: true })
    .limit(100);
  if (error) return Response.json({ error: "Could not load leaderboard." }, { status: 502 });
  return Response.json({ entries: data ?? [] }, {
    headers: { "cache-control": "public, max-age=30, stale-while-revalidate=60" },
  });
}
