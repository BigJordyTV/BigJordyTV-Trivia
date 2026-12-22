const levels=['Easy','Medium','Hard','Genius'];
const MAX_PLAYERS=20, TEAM_SIZE=3, MAX_TEAMS=6;
const LOBBY_TTL=86400000;
const capacity=s=>s.teamPlay?TEAM_SIZE*MAX_TEAMS:MAX_PLAYERS;
const teamName=id=>'Team '+id;
function teamMembers(s,id){return s.players.filter(p=>p.team===id)}
function assignTeam(s,p){
 if(!s.teamPlay)return;
 for(let id=1;id<=MAX_TEAMS;id++)if(teamMembers(s,id).length<TEAM_SIZE){p.team=id;return}
 throw new GameError('All teams are full.');
}
function addPlayer(s,p){assignTeam(s,p);s.players.push(p)}
function teamsFor(s){
 if(!s.teamPlay)return [];
 return Array.from({length:MAX_TEAMS},(_,i)=>i+1).map(id=>{
  const members=teamMembers(s,id);
  return {id,name:teamName(id),members:members.map(p=>p.id),total:0,points:0,wins:0,crowns:0,...(s.teams||[]).find(t=>t.id===id)};
 }).filter(t=>t.members.length);
}
function teamReady(s){const teams=teamsFor(s);return teams.length>=2&&teams.every(t=>t.members.length===TEAM_SIZE)}
function competitors(s){return s.teamPlay?s.teams:s.players}
function scorer(s,p){return s.teamPlay?s.teams.find(t=>t.id===p.team):p}
function publicTable(s){return s.mode==='online'&&s.listed}
function privateTable(s){return s.mode==='online'&&!s.listed}
function secureCode(){const n=new Uint32Array(1);crypto.getRandomValues(n);return String(100+n[0]%900)}

