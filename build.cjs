const fs=require('fs'),esbuild=require('esbuild')
const inline=(file,type)=>'data:'+type+';base64,'+fs.readFileSync(file).toString('base64')
const js=esbuild.buildSync({entryPoints:['main.js'],bundle:true,write:false,minify:true,target:'es2021',define:{__LAKE__:JSON.stringify(inline('lake.png','image/png'))}}).outputFiles[0].text
const font=name=>inline('node_modules/@fontsource/'+name.split('-latin')[0]+'/files/'+name+'.woff2','font/woff2')
const html=fs.readFileSync('shell.html','utf8').replace('$BARLOW',font('barlow-latin-600-normal')).replace('$RACE',font('barlow-condensed-latin-900-italic')).replaceAll('$COVER',inline('cover.png','image/png')).replace('$BUNDLE',()=>js.replace(/<\/script/gi,'<\\/script'))
const credits=['three/LICENSE','@fontsource/barlow/LICENSE','@fontsource/barlow-condensed/LICENSE'].map(n=>fs.readFileSync('node_modules/'+n,'utf8')).join('\n')
fs.writeFileSync('Rosso Corsa.html',html+'\n<!--\n'+credits+'\n-->')
