import assert from 'node:assert/strict';
const fullSHA = /^[a-f0-9]{40}$/;
export function buildRevision(env) {
  const raw = env.CF_PAGES_COMMIT_SHA || env.GITHUB_SHA || null;
  if (raw !== null) assert.match(raw, fullSHA, 'Expected an exact 40-character build commit');
  return { schema: 1, commit: raw };
}
export async function requirePreviewRevision(response, expected) {
  assert.match(expected, fullSHA, 'Expected an exact 40-character Git commit');
  assert.equal(response.status, 200, 'Missing deployed revision file');
  assert.match(response.headers.get('content-type') || '', /^application\/json\b/i, 'Deployed revision is not JSON');
  const actual = await response.json();
  assert.deepEqual(actual, { schema: 1, commit: expected }, 'Preview has not reached the expected commit');
}
