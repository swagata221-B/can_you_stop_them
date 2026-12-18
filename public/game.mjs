import {drillObjectiveFor} from './daily.mjs';
import {DrillWarmup} from './drill-warmup.mjs';
import {placeSpeechBubble} from './speech-bubble.mjs';
import {practiceBest, recordPractice} from './practice.mjs';
import {BADGES, loadBadges, awardBadges} from './badges.mjs';
import {Defense, HERO, ENEMY, STONES, stoneColor, W, H, ROAD, ROW, GATE, GRID, COL, foot, center, COLS, utcDay, TWISTS, twistIndex, twistsFor, squadFor, drillFriendPair, ARENAS, arenaIndex, SHADE, JET, DIVER, SHIELD} from './engine.mjs';
import {CampusMission, campaignMissions, missionBriefs, missions, missionVariant, opKinds} from './missions.mjs';
import {createMissionPanel} from './mission-ui.mjs';
import {RADIO_LINES, WARRIOR_LINES} from './radio-lines.mjs';
import {ZONES, LEVELS, levelIndex, loadProgress, saveStars, isUnlocked, totalStars} from './campaign.mjs';
import {back as sceneBack, front as sceneFront, seasonOf, SEASONS, fogEnemyOpacity} from './scene.mjs';
import {PROF_SVG, roundBriefing, eventLine, resultLine, finaleLine, speaker, drillDialog} from './prof.mjs';
import {placeFor} from './places.mjs';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const ARENA_ICONS={gate:'🏫',night:'🌙',storm:'⛈️',heat:'🔥',fog:'🌫️'};
const TWIST_ICONS=['🏃','🔮','🛡️','⚡','🔗','📦','🗡️','🐝','🪙','🦾','🐜','🍀','⚙️','☄️'];
// how hard each twist and arena makes the day (from playtesting with bots), for the menu's threat meter
const TWIST_DANGER=[3.5,1.5,4.5,1.5,2,1,3,3.5,1.5,4,3.5,1,2.5,2], ARENA_DANGER={gate:0,night:0,storm:-.5,heat:0,fog:.5};
const THREATS=['Chill','Easy','Tricky','Hard','Brutal'];
function threatFor(day){
  const ids=twistsFor(day),ar=ARENAS[arenaIndex(day)];
  const raw=Math.max(...ids.map(i=>TWIST_DANGER[i]))+(ids.length>1?1:0)+ARENA_DANGER[ar.id];
  return Math.max(1,Math.min(5,Math.round(raw)));
}
const TIPS=[
  'Tether’s Web Net freezes a whole lane for 4 seconds. Save it for a big wave.',
  'Zub’s Lightning Storm hits three lanes at once.',
  'Mushi shrugs off robot lasers. Put him in front.',
  'Prisms jump past your first hero. Keep a second one behind.',
  'Skiffs split into two mini-bots when destroyed. Finish them off!',
  'Golden robots drop 3 energy cores. Hit them first.',
  'Fill the Rally bar and press A to heal and charge everyone.',
  'Each lane has one emergency drone. It clears that lane once.',
  'Sell a student (R) to get half its cost back.',
  'Furnaces get faster and angrier at half health.',
  'On weekends two twists stack. Plan for both!',
  'Combos multiply your points. Keep the robots falling.',
  'In Winter Fog, watch the right edge as the mist rolls in.',
  'At night, energy cores give 35 energy. Grab them all.',
];

// ---------------------------------------------------------------- player name: the Reddit username, or a name typed on the web
let playerName='';
function renderName(){
  let chip=by('name-chip');if(!chip)return;
  if(reddit){
    if(chip.tagName==='BUTTON'){
      const label=document.createElement('span');
      label.id=chip.id;
      label.className='chip reddit-name';
      chip.replaceWith(label);
      chip=label;
    }
    chip.textContent=playerName||'Scores use your Reddit username';
    return;
  }
  chip.textContent=playerName?'👋 '+playerName:'👤 Set your name';
}
function editName(){
  if(reddit)return;
  const chip=by('name-chip'),input=document.createElement('input');
  input.className='chip name-input';input.maxLength=18;input.value=playerName;input.placeholder='Your name';input.setAttribute('aria-label','Your name');
  chip.replaceWith(input);input.focus();
  const done=()=>{
    playerName=input.value.replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,18);
    try{localStorage.setItem('mist-player-name',playerName);}catch{}
    input.replaceWith(chip);renderName();
  };
  input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape'){input.value=playerName;input.blur();}});
  input.addEventListener('blur',done,{once:true});
}
// ---------------------------------------------------------------- slot-machine reveal of today's twist
let revealed=false, revealing=false;
function revealTwist(){
  if(revealed||by('menu').hidden)return;
  revealed=revealing=true;
  const ids=twistsFor(date),final=TWISTS[ids[0]],card=by('twist-card');
  let step=0;const steps=16;
  const spin=()=>{
    if(step<steps){
      const i=Math.floor(Math.random()*TWISTS.length);
      by('twist-icon').textContent=TWIST_ICONS[i];by('twist-name').textContent=TWISTS[i].name;
      if(audio&&step%2===0)sfx('orb',{type:0});
      step++;setTimeout(spin,40+step*step*1.6);
    }else{revealing=false;displayDate();card.classList.add('landed');if(audio)sfx('stone');}
  };
  card.classList.remove('landed');by('twist-text').textContent='Rolling today’s twist…';spin();
}
import { sfx, setSfx, unlockSfx, playVictoryClaps, stopVictoryClaps, setAmbience, setAmbienceLevel, loadRadio, playRadio, stopRadio } from './sfx.mjs';
import { refreshBriefing, saveDailyResult } from './daily-ui.mjs';
const by=id=>document.getElementById(id), canvas=by('field'), ctx=canvas.getContext('2d');
let dispatch=null, dispatchTimer=60;
const missionPanel=createMissionPanel(by('field').parentElement,leaveDispatch);
const url=name=>new URL('./assets/'+name,document.baseURI);
const names=['bg1','bg2','purple','cyan'];
for(let i=0;i<8;i++)names.push('hero'+i,'hero'+i+'-attack','hero'+i+'-power','shot'+i);
names.push('hero6-flight','hero7-flight',...ENEMY.map((_,i)=>'foe'+i));
const art=Object.fromEntries(names.map(name=>{
  const img=new Image();img.src=url(name+'.webp');return [name,img];
}));

let subredditName='', joined=false;
let game=null, audio=true, activeTrack=null, clock=0, accumulator=0, shownResult=false, mx=-1,my=-1;
const VICTORY_CLAPS_MS=1700;
const BREACH_SCENE_MS=2600;
let outcomeAt=null;
let date=utcDay();
try { audio = localStorage.getItem('mist-sound') !== 'off'; } catch {}
const { platform, launchMode } = document.documentElement.dataset;
const reddit = platform === 'reddit';
try { if(!reddit)playerName=localStorage.getItem('mist-player-name')||''; } catch {}
let redditPost = null;
let postInfoDate = null;
const siegeNumber = day=>Math.floor((Date.parse(day+'T00:00:00Z')-Date.parse('2026-11-11T00:00:00Z'))/86_400_000)+1;
let community = null, champion = null, seasonLeader = null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Reddit only: the subreddit's shared siege meter, tomorrow's reward and yesterday's champion.
function renderCommunity(){
  const el=document.getElementById('community');
  if(!el)return;
  if(!reddit||!community||community.date!==date){el.hidden=true;return;}
  by('subreddit-card').hidden=false;
  const k=Math.min(1,community.count/community.goal);
  const done=community.count>=community.goal;
  el.innerHTML=(community.shield?`<p class="shield">🛡️ <b>Campus Shield is up!</b> The subreddit hit yesterday’s goal: everyone starts with +${community.bonus} energy today.</p>`:'')+
    `<p class="meter-title"><b>Siege meter</b> · ${community.count.toLocaleString()} / ${community.goal.toLocaleString()} robots stopped by the subreddit today</p>`+
    `<div class="meter"><span style="width:${(k*100).toFixed(1)}%"></span></div>`+
    `<p class="muted">${done?'Goal reached! Campus Shield is up for everyone tomorrow.':'Reach the goal together and everyone starts tomorrow with a Campus Shield (+'+community.bonus+' energy).'}</p>`+
    (champion?`<p class="champion">👑 Yesterday’s champion: <b>u/${esc(champion.name)}</b> · ${Number(champion.score).toLocaleString()}</p>`:'')+
    (seasonLeader?`<p class="champion">${SEASONS[seasonOf(date)].icon} ${SEASONS[seasonOf(date)].name} season leader: <b>u/${esc(seasonLeader.name)}</b> · ${Number(seasonLeader.score).toLocaleString()}</p>`:'');
  el.hidden=false;
}
let clockOffset = 0;

// A tiny battle under the menu: robots walk in, today's squad shoots them, and the player can tap robots to zap them.
const menuLane={foes:[],shots:[],next:.3,fire:.5,talk:1.2,lines:[],last:0,combo:0,lastZap:0,zaps:0,types:[0,2,4],gold:false,scale:1,kills:0};
try{menuLane.zaps=Number(localStorage.getItem('mist-menu-zaps'))||0;}catch{}
const POPS=['POW!','BZZT!','KO!','BOOM!','ZAP!','CLANK!'];
function laneLabel(){const small=innerWidth<651;by('lane-label').innerHTML=menuLane.zaps?(small?`⚡ <b>${menuLane.zaps}</b> zapped`:`⚡ You zapped <b>${menuLane.zaps}</b> · keep tapping!`):(small?'👆 Tap them!':'👆 Tap the robots!');}
const PROF_IDLE=['Those robots? Mine. Long story.', 'Tap a robot. Go on.', 'They were meant to fold laundry.', 'Got 60 seconds? Try the Drill.'];
const PROF_ZAP=['Ooh, crispy!','That one owed me money.','Again! Again!','Bzzzt! Science!','I’ll put that one on the repair list.','Hey! That was my favourite!'];
function profSayMenu(text,mood='happy'){const b=by('menu-prof-bubble');b.classList.remove('pop');void b.offsetWidth;b.textContent=text;b.classList.add('pop');by('menu-prof').querySelector('.prof-svg')?.setAttribute('data-mood',mood);menuLane.talk=7;}
function profIdle(){const ar=ARENAS[arenaIndex(date)],tw=TWISTS[twistIndex(date)];
  const extra=[`Looks like ${ar.name.toLowerCase()} today.`,`Watch for ${tw.name.toLowerCase()}.`];
  const pool=[...PROF_IDLE,...extra];let i;do i=Math.floor(Math.random()*pool.length);while(pool.length>1&&i===menuLane.last);menuLane.last=i;
  profSayMenu(pool[i],Math.random()<.3?'smug':'happy');}
function profReact(){const z=menuLane.zaps;
  if(z===1)profSayMenu('You zapped one! Wait, whose side am I on?','shock');
  else if(z%25===0)profSayMenu(`${z} zaps! Are you sure you’re not a robot?`,'shock');
  else if(z%10===0)profSayMenu(`${z} zaps! Lightning hands! Now try the real thing.`,'shock');
  else if(menuLane.combo>=3)profSayMenu(`Combo ×${menuLane.combo}! My poor robots!`,'worried');
  else if(Math.random()<.35)profSayMenu(PROF_ZAP[Math.floor(Math.random()*PROF_ZAP.length)],Math.random()<.5?'worried':'happy');}
