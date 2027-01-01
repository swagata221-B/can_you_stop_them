import {placeSpeechBubble} from './speech-bubble.mjs';
import {actionMissions, boardSize, missionSeconds} from './missions.mjs';

const vectors = {ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
const size = boardSize * boardSize;

export function createMissionPanel(frame, onExit) {
  const panel = document.createElement('section');
  panel.id = 'dispatch';
  panel.tabIndex = -1;
  panel.className = 'overlay dispatch';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby','dispatch-title');
  panel.innerHTML = `<div class="dispatch-inner">
    <header class="dispatch-head">
      <div class="dh-title"><p id="dispatch-arena"></p><h2 id="dispatch-title"></h2></div>
      <div class="dh-stats"><div class="dh-progress"><i id="dispatch-bar"></i></div><span id="dispatch-count"></span></div>
      <strong id="dispatch-clock" class="dh-clock"></strong>
      <div class="dh-buttons"><button type="button" data-hint aria-label="Mission instructions" aria-expanded="false">?</button><button type="button" data-exit aria-label="Leave mission">✕</button></div>
    </header>
    <div class="dispatch-brief"><p class="dispatch-goal"></p><p class="operation-help" aria-live="polite" hidden></p></div>
    <div class="operation-field">
      <p class="operation-cue"></p>
      <div class="operation-grid" role="group" aria-label="Mission board">
        ${Array.from({length:size},(_,i)=>`<button type="button" class="operation-tile" data-cell="${i}"><span aria-hidden="true"></span></button>`).join('')}
        <span class="flight-actor" aria-hidden="true"><span class="flight-shadow"></span><img src="./assets/hero6.webp" alt=""><img src="./assets/hero6-flight.webp" alt=""></span>
      </div>
      <div class="action-field" hidden>
        <div class="action-lanes" role="group" aria-label="Choose a lane">
          ${Array.from({length:boardSize},(_,lane)=>`<button type="button" data-aim="${lane}" aria-label="Lane ${lane+1}"><span>${lane+1}</span></button>`).join('')}
        </div>
        <div class="action-targets"></div>
        <img class="raks-flyer" src="./assets/hero7-flight.webp" alt="Raks">
        <button class="breaker-core" type="button" data-action="core" aria-label="Fire at Breaker’s core">
          <img src="./assets/foe6.webp" alt="Breaker"><span aria-hidden="true">◎</span>
        </button>
        <i class="pulse-trail" aria-hidden="true"></i>
      </div>
    </div>
    <div class="operation-footer">
      <p class="operation-message" role="status"></p><div class="operation-actions"></div>
    </div>
  </div><p class="speech-bubble" role="status"></p>`;
  frame.append(panel);
  const find = selector=>panel.querySelector(selector);
  const board = find('.operation-grid');
  const tiles = [...board.querySelectorAll('[data-cell]')];
  const flight = find('.flight-actor');
  const field=find('.action-field'), targets=find('.action-targets');
  const lanes=[...field.querySelectorAll('[data-aim]')];
  const boss=find('.breaker-core'), flyer=find('.raks-flyer'), trail=find('.pulse-trail');
  const targetElements=new Map();
  let previousShot=0;
  const goal = find('.dispatch-goal'), cue = find('.operation-cue'), message = find('.operation-message');
  const clock = find('#dispatch-clock'), count = find('#dispatch-count'), bar = find('#dispatch-bar');
  const hint = find('[data-hint]'), instructions = find('.operation-help'), actions = find('.operation-actions'), caption = find('.speech-bubble');
  let run;

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function speakerSprite() {
    if(run?.id==='hall')return tiles[run.position].querySelector('img');
    if(run?.id==='sprint')return flight.querySelector(run.flying?'img:last-child':'img:first-of-type');
    return null;
  }

  function positionCaption() {
    if(!caption.textContent)return;
    const sprite=speakerSprite();
    if(!sprite)return;
    const anchor=sprite.getBoundingClientRect(), area=panel.getBoundingClientRect();
    placeSpeechBubble(caption,{left:0,top:0,width:panel.clientWidth},
      anchor.left+anchor.width/2-area.left,anchor.top-area.top);
  }

  function open(mission) {
    run = mission;
    panel.dataset.mission = run.id;
    const actionMission=actionMissions.has(run.id);
    panel.classList.toggle('action-mission',actionMission);
    board.hidden=actionMission;
    field.hidden=!actionMission;
    const shooter=run.id==='library-defense';
    field.classList.toggle('first-person',shooter);
    find('.action-lanes').hidden=shooter;
    boss.hidden=run.id!=='contain';
    flyer.hidden=run.id!=='restore';
    targetElements.clear();
    targets.replaceChildren();
    previousShot=0;
    panel.style.setProperty('--mission-scene', `url("./assets/${run.info.art}.webp")`);
    setText(find('#dispatch-arena'), run.info.arena);
    setText(find('#dispatch-title'), run.info.name);
    setText(goal, run.info.goal);
    setText(instructions, run.info.guide);
    instructions.hidden = true;
    hint.setAttribute('aria-expanded','false');
    setText(caption, '');
    actions.replaceChildren(...run.actions().map(([id,label])=>{
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.action = id;
      button.textContent = label;
      return button;
    }));
    panel.hidden = false;
    update();
  }

  function updateActionField(playing) {
    const shooter=run.id==='library-defense';
    field.style.setProperty('--pilot-x',`${(run.lane+.5)*20}%`);
    lanes.forEach((button,lane)=>{
      button.disabled=!playing;
      button.classList.toggle('current',lane===run.lane);
      button.classList.toggle('hazard',run.id==='contain'&&run.warning&&run.warningLanes.includes(lane));
      button.setAttribute('aria-pressed',String(lane===run.lane));
    });
    if(run.id==='contain'){
      boss.disabled=!playing||!run.coreOpen;
      boss.classList.toggle('exposed',run.coreOpen);
    }
    for(const object of run.incoming){
      let target=targetElements.get(object.id);
      if(!target){
        target=document.createElement(shooter?'button':'span');
        target.className='action-target';
        const image=document.createElement('img');
        image.src=`./assets/${shooter?(object.armored?'foe2':'foe0'):object.core?'cyan':'foe3'}.webp`;
        image.alt='';
        image.draggable=false;
        target.append(image);
        if(shooter){
          target.type='button';
          target.dataset.shoot=object.id;
        }else target.dataset.kind=object.core?'core':'robot';
        targets.append(target);
        targetElements.set(object.id,target);
      }
      if(shooter){
        target.disabled=!playing;
        target.classList.toggle('armored',object.hp>1);
        target.setAttribute('aria-label',object.hp>1?'Shoot armored robot':'Shoot robot');
      }
      const depth=Math.max(0,(run.time-object.born)/(object.arrival-object.born));
      // On the library staircase, targets fan out and grow as they approach.
      const x=shooter?55+(object.lane-1)*(11+depth*14)-depth*13:(object.lane+.5)*20;
      target.style.left=`${x}%`;
      target.style.top=`${shooter?24+depth*64:7+depth*75}%`;
      target.style.setProperty('--target-scale',String(shooter?.57+depth*.69:1));
    }
    for(const [id,target] of targetElements){
      if(run.incoming.some(object=>object.id===id))continue;
      if(target===document.activeElement)panel.focus({preventScroll:true});
      target.remove();
      targetElements.delete(id);
    }
  }

  function update() {
    if (!run) return;
    const playing = run.status === 'play';
    const timeLeft = Math.ceil(missionSeconds - run.time);
    setText(clock, String(timeLeft));
    clock.classList.toggle('low', playing && timeLeft <= 10);
    setText(count, `${run.progress}/${run.info.target} ${run.info.unit}`);
    bar.style.width = run.progress / run.info.target * 100 + '%';
    const sequence = run.id === 'archive' && run.time < run.revealUntil && playing;
    setText(cue, run.cue());
    cue.dataset.reveal = String(sequence);
    if (run.id === 'sprint') {
      const cell = run.position;
      flight.style.setProperty('--column', String(cell % boardSize));
      flight.style.setProperty('--lane', String(Math.floor(cell / boardSize)));
      flight.dataset.airborne = String(run.flying);
    }
    setText(message, playing ? run.message : '');
    if(actionMissions.has(run.id))updateActionField(playing);
    else tiles.forEach((button,index)=>{
      const {symbol,label,tone,actor} = run.cell(index);
      const aria = `Lane ${Math.floor(index/boardSize)+1}, tile ${index%boardSize+1} · ${label}`;
      if (button.getAttribute('aria-label') !== aria) button.setAttribute('aria-label',aria);
      button.disabled = !playing;
      if (button.dataset.tone !== tone) button.dataset.tone = tone;
      if (run.id === 'archive') {
        const key = symbol !== '·';
        button.disabled = !playing || !key || sequence;
        button.classList.toggle('input-active',key && run.lastSymbol?.cell === index && run.time < run.lastSymbol.until);
        button.classList.toggle('input-wrong',key && run.lastSymbol?.cell === index && !run.lastSymbol.correct);
        if (key) button.setAttribute('aria-label',label);
      } else {
        button.classList.remove('input-active','input-wrong');
      }
      const token = button.firstElementChild;
      if (run.id === 'sprint' && actor) {
        setText(token,'');
        return;
      }
      if (token.dataset.actor !== actor) {
        token.dataset.actor = actor;
        token.replaceChildren();
        if (actor) {
          const image = document.createElement('img');
          image.src = `./assets/${actor}.webp`;
          image.alt = '';
          image.draggable = false;
          token.append(image);
        }
      }
      if (!actor) setText(token,symbol);
    });
    for (const [index,[action,label]] of run.actions().entries()) {
      const control = actions.children[index];
      const wait = Math.ceil(run.cooldown - run.time);
      setText(control, wait>0 && (action==='flight'||action==='decoy') ? `${label} · ${wait}s` : label);
      control.disabled = !run.canAct(action);
    }
    positionCaption();
  }

  function toggleHint() {
    instructions.hidden = !instructions.hidden;
    hint.setAttribute('aria-expanded',String(!instructions.hidden));
  }

  function animatePulse(x,y) {
    if(run.shot===previousShot)return;
    previousShot=run.shot;
    const fromX=run.id==='contain'?field.clientWidth*(run.lane+.5)/5:field.clientWidth*.5;
    const fromY=field.clientHeight;
    trail.style.left=`${fromX}px`;
    trail.style.top=`${fromY}px`;
    trail.style.width=`${Math.hypot(x-fromX,y-fromY)}px`;
    trail.style.rotate=`${Math.atan2(y-fromY,x-fromX)}rad`;
    for(const animation of trail.getAnimations())animation.cancel();
    trail.animate([{opacity:1},{opacity:0}],{duration:210});
  }

  function shootTarget(button) {
    const hit=targets.getBoundingClientRect(), aim=button.getBoundingClientRect();
    run.shoot(Number(button.dataset.shoot));
    animatePulse(aim.left+aim.width/2-hit.left,aim.top+aim.height/2-hit.top);
    update();
  }

  // A moving target is hit at press time instead of waiting for pointer release.
  targets.addEventListener('pointerdown',event=>{
    const button=event.target.closest('button[data-shoot]');
    if(event.button===0&&button&&!button.disabled)shootTarget(button);
  });
  panel.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    if ('exit' in button.dataset) {onExit(); return;}
    if ('hint' in button.dataset) {toggleHint(); return;}
    if ('aim' in button.dataset) run.aim(Number(button.dataset.aim));
    if ('shoot' in button.dataset && event.detail===0) shootTarget(button);
    if ('action' in button.dataset) {
      run.act(button.dataset.action);
      if(button.dataset.action==='core')animatePulse(field.clientWidth*.5,field.clientHeight*.38);
    }
    if ('cell' in button.dataset) run.choose(Number(button.dataset.cell));
    update();
  });
  panel.addEventListener('keydown',event=>{
    if (run.status !== 'play') return;
    const vector = vectors[event.key];
    if (event.code==='Space' && run.id==='contain' && !event.target.closest('button')) {
      event.preventDefault();
      run.shoot();
      animatePulse(field.clientWidth*.5,field.clientHeight*.38);
    } else if (vector) {
      event.preventDefault();
      if (run.id==='restore'||run.id==='contain')run.aim(Math.max(0,Math.min(4,run.lane+vector[1])));
      else if (run.id==='library-defense') {
        const available=[...targetElements.values()];
        if(available.length)available[(available.indexOf(event.target)+1)%available.length].focus({preventScroll:true});
      }
      else if (run.id === 'hall' || run.id === 'sprint') run.move(...vector);
      else if (run.id === 'archive') {
        const from = Number(event.target.closest('[data-cell]')?.dataset.cell ?? 10) - 10;
        const y = Math.max(0,Math.min(1,Math.floor(from/3)+vector[0]));
        const x = Math.max(0,Math.min(2,from%3+vector[1]));
        tiles[10+y*3+x].focus({preventScroll:true});
      }
      else {
        const from = Number(event.target.closest('[data-cell]')?.dataset.cell ?? 12);
        const y = Math.max(0,Math.min(boardSize-1,Math.floor(from/boardSize)+vector[0]));
        const x = Math.max(0,Math.min(boardSize-1,from%boardSize+vector[1]));
        tiles[y*boardSize+x].focus({preventScroll:true});
      }
    } else if (event.code==='KeyF' && run.id==='sprint') {
      event.preventDefault();
      if (!event.repeat) run.act('flight');
    }
    update();
  });

  return {open,update,toggleHint,focus:()=>panel.focus({preventScroll:true}),
    hasSpeaker:()=>Boolean(speakerSprite()),
    setCaption:text=>{setText(caption,text);positionCaption();},close:()=>{panel.hidden=true;}};
}
