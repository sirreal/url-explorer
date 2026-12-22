const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function read(name) {
  return fs.readFileSync(path.join(__dirname, '..', 'site', name), 'utf8');
}
const { URLParser, cases } = Function(read('parser.js') + '\n' + read('cases.js') + '\nreturn {URLParser,cases};')();
const { inspect } = URLParser;

test('the standalone scripts include the published notices', () => {
  assert.ok(read('parser.js').includes(read('licenses.txt')));
  assert.ok(read('cases.js').includes(read('wpt-license.txt')));
});

test('the offline parser matches all WPT URL data, with and without the observer', () => {
  assert.equal(cases.length, 893);
  for (const [i, entry] of cases.entries()) {
    const { input, base, failure } = entry;
    const traced = inspect(input, base || '');
    const fast = inspect(input, base || '', false);
    const label = 'case ' + (i + 1) + ' ' + JSON.stringify(input);
    assert.deepEqual(traced.fields, fast.fields, label);
    assert.deepEqual(traced.errors, fast.errors, label);
    assert.equal(!traced.fields, Boolean(failure), label);
    if (!traced.limited) {
      const last = traced.steps.at(-1);
      assert.equal(last.failed, Boolean(failure), label);
      if (!failure) assert.deepEqual(last.url, traced.record, label);
      assert.deepEqual(traced.steps.flatMap(s => s.issues), traced.errors, label);
    }
    for (const [k,v] of Object.entries(traced.fields || {})) {
      if (k in entry) assert.equal(v, entry[k], label + ' ' + k);
    }
  }
});

test('validation errors do not imply failure', () => {
  const result = inspect('https://EXAMPLE.org:443/a/../b?x=one two');
  assert.equal(result.fields.href, 'https://example.org/b?x=one%20two');
  assert.deepEqual(result.errors, ['invalid-URL-unit']);
  assert.equal(result.steps.find(s => s.issues.length).state, 'query');
  assert.equal(result.steps[0].buffer, 'h');
  assert.deepEqual(result.steps.find(s => s.url.path.length).url.path, ['a']);
});

test('a relative URL uses the base record and reports invalid bases', () => {
  const parsed = inspect('../test?x', 'https://example.org/hi/name');
  assert.equal(parsed.fields.href, 'https://example.org/test?x');
  const bad = inspect('https://example.org/', 'invalid');
  assert.equal(bad.invalidBase, true);
  assert.equal(bad.fields, null);
  assert.equal(bad.source, 'invalid');
});

test('path and source are code point based, controls are preprocessed', () => {
  const result = inspect(' https://example.org/🫠\r\n?');
  assert.equal(result.source, 'https://example.org/🫠?');
  assert.equal(result.steps.at(-1).pointer, [...result.source].length);
  assert.equal(result.fields.pathname, '/%F0%9F%AB%A0');
  assert.equal(result.record.query, '');
});

test('the trace limit does not truncate the parsed URL', () => {
  for (const size of [3000, 5000]) {
    const input = 'https://example.org/' + 'a'.repeat(size);
    const result = inspect(input);
    assert.equal(result.limited, true);
    assert.equal(result.fields.href, input);
    assert.ok(result.steps.length <= 2048);
  }
});
