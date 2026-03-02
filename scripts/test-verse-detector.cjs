const fs = require('fs');
const path = require('path');
const ts = require('typescript');

function loadDetector() {
  const filePath = path.join(__dirname, '..', 'src', 'utils', 'verseDetector.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;

  const module = { exports: {} };
  const fn = new Function('module', 'exports', 'require', transpiled);
  fn(module, module.exports, (reqPath) => {
    if (reqPath === '../types') return {};
    throw new Error(`Unsupported import in test harness: ${reqPath}`);
  });
  return module.exports;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function run() {
  const { detectVerses } = loadDetector();

  const a = detectVerses('Today we read Matt 7:7 and John 3:16.');
  assert(a.length === 2, 'Expected two verses in basic sentence');
  assert(a[0].fullReference === 'Matthew 7:7', 'Expected Matthew normalization');

  const b = detectVerses('Love passage 1 Cor 13:4-7 is key.');
  assert(b.length === 1, 'Expected range detection');
  assert(b[0].fullReference === '1 Corinthians 13:4-7', 'Expected Corinthians range normalization');

  const c = detectVerses('Try compact form 1 Jn 4:8 and Rev 21:4');
  assert(c.length === 2, 'Expected compact no-space abbreviations');

  console.log('verse-detector smoke tests passed');
}

run();
