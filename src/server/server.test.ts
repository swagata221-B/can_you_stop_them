import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import type {AddressInfo, Server} from 'node:net'
import {after, before, test} from 'node:test'
import {type Context, reddit, redis, runWithContext} from '@devvit/web/server'
import {utcDay} from '../shared/rules.ts'
import {onReq} from './server.ts'

// --- in-memory stand-ins for Redis and the Reddit API
const kv = new Map<string, string>()
const hashes = new Map<string, Map<string, string>>()
const zsets = new Map<string, Map<string, number>>()
const posts: string[] = []
const comments: {id: string; text: string; runAs?: string}[] = []
const pinned: string[] = []
const r = redis as unknown as Record<string, unknown>
r.get = async (k: string) => kv.get(k)
r.set = async (k: string, v: string, options?: {nx?: boolean}) => {
  if (options?.nx && kv.has(k)) return ''
  kv.set(k, v)
  return 'OK'
}
r.expire = async () => undefined
r.del = async (k: string) => Number(kv.delete(k))
r.incrBy = async (k: string, n: number) => {
  const v = Number(kv.get(k) ?? 0) + n
  kv.set(k, String(v))
  return v
}
const h = (k: string) =>
  hashes.get(k) ?? (hashes.set(k, new Map()).get(k) as Map<string, string>)
r.hGetAll = async (k: string) => Object.fromEntries(h(k))
r.hGet = async (k: string, f: string) => h(k).get(f)
r.hSet = async (k: string, fv: Record<string, string>) => {
  for (const [f, v] of Object.entries(fv)) h(k).set(f, v)
  return 1
}
r.hIncrBy = async (k: string, f: string, n: number) => {
  const v = Number(h(k).get(f) ?? 0) + n
  h(k).set(f, String(v))
  return v
}
const z = (k: string) =>
  zsets.get(k) ?? (zsets.set(k, new Map()).get(k) as Map<string, number>)
const sorted = (k: string) =>
  [...z(k)].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))
r.zCard = async (k: string) => z(k).size
r.zScore = async (k: string, m: string) => z(k).get(m)
r.zRank = async (k: string, m: string) => {
  const i = sorted(k).findIndex(([n]) => n === m)
  return i < 0 ? undefined : i
}
r.zIncrBy = async (k: string, m: string, n: number) => {
  const v = (z(k).get(m) ?? 0) + n
  z(k).set(m, v)
  return v
}
r.zAdd = async (k: string, ...ms: {member: string; score: number}[]) => {
  for (const m of ms) z(k).set(m.member, m.score)
  return ms.length
}
r.zRange = async (k: string, a: number, b: number, o?: {reverse?: boolean}) => {
  const list = sorted(k)
  if (o?.reverse) list.reverse()
  return list.slice(a, b + 1).map(([member, score]) => ({member, score}))
}
const rd = reddit as unknown as Record<string, unknown>
rd.submitCustomPost = async (o: {title: string}) => {
  posts.push(o.title)
  return {id: 't3_new', url: 'https://reddit.com/x'}
}
rd.submitComment = async (o: {id: string; text: string; runAs?: string}) => {
  const id = `t1_comment${comments.push(o)}`
  return {
    id,
    distinguish: async (sticky: boolean) => {
      if (sticky) pinned.push(id)
    },
  }
}

let server: Server, url: string
let who = {userId: 't2_a', username: 'alice'}
before(async () => {
  server = createServer((req, rsp) => {
    void runWithContext(
      {
        appName: 'can-you-stop-them',
        postId: 't3_post',
        ...who,
      } as unknown as Context,
      () => onReq(req, rsp),
    )
  })
  await new Promise<void>(res => server.listen(0, '127.0.0.1', () => res()))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => new Promise<void>(res => server.close(() => res())))

const post = (p: string, body?: unknown) =>
  fetch(url + p, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  })

