// Restrict the production test process before Next loads, including its image optimizer.
import { Socket } from "node:net";
const connect = Socket.prototype.connect;

Socket.prototype.connect = function (...args) {
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = typeof first === "object" && first !== null
    ? first.host
    : typeof args[1] === "string" ? args[1] : undefined;
  if (host && !["localhost", "127.0.0.1", "::1"].includes(host)) {
    throw new Error("Smoke test server blocked a non-loopback connection.");
  }
  return connect.apply(this, args);
};
