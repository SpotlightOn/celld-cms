import { describe, expect, it } from "vitest";
import { verifyTurnstile } from "../src/lib/turnstile";

describe("the Turnstile check", () => {
  it("accepts the dummy token of the test secret", async () => {
    const result = await verifyTurnstile(
      "1x0000000000000000000000000000000AA",
      "XXXX.DUMMY.TOKEN.XXXX",
    );
    expect(result.success).toBe(true);
  });
});