test('daily info', async () => {
  const j = await (await fetch(`${url}/api/daily`)).json()
  assert.equal(j.postId, 't3_post')
})

test('poll: vote, change vote, counts', async () => {
  const d = utcDay()
  let j = await (await post(`/api/tactics?date=${d}&starter=2`)).json()
  assert.deepEqual(j.votes, [0, 0, 1, 0])
  assert.equal(j.pick, 2)
  j = await (await post(`/api/tactics?date=${d}&starter=0`)).json()
  assert.deepEqual(j.votes, [1, 0, 0, 0])
  assert.equal(j.pick, 0)
  assert.equal(
    (await post(`/api/tactics?date=2000-01-01&starter=1`)).status,
    400,
  )
})

test('leaderboard keeps best score and ranks players', async () => {
  const d = utcDay()
  who = {userId: 't2_a', username: 'alice'}
  await post('/api/score', {mode: 'drill', date: d, score: 500})
  await post('/api/score', {mode: 'drill', date: d, score: 300})
  who = {userId: 't2_b', username: 'bob'}
  await post('/api/score', {mode: 'drill', date: d, score: 800})
  who = {userId: 't2_c', username: 'cara'}
  const j = await (
    await post('/api/score', {mode: 'drill', date: d, score: 100})
  ).json()
  assert.equal(j.players, 3)
  assert.deepEqual(
    j.top.map((t: {name: string}) => t.name),
    ['bob', 'alice', 'cara'],
  )
  assert.deepEqual(j.me, {rank: 3, score: 100, beat: 0})
  who = {userId: 't2_a', username: 'alice'}
  const a = await (await fetch(`${url}/api/leaderboard?mode=drill`)).json()
  assert.deepEqual(a.me, {rank: 2, score: 500, beat: 50})
  assert.equal(
    (await post('/api/score', {mode: 'drill', date: d, score: 999999})).status,
    400,
  )
})

test('siege meter, streak and champion', async () => {
  const d = utcDay()
  who = {userId: 't2_d', username: 'dan'}
  const j = await (
    await post('/api/score', {mode: 'drill', date: d, score: 50, kills: 40})
  ).json()
  assert.equal(j.community.count, 40)
  assert.equal(j.community.goal, 600)
  assert.equal(j.myStreak, 1)
  const k = await (
    await post('/api/score', {mode: 'drill', date: d, score: 60, kills: 9999})
  ).json()
  assert.equal(k.community.count, 190) // one run adds at most 150
  const y = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  kv.set(`community:${y}`, '700')
  zsets.set(`lb:${y}:drill`, new Map([['zoe', 9100]]))
  const daily = await (await fetch(`${url}/api/daily`)).json()
  assert.equal(daily.community.shield, true)
  assert.deepEqual(daily.champion, {name: 'zoe', score: 9100})
  hashes.set(
    'streak:erin',
    new Map([
      ['last', y],
      ['count', '4'],
    ]),
  )
  who = {userId: 't2_e', username: 'erin'}
  const e = await (
    await post('/api/score', {mode: 'drill', date: d, score: 70, kills: 1})
  ).json()
  assert.equal(e.myStreak, 5)
  assert.equal(e.top.find((t: {name: string}) => t.name === 'erin').streak, 5)
})

test('season board adds up daily bests', async () => {
  who = {userId: 't2_f', username: 'fay'}
  const d = utcDay()
  await post('/api/score', {mode: 'drill', date: d, score: 1000})
  await post('/api/score', {mode: 'drill', date: d, score: 1500})
  await post('/api/score', {mode: 'drill', date: d, score: 1200})
  const j = await (
    await fetch(`${url}/api/leaderboard?mode=drill&scope=season`)
  ).json()
  assert.equal(j.scope, 'season')
  assert.equal(j.me.score, 1500)
})

