import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contestInviteUrl, contestPhase, taipeiDateTime, contestDateRange } from './contestInvite.js';

const C = { status: 'approved', startsAt: '2026-10-20T00:00:00Z', endsAt: '2026-10-31T15:59:59Z' };

test('invite link: id, the inviter code when valid, the language when not zh', () => {
  assert.equal(contestInviteUrl({ id: 'rc_abcdef1234', ref: 'ABCDEFGHJK' }), 'https://www.verserain.com/cc?id=rc_abcdef1234&ref=ABCDEFGHJK');
  assert.equal(contestInviteUrl({ id: 'rc_abcdef1234', ref: 'bad!', lang: 'en' }), 'https://www.verserain.com/cc?id=rc_abcdef1234&lang=en');
});

test('phase: starts in N days, N days left, ended (or closed)', () => {
  assert.deepEqual(contestPhase(C, Date.parse('2026-10-18T00:00:00Z')), { phase: 'upcoming', days: 2 });
  assert.deepEqual(contestPhase(C, Date.parse('2026-10-30T16:00:00Z')), { phase: 'open', days: 1 });
  assert.deepEqual(contestPhase(C, Date.parse('2026-11-01T00:00:00Z')), { phase: 'ended', days: 0 });
  assert.equal(contestPhase({ ...C, status: 'closed' }, Date.parse('2026-10-25T00:00:00Z')).phase, 'ended');
});

test('dates shown in Taipei time', () => {
  assert.equal(taipeiDateTime('2026-10-20T00:00:00Z'), '2026/10/20 08:00');
  assert.equal(contestDateRange(C), '2026/10/20 08:00 ～ 2026/10/31 23:59');
});
