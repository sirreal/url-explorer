'use strict';

const $ = id => document.getElementById(id);
const fields = ['href', 'origin', 'protocol', 'username', 'password', 'host', 'hostname', 'port', 'pathname', 'search', 'hash'];
const samples = [
  ['Normalize', 'https://EXAMPLE.org:443/a/../b?x=one two&x=~#top'],
  ['Relative', '../images/icon.svg', 'https://example.org/blog/2026/article/'],
  ['Unicode', 'https://例え.テスト/café?q=☕+tea'],
  ['IPv4', 'http://0x7f.1/'],
  ['IPv6', 'https://[2001:0db8::0001]:443/a'],
  ['File', 'file:///C|/notes/../index.html'],
  ['Opaque', 'mailto:hello@example.org?subject=Hi there'],
  ['Failure', 'https://example.org:70000/']
];

let native, parsed, selected, current, suite;
const escaped = value => JSON.stringify(value).slice(1,-1);
function element(tag, text, style = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = style;
  return node;
}
function button(text, action, style) {
  const node = element('button', text, style);
  node.onclick = action;
  return node;
}
function table(target, headings) {
  const root = document.createElement('table');
  if (headings) {
    const header = root.createTHead().insertRow();
    for (const title of headings) header.append(element('th', title));
  }
  const body = root.createTBody();
  target.replaceChildren(root);
  return (key, values, mismatch = false) => {
    const row = body.insertRow();
    const header = element('th', key);
    if (target === $('components') && native && fields.includes(key) && key !== 'origin') {
      header.replaceChildren(button(key, () => {
        $('property').value = key;
        showValue();
        $('value').focus();
        $('value').select();
      }, 'component'));
    }
    row.append(header);
    if (mismatch) row.className = 'mismatch';
    for (const v of values) {
      const value = v === undefined ? '—' : v === '' ? '∅' : v;
      row.append(element('td', value, v === '' || v === undefined ? 'empty' : ''));
    }
  };
}

function browser(input, base) {
  try { return new URL(input, base || undefined); } catch { return null; }
}
function decode(text) {
  try { return decodeURIComponent(text); } catch { return 'Cannot decode as UTF-8'; }
}
function showValue() {
  if (!native) return;
  const key = $('property').value;
  const value = native[key];
  $('value').value = value;
  let display = 'Percent-decoded · ' + JSON.stringify(decode(value));
  if (key === 'hostname' && /(^|\.)xn--/i.test(value)) {
    const {domain, error} = URLParser.toUnicode(value);
    display = error ? 'Invalid domain' : 'Unicode · ' + domain;
  }
  $('decoded').textContent = display;
  $('edited').textContent = '';
}

function showComponents() {
  const test = cases[selected];
  const headings = ['', 'Browser', 'whatwg-url'];
  if (test) headings.push('WPT ' + (selected + 1));
  const row = table($('components'), headings);
  const reference = parsed.fields;
  let mismatches = 0;
  function compare(key, first, second, expected) {
    const values = [first, second];
    if (test) values.push(expected);
    const different = first !== second || (expected !== undefined && first !== expected);
    if (different) mismatches++;
    row(key, values, different);
  }
  const status = ok => ok ? 'Success' : 'Failure';
  compare('Parse', status(native), status(reference), test ? status(!test.failure) : undefined);
  for (const key of fields) compare(key, native?.[key], reference?.[key], test?.[key]);
  $('comparison').className = mismatches ? 'warn' : 'good';
  $('comparison').textContent = mismatches ? mismatches + ' differing rows' : 'All rows match';
  $('editor').hidden = !native;
  $('use').disabled = !native;
  $('params').hidden = !native;
  if (!native) return;
  showValue();
  const pairs = table($('pairs'), ['Name', 'Value']);
  for (const [key, value] of native.searchParams) pairs(key, [value]);
  if (!native.searchParams.size) $('pairs').replaceChildren(element('p', 'No parameters'));
  $('form').textContent = native.searchParams.toString() || '∅';
  $('reserialize').disabled = !native.searchParams.size;
}