test('weekend titles show a double twist and match the game', async () => {
  const {postTitle} = await import('../shared/rules.ts')
  const enginePath: string = '../../public/engine.mjs'
  const game = await import(enginePath)
  for (const date of ['2026-12-05', '2026-12-07']) {
    const names = game.twistsFor(date).map((i: number) => game.TWISTS[i].name)
    assert.ok(postTitle(date).endsWith(names.join(' + ')))
    assert.equal(names.length, date === '2026-12-05' ? 2 : 1)
  }
})

test('the post title names the same campus place as the game', async () => {
  const {placeName, arenaName, postTitle} = await import('../shared/rules.ts')
  const placesPath: string = '../../public/places.mjs'
  const enginePath: string = '../../public/engine.mjs'
  const places = await import(placesPath)
  const game = await import(enginePath)
  const expandedPlaces = new Set<string>()
  assert.equal(placeName('2026-12-02'), 'Osmany Hall')
  assert.equal(placeName('2026-12-03'), 'Faculty Towers')
  for (let day = 0; day < 40; day++) {
    const date = new Date(Date.UTC(2026, 11, 1 + day))
      .toISOString()
      .slice(0, 10)
    assert.equal(placeName(date), places.placeFor(date).name)
    assert.ok(postTitle(date).includes(` · ${placeName(date)} · `))
    if (date >= '2026-12-03') expandedPlaces.add(placeName(date))
    assert.equal(arenaName(date), game.ARENAS[game.arenaIndex(date)].name)
  }
  assert.equal(expandedPlaces.size, 11)
})

test('confirmed scores reply to a single pinned comment once per user', async () => {
  const text = 'Can You Stop Them? · Daily Drill · test'
  const results = await Promise.all([
    post('/api/comment', {text}),
    post('/api/comment', {text}),
  ])
  assert.deepEqual(results.map(response => response.status).sort(), [200, 429])
  who = {userId: 't2_other', username: 'other'}
  assert.equal((await post('/api/comment', {text})).status, 200)
  assert.deepEqual(pinned, ['t1_comment1'])
  assert.equal(comments[0]?.id, 't3_post')
  assert.deepEqual(comments.slice(1), [
    {id: 't1_comment1', text, runAs: 'USER'},
    {id: 't1_comment1', text, runAs: 'USER'},
  ])
})

test('each lane gets one drone that clears its own lane and cannot be reused', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, GATE} = await import(enginePath)
  const run = new Defense('2026-12-02', 'drill')
  run.t = 2
  assert.deepEqual(
    run.drones.map(({lane, available}: {lane: number; available: boolean}) => [
      lane,
      available,
    ]),
    [
      [0, true],
      [1, true],
      [2, true],
      [3, true],
      [4, true],
    ],
  )
  const robot = run.spawn(0, 2, GATE + 10)
  const backline = run.spawn(10, 2, GATE + 1100)
  const otherLane = run.spawn(1, 3, GATE + 900)
  run.advanceEnemies(1 / 60)
  assert.equal(run.drones[2].target, robot)
  run.advanceDrones(1)
  assert.equal(robot.dead, run.t)
  assert.equal(backline.dead, run.t)
  assert.equal(otherLane.dead, undefined)
  assert.equal(run.pending.length, 0)
  assert.equal(run.drones[2].x, -1)
  assert.equal(run.drones[2].target, null)
  assert.equal(run.endAt, null)
  run.spawn(0, 2, GATE + 10)
  run.advanceEnemies(1 / 60)
  assert.match(run.reason, /Lane 3 was overrun/)
  assert.equal(run.won, false)
  assert.equal(
    run.drones.filter((d: {available: boolean}) => d.available).length,
    4,
  )
})

