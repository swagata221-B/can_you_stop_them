import {archiveSections, relayGlyph, relayPorts} from './archive.mjs';
import { hallCheckpoints, lanes, missionSeconds } from './missions.mjs';

const glyph = x => x === -1 ? '↑' : x === 1 ? '↓' : '←';
const laneName = lane => 'Lane ' + (lane + 1);
const button = (text, data, value) => `<button type="button" data-${data}="${value}">${text}</button>`;
const sprite = name => `<img class="mission-token" src="./assets/${name}.webp" alt="">`;

export function createMissionPanel(frame, onExit) {
  const panel = document.createElement('section');
  panel.id = 'dispatch';
  panel.className = 'overlay dispatch';
  panel.setAttribute('aria-labelledby', 'dispatch-title');
  panel.hidden = true;
  panel.innerHTML = `<div class="dispatch-inner">
    <header class="dispatch-head"><div><p id="dispatch-arena"></p><h2 id="dispatch-title"></h2></div><strong id="dispatch-clock"></strong></header>
    <p id="dispatch-goal" class="dispatch-goal"></p>
    <div class="dispatch-board" aria-label="Mission lanes"></div>
    <p id="dispatch-message" class="dispatch-message" role="status"></p>
    <div class="dispatch-actions">
      <button type="button" class="prime" data-start>Start mission</button>
      <button type="button" data-power></button>
      <button type="button" data-seal>Seal gate</button>
      <button type="button" data-pause>Pause</button>
      <button type="button" data-exit>Leave mission</button>
    </div></div>`;
  frame.append(panel);
  const find = selector => panel.querySelector(selector);
  const start = find('[data-start]'), power = find('[data-power]'), seal = find('[data-seal]'), pause = find('[data-pause]');
  const board = find('.dispatch-board');
  let run;

  const laneRows = render => lanes.map(lane => `<div class="dispatch-lane" data-lane="${lane}"><span class="dispatch-lane-number">${lane + 1}</span>${render(lane)}</div>`).join('');

  function open(mission) {
    run = mission;
    const { id, info } = run;
    panel.dataset.mission = id;
    panel.style.setProperty('--mission-scene', `url("./assets/${info.art}.webp")`);
    find('#dispatch-arena').textContent = info.arena;
    find('#dispatch-title').textContent = info.name;
    find('#dispatch-goal').textContent = info.goal;
    if (id === 'rescue') {
      board.innerHTML = laneRows(lane => `<span class="dispatch-track"></span><span class="mission-marker diver" ${lane === run.fastLane ? '' : 'hidden'}>${sprite('foe9')}<small>Diver</small></span>${button(lane === run.fastLane ? 'Fast channel' : 'Outer ' + laneName(lane).toLowerCase(), 'route', lane)}`);
      board.insertAdjacentHTML('beforeend', '<span class="mission-marker mission-drone" hidden><span aria-hidden="true">✦</span><small>Survey drone</small></span>');
    } else if (id === 'restore') {
      board.innerHTML = '<div class="dispatch-network-labels"><span>Feeders</span><span>Beacons</span></div>' +
        laneRows(lane => `<span class="dispatch-socket">${run.feeders.includes(lane) ? button('Feeder ' + (lane + 1), 'feeder', lane) : ''}</span><span class="dispatch-link"></span><span class="dispatch-socket">${run.beacons.includes(lane) ? button('Beacon ' + (lane + 1), 'beacon', lane) : ''}</span>`);
    } else if (id === 'sprint') {
      board.innerHTML = `<div class="sprint-brief" data-sprint-cue></div>
        <div class="sprint-field">${laneRows(lane => `<span class="dispatch-track"></span>${button('Lane ' + (lane + 1), 'sprint-lane', lane)}`)}</div>
        <span class="mission-marker sprint-runner">${sprite('hero6')}<small>Aj</small></span>
        <span class="mission-marker sprint-crate" hidden><span aria-hidden="true">▣</span><small>Crate</small></span>
        <span class="mission-marker sprint-bot" hidden>${sprite('foe8')}<small>Sweeper</small></span>`;
    } else if (id === 'archive') {
      board.innerHTML = `<div class="archive-header"><strong data-archive-section></strong><span data-indexer></span></div>
        <div class="archive-console">
          <span class="archive-port">Source</span>
          <div class="archive-grid" role="group" aria-label="Three rows of signal relays">
            ${run.relays.map((_,index)=>button('', 'relay', index)).join('')}
          </div>
          <span class="archive-port">Backup</span>
        </div>`;
    } else if (id === 'hall') {
      board.innerHTML = '<div class="hall-brief"><strong data-checkpoint></strong><span data-alerts></span></div>' +
        laneRows(lane => `<span class="dispatch-track"></span><span class="hall-position" aria-hidden="true"></span>${button('Take lane ' + (lane + 1), 'hall-lane', lane)}`);
    } else {
      board.innerHTML = laneRows(lane => `<span class="dispatch-track"></span>${lane === run.bay ? '<span class="dispatch-bay">Containment bay</span>' : ''}`);
      board.insertAdjacentHTML('beforeend', `<span class="mission-marker mission-breaker">${sprite('foe6')}<small>Breaker</small></span><div class="dispatch-switches">
        ${[0, 1, 2].map(i => button('Point ' + (i + 1), 'switch', i)).join('')}</div>`);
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
    const timeText = `${left}s · ${Math.min(run.info.target, Math.floor(run.progress))}/${run.info.target} ${run.info.unit}`;
    if (clock.textContent !== timeText) clock.textContent = timeText;
    const message = find('#dispatch-message');
    const warning = run.id === 'restore' && run.attackAt - run.time <= 3
      ? `Jet Drone approaching beacon ${run.attackLane + 1}. Raise the shield or prepare to reconnect it.` : run.message;
    const status = playing ? warning : ready ? run.message + ' ' + run.info.guide : 'Mission paused.';
    if (message.textContent !== status) message.textContent = status;
    start.hidden = !ready;
    pause.hidden = ready;
    pause.textContent = playing ? 'Pause' : 'Resume';
    power.disabled = !playing || run.cooldown > run.time;
    power.textContent = run.info.action + (run.cooldown > run.time ? ` (${Math.ceil(run.cooldown - run.time)}s)` : '');
    seal.hidden = run.id !== 'contain';
    seal.disabled = !playing || !run.sealed;

    if (run.id === 'rescue') {
      const diver = find('.diver'), drone = find('.mission-drone');
      diver.classList.toggle('threat', run.diverUp && run.time >= run.effectUntil);
      const diverText = diver.querySelector('small');
      const label = run.time < run.effectUntil ? 'Netted' : run.diverUp ? 'Diver above water' : 'Diver submerged';
      if (diverText.textContent !== label) diverText.textContent = label;
      drone.hidden = !run.drone;
      if (run.drone) position(drone, run.drone.x, run.drone.lane);
      for (const control of board.querySelectorAll('[data-route]')) control.disabled = !playing || Boolean(run.drone);
    } else if (run.id === 'restore') {
      for (const control of board.querySelectorAll('[data-feeder]')) {
        control.disabled = !playing;
        control.setAttribute('aria-pressed', String(run.feeder === +control.dataset.feeder));
      }
      for (const control of board.querySelectorAll('[data-beacon]')) {
        const lane = +control.dataset.beacon;
        const feeder = run.connections.get(lane);
        const label = `Beacon ${lane + 1} · ${feeder === undefined ? 'off' : 'feeder ' + (feeder + 1)}`;
        control.disabled = !playing;
        if (control.textContent !== label) control.textContent = label;
        control.classList.toggle('powered', feeder !== undefined);
        control.classList.toggle('threat', run.attackLane === lane && run.attackAt - run.time <= 3);
      }
    } else if (run.id === 'sprint') {
      const next = run.sprint.preview(run.time);
      const airborne = run.time < run.effectUntil;
      const cue = find('[data-sprint-cue]');
      const cueText = next
        ? `Crate in lane ${next.crate+1} · Sweeper in lane ${next.sweeper+1} · ${Math.ceil(next.left)}s`
        : 'The last delivery has passed.';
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
      const destination = 'Next · ' + (hallCheckpoints[run.progress] ?? 'Complete');
      const sight = 'Spotted ' + run.sightings + '/3';
      if (next.textContent !== destination) next.textContent = destination;
      if (alerts.textContent !== sight) alerts.textContent = sight;
      const threats = run.hallThreats;
      for (const control of board.querySelectorAll('[data-hall-lane]')) {
        const lane = +control.dataset.hallLane;
        const reachable = run.hallChoices.includes(lane) && Math.abs(lane - run.hallLane) <= 1;
        const pending = run.hallMove?.lane === lane;
        const danger = threats.includes(lane);
        const label = 'Lane ' + (lane + 1) + ' · ' +
          (pending ? 'Moving' : !reachable ? 'No exit' : danger ? 'Patrolled' : 'Clear');
        control.disabled = !playing || !reachable || Boolean(run.hallMove);
        control.classList.toggle('threat', reachable && danger);
        control.classList.toggle('powered', pending);
        if (control.textContent !== label) control.textContent = label;
        const position = control.parentElement.querySelector('.hall-position');
        position.hidden = lane !== run.hallLane;
        if (lane === run.hallLane && !position.textContent) position.textContent = '◆ Portal';
      }
    } else {
      position(find('.mission-breaker'), run.breakerX, run.breakerLane);
      for (const control of board.querySelectorAll('[data-switch]')) {
        const i = +control.dataset.switch;
        const label = `Point ${i + 1} ${glyph(run.switches[i])}`;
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

  return { open, update, setPaused, close: () => { panel.hidden = true; } };
}
