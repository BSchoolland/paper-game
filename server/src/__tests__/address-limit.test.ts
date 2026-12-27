import { expect, it } from "bun:test";
import { PROTOCOL_VERSION, type ServerEnvelope } from "shared";
import { startServer } from "./coop-harness.js";

const GUEST_LIMIT = 120;
const server = await startServer();
let seq = 0;

/** Connects as a new guest through the proxy; resolves to "welcome" or the error code. */
function connect(forwardedFor: string): Promise<string> {
  const ws = new WebSocket(server.url, { headers: { "X-Forwarded-For": forwardedFor } } as never);
  return new Promise<string>((resolve, reject) => {
    ws.onopen = () => ws.send(JSON.stringify({ type: "hello", protocolVersion: PROTOCOL_VERSION, clientId: `address-limit-${++seq}` }));
    ws.onmessage = (event) => {
      const { msg } = JSON.parse(String(event.data)) as ServerEnvelope;
      if (msg.type === "welcome") resolve("welcome");
      if (msg.type === "error") resolve(msg.code);
    };
    ws.onerror = () => reject(new Error("connection failed"));
  }).finally(() => ws.close());
}

it("one visitor's guest limit holds against forged addresses and leaves other visitors alone", async () => {
  for (let i = 0; i < GUEST_LIMIT; i++) {
    expect(await connect(`192.0.2.${i}, 203.0.113.7`)).toBe("welcome");
  }
  expect(await connect("192.0.2.250, 203.0.113.7")).toBe("RATE_LIMITED");
  expect(await connect("192.0.2.250, 203.0.113.8")).toBe("welcome");
}, 20_000);
