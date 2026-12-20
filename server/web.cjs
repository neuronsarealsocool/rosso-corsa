// Assemble a lightweight game shell and separate, cacheable browser assets for Sites.
const fs=require('fs'),path=require('path'),esbuild=require('esbuild')
const root=path.resolve(process.argv[2]||'sites/rosso-corsa')
const file=name=>path.join(root,name)
const version=require('../package.json').version
const asset=name=>'/racing-'+version+'/'+name
fs.mkdirSync(file('public/racing-'+version),{recursive:true})
fs.mkdirSync(file('app/api/standings'),{recursive:true})
for(const img of ['cover.png','lake.png'])fs.copyFileSync(img,file('public'+asset(img)))
const fonts=['barlow-latin-600-normal','barlow-condensed-latin-900-italic']
for(const font of fonts)fs.copyFileSync('node_modules/@fontsource/'+font.split('-latin')[0]+'/files/'+font+'.woff2',file('public'+asset(font+'.woff2')))
esbuild.buildSync({entryPoints:['main.js'],bundle:true,minify:true,target:'es2021',define:{__LAKE__:JSON.stringify(asset('lake.png'))},outfile:file('public'+asset('race.js'))})
const html=fs.readFileSync('shell.html','utf8').replace('$BARLOW',asset(fonts[0]+'.woff2')).replace('$RACE',asset(fonts[1]+'.woff2')).replace('$COVER',asset('cover.png')).replace('<script>$BUNDLE</script>','<script src="'+asset('race.js')+'"></script>')
fs.writeFileSync(file('app/route.ts'),`export const dynamic='force-dynamic'
export function GET(){return new Response(${JSON.stringify(html)},{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'}})}
`)
fs.copyFileSync('server/route.ts',file('app/api/standings/route.ts'))
fs.copyFileSync('server/schema.ts',file('db/schema.ts'))
const credits=['three/LICENSE','@fontsource/barlow/LICENSE','@fontsource/barlow-condensed/LICENSE'].map(n=>fs.readFileSync('node_modules/'+n,'utf8')).join('\n')
fs.writeFileSync(file('public'+asset('licenses.txt')),credits)
