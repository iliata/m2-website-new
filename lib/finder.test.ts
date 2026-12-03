import { describe, expect, it } from "vitest";
import { finderHref, finderSummary } from "./finder";

describe("finderSummary — „Търсим: …“ на обикновен език", () => {
  it("помещение · нужди · тон, с малки букви", () => {
    expect(finderSummary({ room: "hol", needs: ["pets"], tone: "natural" })).toBe("хол · домашни любимци · естествен тон");
  });
  it("без нужди: само помещение и тон", () => {
    expect(finderSummary({ room: "banya", needs: [], tone: "white" })).toBe("баня · бял тон");
  });
  it("нуждите са в реда на въпроса, не в реда на щракане", () => {
    expect(finderSummary({ room: "kuhnya", needs: ["water", "kids"], tone: "dark" })).toBe("кухня · малки деца · влага и вода · тъмен тон");
  });
});

describe("finderHref — адрес с отговорите за /pomoshtnik", () => {
  it("кодира отговорите като параметри", () => {
    expect(finderHref("/pomoshtnik", { room: "hol", needs: ["pets", "heating"], tone: "natural" })).toBe(
      "/pomoshtnik?pomeshtenie=hol&nuzhdi=pets%2Cheating&ton=natural",
    );
  });
  it("без нужди пропуска параметъра", () => {
    expect(finderHref("/pomoshtnik", { room: "terasa", needs: [], tone: "grey" })).toBe("/pomoshtnik?pomeshtenie=terasa&ton=grey");
  });
});
