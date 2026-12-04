import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context, reddit, redis} from '@devvit/web/server'
import {
  COMMUNITY_GOAL,
  postTitle,
  previousDay,
  SHIELD_BONUS,
  STARTERS,
  seasonOf,
  siegeNumber,
  utcDay,
} from '../shared/rules.ts'

type Json = null | boolean | number | string | Json[] | {[key: string]: Json}
const DAY_S = 86_400
const KEEP_S = 30 * DAY_S
const MODES = ['drill', 'daily'] as const
type Mode = (typeof MODES)[number]
type Scope = 'day' | 'season'

export async function onReq(
  req: IncomingMessage,
  rsp: ServerResponse,
): Promise<void> {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const out = await route(req, url)
    writeJson(rsp, out.status ?? 200, out.body)
  } catch (err) {
    console.error(`server error; ${err instanceof Error ? err.stack : err}`)
    writeJson(rsp, 500, {error: 'server error'})
  }
}

async function route(
  req: IncomingMessage,
  url: URL,
): Promise<{status?: number; body: Json}> {
  const key = `${req.method} ${url.pathname}`
  switch (key) {
    case 'GET /api/daily': {
      const now = Date.now()
      const date = utcDay(now)
      const todayPostId = (await redis.get(`post:${date}`)) ?? null
      const postId = context.postId ?? null
      const number = siegeNumber(date)
      const postNumber =
        postId === todayPostId && postId
          ? number
          : postId
            ? await siegeNumberForPost(postId)
            : null
      return {
        body: {
          now,
          postId,
          todayPostId,
          postNumber,
          username: context.username ?? null,
          subreddit: context.subredditName ?? null,
          community: await communityInfo(),
          champion: await champion(previousDay(date)),
          seasonLeader: await champion(date, 'season'),
        },
      }
    }
    case 'GET /api/tactics':
      return {body: await tactics()}
    case 'POST /api/tactics':
      return vote(url)
    case 'GET /api/leaderboard':
      return {
        body: await leaderboard(
          asMode(url.searchParams.get('mode')),
          url.searchParams.get('scope') === 'season' ? 'season' : 'day',
        ),
      }
    case 'POST /api/score':
      return submitScore(await readJson(req))
    case 'POST /api/comment':
      return postComment(await readJson(req))
    case 'POST /api/subscribe':
      return subscribe()
    case 'POST /internal/on/app/install':
    case 'POST /internal/scheduler/daily-post':
      await ensureDailyPost()
      return {body: {}}
    case 'POST /internal/menu/new-post': {
      const postId = await ensureDailyPost()
      return {
        body: postId
          ? {
              showToast: {
                text: 'Opening today’s siege post.',
                appearance: 'success',
              },
              navigateTo: `https://www.reddit.com/comments/${postId.slice(3)}`,
            }
          : {
              showToast: {
                text: 'Today’s post is being created. Try again shortly.',
              },
            },
      }
    }
    default:
      return {status: 404, body: {error: 'not found'}}
  }
}

// ---------------------------------------------------------------- daily post
async function siegeNumberForPost(
  postId: `t3_${string}`,
): Promise<number | null> {
  const key = `post-number:${postId}`
  const cached = await redis.get(key)
  if (cached) return Number(cached)
  try {
    const {title} = await reddit.getPostById(postId)
    const match = /^Can You Stop Them\? · Daily Siege #(\d+) · /.exec(title)
    const number = match?.[1]
    if (!number) return null
    await redis.set(key, number, {
      expiration: new Date(Date.now() + KEEP_S * 1000),
    })
    return Number(number)
  } catch {
    return null
  }
}

async function createPost(date: string): Promise<string> {
  const post = await reddit.submitCustomPost({
    title: postTitle(date),
    textFallback: {
      text: 'Can You Stop Them? is a daily 60-second campus defense and rescue game. Open this post in the Reddit app or on reddit.com to play.',
    },
  })
  await redis.set(`post:${date}`, post.id)
  await redis.expire(`post:${date}`, KEEP_S)
  try {
    await ensureScoreThread(post.id)
  } catch (error) {
    console.warn(
      'Could not pin the score thread. The first share will retry.',
      error,
    )
  }
  return post.id
}

/** One post per UTC day: made when the app is installed, then every night by the scheduler. */
async function ensureDailyPost(): Promise<string | undefined> {
  const date = utcDay()
  const key = `post:${date}`
  const published = await redis.get(key)
  if (published) return published
  const lock = `${key}:lock`
  const acquired = await redis.set(lock, '1', {
    nx: true,
    expiration: new Date(Date.now() + 60_000),
  })
  if (acquired !== 'OK') return redis.get(key)
  try {
    return (await redis.get(key)) ?? (await createPost(date))
  } finally {
    await redis.del(lock)
  }
}

