import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRevision, requirePreviewRevision } from '../scripts/preview-revision.mjs';
const current = '1'.repeat(40);
const previous = '2'.repeat(40);
test('Cloudflare build SHA takes precedence and local builds declare no commit', () => {
  assert.deepEqual(buildRevision({CF_PAGES_COMMIT_SHA:current,GITHUB_SHA:previous}),{schema:1,commit:current});
  assert.deepEqual(buildRevision({}),{schema:1,commit:null});
  assert.throws(()=>buildRevision({CF_PAGES_COMMIT_SHA:'1234'}),/40-character/);
});
test('online release check rejects stale commits and false-200 fallback HTML', async () => {
  const body=commit=>new Response(JSON.stringify({schema:1,commit}),{headers:{'Content-Type':'application/json'}});
  await requirePreviewRevision(body(current),current);
  await assert.rejects(requirePreviewRevision(body(previous),current),/expected commit/);
  await assert.rejects(requirePreviewRevision(new Response('<html>Home</html>',{headers:{'Content-Type':'text/html'}}),current),/not JSON/);
  await assert.rejects(requirePreviewRevision(new Response('missing',{status:404}),current),/Missing deployed/);
});