test('drill stops new robots at 60 seconds and requires a clear field', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, W} = await import(enginePath)
  const run = new Defense('2026-12-03', 'drill')
  run.t = 59.99
  run.stage = 3
  run.stageQueue = [
    {at: 59.995, type: 1, lane: 1},
    {at: 60, type: 1, lane: 2},
    {at: 60.1, type: 1, lane: 3},
  ]
  const early = run.spawn(0, 0, W - 20)
  run.tick(1 / 60)
  assert.equal(run.status, 'play')
  assert.equal(run.won, false)
  assert.equal(run.drillRemaining(), 2)
  assert.equal(run.stageQueue.length, 0)
  assert.equal(run.enemies[1].lane, 1)
  assert.equal(
    run.events.filter((e: {kind: string}) => e.kind === 'drillCleanup').length,
    1,
  )

  run.damage(early, 1000, 0)
  run.tick(1 / 60)
  assert.equal(run.drillRemaining(), 1)
  assert.equal(run.status, 'play')

  run.damage(
    run.enemies.find((robot: {lane: number}) => robot.lane === 1),
    1000,
    0,
  )
  run.tick(1 / 60)
  assert.equal(run.status, 'result')
  assert.equal(run.won, true)
  assert.equal(run.result().time, 60)
})

test('drill starts with two independent energy pools and spawns both colors', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense} = await import(enginePath)
  const run = new Defense('2026-12-03', 'drill', {twists: [5], bonus: 25})
  assert.deepEqual(run.energy, [200, 200])
  assert.equal(run.pool(0), 0)
  assert.equal(run.pool(4), 1)
  run.t = 1.4
  run.tick(1 / 60)
  assert.deepEqual(
    run.orbs.map((orb: {type: number}) => orb.type),
    [0, 1],
  )
  const cyan = run.orbs[1]
  run.collect(cyan)
  for (let i = 0; i < 35; i++) run.tick(1 / 60)
  assert.equal(run.energy[0], 200)
  assert.ok(run.energy[1] > 200)
})

test('Zub can deploy during the countdown and an orb cannot steal a placement tap', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, ROAD, ROW, center} = await import(enginePath)
  const countdown = new Defense('2026-12-03', 'drill')
  assert(countdown.t < 0)
  assert(countdown.select(2))
  countdown.click(center(0), ROAD + ROW / 2)
  assert.equal(countdown.heroes[0].type, 2)
  assert.equal(countdown.energy[0], 50)
  assert.equal(countdown.energy[1], 200)

  const run = new Defense('2026-12-03', 'drill')
  run.t = 2
  const x = center(1)
  const y = ROAD + ROW * 1.5
  run.orb(0, x, y, y)
  assert(run.select(2))
  run.click(x, y, 65)
  assert.equal(run.heroes[0].type, 2)
  assert.equal(run.heroes[0].lane, 1)
  assert.equal(run.heroes[0].col, 1)
  assert(run.orbs[0].collect > 0)
  for (let i = 0; i < 35; i++) run.tick(1 / 60)
  assert.equal(run.energy[0], 50 + run.orbValue)
})

test('every affordable card tap keeps the warrior selected and newly collected energy is ready at once', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, ROAD, ROW, center} = await import(enginePath)
  const run = new Defense('2026-12-03', 'drill')
  run.t = 3
  const y = ROAD + ROW / 2
  run.energy[0] = 150

  assert(run.select(2))
  assert(run.select(2))
  assert.equal(run.selected, 2)
  run.click(center(0), y)
  assert.equal(run.energy[0], 0)
  assert.equal(run.energy[1], 200)
  assert.equal(run.select(2), false)

  run.energy[0] = 150 - run.orbValue
  run.orb(0, center(1), y, y)
  const orb = run.orbs[0]
  run.click(center(1), y)
  assert.equal(run.energy[0], 150)
  assert(run.select(2))
  run.click(center(1), y)
  assert.equal(
    run.heroes.filter((hero: {type: number}) => hero.type === 2).length,
    2,
  )
  assert.equal(run.energy[0], 0)
  run.collect(orb)
  for (let i = 0; i < 35; i++) run.tick(1 / 60)
  assert.equal(run.energy[0], 0)
})

