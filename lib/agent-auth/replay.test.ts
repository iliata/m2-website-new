import { describe, expect, it } from "vitest";
import { createMemoryReplayStore, replayExpiry } from "./replay";
import { agentClockSkewSeconds } from "./signing";

describe("защитата от повторение (в паметта)", () => {
  it("същият подпис от същия ключ минава само веднъж, докато важи", () => {
    const store = createMemoryReplayStore();
    const now = 1_800_000_000;
    const until = replayExpiry(now);
    expect(store.remember("key-a", "sig-1", until, now)).toBe(true);
    expect(store.remember("key-a", "sig-1", until, now + 10)).toBe(false);
    // друг ключ или друг подпис е друга заявка
    expect(store.remember("key-b", "sig-1", until, now)).toBe(true);
    expect(store.remember("key-a", "sig-2", until, now)).toBe(true);
  });

  it("помни подписа поне докато заявката още би минала по време", () => {
    const timestamp = 1_800_000_000;
    // най-късният момент, в който същото време още не е „stale“
    expect(replayExpiry(timestamp)).toBeGreaterThan(timestamp + agentClockSkewSeconds);
    const store = createMemoryReplayStore();
    store.remember("key-a", "sig-1", replayExpiry(timestamp), timestamp);
    expect(store.remember("key-a", "sig-1", replayExpiry(timestamp), timestamp + agentClockSkewSeconds)).toBe(false);
  });

  it("пълно хранилище чисти изтеклите; ако пак е пълно, отказва, вместо да забрави валиден подпис", () => {
    const store = createMemoryReplayStore(2);
    expect(store.remember("k", "old", 100, 50)).toBe(true);
    expect(store.remember("k", "live", 1000, 50)).toBe(true);
    // „old“ е изтекъл при now=200 и освобождава място
    expect(store.remember("k", "new", 1000, 200)).toBe(true);
    expect(store.remember("k", "another", 1000, 200)).toBe(false);
    expect(store.remember("k", "live", 1000, 200)).toBe(false);
  });
});