// ---------------------------------------------------------------- poll: who would you deploy first?
async function tactics(): Promise<Json> {
  const date = utcDay()
  const counts = await redis.hGetAll(`poll:${date}`)
  const user = context.userId
  const pickRaw = user
    ? await redis.hGet(`poll:${date}:users`, user)
    : undefined
  return {
    date,
    votes: STARTERS.map((_, i) => Number(counts[String(i)] ?? 0)),
    pick: pickRaw === undefined ? null : Number(pickRaw),
    canVote: Boolean(user),
  }
}

async function vote(url: URL): Promise<{status?: number; body: Json}> {
  const user = context.userId
  const date = utcDay()
  const starter = Number(url.searchParams.get('starter'))
  if (!user) return {status: 401, body: {error: 'log in to vote'}}
  if (
    url.searchParams.get('date') !== date ||
    !Number.isInteger(starter) ||
    starter < 0 ||
    starter >= STARTERS.length
  )
    return {status: 400, body: {error: 'bad vote'}}
  const previous = await redis.hGet(`poll:${date}:users`, user)
  if (previous !== String(starter)) {
    if (previous !== undefined)
      await redis.hIncrBy(`poll:${date}`, previous, -1)
    await redis.hIncrBy(`poll:${date}`, String(starter), 1)
    await redis.hSet(`poll:${date}:users`, {[user]: String(starter)})
    await redis.expire(`poll:${date}`, KEEP_S)
    await redis.expire(`poll:${date}:users`, KEEP_S)
  }
  return {body: await tactics()}
}

// ---------------------------------------------------------------- the subreddit's shared siege meter
async function communityInfo(): Promise<{[key: string]: Json}> {
  const date = utcDay()
  const count = Number((await redis.get(`community:${date}`)) ?? 0)
  const yesterday = Number(
    (await redis.get(`community:${previousDay(date)}`)) ?? 0,
  )
  return {
    date,
    count,
    goal: COMMUNITY_GOAL,
    shield: yesterday >= COMMUNITY_GOAL,
    bonus: SHIELD_BONUS,
  }
}

function boardKey(date: string, mode: Mode, scope: Scope): string {
  return scope === 'season'
    ? `season:${seasonOf(date).id}:${mode}`
    : `lb:${date}:${mode}`
}

async function champion(date: string, scope: Scope = 'day'): Promise<Json> {
  const [top] = await redis.zRange(boardKey(date, 'drill', scope), 0, 0, {
    by: 'rank',
    reverse: true,
  })
  return top ? {name: top.member, score: top.score} : null
}

/** Days in a row this player has finished a run. */
async function bumpStreak(name: string, date: string): Promise<number> {
  const key = `streak:${name}`
  const {last, count} = await redis.hGetAll(key)
  if (last === date) return Number(count ?? 1)
  const next = last === previousDay(date) ? Number(count ?? 0) + 1 : 1
  await redis.hSet(key, {last: date, count: String(next)})
  await redis.expire(key, KEEP_S)
  return next
}

async function streakOf(name: string, date: string): Promise<number> {
  const {last, count} = await redis.hGetAll(`streak:${name}`)
  return last === date || last === previousDay(date) ? Number(count ?? 0) : 0
}

// ---------------------------------------------------------------- leaderboard
function asMode(value: unknown): Mode {
  return value === 'daily' ? 'daily' : 'drill'
}

async function leaderboard(mode: Mode, scope: Scope = 'day'): Promise<Json> {
  const date = utcDay()
  const key = boardKey(date, mode, scope)
  const players = await redis.zCard(key)
  const top = await redis.zRange(key, 0, 9, {by: 'rank', reverse: true})
  const name = context.username
  let me: Json = null
  if (name) {
    const score = await redis.zScore(key, name)
    const rankAsc = await redis.zRank(key, name)
    if (score !== undefined && rankAsc !== undefined) {
      const rank = players - rankAsc
      me = {
        rank,
        score,
        beat:
          players > 1
            ? Math.round(((players - rank) / (players - 1)) * 100)
            : 100,
      }
    }
  }
  return {
    date,
    mode,
    scope,
    season: seasonOf(date).name,
    players,
    top: await Promise.all(
      top.map(async t => ({
        name: t.member,
        score: t.score,
        streak: await streakOf(t.member, date),
        avatar: await avatarOf(t.member),
      })),
    ),
    me,
  }
}

async function submitScore(
  body: unknown,
): Promise<{status?: number; body: Json}> {
  const name = context.username
  if (!name) return {status: 401, body: {error: 'log in to save your score'}}
  const run = (body ?? {}) as {
    mode?: unknown
    date?: unknown
    score?: unknown
    kills?: unknown
  }
  const mode = asMode(run.mode)
  const date = utcDay()
  const score = Math.floor(Number(run.score))
  if (run.date !== date)
    return {status: 400, body: {error: 'that siege has ended'}}
  // a simple sanity cap; a full run rarely goes above ~15,000
  if (
    !Number.isFinite(score) ||
    score < 0 ||
    score > (mode === 'drill' ? 30_000 : 100_000)
  )
    return {status: 400, body: {error: 'bad score'}}
  // each run adds its robots to the subreddit's siege meter (at most 150 per run)
  const kills = Math.max(0, Math.min(150, Math.floor(Number(run.kills) || 0)))
  const key = `lb:${date}:${mode}`
  const best = await redis.zScore(key, name)
  if (best === undefined || score > best) {
    await redis.zAdd(key, {member: name, score})
    await redis.expire(key, KEEP_S)
    // the season board adds up each day's best score, so only the improvement is added
    const seasonKey = boardKey(date, mode, 'season')
    await redis.zIncrBy(seasonKey, name, score - (best ?? 0))
    await redis.expire(seasonKey, 130 * DAY_S)
  }
  if (kills) {
    await redis.incrBy(`community:${date}`, kills)
    await redis.expire(`community:${date}`, KEEP_S)
  }
  const myStreak = await bumpStreak(name, date)
  const board = (await leaderboard(mode)) as {[key: string]: Json}
  return {body: {...board, myStreak, community: await communityInfo()}}
}