test('install and moderator requests reuse one game post across daily resets', async t => {
  const now = t.mock.method(Date, 'now', () =>
    Date.parse('2026-12-03T23:59:00Z'),
  )
  await post('/internal/scheduler/daily-post', {})
  assert.equal(posts.length, 0)
  await Promise.all([
    post('/internal/on/app/install', {}),
    post('/internal/menu/new-post', {}),
  ])
  const first = await (await fetch(`${url}/api/daily`)).json()
  now.mock.mockImplementation(() => Date.parse('2026-12-04T00:01:00Z'))
  await post('/internal/scheduler/daily-post', {})
  const response = await post('/internal/menu/new-post', {})
  const second = await (await fetch(`${url}/api/daily`)).json()
  assert.deepEqual(posts, ['Can You Stop Them? · Daily Siege'])
  assert.equal(first.postId, 't3_new')
  assert.equal(second.postId, first.postId)
  assert.equal(first.community.date, '2026-12-03')
  assert.equal(second.community.date, '2026-12-04')
  assert.equal(
    (await response.json()).navigateTo,
    'https://www.reddit.com/comments/new',
  )

  who = {userId: 't2_rollover', username: 'rollover'}
  const text = 'Can You Stop Them? · Daily Drill · 2026-12-04'
  assert.equal((await post('/api/comment', {text})).status, 200)
  assert.equal(comments.at(-1)?.id, kv.get('score-thread:t3_new'))
})

test('final Drill formations warn the exact lanes before the robots spawn', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense} = await import(enginePath)
  for (const day of ['2026-12-03', '2026-12-04']) {
    const expectedCount = day === '2026-12-03' ? 2 : 1
    for (const startTime of [32, 39]) {
      const run = new Defense(day, 'drill')
      run.t = startTime - 2
      run.startStage(2)
      run.nextStageAt = startTime === 39 ? 0 : startTime
      const forecast = run.drillThreats()
      assert.equal(forecast.length, expectedCount)
      run.t = startTime
      run.startStage(3)
      assert.deepEqual(
        run
          .drillThreats()
          .map(({lane, at, label}: Record<string, unknown>) => ({
            lane,
            at,
            label,
          })),
        forecast,
      )
      if (expectedCount === 2) {
        assert.ok(Math.abs(forecast[0].lane - forecast[1].lane) >= 3)
        assert.equal(forecast[0].at, forecast[1].at)
      } else {
        assert.equal(run.stageQueue[0].type, 5)
        assert.equal(run.stageQueue[1].lane, forecast[0].lane)
      }
      run.t = forecast[0].at
      run.drillStages()
      assert.deepEqual(run.drillThreats(), [])
      assert.deepEqual(
        run.enemies.map(({lane}: {lane: number}) => lane),
        forecast.map(({lane}: {lane: number}) => lane),
      )
    }
  }
})

test('friend hints show only open, buildable neighbours of the deployed friend', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, DUOS, COLS} = await import(enginePath)
  const run = new Defense('2026-12-04', 'drill')
  const {a, b} = DUOS.find(
    ({a, b}: {a: number; b: number}) =>
      run.roster.includes(a) && run.roster.includes(b),
  )
  run.energy = [500, 500]
  run.t = 0
  assert.ok(run.select(a))
  assert.equal(run.selectedFriend().type, b)
  assert.equal(run.friendTiles(b).size, 0)
  assert.ok(run.place(1, 0))
  assert.ok(run.select(b))
  assert.equal(run.selectedFriend().type, a)
  assert.deepEqual([...run.friendTiles(a)], [COLS + 1])
  run.blocked.add(9 + 1)
  assert.equal(run.friendTiles(a).size, 0)
  run.blocked.clear()
  assert.ok(run.place(1, 1))
  assert.equal(run.friendTiles(a).size, 0)
})

