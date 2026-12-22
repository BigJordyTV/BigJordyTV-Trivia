import {readFile,writeFile,mkdir,rm,cp} from 'node:fs/promises';
const [deck,genius,html,css,client,sounds,server]=await Promise.all(['src/deck.json','src/genius.json','src/index.html','src/style.css','src/client.js','src/sounds.js','src/server.js'].map(p=>readFile(p,'utf8')));
await rm('dist',{recursive:true,force:true}); await mkdir('dist/server',{recursive:true}); await mkdir('dist/.openai',{recursive:true});
const content=`const BASE_DECK=${deck};\nconst GENIUS_DECK=${genius};\nconst HTML=${JSON.stringify(html)};\nconst CSS=${JSON.stringify(css)};\nconst CLIENT=${JSON.stringify(client)};\nconst SOUNDS=${JSON.stringify(sounds)};\n${server}`;
await writeFile('dist/server/index.js',content); await cp('.openai/hosting.json','dist/.openai/hosting.json'); await cp('drizzle','dist/drizzle',{recursive:true});
