import { describe, it, expect } from 'vitest';
import {
  createWebhookSignatureHeader,
  verifyWebhookSignature,
  constantTimeEqual,
} from '@/lib/webhookSignature';

describe('Webhook & Event Signature Verifier (webhookSignature)', () => {
  const secret = 'whsec_localflow_test_signing_secret_2026';
  const payload = JSON.stringify({ event: 'payment.succeeded', invoiceId: 'inv-101', amount: 5000 });

  it('verifies a validly signed webhook payload within replay tolerance', async () => {
    const now = 1765880000;
    const header = await createWebhookSignatureHeader(payload, secret, now);

    const result = await verifyWebhookSignature(payload, header, secret, {
      nowSeconds: now + 30,
      toleranceSeconds: 300,
    });

    expect(result.valid).toBe(true);
    expect(result.timestamp).toBe(now);
  });

  it('rejects tampered payloads or wrong signing secrets', async () => {
    const now = 1765880000;
    const header = await createWebhookSignatureHeader(payload, secret, now);

    const tamperedResult = await verifyWebhookSignature(
      payload.replace('5000', '99999'),
      header,
      secret,
      { nowSeconds: now }
    );
    expect(tamperedResult.valid).toBe(false);
    expect(tamperedResult.reason).toContain('mismatch');

    const wrongSecretResult = await verifyWebhookSignature(payload, header, 'wrong_secret', {
      nowSeconds: now,
    });
    expect(wrongSecretResult.valid).toBe(false);
  });

  it('rejects stale timestamps outside the replay tolerance window', async () => {
    const signedAt = 1765880000;
    const header = await createWebhookSignatureHeader(payload, secret, signedAt);

    const replayResult = await verifyWebhookSignature(payload, header, secret, {
      nowSeconds: signedAt + 600, // 10 minutes later (> 5 min window)
      toleranceSeconds: 300,
    });

    expect(replayResult.valid).toBe(false);
    expect(replayResult.reason).toContain('outside tolerance window');
  });

  it('performs constant-time string equality checks accurately', () => {
    expect(constantTimeEqual('abcdef', 'abcdef')).toBe(true);
    expect(constantTimeEqual('abcdef', 'abcdeg')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