test('a rising energy core becomes collectible on its visible path', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense} = await import(enginePath)
  const round = new Defense('2026-12-02', 'drill')
  round.t = 0
  round.orb(0, 500, null, 600)
  const core = round.orbs[0]
  assert.equal(core.y, 645)
  round.click(500, 645)
  assert.equal(core.collect, 0)
  round.tick(0.35)
  assert.ok(core.y > 600 && core.y < 645)
  const initialEnergy = round.energy[0]
  round.click(core.x, core.y)
  round.tick(0.51)
  assert.ok(round.energy[0] > initialEnergy)
})

test('winter fog starts clear and hides robots only near the entry side', async () => {
  const scenePath: string = '../../public/scene.mjs'
  const {fogStrength, fogEnemyOpacity} = await import(scenePath)
  assert.equal(fogStrength(10), 0)
  assert.equal(fogEnemyOpacity(10, 1570), 1)
  assert.ok(fogEnemyOpacity(23, 1570) < 1)
  assert.equal(fogStrength(34), 1)
  assert.equal(fogEnemyOpacity(34, 1570), 0)
  assert.equal(fogEnemyOpacity(34, 1000), 1)
})

test('Monpura allows warriors on water only after Nila places a raft', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const campaignPath: string = '../../public/campaign.mjs'
  const {Defense, center, ROAD, ROW} = await import(enginePath)
  const {LEVELS} = await import(campaignPath)
  const level = LEVELS.find((entry: {id: string}) => entry.id === '4-3')
  const run = new Defense('2026-12-04', 'level', {level, arena: 2})
  const y = ROAD + ROW / 2
  const kits = run.raftKits

  assert(run.select(1))
  run.click(center(1), y)
  assert.equal(run.heroes.length, 0)
  assert(run.selectRaft())
  run.click(center(1), y)
  assert.equal(run.raftKits, kits - 1)
  assert(run.selectRaft())
  assert.equal(run.placeRaft(0, 1), false)
  assert.equal(run.raftKits, kits - 1)
  assert(run.select(1))
  run.click(center(1), y)
  assert.equal(run.heroes.length, 1)
  assert.equal(run.raftSelected, false)
})

test('Endless visits a new campus site only after the current wave is clear', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const {Defense, JET} = await import(enginePath)
  const run = new Defense('2026-12-04', 'classic')
  assert.equal(run.duration, Infinity)
  assert.equal(run.endlessSite.name, 'MIST Plaza')
  assert(run.select(1))
  assert(run.place(0, 1))
  const openingWarrior = run.heroes[0]
  const openingEnergy = run.energy[0]
  run.drones[0].available = run.drones[1].available = false
  run.queue = []
  run.t = 45
  run.spawn(0, 4)
  const initialTwist = run.twistId
  run.tick(1 / 60)
  assert.equal(run.endlessStage, 1)
  run.enemies = []
  run.tick(1 / 60)
  assert.equal(run.endlessSite.name, 'Twin Towers Rooftop')
  assert.equal(run.queue[0].type, JET)
  assert.notEqual(run.twistId, initialTwist)
  assert.equal(run.heroes[0], openingWarrior)
  assert.equal(run.energy[0], openingEnergy + 75 + (run.tw(5) ? 100 : 0))
  assert.equal(
    run.drones.filter((drone: {available: boolean}) => drone.available).length,
    4,
  )
  assert.equal(
    run.events.filter((event: {kind: string}) => event.kind === 'relocate')
      .length,
    1,
  )

  const route = [
    'Central Library',
    'Monpura Lake',
    'Osmany Hall',
    'Sports Field',
    'The Secret Lab',
    'MIST Plaza',
  ]
  for (const site of route) {
    run.queue = []
    run.t = run.siteStart + 45
    run.tick(1 / 60)
    assert.equal(run.endlessSite.name, site)
    assert.equal(run.status, 'play')
  }
  assert(run.t > 240)
  assert.equal(run.result().sites, 7)
})