function lanePop(x,y,text,cls=''){const lane=by('stage-lane'),el=document.createElement('span');el.className='lane-pop '+cls;el.textContent=text;el.style.left=x+'px';el.style.bottom=y+'px';lane.append(el);setTimeout(()=>el.remove(),900);}
function laneKill(f,zap){
  if(f.dead)return;f.dead=true;f.el.classList.add('boom');
  const w=f.el.offsetWidth,h=f.el.offsetHeight;
  lanePop(f.x+w/2,h*.45,zap?'ZAP!':POPS[Math.floor(Math.random()*POPS.length)],zap?'zap':'');
  const burst=document.createElement('i');burst.className='lane-burst';burst.style.left=(f.x+w/2)+'px';burst.style.bottom=(h*.35)+'px';by('stage-lane').append(burst);setTimeout(()=>burst.remove(),700);
  sfx('kill',{type:f.t>=4?4:0});if(f.t>=4||zap){const ln=by('stage-lane');ln.classList.remove('shake');void ln.offsetWidth;ln.classList.add('shake');}
  if(zap){const now=performance.now();menuLane.combo=now-menuLane.lastZap<1300?menuLane.combo+1:1;menuLane.lastZap=now;
    if(menuLane.combo>=2)setTimeout(()=>lanePop(f.x+w/2,h*1.05,'COMBO ×'+menuLane.combo,'combo'),120);
    menuLane.zaps++;profReact();try{localStorage.setItem('mist-menu-zaps',String(menuLane.zaps));}catch{}laneLabel();
    const bolt=document.createElement('i');bolt.className='lane-bolt';bolt.style.left=(f.x+w/2)+'px';by('stage-lane').append(bolt);setTimeout(()=>bolt.remove(),450);sfx('lightning');}
  setTimeout(()=>{f.el.remove();},650);
}
function laneSpawn(lane){
  const t=menuLane.types[Math.floor(Math.random()*menuLane.types.length)];
  const el=document.createElement('button');el.type='button';el.className='lane-foe foe'+t+(menuLane.gold&&Math.random()<.25?' gold':'');el.setAttribute('aria-label','Zap this robot');
  el.style.setProperty('--s',menuLane.scale);el.innerHTML=`<img src="./assets/foe${t}.webp" alt="" draggable="false">`;
  const f={el,t,x:lane.clientWidth+10,hp:[4,2,5,0,7,10][t]||4,speed:(t===1?110:t===5?42:60)*(.85+Math.random()*.3),dead:false};
  el.addEventListener('pointerdown',()=>laneKill(f,true));
  lane.append(el);menuLane.foes.push(f);
}
function laneTick(dt){
  const lane=by('stage-lane');if(!lane.clientWidth||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const L=menuLane;L.foes=L.foes.filter(f=>!f.dead||f.el.isConnected);
  const alive=L.foes.filter(f=>!f.dead).sort((a,b)=>a.x-b.x);
  if((L.next-=dt)<=0&&alive.length<5){laneSpawn(lane);L.next=.9+Math.random()*.9;}
  if((L.talk-=dt)<=0)profIdle();
  alive.forEach((f,i)=>{const stop=i*24;if(f.x>stop){f.x=Math.max(stop,f.x-f.speed*dt);f.el.classList.remove('bash');}else f.el.classList.add('bash');f.el.style.transform=`translateX(${f.x}px)`;});
  const laneBox=lane.getBoundingClientRect();
  if((L.fire-=dt)<=0){
    L.fire=.55+Math.random()*.5;
    const target=alive.find(f=>f.x<lane.clientWidth*.62); // let them walk in a bit first
    const heroes=[...document.querySelectorAll('#stage-heroes .stage-unit')];
    if(target&&heroes.length){
      const fig=heroes[Math.floor(Math.random()*heroes.length)],img=fig.querySelector('img'),t=Number(fig.dataset.t),r=img.getBoundingClientRect();
      img.src=`./assets/hero${t}-attack.webp`;clearTimeout(fig._t);fig._t=setTimeout(()=>{img.src=`./assets/hero${t}.webp`;},260);
      const el=document.createElement('img');el.className='lane-shot';el.src=`./assets/shot${t}.webp`;el.alt='';lane.append(el);
      L.shots.push({el,x:r.right-laneBox.left-10,y:laneBox.bottom-(r.top+r.height*.45),target,t});sfx('shot',{type:t});
    }
  }
  for(const s of L.shots){
    const f=s.target,tx=f.x+f.el.offsetWidth*.35;s.x+=900*dt;
    s.el.style.transform=`translate(${s.x}px,${-s.y}px)`;
    if(s.x>=tx||f.dead){s.done=true;s.el.remove();if(!f.dead){f.hp--;f.el.classList.remove('hit');void f.el.offsetWidth;f.el.classList.add('hit');sfx('hit');if(f.hp<=0)laneKill(f,false);}}
  }
  L.shots=L.shots.filter(s=>!s.done);
}
// The face-off under the menu: today's Drill squad on the left, the robots coming for them on the right.
let stageKey='';
// The cover: a horde waiting in the dark. You only see their eyes, until lightning shows the rest.
const HORDE=[[5,6,.95,.10],[4,22,.7,.16],[2,37,.55,.12],[0,50,.42,.5],[2,62,.6,.12],[5,79,.85,.10],[4,93,.65,.16]]; // type, x%, scale, eye height
let hordeKey='',flashIn=1.1;
function renderHorde(ids){
  const swap=ids.includes(7)?1:0, key=String(swap);if(key===hordeKey)return;hordeKey=key;
  by('menu-horde').innerHTML=HORDE.map(([t,x,sc,eye],i)=>{t=t===0?swap:t;
    return `<div class="horde-bot" style="--x:${x}%;--s:${sc};--eye:${eye};--d:${(i*.83%3).toFixed(2)}s"><img src="./assets/foe${t}.webp" alt=""><i class="eyes"></i></div>`;}).join('');
}
function menuFx(dt){
  if(reducedMotion.matches||(flashIn-=dt)>0)return;
  flashIn=9+Math.random()*5;
  const menu=by('menu');
  menu.classList.remove('flash');void menu.offsetWidth;menu.classList.add('flash');
}
function renderStage(ids){
  renderHorde(ids);
  const key=date+ids.join();if(key===stageKey)return;stageKey=key;
  by('stage-heroes').innerHTML=squadFor(date).map((t,i)=>`<figure class="stage-unit" data-t="${t}" title="${HERO[t].name}" style="--d:${(i*.37).toFixed(2)}s;--c:${HERO[t].color}"><img src="./assets/hero${t}.webp" alt=""></figure>`).join('');
  menuLane.types=ids.includes(7)?[0,1,1,2,4]:[0,0,2,4,5]; // Swarm days bring the fast mini-bots
  menuLane.gold=ids.includes(8);menuLane.scale=ids.includes(9)?1.18:ids.includes(10)?.8:1;
}
function displayDate(){
  renderBadgeChip();
  const now=Date.now()+clockOffset;
  date=utcDay(new Date(now));
  by('date-menu').textContent='Daily Siege #'+siegeNumber(date);
  const tw=TWISTS[twistIndex(date)], ar=ARENAS[arenaIndex(date)], season=SEASONS[seasonOf(date)];
  by('arena-card').dataset.arena=ar.id;
  const place=placeFor(date);
  by('arena-icon').textContent=place.icon;by('arena-name').textContent=place.name+' · '+ar.name;by('arena-text').textContent=ar.text;by('arena-card').title=`${place.name}. ${ar.name}: ${ar.text}`;
  const ids=twistsFor(date), tw2=ids[1]===undefined?null:TWISTS[ids[1]];
  if(!revealing){
    by('twist-icon').textContent=TWIST_ICONS[ids[0]]+(tw2?TWIST_ICONS[ids[1]]:'');
    by('twist-name').textContent=tw.name+(tw2?' + '+tw2.name:'');
    by('twist-text').textContent=tw2?tw.text+'. '+tw2.text+'.':tw.text;by('twist-card').title=by('twist-text').textContent;
  }
  renderStage(ids);laneLabel();
  by('twist-label').textContent=tw2?'Full Defense · Double twist':'Full Defense twist';
  by('twist-card').classList.toggle('double',Boolean(tw2));
  const level=threatFor(date);
  by('threat').dataset.level=String(level);
  by('threat-skulls').innerHTML=Array.from({length:5},(_,i)=>`<span class="${i<level?'on':''}">☠</span>`).join('');
  by('threat-name').textContent=THREATS[level-1];
  const tomorrow=utcDay(new Date(Date.parse(date+'T00:00:00Z')+86_400_000)), arT=ARENAS[arenaIndex(tomorrow)];
  const news=[`🤖 BREAKING: robots spotted marching on the MIST campus gate`,`📍 Robots spotted at ${place.name}! ${ARENA_ICONS[ar.id]} ${ar.name}: ${ar.text}`,`🎲 Twist of the day: ${tw.name}${tw2?' + '+tw2.name:''}`,
    `🎓 Prof. Rafi: “Everything is under control. I think.”`,`🛡️ Students on duty: ${squadFor(date).map(t=>HERO[t].name).join(', ')}`,`☠ Threat level: ${THREATS[level-1]}`,`🔮 Tomorrow: ${placeFor(tomorrow).name} · ${arT.name}, twist still secret`];
  const tick=by('ticker-text'), txt=news.join('   ✦   ');
  if(tick.dataset.txt!==txt){tick.dataset.txt=txt;tick.textContent=txt+'   ✦   '+txt+'   ✦   ';}
  by('teaser').innerHTML=`🔮 <b>Tomorrow:</b> ${placeFor(tomorrow).icon} ${placeFor(tomorrow).name} · ${ARENA_ICONS[arT.id]} ${arT.name} · twist <b class="mystery">???</b>`+(twistsFor(tomorrow).length>1?' · <b>double twist weekend!</b>':'');
  renderName();
  by('season-chip').textContent=season.icon+' '+season.name+' season';
  const left=Math.max(0,Date.parse(date+'T00:00:00Z')+86_400_000-now);
  by('countdown-chip').textContent='New siege in '+Math.floor(left/3_600_000)+'h '+Math.floor(left/60_000)%60+'m';
  renderCommunity();
  refreshBriefing(date,now);
}
function loadRedditDaily(){
  const request=new AbortController();
  const timeout=setTimeout(()=>request.abort(),1800);
  return fetch('/api/daily',{cache:'no-store',signal:request.signal}).then(response=>response.ok?response.json():null).then(data=>{
    if(Number.isFinite(data?.now)){
      clockOffset=data.now-Date.now();
      postInfoDate=utcDay(new Date(data.now));
    }
    if(/^t3_[a-z0-9]+$/.test(data?.postId))redditPost=data.postId.slice(3);
    if(typeof data?.subreddit==='string')subredditName=data.subreddit;
    if(data?.community)community=data.community;
    if(data?.champion!==undefined)champion=data.champion;
    if(data?.seasonLeader!==undefined)seasonLeader=data.seasonLeader;
    if(typeof data?.username==='string'&&data.username)playerName='u/'+data.username;
    displayDate();
  }).catch(()=>{}).finally(()=>clearTimeout(timeout));
}
const dailyInfoReady=reddit?loadRedditDaily():Promise.resolve();
displayDate();
setInterval(()=>{
  displayDate();
  if(reddit&&postInfoDate!==date)void loadRedditDaily();
},30_000);

const frame=canvas.parentElement;
const battlefield=document.createElement('div');
battlefield.className='battlefield';
canvas.before(battlefield);battlefield.append(canvas);
const dock=by('touch');
frame.prepend(dock);dock.append(by('coach'));
by('expand').hidden=reddit||!frame.requestFullscreen;
by('expand').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else frame.requestFullscreen?.().catch(()=>{});};
// Big board: on a phone held upright the 16:9 field is tiny, so the whole game frame can turn sideways to fill the screen
// (works even where the app locks the screen to portrait). Turn the phone to play.
const portraitPhone=matchMedia('(pointer:coarse) and (orientation:portrait) and (max-width:700px)');
let sideways=false;
function setSideways(on){sideways=on;frame.classList.toggle('sideways',on);document.body.classList.toggle('sideways-on',on);by('sideways').setAttribute('aria-pressed',String(on));syncBattleHints();fitCanvas();}
function syncSideways(){by('sideways').hidden=!portraitPhone.matches;if(sideways&&!portraitPhone.matches)setSideways(false);}
by('sideways').onclick=()=>setSideways(!sideways);by('sideways-hint').onclick=()=>setSideways(true);by('sideways-exit').onclick=()=>setSideways(false);
portraitPhone.addEventListener?.('change',syncSideways);syncSideways();
const TRACK_FILES={
  // The web build has no drill-scouts track, so the warm-up plays Clash Defiant quietly.
  warmup:reddit?'drill-scouts.mp3':'clash-defiant.mp3',
  approach:'clash-defiant.mp3',
  anthem:'five-armies.mp3',
  final:'volatile-reaction.mp3',
};
const MUSIC_LEVEL=.25, CROSSFADE=460;
const trackCache={};
function track(name){
  if(!trackCache[name]){
    const a=new Audio(url(TRACK_FILES[name]));
    a.loop=true;a.volume=0;a.preload='auto';
    trackCache[name]=a;
  }
  return trackCache[name];
}
function battleTrack(g){
  if(g.warmup)return 'warmup';
  if(g.mode==='drill')return g.stage===3?'final':'anthem';
  if(g.endless)return ['anthem','approach','final'][(g.endlessStage-1)%3];
  if(g.bossShown||g.lvl?.boss&&g.t>=g.lvl.boss)return 'final';
  if(g.level===2)return 'anthem';
  return [1,2,4].includes(g.arenaId)?'approach':'anthem';
}
let fadeFrame=0, musicKey=null, previousKey=null, musicLevel=MUSIC_LEVEL, audioActivated=false;
let radioDucking=false;
const attempts=new Set();
function playTrack(player){
  if(!player.paused||attempts.has(player))return;
  attempts.add(player);
  player.play().catch(()=>{}).finally(()=>attempts.delete(player));
}
function sound(){
  const status=dispatch?.status??game?.status;
  const won=dispatch?dispatch.result?.won:game?.won;
  const key=!audio||!audioActivated||document.hidden||status==='pause'?null
    :status==='result'?won?'anthem':null
    :dispatch?dispatch.info.track:game?battleTrack(game):'approach';
  const celebrating=!dispatch&&status==='result'&&won&&game.heroes.length&&!shownResult;
  const level=celebrating?.035:radioDucking?.085:game?.warmup?(reddit?.17:.1):MUSIC_LEVEL;
  if(!audio||document.hidden||status==='pause')stopRadio();
  if(key===musicKey&&level===musicLevel)return;
  const oldKey=musicKey;
  musicLevel=level;
  musicKey=key;activeTrack=key?track(key):null;
  cancelAnimationFrame(fadeFrame);
  if(!audio||document.hidden){
    for(const player of Object.values(trackCache)){player.pause();player.volume=0;}
    if(oldKey)previousKey=oldKey;
    return;
  }
  if(activeTrack){
    if(key!==previousKey&&key!==oldKey)activeTrack.currentTime=0;
    playTrack(activeTrack);
  }
  const players=Object.values(trackCache).filter(player=>!player.paused||player===activeTrack);
  const volumes=players.map(player=>player.volume);
  const started=performance.now();
  const mix=now=>{
    const progress=Math.max(0,Math.min(1,(now-started)/(celebrating?145:CROSSFADE)));
    players.forEach((player,i)=>{
      const target=player===activeTrack?level:0;
      player.volume=volumes[i]+(target-volumes[i])*progress;
      if(progress===1&&player!==activeTrack)player.pause();
    });
    if(progress<1)fadeFrame=requestAnimationFrame(mix);
  };
  fadeFrame=requestAnimationFrame(mix);
  previousKey=key??oldKey;
}
const audioButton=by('audio');
audioButton.innerHTML=`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 9v6h4l5 4V5L7 9H3Z"/>
  <path class="sound-waves" d="M15.5 8.5a5 5 0 0 1 0 7m2.5-9.5a8.5 8.5 0 0 1 0 12"/>
  <path class="sound-muted" d="m16 10 5 5m0-5-5 5"/>
</svg>`;
function syncAudioButton(){
  const audible=audio&&audioActivated;
  audioButton.setAttribute('aria-pressed',String(audible));
  audioButton.title=audible?'Mute sound':'Turn sound on';
}
function startMusic(event){
  if(!audio||event?.target?.closest?.('#audio'))return;
  if(!audioActivated){audioActivated=true;syncAudioButton();}
  unlockSfx();loadRadio();
  sound();
  if(activeTrack)playTrack(activeTrack);
}
for(const kind of ['pointerdown','keydown','touchstart'])document.addEventListener(kind,startMusic,{passive:true});
syncAudioButton();setSfx(audio);
audioButton.onclick=()=>{
  audio=audioActivated?!audio:true;
  try{localStorage.setItem('mist-sound',audio?'on':'off');}catch{}
  setSfx(audio);
  if(audio)startMusic();
  else sound();
  syncAudioButton();
};
const warmupKey='mist-drill-warmup-v2';
const fullWarmupKey='mist-full-tutorial-request';
let warmupSeen=false, drillPowerTip=false;
try{warmupSeen=localStorage.getItem(warmupKey)==='1';}catch{}
let coached = false;
try { coached = localStorage.getItem('mist-defense-coached') === '1'; } catch {}
const panels=['menu','notice','result','campaign','daily-info'];
const infoPanel=document.createElement('section');
infoPanel.id='daily-info';
infoPanel.className='overlay';
infoPanel.hidden=true;
infoPanel.setAttribute('aria-label','Daily record and community');
const infoBack=document.createElement('button');
infoBack.type='button';
infoBack.textContent='‹ Main menu';
infoPanel.append(infoBack,by('briefing'));
by('menu').after(infoPanel);
const infoButton=document.createElement('button');
infoButton.type='button';
infoButton.className='menu-help';
infoButton.textContent='Daily record';
const menuLinks=document.createElement('div');
menuLinks.className='menu-links';
by('menu-help').before(menuLinks);
menuLinks.append(by('menu-help'),infoButton);
infoButton.onclick=()=>{show('daily-info');infoPanel.scrollTop=0;infoBack.focus({preventScroll:true});};
infoBack.onclick=()=>{show('menu');infoButton.focus({preventScroll:true});};
by('prof-result').before(by('board'));
// Standalone build: the day's best score saved on this device, in place of Reddit's shared leaderboard.
const personalBest=document.createElement('p');
if(!reddit)by('share-text').setAttribute('aria-label','Result to share');
personalBest.id='personal-best';personalBest.className='personal-best';personalBest.hidden=true;
by('mission-result').after(personalBest);
const resultPanel=by('result');
const resultNav=document.createElement('nav');
resultNav.className='result-nav';
resultNav.setAttribute('aria-label','Results views');
const resultButtons=['Score','Leaderboard','Share'].map(label=>{
  const view=label.toLowerCase();
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.dataset.view=view;
  button.setAttribute('aria-controls','result');
  button.onclick=()=>selectResultView(view);
  resultNav.append(button);
  return button;
});
frame.prepend(resultNav);
const badgeToggle=document.createElement('button');
badgeToggle.type='button';
badgeToggle.className='result-badge-toggle';
badgeToggle.textContent='New badges';
badgeToggle.setAttribute('aria-controls','new-badges');
badgeToggle.onclick=()=>badgeToggle.setAttribute('aria-expanded',String(badgeToggle.getAttribute('aria-expanded')!=='true'));
by('new-badges').before(badgeToggle);
function selectResultView(view){
  resultPanel.dataset.view=view;
  resultPanel.scrollTop=0;
  for(const button of resultButtons)button.setAttribute('aria-pressed',String(button.dataset.view===view));
}
function show(id){
  if(cardDrag)endCardDrag(false);
  if(id)clearSquadRadio();
  if(id==='menu'||id==='campaign')stopVictoryClaps();
  if(sideways&&['menu','campaign'].includes(id))setSideways(false);
  window.scrollTo(0,0);
  for(const panel of panels)by(panel).hidden=panel!==id;
  by('briefing').hidden=id!=='daily-info';
  if(id==='result'){
    by('prof-result').hidden=true;
    selectResultView('score');
    badgeToggle.setAttribute('aria-expanded','false');
  }
  document.body.classList.toggle('battle-active',!id&&Boolean(game));
  syncBattleHints();
  document.body.classList.toggle('timed-mission',!id&&Boolean(game?.lvl?.timedMission));
  document.body.classList.toggle('training-drill',!id&&Boolean(game?.warmup));
  warmupPanel.hidden=Boolean(id)||!game?.warmup||game.step==='defend';
  warmupSkip.hidden=Boolean(id)||!game?.warmup||game.step==='ready';
  warmupFlight.hidden=true;
  warmupBoard.hidden=true;
  warmupRotateNote.hidden=true;
  warmupPractice.hidden=true;
  warmupStart.hidden=Boolean(id)||!game?.warmup||game.step!=='ready';
  document.body.classList.toggle('mission-active',id==='dispatch');
  by('touch').hidden=Boolean(id)||!game;
  by('coach').hidden=Boolean(id || !game || coached || game.warmup);
  nextOperation.hidden=!(id==='result'&&dispatch?.practice&&dispatch.result?.won&&nextPracticeId(dispatch.id));
}
// ---------------------------------------------------------------- how to play + student powers
const POWERS=[
  'Fires pulse shots down his lane. <b>Pulse Beam:</b> blasts every robot in the lane.',
  'Web shots slow robots down. <b>Web Net:</b> freezes every robot in his lane for 4 s.',
  'Strong lightning shots. <b>Lightning Storm:</b> zaps robots in his lane and both lanes next to him.',
  'Tough tank who covers 3 lanes and shrugs off robot lasers. <b>Shield Throw:</b> hits nearby lanes and knocks robots back.',
  'Holds the line. <b>Portal:</b> sends every robot in her lane far back down the road.',
  'Support caster. <b>Chaos Hex:</b> hits the 7 robots nearest the gate and marks them, so every hit does +1 damage for 5 s.',
  'Can take flight (wing button or F) and shoot from the sky. <b>Core Beam:</b> blasts the whole lane. Can finish Breaker.',
  'Flies longer than Aj. <b>Photon Blast:</b> the strongest beam, double damage to Breaker.',
];
const ROBOTS=[['Skiff','splits into 2 mini-bots when destroyed'],['Prism','teleports past your first student and brings illusions'],
  ['Furnace','gets faster and angrier at half health'],['Maul','hammer smash stuns students nearby'],['Breaker','the boss: snaps students, summons robots, charges a reactor blast']];
let guideSeen=false;
try { guideSeen = localStorage.getItem('mist-guide-seen') === '1'; } catch {}
let afterGuide=null, pausedForGuide=false;
function buildGuide(){
  const cards=HERO.map((h,i)=>`<div class="hero-card" style="--c:${h.color}"><img src="./assets/hero${i}.webp" alt="" loading="lazy">
    <div><p class="hero-name">${h.name} <span class="cost ${h.level===2?'cyan':''}">${h.cost}</span> <span class="role">${ROLE[i]}</span></p><p>${POWERS[i]}</p></div></div>`).join('');
  by('guide-roster').innerHTML=cards;
  by('guide-robots').innerHTML=ROBOTS.map(([n,t])=>`<li><b>${n}</b> ${t}</li>`).join('');
}
function openGuide(then=null){
  if(dispatch?.status==='play'){missionPanel.toggleHint();return;}
  if(game?.lvl?.timedMission&&game.status==='play'){
    raftHelp.hidden=!raftHelp.hidden;
    return;
  }
  if(game?.status==='play'&&by('guide').hidden){pausedForGuide=true;game.status='pause';halt('pause');sound();}
  afterGuide=then;
  by('guide-close').textContent=then?'Got it, start!':'Got it!';
  replayWarmup.hidden=Boolean(game||dispatch);
  if(!by('guide-roster').children.length)buildGuide();
  by('guide').hidden=false;by('guide').scrollTop=0;by('guide-close').focus({preventScroll:true});
}
by('help').onclick=()=>openGuide();
by('menu-help').onclick=()=>openGuide();
// ---------------------------------------------------------------- Prof. Rafi
document.querySelectorAll('.prof-avatar').forEach(el=>{el.innerHTML=PROF_SVG;});
const profVoice=()=>{if(audio)sfx('blip');};
const profGame=speaker(by('prof-game'),{voice:profVoice}), profResult=speaker(by('prof-result'),{voice:profVoice});
let profNext=0, profHide=null, profResultTimer=null, said={};
let profBriefing=false, briefLines=[], briefStep=0;
// Before each round the professor briefs the arena and twist. The game waits: OK shows the next line, GO starts the round.
let profQuiet=false;
function startRoundBriefing(){
  profQuiet=false;
  if(game.mode==='drill'){
    try{localStorage.setItem('mist-prof-met','1');}catch{}
    briefLines=drillDialog({twist:game.drillTwist?.name,full:false,place:placeFor(game.date).name});
    briefStep=0;profBriefing=true;clearTimeout(profHide);game.status='brief';
    const root=by('prof-game');root.classList.add('dialog');root.hidden=false;showBriefLine();return;
  }
  let met=false;try{met=localStorage.getItem('mist-prof-met')==='1';localStorage.setItem('mist-prof-met','1');}catch{}
  profQuiet=false;
  if(game.endless){
    briefLines=[['Defend each site, then clear the remaining robots to move. Your squad and energy travel with you.', 'happy']];
  } else if(!game.lvl&&met)return; // the daily modes go straight to the countdown; the story is in the campaign
  if(!game.endless)briefLines=game.lvl?game.lvl.intro:roundBriefing({arena:game.arena.id,weekend:game.twists.length>1});
  briefStep=0;profBriefing=true;clearTimeout(profHide);
  game.status='brief';
  const root=by('prof-game');root.classList.add('dialog');root.hidden=false;
  showBriefLine();
}
function showBriefLine(){
  const [line,mood]=briefLines[briefStep];
  profGame.say(line,mood);
  const last=briefStep===briefLines.length-1;
  by('prof-ok').textContent=last?'Start':'Next';by('prof-ok').classList.toggle('go',last);
  by('prof-step').textContent=`${briefStep+1} / ${briefLines.length}`;
  by('prof-ok').focus({preventScroll:true});
}
function briefOk(){
  if(!profBriefing)return;
  if(briefStep<briefLines.length-1){briefStep++;showBriefLine();return;}
  endBriefing();
}
function endBriefing(){
  if(!profBriefing)return;
  profBriefing=false;profGame.stop();by('prof-step').textContent='';
  const root=by('prof-game');root.classList.remove('dialog');root.hidden=true;
  if(game?.status==='brief'){game.status='play';updateTouch();canvas.focus({preventScroll:true});sound();}
  if(dispatch?.status==='ready'){dispatch.start();missionPanel.update();missionPanel.focus();sound();}
  if(game?.endless)callOut(game.endlessSite.name.toUpperCase(),`Twist · ${game.twist.name}`,'#83e3e3',3);
  if(game?.lvl)callOut(`LEVEL ${game.lvl.id}`,`📍 ${ZONES[game.lvl.zone].name} · ${game.lvl.goal}`,'#9fdcff',3);
  profNext=performance.now()+5000;
}
by('prof-ok').onclick=briefOk;
by('prof-skip').onclick=()=>{profQuiet=true;endBriefing();}; // Skip also keeps him quiet for the rest of the run
document.addEventListener('keydown',e=>{
  if(!profBriefing)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();briefOk();}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();profQuiet=true;endBriefing();}
},true);
// Keep battle callouts short and spaced out. Skip quiets them for this run.
function profLine(line,mood,urgent=false){
  if(!game||shownResult||profBriefing||profQuiet||game.status!=='play')return;
  const now=performance.now();
  if(!urgent&&now<profNext)return;
  profNext=now+6500;
  quietSquadRadio(game.t);
  profGame.say(line,mood);
  clearTimeout(profHide);
  profHide=setTimeout(()=>profGame.hide(),Math.max(2300,line.length*42));
}
const duoSeen=()=>{try{return localStorage.getItem('mist-duo-used')==='1';}catch{return false;}};
function profSay(kind,urgent=false){
  const line=eventLine(kind);
  if(line)profLine(line[0],line[1],urgent);
}