function move(index) {
  const steps = parsed.steps;
  index = Math.max(0, Math.min(steps.length - 1, index));
  const step = steps[index];
  $('position').textContent = 'Step ' + (index + 1) + ' of ' + steps.length;
  $('step').value = index;
  $('previous').disabled = index === 0;
  $('next').disabled = index === steps.length - 1;
  const chars = Array.from(parsed.source);
  const c = chars[step.pointer];
  const label = c === undefined ? 'EOF' : c === ' ' ? '␠' : escaped(c);
  $('source').replaceChildren(escaped(chars.slice(0,step.pointer).join('')),
    element('mark', label), escaped(chars.slice(step.pointer + 1).join('')));
  const to = step.failed ? 'failure' : index === steps.length - 1 && !parsed.limited ? 'done' : step.next;
  $('transition').textContent = step.state + ' → ' + to;
  const point = c === undefined ? 'End of input' : 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
  $('detail').textContent = 'Offset ' + step.pointer + ' · ' + point + '\nBuffer ' + JSON.stringify(step.buffer);
  if (step.issues.length) $('detail').append(element('p', step.issues.join(', '), 'warn'));
  const row = table($('record'));
  for (const [k, v] of Object.entries(step.url)) row(k, [JSON.stringify(v)]);
  let active;
  for (const item of $('states').children) {
    if (Number(item.dataset.step) <= index) active = item;
    item.classList.remove('active');
  }
  active.classList.add('active');
}

function showTrace(start) {
  const steps = parsed.steps;
  const notes = [parsed.invalidBase ? 'whatwg-url · Invalid base URL' : 'whatwg-url · After each state runs'];
  if (parsed.source !== (parsed.invalidBase ? current.base : current.input)) notes.push('Whitespace removed during preprocessing.');
  if (parsed.limited) notes.push(steps.length ? 'Showing the first 2,048 steps.' : 'Trace disabled above 4,096 characters.');
  $('trace-note').textContent = notes.join(' ');
  $('position').textContent = '';
  $('stepper').hidden = !steps.length;
  if (!steps.length) return;
  $('step').max = steps.length - 1;
  $('states').replaceChildren();
  steps.forEach(({state}, i) => {
    if (steps[i-1]?.state === state) return;
    const node = button(state, () => move(i));
    node.dataset.step = i;
    $('states').append(node);
  });
  move(start ?? steps.length-1);
}

function render(start) {
  $('example').selectedIndex = 1 + samples.findIndex(([, input, base = '']) =>
    input === $('url').value && base === $('base').value);
  $('notice').textContent = '';
  $('share').disabled = true;
  $('results').hidden = true;
  current = null;
  function read(id) {
    const text = $(id).value;
    return $('escaped').checked ? JSON.parse('"' + text + '"') : text;
  }
  let input, base;
  try { input = read('url'); base = read('base'); } catch {
    $('notice').textContent = 'Invalid JSON escape. Escape quotes and line breaks, or turn off JSON escapes.';
    return;
  }
  if (input.length + base.length > 32768) {
    $('notice').textContent = 'Use at most 32,768 characters across both fields.';
    return;
  }
  native = browser(input, base);
  try { parsed = URLParser.inspect(input, base); } catch (error) {
    $('notice').textContent = 'Parser error: ' + error.message;
    return;
  }
  current = { input, base };
  $('results').hidden = false;
  $('share').disabled = false;
  $('serialized').textContent = native?.href ?? 'Cannot parse this URL' + (base && !browser(base) ? ' (invalid base)' : '');
  const messages = [];
  for (const [part, errors] of [['Base', parsed.baseErrors], [parsed.invalidBase ? 'Base' : 'URL', parsed.errors]]) {
    if (errors.length) messages.push(part + ' · ' + [...new Set(errors)].join(', '));
  }
  $('errors').textContent = messages.length ? 'whatwg-url validation · ' + messages.join(' / ') : '';
  showComponents();
  showTrace(start);
}

function load(input, base = '', index, start, useEscapes = /[\x00-\x1f\x7f]/.test(input + base)) {
  $('escaped').checked = useEscapes;
  $('url').value = useEscapes ? escaped(input) : input;
  $('base').value = useEscapes ? escaped(base) : base;
  selected = index;
  render(start);
}