const DEFAULT_QUESTIONS=100;
const extra=[
['General knowledge','How many days are in a standard week?','7','5','6','8','Easy'],
['General knowledge','What is the main ingredient in guacamole?','Avocado','Potato','Cucumber','Carrot','Easy'],
['Science','Which planet is closest to the Sun?','Mercury','Venus','Earth','Mars','Easy'],
['Science','What gas do humans breathe in to support cellular respiration?','Oxygen','Helium','Neon','Hydrogen','Easy'],
['Science','What is the largest planet in our solar system?','Jupiter','Saturn','Mars','Neptune','Easy'],
['Science','What organ pumps blood around the human body?','Heart','Lungs','Liver','Kidneys','Easy'],
['Science','Which state of matter has a fixed volume but takes the shape of its container?','Liquid','Solid','Gas','Plasma','Medium'],
['Science','What is the chemical symbol for gold?','Au','Ag','Fe','Cu','Medium'],
['Science','What unit measures electrical resistance?','Ohm','Volt','Watt','Ampere','Hard'],
['Science','Which type of RNA carries amino acids to a ribosome?','Transfer RNA','Messenger RNA','Ribosomal RNA','Small nuclear RNA','Hard'],
['History','Who was the first president of the United States?','George Washington','John Adams','Thomas Jefferson','James Madison','Easy'],
['History','Which country gifted the Statue of Liberty to the United States?','France','Spain','Italy','Canada','Easy'],
['History','In which year did the United States declare independence?','1776','1789','1812','1865','Medium'],
['History','Who delivered the Gettysburg Address?','Abraham Lincoln','Theodore Roosevelt','Ulysses S. Grant','Andrew Johnson','Medium'],
['History','Which ancient civilization developed cuneiform writing?','Sumerians','Romans','Aztecs','Vikings','Hard'],
['Geography','Which ocean is the largest?','Pacific','Atlantic','Indian','Arctic','Easy'],
['Geography','What is the capital of Ohio?','Columbus','Cleveland','Cincinnati','Toledo','Easy'],
['Geography','Which continent contains the Sahara Desert?','Africa','Asia','Australia','Europe','Easy'],
['Geography','What is the capital of Canada?','Ottawa','Toronto','Vancouver','Montreal','Medium'],
['Geography','Which country surrounds the nation of Lesotho?','South Africa','Botswana','Kenya','Namibia','Hard'],
['Music','How many strings does a standard violin have?','4','5','6','8','Easy'],
['Music','Which instrument has black and white keys?','Piano','Trumpet','Violin','Flute','Easy'],
['Music','Which composer wrote The Four Seasons?','Antonio Vivaldi','Johann Sebastian Bach','Wolfgang Amadeus Mozart','Ludwig van Beethoven','Medium'],
['Sports','How many players are on the court for one basketball team during regulation play?','5','6','7','9','Easy'],
['Sports','What sport uses a puck?','Ice hockey','Baseball','Golf','Tennis','Easy'],
['Sports','In tennis, what term describes a score of zero?','Love','Deuce','Ace','Let','Medium'],
['General knowledge','How many sides does a triangle have?','3','4','5','6','Easy'],
['General knowledge','Which month comes immediately after September?','October','August','November','December','Easy'],
['Books','Who wrote The Very Hungry Caterpillar?','Eric Carle','Dr. Seuss','Roald Dahl','Shel Silverstein','Easy'],
['Books','Who wrote The Odyssey?','Homer','Virgil','Dante','Sophocles','Medium'],
['General knowledge','Which board game uses kings, queens and pawns?','Chess','Checkers','Backgammon','Dominoes','Easy'],
['Technology','What does the acronym URL stand for?','Uniform Resource Locator','Universal Reading Link','User Routing Label','Unified Record Language','Medium'],
['Technology','Which keyboard key typically creates a new line?','Enter','Escape','Shift','Tab','Easy'],
['Technology','What does RAM stand for?','Random Access Memory','Read All Memory','Rapid Array Module','Remote Access Machine','Medium'],
['Technology','What is the smallest unit of binary digital information?','Bit','Byte','Kilobyte','Pixel','Hard'],
['Food and drink','Which fruit is traditionally dried to make a raisin?','Grape','Apple','Pear','Peach','Easy'],
['Food and drink','What type of food is feta?','Cheese','Bread','Pasta','Rice','Easy'],
['Food and drink','What is the essential ingredient in traditional hummus?','Chickpeas','Lentils','Black beans','Peas','Medium'],
['General knowledge','How many inches make one foot?','12','10','14','16','Easy']
];
function level(q){
 if(q[6])return q[6];
 if(['World codes','Calendar','Languages','Money'].includes(q[0]))return 'Hard';
 if(['Music','Sports','Books','Kitchen','Time'].includes(q[0]))return q[0]==='Books'?'Medium':'Easy';
 if(q[0]==='Roman numerals'||q[0]==='Geography'||q[0]==='Numbers')return 'Medium';
 return 'Easy';
}
const fullDeck=[...BASE_DECK,...extra,...GENIUS_DECK].map((q,i)=>({id:'b'+i,category:q[0],text:q[1],correct:q[2],wrong:q.slice(3,6),difficulty:level(q)}));
const allCategories=[...new Set(fullDeck.map(q=>q.category))].sort();
const tokenRegex=/^[a-zA-Z0-9-]{26,80}$/;
const clean=(v,n=60)=>String(v??'').trim().replace(/\s+/g,' ').slice(0,n);
const rnd=()=>crypto.randomUUID();
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const j=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
class GameError extends Error{constructor(message,status=400){super(message);this.status=status}}
const requireIt=(b,msg,status=400)=>{if(!b)throw new GameError(msg,status)};
function player(name,token=null,kind='human',difficulty='Medium'){
 return {id:rnd(),name,token,kind,difficulty,total:0,points:0,wins:0,crowns:0,attempts:0,correct:0};
}
// Normalize text as well as IDs so a custom copy of a built-in question cannot repeat.
const questionKey=text=>String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const questionKeys=new WeakMap();
function keyForQuestion(q){
 if(!questionKeys.has(q))questionKeys.set(q,questionKey(q.text));
 return questionKeys.get(q);
}
function uniqueQuestions(deck){
 const seen=new Set();
 return deck.filter(q=>{const key=keyForQuestion(q);if(seen.has(key))return false;seen.add(key);return true});
}
function candidateDeck(s){
 return uniqueQuestions([...fullDeck,...(s.custom||[])].filter(q=>(s.category==='All categories'||q.category===s.category)&&(s.difficulty==='Mixed'||q.difficulty===s.difficulty)));
}
function questionLimit(s,pool=candidateDeck(s)){
 return Math.min(pool.length,Number.isInteger(s.questionLimit)&&s.questionLimit>0?s.questionLimit:DEFAULT_QUESTIONS);
}
function unseenQuestions(s,pool=candidateDeck(s)){
 const ids=new Set(s.used||[]);
 const texts=new Set(s.usedTexts||[]);
 // Older rooms stored bank IDs only. Keep those questions excluded after upgrading.
 for(const q of pool)if(ids.has(q.id))texts.add(keyForQuestion(q));
 return pool.filter(q=>!ids.has(q.id)&&!texts.has(keyForQuestion(q)));
}
function publicRoom(s,token,rev){
 const mine=s.players.filter(p=>p.token===token).map(p=>p.id);
 const isHost=s.host===token;
 if(s.mode==='local'&&isHost)mine.push(...s.players.filter(p=>p.kind==='local').map(p=>p.id));
 const pool=candidateDeck(s);
 const question=s.question?{id:s.question.id,category:s.question.category,text:s.question.text,choices:s.question.choices,difficulty:s.question.difficulty,...(s.phase!=='asking'?{answer:s.question.correct}:{} )}:null;
 return {rev,code:s.code,mode:s.mode,phase:s.phase,listed:s.listed,privateCode:privateTable(s)&&s.phase==='lobby'?s.privateCode:null,teamPlay:!!s.teamPlay,teams:teamsFor(s),teamReady:!s.teamPlay||teamReady(s),category:s.category,difficulty:s.difficulty,round:s.round,match:s.match,
  championship:s.championship,isHost,mine,turn:s.players[s.turn]?.id,players:s.players.map(({token,...p})=>p),question,
  outcome:s.outcome,lastResult:s.lastResult??null,deadline:s.deadline,paused:s.paused,winner:s.winner,organizer:s.players.find(p=>p.token===s.host)?.name,reviewSeconds:s.reviewSeconds,
  questionNumber:s.questionNumber,questionLimit:questionLimit(s,pool),capacity:capacity(s),available:pool.length,customCount:s.custom.length};
}
function nextQuestion(s,now){
 const pool=unseenQuestions(s);
 requireIt(pool.length,'All unique questions have been used.');
 const q=pool[Math.floor(Math.random()*pool.length)];
 (s.used??=[]).push(q.id);
 (s.usedTexts??=[]).push(keyForQuestion(q));
 s.question={...q,id:rnd(),choices:shuffle([q.correct,...q.wrong])};
 s.questionNumber++;s.phase='asking';s.outcome=null;s.paused=null;
 let p=s.players[s.turn];
 s.deadline=s.mode==='solo'?now+Math.max(30,300-30*p.correct)*1000:p.kind==='bot'?now+2800+Math.floor(Math.random()*1700):null;
}
function startMatch(s,now){
 if(s.teamPlay){
  const teams=teamsFor(s);
  requireIt(teamReady(s),'Team play requires at least two full teams of three.');
  s.teams=teams.map(t=>({...t,total:0,points:0,wins:0}));
  // Alternate teams, rotating through each team's three players in order.
  const ordered=[];for(let i=0;i<TEAM_SIZE;i++)for(const t of teams)ordered.push(s.players.find(p=>p.id===t.members[i]));
  s.players=ordered;
 }
 s.phase='asking';s.round=1;s.turn=(s.match-1)%s.players.length;s.questionNumber=0;s.used=[];s.usedTexts=[];s.winner=null;s.outcome=null;s.lastResult=null;
 for(let p of s.players){p.total=0;p.points=0;p.wins=0;p.attempts=0;p.correct=0}
 nextQuestion(s,now);
}
function completeMatch(s,winner,reason){
 const champion=!!(winner&&s.championship&&winner.crowns+1>=3);
 if(winner)winner.crowns++;
 s.winner=winner?.id??null;
 Object.assign(s.outcome,{matchWin:!!winner,matchComplete:true,champion,winnerName:winner?.name??null,reason});
 s.phase=s.championship&&!champion?'matchend':'finished';
 const won=p=>winner!=null&&(s.teamPlay?p.team===winner.id:p.id===winner.id);
 s.completed.push({match:s.match,champion,players:s.players.filter(p=>p.token).map(p=>({id:p.id,token:p.token,name:p.name,attempts:p.attempts,correct:p.correct,wins:won(p)?1:0,tournament_wins:champion&&won(p)?1:0}))});
}
function finishAtQuestionLimit(s){
 const leaders=[...competitors(s)].sort((a,b)=>b.total-a.total||b.wins-a.wins);
 const [first,second]=leaders;
 const winner=s.mode!=='solo'&&(!second||first.total>second.total||first.wins>second.wins)?first:null;
 completeMatch(s,winner,'questionLimit');
}
function reachedQuestionLimit(s){
 const pool=candidateDeck(s);
 return s.questionNumber>=questionLimit(s,pool)||!unseenQuestions(s,pool).length;
}
function finishAnswer(s,choice,now,timeout=false){
 const p=s.players[s.turn],q=s.question,score=scorer(s,p);
 const ok=!timeout&&Number.isInteger(choice)&&q.choices[choice]===q.correct;
 p.attempts++;if(ok){p.total++;p.points++;p.correct++;if(s.teamPlay){score.total++;score.points++}}
 let roundWin=false;
 if(s.mode!=='solo'&&score.points>=7){score.wins++;roundWin=true}
 s.outcome={player:p.name,selected:Number.isInteger(choice)?q.choices[choice]:null,correct:ok,timeout,answer:q.correct,roundWin,roundWinner:roundWin?score.name:null,matchWin:false,matchComplete:false,champion:false,round:s.round};
 s.lastResult={questionId:q.id,outcome:s.outcome};
 s.deadline=null;s.paused=null;
 if(score.total>=21||score.wins>=3){completeMatch(s,score,'score');return}
 if(reachedQuestionLimit(s)){finishAtQuestionLimit(s);return}
 s.phase='review';
 if(s.mode==='solo')s.deadline=now+s.reviewSeconds*1000;
}
function advance(s,now){
 // A saved room from an earlier version may already have exhausted its pool.
 if(reachedQuestionLimit(s)){finishAtQuestionLimit(s);return}
 if(s.outcome?.roundWin){s.round++;for(let p of s.players)p.points=0;if(s.teamPlay)for(const t of s.teams)t.points=0}
 s.turn=(s.turn+1)%s.players.length;
 nextQuestion(s,now);
}
function tick(s,now){
 if(s.phase==='asking'&&s.deadline&&now>=s.deadline){
   const p=s.players[s.turn];
   if(p.kind==='bot'){
     const accuracy={Easy:.35,Medium:.65,Hard:.87,Genius:.96}[p.difficulty]??.65;
     const correct=s.question.choices.indexOf(s.question.correct);
     const wrong=[0,1,2,3].filter(i=>i!==correct);
     finishAnswer(s,Math.random()<accuracy?correct:wrong[Math.floor(Math.random()*wrong.length)],now);
   }else if(s.mode==='solo') finishAnswer(s,null,now,true);
   else return false;
   return true;
 }
 if(s.phase==='review'&&s.mode==='solo'&&s.deadline&&now>=s.deadline){advance(s,now);return true}
 return false;
}
async function profile(db,token,name){
 let row=await db.prepare('SELECT token,name,questions FROM profiles WHERE token=?').bind(token).first();
 if(!row){await db.prepare('INSERT OR IGNORE INTO profiles (token,name,questions) VALUES (?,?,?)').bind(token,clean(name,32)||'Player','[]').run();row=await db.prepare('SELECT token,name,questions FROM profiles WHERE token=?').bind(token).first()}
 return {name:row.name,questions:JSON.parse(row.questions)};
}
async function saveCompleted(db,s){
 let writes=[];
 for(let m of s.completed)for(let p of m.players)writes.push(db.prepare('INSERT OR IGNORE INTO results (id,token,name,correct,attempts,wins,tournament_wins,created) VALUES (?,?,?,?,?,?,?,?)').bind(s.code+':'+m.match+':'+p.id,p.token,p.name,p.correct,p.attempts,p.wins,p.tournament_wins,Date.now()));
 if(writes.length)await db.batch(writes);
}
async function changeRoom(db,code,token,action,data){
 for(let attempt=0;attempt<8;attempt++){
  let row=await db.prepare('SELECT rev,state,updated FROM rooms WHERE code=?').bind(code).first();
  requireIt(row,'Room not found. Check the invitation code.',404);
  let s=JSON.parse(row.state),now=Date.now(),changed=false,err=null;
  requireIt(s.phase!=='lobby'||s.mode!=='online'||row.updated>now-LOBBY_TTL,'This waiting room expired. Create or join a new table.',410);
  if(s.completed.length){await saveCompleted(db,s);s.completed=[];changed=true}
  changed=tick(s,now)||changed;
  let host=s.host===token,member=s.players.some(p=>p.token===token);
  try{
   if(action==='join'){
     requireIt(s.mode==='online','This table does not accept online visitors.');
     requireIt(member||publicTable(s)||(/^[0-9]{3}$/.test(data.privateCode||'')&&s.privateCode===data.privateCode),'Enter the private table’s three-digit code.',403);
     if(!member){requireIt(s.phase==='lobby','This match has already started.');requireIt(s.players.length<capacity(s),'The table is full.');
       addPlayer(s,player(clean(data.name,32)||'Guest',token));changed=true;member=true}
   }else{
     requireIt(member,'Join this room using its invitation code first.',403);
     const mine=s.players[s.turn]?.token===token||(host&&s.players[s.turn]?.kind==='local');
     const hostOnly=()=>requireIt(host,'Only the table host can do that.',403);
     switch(action){
      case 'get':break;
      case 'setTeam':{
       requireIt(s.teamPlay&&s.phase==='lobby','Teams can only be changed before the match.');
       const p=s.players.find(p=>p.id===data.id);
       requireIt(p&&(host||p.token===token),'You can only change your own team unless you host.',403);
       const id=Number(data.team);
       requireIt(Number.isInteger(id)&&id>=1&&id<=MAX_TEAMS,'Select a valid team.');
       if(p.team===id)break;
       requireIt(teamMembers(s,id).length<TEAM_SIZE,'That team already has three players.');
       p.team=id;changed=true;break;
      }
      case 'addBot':{
       hostOnly();requireIt(s.mode!=='solo','Use a multiplayer table to play against bots.');
       requireIt(['lobby','review'].includes(s.phase),'Add bots in the lobby or between questions.');
       requireIt(!(s.championship||s.teamPlay)||s.phase==='lobby','The team or championship roster is locked after the match begins.');
       let count=Number(data.count);requireIt(Number.isInteger(count)&&count>=1&&count<MAX_PLAYERS,'Enter a bot count from 1 to 19.');
       requireIt(s.players.length+count<=capacity(s),'There are not enough available seats.');
       let difficulty=levels.includes(data.difficulty)?data.difficulty:'Medium';
       for(let i=0;i<count;i++){s.botNumber++;addPlayer(s,player('Bot '+s.botNumber,null,'bot',difficulty))}
       changed=true;break;}
      case 'addLocal':{
       hostOnly();requireIt(s.mode==='local'&&s.phase==='lobby','Local players can be added before the match.');
       requireIt(s.players.length<capacity(s),'The table is full.');requireIt(clean(data.name,32),'Enter a player name.');
       addPlayer(s,player(clean(data.name,32),null,'local'));changed=true;break;}
      case 'removeBot':{
       hostOnly();requireIt(s.phase==='lobby','Bots can be removed before the match.');
       s.players=s.players.filter(p=>p.id!==data.id||!['bot','local'].includes(p.kind));changed=true;break;}
      case 'start':{
       hostOnly();requireIt(s.phase==='lobby','The game is already running.');
       requireIt(s.mode==='solo'||s.players.length>=2,'Add another player or a bot before starting.');
       startMatch(s,now);changed=true;break;}
      case 'answer':{
       requireIt(s.phase==='asking'&&s.question?.id===data.question,'That question is no longer active.');
       requireIt(mine&&s.players[s.turn].kind!=='bot','It is not your turn.',403);
       requireIt(Number.isInteger(data.choice)&&data.choice>=0&&data.choice<=3,'Choose a valid answer.');
       finishAnswer(s,data.choice,now);changed=true;break;}
      case 'next':{
       // Compare the reviewed question ID before changing state. A timer or another
       // authorized player may have advanced the table while this click was in flight.
       if(s.phase!=='review'||(data.question&&data.question!==s.question?.id))break;
       requireIt(s.mode==='solo'?host:(host||mine),'Only the host or current player can continue.',403);
       advance(s,now);changed=true;break;}
      case 'pause':{
       hostOnly();requireIt(s.mode==='solo','Only the solo review timer can be paused.');
       if(s.phase!=='review'||(data.question&&data.question!==s.question?.id))break;
       if(s.paused!=null){s.deadline=now+s.paused;s.paused=null}else{s.paused=Math.max(0,s.deadline-now);s.deadline=null}
       changed=true;break;}
      case 'newMatch':{
       hostOnly();requireIt(['finished','matchend'].includes(s.phase),'Finish the current match first.');
       if(s.phase==='finished'){for(let p of competitors(s))p.crowns=0}
       s.match++;startMatch(s,now);changed=true;break;}
      default:throw new GameError('Unknown action.');
     }
   }
  }catch(e){err=e}
  if(changed){
   const update=await db.prepare('UPDATE rooms SET rev=?,state=?,updated=? WHERE code=? AND rev=?').bind(row.rev+1,JSON.stringify(s),now,code,row.rev).run();
   if(!update.meta.changes)continue;
   row.rev++;
  }
  if(s.completed.length){
   await saveCompleted(db,s);
   s.completed=[];
   const cleanUpdate=await db.prepare('UPDATE rooms SET rev=?,state=?,updated=? WHERE code=? AND rev=?').bind(row.rev+1,JSON.stringify(s),now,code,row.rev).run();
   if(cleanUpdate.meta.changes)row.rev++;
  }
  if(err)throw err;
  // Keep a lobby open while a member remains on it without changing its revision.
  if(!changed&&member&&s.phase==='lobby'&&now-row.updated>60000)
   await db.prepare('UPDATE rooms SET updated=? WHERE code=? AND rev=?').bind(now,code,row.rev).run();
  return publicRoom(s,token,row.rev);
 }
 throw new GameError('The table is busy. Please try again.',409);
}
async function route(req,env){
 const u=new URL(req.url),path=u.pathname;
 if(req.method==='GET'&&path==='/')return new Response(HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 if(req.method==='GET'&&path==='/style.css')return new Response(CSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 if(req.method==='GET'&&path==='/client.js')return new Response(CLIENT,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 if(req.method==='GET'&&path==='/sounds.js')return new Response(SOUNDS,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
 if(!path.startsWith('/api/'))return new Response('Not found',{status:404});
 const db=env.DB;
 requireIt(!!db,'Online storage is temporarily unavailable.',503);
 requireIt(req.method==='POST','Use POST for game requests.',405);
 requireIt(!req.headers.get('origin')||req.headers.get('origin')===u.origin,'Request origin not allowed.',403);
 const raw=await req.text();requireIt(raw.length<35000,'Request too large.',413);
 let data;try{data=JSON.parse(raw)}catch{throw new GameError('Invalid request.')}
 const token=String(req.headers.get('authorization')||'').replace(/^Bearer /,'');
 requireIt(tokenRegex.test(token),'Invalid player session.',401);
 if(path==='/api/profile'){
   let p=await profile(db,token);
   if(data.action==='name'){
     requireIt(clean(data.name,32),'Enter a display name.');p.name=clean(data.name,32);
     await db.prepare('UPDATE profiles SET name=? WHERE token=?').bind(p.name,token).run();
   }else if(data.action==='saveQuestion'){
     let q=data.question||{},category=clean(q.category,45),text=clean(q.text,250),correct=clean(q.correct,120),wrong=(Array.isArray(q.wrong)?q.wrong:[]).map(x=>clean(x,120));
     requireIt(category&&text&&correct&&wrong.length===3&&wrong.every(Boolean),'Complete all question and answer fields.');
     requireIt(new Set([correct,...wrong].map(x=>x.toLowerCase())).size===4,'All four answers must be different.');
     requireIt(levels.includes(q.difficulty),'Choose a difficulty.');
     const existing=p.questions.findIndex(x=>x.id===q.id);
     requireIt(![...fullDeck,...p.questions].some(x=>x.id!==q.id&&questionKey(x.text)===questionKey(text)),'This question is already in the question bank.');
     const value={id:existing>=0?q.id:'c'+rnd(),category,text,correct,wrong,difficulty:q.difficulty};
     if(existing>=0)p.questions[existing]=value;else{requireIt(p.questions.length<150,'You can save up to 150 custom questions.');p.questions.push(value)}
     await db.prepare('UPDATE profiles SET questions=? WHERE token=?').bind(JSON.stringify(p.questions),token).run();
   }else if(data.action==='deleteQuestion'){
     p.questions=p.questions.filter(q=>q.id!==data.id);
     await db.prepare('UPDATE profiles SET questions=? WHERE token=?').bind(JSON.stringify(p.questions),token).run();
   }
   return j({...p,baseCount:fullDeck.length,categoryCounts:[...new Set([...allCategories,...p.questions.map(q=>q.category)])].sort().map(category=>({category,counts:Object.fromEntries(levels.map(l=>[l,uniqueQuestions([...fullDeck,...p.questions].filter(q=>q.category===category&&q.difficulty===l)).length]))}))});
 }
 if(path==='/api/leaderboard'){
   let my=await db.prepare('SELECT COUNT(*) AS matches,COALESCE(SUM(correct),0) AS correct,COALESCE(SUM(attempts),0) AS attempts,COALESCE(SUM(wins),0) AS wins,COALESCE(SUM(tournament_wins),0) AS championships FROM results WHERE token=?').bind(token).first();
   let board=await db.prepare('SELECT (SELECT name FROM profiles WHERE profiles.token=results.token) AS name,COUNT(*) AS matches,SUM(correct) AS correct,SUM(attempts) AS attempts,SUM(wins) AS wins,SUM(tournament_wins) AS championships FROM results GROUP BY token ORDER BY championships DESC,wins DESC,correct DESC LIMIT 50').all();
   return j({my,board:board.results.map(r=>({...r,name:r.name||'Player'}))});
 }
 if(path==='/api/rooms'){
   const {results}=await db.prepare("SELECT code,state FROM rooms WHERE updated>? AND json_extract(state,'$.mode')='online' AND json_extract(state,'$.listed')=1 AND json_extract(state,'$.phase')='lobby' ORDER BY updated DESC LIMIT 150").bind(Date.now()-LOBBY_TTL).all();
   return j({rooms:results.map(r=>JSON.parse(r.state)).filter(s=>s.players.length<capacity(s)).map(s=>({code:s.code,host:s.players.find(p=>p.token===s.host)?.name,count:s.players.length,capacity:capacity(s),teamPlay:!!s.teamPlay,difficulty:s.difficulty,category:s.category,championship:s.championship}))});
 }
 if(path==='/api/create'){
   const p=await profile(db,token);
   const mode=['solo','online','local'].includes(data.mode)?data.mode:'online';
   const category=clean(data.category,45)||'All categories',difficulty=levels.includes(data.difficulty)?data.difficulty:'Mixed';
   const reviewSeconds=[25,40,60,90].includes(data.reviewSeconds)?data.reviewSeconds:25;
   const listed=mode==='online'&&data.listed!==false;
   const teamPlay=mode!=='solo'&&!!data.teamPlay;
   const privateLobby=mode==='online'&&!listed;
   // A room retains a unique internal ID; only a private waiting room has a short join code.
   // The conditional insert is atomic, so simultaneous creates cannot reserve the same code.
   const now=Date.now();
   const occupied=privateLobby?new Set((await db.prepare("SELECT json_extract(state,'$.privateCode') AS code FROM rooms WHERE updated>? AND json_extract(state,'$.phase')='lobby'").bind(now-LOBBY_TTL).all()).results.map(r=>r.code)):new Set();
   const codes=privateLobby?shuffle(Array.from({length:900},(_,i)=>String(100+i)).filter(c=>!occupied.has(c))):[null];
   // Use cryptographic randomness to choose the first available code.
   const preferred=privateLobby?secureCode():null;
   if(privateLobby&&codes.includes(preferred)){codes.splice(codes.indexOf(preferred),1);codes.unshift(preferred)}
   for(const privateCode of codes){
     const code=rnd().replace(/-/g,'').slice(0,8).toUpperCase();
     const s={code,host:token,mode,phase:'lobby',listed,privateCode,teamPlay,category,difficulty,championship:mode!=='solo'&&!!data.championship,custom:p.questions,questionLimit:null,players:[],botNumber:0,round:1,turn:0,match:1,question:null,questionNumber:0,used:[],completed:[],outcome:null,deadline:null,paused:null,winner:null,reviewSeconds};
     addPlayer(s,player(p.name,token));
     const available=candidateDeck(s).length;
     requireIt(available,'No questions match those settings. Try a different difficulty or category.');
     const requested=data.questionLimit==null?Math.min(DEFAULT_QUESTIONS,available):Number(data.questionLimit);
     requireIt(Number.isInteger(requested)&&requested>=1&&requested<=available,'Choose between 1 and '+available+' unique questions.');
     s.questionLimit=requested;
     if(mode==='solo')startMatch(s,now);
     const r=privateLobby
      ?await db.prepare("INSERT OR IGNORE INTO rooms (code,rev,state,updated) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM rooms WHERE updated>? AND json_extract(state,'$.phase')='lobby' AND json_extract(state,'$.privateCode')=?)").bind(code,1,JSON.stringify(s),now,now-LOBBY_TTL,privateCode).run()
      :await db.prepare('INSERT OR IGNORE INTO rooms (code,rev,state,updated) VALUES (?,?,?,?)').bind(code,1,JSON.stringify(s),now).run();
     if(r.meta.changes)return j(publicRoom(s,token,1));
   }
   throw new GameError('No table codes are available right now. Please try again.',503);
 }
 if(path==='/api/room'){
   let code=clean(data.code,16).toUpperCase();
   const action=data.action||'get';
   if(action==='joinPrivate'){
     requireIt(/^[0-9]{3}$/.test(code),'Enter the three-digit private table code.');
     const row=await db.prepare("SELECT code FROM rooms WHERE updated>? AND json_extract(state,'$.mode')='online' AND json_extract(state,'$.listed')=0 AND json_extract(state,'$.phase')='lobby' AND json_extract(state,'$.privateCode')=?").bind(Date.now()-LOBBY_TTL,code).first();
     requireIt(row,'Private table not found or the match has started. Check the three-digit code.',404);
     data.privateCode=code;code=row.code;
   }else delete data.privateCode;
   requireIt(/^[0-9A-F]{8}$/.test(code),'Select a public table or enter a private table code.');
   if(action==='join'||action==='joinPrivate'){
     data.name=(await profile(db,token)).name;
   }
   return j(await changeRoom(db,code,token,action==='joinPrivate'?'join':action,data));
 }
 throw new GameError('Not found.',404);
}
export {startMatch,nextQuestion,finishAnswer,advance,tick,player,publicRoom,candidateDeck,fullDeck,changeRoom};
export default {async fetch(req,env){try{return await route(req,env)}catch(e){if(!(e instanceof GameError))console.error('Trivia request failed:',e.message);return j({error:e instanceof GameError?e.message:'Something went wrong. Please try again.'},e instanceof GameError?e.status:500)}}};
