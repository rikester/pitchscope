#!/usr/bin/env node
/**
 * Mint a cryptographically signed PitchScope Pro license key (PSPRO-XXXXXX-XXXXXXXX).
 * Usage:
 *   $env:LICENSE_SIGNING_SECRET="your-secret"; node scripts/generate-license-key.mjs [count]
 */
import crypto from 'node:crypto';
import { computeLicenseSignature } from '../worker/audit-html.js';

const secret = process.env.LICENSE_SIGNING_SECRET;
if (!secret) {
  console.error('Error: Set LICENSE_SIGNING_SECRET environment variable first.');
  console.error('Match the secret stored via: npx --yes wrangler secret put LICENSE_SIGNING_SECRET');
  process.exit(1);
}

const count = Math.max(1, Math.min(50, Number(process.argv[2] || 1)));
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(len = 6) {
  const bytes = crypto.randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

for (let i = 0; i < count; i += 1) {
  const seg = randomSegment(6);
  const sig = await computeLicenseSignature(seg, secret);
  console.log(`PSPRO-${seg}-${sig}`);
}
