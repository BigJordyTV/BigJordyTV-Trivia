import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker,{fullDeck,player,startMatch,finishAnswer,advance,tick,publicRoom} from '../dist/server/index.js';
import {createDB} from '../scripts/sqlite-adapter.mjs';
const host=crypto.randomUUID(),guest=crypto.randomUUID(),stranger=crypto.randomUUID();
const DB=createDB();
async function request(path,token,data,status=200){
 const res=await worker.fetch(new Request('https://trivia.example/api/'+path,{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json','Origin':'https://trivia.example'},body:JSON.stringify(data)}),{DB});
 const json=await res.json();assert.equal(res.status,status,JSON.stringify(json));return json;
}
const r=(token,code,action,data={},status=200)=>request('room',token,{code,action,...data},status);
test('original bank retained; new questions have four distinct choices and valid difficulty',()=>{
 assert.equal(fullDeck.length,2599);assert.equal(new Set(fullDeck.map(q=>q.id)).size,2599);assert.equal(new Set(fullDeck.map(q=>q.text)).size,2599);
 for(const q of fullDeck){assert.equal(new Set([q.correct,...q.wrong]).size,4);assert.ok(['Easy','Medium','Hard','Genius'].includes(q.difficulty))}
});
test('profile, custom category, question edit and deletion',async()=>{
 const a=await request('profile',host,{action:'name',name:'Jordy'});
 assert.equal(a.name,'Jordy');
 const q={category:'Jordy TV',text:'Which number is prime?',difficulty:'Easy',correct:'7',wrong:['8','9','10']};
 const b=await request('profile',host,{action:'saveQuestion',question:q});
 assert.equal(b.questions.length,1);assert.ok(b.categoryCounts.some(c=>c.category==='Jordy TV'&&c.counts.Easy===1));
 const id=b.questions[0].id;
 await request('profile',host,{action:'saveQuestion',question:{...q,id,text:'Which of these numbers is prime?'}});
 assert.equal((await request('profile',host,{})).questions[0].text,'Which of these numbers is prime?');
 await request('profile',host,{action:'saveQuestion',question:{...q,wrong:['7','8','9']}},400);
 const c=await request('create',host,{mode:'local',category:'Jordy TV',difficulty:'Easy'});assert.equal(c.available,1);
 await request('profile',host,{action:'deleteQuestion',id});
 assert.equal((await request('profile',host,{})).questions.length,0);
});
test('real shared room, invite, bot addition, authorization, and correct answer',async()=>{
 let a=await request('create',host,{mode:'online',name:'Jordy',listed:true,difficulty:'Easy'});const code=a.code;
 assert.equal(a.players.length,1);assert.equal(a.isHost,true);
 assert.ok((await request('rooms',guest,{})).rooms.some(x=>x.code===code));
 await r(stranger,code,'get',{},403);await r(host,code,'start',{},400);
 let g=await r(guest,code,'join',{name:'Friend'});assert.equal(g.players.length,2);assert.equal(g.isHost,false);
 assert.equal((await r(host,code,'get')).players.length,2);
 await r(guest,code,'addBot',{count:1,difficulty:'Easy'},403);
 a=await r(host,code,'addBot',{count:18,difficulty:'Genius'});assert.equal(a.players.length,20);
 await r(host,code,'addBot',{count:1,difficulty:'Medium'},400);
 a=await r(host,code,'removeBot',{id:a.players.at(-1).id});assert.equal(a.players.length,19);
 a=await r(host,code,'start');assert.equal(a.phase,'asking');assert.equal(a.question.answer,undefined);assert.ok(a.players.every(p=>!('token'in p)));
 await r(guest,code,'answer',{question:a.question.id,choice:0},403);
 let actual=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);let choice=actual.question.choices.indexOf(actual.question.correct);
 let x=await r(host,code,'answer',{question:a.question.id,choice});assert.equal(x.players[0].total,1);assert.equal(x.phase,'review');assert.ok(x.question.answer);
 await r(host,code,'answer',{question:a.question.id,choice},400);
 x=await r(host,code,'next');assert.equal(x.turn,x.players[1].id);assert.equal(x.lastResult.questionId,a.question.id);assert.equal(x.lastResult.outcome.correct,true);assert.equal(x.question.answer,undefined);
 assert.equal((await r(guest,code,'get')).question.id,x.question.id);
 await r(stranger,code,'join',{name:'Late'},400);
});
test('solo timer starts at five minutes and falls by thirty seconds; review is 25 seconds',async()=>{
 const a=await request('create',host,{mode:'solo',difficulty:'Mixed'});assert.equal(a.phase,'asking');assert.ok(a.deadline-Date.now()>298000);
 const actual=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code).state);
 const b=await r(host,a.code,'answer',{question:a.question.id,choice:actual.question.choices.indexOf(actual.question.correct)});
 assert.equal(b.players[0].correct,1);assert.ok(b.deadline-Date.now()>23000);
 const c=await r(host,a.code,'pause');assert.equal(c.deadline,null);assert.ok(c.paused>0);
 const d=await r(host,a.code,'pause');assert.ok(d.deadline);
 const e=await r(host,a.code,'next');assert.ok(e.deadline-Date.now()>268000&&e.deadline-Date.now()<=270000);
});
function state(championship=false,mode='online'){
 return {mode,category:'All categories',difficulty:'Mixed',custom:[],players:[player('Jordy',host),player('Bot',null,'bot','Hard')],championship,completed:[],match:1,code:'DEADBEEF',reviewSeconds:25,questionNumber:0,used:[],host};
}
test('round resets and three round wins or 21 points ends match',()=>{
 let s=state();startMatch(s,100);
 for(let i=0;i<21;i++){s.turn=0;finishAnswer(s,s.question.choices.indexOf(s.question.correct),200);if(i===6||i===13){assert.equal(s.outcome.roundWin,true);assert.equal(s.players[0].wins,Math.ceil((i+1)/7))}
 if(i!==20){advance(s,300);s.turn=0}}
 assert.equal(s.phase,'finished');assert.equal(s.players[0].wins,3);assert.equal(s.players[0].total,21);assert.equal(s.completed[0].players[0].wins,1);
});
test('bot answers automatically, champion requires three match wins, public state hides answers while asking',()=>{
 let s=state(true);startMatch(s,100);s.turn=1;s.deadline=200;
 assert.equal(tick(s,201),true);assert.equal(s.players[1].attempts,1);assert.equal(s.phase,'review');
 for(let i=1;i<=3;i++){s.match=i;startMatch(s,300);s.turn=0;s.players[0].total=20;s.players[0].points=6;s.players[0].wins=2;
 assert.equal(publicRoom(s,host,1).question.answer,undefined);finishAnswer(s,s.question.choices.indexOf(s.question.correct),400);
 assert.equal(s.players[0].crowns,i);assert.equal(s.phase,i===3?'finished':'matchend')}
 assert.equal(s.outcome.champion,true);assert.equal(s.completed.at(-1).players[0].tournament_wins,1);
});
test('leaderboard persists completed match and cannot count the same result twice',async()=>{
 const a=await request('create',host,{mode:'solo',difficulty:'Easy'});
 let row=DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code),s=JSON.parse(row.state);s.players[0].total=20;s.players[0].correct=20;s.players[0].attempts=24;
 DB.raw.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(s),a.code);
 const b=await r(host,a.code,'answer',{question:a.question.id,choice:s.question.choices.indexOf(s.question.correct)});assert.equal(b.phase,'finished');
 await r(host,a.code,'get');await r(host,a.code,'get');
 const stats=await request('leaderboard',host,{});assert.equal(stats.my.matches,1);assert.equal(stats.my.wins,1);assert.equal(stats.my.correct,21);assert.equal(stats.my.attempts,25);assert.ok(stats.board.some(x=>x.name==='Jordy'));
});

