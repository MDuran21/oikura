import { build } from 'esbuild'
import { execSync } from 'child_process'

await build({
  entryPoints: ['src/lambda.ts'],
  bundle: true,
  outfile: 'dist/lambda.mjs',
  platform: 'node',
  target: 'node22',
  format: 'esm',
  minify: true,
  banner: {
    js: "import { createRequire } from 'module';const require = createRequire(import.meta.url);"
  }
})

console.log('✅ Bundle generado')

execSync(
  'powershell Compress-Archive -Path dist/lambda.mjs -DestinationPath dist/lambda.zip -Force'
)

console.log('✅ ZIP generado en dist/lambda.zip')
