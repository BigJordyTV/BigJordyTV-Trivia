import {CUES,SoundPlayer,roomCues} from '/sounds.js?v=6';
const main=document.querySelector('#main'),ann=document.querySelector('#announcement'),errBox=document.querySelector('#error');
const DIFFICULTIES=['Easy','Medium','Hard','Genius'];
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const storage={get(key){try{return localStorage.getItem(key)}catch{return null}},set(key,value){try{localStorage.setItem(key,value)}catch{}}};
let warnedQuestion=null;
let token=storage.get('bjtv-token');if(!token||!/^[a-zA-Z0-9-]{26,80}$/.test(token)){token=crypto.randomUUID();storage.set('bjtv-token',token)}
let settings={sound:true,volume:45,scale:100,contrast:false,announce:true,review:25};
try{settings={...settings,...JSON.parse(storage.get('bjtv-settings')||'{}')}}catch{}
let profile={name:'Player',questions:[],categoryCounts:[],baseCount:2599},room=null,screen='home',polling=null,syncing=false,pending=false,viewSerial=0,clockTimer,editorId=null,homeConfig={mode:'online',category:'All categories',difficulty:'Mixed',questionLimit:100,championship:false,listed:true,teamPlay:false};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const accuracy=(c,a)=>a?Math.round(c/a*100)+'%':'—';
const options=(values,selected)=>values.map(v=>'<option value="'+esc(v)+'"'+(v===selected?' selected':'')+'>'+esc(v)+'</option>').join('');
const focusHeading=()=>{let h=main.querySelector('h1, h2');if(h){h.tabIndex=-1;h.focus({preventScroll:false})}};
const say=message=>{if(settings.announce){ann.textContent='';requestAnimationFrame(()=>{ann.textContent=message})}};
function clearError(){errBox.hidden=true;errBox.textContent=''}
function error(e){errBox.textContent=e?.message||String(e);errBox.hidden=false}
async function api(path,data={}){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(data)});
 let json;try{json=await r.json()}catch{throw Error('The game server is unavailable. Try again.')}
 if(!r.ok)throw Error(json.error||'Request failed. Please try again.');return json;
}
const soundPlayer=new SoundPlayer(window.AudioContext||window.webkitAudioContext);
const playSound=names=>soundPlayer.play(names);
// Start the audio context within a real user gesture, before any asynchronous request.
// This also supports keyboard and screen-reader activation.
for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,()=>{void soundPlayer.unlock()},{capture:true});
function applySettings(){soundPlayer.configure(settings.sound,settings.volume);document.documentElement.style.setProperty('--scale',settings.scale/100);document.body.classList.toggle('high-contrast',settings.contrast);storage.set('bjtv-settings',JSON.stringify(settings))}
function nav(target){
 soundPlayer.stop();screen=target;viewSerial++;clearError();clearInterval(polling);clearInterval(clockTimer);polling=clockTimer=null;
 for(let k of ['home','stats','editor','settings']){let b=$('#nav-'+k);if(k===target||(target==='room'&&k==='home'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
}
function action(button,fn){if(button)button.addEventListener('click',fn)}
function submit(form,fn){form?.addEventListener('submit',e=>{e.preventDefault();fn(new FormData(form))})}
async function busy(fn){if(pending)return;pending=true;clearError();try{await fn()}catch(e){error(e)}finally{pending=false}}
async function loadProfile(){profile=await api('profile');return profile}
function categoryOptions(difficulty,selected){
 let list=profile.categoryCounts.filter(x=>difficulty==='Mixed'?Object.values(x.counts).some(n=>n>0):x.counts[difficulty]>0).map(x=>x.category);
 if(!list.includes(selected))selected='All categories';
 return options(['All categories',...list],selected);
}
function availableCount(difficulty,category){
 return profile.categoryCounts.filter(x=>category==='All categories'||x.category===category).reduce((sum,x)=>sum+(difficulty==='Mixed'?Object.values(x.counts).reduce((a,b)=>a+b,0):x.counts[difficulty]||0),0);
}
function syncQuestionCount(){
 const count=$('#question-count'),available=availableCount($('#difficulty').value,$('#category').value);
 count.max=String(Math.max(1,available));
 count.disabled=!available;
 const current=Math.trunc(Number(count.value))||100;
 count.value=String(Math.max(1,Math.min(current,available||1)));
 $('#question-count-help').textContent=available.toLocaleString()+' unique questions available. A match may finish earlier when someone wins.';
 $('#create .primary').disabled=!available;
}
async function home(focus=true){
 nav('home');let serial=viewSerial;
 main.innerHTML='<h1>Big Jordy TV <em>Trivia</em></h1><p>Loading your player profile…</p>';
 try{await loadProfile()}catch(e){error(e)}
 if(serial!==viewSerial)return;
 main.innerHTML='<div class="hero"><h1>Big Jordy TV <em>Trivia</em></h1><p>'+profile.baseCount.toLocaleString()+' built-in questions. Play solo, invite friends, or take on computer opponents.</p></div>'+
 '<section aria-labelledby="profile-title"><h2 id="profile-title">Player profile</h2><form id="profile-form"><div class="inline"><div class="field"><label for="display-name">Your display name</label><input id="display-name" name="name" maxlength="32" required autocomplete="nickname" value="'+esc(profile.name)+'"></div><button type="submit">Save name</button></div></form><p id="profile-feedback" role="status" class="muted">Your name is used for every table you join or create.</p></section>'+
 '<div class="grid wide"><section aria-labelledby="create-title"><h2 id="create-title">Create a game table</h2><form id="create">'+
 '<div class="field"><label for="mode">Game mode</label><select id="mode" name="mode">'+options(['Online room','Local pass-and-play','Solo challenge'],homeConfig.mode==='local'?'Local pass-and-play':homeConfig.mode==='solo'?'Solo challenge':'Online room')+'</select></div>'+
 '<div class="grid"><div class="field"><label for="difficulty">Question difficulty</label><select id="difficulty" name="difficulty">'+options(['Mixed',...DIFFICULTIES],homeConfig.difficulty)+'</select></div>'+
 '<div class="field"><label for="category">Category</label><select id="category" name="category">'+categoryOptions(homeConfig.difficulty,homeConfig.category)+'</select></div></div>'+
 '<div class="field"><label for="question-count">Maximum questions per match</label><input id="question-count" type="number" name="questionLimit" min="1" step="1" required value="'+homeConfig.questionLimit+'" aria-describedby="question-count-help"><small id="question-count-help"></small></div>'+
 '<div id="multi-options"><div class="field"><label for="team-play">Competition format</label><select id="team-play" name="teamPlay">'+options(['Individual players','Teams of three'],homeConfig.teamPlay?'Teams of three':'Individual players')+'</select><small id="team-help"></small></div><label class="checkbox"><input type="checkbox" name="championship" '+(homeConfig.championship?'checked':'')+'> Championship series (first to three match wins)</label><div id="listed-option" class="field"><label for="visibility">Table access</label><select id="visibility" name="visibility">'+options(['Public table','Private table'],homeConfig.listed?'Public table':'Private table')+'</select><small id="visibility-help"></small></div></div>'+
 '<button class="primary" type="submit">Create table</button></form><p class="muted spaced">Individual tables hold up to 20 players. Team tables hold up to 18. Add computer opponents directly at the table.</p></section>'+
 '<div><section aria-labelledby="public-title"><div class="table-header"><h2 id="public-title">Public tables</h2><button id="refresh-rooms">Refresh</button></div><p>Join any available public table without a code.</p><div id="open-tables">Loading available tables…</div></section>'+
 '<section aria-labelledby="private-title"><h2 id="private-title">Private tables</h2><p>Enter the three-digit code from the host.</p><form id="join"><div class="field"><label for="invite-code">Private table code</label><input id="invite-code" name="code" maxlength="3" minlength="3" pattern="[0-9]{3}" inputmode="numeric" required autocomplete="off"></div><button class="primary" type="submit">Join private table</button></form></section></div></div>'+
 (room?'<section><h2>Your current table</h2><p>'+esc(room.organizer)+'’s table · '+esc(room.phase)+'</p><button id="resume">Return to table</button></section>':'');
 const mode=$('#mode'),difficulty=$('#difficulty'),category=$('#category');
 function syncMode(){
  let solo=mode.value==='Solo challenge';$('#multi-options').hidden=solo;$('#listed-option').hidden=mode.value!=='Online room';$('#create .primary').textContent=solo?'Start solo challenge':'Create table';
  $('#team-play').disabled=solo;$('#team-help').textContent=$('#team-play').value==='Teams of three'?'Two to six teams of exactly three players. Teams share points and take turns.':'Up to 20 individual players.';
  $('#visibility-help').textContent=$('#visibility').value==='Private table'?'Only visitors with your three-digit code can join.':'Anyone on the site can join while seats are available.';
 }
 mode.onchange=syncMode;$('#team-play').onchange=syncMode;$('#visibility').onchange=syncMode;syncMode();
 difficulty.onchange=()=>{category.innerHTML=categoryOptions(difficulty.value,category.value);syncQuestionCount()};
 category.onchange=syncQuestionCount;syncQuestionCount();
 submit($('#create'),d=>busy(async()=>{
  const rawMode=d.get('mode'),m=rawMode==='Solo challenge'?'solo':rawMode==='Local pass-and-play'?'local':'online';
  homeConfig={mode:m,category:d.get('category'),difficulty:d.get('difficulty'),questionLimit:Number(d.get('questionLimit')),championship:!!d.get('championship'),listed:d.get('visibility')!=='Private table',teamPlay:m!=='solo'&&d.get('teamPlay')==='Teams of three'};
  await saveName();const r=await api('create',{...homeConfig,reviewSeconds:settings.review});openRoom(r,true);
 }));
 submit($('#profile-form'),()=>busy(async()=>{await saveName();$('#profile-feedback').textContent='Saved as '+profile.name+'.'}));
 submit($('#join'),d=>joinRoom(d.get('code'),true));
 action($('#refresh-rooms'),listRooms);action($('#resume'),()=>openRoom(room));listRooms();polling=setInterval(listRooms,10000);
 if(focus)focusHeading();

}
async function saveName(){
 const input=$('#display-name');
 const name=input?.value.trim();
 if(!name){input?.focus();throw Error('Enter your display name first.')}
 if(name!==profile.name)profile=await api('profile',{action:'name',name});
 if(input)input.value=profile.name;
}
async function listRooms(){
 let el=$('#open-tables');if(!el)return;
 try{
  let {rooms}=await api('rooms');if(!el.isConnected)return;
  const markup=rooms.length?'<ul class="room-list">'+rooms.map(r=>'<li><strong>'+esc(r.host)+'’s table</strong><span>'+r.count+' of '+r.capacity+' seats · '+(r.teamPlay?'Teams of three':'Individual players')+' · '+esc(r.difficulty)+' · '+esc(r.category)+(r.championship?' · Championship':'')+'</span><div class="actions"><button class="join-open" id="join-'+r.code+'" data-code="'+r.code+'">Join '+esc(r.host)+'’s table</button></div></li>').join('')+'</ul>':'<p class="empty">No public tables are available right now.</p>';
  if(el.dataset.markup===markup)return;el.dataset.markup=markup;
  const oldFocus=el.contains(document.activeElement)?document.activeElement.id:null;
  el.innerHTML=markup;
  all('.join-open').forEach(b=>b.onclick=()=>joinRoom(b.dataset.code,false));
  if(oldFocus)(document.getElementById(oldFocus)||$('#refresh-rooms')).focus({preventScroll:true});
 }catch(e){if(el.isConnected){delete el.dataset.markup;el.textContent='Public tables are unavailable. Try refreshing the list.'}}
}
async function joinRoom(code,isPrivate){await busy(async()=>{await saveName();const r=await api('room',{code:String(code).trim().toUpperCase(),action:isPrivate?'joinPrivate':'join'});openRoom(r,true)})}
function openRoom(r,enter=false){nav('room');room=r;if(enter)void playSound(roomCues(null,r));storage.set('bjtv-last-room',r.code);renderRoom(true);polling=setInterval(syncRoom,1500)}
async function syncRoom(){
 if(screen!=='room'||pending||syncing||!room)return;
 syncing=true;
 const code=room.code,serial=viewSerial;
 try{
  const r=await api('room',{code,action:'get'});
  if(serial!==viewSerial||screen!=='room'||room?.code!==code)return;
  if(r.rev>room.rev)acceptRoom(r,false);
 }catch(e){if(serial===viewSerial)error(e)}
 finally{syncing=false}
}
function acceptRoom(r,force=false){
 let old=room;if(old&&old.code===r.code&&r.rev<=old.rev&&!force)return;room=r;
 let transition=!old||old.phase!==r.phase||old.question?.id!==r.question?.id||old.match!==r.match;
 const cues=roomCues(old,r);if(cues.length)void playSound(cues);
 if(transition){if(r.outcome&&r.phase!=='asking'){say(r.outcome.player+': '+(r.outcome.timeout?'Time expired.':r.outcome.correct?'Correct.':'Incorrect.')+' The answer is '+r.outcome.answer)}else if(r.phase==='asking'){say('New question. '+(r.players.find(p=>p.id===r.turn)?.name||'Player')+'’s turn.'+(r.teamPlay?' Team '+r.players.find(p=>p.id===r.turn)?.team+'.':''))}}else if(r.players.length!==old?.players.length)say('Table updated. '+r.players.length+' participants.');
 renderRoom(transition||force);
}
async function roomAction(actionName,data={},focus=false){
 await busy(async()=>{let r=await api('room',{code:room.code,action:actionName,...data});if(screen==='room'&&r.code===room?.code)acceptRoom(r,focus)});
}
function rosterItem(p){
 const active=p.id===room.turn&&room.phase!=='lobby';
 const editing=room.teamPlay&&room.phase==='lobby'&&(room.isHost||room.mine.includes(p.id));
 const teamOptions=Array.from({length:6},(_,i)=>i+1).map(id=>({id,full:(room.teams.find(t=>t.id===id)?.members.length||0)>=3})).map(t=>'<option value="'+t.id+'"'+(t.id===p.team?' selected':t.full?' disabled':'')+'>Team '+t.id+(t.full&&t.id!==p.team?' (full)':'')+'</option>').join('');
 return '<li class="'+(active?'active':'')+'"><strong>'+esc(p.name)+'</strong><div class="meta">'+(p.kind==='bot'?'Computer · '+esc(p.difficulty):p.kind==='local'?'Local player':room.mine.includes(p.id)?'You':'Online player')+(active?' · Current turn':'')+'</div>'+
 (room.phase==='lobby'?'<div>Ready</div>':'<div class="points">'+p.total+' '+(room.teamPlay?'individual':'total')+' points</div>')+
 (room.phase==='lobby'||room.teamPlay?'':room.mode==='solo'?'<div>'+p.attempts+' questions answered</div>':'<div>Round: '+p.points+' of 7</div><div>'+p.wins+' rounds won'+(room.championship?' · '+p.crowns+' matches won':'')+'</div>')+
 (editing?'<div class="field spaced"><label for="team-'+p.id+'">'+esc(p.name)+'’s team</label><select id="team-'+p.id+'" data-player-team="'+p.id+'">'+teamOptions+'</select></div>':'')+
 (room.isHost&&room.phase==='lobby'&&['bot','local'].includes(p.kind)?'<button id="remove-'+p.id+'" data-remove="'+p.id+'" aria-label="Remove '+esc(p.name)+'">Remove</button>':'')+'</li>';
}
function rosterHtml(){
 if(!room.teamPlay)return '<ul class="roster">'+room.players.map(rosterItem).join('')+'</ul>';
 return room.teams.map(t=>'<div class="panel team-panel"><h3>'+esc(t.name)+' ('+t.members.length+' of 3 players)</h3>'+
 (room.phase==='lobby'?'':'<p class="points">'+t.total+' total points · '+t.points+' of 7 round points · '+t.wins+' rounds won'+(room.championship?' · '+t.crowns+' matches won':'')+'</p>')+
 '<ul class="roster">'+t.members.map(id=>room.players.find(p=>p.id===id)).filter(Boolean).map(rosterItem).join('')+'</ul></div>').join('');
}
function botControls(){
 if(!room.isHost||room.mode==='solo'||!['lobby','review'].includes(room.phase)||(room.championship||room.teamPlay)&&room.phase!=='lobby'||room.players.length>=room.capacity)return '';
 return '<div class="panel"><h3>Add computer opponents</h3><form id="add-bots"><div class="grid"><div class="field"><label for="bot-count">Number of bots</label><select id="bot-count" name="count">'+options(Array.from({length:room.capacity-room.players.length},(_,i)=>String(i+1)),'1')+'</select></div><div class="field"><label for="bot-level">Bot skill</label><select id="bot-level" name="difficulty">'+options(DIFFICULTIES,'Medium')+'</select></div></div><button id="add-bot-submit" type="submit" class="primary">Add bot opponents</button></form><p class="muted">Available seats: '+(room.capacity-room.players.length)+'. Bots answer automatically on their turns.</p></div>';
}
function timerMarkup(review=false){
 if(room.mode!=='solo')return '';
 let remaining=room.paused!=null?Math.ceil(room.paused/1000):Math.max(0,Math.ceil((room.deadline-Date.now())/1000));
 return '<p class="clock">'+(review?'Next question in':'Time left')+' <span id="clock" role="timer" aria-live="off">'+fmt(remaining)+'</span>'+(room.paused!=null?' (paused)':'')+'</p><div class="actions"><button id="check-time">Check time</button>'+(review?'<button id="pause">'+(room.paused!=null?'Resume review':'Pause review')+'</button><button id="next">Next question now</button>':'')+'</div>';
}
function updateClock(){
 clearInterval(clockTimer);let clock=$('#clock');if(!clock)return;
 const tick=()=>{if(!clock.isConnected)return;let left=room.paused!=null?Math.ceil(room.paused/1000):Math.max(0,Math.ceil((room.deadline-Date.now())/1000));clock.textContent=fmt(left);if(left<=10&&left>0&&room.phase==='asking'&&warnedQuestion!==room.question.id){warnedQuestion=room.question.id;void playSound('warning');say('Ten seconds or less remaining.')}};
 tick();clockTimer=setInterval(tick,250);
}
function renderRoom(focus=false){
 const oldFocus=document.activeElement?.id;
 const draft=Object.fromEntries(['bot-count','bot-level','local-name'].map(id=>[id,document.getElementById(id)?.value]));
 const p=room.players.find(p=>p.id===room.turn),myTurn=room.mine.includes(room.turn)&&p?.kind!=='bot',o=room.outcome;
 let titles={lobby:'Game table',asking:'Question '+room.questionNumber,review:'Answer review',matchend:'Match complete',finished:room.championship?'Championship complete':'Game complete'};
 let body='';
 if(room.phase==='lobby'){
   body='<section><h2 tabindex="-1">Waiting room</h2><p>'+room.players.length+' of '+room.capacity+' seats filled. '+(room.isHost?'Invite friends, add computer opponents, then start when everyone is ready.':'The host will start when everyone is ready.')+'</p>'+(room.teamPlay?'<p>'+ (room.teamReady?'All teams are ready.':'At least two complete teams of three are required. Use the team selectors below to choose teams.')+'</p>':'')+botControls()+
   (room.isHost&&room.mode==='local'&&room.players.length<room.capacity?'<form id="local-player"><div class="field"><label for="local-name">Local player name</label><input id="local-name" name="name" required maxlength="32"></div><button id="add-local-submit">Add local player</button></form>':'')+
   (room.isHost?'<button class="primary spaced" id="start" '+(room.players.length<2||room.teamPlay&&!room.teamReady?'disabled':'')+'>Start '+(room.championship?'championship':'match')+'</button>':'')+'</section>';
 }else if(room.phase==='asking'){
   body='<section class="question" aria-labelledby="question-heading"><p class="eyebrow">'+esc(room.question.category)+' · '+esc(room.question.difficulty)+'</p><p><strong>'+esc(p?.name)+'’s turn'+(room.teamPlay?' (Team '+p.team+')':'')+'</strong> · '+(myTurn?'Choose an answer.':p?.kind==='bot'?'The computer is thinking.':'Waiting for the current player.')+'</p><h2 id="question-heading" tabindex="-1">'+esc(room.question.text)+'</h2><div class="answers">'+room.question.choices.map((a,i)=>'<button type="button" class="answer" id="answer-'+(i+1)+'" data-choice="'+i+'" aria-keyshortcuts="'+(i+1)+'"'+(!myTurn?' disabled':'')+'>'+esc(a)+'</button>').join('')+'</div>'+timerMarkup()+'</section>';
 }else if(room.phase==='review'||room.phase==='matchend'||room.phase==='finished'){
   let heading=o?.timeout?'Time’s up.':o?.correct?'Correct answer!':'Incorrect answer.';
   if(o?.matchComplete||o?.matchWin){
    const winner=o.winnerName??(o.matchWin?o.player:null);
    heading=winner?esc(winner)+(o.champion?' is the champion!':' wins the match!'):room.mode==='solo'?'Solo challenge complete':'Match tied';
   }
   body='<section aria-labelledby="review-heading"><h2 id="review-heading" tabindex="-1">'+heading+'</h2><p class="answer-feedback '+(o?.correct?'correct':'incorrect')+'">'+esc(o?.player)+': '+(o?.timeout?'Time expired.':o?.correct?'Correct.':'Incorrect.')+' The correct answer is '+esc(o?.answer)+'.</p><p>'+esc(room.question.text)+'</p>'+(o?.selected?'<p>Selected answer: '+esc(o.selected)+'.</p>':'')+(o?.roundWin?'<p>'+esc(o.roundWinner||o.player)+' wins round '+o.round+'.</p>':'')+(o?.reason==='questionLimit'?'<p>All '+room.questionNumber+' selected questions have been answered. '+(room.mode==='solo'?'You scored '+room.players[0].correct+' correct answers.':o.winnerName?'The winner has the highest score (round wins break a points tie).':'The highest scores and round wins are tied.')+'</p>':'');
   if(room.phase==='review'){
    body+=room.mode==='solo'?timerMarkup(true):((room.isHost||myTurn)?'<button class="primary" id="next">'+(o?.roundWin?'Start next round':'Next question')+'</button>':'<p>Waiting for the host or current player to continue.</p>');
    body+=botControls();
   }else if(room.isHost){body+='<button class="primary" id="new-match">'+(room.phase==='matchend'?'Start championship match '+(room.match+1):'Play another match')+'</button><p class="spaced"><button id="stats-after">View leaderboard</button></p>'}
   else body+='<p>Waiting for the host'+(room.phase==='matchend'?' to start the next championship match.':'.')+'</p>';
   body+='</section>';
 }
 main.innerHTML='<div class="table-header"><div><p class="eyebrow">'+(room.championship?'CHAMPIONSHIP SERIES':room.mode==='solo'?'SOLO CHALLENGE':room.mode==='local'?'LOCAL TABLE':room.listed?'PUBLIC TABLE':'PRIVATE TABLE')+'</p><h1>'+titles[room.phase]+'</h1><p>'+(room.teamPlay?'Teams of three · ':'')+esc(room.category)+' · '+esc(room.difficulty)+(room.phase==='lobby'?' · '+room.questionLimit.toLocaleString()+' questions per match':' · Match '+room.match+' · Round '+room.round+' · Question '+room.questionNumber+' of '+room.questionLimit)+'</p></div><div><button id="leave">Return to play menu</button></div></div>'+
 (room.mode==='online'&&room.phase==='lobby'?(room.listed?'<section><h2>Public table</h2><p>Anyone can join from the public tables list. No invitation code required.</p></section>':room.privateCode?'<section><div class="table-header"><div><h2>Private table code</h2><span class="room-code" aria-label="Private table code '+room.privateCode.split('').join(' ')+'">'+room.privateCode+'</span></div><button id="copy-code">Copy code</button></div><p class="muted">Share only this three-digit code with your guests.</p><p id="copy-feedback" role="status"></p></section>':'<section><h2>Private table</h2><p>This older table does not have a three-digit code. Create a new table to invite new players.</p></section>'):'')+
 body+'<section><h2>Table scoreboard</h2>'+rosterHtml()+(room.championship?'<p class="muted">First to three match wins becomes champion. Standings carry across matches.</p>':'')+'</section>';
 action($('#leave'),()=>home());
 action($('#copy-code'),()=>copy(room.privateCode,'Private table code copied.'));
 action($('#start'),()=>roomAction('start'));
 action($('#next'),()=>roomAction('next',{question:room.question.id}));
 action($('#pause'),()=>roomAction('pause',{question:room.question.id}));
 action($('#new-match'),()=>roomAction('newMatch'));
 action($('#stats-after'),stats);
 action($('#check-time'),()=>{let s=room.paused!=null?Math.ceil(room.paused/1000):Math.max(0,Math.ceil((room.deadline-Date.now())/1000));say(Math.floor(s/60)+' minutes '+s%60+' seconds remaining'+(room.paused!=null?', paused.':'.'))});
 submit($('#add-bots'),d=>roomAction('addBot',{count:Number(d.get('count')),difficulty:d.get('difficulty')}));
 submit($('#local-player'),d=>roomAction('addLocal',{name:d.get('name')}));
 all('[data-player-team]').forEach(el=>el.onchange=async()=>{await roomAction('setTeam',{id:el.dataset.playerTeam,team:Number(el.value)});if(el.isConnected)el.value=String(room.players.find(p=>p.id===el.dataset.playerTeam)?.team||1)});
 all('[data-remove]').forEach(b=>b.onclick=()=>roomAction('removeBot',{id:b.dataset.remove}));
 all('[data-choice]').forEach(b=>b.onclick=()=>roomAction('answer',{question:room.question.id,choice:Number(b.dataset.choice)}));
 for(const [id,value] of Object.entries(draft)){const el=document.getElementById(id);if(!focus&&el&&value!=null){if(id==='bot-count')el.value=String(Math.min(Number(value),room.capacity-room.players.length));else el.value=value;}}
 updateClock();
 if(focus){let h=$('#question-heading')||$('#review-heading')||main.querySelector('h1');h.tabIndex=-1;h.focus()}
 else if(oldFocus&&document.getElementById(oldFocus))document.getElementById(oldFocus).focus({preventScroll:true});else if(oldFocus&&oldFocus!=='main'){const h=main.querySelector('h1');h.tabIndex=-1;h.focus({preventScroll:true})}
}
async function copy(value,msg){try{await navigator.clipboard.writeText(value);say(msg);const b=$('#copy-feedback');if(b)b.textContent=msg}catch{error('Automatic copying is unavailable. Use the three-digit code shown on the table.')}}
async function stats(){
 nav('stats');let serial=viewSerial;main.innerHTML='<h1>Player statistics &amp; leaderboard</h1><p>Loading statistics…</p>';focusHeading();
 try{const data=await api('leaderboard');if(serial!==viewSerial)return;const m=data.my;
 main.innerHTML='<h1>Player statistics &amp; leaderboard</h1><section><h2>Your results</h2><p class="muted">Completed matches on this profile.</p><div class="stats">'+[['Matches',m.matches],['Match wins',m.wins],['Championships',m.championships],['Correct',m.correct],['Answers',m.attempts],['Accuracy',accuracy(m.correct,m.attempts)]].map(([l,v])=>'<div class="stat"><b>'+v+'</b>'+l+'</div>').join('')+'</div></section><section><div class="table-header"><h2>Global leaderboard</h2><button id="refresh-stats">Refresh</button></div><p>Ranked by championships, match wins, then correct answers.</p><div class="table-wrap">'+(data.board.length?'<table><caption class="visually-hidden">Top 50 players</caption><thead><tr>'+['Rank','Player','Matches','Wins','Championships','Correct','Accuracy'].map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+data.board.map((p,i)=>'<tr><td>'+(i+1)+'</td><th scope="row">'+esc(p.name)+'</th><td>'+p.matches+'</td><td>'+p.wins+'</td><td>'+p.championships+'</td><td>'+p.correct+'</td><td>'+accuracy(p.correct,p.attempts)+'</td></tr>').join('')+'</tbody></table>':'<p>No completed matches yet. Play a match to appear here.</p>')+'</div></section>';action($('#refresh-stats'),stats);focusHeading();
 }catch(e){if(serial===viewSerial)error(e)}
}
async function editor(editId=null){
 nav('editor');editorId=editId;let serial=viewSerial;main.innerHTML='<h1>Question editor</h1><p>Loading your questions…</p>';
 try{await loadProfile()}catch(e){error(e)}if(serial!==viewSerial)return;
 const edit=profile.questions.find(q=>q.id===editId);
 main.innerHTML='<h1>Question editor</h1><p>Add your own multiple-choice trivia questions and category names. Your questions are included in every new table you host.</p><div class="grid wide"><section><h2>'+(edit?'Edit question':'Add a question')+'</h2><form id="question-form"><div class="field"><label for="q-category">Category (existing or new)</label><input id="q-category" name="category" list="category-names" required maxlength="45" value="'+esc(edit?.category||'')+'"><datalist id="category-names">'+profile.categoryCounts.map(c=>'<option value="'+esc(c.category)+'"></option>').join('')+'</datalist></div><div class="field"><label for="q-difficulty">Difficulty</label><select id="q-difficulty" name="difficulty">'+options(DIFFICULTIES,edit?.difficulty||'Medium')+'</select></div><div class="field"><label for="q-text">Question</label><textarea id="q-text" name="text" required maxlength="250" rows="3">'+esc(edit?.text||'')+'</textarea></div><div class="field"><label for="q-correct">Correct answer</label><input id="q-correct" name="correct" required maxlength="120" value="'+esc(edit?.correct||'')+'"></div>'+[0,1,2].map(i=>'<div class="field"><label for="q-wrong'+i+'">Incorrect answer '+(i+1)+'</label><input id="q-wrong'+i+'" name="wrong'+i+'" required maxlength="120" value="'+esc(edit?.wrong[i]||'')+'"></div>').join('')+'<button class="primary" type="submit">'+(edit?'Save changes':'Save question')+'</button>'+(edit?'<button id="cancel-edit" type="button" class="spaced">Cancel edit</button>':'')+'</form></section><section><h2>Your custom questions ('+profile.questions.length+')</h2><p class="muted">Create up to 150 personal questions. Changes apply to newly created tables, not matches already underway.</p>'+(profile.questions.length?'<ul class="question-list">'+profile.questions.map(q=>'<li><strong>'+esc(q.text)+'</strong><div>'+esc(q.category)+' · '+esc(q.difficulty)+'</div><p>Answer: '+esc(q.correct)+'</p><div class="actions"><button data-edit="'+q.id+'">Edit<span class="visually-hidden"> '+esc(q.text)+'</span></button><button class="danger" data-delete="'+q.id+'">Delete<span class="visually-hidden"> '+esc(q.text)+'</span></button></div></li>').join('')+'</ul>':'<p>No custom questions yet.</p>')+'</section></div>';
 submit($('#question-form'),d=>busy(async()=>{await api('profile',{action:'saveQuestion',question:{id:editorId,category:d.get('category'),difficulty:d.get('difficulty'),text:d.get('text'),correct:d.get('correct'),wrong:[0,1,2].map(i=>d.get('wrong'+i))}});say('Question saved.');await editor()}));
 action($('#cancel-edit'),()=>editor());all('[data-edit]').forEach(b=>b.onclick=()=>editor(b.dataset.edit));all('[data-delete]').forEach(b=>b.onclick=()=>{if(confirm('Delete this custom question?'))busy(async()=>{await api('profile',{action:'deleteQuestion',id:b.dataset.delete});say('Question deleted.');await editor()})});focusHeading();
}
function settingsPage(){
 nav('settings');main.innerHTML='<h1>Accessibility &amp; sound settings</h1><div class="grid"><section><h2>Accessibility</h2><form id="access-form"><div class="field"><label for="text-size">Text size</label><select id="text-size" name="scale">'+options(['100','115','130','150','175','200'],String(settings.scale))+'</select><small>Percentage of the standard text size.</small></div><label class="checkbox"><input type="checkbox" id="contrast" '+(settings.contrast?'checked':'')+'> High-contrast colors</label><label class="checkbox"><input type="checkbox" id="announce" '+(settings.announce?'checked':'')+'> Screen reader status announcements</label><div class="field spaced"><label for="review-length">Solo review period</label><select id="review-length">'+[25,40,60,90].map(n=>'<option value="'+n+'"'+(settings.review===n?' selected':'')+'>'+n+' seconds</option>').join('')+'</select><small>Default: 25 seconds. Applies to newly created solo games.</small></div></form></section><section><h2>Sound</h2><label class="checkbox"><input type="checkbox" id="sound" '+(settings.sound?'checked':'')+'> Play game sound effects</label><div class="field spaced"><label for="volume">Sound volume <span id="volume-readout">'+settings.volume+'%</span></label><input id="volume" type="range" min="0" max="100" step="5" value="'+settings.volume+'"></div><div class="field spaced"><label for="sound-cue">Sound effect to preview</label><select id="sound-cue">'+Object.entries(CUES).map(([id,name])=>'<option value="'+id+'">'+esc(name)+'</option>').join('')+'</select></div><button id="test-sound">Play selected sound</button><p id="sound-feedback" role="status"></p><p class="muted spaced">Sounds only; no background music. Settings are saved on this device.</p></section></div><button id="reset-settings">Restore default settings</button>';
 function update(){settings={scale:Number($('#text-size').value),contrast:$('#contrast').checked,announce:$('#announce').checked,review:Number($('#review-length').value),sound:$('#sound').checked,volume:Number($('#volume').value)};$('#volume-readout').textContent=settings.volume+'%';applySettings()}
 all('#text-size,#contrast,#announce,#review-length,#sound,#volume').forEach(el=>el.addEventListener('change',update));$('#volume').addEventListener('input',update);action($('#test-sound'),async()=>{
  const selected=$('#sound-cue').value,feedback=$('#sound-feedback');
  if(!settings.sound||!settings.volume){feedback.textContent='Enable sound effects and set volume above zero to preview.';return}
  const played=await playSound(selected);
  if(feedback.isConnected)feedback.textContent=played?'Playing '+CUES[selected]+'.':'Playback could not start. Check your browser audio settings and try again.';
 });action($('#reset-settings'),()=>{settings={sound:true,volume:45,scale:100,contrast:false,announce:true,review:25};applySettings();settingsPage();say('Default settings restored.')});focusHeading();
}
document.addEventListener('keydown',e=>{if(screen!=='room'||room?.phase!=='asking'||!room.mine.includes(room.turn)||pending||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;if(/^[1-4]$/.test(e.key)){e.preventDefault();let button=$('[data-choice="'+(Number(e.key)-1)+'"]');if(button&&!button.disabled)button.click()}});
action($('#nav-home'),()=>home());action($('#nav-stats'),stats);action($('#nav-editor'),()=>editor());action($('#nav-settings'),settingsPage);
applySettings();
(async()=>{const last=storage.get('bjtv-last-room');if(last){try{room=await api('room',{code:last,action:'get'})}catch{room=null}}await home(false)})();
