import { isAgentKeyId, type AcceptedAgentSecrets, type AgentDirection, type AgentKey } from "./signing";

export function loadAgentSecrets(env: Readonly<Record<string, string | undefined>> = process.env): AcceptedAgentSecrets {
  function readKey(prefix: string, suffix: string): AgentKey {
    const idName = `${prefix}_KEY_ID${suffix}`;
    const secretName = `${prefix}_SECRET${suffix}`;
    const id = env[idName];
    const secret = env[secretName];
    if (!id || !isAgentKeyId(id)) throw new Error(`Missing or invalid agent key ID: ${idName}`);
    if (!secret?.trim()) throw new Error(`Missing agent secret: ${secretName}`);
    return { id, secret };
  }

  function readDirection(direction: AgentDirection): readonly [AgentKey, AgentKey?] {
    const prefix = `M2_AGENT_${direction.toUpperCase()}`;
    const current = readKey(prefix, "");
    if (!env[`${prefix}_KEY_ID_PREVIOUS`] && !env[`${prefix}_SECRET_PREVIOUS`]) return [current];
    const previous = readKey(prefix, "_PREVIOUS");
    if (previous.id === current.id) throw new Error(`Agent rotation requires different key IDs for ${direction}`);
    return [current, previous];
  }

  const pull = readDirection("pull");
  const push = readDirection("push");
  const secrets = [...pull, ...push].flatMap((key) => key ? [key.secret] : []);
  if (new Set(secrets).size !== secrets.length) throw new Error("Agent keys must use distinct secrets");
  return { pull, push };
}
