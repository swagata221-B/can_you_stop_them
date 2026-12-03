import {archiveSections, relayGlyph, relayPorts} from './archive.mjs';
import { hallCheckpoints, lanes, missionSeconds } from './missions.mjs';

const glyph = x => x === -1 ? '↑' : x === 1 ? '↓' : '←';
const laneName = lane => 'Lane ' + (lane + 1);
const button = (text, data, value) => `<button type="button" data-${data}="${value}">${text}</button>`;
const sprite = name => `<img class="mission-token" src="./assets/${name}.webp" alt="">`;
const icon = (text, label) => `<span aria-hidden="true">${text}</span><span class="sr">${label}</span>`;

export function createMissionPanel(frame, onExit) {
  const panel = document.createElement('section');
  panel.id = 'dispatch';
  panel.className = 'overlay dispatch';
  panel.setAttribute('aria-labelledby', 'dispatch-title');
  panel.hidden = true;
  panel.innerHTML = `<div class="dispatch-inner">
    <header class="dispatch-head">
      <div class="dh-title"><p id="dispatch-arena"></p><h2 id="dispatch-title"></h2></div>
      <div class="dh-stats"><div class="dh-progress"><i id="dispatch-bar"></i></div><span id="dispatch-count"></span></div>
      <strong id="dispatch-clock" class="dh-clock"></strong>
      <div class="dh-buttons"><button type="button" data-pause aria-label="Pause">II</button><button type="button" data-exit aria-label="Leave mission">✕</button></div>
    </header>
    <div class="dispatch-brief">
      <p id="dispatch-goal" class="dispatch-goal"></p>
      <p class="mission-radio" role="status"></p>
    </div>
    <div class="dispatch-board" aria-label="Mission lanes"></div>
    <div class="dispatch-foot">
      <p id="dispatch-message" class="dispatch-message" role="status"></p>
      <div class="dispatch-actions">
        <button type="button" class="prime" data-start>GO ▶</button>
        <button type="button" class="power-btn" data-power><img data-power-img alt=""><span data-power-label></span><i class="power-cd" aria-hidden="true"></i></button>
        <button type="button" class="seal-btn" data-seal>🔒 Seal</button>
      </div>
    </div></div>`;
  frame.append(panel);
  const find = selector => panel.querySelector(selector);
  const start = find('[data-start]'), power = find('[data-power]'), seal = find('[data-seal]'), pause = find('[data-pause]');
  const powerLabel = find('[data-power-label]'), powerImg = find('[data-power-img]');
  const board = find('.dispatch-board'), caption = find('.mission-radio');
  let run;

  const laneRows = render => lanes.map(lane => `<div class="dispatch-lane" data-lane="${lane}"><span class="dispatch-lane-number">${lane + 1}</span>${render(lane)}</div>`).join('');

  function open(mission) {
    run = mission;
    const { id, info } = run;
    panel.dataset.mission = id;
    panel.style.setProperty('--mission-scene', `url("./assets/${info.art}.webp")`);
    find('#dispatch-arena').textContent = info.arena;
    find('#dispatch-title').textContent = info.name;
    find('#dispatch-goal').textContent = '🎯 ' + info.goal;
    powerImg.src = `./assets/hero${info.hero}.webp`;
    if (id === 'rescue') {
      board.innerHTML = laneRows(lane => `<span class="dispatch-track"></span><span class="mission-marker diver" ${lane === run.fastLane ? '' : 'hidden'}>${sprite('foe9')}<small>Diver</small></span>${button(lane === run.fastLane ? '⚡ Fast' : 'Send', 'route', lane)}`);
      board.insertAdjacentHTML('beforeend', '<span class="mission-marker mission-drone" hidden><span aria-hidden="true">🛸</span><small>Drone</small></span>');
    } else if (id === 'restore') {
      board.innerHTML = '<div class="dispatch-network-labels"><span>🔋 Batteries</span><span>Lights 💡</span></div>' +
        laneRows(lane => `<span class="dispatch-socket">${run.feeders.includes(lane) ? button(icon('🔋', 'Battery ' + (lane + 1)), 'feeder', lane) : ''}</span><span class="dispatch-link"></span><span class="dispatch-socket">${run.beacons.includes(lane) ? button(icon('💡', 'Light ' + (lane + 1)), 'beacon', lane) : ''}</span>`);
    } else if (id === 'sprint') {
      board.innerHTML = `<div class="sprint-brief" data-sprint-cue></div>
        <div class="sprint-field">${laneRows(lane => `<span class="dispatch-track"></span><button type="button" class="lane-tap" data-sprint-lane="${lane}" aria-label="Lane ${lane + 1}"></button>`)}</div>
        <span class="mission-marker sprint-runner">${sprite('hero6')}<small>Aj</small></span>
        <span class="mission-marker sprint-crate" hidden><span aria-hidden="true">📦</span></span>
        <span class="mission-marker sprint-bot" hidden>${sprite('foe8')}<small>Sweeper</small></span>`;
    } else if (id === 'archive') {
      board.innerHTML = `<div class="archive-header"><strong data-archive-section></strong><span data-indexer></span></div>
        <div class="archive-console">
          <span class="archive-port">📡<small>IN</small></span>
          <div class="archive-grid" role="group" aria-label="Three rows of signal relays">
            ${run.relays.map((_,index)=>button('', 'relay', index)).join('')}
          </div>
          <span class="archive-port">💾<small>OUT</small></span>
        </div>`;
    } else if (id === 'hall') {
      board.innerHTML = '<div class="hall-brief"><strong data-checkpoint></strong><span data-alerts></span></div>' +
        laneRows(lane => `<span class="dispatch-track"></span><span class="hall-position" aria-hidden="true"></span>${button('Go', 'hall-lane', lane)}`);
    } else {
      board.innerHTML = laneRows(lane => `<span class="dispatch-track"></span>${lane === run.bay ? '<span class="dispatch-bay">BAY</span>' : ''}`);
      board.insertAdjacentHTML('beforeend', `<span class="mission-marker mission-breaker">${sprite('foe6')}<small>Breaker</small></span><div class="dispatch-switches">
        ${[0, 1, 2].map(i => button('Switch ' + (i + 1), 'switch', i)).join('')}</div>`);
    }
    panel.hidden = false;
    update();
    start.focus({preventScroll: true});
  }

  function update() {
    const playing = run.status === 'play';
    const ready = run.status === 'ready';
    const left = Math.ceil(missionSeconds - run.time);
    const clock = find('#dispatch-clock');
    const done = Math.min(run.info.target, Math.floor(run.progress));
    const timeText = String(left);
    if (clock.textContent !== timeText) clock.textContent = timeText;
    clock.classList.toggle('low', playing && left <= 10);
    const count = `${done}/${run.info.target} ${run.info.unit}`;
    if (find('#dispatch-count').textContent !== count) find('#dispatch-count').textContent = count;
    find('#dispatch-bar').style.width = (run.progress / run.info.target * 100).toFixed(1) + '%';
    const message = find('#dispatch-message');
    const warning = run.id === 'restore' && run.attackAt - run.time <= 3
      ? `⚠ Jet Drone coming for light ${run.attackLane + 1}! Shield now!` : run.message;
    const status = playing ? warning : ready ? '' : 'Paused';
    if (message.textContent !== status) message.textContent = status;
    start.hidden = !ready;
    pause.disabled = ready;
    pause.textContent = playing || ready ? 'II' : '▶';
    pause.setAttribute('aria-label', playing ? 'Pause' : 'Resume');
    const wait = Math.max(0, run.cooldown - run.time);
    power.disabled = !playing || wait > 0;
    const powerText = run.info.action + (wait > 0 ? ' ' + Math.ceil(wait) + 's' : '');
    if (powerLabel.textContent !== powerText) powerLabel.textContent = powerText;
    power.style.setProperty('--cd', String(Math.min(1, wait / 10)));
    power.classList.toggle('active', run.time < run.effectUntil);
    seal.hidden = run.id !== 'contain';
    seal.disabled = !playing || !run.sealed;

    if (run.id === 'rescue') {
      const diver = find('.diver'), drone = find('.mission-drone');
      diver.classList.toggle('threat', run.diverUp && run.time >= run.effectUntil);
      const diverText = diver.querySelector('small');
      const label = run.time < run.effectUntil ? 'Netted!' : run.diverUp ? 'Diver up!' : 'Diving…';
      diver.classList.toggle('under', !run.diverUp || run.time < run.effectUntil);
      if (diverText.textContent !== label) diverText.textContent = label;
      drone.hidden = !run.drone;
      if (run.drone) position(drone, run.drone.x, run.drone.lane);
      for (const control of board.querySelectorAll('[data-route]')) control.disabled = !playing || Boolean(run.drone);
    } else if (run.id === 'restore') {
      const used = new Set(run.connections.values());
      for (const control of board.querySelectorAll('[data-feeder]')) {
        control.disabled = !playing;
        control.classList.toggle('linked', used.has(+control.dataset.feeder));
        control.setAttribute('aria-pressed', String(run.feeder === +control.dataset.feeder));
      }
      for (const control of board.querySelectorAll('[data-beacon]')) {
        const lane = +control.dataset.beacon;
        const feeder = run.connections.get(lane);
        control.setAttribute('aria-label', `Light ${lane + 1} · ${feeder === undefined ? 'off' : 'on from battery ' + (feeder + 1)}`);
        control.disabled = !playing;
        control.classList.toggle('powered', feeder !== undefined);
        control.classList.toggle('threat', run.attackLane === lane && run.attackAt - run.time <= 3);
      }
    } else if (run.id === 'sprint') {
      const next = run.sprint.preview(run.time);
      const airborne = run.time < run.effectUntil;
      const cue = find('[data-sprint-cue]');
      const cueText = !next ? 'No more crates.' : next.visible ? `📦 Crate in lane ${next.crate+1}!` : '📦 Next crate coming…';
      if(cue.textContent !== cueText)cue.textContent = cueText;
      const aj = find('.sprint-runner');
      position(aj,24,run.sprint.lane);
      aj.classList.toggle('airborne',airborne);
      const crate = find('.sprint-crate'), sweeper = find('.sprint-bot');
      crate.hidden = sweeper.hidden = !next?.visible;
      if(next?.visible){
        position(crate, next.x, next.crate);
        position(sweeper, Math.min(98,next.x+11),next.sweeper);
      }
      for (const control of board.querySelectorAll('[data-sprint-lane]')) {
        const lane = +control.dataset.sprintLane;
        control.disabled = !playing;
        const selected = String(run.sprint.lane === lane);
        if(control.getAttribute('aria-pressed') !== selected)control.setAttribute('aria-pressed',selected);
        control.classList.toggle('threat',Boolean(next?.visible && lane === next.sweeper && !airborne));
      }
    } else if (run.id === 'archive') {
      const section = find('[data-archive-section]');
      const sectionText = archiveSections[run.progress] ?? 'Backups restored';
      if (section.textContent !== sectionText) section.textContent = sectionText;
      const indexer = find('[data-indexer]');
      const seconds = Math.ceil(run.indexerAt - run.time);
      const jammed = run.time < run.effectUntil;
      const indexerText = jammed ? 'Indexer jammed' : 'Indexer sweep in ' + seconds + 's';
      if (indexer.textContent !== indexerText) indexer.textContent = indexerText;
      indexer.classList.toggle('archive-warning', !jammed && seconds <= 4);
      for (const control of board.querySelectorAll('[data-relay]')) {
        const index = +control.dataset.relay;
        const relay = run.relays[index];
        const glyph = relayGlyph(relay);
        const active = run.archiveTrace.active.has(index);
        const targeted = !jammed && seconds <= 4 && index === run.indexerTile;
        const label = `Row ${Math.floor(index/3)+1}, column ${index%3+1} · ${relayPorts(relay)}${active?' · signal active':''}${targeted?' · Indexer target':''}`;
        control.disabled = !playing;
        if (control.textContent !== glyph) control.textContent = glyph;
        if (control.getAttribute('aria-label') !== label) control.setAttribute('aria-label', label);
        control.classList.toggle('powered',active);
        control.classList.toggle('threat',targeted);
      }
    } else if (run.id === 'hall') {
      const next = find('[data-checkpoint]'), alerts = find('[data-alerts]');
      const destination = '🚪 Next: ' + (hallCheckpoints[run.progress] ?? 'Done!');
      const sight = '👁 Seen ' + run.sightings + '/3';
      if (next.textContent !== destination) next.textContent = destination;
      if (alerts.textContent !== sight) alerts.textContent = sight;
      const threats = run.hallThreats;
      for (const control of board.querySelectorAll('[data-hall-lane]')) {
        const lane = +control.dataset.hallLane;
        const reachable = run.hallChoices.includes(lane) && Math.abs(lane - run.hallLane) <= 1;
        const pending = run.hallMove?.lane === lane;
        const danger = threats.includes(lane);
        const label = pending ? 'Moving…' : !reachable ? '—' : danger ? '👁 Go' : 'Go ▶';
        control.setAttribute('aria-label', 'Lane ' + (lane + 1) + ' · ' + (pending ? 'Moving' : !reachable ? 'No exit' : danger ? 'Watched' : 'Clear'));
        control.disabled = !playing || !reachable || Boolean(run.hallMove);
        control.classList.toggle('threat', reachable && danger);
        control.classList.toggle('powered', pending);
        control.classList.toggle('closed', !reachable);
        if (control.textContent !== label) control.textContent = label;
        control.parentElement.classList.toggle('watched', threats.includes(lane));
        const position = control.parentElement.querySelector('.hall-position');
        position.hidden = lane !== run.hallLane;
        if (lane === run.hallLane && !position.innerHTML) position.innerHTML = sprite('hero4') + '<small>Portal</small>';
      }
    } else {
      position(find('.mission-breaker'), run.breakerX, run.breakerLane);
      for (const control of board.querySelectorAll('[data-switch]')) {
        const i = +control.dataset.switch;
        const label = `Switch ${i + 1} ${glyph(run.switches[i])}`;
        control.disabled = !playing || i < run.switchStep;
        if (control.textContent !== label) control.textContent = label;
      }
    }
  }

  function position(element, x, lane) {
    const row = board.querySelector(`[data-lane="${lane}"]`);
    element.style.left = `${8 + x * .87}%`;
    element.style.top = `${row.offsetTop + (row.offsetParent === board ? 0 : row.offsetParent.offsetTop) + row.offsetHeight / 2}px`;
  }

  function setPaused(paused) {
    if (run?.status === (paused ? 'play' : 'pause')) {
      run.status = paused ? 'pause' : 'play';
      update();
    }
  }

  panel.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (!control) return;
    const data = control.dataset;
    if ('exit' in data) { onExit(); return; }
    if ('start' in data) run.start();
    if ('pause' in data) setPaused(run.status === 'play');
    if ('power' in data) run.power();
    if ('seal' in data) { run.seal(); return; }
    if ('route' in data) run.route(+data.route);
    if ('feeder' in data) run.selectFeeder(+data.feeder);
    if ('beacon' in data) run.wire(+data.beacon);
    if ('sprintLane' in data) run.sprintLane(+data.sprintLane);
    if ('relay' in data) run.turnRelay(+data.relay);
    if ('hallLane' in data) run.hallAdvance(+data.hallLane);
    if ('switch' in data) run.steer(+data.switch);
    update();
    if ('start' in data) board.querySelector('button:not(:disabled)')?.focus();
  });
  panel.addEventListener('keydown', event => {
    if (panel.hidden || !run || run.status === 'ready') return;
    if (run.id === 'sprint' && run.status === 'play') {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        run.sprintLane(run.sprint.lane + (event.key === 'ArrowUp' ? -1 : 1));
        update();
        return;
      }
      if (event.code === 'Space' && !event.target.closest('button:not([data-sprint-lane])')) {
        event.preventDefault();
        if (!event.repeat) run.power();
        update();
        return;
      }
    }
    if (event.key !== 'Escape') return;
    event.preventDefault();
    setPaused(run.status === 'play');
    pause.focus();
  });

  return { open, update, setPaused, setCaption: text => { caption.textContent = text; }, close: () => { panel.hidden = true; } };
}
