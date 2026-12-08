import { describe, expect, it } from "vitest";
import { loadAgentSecrets } from "./config";

const env = {
  M2_AGENT_PULL_KEY_ID: "office-pull",
  M2_AGENT_PULL_SECRET: "TEST-ONLY-PULL-CURRENT",
  M2_AGENT_PUSH_KEY_ID: "office-push",
  M2_AGENT_PUSH_SECRET: "TEST-ONLY-PUSH-CURRENT",
};

describe("M2 agent credential configuration", () => {
  it("loads both current keys and accepts empty previous variables", () => {
    expect(loadAgentSecrets({ ...env, M2_AGENT_PULL_KEY_ID_PREVIOUS: "", M2_AGENT_PULL_SECRET_PREVIOUS: "" })).toEqual({
      pull: [{ id: "office-pull", secret: "TEST-ONLY-PULL-CURRENT" }],
      push: [{ id: "office-push", secret: "TEST-ONLY-PUSH-CURRENT" }],
    });
  });

  it.each(Object.keys(env))("fails closed when %s is missing", (name) => {
    expect(() => loadAgentSecrets({ ...env, [name]: undefined })).toThrow(name);
  });

  it.each(["PULL", "PUSH"])("requires both fields to enable the %s previous key", (direction) => {
    const prefix = `M2_AGENT_${direction}`;
    const prevId = `${prefix}_KEY_ID_PREVIOUS`;
    const prevSecret = `${prefix}_SECRET_PREVIOUS`;
    expect(() => loadAgentSecrets({ ...env, [prevId]: "previous-key" })).toThrow(prevSecret);
    expect(() => loadAgentSecrets({ ...env, [prevSecret]: "TEST-ONLY-PREVIOUS" })).toThrow(prevId);
    expect(loadAgentSecrets({ ...env, [prevId]: "previous-key", [prevSecret]: "TEST-ONLY-PREVIOUS" })[direction === "PULL" ? "pull" : "push"])
      .toHaveLength(2);
  });

  it("rejects ambiguous key IDs during rotation", () => {
    expect(() => loadAgentSecrets({
      ...env,
      M2_AGENT_PULL_KEY_ID_PREVIOUS: env.M2_AGENT_PULL_KEY_ID,
      M2_AGENT_PULL_SECRET_PREVIOUS: "TEST-ONLY-PREVIOUS",
    })).toThrow("different key IDs");
  });

  it("rejects secret reuse across directions and rotations without printing the secret", () => {
    const message = "Agent keys must use distinct secrets";
    expect(() => loadAgentSecrets({ ...env, M2_AGENT_PUSH_SECRET: env.M2_AGENT_PULL_SECRET })).toThrow(new Error(message));
    expect(() => loadAgentSecrets({
      ...env,
      M2_AGENT_PUSH_KEY_ID_PREVIOUS: "office-push-old",
      M2_AGENT_PUSH_SECRET_PREVIOUS: env.M2_AGENT_PULL_SECRET,
    })).toThrow(new Error(message));
  });

  it("rejects malformed IDs and blank secrets", () => {
    expect(() => loadAgentSecrets({ ...env, M2_AGENT_PULL_KEY_ID: "office,pull" })).toThrow("M2_AGENT_PULL_KEY_ID");
    expect(() => loadAgentSecrets({ ...env, M2_AGENT_PULL_SECRET: "  " })).toThrow("M2_AGENT_PULL_SECRET");
  });
});