if(!reddit)by('name-chip').onclick=editName;
setTimeout(revealTwist,450);

by('guide-back').onclick=()=>by('guide-close').click();
by('guide-close').onclick=()=>{
  by('guide').hidden=true;guideSeen=true;
  if(game?.status==='pause'&&pausedForGuide)by('continue').click();
  pausedForGuide=false;
  try { localStorage.setItem('mist-guide-seen','1'); } catch {}
  const next=afterGuide;afterGuide=null;next?.();
};
// ---------------------------------------------------------------- attract mode: a self-playing battle behind the menu
let demo=null, demoBot=0;
function runDemo(dt){
  if(!demo||(demo.status!=='play'&&demo.status!=='boss'&&demo.status!=='flight')||demo.t>110){
    demo=new Defense(date,'classic',{twists:twistsFor(date),demo:true});
    demo.arenaId=arenaIndex(date);demo.arena=ARENAS[demo.arenaId];demo.orbValue=demo.arenaId===1?35:25;
    demo.t=26;demo.energy[0]=150;demoBot=0; // start mid-battle so there is action right away
    demo.nextSpawn=demo.nextSpawn.map((n,i)=>26+i*1.5);
    for(let i=0;i<7;i++)demo.spawn([0,0,2,4,0,2,5][i],i%5,1300+i*90);
    for(const [type,lane,col] of [[0,1,1],[2,3,1],[3,2,2],[1,0,1]]){demo.selected=type;demo.place(lane,col);}
    demo.selected=null;demo.energy[0]=150;
  }
  if(demo.status!=='play')demo.status='play';
  demo.tick(Math.min(dt,.05));
  demo.events=demo.events.filter(e=>!['boss','level','wave','warn','lose'].includes(e.kind));
  if((demoBot-=dt)>0)return;
  demoBot=.6;
  demo.energy[0]=Math.max(demo.energy[0],160); // the demo never runs dry: it is a show
  for(const d of demo.drones)d.available=true;
  for(const o of demo.orbs)if(!o.collect&&o.y>=o.land-1)demo.collect(o);
  if(demo.heroes.length>=13)return;
  const threat=[0,1,2,3,4].map(l=>demo.enemies.filter(v=>v.lane===l&&v.dead===undefined).reduce((a,v)=>a+v.hp*(2000-v.x),0)-demo.heroes.filter(h=>h.lane===l).length*26000);
  const lane=threat.indexOf(Math.max(...threat));
  const col=[1,2,0,3].find(c=>!demo.heroes.some(h=>h.lane===lane&&h.col===c));
  const type=[2,3,0,1].find(t=>!demo.cardBlock(t));
  if(type!==undefined&&col!==undefined&&threat[lane]>0){demo.selected=type;demo.place(lane,col);demo.selected=null;}
}
function openDispatch(id, day, levelIdx=null, practice=false){
  resetSquadRadio();
  loadRadio();
  dispatch=new CampusMission(id,day,levelIdx);
  dispatch.practice=practice;
  dispatchTimer=60;
  shownResult=false;
  show('dispatch');
  missionPanel.open(dispatch);
  sound();
  // Prof. Rafi explains the op in short lines; GO starts it
  briefLines=missionBriefs[id];briefStep=0;profBriefing=true;profQuiet=false;clearTimeout(profHide);
  const root=by('prof-game');root.classList.add('dialog');root.hidden=false;showBriefLine();
}
function leaveDispatch(){
  const inCampaign=dispatch.level!==null||dispatch.practice;
  const view=dispatch.practice?'practice':activeZone===null?'map':'zone';
  if(profBriefing){profBriefing=false;profGame.stop();by('prof-game').classList.remove('dialog');by('prof-game').hidden=true;}
  clearSquadRadio();
  dispatch=null;
  missionPanel.close();
  if(inCampaign){openCampaign(view);return;}
  show('menu');displayDate();sound();
}
function finishDispatch(run){
  shownResult=true;
  const result=run.result, level=run.level===null?null:LEVELS[run.level];
  const daily=false; // campus missions are played from the campaign map; the daily game is Hold the Gate
  if(level&&result.won)saveStars(level.id,result.stars);
  missionPanel.close();
  by('result-date').textContent=level?`Level ${level.id} · ${run.info.name}`:run.practice?`Practice · ${run.info.name}`:`Campus Op · ${run.info.name} · ${run.date}`;
  by('result-title').textContent=result.won?'Mission complete!':'Mission incomplete';
  by('result-title').className=result.won?'win':'lose';
  by('stars').innerHTML=[0,1,2].map(i=>`<span class="${i<result.stars?'on':''}">★</span>`).join('');
  const stats=`${result.progress}/${run.info.target} ${run.info.unit} · ${result.remaining}s remaining`;
  by('numbers').textContent=stats+(daily?` · ${result.score.toLocaleString()} points`:'');
  const detail=result.won?run.info.goal:run.message||run.info.goal;
  by('mission-result').textContent=detail;
  by('mission-result').hidden=false;
  for(const id of ['new-badges','board','share-text'])by(id).hidden=true;
  by('next-level').hidden=!(level&&result.won&&LEVELS[run.level+1]);
  by('replay').textContent=result.won?'Replay':'Try again';
  by('home').textContent=level||run.practice?'Campaign map':'Main menu';
  by('copy-status').textContent='';
  const practice=run.practice?recordPractice({id:run.id,variant:run.variant,duration:60},result):null;
  by('result-next').classList.toggle('practice-best',run.practice);
  by('result-next').textContent=practice?.best!=null
    ?`${practice.personalBest?'New personal best':'Personal best for this layout'} · ${practice.best}s`
    :'';
  by('share').hidden=!daily;
  by('comment').hidden=!daily||!reddit;by('comment').disabled=false;
  by('discuss').hidden=!daily||!redditPost||!window.mistReddit;
  by('share-text').value=daily?`Can You Stop Them? · Campus Op: ${run.info.name} · ${run.date} UTC\n${by('result-title').textContent} · ${stats} · ${result.score} points\n${detail}`:'';
  showJoin();
  showNewBadges(awardBadges({...result,mode:'op'},level?{level:level.id,stars:totalStars(loadProgress())}:{}));
  sfx(result.won?'win':'lose');
  show('result');sound();
  by('replay').focus({preventScroll:true});
}
const dispatchSounds={go:'go',place:'deploy',cleared:'stageClear',shield:'shieldHit',power:'power'};
function tickDispatch(elapsed){
  dispatch.tick(elapsed);
  for(const event of dispatch.events.splice(0)){
    if(event==='shield'||event==='power'||event==='cleared')quietSquadRadio(dispatch.time);
    sfx(dispatchSounds[event],{type:dispatch.info.hero});
  }
  if(dispatch.status==='result'){finishDispatch(dispatch);return;}
  const left=Math.ceil(60-dispatch.time);
  if(dispatch.status==='play'&&left!==dispatchTimer&&left<=5&&left>0)sfx('timer',{second:left});
  const inCampaign=dispatch.level!==null;
  const urgent=left<=(inCampaign?10:15);
  if(dispatch.status!=='play'||urgent||dispatch.time>=captionUntil)clearSquadRadio();
  if(dispatch.status==='play'&&!urgent&&missionPanel.hasSpeaker()){
    const speakers=[{type:dispatch.info.hero}];
    if(inCampaign)campaignChatter(dispatch.time,speakers);
    else if(dispatch.time>=CHATTER_START)teammateChatter(dispatch.time,speakers);
  }
  dispatchTimer=left;
  missionPanel.update();
  sound();
}
function launch(mode,levelIdx=null,practice=false,startRanked=false,fullWarmup=false){
  displayDate();
  stopVictoryClaps();
  unlockSfx();resetSquadRadio();loadRadio();
  clearTimeout(profResultTimer);clearTimeout(profHide);profResult.stop();
  profBriefing=false;profGame.stop();
  by('prof-game').classList.remove('dialog');by('prof-game').hidden=true;
  said={};profNext=0;
  dispatch=null;missionPanel.close();
  const L=mode==='level'?LEVELS[levelIdx]:null;
  const id=L?campaignMissions[L.id]:null;
  if(missions[id]){game=null;openDispatch(id,date,levelIdx);return;}
  const options=L?{level:L,arena:ZONES[L.zone].arena}:{bonus:reddit&&community?.date===date&&community.shield&&mode!=='classic'?community.bonus:0};
  const training=mode==='drill'&&!startRanked&&!warmupSeen;
  drillPowerTip=false;warmupPanel.dataset.step='';
  demo=null;parts=[];decals=[];bolts=[];meteorMarks=[];
  game=training?new DrillWarmup(date,{quick:!fullWarmup}):new Defense(date,mode,options);
  game.levelIndex=levelIdx;game.practice=practice;
  game.suggestedPair=mode==='drill'?drillFriendPair(game.date):null;
  zoneImage(artFor(game));
  try{if(localStorage.getItem('mist-fly-hint')==='1')game.flyHint=true;}catch{} // the flying tip shows only once ever
  parts=[];decals=[];shake=0;slow=0;flash=0;callout=null;
  accumulator=0;shownResult=false;outcomeAt=null;dock.inert=false;
  raftHelp.hidden=true;
  show('');
  if(training)fitCanvas();
  canvas.focus({preventScroll:true});sound();
  if(game.endless){zoneImage(game.endlessSite.art);zoneImage(game.nextEndlessSite.art);}
  previousCombos='';touchCombos.replaceChildren();touchCombos.hidden=true;
  if(training||startRanked)updateTouch();
  else startRoundBriefing();
}
function startRankedDrill() {
  if(!game?.warmup)return;
  const completed=game.step==='ready';
  warmupSeen=true;
  try{localStorage.setItem(warmupKey,'1');}catch{}
  launch('drill',null,false,true);
  drillPowerTip=completed;
}
for(const [button,mode,entry] of [['drill','drill','drill'],['daily','daily','daily']]){
  const control=by(button);
  if(button==='drill'){
    control.innerHTML='<span class="cta-play">▶</span> Hold the Gate · 60 sec';
    control.disabled=false;
    control.removeAttribute('aria-busy');
  }
  control.onclick=event=>{
    if(window.mistReddit&&!launchMode){
      const previous=control.innerHTML;
      control.textContent='Opening Reddit game…';
      window.mistReddit.expand(event,entry);
      control.disabled=true;
      setTimeout(()=>{
        control.innerHTML=previous;
        control.disabled=false;
      },2500);
    }else launch(mode);
  };
}
// ---------------------------------------------------------------- the campaign map
const esc2=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const campaign = by('campaign');
const mapBoard = by('zones');
const mapBox = mapBoard.parentElement;
const mapHeader = document.createElement('nav');
mapHeader.className = 'map-nav';
mapHeader.setAttribute('aria-label','Campus modes');
const mapButton = document.createElement('button');
mapButton.type = 'button';
mapButton.textContent = 'Campaign map';
const practiceButton = document.createElement('button');
practiceButton.type = 'button';
practiceButton.textContent = 'Practice missions';
mapHeader.append(by('campaign-back'),mapButton,practiceButton);
mapBox.prepend(mapHeader);
const zoneDetails = document.createElement('section');
zoneDetails.className = 'map-detail';
mapBoard.after(zoneDetails);
let activeZone = null;
function renderCampaign(){
  const progress=loadProgress(), stars=totalStars(progress);
  const next=LEVELS.findIndex((level,index)=>!progress[level.id]&&isUnlocked(index,progress));
  by('campaign-stars').textContent=`★ ${stars} / ${LEVELS.length*3}`;
  by('practice-info').textContent=`${LEVELS.length} levels · ★ ${stars}/${LEVELS.length*3}`;
  mapBoard.innerHTML=ZONES.map((zone,index)=>{
    const levels=LEVELS.filter(level=>level.zone===index);
    const unlocked=isUnlocked(levelIndex(levels[0].id),progress);
    const complete=levels.every(level=>progress[level.id]);
    const current=LEVELS[next]?.zone===index;
    const status=complete?'Cleared':current?'Next stop':unlocked?'Open':'Locked';
    return `<button type="button" class="map-stop" data-stop="${index}" data-status="${status}" aria-label="${esc2(zone.name)} · ${status}">
      <span class="map-pin" aria-hidden="true">${unlocked?zone.icon:'🔒'}</span>
      <span class="map-stop-name">${esc2(zone.name)}</span>
      <small>${status}</small></button>`;
  }).join('');
  zoneDetails.innerHTML='';
  if(activeZone===null)return;
  const zone=ZONES[activeZone];
  const levels=LEVELS.filter(level=>level.zone===activeZone);
  const entries=levels.map(level=>{
    const index=levelIndex(level.id), ok=isUnlocked(index,progress), stars=progress[level.id]??0;
    const goal=missions[campaignMissions[level.id]]?.goal??level.goal??'';
    const action=ok?stars?'Replay level':'Play level':`Clear ${LEVELS[index-1].id} to unlock`;
    const state=!ok?'locked':stars?'cleared':index===next?'next':'ready';
    return `<button type="button" class="lvl level-card" data-level="${index}" data-state="${state}"${ok?'':' disabled'}>
      <span class="level-card-top"><b>${level.id}</b><span class="level-stars" aria-label="${ok?`${stars} of 3 stars`:'Locked'}">${ok?'★'.repeat(stars)+'☆'.repeat(3-stars):'<span aria-hidden="true">🔒</span>'}</span></span>
      <span class="level-copy"><strong>${esc2(level.name)}</strong><small>${esc2(goal)}</small></span>
      <span class="level-action">${ok?'<span aria-hidden="true">▶</span> ':''}${action}</span>
    </button>`;
  });
  const cleared=levels.filter(level=>progress[level.id]>0).length;
  zoneDetails.style.setProperty('--zone-card',`url("./assets/${zone.art}.webp")`);
  zoneDetails.innerHTML=`<header class="zone-card-header">
    <button type="button" data-map-return>‹ All zones</button>
    <h3><span aria-hidden="true">${zone.icon}</span> ${esc2(zone.name)}</h3>
    <span class="zone-progress">${cleared}/${levels.length} cleared</span>
  </header><div class="map-levels">${entries.join('')}</div>`;
}
mapBoard.addEventListener('click',event=>{
  const stop=event.target.closest('[data-stop]');
  if(!stop)return;
  activeZone=Number(stop.dataset.stop);
  selectCampusView('zone');
});
zoneDetails.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button?.hasAttribute('data-map-return'))selectCampusView('map');
  if(button?.hasAttribute('data-level'))launch('level',Number(button.dataset.level));
});
const rehearsal=document.createElement('div');
rehearsal.className='rehearsal';
rehearsal.setAttribute('aria-label','Practice campus missions');
const practiceOrder=['rescue','sprint','hall','archive','library-defense','restore','contain'];
const nextPracticeId=id=>practiceOrder[practiceOrder.indexOf(id)+1];
function launchPractice(id){
  if(id==='rescue')launch('level',levelIndex('4-3'),true);
  else openDispatch(id,date,null,true);
}
const nextOperation=document.createElement('button');
nextOperation.id='next-operation';
nextOperation.type='button';nextOperation.textContent='Next mission';nextOperation.hidden=true;
nextOperation.onclick=()=>{
  const id=dispatch?.practice&&nextPracticeId(dispatch.id);
  if(id)openDispatch(id,dispatch.date,null,true);
};
by('next-level').after(nextOperation);
for(const id of practiceOrder){
  const info=missions[id];
  const button=document.createElement('button');
  button.type='button';button.className='operation-card';
  button.setAttribute('aria-label',info.name);
  button.innerHTML=`<span class="operation-scene" aria-hidden="true"><img src="./assets/${info.art}.webp" alt="" loading="lazy" decoding="async"></span>
    <span class="operation-copy"><small>${opKinds[id]} · ${esc2(info.arena)}</small><strong>${esc2(info.name)}</strong><span>${esc2(info.goal)}</span><span class="operation-best" hidden></span></span>`;
  button.dataset.practice=id;
  button.onclick=()=>launchPractice(id);
  rehearsal.append(button);
}
mapBoard.after(rehearsal);
by('campaign-stars').parentElement.replaceChildren(by('campaign-stars'));
function selectCampusView(view){
  if(view==='map')activeZone=null;
  campaign.dataset.campusView=view;
  mapButton.setAttribute('aria-pressed',String(view!=='practice'));
  practiceButton.setAttribute('aria-pressed',String(view==='practice'));
  mapBoard.hidden=view!=='map';
  zoneDetails.hidden=view!=='zone';
  rehearsal.hidden=view!=='practice';
  by('endless').hidden=view!=='map';
  by('campaign-stars').hidden=view==='practice';
  mapBox.querySelector('.campaign-title').textContent=view==='practice'?'Practice missions':'Campus Siege';
  if(view!=='practice')renderCampaign();
  else for(const card of rehearsal.children){
    const id=card.dataset.practice, variant=missionVariant(date);
    const best=['rescue','archive'].includes(id)?null:practiceBest({id,variant,duration:60}), badge=card.querySelector('.operation-best');
    badge.hidden=best===null;
    badge.textContent=best===null?'':`Best · ${best}s`;
  }
  const focus=view==='zone'?zoneDetails.querySelector('[data-map-return]'):view==='practice'?practiceButton:mapButton;
  focus.focus({preventScroll:true});
}
mapButton.onclick=()=>selectCampusView('map');
practiceButton.onclick=()=>selectCampusView('practice');
function openCampaign(view=activeZone===null?'map':'zone'){
  profGame.stop();by('prof-game').hidden=true;game=null;
  show('campaign');
  selectCampusView(view);
  sound();
}
by('practice').onclick=event=>window.mistReddit&&!launchMode?window.mistReddit.expand(event,'campaign'):openCampaign();
by('campaign-back').onclick=()=>{activeZone=null;show('menu');displayDate();sound();};
by('endless').onclick=()=>launch('classic');
by('next-level').onclick=()=>{const i=(dispatch?.level??game?.levelIndex??-1)+1;if(LEVELS[i])launch('level',i);};
by('replay').onclick=()=>{
  if(dispatch){openDispatch(dispatch.id,dispatch.date,dispatch.level,dispatch.practice);return;}
  launch(game.mode,game.levelIndex,game.practice);
};
by('home').onclick=by('back').onclick=()=>{
  clearTimeout(profResultTimer);
  if(dispatch){leaveDispatch();return;}
  const wasLevel=Boolean(game?.lvl), wasPractice=game?.practice;
  profBriefing=false;by('prof-game').classList.remove('dialog');game=null;profGame.stop();by('prof-game').hidden=true;profResult.stop();
  if(wasLevel){openCampaign(wasPractice?'practice':undefined);return;} // from a campaign level, back to the map
  show('menu');displayDate();sound();
};
by('continue').onclick=()=>{game.status='play';show('');canvas.focus({preventScroll:true});sound();};
by('discuss').onclick=()=>window.mistReddit?.openThread(redditPost);
function coach(){
  if(coached||game.warmup||game.status!=='play')return;
  const note=by('coach');
  if(game.heroes.length){
    coached=true;note.hidden=true;
    try { localStorage.setItem('mist-defense-coached','1'); } catch {}
    return;
  }
  const instruction=portraitPhone.matches&&!sideways
    ?game.selected!==null?'Tap an empty tile.':game.energy[0]>=75?'Pick a warrior.':'Collect purple orbs.'
    :game.selected!==null?'Tap an empty square to place your hero.':
    game.energy[0]>=75?'Choose an available warrior card.':'Tap the purple energy cores. Each one gives you energy.';
  if(note.textContent!==instruction)note.textContent=instruction;
}
function halt(kind){
  const title={pause:'Paused',boss:'Breaker has arrived',flight:'Aj and Raks can fly'}[kind];
  const bossFinish=game.lvl?.id==='5-3'?'Aj or Raks can finish him. The lane drone only pushes him back.':'Aj, Raks, or a lane drone can finish him.';
  const text={pause:'Resume when you’re ready.',boss:`Any hero can hurt Breaker until he has 30% health left. ${bossFinish} Fly up to dodge his blast, or put Mushi in front.`,flight:'Tap the wing button above Aj or Raks (or press F) to fly. Aj flies for 4.5 seconds, Raks for 7.'}[kind];
  if(by('notice-title').textContent!==title){by('notice-title').textContent=title;by('notice-text').textContent=text;}
  show('notice');
}
function finishLevel(r){
  personalBest.hidden=true;
  by('result-next').classList.remove('practice-best');
  const L=game.lvl,i=game.levelIndex,next=LEVELS[i+1];
  const before=loadProgress();
  if(r.won&&!game.practice)saveStars(L.id,r.stars);
  by('result-date').textContent=`${game.practice?'Practice':'Level '+L.id} · ${L.name}`;
  by('result-title').textContent=r.won?'Level cleared!':game.missedObjective?'Objective incomplete':'Campus breached';
  by('result-title').className=r.won?'win':'lose';
  by('stars').innerHTML=[0,1,2].map(k=>`<span class="${k<r.stars?'on':''}" style="animation-delay:${.25+k*.22}s">★</span>`).join('');
  by('numbers').textContent=`${r.drones}/5 drones saved · ${r.defenderKills} robots destroyed · ${r.lost} student${r.lost===1?'':'s'} lost`;
  const mission=by('mission-result');mission.hidden=false;
  const newZone=!game.practice&&r.won&&next&&next.zone!==L.zone&&!(before[L.id]>0);
  const nz=next?ZONES[next.zone]:null;
  mission.textContent=!r.won?(r.reason||'They broke through.')
    :!next?'You beat the campaign! The campus is safe.'
    :newZone?`New zone unlocked: ${nz.name}${next.zone<4?' · new student: '+nz.unlock:''}!`
    :r.stars<3?'For 3 stars: save all 5 drones and lose no students.':'Perfect defense!';
  for(const id of ['share','comment','discuss','board','share-text'])by(id).hidden=true;
  showJoin();
  by('copy-status').textContent='';by('result-next').textContent='';
  by('next-level').hidden=!(r.won&&next&&!game.practice);by('replay').textContent=r.won?'Replay':'Try again';by('home').textContent=game.practice?'Practice missions':'Campaign map';
  if(r.won)sfx('win');
  clearTimeout(profHide);profGame.stop();by('prof-game').hidden=true;
  const [rl,rm]=L.id==='5-3'?finaleLine(r.won):resultLine({won:r.won,stars:r.stars,drill:false,tip:TIPS[Math.floor(Math.random()*TIPS.length)]});
  if(!profQuiet)profResultTimer=setTimeout(()=>profResult.say(rl,rm),900);
  showNewBadges(game.practice?[]:awardBadges({...r,mode:'level'},{level:L.id,stars:totalStars(loadProgress())}));
  show('result');sound();
}
function finish(){
  shownResult=true;const r=game.result();
  if(game.lvl){finishLevel(r);return;}
  by('next-level').hidden=true;by('replay').textContent='Play again';by('home').textContent='Main menu';
  const drill=game.mode==='drill';
  const scored=game.mode!=='classic';
  const modeTitle=drill?'Daily Drill':scored?'Daily Defense':'Endless';
  const outcome=r.won?(drill?'All clear!':'You stopped them!'):'Campus breached';
  by('result-date').textContent=(playerName?playerName+' · ':'')+(scored?`${modeTitle} · ${r.date}`:modeTitle);
  by('result-title').textContent=outcome;
  by('result-title').className=r.won?'win':'lose';
  const stats=game.endless?`${r.score.toLocaleString()} points · ${r.sites} site${r.sites===1?'':'s'} cleared · ${format(r.time)} survived`:`${r.score.toLocaleString()} points · ${r.drones}/5 drones saved · ${drill?r.defenderKills+' student KOs':format(r.time)+' played'}`;
  by('numbers').textContent=stats;
  by('copy-status').textContent='';by('share-text').hidden=true;
  const progress=scored?saveDailyResult(r,drill):null;
  personalBest.hidden=reddit||!progress;
  if(!personalBest.hidden){
    const label=document.createElement('strong');
    label.textContent='Personal Best (this device)';
    personalBest.replaceChildren(label,` · Today’s ${modeTitle}: ${progress.best.toLocaleString()}`);
    if(progress.newBest&&r.score>0){const tag=document.createElement('span');tag.className='new-best';tag.textContent='New best!';personalBest.append(' ',tag);}
  }
  by('share').hidden=!scored;
  by('share').classList.toggle('prime',!reddit);by('comment').hidden=!scored||!reddit;by('comment').disabled=false;
  by('board').hidden=true;
  if(reddit&&scored){
    const completedGame=game;
    fetch('/api/score',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:drill?'drill':'daily',date:r.date,score:r.score,kills:r.kills})})
      .then(res=>res.ok?res.json():null).then(data=>{
        if(game!==completedGame||!shownResult)return;
        if(data?.community){community=data.community;renderCommunity();}
        showBoard(data,r.kills);
      }).catch(()=>{});
  }
  by('discuss').hidden=!scored||!redditPost||!window.mistReddit;
  showJoin();
  const mission=by('mission-result');
  mission.hidden=!scored;
  const stars=r.won?1+(progress?.cleared?1:0)+(r.drones>=4?1:0):0;
  by('stars').innerHTML=[0,1,2].map(i=>`<span class="${i<stars?'on':''}" style="animation-delay:${.25+i*.22}s">★</span>`).join('');
  const left=Math.max(0,Date.parse(date+'T00:00:00Z')+86_400_000-(Date.now()+clockOffset));
  by('result-next').classList.remove('practice-best');
  by('result-next').textContent=game.endless?`Last defense · ${game.endlessSite.name}`:`Next siege in ${Math.floor(left/3_600_000)}h ${Math.floor(left/60_000)%60}m · new place, new twist`;
  if(r.won)sfx('win');
  clearTimeout(profHide);profGame.stop();by('prof-game').hidden=true;
  const [rl,rm]=resultLine({won:r.won,stars,drill,streak:progress?.days||0,tip:TIPS[Math.floor(Math.random()*TIPS.length)]});
  if(!profQuiet)profResultTimer=setTimeout(()=>profResult.say(rl,rm),900);
  mission.textContent=!r.won&&drill&&r.reason?r.reason:progress?`${progress.cleared?'Objective cleared':'Objective still open'} · ${progress.objective.title}${progress.objective.progress?' · '+progress.objective.progress(r):''}${progress.days?` · ${progress.days}-day streak`:''}`:'';

  showNewBadges(awardBadges({...r,mode:game.mode},{streak:progress?.days||0}));
  const opener=HERO[game.firstDeployment]?.name;
  const tactic=[opener&&`Opened with ${opener}`,game.lastDuo&&`Last Friend Combo: ${game.lastDuo}`].filter(Boolean).join(' · ');
  by('share-text').value=`Can You Stop Them? · ${modeTitle} · ${r.date} UTC · ${'⭐'.repeat(stars)}${'☆'.repeat(3-stars)}\n${outcome} · ${stats}${progress?.cleared?' · Daily objective cleared':''}\n${placeName(game)} · ${game.arena.name} · Twist: ${game.twist.name}${game.twist2?' + '+game.twist2.name:''}${tactic?'\n'+tactic:''}${playerName&&!reddit?'\nDefender: '+playerName:''}`;
  show('result');sound();
}
function showNewBadges(list){
  const el=by('new-badges');if(!list.length){el.hidden=true;return;}
  el.innerHTML=list.map(b=>`<span class="badge-new"><b>${b.icon}</b> New badge: ${esc(b.name)}</span>`).join('');el.hidden=false;
}
function openBadges(){
  const have=loadBadges();
  by('badge-grid').innerHTML=BADGES.map(b=>`<li class="${have[b.id]?'got':''}"><b>${b.icon}</b><span><strong>${esc(b.name)}</strong>${esc(b.text)}</span></li>`).join('');
  by('badge-count').textContent=`${Object.keys(have).length} / ${BADGES.length}`;
  by('badges').hidden=false;
}
function renderBadgeChip(){const n=Object.keys(loadBadges()).length;by('badge-chip').textContent=`🏅 Badges ${n}/${BADGES.length}`;}
by('badge-chip').onclick=openBadges;by('badges-close').onclick=()=>{by('badges').hidden=true;};
function boardRows(data){
  const season=data.scope==='season';
  const me=data.me?`<p class="board-me">You’re <b>#${data.me.rank}</b> of ${data.players.toLocaleString()} ${season?'this season':'today'}${data.players>1?` · better than ${data.me.beat}% of players`:''}</p>`:'';
  const rows=data.top.slice(0,5).map((t,i)=>`<li${'u/'+t.name===playerName?' class="me-row"':''}><span>${i+1}. ${t.avatar&&/^https:\/\//.test(t.avatar)?`<img class="snoo" src="${esc(t.avatar)}" alt="" loading="lazy">`:''}u/${esc(t.name)}${t.streak>=2?` <i class="streak">🔥${t.streak}</i>`:''}</span><b>${Number(t.score).toLocaleString()}</b></li>`).join('');
  return `${me}<ol>${rows||'<li class="muted">No scores yet</li>'}</ol>`;
}
function showBoard(data,kills=null){
  const el=by('board');
  if(!data?.top){el.hidden=true;return;}
  const c=data.community;
  const meter=c&&kills!==null?`<div class="board-meter">
    <div class="board-meter-heading"><strong>Siege Meter</strong><b>${c.count.toLocaleString()} / ${c.goal.toLocaleString()}</b></div>
    <progress aria-label="Community Siege Meter" value="${c.count}" max="${c.goal}"></progress>
    <p>You stopped <b>${kills}</b> robot${kills===1?'':'s'} this run${c.count>=c.goal?' · Shield unlocked for tomorrow!':''}</p>
  </div>`:'';
  const streak=data.myStreak>=2?`<p class="board-me">🔥 ${data.myStreak}-day streak. Come back tomorrow to keep it!</p>`:'';
  const tabs=data.mode==='drill'?`<div class="board-tabs" role="tablist"><button type="button" role="tab" data-scope="day" aria-selected="true">Today</button><button type="button" role="tab" data-scope="season" aria-selected="false">${esc(data.season||'')} season</button></div>`:'<p class="board-title">Today’s top students</p>';
  el.innerHTML=`${meter}${streak}${tabs}<div id="board-rows">${boardRows(data)}</div>`;
  const boards={day:data};
  el.querySelectorAll('.board-tabs button').forEach(button=>button.onclick=async()=>{
    const scope=button.dataset.scope;
    el.querySelectorAll('.board-tabs button').forEach(b=>b.setAttribute('aria-selected',String(b===button)));
    try{boards[scope]??=await (await fetch('/api/leaderboard?mode=drill&scope='+scope,{cache:'no-store'})).json();by('board-rows').innerHTML=boardRows(boards[scope]);}catch{}
  });
  el.hidden=false;
}
function showJoin(){const b=by('join');b.hidden=!reddit||!subredditName||joined;if(!b.hidden){b.textContent=`➕ Join r/${subredditName} for tomorrow’s attack`;b.disabled=false;}}
by('join').onclick=async()=>{
  const b=by('join');b.disabled=true;
  try{const res=await fetch('/api/subscribe',{method:'POST'});if(res.ok){joined=true;b.textContent=`✓ You joined r/${subredditName}`;}else{b.disabled=false;by('copy-status').textContent='Could not join. Try again.';}}
  catch{b.disabled=false;}
};
const shareConfirm=by('share-confirm');
by('comment').onclick=()=>{
  shareConfirm.returnValue='';
  by('share-preview').textContent=by('share-text').value;
  shareConfirm.showModal();
};
shareConfirm.addEventListener('close',async()=>{
  if(shareConfirm.returnValue!=='send')return;
  const button=by('comment');button.disabled=true;
  try{
    const res=await fetch('/api/comment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:by('share-text').value})});
    const data=await res.json().catch(()=>({}));
    by('copy-status').textContent=res.ok?'Posted to the thread!':(data.error?data.error[0].toUpperCase()+data.error.slice(1)+'.':'Could not post. Try again.');
    if(!res.ok&&res.status!==429)button.disabled=false;
  }catch{by('copy-status').textContent='Could not post. Try again.';button.disabled=false;}
});
by('share').onclick=async()=>{
  try{await navigator.clipboard.writeText(by('share-text').value);by('copy-status').textContent='Copied. Reply under the pinned score comment.';}
  catch{const area=by('share-text');area.hidden=false;area.focus();area.select();}
};
const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
// The portrait board has taller lanes. Compensate the horizontal draw scale for sprites.
let portraitArtScale=1;
const portraitBoard=matchMedia('(max-width:700px) and (orientation:portrait)');
function image(key,x,y,height){
  const im=art[key];if(!im?.naturalWidth)return;
  const width=im.naturalWidth*height/im.naturalHeight*portraitArtScale;
  ctx.drawImage(im,x-width/2,y-height,width,height);
}
function text(value,x,y,size=19,color='#e1edff',align='left',bold=650){
  ctx.fillStyle=color;ctx.font=`${bold} ${size}px system-ui`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(value,x,y);
}
function box(x,y,w,h,color,border='#47617a'){
  ctx.fillStyle=color;ctx.strokeStyle=border;ctx.lineWidth=2;
  ctx.beginPath();ctx.roundRect(x,y,w,h,8);ctx.fill();ctx.stroke();
}
function bar(x,y,w,h,k,color){
  ctx.fillStyle='#070e19';ctx.fillRect(x,y,w,h);ctx.fillStyle=color;ctx.fillRect(x,y,w*Math.max(0,k),h);
}
function line(x,y,tx,ty,color,width){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();
}
function glow(x,y,color,radius){
  const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

// ---------------------------------------------------------------- battle feel: particles, shake, sound, quips
let meteorMarks=[], bolts=[], parts=[], decals=[], shake=0, slow=0, flash=0, flashColor='#fff';
const ROLE=['BEAM','FREEZE','AREA','TANK','PUSH','HEX','FLYER','FLYER'];
const CHATTER_START=22;
const DRILL_CHATTER_START=8;
const FIELD_CHATTER_START=6;
let radioUntil=-Infinity, captionUntil=-Infinity, spokeThisRound=false;
const campaignSpeakers=new Set();
const drillSpeakers=new Set();
let nextCampaignLine=FIELD_CHATTER_START;
let nextDrillLine=DRILL_CHATTER_START, battleSpeaker=null;
function clearSquadRadio(){
  if(captionUntil===-Infinity)return;
  stopRadio();
  radioCaption.textContent='';
  battleSpeaker=null;
  missionPanel.setCaption('');
  captionUntil=-Infinity;
  if(radioDucking){radioDucking=false;sound();}
}
function resetSquadRadio(){
  clearSquadRadio();
  radioUntil=-Infinity;spokeThisRound=false;
  campaignSpeakers.clear();nextCampaignLine=FIELD_CHATTER_START;
  drillSpeakers.clear();nextDrillLine=DRILL_CHATTER_START;
}
function quietSquadRadio(time){
  clearSquadRadio();
  radioUntil=Math.max(radioUntil,time+4);
}
function squadRadio(speaker,time){
  if(time<radioUntil)return false;
  const {name}=HERO[speaker.type];
  const duration=RADIO_LINES[name][1];
  radioUntil=time+Math.max(4.5,duration+.5);
  captionUntil=time+Math.max(2.5,duration+.35);
  const message=`${name}: ${WARRIOR_LINES[name]}`;
  if(dispatch)missionPanel.setCaption(message);
  else {
    battleSpeaker=speaker;
    const label=document.createElement('strong');
    label.textContent=name;
    radioCaption.replaceChildren(label, WARRIOR_LINES[name]);
    positionBattleCaption();
  }
  if(audio&&audioActivated&&reddit){
    radioDucking=true;
    sound();
    void playRadio(name);
  }
  return true;
}
function teammateChatter(time,speakers,rotation=0){
  if(spokeThisRound||time<radioUntil||!speakers.length)return;
  const available=[...new Map(speakers.map(hero=>[hero.type,hero])).values()];
  spokeThisRound=squadRadio(available[rotation%available.length],time);
}
function campaignChatter(time,speakers){
  if(time<nextCampaignLine||time<radioUntil||campaignSpeakers.size>=4)return;
  const speaker=speakers.find(hero=>!campaignSpeakers.has(hero.type));
  if(!speaker||!squadRadio(speaker,time))return;
  campaignSpeakers.add(speaker.type);
  // Two short exchanges, separated by a longer break.
  nextCampaignLine=campaignSpeakers.size===2?Math.max(34,time+14):time+5;
}
function drillChatter(time){
  if(time<nextDrillLine||time<radioUntil||drillSpeakers.size>=3||game.heroes.length<2)return;
  const available=[...new Map(game.heroes.map(hero=>[hero.type,hero])).values()]
    .filter(hero=>!drillSpeakers.has(hero.type)&&(HERO[hero.type].name!=='Zub'||game.defenderKills>0));
  if(!available.length)return;
  const speaker=available[Math.floor(Math.random()*available.length)];
  if(!squadRadio(speaker,time))return;
  drillSpeakers.add(speaker.type);
  nextDrillLine=time+12;
}
function positionBattleCaption(){
  if(!battleSpeaker)return;
  if(!game.heroes.includes(battleSpeaker)){clearSquadRadio();return;}
  const {x,y,lift,type}=battleSpeaker;
  const boardWidth=canvas.offsetWidth;
  const bounds={left:canvas.offsetLeft,top:canvas.offsetTop,width:boardWidth*(game.warmup?.53:1)};
  const above=y-lift*185-HERO[type].height;
  placeSpeechBubble(radioCaption,bounds,bounds.left+x*boardWidth/W,bounds.top+above*canvas.offsetHeight/H,game.warmup?.74:undefined);
}
function battleChatter(){
  if(!game.heroes.length||game.endAt!==null||!by('prof-game').hidden)return;
  const time=game.t;
  if(game.mode==='drill'){
    if(time>=DRILL_CHATTER_START&&game.duration-time>4)drillChatter(time);
    return;
  }
  if(callout||currentWarning(time)||game.duration-time<=5||time<FIELD_CHATTER_START)return;
  campaignChatter(time,game.heroes);
}
function burst(x,y,n,colors,speed=420,size=5,life=.7,gravity=900){
  for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=speed*(.35+Math.random()*.65);
    parts.push({kind:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-speed*.35,g:gravity,life:life*(.6+Math.random()*.6),max:life,size:size*(.6+Math.random()*.8),color:colors[i%colors.length]});}
}
function smoke(x,y,n,size=26,life=1.4,color='60,58,66'){
  for(let i=0;i<n;i++)parts.push({kind:'smoke',x:x+(Math.random()-.5)*30,y:y+(Math.random()-.5)*20,vx:(Math.random()-.5)*40-20,vy:-30-Math.random()*50,g:0,life:life*(.7+Math.random()*.6),max:life,size:size*(.7+Math.random()*.6),color});
}
function floatText(x,y,text,color,size=26){parts.push({kind:'text',x,y,vx:0,vy:-70,g:0,life:.9,max:.9,size,color,text});}
function ring(x,y,color,r=90){parts.push({kind:'ring',x,y,vx:0,vy:0,g:0,life:.45,max:.45,size:r,color});}
function handleEvents(){
  if(!game?.events?.length)return;
  for(const e of game.events){
    sfx(e.kind,e);
    if(['warn','boss','drone','blast','drillCleanup','lose'].includes(e.kind))quietSquadRadio(game.t);
    const react={warn:'reactor',boss:'boss',drone:'drone'}[e.kind];
    if(react)profSay(react,e.kind!=='drone');
    switch(e.kind){
      case 'kill':{
        const big=e.type>=4, y=e.y-ENEMY[e.type].height*.45;
        burst(e.x,y,big?26:14,['#ffd36b','#ff8a3d','#ff5a2a','#fff3c4'],big?560:420,big?7:5);
        burst(e.x,y,big?10:6,['#59606e','#3b404b','#8a8f99'],big?380:300,big?9:6,1.0,1200);
        smoke(e.x,y,big?6:3,big?40:28);
        decals.push({x:e.x,y:e.y-6,r:big?46:30,life:9});
        shake=Math.max(shake,big?11:4);
        if(e.gained)floatText(e.x,y-40,'+'+e.gained,e.combo>=3?'#ffe27a':'#ffffff',e.combo>=3?30:24);
        break;}
      case 'poof': smoke(e.x,e.y-60,4,30,.8,'200,160,255'); break;
      case 'hit': if(Math.random()<.6)burst(e.x,e.y,3,['#fff2c4','#ffb36b'],260,3,.3,600);
        if(e.boss||e.amount>=3)floatText(e.x+(Math.random()-.5)*30,e.y-20,'-'+e.amount,e.boss?'#e2b8ff':'#ffd1c4',e.boss?26:20); break;
      case 'deploy':
        ring(e.x,e.y-8,HERO[e.type].color,70);smoke(e.x,e.y-6,3,18,.6,'170,160,140');
        if(game.warmup){
          const speaker=game.heroes.at(-1), practice=game;
          clearSquadRadio();radioUntil=-Infinity;squadRadio(speaker,game.t);
          setTimeout(()=>{if(game===practice&&battleSpeaker===speaker)clearSquadRadio();},3000);
        }
        break;
      case 'heroLost': burst(e.x,e.y-60,16,['#8fd8ff','#ffffff','#ff8f8f'],380,5); smoke(e.x,e.y-40,4,30); shake=Math.max(shake,6); break;
      case 'sell': ring(e.x,e.y-40,'#ffd36b',60); break;
      case 'power': ring(e.x,e.y,HERO[e.type].color,130); ring(e.x,e.y,'#ffffff',80); burst(e.x,e.y,14,[HERO[e.type].color,'#ffffff'],380,4,.5,200);
        break;
      case 'duo': callOut(e.name.toUpperCase()+'!',`${HERO[e.a].name} + ${HERO[e.b].name} · Friend Combo`,e.color,2.4);
        ring(e.x,e.y,e.color,220);ring(e.x,e.y,'#ffffff',140);burst(e.x,e.y,30,[e.color,'#ffffff',HERO[e.a].color,HERO[e.b].color],520,5,.7,120);
        shake=Math.max(shake,12);flash=.18;flashColor=e.color;
        try{localStorage.setItem('mist-duo-used','1');}catch{} break;
      case 'fly': burst(e.x,e.y-10,18,['#bfefff','#ffffff'],300,4,.6,-200); smoke(e.x,e.y-6,4,22,.7,'170,170,180'); break;
      case 'drone': shake=Math.max(shake,5); flash=.25; flashColor='#5fd6ff'; break;
      case 'blast': shake=Math.max(shake,16); flash=.45; flashColor='#d880ff'; break;
      case 'boss': shake=Math.max(shake,12); flash=.35; flashColor='#b45cff'; break;
      case 'bossDown': shake=22; flash=.8; flashColor='#ffffff'; slow=1.6;
        burst(e.x,e.y-110,60,['#ffffff','#e7b8ff','#ffd36b','#b45cff'],760,8,1.3,500); smoke(e.x,e.y-100,12,60,2); break;
      case 'relocate':
        parts=[];decals=[];bolts=[];meteorMarks=[];
        zoneImage(game.nextEndlessSite.art);
        callOut(e.place.toUpperCase(),`Site ${game.endlessStage} · Twist: ${e.twist}`,'#83e3e3',3.3);
        flash=.24;flashColor='#82e5e5';
        break;
      case 'level': flash=.3; flashColor='#59f6ff'; break;
      case 'stage': callOut('STAGE 1 · SCOUTS','Deploy to the lanes marked INCOMING.','#9fdcff',2.4); break;
      case 'stageClear': callOut('STAGE CLEAR!','Bonus energy dropped · the next stage is coming','#ffd25e',2.2); flash=.14; flashColor='#ffe08a';
        for(let i=0;i<5;i++)burst(300+i*250,420+Math.random()*200,16,['#fff3b0','#ffd54a','#ffffff'],520,5,.8,200);
        break;
      case 'twist': callOut('TWIST!',e.name.toUpperCase()+' · '+e.text,'#ff8cff',3.4);  break;
      case 'finalWave': callOut('LAST ASSAULT','A Mega Maul is leading them. Stop every robot to save MIST!','#ff5a4a',3.2); shake=Math.max(shake,4); break;
      case 'campusEvent': callOut(e.name.toUpperCase(),e.text,e.good?'#7dffd0':'#ff9a6a',3.2); if(e.good){flash=.3;flashColor='#9fffe0';}else shake=Math.max(shake,10); sfx(e.good?'lucky':'warn'); break;
      case 'mega': shake=Math.max(shake,16); sfx('boss'); break;
      case 'cleared':
        if(game.lvl)callOut('LEVEL CLEAR!',`${ZONES[game.lvl.zone].name} is safe again.`,'#7dffa8',2.6);
        if(game.mode==='drill')callOut('ALL WAVES CLEAR','Hold the gate until 0:00.','#7dffa8',2.6);
        break;
      case 'drillCleanup': callOut('TIME UP','No more reinforcements. Clear the remaining robots!','#ffe3a1',3);break;
      case 'lose': shake=Math.max(shake,10); flash=.4; flashColor='#ff3b3b'; break;
      case 'stone': ring(e.x,e.y,'#ffffff',120); break;
      case 'lightning': {
        const pts=[[e.x+(Math.random()-.5)*160,0]];
        for(let i=1;i<9;i++)pts.push([e.x+(Math.random()-.5)*(90-i*9),e.y*i/8]);
        pts.push([e.x,e.y]);bolts.push({pts,life:.45});
        shake=Math.max(shake,4); // the strike stays local: no full-screen flash
        burst(e.x,e.y,22,['#ffffff','#bfe3ff','#7fc4ff'],520,5,.6,200);floatText(e.x,e.y-60,'ZAP!','#cfe9ff',30);break;}
      case 'meteorWarn': meteorMarks.push({x:e.x,y:e.y,life:1.4}); break;
      case 'meteor':
        burst(e.x,e.y-20,40,['#fff3c4','#ffd36b','#ff8a3d','#ff4a1a'],760,8,.9,700);
        burst(e.x,e.y-10,16,['#59606e','#3b404b'],420,9,1.2,1100);smoke(e.x,e.y-20,8,50);ring(e.x,e.y,'#ff9a52',170);
        decals.push({x:e.x,y:e.y-6,r:70,life:12});shake=Math.max(shake,8);floatText(e.x,e.y-90,'METEOR!','#ffb36b',30);break;
      case 'lucky': burst(e.x,e.y,18,['#fff3b0','#ffd54a'],380,5,.6,300);floatText(e.x,e.y-40,'LUCKY ×3','#ffe066',28);break;
      case 'gold': burst(e.x,e.y,30,['#fff3b0','#ffd54a','#ffb300'],600,6,1,300);ring(e.x,e.y,'#ffd54a',120);floatText(e.x,e.y-70,'GOLD ×3','#ffe066',32);break;
    }
  }
  game.events.length=0;
}
function updateFx(dt){
  for(const p of parts){p.life-=dt;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.kind==='smoke'){p.size+=24*dt;p.vx*=.98;}}
  parts=parts.filter(p=>p.life>0);if(parts.length>700)parts.splice(0,parts.length-700);
  for(const d of decals)d.life-=dt;decals=decals.filter(d=>d.life>0);
  for(const b of bolts)b.life-=dt;bolts=bolts.filter(b=>b.life>0);
  for(const m of meteorMarks)m.life-=dt;meteorMarks=meteorMarks.filter(m=>m.life>0);
  shake=Math.max(0,shake-dt*38);flash=Math.max(0,flash-dt*1.8);
}
function drawAmbience(){
  ctx.save();ctx.beginPath();ctx.rect(0,ROAD,W,H-ROAD);ctx.clip();
  const g=ctx.createLinearGradient(W-190,0,W,0);g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(255,92,54,.08)');
  ctx.fillStyle=g;ctx.fillRect(W-190,ROAD,190,H-ROAD);
  for(const d of decals){ctx.save();ctx.globalAlpha=Math.min(1,d.life/3)*.45;const r=ctx.createRadialGradient(d.x,d.y,0,d.x,d.y,d.r);
    r.addColorStop(0,'#0b0b0e');r.addColorStop(.7,'#1d1a1ccc');r.addColorStop(1,'transparent');ctx.fillStyle=r;ctx.beginPath();ctx.ellipse(d.x,d.y,d.r,d.r*.38,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  ctx.restore();
}
function drawParts(){
  for(const p of parts){
    const a=Math.max(0,p.life/p.max);
    if(p.kind==='spark'){ctx.fillStyle=p.color;ctx.globalAlpha=a;ctx.fillRect(p.x-p.size/2,p.y-p.size/2,p.size,p.size);}
    else if(p.kind==='smoke'){ctx.globalAlpha=a*.32;ctx.fillStyle=`rgb(${p.color})`;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();}
    else if(p.kind==='ring'){ctx.globalAlpha=a;ctx.strokeStyle=p.color;ctx.lineWidth=5*a+1;ctx.beginPath();ctx.ellipse(p.x,p.y,p.size*(1.2-a),p.size*(1.2-a)*.45,0,0,Math.PI*2);ctx.stroke();}
    else if(p.kind==='text'){ctx.globalAlpha=Math.min(1,a*1.6);ctx.lineWidth=5;ctx.strokeStyle='#0a0f1a';ctx.font=`900 ${p.size}px system-ui`;ctx.textAlign='center';ctx.strokeText(p.text,p.x,p.y);ctx.fillStyle=p.color;ctx.fillText(p.text,p.x,p.y);}
  }
  ctx.globalAlpha=1;
}
let callout=null;
function placeName(g){return g.endlessSite?.name??(g.lvl?ZONES[g.lvl.zone].name:placeFor(g.date??date).name);}
function callOut(title,sub,color,dur=2.6){if(game)quietSquadRadio(game.t);callout={title,sub,color,start:performance.now()/1000,dur};}
function drawCallout(){
  if(!callout)return;const age=performance.now()/1000-callout.start;if(age>callout.dur){callout=null;return;}
  const k=Math.min(1,age/.18),out=Math.min(1,(callout.dur-age)/.32),pop=.95+k*.05;
  ctx.save();ctx.globalAlpha=out;ctx.translate(W/2,150);ctx.scale(pop,pop);
  ctx.font='900 41px "Russo One",system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  ctx.lineWidth=7;ctx.strokeStyle='#0a0f1a';ctx.strokeText(callout.title,0,0);
  ctx.shadowColor=callout.color;ctx.shadowBlur=30;ctx.fillStyle=callout.color;ctx.fillText(callout.title,0,0);ctx.shadowBlur=0;
  ctx.restore();
  if(callout.sub){ctx.save();ctx.globalAlpha=out*k;ctx.font='800 25px system-ui';const w=Math.min(1200,ctx.measureText(callout.sub).width+60);
    box(W/2-w/2,180,w,44,'#0b1324e8',callout.color);text(callout.sub,W/2,202,25,'#f4f8ff','center',800);ctx.restore();}
}
function drawStageClock(ms){
  if(game.mode!=='drill'||game.endAt!==null)return;
  const left=game.stageDeadline()-ms;if(callout||!(left>0&&left<4.5))return;
  const on=Math.floor(ms*4)%2===0;ctx.save();ctx.globalAlpha=on?.95:.6;
  box(W/2-300,196,600,52,'#3a0d14e8','#ff5a5a');
  text(`⚠  STAGE ${game.stage+1} IN ${Math.ceil(left)} · CLEAR THE ROAD FOR A BONUS`,W/2,222,22,'#ffd1d1','center',900);ctx.restore();
}
function currentWarning(ms,labels=[]){return game.warnTimes.map((t,i)=>[t,labels[i]||'ROBOT SURGE INCOMING']).find(([t])=>t<game.duration&&ms>t-3.5&&ms<t);}
function drawWarnings(ms){
  drawStageClock(ms);drawCallout();
  if(game.mode==='drill'&&game.endAt===null){
    const threats=game.drillThreats();
    const incoming=threats.length?threats:
      [...new Set(game.stageQueue.filter(robot=>robot.at<game.duration&&robot.at-ms<=2).map(robot=>robot.lane))].map(lane=>({lane}));
    for(const {lane,label,at} of incoming){
      const y=foot(lane)-56;
      const width=label?228:128;
      box(W-18-width,y-23,width,46,'#391921f0',label?'#ffc487':'#ff876e');
      const warning=label?`‹ ${label.toUpperCase()} · ${Math.ceil(at-ms)}s`:'‹ INCOMING';
      text(warning,W-18-width/2,y,label?20:17,'#ffdfbc','center',900);
    }
  }
  const labels=game.mode==='drill'?['ROBOT SURGE INCOMING','LAST ASSAULT INCOMING']:['ROBOT SURGE INCOMING','ROBOT SURGE INCOMING','BREAKER APPROACHING'];
  const warn=currentWarning(ms,labels);
  if(warn){
    const on=Math.floor(ms*4)%2===0;
    ctx.save();ctx.globalAlpha=on?.95:.55;
    box(W/2-250,196,500,52,'#3a0d14e8','#ff5a5a');text('⚠  '+warn[1],W/2,222,26,'#ffd1d1','center',900);
    for(let lane=0;lane<5;lane++){const y=foot(lane)-60,x=W-70+Math.sin(ms*10)*8;
      ctx.fillStyle='#ff4b4b';ctx.beginPath();ctx.moveTo(x-30,y);ctx.lineTo(x,y-18);ctx.lineTo(x,y+18);ctx.closePath();ctx.fill();}
    ctx.restore();
  }
  if(game.combo>=3&&game.comboT>0){
    const k=game.comboT/1.1;ctx.save();ctx.globalAlpha=Math.min(1,k*2);
    ctx.font=`900 ${26+Math.min(8,game.combo)*2}px system-ui`;ctx.textAlign='right';ctx.lineWidth=6;ctx.strokeStyle='#1a0d05';
    const label='×'+Math.min(game.tw(4)?8:5,game.combo)+' COMBO';ctx.strokeText(label,W-24,236);ctx.fillStyle='#ffd25e';ctx.fillText(label,W-24,236);ctx.restore();
  }
}

function drawBolts(){
  for(const b of bolts){ctx.save();ctx.globalAlpha=Math.min(1,b.life*3);ctx.shadowColor='#9fd0ff';ctx.shadowBlur=26;ctx.strokeStyle='#f4fbff';ctx.lineWidth=5;
    ctx.beginPath();b.pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.restore();}
}
// Draw at the screen's real pixel density (up to 2x) so the game stays sharp on big and high-DPI screens.
const minScale=.75;
let scale=1, maxScale=2, slowTime=0;
function fitCanvas(){
  if(game?.warmup){
    battlefield.style.setProperty('--warmup-board-bottom',`${battlefield.clientHeight-canvas.offsetTop-canvas.offsetHeight}px`);
    battlefield.style.setProperty('--warmup-board-top',`${canvas.offsetTop}px`);
    battlefield.style.setProperty('--warmup-board-right',`${battlefield.clientWidth-canvas.offsetLeft-canvas.offsetWidth}px`);
    battlefield.style.setProperty('--warmup-board-width',`${canvas.offsetWidth}px`);
    battlefield.style.setProperty('--warmup-board-height',`${canvas.offsetHeight}px`);
  }
  const cw=canvas.clientWidth;
  if(!cw)return;
  portraitArtScale=portraitBoard.matches&&!sideways&&game?.status!=='result'&&document.body.classList.contains('battle-active')
    ? Math.max(1,Math.min(2.35,canvas.clientHeight/cw*W/H)) : 1;
  const want=Math.min(maxScale,Math.max(1,Math.ceil(cw*(window.devicePixelRatio||1)/W*4)/4));
  if(want!==scale||canvas.width!==Math.round(W*want)){scale=want;canvas.width=Math.round(W*want);canvas.height=Math.round(H*want);}
}
if(window.ResizeObserver)new ResizeObserver(fitCanvas).observe(canvas);
addEventListener('resize',fitCanvas);fitCanvas();
const hiRes={}, zoneArt={};
// Where the walkable floor starts in each source painting, measured from its top.
const CURBS={
  'osmany-hall':.548,'central-library':.73,'mist-field':.32,'faculty-towers':.415,
  'admin-court':.425,'old-cafe':.45,muktomoncho:.393,'hall-road':.409,'ndc-walk':.42,
  zone1:.278,zone1burn:.278,zone2:.282,zone3:.28,zone4:.30,zone5:.257,
};
function zoneImage(name){
  if(!zoneArt[name]){
    const img=new Image();
    img.src=url(name+'.webp');
    zoneArt[name]=img;
  }
  return zoneArt[name];
}
// the daily place on campus (places.mjs) picks the painted scene; the weather only changes the rules and the sky
function artFor(view){
  if(view?.endlessSite)return view.endlessSite.art;
  if(view?.lvl)return ZONES[view.lvl.zone].art;
  const art=placeFor(view?.date??date).art;
  return view?.level===2&&art==='zone1'?'zone1burn':art;
}
for(const name of ['bg1','bg2']){const img=new Image();img.src=url(name+'@2x.webp');hiRes[name]=img;}
function render(){
  ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.fillStyle='#152032';ctx.fillRect(0,0,W,H);
  const view=game||demo;
  const key=view?.level===2?'bg2':'bg1';
  const arenaArt=artFor(view);
  const backdrop=zoneImage(arenaArt);
  const painted=backdrop.naturalWidth?backdrop:null;
  const map=painted||(view?.mode==='drill'?null:scale>1.2&&hiRes[key].naturalWidth?hiRes[key]:art[key]);
  if(painted&&view&&CURBS[arenaArt]){
    const {naturalWidth:w,naturalHeight:h}=painted, curb=Math.round(h*CURBS[arenaArt]);
    drawPaintedBand(painted,w,0,curb,0,ROAD);
    if(arenaArt==='central-library')drawLibraryFloor();
    else drawPaintedBand(painted,w,curb,h-curb,ROAD,H-ROAD);
  }else if(map?.naturalWidth)drawCover(map);
  const arena=view?view.arenaId:arenaIndex(date), season=seasonOf(date), clock=view?view.t:performance.now()/1000;
  sceneBack(ctx,arena,clock,season,view,map,Boolean(painted));
  if(!view){sceneFront(ctx,arena,clock,season,null,true);return;} // calm: lighter weather behind the menu
  const real=game;game=view; // the demo battle is drawn with the same code as a real game
  try{drawField(!real,season);}finally{game=real;}
}
// Crop each scenery band around the center when the envelope gets taller.
function drawPaintedBand(paint,width,sourceY,sourceHeight,y,height){
  const visibleWidth=width/Math.sqrt(portraitArtScale);
  ctx.drawImage(paint,(width-visibleWidth)/2,sourceY,visibleWidth,sourceHeight,0,y,W,height);
}
// a polished floor under the lanes for indoor places, lit by the painting's own floor colour
function drawLibraryFloor(){
  const base=ctx.createLinearGradient(0,ROAD,0,H);base.addColorStop(0,'#4a2e1a');base.addColorStop(.5,'#6b4426');base.addColorStop(1,'#3d2414');
  ctx.fillStyle=base;ctx.fillRect(0,ROAD,W,H-ROAD);
  for(let y=ROAD,r=0;y<H;y+=31,r++)for(let x=-(r%2)*110,k=0;x<W;x+=220,k++){ // planks, each a slightly different tone
    const t=((r*7+k*13)%5)/5;ctx.fillStyle=`rgba(${t>.5?255:0},${t>.5?200:0},${t>.5?140:0},${.03+.05*Math.abs(t-.5)})`;ctx.fillRect(x,y,220,31);}
  const g=ctx.createLinearGradient(0,ROAD,0,H);g.addColorStop(0,'rgba(20,10,4,.4)');g.addColorStop(.25,'rgba(30,16,6,.05)');g.addColorStop(1,'rgba(10,5,2,.35)');
  ctx.fillStyle=g;ctx.fillRect(0,ROAD,W,H-ROAD);
  ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=2;
    for(let y=ROAD+31,r=0;y<H;y+=31,r++){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();
      for(let x=(r%2)*110;x<W;x+=220){ctx.beginPath();ctx.moveTo(x,y-31);ctx.lineTo(x,y);ctx.stroke();}}
    const shine=ctx.createLinearGradient(0,0,W,0);shine.addColorStop(0,'rgba(255,190,110,0)');shine.addColorStop(.5,'rgba(255,190,110,.1)');shine.addColorStop(1,'rgba(255,190,110,0)');
    ctx.fillStyle=shine;ctx.fillRect(0,ROAD,W,H-ROAD);
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(0,ROAD,W,8); // the edge where the shelves meet the floor
}
// a background image of any shape fills the 1600×900 field (cropped, never stretched)
function drawCover(img){
  const k=Math.max(W/img.naturalWidth,H/img.naturalHeight),w=img.naturalWidth*k,h=img.naturalHeight*k;
  ctx.drawImage(img,(W-w)/2,(H-h)/2,w,h);
}
function drawLaneLines(view){
  ctx.save();
  const surface=artFor(view);
  const roadStyle=surface==='zone4'?'#b4e9f0':surface==='central-library'?'#edcca0':'#edf0e9';
  const edge=ctx.createLinearGradient(0,ROAD,0,ROAD+28);
  edge.addColorStop(0,'#1119229c');edge.addColorStop(1,'#11192200');
  ctx.fillStyle=edge;ctx.fillRect(GATE,ROAD,W-GATE,28);
  for(let lane=0;lane<=5;lane++){
    const outer=lane===0||lane===5,y=ROAD+lane*ROW+(lane===0?3:0);
    ctx.setLineDash(outer?[]:[33,23]);ctx.lineDashOffset=7;
    line(GATE+10,y,W-12,y,'#10192299',outer?7:5.5);
    line(GATE+10,y,W-12,y,outer?'#e8c275c9':roadStyle+'bd',outer?3.5:3);
  }
  ctx.setLineDash([]);
  ctx.fillStyle='#101924b8';ctx.fillRect(GATE-12,ROAD,12,ROW*5);
  for(let lane=0;lane<5;lane++)for(let offset=9;offset<ROW-14;offset+=24){
    const y=ROAD+lane*ROW+offset;
    line(GATE-10,y+6,GATE-2,y,'#e7bb62d9',3);
  }
  if(view.selected!==null){
    for(let lane=0;lane<5;lane++)for(let col=0;col<COLS;col++){
      if(!view.canBuild(lane,col)||view.heroes.some(h=>h.lane===lane&&h.col===col))continue;
      box(GRID+col*COL+8,ROAD+lane*ROW+8,COL-16,ROW-16,'#10233134','#a8d5e29c');
    }
  }
  const friend=view.selectedFriend();
  if(friend)for(const tile of view.friendTiles(friend.type)){
    const lane=Math.floor(tile/COLS),col=tile%COLS;
    box(GRID+col*COL+8,ROAD+lane*ROW+8,COL-16,ROW-16,friend.combo.color+'55',friend.combo.color);
    text('🤝',center(col),ROAD+lane*ROW+63,33,'#fff','center');
  }
  ctx.restore();
}
function drawZoneTiles(ms){
  if(!game.lvl&&!game.endless)return;
  const lake=artFor(game)==='zone4'&&zoneArt.zone4?.naturalWidth;
  if(lake)for(let lane=0;lane<5;lane++){ // Monpura Lake: the dry lanes are floating boardwalks
    if(game.water.has(lane))continue;
    const y=ROAD+lane*ROW+8,h=ROW-16;
    ctx.fillStyle='#6b4a2c';ctx.fillRect(GRID-10,y,W-GRID+10,h);
    for(let x=GRID-10;x<W;x+=34){ctx.fillStyle=(x/34|0)%2?'#8a603a':'#7c5533';ctx.fillRect(x,y+3,32,h-6);}
    ctx.fillStyle='rgba(20,40,60,.55)';ctx.fillRect(GRID-10,y+h-4,W-GRID+10,6);
  }
  for(const lane of game.water){
    if(lake)continue; // the lake background is already water
    const y=ROAD+lane*ROW;
    const g=ctx.createLinearGradient(0,y,0,y+ROW);g.addColorStop(0,'rgba(40,110,170,.62)');g.addColorStop(1,'rgba(20,70,130,.72)');
    ctx.fillStyle=g;ctx.fillRect(GRID-8,y+4,W-GRID+8,ROW-8);
    ctx.save();ctx.strokeStyle='rgba(190,230,255,.28)';ctx.lineWidth=2;
    for(let i=0;i<14;i++){const x=GRID+((i*113+ms*30)%(W-GRID)),yy=y+20+(i*37)%(ROW-40);ctx.beginPath();ctx.ellipse(x,yy,26,5,0,0,Math.PI*2);ctx.stroke();}
    ctx.restore();
  }
  for(const k of game.rafts){
    const lane=Math.floor(k/9),col=k%9,x=GRID+col*COL,y=ROAD+lane*ROW,bob=Math.sin(ms*2+k)*2;
    ctx.fillStyle='#7a5432';ctx.fillRect(x+10,y+18+bob,COL-20,ROW-34);
    ctx.fillStyle='#9a6d42';for(let i=0;i<4;i++)ctx.fillRect(x+12,y+22+bob+i*((ROW-42)/4),COL-24,(ROW-42)/4-4);
    ctx.strokeStyle='#4a321c';ctx.lineWidth=3;ctx.strokeRect(x+10,y+18+bob,COL-20,ROW-34);
    if(game.lvl?.raftKits){
      ctx.fillStyle='#49b4c5';ctx.fillRect(x+9,y+17+bob,8,ROW-33);ctx.fillRect(x+COL-17,y+17+bob,8,ROW-33);
      if(game.lastRaft?.lane===lane&&game.lastRaft.col===col&&game.lastRaft.until>ms)
        text('NILA · RAFT READY',x+COL/2,y+ROW-20,15,'#fff9bd','center',900);
    }
  }
  for(const k of game.blocked){
    const lane=Math.floor(k/9),col=k%9,x=GRID+col*COL+10,y=ROAD+lane*ROW+12,w=COL-20,h=ROW-24;
    ctx.fillStyle='#1b2a3a';ctx.fillRect(x,y,w,h);
    const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'rgba(140,200,255,.45)');g.addColorStop(1,'rgba(40,80,130,.25)');
    ctx.fillStyle=g;ctx.fillRect(x+6,y+6,w-12,h-12);
    ctx.strokeStyle='#9aa8b8';ctx.lineWidth=4;ctx.strokeRect(x,y,w,h);ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w/2,y+h);ctx.moveTo(x,y+h/2);ctx.lineTo(x+w,y+h/2);ctx.stroke();
  }
  for(const lane of game.conveyor){
    const y=ROAD+lane*ROW+6,soon=game.beltT-ms<1.5;
    ctx.fillStyle='rgba(30,36,46,.72)';ctx.fillRect(GRID-8,y,W-GRID+8,ROW-12);
    ctx.save();ctx.beginPath();ctx.rect(GRID-8,y,W-GRID+8,ROW-12);ctx.clip();
    ctx.strokeStyle=soon&&Math.floor(ms*6)%2?'rgba(255,190,60,.75)':'rgba(255,190,60,.32)';ctx.lineWidth=6;
    const off=(ms*(soon?90:25))%60;
    for(let x=GRID-60+off;x<W+40;x+=60){ctx.beginPath();ctx.moveTo(x,y+18);ctx.lineTo(x+18,y+(ROW-12)/2);ctx.lineTo(x,y+ROW-30);ctx.stroke();}
    ctx.restore();
  }
}
function drawVictoryClaps(){
  const seconds=Math.min(VICTORY_CLAPS_MS,Math.max(0,performance.now()-outcomeAt))/1000;
  const still=reducedMotion.matches||shownResult;
  for(const h of game.heroes){
    const {height,color}=HERO[h.type];
    const phase=(seconds+h.lane*.04+h.col*.025)/.38%1;
    const close=still?0:Math.abs(Math.sin(phase*Math.PI));
    const y=h.y-(still?0:close*4);
    image('hero'+h.type,h.x,y,height);
    if(shownResult)continue;

    // Draw two gauntlets in front of the idle pose, opening and meeting at chest height.
    ctx.save();
    ctx.translate(h.x+height*.19,y-height*.58);
    for(const side of [-1,1]){
      ctx.save();
      ctx.translate(side*(6+close*height*.14),close*5);
      ctx.rotate(side*(-.23-close*.28));
      ctx.fillStyle='#132234';
      ctx.strokeStyle=color;
      ctx.lineWidth=2;
      ctx.beginPath();ctx.roundRect(-6,-11,12,23,4);ctx.fill();ctx.stroke();
      line(-3,-4,3,-4,'#e8f3ff',2);
      ctx.restore();
    }
    if(close<.38){
      ctx.globalAlpha=1-close/.38;
      line(-14,-16,-23,-23,'#ffe8a2',3);
      line(0,-17,0,-28,'#ffe8a2',3);
      line(14,-16,23,-23,'#ffe8a2',3);
    }
    ctx.restore();
  }
  if(!shownResult){
    box(W/2-172,ROAD-69,344,45,'#0d1f29ef','#a9dfa7');
    text('ALL CLEAR!',W/2,ROAD-47,28,'#bdffbc','center',900);
  }
}
function drawBreach(){
  const age=Math.min(BREACH_SCENE_MS,Math.max(0,performance.now()-outcomeAt))/1000;
  const still=reducedMotion.matches||shownResult;
  const progress=still?1:age/(BREACH_SCENE_MS/1000);
  ctx.fillStyle='#0e0714a6';ctx.fillRect(0,0,W,H);
  const light=still?0.7:.62+Math.sin(age*4)*.22;
  ctx.save();ctx.globalAlpha=light;
  glow(70,ROAD+160,'#ff372eba',470);
  glow(W-140,ROAD-55,'#ff482f90',380);
  ctx.restore();

  const lead=game.enemies.find(v=>v.dead===undefined&&v.x<GATE+24);
  const lane=lead?.lane??2;
  for(let row=0;row<5;row++){
    const distance=Math.abs(row-lane), type=row===lane?(lead?.type??5):[2,0,4,0,2][row];
    const x=GATE+190+distance*185+(1-progress)*460;
    const y=foot(row), height=Math.min(ENEMY[type].height*1.25,y-ROAD-8);
    glow(x,y-height*.42,'#ff4c3768',height*.8);
    ctx.save();ctx.filter='brightness(.74) saturate(.85)';
    image('foe'+type,x,y-(still?0:Math.sin(age*13+row)*3),height);
    ctx.restore();
  }
  if(shownResult)return;
  box(W/2-240,ROAD-91,480,65,'#240d16eb','#ff826a');
  text('CAMPUS BREACHED',W/2,ROAD-69,27,'#ffd7ce','center',900);
  text('Robots have taken the grounds.',W/2,ROAD-43,19,'#fff0dc','center',650);
}
function drawField(attract,season){
  const ms=game.t;
  if(!attract&&game.status==='result'&&outcomeAt!==null){
    drawZoneTiles(ms);drawLaneLines(game);
    if(game.won)drawVictoryClaps();
    else drawBreach();
    return;
  }
  ctx.save();
  if(shake>0&&!reducedMotion.matches)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  drawZoneTiles(ms);
  if(!attract)drawLaneLines(game);
  if(game.lvl?.raftKits){
    const y=foot(0)-19;
    box(18,y-34,111,58,'#103842e8','#80d9df');
    text('NILA',73,y-13,19,'#d1fffa','center',900);
    text('RAFT CREW',73,y+7,12,'#9edbe8','center',700);
  }
  drawAmbience();
  const lane=Math.floor((my-ROAD)/ROW),col=Math.floor((mx-GRID)/COL);
  if(game.warmup&&game.placing){
    box(GRID+game.column*COL+3,ROAD+game.lane*ROW+3,COL-6,ROW-6,'#ffe68544','#fff09c');
  }
  if(game.warmup&&game.collecting){
    const {x,y}=game.trainingOrb;
    glow(x,y,'#ffe084a5',67);
    ctx.save();
    ctx.strokeStyle='#fff0a7';ctx.lineWidth=4;
    ctx.beginPath();ctx.arc(x,y,38,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  if(game.raftSelected){
    for(let l=0;l<5;l++)for(let c=0;c<COLS;c++)if(game.canRaft(l,c)){
      ctx.strokeStyle=l===lane&&c===col?'#fff7ab':'#87e0eeb0';ctx.lineWidth=l===lane&&c===col?5:2;
      ctx.strokeRect(GRID+c*COL+5,ROAD+l*ROW+5,COL-10,ROW-10);
    }
  }
  if(game.selected!==null&&lane>=0&&lane<5&&col>=0&&col<COLS){
    const legal=validDeployment(game,lane,col);
    if(cardDrag?.moved){
      const x=GRID+col*COL+4,y=ROAD+lane*ROW+4;
      box(x,y,COL-8,ROW-8,legal?'#3ca79583':'#b2303b80',legal?'#c4ffe8':'#ffadad');
      text(legal?'↓':'×',center(col),y+22,25,legal?'#dcfff4':'#ffddd6','center',900);
    }else if(!game.heroes.some(h=>h.lane===lane&&h.col===col)){
      ctx.fillStyle=legal?'#91c9ec41':'#ff606055';ctx.fillRect(GRID+col*COL,ROAD+lane*ROW,COL,ROW);
    }
    if(legal){
      ctx.save();ctx.globalAlpha=cardDrag?.moved?.74:.5;image('hero'+game.selected,center(col),foot(lane),HERO[game.selected].height);ctx.restore();
    }
  }
  for(const v of game.enemies){
    const visibility=game.arenaId===4?fogEnemyOpacity(ms,v.x):1;
    if(visibility<=0)continue;
    const spec=ENEMY[v.type], y=foot(v.lane);
    ctx.save();ctx.globalAlpha=visibility*(v.dead!==undefined?Math.max(0,1-(ms-v.dead)/.7):v.type===3?.56:1);
    if(v.freeze>0)glow(v.x,y-62,'#a4eaff91',72);
    if(v.dead===undefined&&v.hexUntil>ms){
      glow(v.x,y-spec.height*.52,'#e784ff91',58);
      text('HEX',v.x,Math.max(ROAD+12,y-spec.height-37),18,'#f0b1ff','center',800);
    }
    if(v.type===6)glow(v.x,y-85,'#b96aff98',115);
    if(v.mega&&v.dead===undefined){glow(v.x,y-spec.height*.7,'#ff3b2b88',120+Math.sin(ms*6)*10);}
    if(v.gold&&v.dead===undefined){glow(v.x,y-spec.height*.5,'#ffd54a8a',74);ctx.filter='sepia(1) saturate(5) hue-rotate(-12deg) brightness(1.15)';}
    if(v.flash>0)ctx.filter='brightness(1.55)';
    let tall=spec.height*(v.size??1);
    let lift=0;
    if(v.type===SHADE&&v.dead===undefined&&!game.visible(v))ctx.globalAlpha*=.13+.06*Math.sin(ms*6+v.x); // a faint shimmer while hidden
    if(v.type===DIVER&&v.under&&v.dead===undefined){ctx.globalAlpha*=.22;ctx.strokeStyle='rgba(200,235,255,.6)';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(v.x,y-10,34+Math.sin(ms*8)*4,8,0,0,Math.PI*2);ctx.stroke();}
    if(v.type===JET){lift=58+Math.sin(ms*4+v.x*.02)*8;
      if(v.lane===0)lift*=.58;
      ctx.save();ctx.globalAlpha*=.3;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(v.x,y-4,40,9,0,0,Math.PI*2);ctx.fill();ctx.restore();
      glow(v.x+tall*.62,y-lift-tall*.35,'#7fd4ff90',36);}
    if(v.type===SHIELD&&v.shield<=0&&!v.flash)ctx.filter='saturate(.25) brightness(.85)'; // shield broken
    if(v.type===SHIELD&&v.shield>0&&v.dead===undefined)glow(v.x-tall*.32,y-tall*.5,'#5fe3ff55',60);
    tall=Math.min(tall,y-ROAD-lift-13);
    image('foe'+v.type,v.x,y-lift+Math.sin(v.x*.067)*2.5,tall);
    ctx.filter='none';

    if((v.hp<(v.maxHp||spec.hp)||v.type===6||v.mega)&&!(v.type===SHADE&&!game.visible(v)))bar(v.x-36,Math.max(ROAD+5,y-tall-lift-10),72,6,v.hp/(v.maxHp||spec.hp),v.type===6?'#c38aff':'#ff8580');
    if(v.mega&&v.dead===undefined)text('MEGA MAUL',v.x,Math.max(ROAD+12,y-tall-20),18,'#ffb0a0','center',900);
    if(v.type===6){
      text('BREAKER '+Math.ceil(Math.max(v.hp,0))+'/'+v.maxHp,v.x,Math.max(ROAD+13,y-tall-25),17,'#ebcfff','center',800);
      if(v.warn>=0)text('REACTOR CHARGING',v.x,Math.max(ROAD+32,y-tall-52),18,'#ff9dc9','center',800);
    }
    ctx.restore();
  }
  for(const p of game.duoPairs()){ // Friend Combo link between two friends side by side
    const {x,y}=game.duoSpot(p), ya=p.a.y-HERO[p.a.type].height*.6, yb=p.b.y-HERO[p.b.type].height*.6;
    ctx.save();ctx.lineCap='round';
    if(p.ready){const pulse=.6+.4*Math.sin(ms*8);
      glow(x,y,p.duo.color+'aa',52+pulse*10);ctx.strokeStyle=p.duo.color;ctx.lineWidth=5;ctx.shadowColor=p.duo.color;ctx.shadowBlur=16;
      ctx.beginPath();ctx.moveTo(p.a.x,ya);ctx.quadraticCurveTo(x,y+10,p.b.x,yb);ctx.stroke();ctx.shadowBlur=0;
      ctx.fillStyle='#0b1428';ctx.strokeStyle=p.duo.color;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,30+pulse*3,0,Math.PI*2);ctx.fill();ctx.stroke();
      text('🤝',x,y+2,30,'#fff','center');
      box(x-82,y-62,164,26,'#0b1428e8',p.duo.color);text(p.duo.name.toUpperCase(),x,y-49,15,p.duo.color,'center',900);
    }else{ctx.globalAlpha=.55;ctx.setLineDash([6,8]);ctx.strokeStyle=p.duo.color;ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(p.a.x,ya);ctx.quadraticCurveTo(x,y+10,p.b.x,yb);ctx.stroke();ctx.setLineDash([]);text('🤝',x,y+30,20,'#fff','center');}
    ctx.restore();
  }
  for(const h of game.heroes){
    const spec=HERO[h.type],y=h.y-h.lift*185;
    const pose=h.lift>0?'-flight':h.poseUntil>ms?'-power':h.attackUntil>ms?'-attack':'';
    if(h.charge>=1){glow(h.x,y-11,spec.color+'92',39);ctx.strokeStyle='#ffe679';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(h.x,y-4,37,9,0,0,Math.PI*2);ctx.stroke();}
    image('hero'+h.type+pose,h.x,y,spec.height);
    const maxHp=h.maxHp??spec.hp;
    if(h.hp<maxHp)bar(h.x-31,y-spec.height-7,62,5,h.hp/maxHp,'#a3e49c');
    if(h.stun>0)text('★',h.x,y-spec.height-24,24,'#ffdd77','center');
    if(game.canFly(h)){box(h.x+20,h.y-spec.height-60,40,30,'#224b65','#75d5ff');text('✦',h.x+40,h.y-spec.height-45,22,'#c9fbff','center');}
  }
  for(const s of game.shots)image('shot'+s.type,s.x,s.y+12,s.type===2?36:30);
  for(const s of game.enemyShots){glow(s.x,s.y,s.color+'93',20);line(s.x,s.y,s.x+18,s.y,s.color,5);}
  for(const o of game.orbs){
    const age=ms-o.born, gather=Math.max(0,Math.min(1,(age-.18)/.58));
    const color=o.lucky?'#ffdc83':o.type?'#7fe8ff':'#d48bff';
    if(o.rise&&!o.collect&&age<.8){
      const t=Math.min(1,age/.8);
      ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle=color;ctx.lineWidth=4;
      ctx.beginPath();ctx.ellipse(o.x,o.origin,14+54*t,5+16*t,0,0,Math.PI*2);ctx.stroke();
      if(!reducedMotion.matches)for(let i=0;i<7;i++){
        const angle=i*Math.PI*2/7+t*1.4;
        ctx.fillStyle=color;ctx.beginPath();
        ctx.arc(o.x+Math.cos(angle)*(12+35*t),o.origin-86*t+Math.sin(angle)*14,5*(1-t)+1,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
    if(o.rise&&age<.18&&!o.collect)continue;
    const pulse=reducedMotion.matches?1:1+.12*Math.sin(ms*5+o.x*.012);
    const size=o.collect?36:46*pulse*(o.rise?.36+.64*gather:1);
    glow(o.x,o.y,color+'b3',size*1.5);
    if(!o.collect){
      const angle=reducedMotion.matches?-.7:ms*1.8+o.x*.03;
      ctx.save();ctx.strokeStyle=color;ctx.globalAlpha=(.38+.3*gather)*pulse;ctx.lineWidth=2.5;
      ctx.beginPath();ctx.ellipse(o.x,o.y,size*.68,size*.38,angle,0,Math.PI*1.45);ctx.stroke();
      ctx.restore();
    }
    if(o.lucky){ctx.save();ctx.filter='sepia(1) saturate(5) hue-rotate(-15deg) brightness(1.2)';}
    image(o.type?'cyan':'purple',o.x,o.y+size/2,size);
    if(o.lucky){ctx.restore();if(!o.collect)text('×3',o.x+24,o.y-22,18,'#ffe066','center',900);}
  }
  for(const m of meteorMarks){ // meteor target on the ground, then the falling fireball
    const k=1-m.life/1.4;ctx.save();ctx.globalAlpha=.5+.4*Math.sin(ms*18);ctx.strokeStyle='#ff7b3a';ctx.lineWidth=3;ctx.setLineDash([10,8]);
    ctx.beginPath();ctx.ellipse(m.x,m.y-6,120*(1.15-k*.15),30,0,0,Math.PI*2);ctx.stroke();ctx.restore();
    if(k>.55){const f=(k-.55)/.45,fx=m.x+260*(1-f),fy=m.y-6-620*(1-f);glow(fx,fy,'#ffb04acc',60);ctx.save();ctx.strokeStyle='rgba(255,170,80,.6)';ctx.lineWidth=14;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx+90,fy-210);ctx.stroke();ctx.restore();
      ctx.fillStyle='#fff1c8';ctx.beginPath();ctx.arc(fx,fy,16,0,Math.PI*2);ctx.fill();}
  }
  for(const stone of game.stones){const color=stoneColor[stone.kind];glow(stone.x,stone.y,color+'91',34);text('◆',stone.x,stone.y,36,color,'center');text(STONES[stone.kind],stone.x,stone.y+26,16,color,'center');}
  for(const d of game.drones){
    const bay=GATE-60,y=foot(d.lane)-45;
    box(bay-33,y+10,66,25,'#0c1722c4',d.available?'#7ab9d3c2':'#52616d');
    if(!d.available&&!d.target){
      text('×',bay,y+22,21,'#a8b5bd','center',800);
      continue;
    }
    const x=d.x,bob=reducedMotion.matches?0:Math.sin(ms*8+d.lane)*2;
    ctx.save();ctx.translate(x,y+bob);
    glow(0,0,'#68dfff99',35);
    line(-27,0,27,0,'#9ac4d5',4);
    box(-13,-10,26,19,'#204757','#84d7ee');
    box(-32,-4,11,9,'#a6dae5','#2b5d72');
    box(21,-4,11,9,'#a6dae5','#2b5d72');
    line(-6,0,6,0,'#bdfcff',3);
    ctx.restore();
  }
  for(const effect of game.fx){
    ctx.save();ctx.globalAlpha=effect.ttl/effect.max;
    ctx.shadowColor=effect.color;ctx.shadowBlur=17;
    line(effect.x,effect.y,effect.targetX,effect.targetY,effect.color,effect.width);
    ctx.restore();
  }
  ctx.save();ctx.beginPath();ctx.rect(0,ROAD,W,H-ROAD);ctx.clip();drawParts();ctx.restore();
  sceneFront(ctx,game.arenaId,ms,season,game);drawBolts();
  ctx.restore();
  if(flash>0&&!reducedMotion.matches){ctx.save();ctx.globalAlpha=Math.min(.6,flash);ctx.fillStyle=flashColor;ctx.fillRect(0,0,W,H);ctx.restore();}
  if(attract)return;
  drawWarnings(ms);
  if(ms<0&&game.status!=='brief'&&game.mode==='drill'){
    text(Math.ceil(-ms),W/2,410,102,'#fff0bb','center',850);
    box(W/2-355,486,710,119,'#0c162bee','#75c6ed');
    text(placeFor(game.date).name.toUpperCase()+' · '+game.arena.name.toUpperCase(),W/2,514,29,'#9fe8ff','center',900);
    text('Pick a student, then place them in a marked lane.',W/2,553,25,'#fff1c9','center',750);
    text('Tap energy cores to deploy more students.',W/2,583,20,'#d7e4f4','center',700);
  }
  else if(ms<0&&game.status!=='brief'){
    text(Math.ceil(-ms),W/2,H/2-20,104,'#fff0bb','center',850);
    box(W/2-360,H/2+46,720,138,'#0d1729e6','#ffcf78');
    text((game.lvl?'':placeName(game).toUpperCase()+' · ')+game.arena.name.toUpperCase(),W/2,H/2+72,24,'#9fdcff','center',900);
    text(game.arena.text,W/2,H/2+100,19,'#e1edff','center',650);
    text((game.twist2?'DOUBLE TWIST · ':'TWIST · ')+game.twist.name.toUpperCase()+(game.twist2?' + '+game.twist2.name.toUpperCase():''),W/2,H/2+132,24,'#ffcf78','center',900);
    text(game.twist2?game.twist.text+' · '+game.twist2.text:game.twist.text,W/2,H/2+160,game.twist2?15:19,'#e1edff','center',650);
    if(game.bonus)text('🛡️ CAMPUS SHIELD · +'+game.bonus+' ENERGY',W/2,H/2-96,24,'#9fffb4','center',900);
  }
  else if(game.bannerUntil>ms&&game.banner&&!callout&&!currentWarning(ms)){const off=by('prof-game').hidden?0:230;box(300+off,134,1000-off*1.2,47,'#102033da','#607596');text(game.banner,W/2+off*.4,157,off?20:24,'#fff1ba','center',750);}
}
const compact=matchMedia('(max-width: 650px)');
const radioCaption=document.createElement('p');
radioCaption.className='speech-bubble';
radioCaption.setAttribute('role','status');
battlefield.append(radioCaption);
const touchHints=document.createElement('div'), touchAlert=document.createElement('p'), touchCombos=document.createElement('div');
touchHints.className='touch-hints';
touchAlert.className='touch-tactic';
touchAlert.setAttribute('role','status');
touchAlert.hidden=true;
touchCombos.className='touch-combos';
touchCombos.hidden=true;
touchHints.append(touchAlert,touchCombos);
function syncBattleHints(){
  const inBoard=portraitBoard.matches&&!sideways&&document.body.classList.contains('battle-active');
  if(inBoard&&touchHints.parentElement!==battlefield)battlefield.append(touchHints);
  if(!inBoard&&touchHints.parentElement!==dock)by('touch-cards').after(touchHints);
}
portraitBoard.addEventListener('change',syncBattleHints);
syncBattleHints();
const raftCard=document.createElement('button'), raftHelp=document.createElement('p');
raftCard.type='button';
raftCard.className='raft-card';
raftCard.hidden=true;
raftCard.onclick=()=>{
  if(game?.selectRaft())canvas.focus({preventScroll:true});
  updateTouch();
};
by('touch-cards').append(raftCard);
raftHelp.className='raft-help';
raftHelp.textContent='Select Nila and tap water to build a raft. Then select a warrior and tap the raft. Swag reveals submerged Divers.';
raftHelp.hidden=true;
dock.append(raftHelp);
const warmupPanel=document.createElement('div');
warmupPanel.className='drill-warmup';
warmupPanel.hidden=true;
warmupPanel.innerHTML=`<div class="prof-avatar" aria-hidden="true">${PROF_SVG}</div>
  <div class="prof-bubble warmup-dialogue"><strong>Prof. Rafi</strong><p role="status"></p></div>`;
const warmupHint=warmupPanel.querySelector('p');
battlefield.append(warmupPanel);
const warmupSkip=document.createElement('button');
warmupSkip.type='button';warmupSkip.className='warmup-skip';
warmupSkip.innerHTML='Skip warm-up <span aria-hidden="true">⏭</span>';warmupSkip.hidden=true;
warmupSkip.onclick=startRankedDrill;
const warmupStart=document.createElement('button');
warmupStart.type='button';warmupStart.className='warmup-start prime';
warmupStart.textContent='Start Daily Drill';warmupStart.hidden=true;
warmupStart.onclick=startRankedDrill;
const warmupPractice=document.createElement('button');
warmupPractice.type='button';warmupPractice.className='warmup-start';
warmupPractice.textContent='Practice powers';warmupPractice.hidden=true;
warmupPractice.onclick=()=>{
  if(game?.warmup&&game.startPowerPractice()){
    updateTouch();
    by('field').focus({preventScroll:true});
  }
};
const warmupFlight=document.createElement('button');
warmupFlight.type='button';warmupFlight.className='prime';warmupFlight.hidden=true;
warmupFlight.onclick=()=>{game?.confirmTarget();updateTouch();};
const warmupBoard=document.createElement('button');
warmupBoard.type='button';warmupBoard.className='warmup-big-board';
warmupBoard.textContent='↻ Big board';warmupBoard.hidden=true;
const warmupRotateNote=document.createElement('p');
warmupRotateNote.className='warmup-rotation-note';
warmupRotateNote.setAttribute('role','status');
warmupRotateNote.hidden=true;
warmupBoard.onclick=()=>{
  setSideways(true);
  warmupBoard.hidden=true;
  warmupRotateNote.textContent='Turn your phone sideways.';
  warmupRotateNote.hidden=false;
  by('sideways-exit').focus({preventScroll:true});
};
battlefield.append(warmupRotateNote);
const warmupActions=document.createElement('div');
warmupActions.className='warmup-actions';
warmupActions.append(warmupFlight,warmupPractice,warmupStart,warmupSkip,warmupBoard);
battlefield.append(warmupActions);
const replayWarmup=document.createElement('button');
replayWarmup.type='button';replayWarmup.textContent='Replay full Drill tutorial';
replayWarmup.onclick=event=>{
  by('guide').hidden=true;
  warmupSeen=false;
  try{
    localStorage.removeItem(warmupKey);
    if(window.mistReddit&&!launchMode){
      localStorage.setItem(fullWarmupKey,'1');
      window.mistReddit.expand(event,'drill');
      return;
    }
  }catch{}
  launch('drill',null,false,false,true);
};
by('guide-back').after(replayWarmup);
let cardDrag=null;
function validDeployment(view,lane,col){
  return lane>=0&&lane<5&&col>=0&&col<COLS&&view.canBuild(lane,col)
    &&!view.heroes.some(hero=>hero.lane===lane&&hero.col===col)
    &&(!view.warmup||(view.placing&&lane===view.lane&&col===view.column));
}
function trackCardDrag(event){
  if(!cardDrag||event.pointerId!==cardDrag.id)return;
  const drag=cardDrag;
  if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<9)return;
  drag.moved=true;
  const r=canvas.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>=r.right||event.clientY<r.top||event.clientY>=r.bottom){
    mx=my=-1;
    return;
  }
  // Lift the preview above the finger, tapering the offset at the bottom edge.
  const lift=Math.min(30,(r.bottom-event.clientY)*.42);
  mx=(event.clientX-r.left)*W/r.width;
  my=(event.clientY-r.top-lift)*H/r.height;
}
function endCardDrag(drop,event){
  if(!cardDrag||(event&&event.pointerId!==cardDrag.id))return;
  const {button,id,run,type,moved}=cardDrag;
  if(drop&&moved)trackCardDrag(event);
  const lane=Math.floor((my-ROAD)/ROW),col=Math.floor((mx-GRID)/COL);
  cardDrag=null;
  if(button.hasPointerCapture(id))button.releasePointerCapture(id);
  if(drop&&moved&&game===run&&game.selected===type&&validDeployment(game,lane,col))game.place(lane,col);
  if(moved)mx=my=-1;
  if(drop&&game===run)updateTouch();
}
const touchCards=HERO.map(({name},i)=>{
  const button=document.createElement('button');
  button.type='button';
  button.style.setProperty('--student-color',HERO[i].color);
  button.title=`${name} · ${HERO[i].power} · key ${i+1}`;
  const portrait=document.createElement('img'),label=document.createElement('span');
  portrait.src=url('hero'+i+'.webp');portrait.alt='';portrait.draggable=false;portrait.decoding='async';
  button.append(portrait,label);
  const activate=()=>{
    if(!game)return;
    if(game.selected===i||game.select(i))canvas.focus({preventScroll:true});
    updateTouch();
  };
  // Respond at first contact, even if the browser never delivers a click after release.
  button.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0)return;
    event.preventDefault();
    activate();
    if(!portraitBoard.matches||sideways||game?.status!=='play'||game.selected!==i)return;
    cardDrag={id:event.pointerId,x:event.clientX,y:event.clientY,button,run:game,type:i,moved:false};
    button.setPointerCapture(event.pointerId);
  };
  button.onpointermove=trackCardDrag;
  button.onpointerup=event=>endCardDrag(true,event);
  button.onpointercancel=button.onlostpointercapture=event=>endCardDrag(false,event);
  button.onclick=event=>{if(event.detail===0)activate();}; // Keyboard and assistive activation.
  by('touch-cards').append(button);
  return button;
});
by('touch-pause').onclick=()=>{if(game?.status==='play'){game.status='pause';halt('pause');sound();}};
dock.addEventListener('dragstart',event=>event.preventDefault());
let previousTouch='', previousCombos='';
function updateTouch(){
  if(dock.hidden||!['play','brief'].includes(game.status))return;
  const raftMission=Boolean(game.lvl?.raftKits);
  by('touch-pause').hidden=Boolean(game.lvl?.timedMission||game.warmup);
  if(game.warmup){
    const pair=game.suggestedPair;
    const readyTip=pair
      ? `In the Drill, place ${HERO[pair.a].name} and ${HERO[pair.b].name} side by side when both cards are available. When both glow, tap 🤝.`
      : 'Match purple or cyan orbs to your card.';
    const text={
      card:`Pick Tether. You have ${game.energy[0]} purple, more than his ${game.cost(1)} cost.`,
      place:portraitBoard.matches&&!sideways?'Tap the glowing tile in lane 3, or drag Tether onto it.':'Tap the glowing tile in lane 3 to deploy Tether.',
      defend:'',
      collect:'Fahim costs 100 purple. You have 75. Tap the glowing purple orb to add 25.',
      reinforce:'Pick Fahim. Your purple count is 100, exactly his cost. You can buy a card when you have at least its cost in the matching color.',
      'place-reinforcement':'Tap the glowing tile in lane 4, one lane below Tether.',
      'collect-cyan':'Tap the glowing cyan orb. It adds 25 cyan energy for cyan cards like Portal.',
      power:'75 cyan is enough for Portal. Powers charge over time. Tap glowing Fahim to fire Pulse Beam.',
      'pick-friend':'Practice refill! Pick Zub, Fahim’s Friend Combo partner.',
      'place-friend':'Place Zub beside Fahim in the same lane. Only matching friends can combo.',
      combo:'Both warriors are charged! Tap 🤝 or Thunder Beam to use their Friend Combo.',
      'fly-aj':'Aj can target other lanes from the air. Tap his wings or use Lift Off below.',
      'fly-raks':'Raks can fly too. Tap her wings or use Lift Off.',
      'air-power':'Use Raks’s airborne Power Mode to hit robots in up to three lanes.',
      ready:game.quick?`${readyTip} During the Drill, tap ✦ above a deployed Aj or Raks to fly across lanes.`:'Power, combos and flight practiced. Start the 60-second Drill when ready.',
    }[game.step];
    if(warmupPanel.dataset.step!==game.step){
      warmupPanel.dataset.step=game.step;
      warmupHint.textContent=text;
      warmupPanel.hidden=!text;
      for(const entrance of warmupPanel.getAnimations())entrance.cancel();
      if(text){
        profVoice();
        if(!reducedMotion.matches)warmupPanel.animate(
          [{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:220,easing:'ease-out'},
        );
      }
    }
    const flightAction={'fly-aj':'Lift Off · Aj','fly-raks':'Lift Off · Raks','air-power':'Air Power · Raks'}[game.step];
    if(flightAction&&warmupFlight.textContent!==flightAction)warmupFlight.textContent=flightAction;
    warmupFlight.hidden=!flightAction;
    const ready=game.step==='ready';
    warmupSkip.hidden=ready;
    warmupPractice.hidden=!(ready&&game.quick);
    if(!ready)warmupStart.hidden=true;
    warmupBoard.hidden=!(ready&&portraitPhone.matches&&!sideways);
    if(!sideways)warmupRotateNote.hidden=true;
    if(ready&&warmupStart.hidden){
      warmupStart.hidden=false;
      warmupStart.focus({preventScroll:true});
    }
  }
  raftCard.hidden=!raftMission;
  if(raftMission){
    const label=`🛟 Nila · ${game.raftKits} rafts`;
    if(raftCard.textContent!==label)raftCard.textContent=label;
    raftCard.disabled=game.status!=='play'||game.raftKits===0;
    raftCard.setAttribute('aria-pressed',String(game.raftSelected));
  }
  const block=HERO.map((_,i)=>game.cardBlock(i));
  const friend=game.selectedFriend();
  const threats=game.drillThreats();
  const readyPairs=game.duoPairs().filter(pair=>pair.ready);
  const comboKey=readyPairs.map(({duo,a,b})=>`${duo.name}:${a.lane}:${a.col}:${b.col}`).join('|');
  if(comboKey!==previousCombos){
    previousCombos=comboKey;
    touchCombos.replaceChildren(...readyPairs.map(({duo,a,b})=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=`🤝 ${duo.name} · Lane ${a.lane+1}`;
      button.onclick=()=>{
        if(!game)return;
        const current=game.duoPairs().find(pair=>pair.a===a&&pair.b===b);
        if(current)game.duoPower(current);
      };
      return button;
    }));
    touchCombos.hidden=!readyPairs.length;
  }
  const warning=threats.length?`${threats[0].label} · ${threats.length>1?'Lanes':'Lane'} ${threats.map(({lane})=>lane+1).join(' + ')}`:'';
  const remaining=game.drillClosing?game.drillRemaining():0;
  const cleanup=remaining?`Clear the remaining robots · ${remaining} left`:
    game.lvl?.timedMission&&game.t>=game.duration?'Reinforcements stopped · clear the remaining robots':'';
  const hint=game.endless&&game.endlessSeconds===0?'Clear the remaining robots to travel':cleanup||warning;
  if(touchAlert.textContent!==hint)touchAlert.textContent=hint;
  touchAlert.hidden=!hint;
  const time=game.warmup?'Warm-up':game.endless?format(game.endlessSeconds):Number.isFinite(game.duration)?format(Math.max(0,Math.ceil(game.duration-Math.max(0,game.t)))):'boss';
  const stage=game.endless?game.endlessStage:game.mode==='drill'?Math.max(1,game.stage):game.lvl?.id??game.level;
  const drones=game.drones.filter(d=>d.available).length;
  const points=game.mode==='drill'?game.defenderKills:game.score;
  const key=JSON.stringify([game.mode,game.status,stage,drones,points,game.energy,game.selected,friend?.type,block,time,game.step,Boolean(game.warmup)]);
  if(key===previousTouch)return;
  previousTouch=key;
  dock.style.setProperty('--battle-art',`url("${url(artFor(game)+'.webp')}")`);
  by('purple-count').textContent=game.energy[0];
  by('cyan-count').textContent=game.energy[1];
  by('cyan-counter').classList.toggle('inactive',game.single||(game.mode!=='drill'&&game.level===1));
  by('cyan-counter').title=game.single?'Purple powers the whole squad in this mode':'Cyan energy';
  by('touch-stats').textContent=game.warmup?'Drill warm-up':game.endless?`${time} · ${game.endlessSite.name} · Site ${stage} · Drones ${drones}/5`:`${time} · ${game.mode==='drill'?'Wave':'Level'} ${stage}${game.mode==='drill'?'/3':''} · Drones ${drones}/5 · ${points} ${game.mode==='drill'?'KOs':'pts'}`;
  touchCards.forEach((button,i)=>{
    const {name}=HERO[i];
    button.disabled=game.status!=='play'||Boolean(game.warmup&&(i!==game.trainingType||(!game.picking&&!game.placing)));
    button.setAttribute('aria-disabled',String(Boolean(block[i])||button.disabled));
    button.setAttribute('aria-pressed',String(game.selected===i&&!block[i]&&!button.disabled));
    button.hidden=block[i]==='squad';
    button.classList.toggle('friend-card',friend?.type===i);
    button.classList.toggle('training-card',game.warmup&&i===game.trainingType&&game.picking);
    // The no-break spaces keep a name whole and let the cost drop to a second line.
    const label=`${name}\u00a0· ${game.mode==='drill'?(game.pool(i)?'🔹\u00a0':'🟣\u00a0'):''}${block[i]==='locked'?'Lv\u00a02':game.cost(i)}`;
    if(button.lastElementChild.textContent!==label)button.lastElementChild.textContent=label;
  });
}