test('first Drill practice follows the guided steps without advancing the daily waves', async () => {
  const warmupPath: string = '../../public/drill-warmup.mjs'
  const enginePath: string = '../../public/engine.mjs'
  const {DrillWarmup} = await import(warmupPath)
  const {Defense} = await import(enginePath)
  for (const date of ['2026-12-03', '2026-12-04']) {
    const quick = date === '2026-12-04'
    const practice = new DrillWarmup(date, {quick})
    assert.equal(practice.startPowerPractice(), false)
    assert.equal(practice.step, 'card')
    practice.tick(120)
    assert.equal(practice.t, 0)
    assert.equal(practice.select((practice.trainingType + 1) % 8), false)
    assert(practice.select(practice.trainingType))
    assert.equal(practice.place(practice.lane - 1, practice.column), false)
    practice.confirmTarget()
    assert.equal(practice.step, 'defend')
    assert.equal(practice.enemies.length, 1)
    for (let i = 0; i < 180 && practice.step === 'defend'; i++) {
      practice.tick(1 / 60)
    }
    assert.equal(practice.step, 'collect')
    assert.equal(practice.orbs.length, 1)
    assert.equal(practice.energy[0], 75)
    assert.equal(practice.cardBlock(0), 'energy')
    assert.equal(practice.stage, 0)
    practice.confirmTarget()
    assert.equal(practice.step, 'reinforce')
    assert.equal(practice.energy[0], practice.cost(0))
    assert(practice.select(0))
    assert.equal(
      practice.place(practice.heroes[0].lane, practice.column),
      false,
    )
    practice.confirmTarget()
    if (quick) {
      assert.equal(practice.step, 'ready')
      assert(practice.startPowerPractice())
      assert.equal(practice.startPowerPractice(), false)
    }
    assert.equal(practice.step, 'collect-cyan')
    assert.equal(practice.heroes.length, 2)
    assert.notEqual(practice.heroes[0].lane, practice.heroes[1].lane)
    assert.equal(practice.trainingOrb.type, 1)
    assert.equal(practice.cardBlock(4), 'energy')
    practice.confirmTarget()
    assert.equal(practice.step, 'power')
    assert.equal(practice.energy[1], practice.cost(4))
    assert.equal(practice.fahim.charge, 1)
    practice.confirmTarget()
    assert.equal(practice.fahim.charge, 0)
    assert.equal(practice.step, 'pick-friend')
    assert(practice.select(2))
    assert.equal(practice.place(practice.lane - 1, practice.column), false)
    practice.confirmTarget()
    assert.equal(practice.step, 'combo')
    const [pair] = practice.duoPairs()
    assert.equal(pair.duo.name, 'Thunder Beam')
    assert.equal(pair.ready, true)
    practice.confirmTarget()
    assert.equal(practice.lastDuo, 'Thunder Beam')
    assert.equal(practice.step, 'fly-aj')
    const aj = practice.traineeFlyer
    practice.confirmTarget()
    assert(aj.flyT > 0)
    assert.equal(practice.step, 'fly-raks')
    const raks = practice.traineeFlyer
    practice.confirmTarget()
    assert(raks.flyT > 0)
    assert.equal(practice.step, 'air-power')
    const enemies: {lane: number; dead?: number}[] = practice.enemies
    const flightTargets = enemies.filter(enemy => enemy.dead === undefined)
    assert.equal(new Set(flightTargets.map(enemy => enemy.lane)).size, 3)
    practice.confirmTarget()
    assert(flightTargets.every(enemy => enemy.dead !== undefined))
    assert.equal(practice.step, 'ready')

    const ranked = new Defense(date, 'drill')
    assert.equal(ranked.duration, 60)
    assert.deepEqual(ranked.energy, [200, 200])
    assert.deepEqual(ranked.heroes, [])
    assert.equal(ranked.score, 0)
  }
})

