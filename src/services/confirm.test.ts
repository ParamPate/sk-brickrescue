import { afterEach, describe, expect, it } from "vitest";
import { confirmPieceChange, confirmState, setQuickEdits, settleConfirm } from "./confirm.svelte";

describe("No pop-ups mode", () => {
  afterEach(() => {
    settleConfirm(false);
    setQuickEdits(false);
  });

  it("asks before removing a piece by default", async () => {
    const answer = confirmPieceChange("Remove one piece?");
    expect(confirmState.open).toBe(true);
    expect(confirmState.message).toBe("Remove one piece?");
    settleConfirm(false);
    await expect(answer).resolves.toBe(false);
  });

  it("goes ahead without a pop-up when turned on", async () => {
    setQuickEdits(true);
    await expect(confirmPieceChange("Remove one piece?")).resolves.toBe(true);
    expect(confirmState.open).toBe(false);
  });
});
