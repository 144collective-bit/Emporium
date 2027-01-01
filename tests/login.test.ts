/*
 * The message a wallet signs to log in (src/scripts/net/auth.ts): to the letter of ERC-4361, or no wallet would check the
 * site it names by itself.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keccak_256 } from '@noble/hashes/sha3';
import { readFileSync } from 'node:fs';
import { checksummed, signInMessage } from '../src/scripts/net/auth';

// The standard's own four, and none of a capital's letters
const KNOWN = ['0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359', '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB', '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb', `0x${'1'.repeat(40)}`];

test("a wallet's address gets the capitals wallets check", () => {
  for (const a of KNOWN) for (const as of [a, a.toLowerCase(), `0x${a.slice(2).toUpperCase()}`]) assert.equal(checksummed(as, keccak_256), a);
});

test('the login message is the standard one, line by line, and only for the site that asked', () => {
  const at = Date.UTC(2027, 0, 1, 12);
  for (const origin of ['https://emporium-estate.144collective.workers.dev', 'http://localhost:4321']) {
    const m = signInMessage({ origin, address: KNOWN[0], chain: 369, nonce: 'a1b2c3d4e5f6a7b8c9d0e1f2', issued: new Date(at), expires: new Date(at + 600_000) });
    // (its grammar: a domain, the fixed words, an address, a line of plain letters between blank ones, then the fields in order)
    const date = '\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\.\\d{3}Z';
    const form = new RegExp(
      `^([a-z0-9.-]+(?::\\d+)?) wants you to sign in with your Ethereum account:\\n(0x[0-9a-fA-F]{40})\\n\\n([A-Za-z0-9 \\-._~:/?#\\[\\]@!$&'()*+,;=]+)\\n\\nURI: (\\S+)\\nVersion: 1\\nChain ID: (\\d+)\\nNonce: ([A-Za-z0-9]{8,})\\nIssued At: (${date})\\nExpiration Time: (${date})$`
    );
    const got = form.exec(m);
    assert.ok(got, m);
    assert.deepEqual([got[1], got[2], got[4], got[5]], [origin.replace(/^https?:\/\//, ''), KNOWN[0], origin, '369']);
    assert.match(got[3], /No transaction, no gas/);
    assert.equal(Date.parse(got[8]) - Date.parse(got[7]), 600_000);
  }
});

test('the card says what to expect of it, and what to look for', () => {
  const card = readFileSync('src/scripts/city3d/account-ui.ts', 'utf8');
  assert.match(card, /Ethereum account/);
  assert.match(card, /Only sign if it names \$\{esc\(location\.host\)/);
});
