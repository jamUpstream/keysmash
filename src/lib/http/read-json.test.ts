import { describe, expect, it } from "vitest";

import { PayloadTooLargeError, readJsonWithLimit } from "./read-json";

describe("readJsonWithLimit", () => {
  it("parses JSON within the byte limit", async () => {
    const value = await readJsonWithLimit(
      new Request("https://keysmash.test/api", {
        method: "POST",
        body: JSON.stringify({ smash: true }),
      }),
      100,
    );
    expect(value).toEqual({ smash: true });
  });

  it("rejects oversized streamed bodies without a content-length header", async () => {
    const encoder = new TextEncoder();
    const request = new Request("https://keysmash.test/api", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('{"value":"'));
          controller.enqueue(encoder.encode("x".repeat(100)));
          controller.enqueue(encoder.encode('"}'));
          controller.close();
        },
      }),
      duplex: "half",
    } as RequestInit & { duplex: "half" });

    await expect(readJsonWithLimit(request, 50)).rejects.toBeInstanceOf(
      PayloadTooLargeError,
    );
  });

  it("keeps malformed JSON distinct from an oversized payload", async () => {
    await expect(readJsonWithLimit(
      new Request("https://keysmash.test/api", { method: "POST", body: "{" }),
      100,
    )).rejects.toBeInstanceOf(SyntaxError);
  });
});
