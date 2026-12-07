'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const summarizer = require('../src/services/summarizer');
const app = require('../src/app');

const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '../samples/msc-summary-request.json'), 'utf8'));
let server;
let base;

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (url, body, headers = {}) =>
  fetch(base + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

async function getToken() {
  const res = await post('/api/auth/token', { username: 'Admin', password: 'Admin' });
  return (await res.json()).access_token;
}

test('API-1 issues a bearer token for Admin/Admin', async () => {
  const res = await post('/api/auth/token', { username: 'Admin', password: 'Admin' });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.token_type, 'Bearer');
  assert.ok(body.access_token);
  assert.equal(body.Ret_Code, 0);
  assert.equal(body.Ret_Error, '');
});

test('API-1 rejects wrong credentials', async () => {
  const res = await post('/api/auth/token', { username: 'Admin', password: 'nope' });
  const body = await res.json();
  assert.equal(res.status, 401);
  assert.equal(body.Ret_Code, 1001);
});

test('API-2 rejects a request without a token', async () => {
  const res = await post('/api/msc/summary', sample);
  const body = await res.json();
  assert.equal(res.status, 401);
  assert.equal(body.Ret_Code, 1002);
});

test('API-2 rejects an invalid token', async () => {
  const res = await post('/api/msc/summary', sample, { Authorization: 'Bearer abc.def.ghi' });
  assert.equal((await res.json()).Ret_Code, 1003);
});

test('API-2 validates the payload', async () => {
  const token = await getToken();
  const res = await post('/api/msc/summary', { MSC_ID: '1' }, { Authorization: `Bearer ${token}` });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.Ret_Code, 2001);
  assert.match(body.Ret_Error, /MSC_Title/);
});

test('API-2 returns the summary in the spec response shape', async (t) => {
  t.mock.method(summarizer, 'summarize', async () => 'A mocked summary.');
  const token = await getToken();
  const res = await post('/api/msc/summary', sample, { Authorization: `Bearer ${token}` });
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.deepEqual(body, { MSC_Summary: 'A mocked summary.', Ret_Code: 0, Ret_Error: '' });
});

test('API-2 maps AI failures to a nonzero Ret_Code', async (t) => {
  t.mock.method(summarizer, 'summarize', async () => {
    throw new summarizer.SummaryError(3002, 'AI service error: boom');
  });
  const token = await getToken();
  const res = await post('/api/msc/summary', sample, { Authorization: `Bearer ${token}` });
  const body = await res.json();
  assert.equal(res.status, 502);
  assert.deepEqual(body, { MSC_Summary: '', Ret_Code: 3002, Ret_Error: 'AI service error: boom' });
});
