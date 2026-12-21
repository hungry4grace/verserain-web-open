// Run: node --test src/lib/partyApiOwner.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMySet, ownedByMyAccount, setMyOwnerId } from './partyApi.js';

test('a published set (ownerId, no email) is recognised as mine once my ownerId is known', () => {
  const pub = { id: 's', authorName: '別人改過的名字', ownerId: 'abcdef0123456789' };
  setMyOwnerId(null);
  assert.equal(ownedByMyAccount(pub, 'me@x.com'), false);
  setMyOwnerId('abcdef0123456789');
  assert.equal(ownedByMyAccount(pub, 'me@x.com'), true);
  assert.equal(isMySet(pub, '瑞爸', 'me@x.com'), true);
  // signed out: never mine by id
  assert.equal(ownedByMyAccount(pub, ''), false);
  // someone else's id
  assert.equal(ownedByMyAccount({ ...pub, ownerId: '0000000000000000' }, 'me@x.com'), false);
  setMyOwnerId(null);
});

test('my local copies still match by email', () => {
  assert.equal(ownedByMyAccount({ ownerEmail: 'Me@X.com' }, 'me@x.com'), true);
  assert.equal(ownedByMyAccount({ ownerEmail: 'you@x.com' }, 'me@x.com'), false);
});