test('20 distinct online human players can join a table, and a 21st is rejected',async()=>{
 const owner=crypto.randomUUID();
 let a=await request('create',owner,{name:'20-seat test',mode:'online',listed:true,difficulty:'Genius',questionLimit:20});
 assert.equal(a.questionLimit,20);assert.equal(a.capacity,20);
 for(let i=1;i<20;i++)a=await r(crypto.randomUUID(),a.code,'join',{name:'Test player '+i});
 assert.equal(a.players.length,20);
 await r(crypto.randomUUID(),a.code,'join',{name:'Extra player'},400);
 assert.ok(!(await request('rooms',owner,{})).rooms.some(x=>x.code===a.code));
 const started=await r(owner,a.code,'start');assert.equal(started.question.difficulty,'Genius');
});
test('question limits are enforced; 60 Genius questions are distinct and shuffled',async()=>{
 const user=crypto.randomUUID();
 const profile=await request('profile',user,{});
 assert.equal(profile.categoryCounts.reduce((sum,c)=>sum+c.counts.Genius,0),60);
 await request('create',user,{mode:'solo',difficulty:'Genius',questionLimit:61},400);
 let a=await request('create',user,{mode:'solo',difficulty:'Genius',questionLimit:60});
 const seen=new Set(),positions=new Set();
 for(let i=0;i<60;i++){
  assert.equal(a.phase,'asking');assert.equal(a.questionNumber,i+1);assert.equal(a.question.difficulty,'Genius');
  assert.ok(!seen.has(a.question.text));seen.add(a.question.text);
  const actual=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code).state);
  const correct=actual.question.choices.indexOf(actual.question.correct);positions.add(correct);
  a=await r(user,a.code,'answer',{question:a.question.id,choice:(correct+1)%4});
  if(i<59)a=await r(user,a.code,'next',{question:a.question.id});
 }
 assert.equal(a.phase,'finished');assert.equal(a.outcome.reason,'questionLimit');assert.equal(a.players[0].attempts,60);assert.ok(positions.size>1);
});
test('expired solo review and repeated Next/Pause clicks never skip or return a review error',async()=>{
 const user=crypto.randomUUID();
 const a=await request('create',user,{mode:'solo',difficulty:'Easy',questionLimit:10});
 let state=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code).state);
 const review=await r(user,a.code,'answer',{question:a.question.id,choice:state.question.choices.indexOf(state.question.correct)});
 assert.equal(review.phase,'review');
 state=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code).state);
 state.deadline=Date.now()-1000;
 DB.raw.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(state),a.code);
 const next=await r(user,a.code,'next',{question:review.question.id});
 assert.equal(next.phase,'asking');assert.equal(next.questionNumber,2);
 assert.equal((await r(user,a.code,'next',{question:review.question.id})).question.id,next.question.id);
 assert.equal((await r(user,a.code,'pause',{question:review.question.id})).question.id,next.question.id);
});
test('question cap ends a multiplayer match and records leader or tie',()=>{
 const s=state();s.questionLimit=2;startMatch(s,100);
 finishAnswer(s,s.question.choices.indexOf(s.question.correct),200);advance(s,300);
 finishAnswer(s,(s.question.choices.indexOf(s.question.correct)+1)%4,400);
 assert.equal(s.phase,'finished');assert.equal(s.outcome.winnerName,'Jordy');assert.equal(s.outcome.reason,'questionLimit');
 const tie=state();tie.questionLimit=2;startMatch(tie,100);
 finishAnswer(tie,(tie.question.choices.indexOf(tie.question.correct)+1)%4,200);advance(tie,300);
 finishAnswer(tie,(tie.question.choices.indexOf(tie.question.correct)+1)%4,400);
 assert.equal(tie.phase,'finished');assert.equal(tie.winner,null);
});

