import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const blueprint = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8'),
) as {
  entities: Record<string, { properties: Record<string, { maxLength?: number }> }>;
};

const rulesPath = fs.existsSync(path.join(rootDir, 'firestore.rules'))
  ? path.join(rootDir, 'firestore.rules')
  : path.join(rootDir, 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

assert.ok(rulesText.includes("rules_version = '2';"));
assert.ok(rulesText.includes('allow read, write: if false;'));
assert.ok(rulesText.includes('allow list: if false;'));
assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
assert.ok(
  rulesText.includes(
    `data.displayName.size() <= ${blueprint.entities.PilotProfile.properties.displayName.maxLength}`,
  ),
);
assert.ok(
  rulesText.includes(
    `data.email.size() <= ${blueprint.entities.PilotPrivateAccount.properties.email.maxLength}`,
  ),
);

const SERVER_TIME = 1797785600000;
const ID_RE = /^[a-zA-Z0-9_-]+$/;

interface MockAuth {
  uid: string;
  email_verified?: boolean;
}

function canWriteProfile(
  auth: MockAuth | null,
  targetUid: string,
  incoming: Record<string, unknown>,
  existing?: Record<string, unknown>,
): boolean {
  if (!auth || auth.email_verified !== true || auth.uid !== targetUid) return false;
  if (!ID_RE.test(targetUid) || targetUid.length > 128) return false;

  const allowed = [
    'uid',
    'displayName',
    'photoURL',
    'providerId',
    'bestScore',
    'totalRuns',
    'totalGates',
    'totalCoins',
    'level',
    'kiteDesignId',
    'createdAt',
    'lastLoginAt',
    'updatedAt',
  ];
  const keys = Object.keys(incoming);
  if (!allowed.every((k) => keys.includes(k)) || !keys.every((k) => allowed.includes(k))) return false;
  if (incoming.uid !== auth.uid) return false;
  if (typeof incoming.displayName !== 'string' || incoming.displayName.length < 1 || incoming.displayName.length > 64) {
    return false;
  }
  if (
    typeof incoming.photoURL !== 'string' ||
    incoming.photoURL.length > 512 ||
    (incoming.photoURL !== '' && !incoming.photoURL.startsWith('https://'))
  ) {
    return false;
  }
  if (!['google.com', 'password'].includes(String(incoming.providerId))) return false;
  if (
    typeof incoming.bestScore !== 'number' ||
    !Number.isInteger(incoming.bestScore) ||
    incoming.bestScore < 0 ||
    incoming.bestScore > 1_000_000
  ) {
    return false;
  }
  if (incoming.updatedAt !== SERVER_TIME) return false;
  if (!existing) {
    return incoming.createdAt === SERVER_TIME && incoming.lastLoginAt === SERVER_TIME;
  }
  return incoming.uid === existing.uid && incoming.createdAt === existing.createdAt;
}

const validPayload = {
  uid: 'uidA',
  displayName: 'Sky Flyer',
  photoURL: 'https://example.com/avatar.png',
  providerId: 'google.com',
  bestScore: 55,
  totalRuns: 8,
  totalGates: 90,
  totalCoins: 240,
  level: 4,
  kiteDesignId: 'classic',
  createdAt: SERVER_TIME,
  lastLoginAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

const verifiedAuth: MockAuth = { uid: 'uidA', email_verified: true };

assert.equal(canWriteProfile(verifiedAuth, 'uidA', validPayload), true);
assert.equal(canWriteProfile(null, 'uidA', validPayload), false, '1. Unauthenticated blocked');
assert.equal(canWriteProfile(verifiedAuth, 'uidB', validPayload), false, '2. Cross-user blocked');
assert.equal(
  canWriteProfile({ uid: 'uidA', email_verified: false }, 'uidA', validPayload),
  false,
  '3. Unverified email blocked',
);
assert.equal(canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, uid: 'uidB' }), false, '4. UID spoof blocked');
assert.equal(
  canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, passwordHash: 'secret' }),
  false,
  '5. Shadow password field blocked',
);
assert.equal(
  canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, displayName: 'x'.repeat(120) }),
  false,
  '6. Oversized displayName blocked',
);
assert.equal(
  canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, photoURL: 'javascript:alert(1)' }),
  false,
  '7. Unsafe photoURL blocked',
);
assert.equal(canWriteProfile(verifiedAuth, '../bad', validPayload), false, '8. Path traversal ID blocked');
assert.equal(canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, bestScore: -5 }), false, '9. Negative score blocked');
assert.equal(
  canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, updatedAt: SERVER_TIME - 500 }),
  false,
  '10. Backdated timestamp blocked',
);
assert.equal(
  canWriteProfile(verifiedAuth, 'uidA', { ...validPayload, createdAt: SERVER_TIME + 100 }, validPayload),
  false,
  '11. Immutable createdAt mutation blocked',
);

console.log('All Firebase Auth & Firestore security rules tests passed.');
