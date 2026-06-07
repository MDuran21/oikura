import {build} from "esbuild"
import {execSync} from "child_process"

await build({
    entryPoints: ['src/lambda.ts'],
    bundle: true,
    outfile: 'dist/lambda.js',
    platform: 'node',
    target: 'node22',
    format: 'esm',
    minify: true,
    external: ['kysely', '@better-auth/kysely-adapter'],
  })

console.log('✅ Bundle generado')

execSync('powershell Compress-Archive -Path dist/lambda.js -DestinationPath dist/lambda.zip -Force')
  
console.log('✅ ZIP generado en dist/lambda.zip')