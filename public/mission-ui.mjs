import {placeSpeechBubble} from './speech-bubble.mjs';
import {boardSize, missionSeconds} from './missions.mjs';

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
    tiles.forEach((button,index)=>{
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

  panel.addEventListener('click',event=>{
    const button = event.target.closest('button');
    if (!button) return;
    if ('exit' in button.dataset) {onExit(); return;}
    if ('hint' in button.dataset) {toggleHint(); return;}
    if ('action' in button.dataset) run.act(button.dataset.action);
    if ('cell' in button.dataset) run.choose(Number(button.dataset.cell));
    update();
  });
  panel.addEventListener('keydown',event=>{
    if (run.status !== 'play') return;
    const vector = vectors[event.key];
    if (vector) {
      event.preventDefault();
      if (run.id === 'hall' || run.id === 'sprint') run.move(...vector);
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
