# URL Explorer

Open [site/index.html](site/index.html) in a current browser. No installation, server or network is required. The page never visits the input URL.

Enter a URL and optionally a base. The table compares the browser’s URL object with [jsdom’s whatwg-url](https://github.com/jsdom/whatwg-url) implementation of the [URL Standard](https://url.spec.whatwg.org/). An empty string appears as ∅. A dash means the field is unavailable. The validation messages and trace come from whatwg-url. A URL with a validation error can still parse.

- **Parser trace** starts at the last available step. Choose a state or use the slider or arrow buttons. Each dispatch shows the input code point, state transition, buffer and resulting URL record. The offset counts code points after preprocessing. Some steps consume more than one character, and the parser sometimes moves backwards. Preprocessing issues appear at the first step. IPv4 and IPv6 hosts use the parser’s internal number and array representations.
- **JSON escapes** lets you enter controls like `\r`, `\t` and `\u0000`. Omit the surrounding quotes. In plain mode the browser’s text area normalizes line endings.
- **Components** lets you select a setter by name and inspect a decoded value. Apply replaces the input with the browser’s serialization of the modified absolute URL and clears the base. A setter can ignore an invalid value.
- **Search parameters** shows ordered form-decoded pairs, including duplicates. Try the Normalize sample and select Use form encoding to see how spaces and tildes change.
- **Copy link** encodes the URL, base and trace step in the fragment, including any credentials. Share only non-sensitive input. Links to local files depend on the location of the checkout. To use a link on another installation, copy its fragment onto that page’s URL.

The combined input limit is 32,768 UTF-16 code units. To bound memory, the trace includes at most 2,048 steps and is disabled for preprocessed input longer than 4,096 UTF-16 code units. The parsers still process the entire input within the combined limit.

## Test cases

Web platform tests compares both implementations with 893 cases from [urltestdata.json](https://github.com/web-platform-tests/wpt/blob/d9ce49d5f62eb3e3532833b0590ce7d27763556a/url/resources/urltestdata.json). Case numbers count objects from one, skipping comments. This compares parse success and the listed URL fields when the fixture supplies an expected value. It does not run the full WPT suite, setter tests or browser navigation. Differences can reflect platform choices such as file origins.

[site/cases.js](site/cases.js) contains the fixture objects in order and [the WPT license](site/wpt-license.txt). [site/parser.js](site/parser.js) includes the [bundled library licenses](site/licenses.txt).

## Layout

- `site/` holds the published files. `sf.jsonc` tells Spacefast to publish only this folder, with no build or install step.
- `tests/` holds the unit tests.
- `tools/parser/` builds the committed parser bundle and license file. It is not part of the deploy.

## Tests

Run `node --test` from the repository root with Node 24 to check the committed offline bundle. No dependencies are needed to run these tests. GitHub Actions runs them on every push to `main` and every pull request.

## Rebuilding the parser

```sh
cd tools/parser && npm ci && npm run build
```

The build instruments the state dispatch in whatwg-url and bundles [parser.cjs](tools/parser/parser.cjs) as a classic script so it can load directly from disk. It writes `site/parser.js` and `site/licenses.txt`. Review the instrumentation when changing parser versions.
