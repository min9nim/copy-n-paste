import { ONE_DAY } from '@/constant'
import { queryObjToStr } from 'mingutils'
import toast from 'react-hot-toast'
import { parse as parseUrl } from 'url'

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const matchMetaContent = (
  html: string,
  key: string,
  attr: 'property' | 'name' = 'property',
) => {
  const escapedKey = escapeRegExp(key)
  const forward = html.match(
    new RegExp(
      `<meta[^>]*${attr}=["']${escapedKey}["'][^>]*content=["']([^"']+)["'][^>]*>`,
      'i',
    ),
  )
  if (forward?.[1]) {
    return forward[1]
  }
  const reverse = html.match(
    new RegExp(
      `<meta[^>]*content=["']([^"']+)["'][^>]*${attr}=["']${escapedKey}["'][^>]*>`,
      'i',
    ),
  )
  return reverse?.[1]
}

const matchFaviconHref = (html: string) => {
  const forward = html.match(
    new RegExp(
      `<link[^>]*rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>`,
      'i',
    ),
  )
  if (forward?.[1]) {
    return forward[1]
  }
  const reverse = html.match(
    new RegExp(
      `<link[^>]*href=["']([^"']+)["'][^>]*rel=["'][^"']*icon[^"']*["'][^>]*>`,
      'i',
    ),
  )
  return reverse?.[1]
}

export async function xExcerpt(tweetId) {
  const result = await req.get(
    `https://api.x.com/2/tweets`,
    {
      ids: tweetId,
      'tweet.fields': 'created_at',
      expansions: 'author_id',
      'user.fields': 'created_at',
    },
    { headers: { Authorization: 'Bearer ' + process.env.X_AUTH_TOKEN } },
  )

  console.log('xExcerpt result', result)

  assert(result.data.length > 0, `No x data`)
  assert(result.includes.users.length > 0, 'No users info')

  const tweet = result.data[0]
  const user = result.includes.users[0]

  return {
    title: tweet.text.slice(0, 20) + `- ${user.name} (@${user.username}) on X`,
    description: tweet.text.slice(0, 100),
    image: '',
    favicon: 'https://abs.twimg.com/favicons/twitter-pip.3.ico',
  }
}

export const getTweetId = url => {
  // https://x.com/btclog29/status/1860281373136945349
  const regex = /x\.com\/(?:\w+)\/status\/(\d+)/
  const match = url.match(regex)
  return match ? match[1] : null
}

/*
{
  "data": [
    {
      "text": "하~ 발작버튼 오지네\n어디서 개뼉다구 같은 말로 혹세무민하고 앉았냐 https://t.co/VpnDFldlHm",
      "author_id": "1589247257215262720",
      "edit_history_tweet_ids": [
        "1859800387009876461"
      ],
      "created_at": "2024-11-22T03:25:40.000Z",
      "id": "1859800387009876461"
    }
  ],
  "includes": {
    "users": [
      {
        "username": "btclog29",
        "name": "Keating in the rabbit hole⚡",
        "created_at": "2022-11-06T13:24:12.000Z",
        "id": "1589247257215262720"
      }
    ]
  }
}
  */

export default function excerptFromHtml(html, url) {
  const title =
    matchMetaContent(html, 'og:title') ??
    html.match(new RegExp(`<title[^>]*>([^<]+)</title>`, 'i'))
  const description =
    matchMetaContent(html, 'og:description') ??
    matchMetaContent(html, 'description', 'name')
  const image = matchMetaContent(html, 'og:image')
  const faviconHref = matchFaviconHref(html) ?? '/favicon.ico'
  const favicon = resolveUrl(faviconHref, url)
  const imageUrl = image ? resolveUrl(image, url) : favicon

  const excerpt = {
    title: Array.isArray(title) ? title[1] : (title ?? 'not found'),
    description: description ?? 'not found',
    image: imageUrl || 'not found',
    favicon: favicon || 'not found',
  }
  return excerpt
}

export const isBrowser = typeof window === 'object'
export const PROD_HOST = 'copy-n-paste.vercel.app'
export const isProd =
  process.env.VERCEL_GIT_COMMIT_REF === 'main' ||
  (isBrowser && window.location.host === PROD_HOST)

export const API_URL = isProd ? `https://${PROD_HOST}` : 'http://localhost:3000'

