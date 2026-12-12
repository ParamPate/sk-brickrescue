import { afterEach, describe, expect, it, vi } from "vitest";

const PROXY = "/api/brickognize";
const PUBLIC = "https://api.brickognize.com/predict/parts/";
const page = (status: number) => new Response("<html>error</html>", { status, headers: { "content-type": "text/html" } });
const json = () => new Response(JSON.stringify({ items: [] }), { headers: { "content-type": "application/json" } });

// Other modules fetch on import (catalog), so answer by URL and count only Brickognize calls.
function stubFetch(proxyReplies: Response[]) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === PROXY) return calls.push(url), proxyReplies.shift() ?? json();
    if (url === PUBLIC) return calls.push(url), json();
    return new Response("{}", { status: 404 });
  }));
  return calls;
}

// recognizeImage keeps proxyUnavailable in module state, so load a fresh module per case.
async function load() {
  vi.resetModules();
  return (await import("./recognition")).recognizeImage;
}

afterEach(() => vi.unstubAllGlobals());

describe("recognizeImage proxy fallback", () => {
  it("throws on a 502 page and keeps using the proxy", async () => {
    const calls = stubFetch([page(502)]);
    const recognizeImage = await load();
    await expect(recognizeImage(new Blob(["x"]))).rejects.toThrow("HTTP 502");
    await recognizeImage(new Blob(["x"]));
    expect(calls).toEqual([PROXY, PROXY]);
  });

  it("switches to the public endpoint on a 404 page", async () => {
    const calls = stubFetch([page(404)]);
    const recognizeImage = await load();
    await recognizeImage(new Blob(["x"]));
    await recognizeImage(new Blob(["x"]));
    expect(calls).toEqual([PROXY, PUBLIC, PUBLIC]);
  });

  it("throws on an OK reply that is not JSON", async () => {
    stubFetch([page(200)]);
    const recognizeImage = await load();
    await expect(recognizeImage(new Blob(["x"]))).rejects.toThrow("HTTP 200");
  });
});
