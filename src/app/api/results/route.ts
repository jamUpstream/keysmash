import { isTypingResult, type TypingResult } from "@/data/types";
import { onlineFeaturesEnabled } from "@/lib/feature-flags";
import { PayloadTooLargeError, readJsonWithLimit } from "@/lib/http/read-json";
import {
  createAuthenticatedServerClient,
  createPublicServerClient,
  readBearerToken,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function unavailable() {
  return Response.json({ error: "Online features are disabled." }, { status: 404 });
}
async function authenticatedClient(request: Request) {
  const token = readBearerToken(request);
  const publicClient = createPublicServerClient();
  if (!token || !publicClient) return null;
  const { data, error } = await publicClient.auth.getUser(token);
  if (error || !data.user) return null;
  return createAuthenticatedServerClient(token);
}

export async function GET(request: Request) {
  if (!onlineFeaturesEnabled) return unavailable();
  const client = await authenticatedClient(request);
  if (!client) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const page = Math.max(0, Number.parseInt(new URL(request.url).searchParams.get("page") ?? "0", 10) || 0);
  const pageSize = 500;
  const { data, error } = await client
    .from("typing_results")
    .select("payload,anti_cheat_status,rejection_reason")
    .order("completed_at", { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) return Response.json({ error: "Could not load results." }, { status: 502 });
  const results: TypingResult[] = [];
  for (const row of data ?? []) {
    const payload: unknown = row.payload;
    if (!isTypingResult(payload)) continue;
    results.push({
      ...payload,
      syncState: row.anti_cheat_status === "rejected" ? "rejected" : "synced",
      syncReason: row.rejection_reason ?? undefined,
    });
  }
  return Response.json({ results, hasMore: (data?.length ?? 0) === pageSize }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  if (!onlineFeaturesEnabled) return unavailable();
  const client = await authenticatedClient(request);
  if (!client) return Response.json({ error: "Unauthorized." }, { status: 401 });
  let body: unknown;
  try {
    body = await readJsonWithLimit(request, 1_000_000);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const result = typeof body === "object" && body !== null && "result" in body
    ? (body as { result: unknown }).result
    : undefined;
  if (!isTypingResult(result)) {
    return Response.json({ error: "Invalid result." }, { status: 400 });
  }
  const submission = await client.rpc("submit_typing_result", { p_result: result });
  let data: unknown = submission.data;
  if (submission.error?.code === "23505") {
    let existing = await client
      .from("typing_results")
      .select("anti_cheat_status,rejection_reason")
      .eq("id", result.id)
      .maybeSingle();
    if (!existing.data) {
      existing = await client
        .from("typing_results")
        .select("anti_cheat_status,rejection_reason")
        .eq("test_id", result.testId)
        .eq("completed_at", result.completedAt)
        .maybeSingle();
    }
    if (existing.data) {
      data = [{
        leaderboard_status: existing.data.anti_cheat_status,
        reason: existing.data.rejection_reason,
      }];
    }
  }
  if (submission.error?.code === "P0001") {
    return Response.json(
      { error: "Too many results are syncing. Please retry shortly." },
      { status: 429, headers: { "retry-after": "30" } },
    );
  }
  if (submission.error && submission.error.code !== "23505") {
    return Response.json({ error: "Result was not accepted by the sync service." }, { status: 422 });
  }
  if (!Array.isArray(data) || data.length === 0) {
    return Response.json({ error: "Result was not accepted by the sync service." }, { status: 422 });
  }
  const record = data[0] as Record<string, unknown>;
  const leaderboardStatus =
    record.leaderboard_status === "accepted" || record.leaderboard_status === "rejected"
      ? record.leaderboard_status
      : "not_eligible";
  const reason = typeof record.reason === "string" ? record.reason : undefined;
  const synced: TypingResult = {
    ...result,
    syncState: leaderboardStatus === "rejected" ? "rejected" : "synced",
    syncReason: reason,
  };
  return Response.json({ result: synced, leaderboardStatus, reason });
}