test('library access codes change on replay at the same location and date', async () => {
  const path: string = '../../public/missions.mjs'
  const {CampusMission} = await import(path)
  const first = new CampusMission('archive', '2026-12-04')
  const second = new CampusMission('archive', '2026-12-04')
  first.codes.forEach((code: number[], i: number) => {
    assert.notDeepEqual(code, second.codes[i])
  })
  second.start()
  for (const code of second.codes) {
    second.time = second.revealUntil
    for (const symbol of code) second.choose(10 + symbol)
  }
  assert.equal(second.result.won, true)
})

test('the action missions support wins, collisions, armor and boss damage', async () => {
  const path: string = '../../public/missions.mjs'
  const {CampusMission} = await import(path)
  const play = (id: string) => {
    const mission = new CampusMission(id, '2026-12-04')
    mission.start()
    return mission
  }
  const flying = play('restore')
  while (flying.status === 'play') {
    flying.tick(0.1)
    const next = flying.incoming[0]
    if (next) flying.aim(next.lane)
  }
  assert.equal(flying.result.won, true)
  const crash = play('restore')
  crash.tick(1.2)
  crash.aim(crash.incoming[1].lane)
  crash.tick(2.7)
  assert.equal(crash.result.won, false)
  const shooting = play('library-defense')
  let doubleHit = false
  while (shooting.status === 'play') {
    shooting.tick(0.25)
    const robot = shooting.incoming[0]
    if (!robot) continue
    const hp = robot.hp
    shooting.shoot(robot.id)
    if (hp > 1) {
      assert.equal(robot.hp, 1)
      doubleHit = true
    }
  }
  assert(doubleHit)
  assert.equal(shooting.result.won, true)
  const boss = play('contain')
  boss.shoot()
  assert.equal(boss.progress, 0)
  for (let i = 0; i < boss.info.target; i++) {
    boss.aim([0, 1, 2, 3, 4].find(lane => !boss.warningLanes.includes(lane)))
    boss.tick(boss.nextAt - boss.time)
    boss.shoot()
    boss.shoot()
    assert.equal(boss.progress, i + 1)
  }
  assert.equal(boss.result.won, true)
})

test('campaign gate drones repel Breaker and idle campaign finales cannot clear', async () => {
  const enginePath: string = '../../public/engine.mjs'
  const campaignPath: string = '../../public/campaign.mjs'
  const {Defense, GATE, ENEMY} = await import(enginePath)
  const {LEVELS, ZONES} = await import(campaignPath)
  const levelRun = (id: string) => {
    const level = LEVELS.find((entry: {id: string}) => entry.id === id)
    return new Defense('2026-12-06', 'level', {
      level,
      arena: ZONES[level.zone].arena,
    })
  }

  const finale = levelRun('5-3')
  finale.t = 5
  const boss = finale.spawn(
    ENEMY.findIndex(({name}: {name: string}) => name === 'Breaker'),
    2,
    GATE + 10,
  )
  finale.advanceEnemies(1 / 60)
  finale.advanceDrones(1)
  assert.equal(boss.hp, boss.maxHp)
  assert(boss.x > GATE + 24)
  assert.equal(finale.won, false)
  finale.damage(boss, boss.hp, 6)
  assert.equal(finale.won, true)

  for (const id of ['5-3', '4-3']) {
    const run = levelRun(id)
    for (let i = 0; i < 12000 && run.status === 'play'; i++) run.tick(1 / 60)
    assert.equal(run.status, 'result')
    assert.equal(run.result().won, false)
    assert.equal(run.result().stars, 0)
    if (id === '4-3')
      assert.match(run.result().reason, /defeat at least one robot/)
  }
  const raftDefense = levelRun('4-3')
  raftDefense.t = raftDefense.duration
  raftDefense.levelWaves = []
  const target = raftDefense.spawn(1, 2, GATE + 300)
  raftDefense.damage(target, target.hp, 1)
  raftDefense.tick(1 / 60)
  assert.equal(raftDefense.result().won, true)
})
