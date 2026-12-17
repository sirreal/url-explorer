const parser = require('whatwg-url/lib/url-state-machine.js');
const { toUnicode } = require('tr46');

function components(url) {
  if (!url) return null;
  const hostname = url.host === null ? '' : parser.serializeHost(url.host);
  const port = url.port === null ? '' : String(url.port);
  return {
    href: parser.serializeURL(url),
    origin: parser.serializeURLOrigin(url),
    protocol: url.scheme + ':',
    username: url.username,
    password: url.password,
    host: hostname + (port ? ':' + port : ''),
    hostname, port,
    pathname: parser.serializePath(url),
    search: url.query ? '?' + url.query : '',
    hash: url.fragment ? '#' + url.fragment : ''
  };
}

function parse(input, base, trace = true) {
  const steps = [];
  const errors = [];
  let source = '';
  let limited = false;
  let seen = 0;
  if (trace) {
    parser.observer = (machine, state, pointer, failed) => {
      if (!steps.length && !limited) source = machine.input.map(n => String.fromCodePoint(n)).join('');
      // Bound the cost of storing an intermediate URL record for every step.
      if (steps.length >= 2048 || source.length > 4096) {
        limited = true;
        return;
      }
      const issues = machine.validationErrors.slice(seen);
      seen = machine.validationErrors.length;
      steps.push({
        state, pointer, next: machine.state, failed, issues,
        buffer: machine.buffer, url: { ...machine.url, path: machine.url.path.slice() }
      });
    };
  }
  let result;
  try {
    result = parser.parseURLWithValidationErrors(input.toWellFormed(), { baseURL: base });
  } finally {
    parser.observer = null;
  }
  errors.push(...result.validationErrors);
  return { record: result.url, fields: components(result.url), errors, steps, source, limited };
}

function inspect(input, base = '', trace = true) {
  const parent = base === '' ? null : parse(base, null, false);
  if (parent && !parent.record) return { ...parse(base, null, trace), invalidBase: true, baseErrors: [] };
  const result = parse(input, parent?.record, trace);
  return { ...result, baseErrors: parent?.errors || [] };
}

module.exports = { inspect, toUnicode, version: '17.3.0' };