function point(event){
  const r=canvas.getBoundingClientRect();
  if(sideways)return [(event.clientY-r.top)*W/r.height,(1-(event.clientX-r.left)/r.width)*H]; // the frame is turned 90° clockwise
  return [(event.clientX-r.left)*W/r.width,(event.clientY-r.top)*H/r.height];
}
canvas.addEventListener('pointermove',e=>{[mx,my]=point(e);});
canvas.addEventListener('pointerleave',()=>{mx=-1;my=-1;});
canvas.addEventListener('pointerdown',e=>{
  if(!game||game.status!=='play'||!e.isPrimary||e.button!==0)return;
  if(e.pointerType==='touch')e.preventDefault();
  canvas.focus({preventScroll:true});[mx,my]=point(e);
  const finger=e.pointerType==='touch'&&compact.matches;
  const orbRadius=finger?Math.min(94,Math.max(65,18*W/canvas.clientWidth)):36;
  game.click(mx,my,orbRadius);
  updateTouch();
});
canvas.addEventListener('keydown',e=>{
  if(!game||game.status!=='play')return;
  const key=e.key.toLowerCase();
  if(/^[1-8]$/.test(key)){if(game.select(Number(key)-1))updateTouch();}
  else if(['arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
    const lane=my<ROAD?2:Math.max(0,Math.min(4,Math.floor((my-ROAD)/ROW)));
    const col=mx<GRID?0:Math.max(0,Math.min(COLS-1,Math.floor((mx-GRID)/COL)));
    mx=center(Math.max(0,Math.min(COLS-1,col+(key==='arrowright'?1:key==='arrowleft'?-1:0))));
    my=ROAD+(Math.max(0,Math.min(4,lane+(key==='arrowdown'?1:key==='arrowup'?-1:0)))+.5)*ROW;
  }
  else if(key==='b'&&game.lvl?.raftKits){game.selectRaft();updateTouch();}
  else if(key==='enter'&&game.warmup){game.confirmTarget();updateTouch();}
  else if(key==='enter'&&game.raftSelected){game.placeRaft(Math.floor((my-ROAD)/ROW),Math.floor((mx-GRID)/COL));updateTouch();}
  else if(key==='enter'&&game.selected!==null){
    game.place(Math.floor((my-ROAD)/ROW),Math.floor((mx-GRID)/COL));updateTouch();
  }
  else if(key==='f'&&!e.repeat){
    const ready=game.heroes.filter(h=>game.canFly(h));
    const hero=game.traineeFlyer??ready.find(h=>Math.abs(h.x-mx)<50&&Math.abs(h.y-60-my)<100)??ready[0];
    if(hero)game.fly(hero);
    updateTouch();
  }
  else if(key==='escape'){
    if(game.selected!==null){game.selected=null;updateTouch();}
    else if(game.raftSelected){game.raftSelected=false;updateTouch();}
    else if(!game.warmup&&!game.lvl?.timedMission){game.status='pause';halt('pause');sound();}
  }
  else return;
  e.preventDefault();
});
function frameLoop(now){
  requestAnimationFrame(frameLoop);
  let elapsed=Math.min(.15,Math.max(0,(now-clock)/1000));clock=now;
  const real=elapsed;
  if(dispatch){
    setAmbience(null);
    if(!shownResult)tickDispatch(real);
    return;
  }
  // Keep high-DPI detail when it is sustainable. Step down when rendering is consistently slow.
  if(scale>minScale&&game?.status==='play'){
    slowTime=Math.max(0,slowTime+(real>.052?real:-real*2));
    if(slowTime>1.6){maxScale=Math.max(minScale,scale-.25);slowTime=0;fitCanvas();}
  }
  if(slow>0){slow-=real;elapsed*=.3;}
  if(game){
    if(game.status==='play'){
      accumulator+=elapsed;
      while(accumulator>=1/60&&game.status==='play'){game.tick(1/60);accumulator-=1/60;}
      if(game.status==='flight'){try{localStorage.setItem('mist-fly-hint','1');}catch{}}
      if(game.status==='boss'||game.status==='flight'){accumulator=0;halt(game.status);}
      handleEvents();
      sound();
    }
    coach();
    updateTouch();
    if(game.status==='result'&&!shownResult){
      if(outcomeAt===null&&!game.missedObjective&&(!game.won||game.heroes.length)){
        outcomeAt=now;
        dock.inert=true;
        clearSquadRadio();
        clearTimeout(profHide);profGame.stop();by('prof-game').hidden=true;
        if(game.won)playVictoryClaps();
        else sfx('breach');
      }
      const duration=game.won?VICTORY_CLAPS_MS:BREACH_SCENE_MS;
      if(outcomeAt===null||now-outcomeAt>=duration)finish();
    }
  }
  if(game){handleEvents();updateFx(real*(slow>0?.4:1));}
  else {demo=null;if(!by('menu').hidden){laneTick(real);menuFx(real);}} // the menu: today's arena, plus the little battle at the bottom
  if(game?.warmup&&battleSpeaker)positionBattleCaption();
  if(game?.status==='play'&&!game.warmup){
    if(game.t>=captionUntil)clearSquadRadio();
    if(game.t>=0&&!said.opening){
      said.opening=true;
      sfx('go');
    }
    if(drillPowerTip&&captionUntil===-Infinity&&!callout&&by('prof-game').hidden){
      const hero=game.heroes.find(unit=>unit.charge>=1);
      if(hero){
        drillPowerTip=false;
        battleSpeaker=hero;
        radioCaption.textContent=`Tap ${HERO[hero.type].name} to use their power.`;
        captionUntil=game.t+3.2;
        radioUntil=Math.max(radioUntil,captionUntil);
      }
    }
    battleChatter();
    positionBattleCaption();
    if(game.mode==='drill'){
      const second=Math.ceil(-game.t);
      if(game.t<0&&said.countdown!==second){said.countdown=second;sfx('countdown',{second});}
      const left=Math.ceil(game.duration-game.t);
      if(game.endAt===null&&left<=5&&left>0&&said.timer!==left){said.timer=left;sfx('timer',{second:left});}
    }
    if(game.mode==='drill'&&!said.last10&&game.t>=game.duration-10){said.last10=1;profSay('last10',true);}
    if(game.mode==='drill'&&!said.comboPartner&&game.t>=0&&game.t<game.duration-10&&
      game.suggestedPair&&drillObjectiveFor(game.date).requiresFriendCombo&&
      !profQuiet&&performance.now()>=profNext){
      const {a,b}=game.suggestedPair;
      if(game.duoPairs().length||game.duoUses)said.comboPartner=true;
      else{
        const placed=game.friendTiles(a).size?a:game.friendTiles(b).size?b:null;
        if(placed!==null){
          const partner=placed===a?b:a;
          profLine(`Put ${HERO[partner].name} next to ${HERO[placed].name} in the same lane.`,'happy');
          said.comboPartner=true;
        }
      }
    }
    if(!said.duoReady&&!duoSeen()&&game.duoPairs().some(pair=>pair.ready)){
      said.duoReady=1;
      profLine('Both are ready. Tap 🤝 for a combo!', 'happy');
    }
  }
  const scapeArena=(game||demo)?.arenaId??arenaIndex(date);
  setAmbience(audio&&!document.hidden&&(!game||game.status==='play')?(scapeArena===0?seasonOf(date):['gate','night','storm','heat','fog','autumn','heat'][scapeArena]):null);
  setAmbienceLevel(activeTrack&&!activeTrack.paused?(game?.35:.25):.6); // weather sits under the music
  if(game||by('menu').hidden)render();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&game?.status==='play'&&game.t>=0&&!game.warmup&&!game.lvl?.timedMission){game.status='pause';halt('pause');}
  if(document.hidden){setAmbience(null);stopVictoryClaps();}
  sound();
});
zoneImage(placeFor(date).art);
if (launchMode==='campaign') openCampaign();
else if (launchMode){
  let fullWarmup=false;
  if(launchMode==='drill'){
    try{
      fullWarmup=localStorage.getItem(fullWarmupKey)==='1';
      localStorage.removeItem(fullWarmupKey);
    }catch{}
  }
  const start=by(launchMode);
  start.disabled=true;
  start.textContent='Loading today’s siege…';
  start.setAttribute('aria-busy','true');
  void dailyInfoReady.then(()=>{
    start.disabled=false;
    start.removeAttribute('aria-busy');
    start.textContent=launchMode==='drill'?'▶ Hold the Gate · 60 sec':'Full Defense';
    if(!game&&!dispatch)launch(launchMode,null,false,false,fullWarmup);
  });
}
requestAnimationFrame(frameLoop);

// Reddit's in-app webview can report a viewport wider than the post itself, so
// width media queries miss. Measure the header and compact it only when it would wrap.
(()=>{
  const bar=document.querySelector('.toolbar');
  if(!bar)return;
  let lastWidth=-1;
  const fit=force=>{
    const width=bar.clientWidth;
    if(!width||(!force&&width===lastWidth))return;
    lastWidth=width;
    document.body.classList.remove('tight-bar');
    bar.classList.add('measure');
    const tight=bar.scrollWidth>width+1;
    bar.classList.remove('measure');
    document.body.classList.toggle('tight-bar',tight);
  };
  if('ResizeObserver' in window)new ResizeObserver(()=>fit(false)).observe(bar);
  new MutationObserver(()=>fit(true)).observe(bar,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true,characterData:true});
  document.fonts?.ready?.then(()=>fit(true));
  fit(true);
})();