function runTests() {
  if (!suite) {
    function agrees(test, value) {
      if (test.failure) return !value;
      return value && fields.every(k => !(k in test) || test[k] === value[k]);
    }
    suite = cases.map(({ input, base }, i) => {
      const failures = [];
      if (!agrees(cases[i], browser(input, base))) failures.push('Browser');
      if (!agrees(cases[i], URLParser.inspect(input, base || '', false).fields)) failures.push('whatwg-url');
      return failures;
    });
    $('stats').textContent = cases.length + ' cases · ' + suite.filter(f => f.length).length + ' with mismatches';
  }
  filterCases();
  $('suite').showModal();
}
function filterCases() {
  const q = $('filter').value.toLowerCase();
  $('library').replaceChildren();
  cases.forEach(({input, base}, i) => {
    const failures = suite[i];
    if ($('failed').checked && !failures.length) return;
    const label = (i+1) + '   ' + JSON.stringify(input) + (base ? '  ←  ' + JSON.stringify(base) : '');
    if (!label.toLowerCase().includes(q)) return;
    const detail = failures.length ? '  ·  ' + failures.join(', ') + ' mismatch' : '';
    $('library').append(button(label + detail, () => {
      $('suite').close();
      load(input, base || '', i);
    }, detail ? 'warn' : ''));
  });
  if (!$('library').childElementCount) $('library').append(element('p','No matching cases'));
  $('library').scrollTop = 0;
}

function restore() {
  try {
    const data = JSON.parse(decodeURIComponent(location.hash.slice(1)));
    if (typeof data.input === 'string' && typeof data.base === 'string') {
      const test = cases[data.test];
      const index = Number.isInteger(data.test) && test?.input === data.input && (test.base || '') === data.base ? data.test : undefined;
      load(data.input, data.base, index, Number.isInteger(data.step) ? data.step : 0);
      return;
    }
  } catch { /* Unknown fragments open the default example. */ }
  load(samples[0][1]);
}

$('share').onclick = async () => {
  if (!current) return;
  const data = { ...current, step: Number($('step').value), test: selected };
  const link = location.href.split('#')[0] + '#' + encodeURIComponent(JSON.stringify(data));
  try {
    await navigator.clipboard.writeText(link);
    $('notice').textContent = 'Copied a link containing the URL and base.';
  } catch {
    $('link').value = link;
    $('manual').showModal();
    $('link').select();
  }
};
for (const [label, input, base] of samples) {
  $('samples').append(button(label, () => load(input, base)));
  $('example').add(new Option(label));
}
$('example').onchange = () => {
  const [, input, base] = samples[$('example').selectedIndex - 1];
  load(input, base);
};
for (const name of fields.filter(k => k !== 'origin')) $('property').append(new Option(name, name));
$('property').value = 'hostname';
$('property').onchange = showValue;
$('apply').onclick = () => {
  const key = $('property').value;
  const previous = native.href;
  try { native[key] = $('value').value; } catch {
    $('edited').textContent = 'The browser rejected this value.';
    return;
  }
  if (native.href === previous) {
    $('edited').textContent = 'The setter left the URL unchanged.';
    return;
  }
  load(native.href);
};
$('value').onkeydown = event => { if (event.key === 'Enter') $('apply').click(); };
$('use').onclick = () => load(native.href);
$('reserialize').onclick = () => {
  native.search = native.searchParams.toString();
  load(native.href);
};
$('step').oninput = () => move(Number($('step').value));
$('previous').onclick = () => move(Number($('step').value)-1);
$('next').onclick = () => move(Number($('step').value)+1);
$('help').onclick = () => $('guide').showModal();
$('tests').onclick = runTests;
$('filter').oninput = filterCases;
$('failed').onchange = filterCases;
for (const close of document.querySelectorAll('[data-close]')) close.onclick = () => close.closest('dialog').close();
$('url').oninput = $('base').oninput = () => { selected = undefined; render(); };
$('escaped').onchange = () => {
  if (!current) { selected = undefined; render(); return; }
  if (!$('escaped').checked && /\r/.test(current.input + current.base)) {
    $('escaped').checked = true;
    $('notice').textContent = 'A text area normalizes carriage returns. Keep JSON escapes enabled to preserve them.';
    return;
  }
  load(current.input, current.base, selected, Number($('step').value), $('escaped').checked);
};
// Keep the shared example in the fragment when moving focus.
document.querySelector('a.skip').onclick = event => {
  event.preventDefault();
  $('main').focus();
};
window.onhashchange = restore;
restore();
