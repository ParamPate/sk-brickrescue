import { describe, expect, it, vi } from "vitest";

vi.mock("./idb", () => ({ idbGet: async () => undefined, idbSet: async () => {}, idbDelete: async () => {} }));
vi.mock("./recognition", async (original) => ({
  ...(await original<typeof import("./recognition")>()),
  recognizeImage: () => new Promise(() => {}) // never answers, so pieces stay in flight
}));

const { addPiece, batch, removePieces } = await import("./batch.svelte");

describe("removePieces", () => {
  it("resolves the waiters of removed queued and in-flight pieces", async () => {
    const pending = Array.from({ length: 5 }, (_, i) => addPiece({ image: `p${i}.jpg`, blob: new Blob([String(i)]) }));
    const [inFlight, queued] = [batch.records[0].id, batch.records[4].id];
    expect(batch.records[4].status).toBe("queued");
    removePieces([inFlight, queued]);
    await expect(pending[0]).resolves.toMatchObject({ status: "failed" });
    await expect(pending[4]).resolves.toMatchObject({ status: "failed" });
  });
});
