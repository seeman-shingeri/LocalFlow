/**
 * LocalFlow AI — Webhook & Event Signature Verifier
 *
 * Implements Stripe-style signed webhook verification (`t=<unix>,v1=<hmac_sha256_hex>`)
 * with replay-attack timestamp tolerance windows and constant-time comparison.
 */

export interface SignatureVerificationResult {
  valid: boolean;
  reason?: string;
  timestamp?: number;
}

/**
 * Constant-time string comparison to prevent timing side-channel attacks.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

/**
 * Computes HMAC-SHA256 hex digest using WebCrypto SubtleCrypto.
 */
export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = encoder.encode(secret);
  const msgData = encoder.encode(message);

  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await globalThis.crypto.subtle.sign('HMAC', cryptoKey, msgData);
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generates a signed webhook header string (`t=<unix_sec>,v1=<hex>`).
 */
export async function createWebhookSignatureHeader(
  payload: string,
  secret: string,
  timestampSec: number = Math.floor(Date.now() / 1000)
): Promise<string> {
  const signedPayload = `${timestampSec}.${payload}`;
  const digest = await computeHmacSha256Hex(secret, signedPayload);
  return `t=${timestampSec},v1=${digest}`;
}

/**
 * Parses and verifies a webhook signature header against payload, secret, and replay window.
 */
export async function verifyWebhookSignature(
  payload: string,
  header: string,
  secret: string,
  options: {
    toleranceSeconds?: number;
    nowSeconds?: number;
  } = {}
): Promise<SignatureVerificationResult> {
  const { toleranceSeconds = 300, nowSeconds = Math.floor(Date.now() / 1000) } = options;

  if (!header || !secret) {
    return { valid: false, reason: 'Missing signature header or signing secret.' };
  }

  const parts = header.split(',').map((p) => p.trim());
  let timestamp: number | null = null;
  const signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split('=');
    if (k === 't' && v) {
      const parsed = parseInt(v, 10);
      if (!Number.isNaN(parsed)) timestamp = parsed;
    } else if (k === 'v1' && v) {
      signatures.push(v);
    }
  }

  if (timestamp === null || signatures.length === 0) {
    return { valid: false, reason: 'Malformed signature header; expected t=<unix>,v1=<hex>.' };
  }

  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return {
      valid: false,
      timestamp,
      reason: `Webhook timestamp outside tolerance window (${toleranceSeconds}s).`,
    };
  }

  const expected = await computeHmacSha256Hex(secret, `${timestamp}.${payload}`);
  const matched = signatures.some((sig) => constantTimeEqual(sig, expected));

  if (!matched) {
    return {
      valid: false,
      timestamp,
      reason: 'Webhook signature mismatch.',
    };
  }

  return { valid: true, timestamp };
}