test('public and private tables are separated; private join uses only unique three-digit code and saved profile',async()=>{
 const owner=crypto.randomUUID(),visitor=crypto.randomUUID(),other=crypto.randomUUID();
 await request('profile',owner,{action:'name',name:'Saved Host'});
 await request('profile',visitor,{action:'name',name:'Saved Guest'});
 const pub=await request('create',owner,{mode:'online',listed:true,name:'Ignored duplicate'});
 const priv=await request('create',owner,{mode:'online',listed:false});
 const priv2=await request('create',other,{mode:'online',listed:false});
 assert.equal(pub.privateCode,null);
 assert.match(priv.privateCode,/^[0-9]{3}$/);
 assert.match(priv2.privateCode,/^[0-9]{3}$/);
 assert.notEqual(priv.privateCode,priv2.privateCode);
 assert.equal(pub.players[0].name,'Saved Host');
 assert.equal(priv.players[0].name,'Saved Host');
 const list=(await request('rooms',visitor,{})).rooms;
 assert.ok(list.some(x=>x.code===pub.code));
 assert.ok(!list.some(x=>x.code===priv.code||x.code===priv2.code));
 assert.ok(list.every(x=>!('privateCode' in x)));
 await r(visitor,priv.code,'join',{privateCode:priv.privateCode},403);
 await r(visitor,priv.code,'get',{},403);
 await r(visitor,'12','joinPrivate',{},400);
 const joinedPublic=await r(visitor,pub.code,'join',{name:'Ignored'});
 assert.equal(joinedPublic.players.at(-1).name,'Saved Guest');
 const joinedPrivate=await r(visitor,priv.privateCode,'joinPrivate',{name:'Ignored'});
 assert.equal(joinedPrivate.code,priv.code);
 assert.equal(joinedPrivate.players.at(-1).name,'Saved Guest');
 await r(owner,priv.code,'start');
 await r(other,priv.privateCode,'joinPrivate',{},404);
});
test('simultaneous private room creation assigns unique codes',async()=>{
 const tables=await Promise.all(Array.from({length:20},()=>request('create',crypto.randomUUID(),{mode:'online',listed:false})));
 assert.equal(new Set(tables.map(t=>t.privateCode)).size,20);
});
test('team table supports exact three-person teams, seat selection, host permission and alternating turns',async()=>{
 const owner=crypto.randomUUID(),people=Array.from({length:5},()=>crypto.randomUUID());
 let a=await request('create',owner,{mode:'online',teamPlay:true,listed:true,difficulty:'Easy',questionLimit:4});
 const code=a.code;
 assert.equal(a.capacity,18);assert.equal(a.teamReady,false);
 for(const person of people)a=await r(person,code,'join');
 assert.equal(a.teamReady,true);assert.deepEqual(a.teams.map(t=>t.members.length),[3,3]);
 const member=a.players.find(p=>p.id===a.mine[0]);
 await r(people.at(-1),code,'setTeam',{id:a.players[0].id,team:3},403);
 await r(people.at(-1),code,'setTeam',{id:member.id,team:1},400);
 a=await r(people.at(-1),code,'setTeam',{id:member.id,team:3});assert.equal(a.teamReady,false);
 await r(owner,code,'start',{},400);
 a=await r(owner,code,'setTeam',{id:member.id,team:2});assert.equal(a.teamReady,true);
 a=await r(owner,code,'start');assert.equal(a.phase,'asking');
 assert.deepEqual(a.players.map(p=>p.team),[1,2,1,2,1,2]);
 const actual=()=>JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);
 for(let i=0;i<4;i++){
  const s=actual(),p=s.players[s.turn],correct=s.question.choices.indexOf(s.question.correct);
  a=await r(p.token,code,'answer',{question:a.question.id,choice:p.team===1?correct:(correct+1)%4});
  if(i<3)a=await r(owner,code,'next',{question:a.question.id});
 }
 assert.equal(a.phase,'finished');assert.equal(a.outcome.winnerName,'Team 1');
 assert.equal(a.teams.find(t=>t.id===1).total,2);
 assert.equal(a.teams.find(t=>t.id===2).total,0);
 for(const token of [owner,people[0],people[1]])assert.equal((await request('leaderboard',token,{})).my.wins,1);
 assert.equal((await request('leaderboard',people[2],{})).my.wins,0);
});
test('team capacity is 18; bots fill teams but cannot be added after starting',async()=>{
 const owner=crypto.randomUUID();let a=await request('create',owner,{mode:'online',teamPlay:true});
 a=await r(owner,a.code,'addBot',{count:17});assert.equal(a.players.length,18);
 assert.equal(a.teams.length,6);assert.ok(a.teams.every(t=>t.members.length===3));
 await r(owner,a.code,'addBot',{count:1},400);
 await r(crypto.randomUUID(),a.code,'join',{},400);
 a=await r(owner,a.code,'start');assert.equal(a.phase,'asking');
 const s=JSON.parse(DB.raw.prepare('SELECT state FROM rooms WHERE code=?').get(a.code).state);
 a=await r(owner,a.code,'answer',{question:a.question.id,choice:s.question.choices.indexOf(s.question.correct)});
 await r(owner,a.code,'addBot',{count:1},400);
});
test('all three teammates share round and match wins; championship crowns persist',()=>{
 const s=state(true);
 s.teamPlay=true;s.players=Array.from({length:6},(_,i)=>({...player('Player '+i,crypto.randomUUID()),team:i<3?1:2}));
 for(let match=1;match<=3;match++){
  s.match=match;startMatch(s,100);
  for(let i=0;i<21;i++){
   s.turn=[0,2,4][i%3];
   finishAnswer(s,s.question.choices.indexOf(s.question.correct),200);
   if(i<20)advance(s,300);
  }
  assert.equal(s.teams[0].total,21);assert.equal(s.teams[0].wins,3);
  assert.equal(s.teams[0].crowns,match);
  assert.equal(s.outcome.winnerName,'Team 1');
  assert.equal(s.phase,match===3?'finished':'matchend');
  const wins=s.completed.at(-1).players.filter(p=>p.wins);
  assert.equal(wins.length,3);assert.equal(wins.reduce((n,p)=>n+p.correct,0),21);
  assert.equal(wins.filter(p=>p.tournament_wins).length,match===3?3:0);
 }
});
