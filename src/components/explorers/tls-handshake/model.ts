/**
 * TLS handshake model: TLS 1.2 (RFC 5246, ECDHE key exchange), TLS 1.3 full handshake and
 * TLS 1.3 resumption with 0-RTT early data (RFC 8446). Pure data, unit tested. Owner: lab-sys.
 *
 * Notation follows RFC 8446: {X} is protected with handshake keys, [X] with application keys.
 */

export type TlsMode = 'tls12' | 'tls13' | 'tls13-0rtt';
export type Protection = 'plain' | 'handshake' | 'application' | 'early';
export type KeyState = 'none' | 'handshake' | 'application';

export interface TlsStep {
  from: 'client' | 'server';
  to: 'client' | 'server';
  /** Message name as drawn, e.g. "ClientHello". */
  name: string;
  /** Important fields or extensions. */
  fields: string[];
  protection: Protection;
  /** True when this message starts a new flight in the other direction (a half round trip). */
  newFlight: boolean;
  explain: string;
  /** What each side holds after this message is processed. */
  client: KeyState;
  server: KeyState;
  serverAuthenticated: boolean;
  /** Can the client send application data now? */
  clientCanSend: boolean;
  local?: boolean;
}

export const MODE_LABEL: Record<TlsMode, string> = {
  tls12: 'TLS 1.2',
  tls13: 'TLS 1.3',
  'tls13-0rtt': 'TLS 1.3 + 0-RTT',
};

export function displayName(s: TlsStep): string {
  if (s.protection === 'handshake') return `{${s.name}}`;
  if (s.protection === 'application' || s.protection === 'early') return `[${s.name}]`;
  return s.name;
}

const tls12: TlsStep[] = [
  { from: 'client', to: 'server', name: 'ClientHello', fields: ['version 1.2', 'client random', 'cipher suites', 'SNI'], protection: 'plain', newFlight: true, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: 'The client lists the protocol versions and cipher suites it supports, sends 32 random bytes and names the host it wants (SNI) so one IP address can serve many certificates. Everything is in plaintext.' },
  { from: 'server', to: 'client', name: 'ServerHello', fields: ['chosen suite', 'server random'], protection: 'plain', newFlight: true, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: 'The server picks one cipher suite, for example ECDHE-RSA-AES128-GCM-SHA256, and sends its own random bytes.' },
  { from: 'server', to: 'client', name: 'Certificate', fields: ['certificate chain'], protection: 'plain', newFlight: false, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: 'The server sends its certificate chain. In TLS 1.2 this travels in plaintext, so anyone on the path can see which certificate was used.' },
  { from: 'server', to: 'client', name: 'ServerKeyExchange', fields: ['ECDHE public key', 'signature'], protection: 'plain', newFlight: false, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: "The server's ephemeral Diffie-Hellman public key, signed with the certificate's private key. The signature proves the key came from the certificate owner." },
  { from: 'server', to: 'client', name: 'ServerHelloDone', fields: [], protection: 'plain', newFlight: false, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: 'End of the server flight. One round trip has passed and no keys exist yet.' },
  { from: 'client', to: 'client', name: 'Verify chain, derive keys', fields: [], protection: 'plain', newFlight: false, local: true, client: 'application', server: 'none', serverAuthenticated: true, clientCanSend: false, explain: 'The client checks the chain up to a trusted root, the hostname and the expiry, verifies the signature on the key exchange, then combines its own ephemeral key with the server\'s to compute the shared pre-master secret and the session keys.' },
  { from: 'client', to: 'server', name: 'ClientKeyExchange', fields: ['ECDHE public key'], protection: 'plain', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: false, explain: "The client's ephemeral public key. With it, the server computes the same shared secret. An eavesdropper sees both public keys but cannot compute the secret." },
  { from: 'client', to: 'server', name: 'ChangeCipherSpec', fields: [], protection: 'plain', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: false, explain: '"Everything I send from now on is encrypted with the new keys."' },
  { from: 'client', to: 'server', name: 'Finished', fields: ['MAC of the transcript'], protection: 'application', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: false, explain: 'A MAC over every handshake message so far. If an attacker had tampered with the plaintext negotiation (for example to force a weak suite), the MACs would not match.' },
  { from: 'server', to: 'client', name: 'ChangeCipherSpec', fields: [], protection: 'plain', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: false, explain: 'The server switches to the negotiated keys too.' },
  { from: 'server', to: 'client', name: 'Finished', fields: ['MAC of the transcript'], protection: 'application', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'The server proves it saw the same transcript. Two full round trips have passed before the first request can be sent.' },
  { from: 'client', to: 'server', name: 'Application data', fields: ['HTTP request'], protection: 'application', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'The request finally leaves. TLS 1.2 costs 2 RTT on top of the TCP handshake (1 RTT).' },
];

