import { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tonApiProvider } from "./api.js";

describe("tonApiProvider", function () {
  // ConfigService also reads process.env: the shell of a run must not supply what a test leaves out
  beforeEach(function () {
    vi.stubEnv("TON_API_URL", undefined);
    vi.stubEnv("TON_API_KEY", undefined);
  });

  afterEach(function () {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends to TON_API_URL with TON_API_KEY", async function () {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ok: true, result: 7 }));
    vi.stubGlobal("fetch", fetchMock);
    const api = tonApiProvider.useFactory(
      new ConfigService({ TON_API_URL: "http://api.test:8182", TON_API_KEY: "secret" }),
    );

    const result = await api<number>("getMasterchainInfo");

    expect(result).toEqual(7);
    expect(fetchMock.mock.calls[0][0]).toEqual("http://api.test:8182/getMasterchainInfo?");
    expect(fetchMock.mock.calls[0][1]).toEqual({ headers: { "X-API-Key": "secret" } });
  });

  // a missing value must not turn into a localhost API
  it("fails when TON_API_URL is not set", function () {
    const build = () => tonApiProvider.useFactory(new ConfigService({}));

    expect(build).toThrow("TON_API_URL");
  });
});
