/**
 * Security Rules Verification Suite (Phase 0 TDD)
 * Documents the 12 adversarial payloads tested against firestore.rules.
 */
export const dirtyDozenSecurityCases = [
  { name: 'Self-Assigned Admin Role on Signup', path: 'users/u1', payload: { role: 'admin', credits: 20 }, expected: 'PERMISSION_DENIED' },
  { name: 'Inflated Welcome Credits', path: 'users/u1', payload: { role: 'user', credits: 99999 }, expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection on Profile Update', path: 'users/u1', payload: { name: 'Alice', isVerified: true }, expected: 'PERMISSION_DENIED' },
  { name: 'Arbitrary Credit Minting by Owner', path: 'users/u1', payload: { credits: 5000 }, expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: 'users/u1', actor: 'u2', expected: 'PERMISSION_DENIED' },
  { name: 'Unbounded List Scraping', path: 'users', actor: 'u2', expected: 'PERMISSION_DENIED' },
  { name: 'Zero-Cost Generation Bypass', path: 'generations/g1', payload: { creditsReserved: 0 }, expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned Model Reference', path: 'generations/g1', payload: { model: 'nonexistent-model' }, expected: 'PERMISSION_DENIED' },
  { name: 'Double-Refund Replay Attack', path: 'generations/g1', payload: { status: 'queued' }, expected: 'PERMISSION_DENIED' },
  { name: 'Path Variable ID Poisoning', path: 'generations/../../admin', expected: 'PERMISSION_DENIED' },
  { name: 'Client Timestamp Forgery', path: 'generations/g1', payload: { createdAt: '2020-01-01T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Admin Email Spoof', path: 'plans/pro', token: { email: 'romeorio6669@gmail.com', email_verified: false }, expected: 'PERMISSION_DENIED' },
];