const tls13: TlsStep[] = [
  { from: 'client', to: 'server', name: 'ClientHello', fields: ['supported_versions', 'key_share', 'signature_algorithms', 'SNI'], protection: 'plain', newFlight: true, client: 'none', server: 'none', serverAuthenticated: false, clientCanSend: false, explain: 'TLS 1.3 guesses the key-exchange group (usually X25519) and sends its ephemeral public key immediately in key_share. Only forward-secret (ephemeral) key exchange and AEAD ciphers remain, so there is much less to negotiate.' },
  { from: 'server', to: 'client', name: 'ServerHello', fields: ['key_share', 'supported_versions'], protection: 'plain', newFlight: true, client: 'handshake', server: 'handshake', serverAuthenticated: false, clientCanSend: false, explain: "The server answers with its own key share. Both sides now compute the shared secret and derive handshake keys. Everything after this message is encrypted." },
  { from: 'server', to: 'client', name: 'EncryptedExtensions', fields: ['ALPN (h2)'], protection: 'handshake', newFlight: false, client: 'handshake', server: 'handshake', serverAuthenticated: false, clientCanSend: false, explain: 'Negotiated extensions such as ALPN (which application protocol, e.g. HTTP/2) are now hidden from observers.' },
  { from: 'server', to: 'client', name: 'Certificate', fields: ['certificate chain'], protection: 'handshake', newFlight: false, client: 'handshake', server: 'handshake', serverAuthenticated: false, clientCanSend: false, explain: 'The certificate chain is encrypted in TLS 1.3, so a passive observer cannot see which certificate the server used (the SNI in ClientHello is still visible).' },
  { from: 'server', to: 'client', name: 'CertificateVerify', fields: ['signature over transcript'], protection: 'handshake', newFlight: false, client: 'handshake', server: 'handshake', serverAuthenticated: false, clientCanSend: false, explain: 'A signature with the certificate private key over the whole transcript. It proves the server owns the certificate and that nobody changed the handshake.' },
  { from: 'server', to: 'client', name: 'Finished', fields: ['MAC of the transcript'], protection: 'handshake', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'After verifying the chain, the hostname and the signature, the client trusts the server and derives application keys. It can send its request right after its own Finished: 1 RTT in total.' },
  { from: 'client', to: 'server', name: 'Finished', fields: ['MAC of the transcript'], protection: 'handshake', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'The client confirms the transcript. It sends this together with the first application data.' },
  { from: 'client', to: 'server', name: 'Application data', fields: ['HTTP request'], protection: 'application', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'The request is on its way after one round trip, half the cost of TLS 1.2.' },
  { from: 'server', to: 'client', name: 'NewSessionTicket', fields: ['PSK identity', 'max_early_data'], protection: 'application', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'After the handshake the server may hand out a ticket. Next time the client can resume with this pre-shared key and even send 0-RTT data.' },
];

const tls13Zero: TlsStep[] = [
  { from: 'client', to: 'server', name: 'ClientHello', fields: ['pre_shared_key', 'early_data', 'key_share'], protection: 'plain', newFlight: true, client: 'handshake', server: 'none', serverAuthenticated: true, clientCanSend: true, explain: 'Resuming with a ticket from a previous connection. The client already shares a secret (the PSK) with this server, so it derives early-data keys before hearing anything back.' },
  { from: 'client', to: 'server', name: 'Early data', fields: ['GET /feed'], protection: 'early', newFlight: false, client: 'handshake', server: 'none', serverAuthenticated: true, clientCanSend: true, explain: 'The request travels in the very first flight: zero round trips of TLS overhead. Caveat: an attacker can record and replay early data, so servers must only accept it for idempotent requests (a GET, never a payment).' },
  { from: 'server', to: 'client', name: 'ServerHello', fields: ['pre_shared_key', 'key_share'], protection: 'plain', newFlight: true, client: 'handshake', server: 'handshake', serverAuthenticated: true, clientCanSend: true, explain: 'The server accepts the PSK. A fresh key share is still exchanged so the session keys are forward secret.' },
  { from: 'server', to: 'client', name: 'EncryptedExtensions', fields: ['early_data accepted'], protection: 'handshake', newFlight: false, client: 'handshake', server: 'handshake', serverAuthenticated: true, clientCanSend: true, explain: 'The server signals that it accepted the early data. No Certificate is needed: the PSK already authenticates the server.' },
  { from: 'server', to: 'client', name: 'Finished', fields: ['MAC of the transcript'], protection: 'handshake', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'Handshake keys give way to application keys.' },
  { from: 'client', to: 'server', name: 'EndOfEarlyData', fields: [], protection: 'early', newFlight: true, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'Marks the end of the replayable early data.' },
  { from: 'client', to: 'server', name: 'Finished', fields: ['MAC of the transcript'], protection: 'handshake', newFlight: false, client: 'application', server: 'application', serverAuthenticated: true, clientCanSend: true, explain: 'Handshake complete. Later requests use ordinary application keys.' },
];

export function tlsSteps(mode: TlsMode): TlsStep[] {
  return mode === 'tls12' ? tls12 : mode === 'tls13' ? tls13 : tls13Zero;
}

/** Round trips the client waits before its first request can be sent (TLS only, not TCP). */
export function roundTripsBeforeData(mode: TlsMode): number {
  return mode === 'tls12' ? 2 : mode === 'tls13' ? 1 : 0;
}

/** Number of completed half-trips (direction changes) up to and including step `i`. */
export function flightsSoFar(steps: TlsStep[], i: number): number {
  return steps.slice(0, i + 1).filter((s) => s.newFlight).length;
}