// ---------------------------------------------------------------- share a result as a reply to one app-authored sticky
async function ensureScoreThread(postId: `t3_${string}`) {
  const key = `score-thread:${postId}`
  const cached = await redis.get(key)
  if (cached?.startsWith('t1_')) return cached as `t1_${string}`

  const lockKey = `${key}:lock`
  const acquired = await redis.set(lockKey, '1', {
    nx: true,
    expiration: new Date(Date.now() + 60_000),
  })
  if (acquired !== 'OK') return undefined
  try {
    const ready = await redis.get(key)
    if (ready?.startsWith('t1_')) return ready as `t1_${string}`

    // If pinning fails, remember the comment so the next attempt can pin the same one.
    const draftKey = `${key}:draft`
    const draft = await redis.get(draftKey)
    const comment = draft?.startsWith('t1_')
      ? await reddit.getCommentById(draft as `t1_${string}`)
      : await reddit.submitComment({
          id: postId,
          text: '**Daily Siege scores and tactics**\n\nShare your run here. Who did you deploy first, and which lane or Friend Combo made the difference?',
        })
    await redis.set(draftKey, comment.id)
    await comment.distinguish(true)
    await redis.set(key, comment.id)
    await redis.del(draftKey)
    return comment.id
  } finally {
    await redis.del(lockKey)
  }
}

async function postComment(
  body: unknown,
): Promise<{status?: number; body: Json}> {
  const {postId, userId} = context
  if (!userId || !postId)
    return {status: 401, body: {error: 'log in to comment'}}
  const text = String((body as {text?: unknown})?.text ?? '').slice(0, 600)
  if (!text.startsWith('Can You Stop Them?'))
    return {status: 400, body: {error: 'bad comment'}}

  const date = utcDay()
  const todayPost = await redis.get(`post:${date}`)
  if (
    (todayPost && todayPost !== postId) ||
    (!todayPost &&
      ((await siegeNumberForPost(postId)) ?? siegeNumber(date)) !==
        siegeNumber(date))
  ) {
    return {
      status: 409,
      body: {error: 'share your score on today’s siege post'},
    }
  }

  const key = `commented:${date}:${userId}`
  const reserved = await redis.set(key, '1', {
    nx: true,
    expiration: new Date(Date.now() + 2 * DAY_S * 1000),
  })
  if (reserved !== 'OK')
    return {status: 429, body: {error: 'you already shared a result today'}}

  try {
    const thread = await ensureScoreThread(postId)
    if (!thread) {
      await redis.del(key)
      return {
        status: 503,
        body: {
          error: 'the score thread is being set up. Try again in a moment',
        },
      }
    }
    const comment = await reddit.submitComment({
      id: thread,
      text,
      runAs: 'USER',
    })
    return {body: {ok: true, id: comment.id}}
  } catch (error) {
    await redis.del(key)
    throw error
  }
}

// ---------------------------------------------------------------- join the subreddit from the result card
async function subscribe(): Promise<{status?: number; body: Json}> {
  if (!context.userId) return {status: 401, body: {error: 'log in to join'}}
  await reddit.subscribeToCurrentSubreddit()
  return {body: {ok: true}}
}

/** Leaderboard rows show each player's snoovatar. Cached for a day so the board stays fast. */
async function avatarOf(name: string): Promise<string | null> {
  const key = `avatar:${name}`
  const cached = await redis.get(key)
  if (cached !== undefined) return cached || null
  let url = ''
  try {
    url = (await reddit.getSnoovatarUrl(name)) ?? ''
  } catch {
    url = ''
  }
  await redis.set(key, url)
  await redis.expire(key, DAY_S)
  return url || null
}

// ---------------------------------------------------------------- helpers
async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Uint8Array[] = []
  req.on('data', chunk => chunks.push(chunk))
  await once(req, 'end')
  const text = `${Buffer.concat(chunks)}`
  return text ? JSON.parse(text) : {}
}

function writeJson(rsp: ServerResponse, status: number, json: Json): void {
  const body = JSON.stringify(json)
  rsp.writeHead(status, {
    'Content-Length': Buffer.byteLength(body),
    'Content-Type': 'application/json',
  })
  rsp.end(body)
}
