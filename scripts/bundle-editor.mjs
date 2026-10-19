import { build } from 'esbuild';
import { writeFileSync, readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

async function bundleEditor() {
  const result = await build({
    entryPoints: [resolve(projectRoot, 'src/editor/tiptap-entry.js')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: ['es2020'],
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  const bundleCode = result.outputFiles[0].text;
  const outputPath = resolve(projectRoot, 'src/editor/tiptap-bundle.ts');

  // Write as a TS file exporting the bundle string
  const tsContent = `// AUTO-GENERATED — do not edit manually.\n// Run: node scripts/bundle-editor.mjs\nexport const TIPTAP_BUNDLE = ${JSON.stringify(bundleCode)};\n`;
  writeFileSync(outputPath, tsContent, 'utf-8');

  const sizeKb = Math.round(bundleCode.length / 1024);
  console.log(`Bundle generated: src/editor/tiptap-bundle.ts (${sizeKb} KB)`);
}

bundleEditor().catch((err) => {
  console.error('Bundle failed:', err);
  process.exit(1);
});
