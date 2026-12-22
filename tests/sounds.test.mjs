import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CUES,synthesizeCue,roomCues,SoundPlayer} from '../src/sounds.js';
import worker from '../dist/server/index.js';

test('all eleven original cue waveforms are distinct, audible, finite, and normalized',()=>{
 const samples=[];
 for(const cue of Object.keys(CUES)){
  const {samples:a,sampleRate}=synthesizeCue(cue);
  assert.equal(sampleRate,24000);
  assert.ok(a.length>=sampleRate*.1 && a.length<=sampleRate*3, cue);
  let peak=0,energy=0;
  for(const v of a){assert.ok(Number.isFinite(v),cue);peak=Math.max(peak,Math.abs(v));energy+=v*v}
  assert.ok(peak>=.8&&peak<.83,cue);
  assert.ok(Math.sqrt(energy/a.length)>.015,cue);
  assert.ok(Math.abs(a[0])<.0001);assert.ok(Math.abs(a.at(-1))<.0001);
  samples.push(a);
 }
 assert.equal(Object.keys(CUES).length,11);
 assert.notDeepEqual(samples[0],samples[1]);
 assert.throws(()=>synthesizeCue('background music'));
});
const lobby={code:'ABCD1234',phase:'lobby',players:[{}],match:1};
const asking={...lobby,phase:'asking',question:{id:'Q1'}};
const review=(outcome)=>({...asking,phase:'review',outcome,lastResult:{questionId:'Q1',outcome}});
test('correct answers applaud, wrong answers fart, and game events have separate sound effects',()=>{
 assert.deepEqual(roomCues(null,lobby),['join']);
 assert.deepEqual(roomCues(lobby,asking),['start']);
 assert.deepEqual(roomCues(asking,review({correct:true})),['applause']);
 assert.deepEqual(roomCues(asking,review({correct:false})),['fart']);
 assert.deepEqual(roomCues(asking,review({timeout:true})),['timeout']);
 assert.deepEqual(roomCues(asking,review({correct:true,roundWin:true})),['applause','round']);
 assert.deepEqual(roomCues(asking,review({correct:true,matchComplete:true,winnerName:'Team 1'})),['applause','match']);
 assert.deepEqual(roomCues(asking,review({correct:false,matchComplete:true})),['fart','end']);
 assert.deepEqual(roomCues(asking,review({correct:true,champion:true})),['applause','champion']);
 assert.deepEqual(roomCues(lobby,{...lobby,players:[{},{}]}),['join']);
 const seen=review({correct:true});
 assert.deepEqual(roomCues(seen,{...seen,rev:45}),[]);
 const next={...asking,question:{id:'Q2'},lastResult:seen.lastResult};
 assert.deepEqual(roomCues(seen,next),['question']);
 assert.deepEqual(roomCues(asking,next),['applause','question']);
 assert.deepEqual(roomCues(asking,{...next,match:2}),['start']);
});
class MockAudioContext{
 constructor(){this.state='suspended';this.currentTime=0;this.destination={};this.starts=[];this.stopCount=0;this.gain={gain:{value:0},connect(){}}}
 createGain(){return this.gain}
 async resume(){this.state='running'}
 createBuffer(channels,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)}}
 createBufferSource(){return {connect(){},disconnect(){},start:time=>this.starts.push(time),stop:()=>this.stopCount++}}
}
test('sound engine unlocks, schedules cues in order, adjusts volume and cancels when muted',async()=>{
 const p=new SoundPlayer(MockAudioContext);
 p.configure(true,50);
 assert.equal(await p.unlock(),true);
 assert.equal(p.context.gain.gain.value,.325);
 assert.equal(await p.play(['applause','round']),true);
 assert.equal(p.context.starts.length,2);
 assert.ok(p.context.starts[1]-p.context.starts[0]>1.55);
 p.configure(true,20);assert.equal(p.context.gain.gain.value,.13);
 p.configure(false,20);assert.equal(p.context.stopCount,2);assert.equal(p.context.gain.gain.value,0);
 assert.equal(await p.play('fart'),false);
 p.configure(true,0);assert.equal(await p.play('applause'),false);
 p.configure(true,70);assert.equal(await p.play('fart'),true);
 assert.equal(p.context.starts.length,3);
});
test('deployed page uses the new audio module with no external audio dependencies',async()=>{
 const html=await worker.fetch(new Request('https://trivia.example/'),{});
 assert.match(await html.text(),/Version 6\.0/);
 const client=await worker.fetch(new Request('https://trivia.example/client.js?v=6'),{});
 const code=await client.text();
 assert.match(code,/import \{CUES,SoundPlayer,roomCues\} from '\/sounds\.js\?v=6'/);
 assert.match(code,/roomCues\(old,r\)/);
 const sounds=await worker.fetch(new Request('https://trivia.example/sounds.js?v=6'),{});
 assert.equal(sounds.status,200);assert.match(sounds.headers.get('Content-Type'),/javascript/);
 assert.match(await sounds.text(),/function applause/);
});
