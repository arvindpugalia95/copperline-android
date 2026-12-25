// Bundles the game, three.js and the fonts into one offline page.
import {build} from 'esbuild';import fs from 'fs';
if(fs.existsSync('src/parts'))for(const n of ['city','hero','foes','titan','army','wreck'])if(!fs.existsSync(`src/${n}.js`))fs.writeFileSync(`src/${n}.js`,fs.readdirSync('src/parts').filter(f=>f.startsWith(n+'.')).sort().map(f=>fs.readFileSync('src/parts/'+f,'utf8')).join(''));
const out=(await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'chrome100',write:false,legalComments:'none'})).outputFiles[0].text.replace(/<\/script/g,'<\\/script');
const f=(n,file,w)=>`@font-face{font-family:"${n}";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync('node_modules/@fontsource/'+file).toString('base64')}) format("woff2")}`;
const css=f('Barlow','barlow/files/barlow-latin-600-normal.woff2',600)+f('Big Shoulders Display','big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2',900);
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',fs.readFileSync('src/index.html','utf8').replace('/*FONTS*/',()=>css).replace('/*GAME*/',()=>out));
console.log('dist/index.html',fs.statSync('dist/index.html').size);
