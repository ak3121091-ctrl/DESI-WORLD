const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
const base=__dirname;
const result=esbuild.buildSync({entryPoints:[path.join(base,'game.js')],bundle:true,write:false,format:'iife',minify:true,target:'es2020',legalComments:'inline'});
const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const license=fs.readFileSync(path.join(base,'node_modules/three/LICENSE'),'utf8');
let audio={};
for(let file of fs.readdirSync(path.join(base,'sounds'))){let key=path.parse(file).name;audio[key]=fs.readFileSync(path.join(base,'sounds',file)).toString('base64');}
const notices=fs.readFileSync(path.resolve(base,'../../THIRD_PARTY_NOTICES.md'),'utf8');
const html=fs.readFileSync(path.join(base,'index.template.html'),'utf8').replace('/*GAME_BUNDLE*/',()=>'window.MAATI_AUDIO='+JSON.stringify(audio)+';\n'+js+'\n/*\n'+license+'\n*/').replace('</body>',()=>`<!-- Third-party notices\n${notices.replaceAll('--','—')}\n-->\n</body>`);
const out=path.resolve(base,'../../outputs/Maati-Village-Roads-4.html');
fs.writeFileSync(out,html);console.log(out,Buffer.byteLength(html));
