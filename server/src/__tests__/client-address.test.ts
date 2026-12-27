import { afterEach, describe, expect, it } from "bun:test";
import { clientAddress } from "../client-address.js";

const nodeEnv = process.env.NODE_ENV;
afterEach(() => {
  process.env.NODE_ENV = nodeEnv;
});

describe("clientAddress", () => {
  it("uses the entry the proxy added, not the ones the visitor sent", () => {
    expect(clientAddress("127.0.0.1", "203.0.113.7")).toBe("203.0.113.7");
    expect(clientAddress("127.0.0.1", "1.2.3.4, 5.6.7.8, 203.0.113.7")).toBe("203.0.113.7");
    expect(clientAddress("::1", "1.2.3.4,2001:db8::7")).toBe("2001:db8::7");
  });

  it("recognises the proxy through a Docker bridge and as an IPv4-mapped peer", () => {
    expect(clientAddress("172.17.0.1", "203.0.113.7")).toBe("203.0.113.7");
    expect(clientAddress("::ffff:127.0.0.1", "203.0.113.7")).toBe("203.0.113.7");
  });

  it("ignores the header from a visitor who connects directly", () => {
    expect(clientAddress("198.51.100.9", "203.0.113.7")).toBe("198.51.100.9");
    expect(clientAddress("::ffff:198.51.100.9", "203.0.113.7")).toBe("198.51.100.9");
    expect(clientAddress("2001:db8::9", "203.0.113.7")).toBe("2001:db8::9");
  });

  it("uses the peer for a local connection in development, and refuses it in production", () => {
    process.env.NODE_ENV = "development";
    expect(clientAddress("127.0.0.1", null)).toBe("127.0.0.1");
    process.env.NODE_ENV = "production";
    expect(() => clientAddress("127.0.0.1", null)).toThrow("no X-Forwarded-For");
  });

  it("rejects a header that does not end in an address", () => {
    expect(() => clientAddress("127.0.0.1", "203.0.113.7, ")).toThrow("does not end in an address");
    expect(() => clientAddress("127.0.0.1", "unknown")).toThrow("does not end in an address");
  });
});