export const textFromClipboard = async () => {
  const str = await navigator.clipboard.readText().catch(err => {
    const msg = 'Failed to read clipboard contents: '
    console.error(msg, err)
  })
  if (!str) {
    toast.error('No text in clipboard')
    throw Error('No text in clipboard')
  }
  return str.trim()
}

export function debounce(func, timeout = 300) {
  let timer
  return (...args) => {
    clearTimeout(timer)
    timer = setTimeout(() => func(...args), timeout)
  }
}

export async function listDatabases(client) {
  const databasesList = await client.db().admin().listDatabases()

  console.log('Databases:')
  databasesList.databases.forEach(db => console.log(` - ${db.name}`))
}

export async function createText(client, text) {
  const result = await textsCollection(client).insertOne(text)
  console.log(`New text created with the following id: ${result.insertedId}`)
}

export const textsCollection = client =>
  client.db('copy-n-paste').collection('texts')

export const req = {
  get: (url, searchParams, options = {}) =>
    fetch(url + '?' + queryObjToStr(searchParams), {
      method: 'get',
      ...options,
    }).then(res => res.json()),
  post: (url, payload = {}) =>
    fetch(url, { method: 'post', body: JSON.stringify(payload) }).then(res =>
      res.json(),
    ),
  delete: (url, payload = {}) =>
    fetch(url, { method: 'delete', body: JSON.stringify(payload) }).then(res =>
      res.json(),
    ),
}

export const colorByExpireAt = (expireAt, nowTimestamp) => ({
  'text-yellow-400':
    expireAt - nowTimestamp > ONE_DAY * 3 &&
    expireAt - nowTimestamp < ONE_DAY * 7,
  'text-red-400': expireAt - nowTimestamp < ONE_DAY * 3,
})

export const getExcerpt = async (url: string) => {
  const tweetId = getTweetId(url)
  let excerpt
  if (tweetId) {
    excerpt = await xExcerpt(tweetId)
  } else if (isYouTubeUrl(url)) {
    excerpt = await youtubeOEmbed(url)
  } else {
    const result = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
        // Referer: 'https://www.coupang.com/',
        Connection: 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
      },
    })
    if (!result.ok) {
      throw Error(`[${result.status}] result.ok is falsy`)
    }
    const html = await result.text()
    excerpt = excerptFromHtml(html, url)
  }
  return excerpt
}

const isYouTubeUrl = (url: string) => {
  try {
    const hostname = new URL(url).hostname.toLowerCase()
    return (
      hostname === 'youtu.be' ||
      hostname === 'youtube.com' ||
      hostname.endsWith('.youtube.com')
    )
  } catch {
    return false
  }
}

export const getYouTubeVideoId = (url: string) => {
  try {
    const parsed = new URL(url)
    const hostname = parsed.hostname.toLowerCase()

    if (hostname === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] ?? null
    }
    if (hostname !== 'youtube.com' && !hostname.endsWith('.youtube.com')) {
      return null
    }
    if (parsed.pathname === '/watch') {
      return parsed.searchParams.get('v')
    }

    const [kind, videoId] = parsed.pathname.split('/').filter(Boolean)
    return ['embed', 'shorts', 'live'].includes(kind) ? (videoId ?? null) : null
  } catch {
    return null
  }
}

const YOUTUBE_GENERIC_DESCRIPTION =
  'Enjoy the videos and music you love, upload original content, and share it all with friends, family, and the world on YouTube.'

const usableYouTubeDescription = (value: unknown) => {
  if (typeof value !== 'string') {
    return null
  }
  const description = decodeHtmlEntities(value).trim()
  if (!description || description === YOUTUBE_GENERIC_DESCRIPTION) {
    return null
  }
  return description
}

