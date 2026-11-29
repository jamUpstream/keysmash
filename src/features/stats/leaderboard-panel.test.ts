import { describe, expect, it } from "vitest";

import { formatLeaderboardCountdown } from "./leaderboard-panel";

describe("formatLeaderboardCountdown", () => {
  it("formats the refresh clock without going negative", () => {
    expect(formatLeaderboardCountdown(61_000)).toBe("01:01");
    expect(formatLeaderboardCountdown(1)).toBe("00:01");
    expect(formatLeaderboardCountdown(-1_000)).toBe("00:00");
  });
});
