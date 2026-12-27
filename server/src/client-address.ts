import { BlockList, isIP } from "node:net";

const proxyPeers = new BlockList();
proxyPeers.addSubnet("127.0.0.0", 8, "ipv4");
proxyPeers.addSubnet("10.0.0.0", 8, "ipv4");
proxyPeers.addSubnet("172.16.0.0", 12, "ipv4");
proxyPeers.addSubnet("192.168.0.0", 16, "ipv4");
proxyPeers.addAddress("::1", "ipv6");
proxyPeers.addSubnet("fc00::", 7, "ipv6");

function isProxyPeer(address: string): boolean {
  return proxyPeers.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

/**
 * The visitor's address, for rate limits. Behind the reverse proxy it is the LAST X-Forwarded-For
 * entry, the one the proxy added; the visitor can put anything in the entries before it.
 */
export function clientAddress(peer: string, forwardedFor: string | null): string {
  const peerAddress = peer.replace(/^::ffff:(?=\d+\.)/i, "");
  if (!isProxyPeer(peerAddress)) return peerAddress;

  if (forwardedFor === null) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(`Proxy ${peerAddress} sent no X-Forwarded-For; visitors would share one rate limit`);
    }
    return peerAddress;
  }

  const last = forwardedFor.split(",").at(-1)!.trim();
  if (isIP(last) === 0) throw new Error(`Proxy ${peerAddress} sent an X-Forwarded-For that does not end in an address`);
  return last;
}