const fetchYouTubeDescription = async (videoId: string, watchUrl: string) => {
  // Use the official API when configured. It is the most stable source for the
  // complete description, but keep a no-key fallback for existing deployments.
  if (process.env.YOUTUBE_API_KEY) {
    try {
      const apiUrl = new URL('https://www.googleapis.com/youtube/v3/videos')
      apiUrl.searchParams.set('part', 'snippet')
      apiUrl.searchParams.set('id', videoId)
      apiUrl.searchParams.set('key', process.env.YOUTUBE_API_KEY)
      const apiRes = await fetch(apiUrl)
      if (apiRes.ok) {
        const apiData = await apiRes.json()
        const description = usableYouTubeDescription(
          apiData?.items?.[0]?.snippet?.description,
        )
        if (description) {
          return description
        }
      }
    } catch (e) {
      console.error('[youtubeOEmbed] Data API lookup failed', e)
    }
  }

  const headers = {
    'user-agent':
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'accept-language': 'ko-KR,ko;q=0.9,en;q=0.8',
    cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+410',
  }
  try {
    const htmlRes = await fetch(watchUrl, { headers })
    if (htmlRes.ok) {
      const html = await htmlRes.text()
      const shortDesc = html.match(
        new RegExp(`"shortDescription":"((?:\\\\.|[^"])*)"`),
      )
      const description = usableYouTubeDescription(
        shortDesc?.[1] ? decodeJsonString(shortDesc[1]) : null,
      )
      if (description) {
        return description
      }
    }
  } catch (e) {
    console.error('[youtubeOEmbed] watch page lookup failed', e)
  }

  // YouTube's public web page sometimes returns a consent/bot page. The player
  // endpoint still supplies videoDetails.shortDescription in that case.
  try {
    const playerRes = await fetch(
      'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
      {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({
          videoId,
          context: {
            client: {
              clientName: 'ANDROID',
              clientVersion: '20.10.38',
              hl: 'ko',
              gl: 'KR',
            },
          },
        }),
      },
    )
    if (playerRes.ok) {
      const playerData = await playerRes.json()
      return usableYouTubeDescription(
        playerData?.videoDetails?.shortDescription,
      )
    }
  } catch (e) {
    console.error('[youtubeOEmbed] player lookup failed', e)
  }
  return null
}

const youtubeOEmbed = async (url: string) => {
  const oembedUrl =
    'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url)
  const res = await fetch(oembedUrl, {
    headers: {
      'user-agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9',
    },
  })
  if (!res.ok) {
    throw Error(`[${res.status}] oEmbed res.ok is falsy`)
  }
  const data = await res.json()
  let description = 'not found'
  let favicon = 'https://www.youtube.com/favicon.ico'
  const videoId = getYouTubeVideoId(url)

  try {
    if (videoId) {
      const actualDescription = await fetchYouTubeDescription(videoId, url)
      if (actualDescription) {
        description = actualDescription
      }
    }
  } catch (e) {
    console.error('[youtubeOEmbed] description lookup failed', e)
  }

  return {
    title: data?.title ?? 'not found',
    description,
    image: data?.thumbnail_url ?? 'not found',
    favicon,
  }
}

const decodeJsonString = (value: string) => {
  try {
    return JSON.parse('"' + value + '"')
  } catch {
    return value
  }
}

const decodeHtmlEntities = (value: string) =>
  value.replace(/&(#x?[0-9a-f]+|amp|quot|apos|lt|gt);/gi, (_, entity) => {
    const named = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }
    const lower = entity.toLowerCase()
    if (lower in named) {
      return named[lower]
    }
    const hex = lower.startsWith('#x')
    const codePoint = parseInt(lower.slice(hex ? 2 : 1), hex ? 16 : 10)
    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : _
  })

const resolveUrl = (href: string, baseUrl: string) => {
  if (!href) {
    return href
  }
  if (href.startsWith('data:')) {
    return href
  }
  try {
    return new URL(href, baseUrl).toString()
  } catch {
    const parsed = parseUrl(baseUrl)
    if (href.startsWith('http')) {
      return href
    }
    if (href.startsWith('//')) {
      return (parsed.protocol ?? 'https:') + href
    }
    if (href.startsWith('/')) {
      return (parsed.protocol ?? 'https:') + '//' + parsed.host + href
    }
    return href
  }
}

export function assert(
  condition: any,
  message?: string,
  option?: any,
): asserts condition {
  if (condition) {
    return
  }
  if (!message && !option) {
    throw new Error(`AssertionError`)
  }
  if (!option) {
    throw new Error(`AssertionError: ${message}`)
  }

  if (option) {
    throw new AssertionError({ message, ...option })
  }
}

class AssertionError extends Error {
  constructor(args, ...params) {
    // Pass remaining arguments (including vendor specific ones) to parent constructor
    super(...params)

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AssertionError)
    }
    Object.assign(this, args)
  }
}
