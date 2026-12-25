// pan-aggregate: 四路网盘/磁力检索聚合代理
// 通道：quanpan.xyz(全盘搜索) / mipan.so(觅盘) / esoua.com(爱搜) / cilisousuov.com.cn(磁力科普站)
// 部署于已有共享 Supabase 项目，不新建项目。

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

const SOURCE_META: Record<string, { name: string; site: string; kind: string }> = {
  quanpan: { name: "全盘搜索", site: "https://quanpan.xyz/", kind: "pan" },
  mipan: { name: "觅盘", site: "https://www.mipan.so/", kind: "pan" },
  esoua: { name: "爱搜", site: "https://www.esoua.com/", kind: "pan" },
  cili: { name: "磁力科普站", site: "https://cilisousuov.com.cn/", kind: "knowledge" },
};

const DISK_NAMES: Record<string, string> = {
  baidu: "百度网盘",
  aliyun: "阿里云盘",
  aliyundrive: "阿里云盘",
  quark: "夸克网盘",
  xunlei: "迅雷网盘",
  uc: "UC网盘",
  "115": "115网盘",
  "123": "123云盘",
  tianyi: "天翼云盘",
  guangya: "光影云盘",
  magnet: "磁力链接",
  ed2k: "电驴链接",
  lzy: "蓝奏云",
  bdy: "百度网盘",
  aly: "阿里云盘",
  "BDY": "百度网盘",
  "QUARK": "夸克网盘",
  "ALY": "阿里云盘",
  "XUNLEI": "迅雷网盘",
  "UC": "UC网盘",
  "MAGNET": "磁力链接",
  "ED2K": "电驴链接",
};

interface Item {
  source: string;
  sourceName: string;
  kind: string;
  title: string;
  url: string | null;
  detailUrl: string | null;
  disk: string;
  diskName: string;
  password: string;
  date: string;
  note: string;
  user: string;
  revealable: boolean;
  reveal?: { id: string; pos: number; tpos: number; kw: string };
  alsoIn?: string[];
  dupCount?: number;
}

interface ChannelResult {
  source: string;
  name: string;
  site: string;
  kind: string;
  status: "ok" | "error";
  total: number;
  count: number;
  elapsed_ms: number;
  error: string | null;
  items: Item[];
}

// ---------- 通用工具 ----------
function diskName(d: string): string {
  const k = (d || "").trim();
  return DISK_NAMES[k] || DISK_NAMES[k.toUpperCase()] || k || "网盘";
}

function stripTags(s: string): string {
  return (s || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchT(url: string, init: RequestInit = {}, ms = 14000): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  const headers: Record<string, string> = { "User-Agent": UA, ...(init.headers as Record<string, string> || {}) };
  try {
    return await fetch(url, { ...init, headers, signal: ctl.signal, redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

function makeItem(p: Partial<Item> & { source: string; title: string }): Item {
  const meta = SOURCE_META[p.source] || { name: p.source, site: "", kind: "pan" };
  return {
    source: p.source,
    sourceName: meta.name,
    kind: meta.kind,
    title: p.title,
    url: p.url || null,
    detailUrl: p.detailUrl || null,
    disk: p.disk || "",
    diskName: p.disk ? diskName(p.disk) : "",
    password: p.password || "",
    date: p.date || "",
    note: p.note || "",
    user: p.user || "",
    revealable: !!p.revealable,
    reveal: p.reveal,
  };
}

// ---------- 纯 JS SHA-256（用于觅盘 PoW） ----------
const POW_K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const POW_W = new Int32Array(64);

function powSha(b: Uint8Array, len: number): Int32Array {
  const bl = ((len + 72) >> 6) << 6;
  let i: number, j: number;
  const w = POW_W, K = POW_K;
  b[len] = 0x80;
  for (i = len + 1; i < bl - 4; i++) b[i] = 0;
  const bits = len * 8;
  b[bl - 4] = bits >>> 24;
  b[bl - 3] = (bits >>> 16) & 255;
  b[bl - 2] = (bits >>> 8) & 255;
  b[bl - 1] = bits & 255;
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  for (let o = 0; o < bl; o += 64) {
    for (i = 0; i < 16; i++) {
      j = o + i * 4;
      w[i] = (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3];
    }
    for (i = 16; i < 64; i++) {
      const x = w[i - 15], y = w[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return new Int32Array([h0, h1, h2, h3, h4, h5, h6, h7]);
}

function powFrag(js: string): (x: number) => number {
  const SH = "(?:[1-9]|[12][0-9]|3[01])";
  const re = new RegExp(
    "^var x=arguments\\[0\\]>>>0;((?:" +
      "x=\\(x[\\^+]0x[0-9a-f]{8}\\)>>>0;|" +
      "x=Math\\.imul\\(x,0x[0-9a-f]{8}\\)>>>0;|" +
      "x=\\(\\(x<<" + SH + "\\)\\|\\(x>>>" + SH + "\\)\\)>>>0;|" +
      "x=\\(x\\^\\(x>>>" + SH + "\\)\\)>>>0;" +
      "){10,14})return x>>>0;$"
  );
  const m = re.exec(js || "");
  if (!m) throw new Error("觅盘 PoW 脚本格式不受支持");
  const ops = m[1].match(/x=[^;]+;/g) || [];
  return (x0: number) => {
    let x = x0 >>> 0;
    for (const op of ops) {
      const s = op.slice(2, -1).replace(/>>>0$/, "");
      let m2: RegExpExecArray | null;
      if ((m2 = /^\(x([\^+])0x([0-9a-f]{8})\)$/.exec(s))) {
        const v = parseInt(m2[2], 16);
        x = (m2[1] === "^" ? (x ^ v) : (x + v)) >>> 0;
      } else if ((m2 = /^Math\.imul\(x,0x([0-9a-f]{8})\)$/.exec(s))) {
        x = Math.imul(x, parseInt(m2[1], 16)) >>> 0;
      } else if ((m2 = /^\(\(x<<(\d+)\)\|\(x>>>(\d+)\)\)$/.exec(s))) {
        x = ((x << +m2[1]) | (x >>> +m2[2])) >>> 0;
      } else if ((m2 = /^\(x\^\(x>>>(\d+)\)\)$/.exec(s))) {
        x = (x ^ (x >>> +m2[1])) >>> 0;
      } else {
        throw new Error("觅盘 PoW 算子不受支持: " + s);
      }
    }
    return x >>> 0;
  };
}

function solvePow(c: string, d: number, js: string): { n: string; a: string; t: number } {
  const t0 = Date.now();
  const fn = powFrag(js);
  const base = c + ":";
  const b = new Uint8Array(base.length + 16 + 72);
  for (let i = 0; i < base.length; i++) b[i] = base.charCodeAt(i) & 255;
  let n = 0;
  while (n < 4000000) {
    const s = String(n);
    for (let i = 0; i < s.length; i++) b[base.length + i] = s.charCodeAt(i);
    const H = powSha(b, base.length + s.length);
    if ((H[0] >>> (32 - d)) === 0) {
      return { n: String(n), a: String(fn(H[1] >>> 0) >>> 0), t: Date.now() - t0 };
    }
    n++;
  }
  throw new Error("觅盘 PoW 求解超时");
}

// ---------- 各通道 token 缓存 ----------
let qpToken: { token: string; exp: number } | null = null;
let mpToken: { token: string; exp: number } | null = null;

const BROWSER_HEADERS: Record<string, string> = {
  Accept: "application/json, text/plain, */*",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  Referer: "https://quanpan.xyz/",
  Origin: "https://quanpan.xyz",
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-origin",
};

async function getQuanpanToken(force = false): Promise<string> {
  if (!force && qpToken && qpToken.exp > Date.now() + 30000) return qpToken.token;
  const r = await fetchT("https://quanpan.xyz/api/auth/token", { headers: BROWSER_HEADERS }, 10000);
  if (!r.ok) throw new Error(r.status === 403 ? "上游限流或拦截（403），可稍后单点重试" : "全盘搜索取票失败 HTTP " + r.status);
  const j = await r.json();
  const token = j?.data?.token;
  if (!token) throw new Error("全盘搜索未返回 token");
  qpToken = { token, exp: Date.now() + (j?.data?.ttl_ms || 900000) };
  return token;
}

async function getMipanToken(force = false): Promise<string> {
  if (!force && mpToken && mpToken.exp > Date.now() + 30000) return mpToken.token;
  const r = await fetchT("https://www.mipan.so/api/v2/token?c=1", {}, 12000);
  if (!r.ok) throw new Error("觅盘取票失败 HTTP " + r.status);
  const j = await r.json();
  if (j?.token) {
    mpToken = { token: j.token, exp: Date.now() + (Number(j.ttl) || 86400) * 1000 };
    return j.token;
  }
  if (!j?.pow) throw new Error("觅盘未返回 PoW 挑战");
  const { c, d, js } = j.pow;
  const sol = solvePow(c, Number(d), js);
  const r2 = await fetchT("https://www.mipan.so/api/v2/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ c, ...sol }),
  }, 12000);
  if (!r2.ok) throw new Error("觅盘校验失败 HTTP " + r2.status);
  const j2 = await r2.json();
  if (!j2?.token) throw new Error("觅盘校验未返回 token");
  mpToken = { token: j2.token, exp: Date.now() + (Number(j2.ttl) || 86400) * 1000 };
  return j2.token;
}

// ---------- 通道 1：全盘搜索 quanpan.xyz ----------
async function searchQuanpan(q: string, limit: number): Promise<{ items: Item[]; total: number }> {
  let token = await getQuanpanToken();
  const body = JSON.stringify({ kw: q, res: "merge", src: "all" });
  let r = await fetchT("https://quanpan.xyz/api/search", {
    method: "POST",
    headers: { ...BROWSER_HEADERS, "Content-Type": "application/json", "X-QP-K": token },
    body,
  }, 15000);
  if (r.status === 403) {
    token = await getQuanpanToken(true);
    r = await fetchT("https://quanpan.xyz/api/search", {
      method: "POST",
      headers: { ...BROWSER_HEADERS, "Content-Type": "application/json", "X-QP-K": token },
      body,
    }, 15000);
  }
  if (!r.ok) throw new Error("全盘搜索 HTTP " + r.status);
  const j = await r.json();
  const data = j?.data || j || {};
  const groups: Record<string, any[]> = data.merged_by_type || {};
  const items: Item[] = [];
  for (const [disk, list] of Object.entries(groups)) {
    if (!Array.isArray(list)) continue;
    for (const it of list) {
      let pwd = it.password || it.pwd || "";
      let url: string = it.url || "";
      if (!pwd && url) {
        const mut = url.match(/[?&](?:pwd|password)=([a-zA-Z0-9]+)/);
        if (mut) pwd = mut[1];
      }
      items.push(makeItem({
        source: "quanpan",
        title: stripTags(it.note || it.title || url),
        url,
        detailUrl: null,
        disk,
        password: pwd,
        date: (it.datetime || it.date || "").slice(0, 19).replace("T", " "),
        note: "",
      }));
      if (items.length >= limit) break;
    }
    if (items.length >= limit) break;
  }
  return { items, total: Number(data.total) || items.length };
}

// ---------- 通道 2：觅盘 mipan.so ----------
async function searchMipan(q: string, page: number, limit: number): Promise<{ items: Item[]; total: number }> {
  let token = await getMipanToken();
  const body = JSON.stringify({ kw: q, page, sort: "", alive: false });
  const send = async (tok: string) =>
    fetchT("https://www.mipan.so/api/v2/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Mipan-Token": tok },
      body,
    }, 15000);
  let r = await send(token);
  if (r.status === 403) {
    token = await getMipanToken(true);
    r = await send(token);
  }
  if (!r.ok) throw new Error("觅盘 HTTP " + r.status);
  const j = await r.json();
  if (j?.error) throw new Error("觅盘返回：" + j.error);
  const data = j?.data || {};
  const perDisk: Record<string, number> = {};
  const items: Item[] = [];
  (data.items || []).slice(0, limit).forEach((it: any, i: number) => {
    const disk = it.disk || "";
    perDisk[disk] = (perDisk[disk] || 0) + 1;
    const pos = (page - 1) * 20 + i + 1;
    items.push(makeItem({
      source: "mipan",
      title: stripTags(it.title || ""),
      url: it.id ? `https://www.mipan.so/go/${encodeURIComponent(it.id)}?p=${pos}&tp=${perDisk[disk]}` : null,
      detailUrl: `https://www.mipan.so/?q=${encodeURIComponent(q)}`,
      disk,
      date: it.date || "",
      note: it.has_pwd ? "含提取码（点「取直链」获取）" : "",
      revealable: !!it.id,
      reveal: it.id ? { id: it.id, pos, tpos: perDisk[disk], kw: q } : undefined,
    }));
  });
  return { items, total: Number(data.total) || items.length };
}

// ---------- 通道 3：爱搜 esoua.com（SSR 页面解析） ----------
async function searchEsoua(q: string, page: number, limit: number): Promise<{ items: Item[]; total: number }> {
  const url = `https://www.esoua.com/search?q=${encodeURIComponent(q)}${page > 1 ? "&page=" + page : ""}`;
  const r = await fetchT(url, { headers: { Accept: "text/html,application/xhtml+xml" } }, 15000);
  if (!r.ok) throw new Error("爱搜 HTTP " + r.status);
  const html = await r.text();
  const blocks = html.match(/<article class="search-item">[\s\S]*?<\/article>/g) || [];
  const items: Item[] = [];
  for (const blk of blocks) {
    const logo = blk.match(/class="search-item-logo"[^>]*title="([^"]*)"/);
    const a = blk.match(/class="search-item-title"\s+href="([^"]*)"[^>]*title="([^"]*)"/);
    const info = blk.match(/class="search-item-info">([\s\S]*?)<\/div>/);
    const metas = [...blk.matchAll(/class="search-item-meta[^"]*">([\s\S]*?)<\/span>/g)].map((m) => stripTags(m[1]));
    const date = metas.find((m) => /^\d{4}-\d{2}-\d{2}/.test(m)) || "";
    const user = (blk.match(/class="search-item-user"[^>]*>[\s\S]*?title="[^"]*">([^<]*)<\/a>/) || [])[1] || "";
    const href = a ? a[1] : "";
    const title = a ? stripTags(a[2]) : "";
    if (!title) continue;
    items.push(makeItem({
      source: "esoua",
      title,
      url: href ? `https://www.esoua.com${href}` : null,
      detailUrl: href ? `https://www.esoua.com${href}` : null,
      disk: logo ? logo[1] : metas[0] || "",
      date,
      note: info ? stripTags(info[1]).slice(0, 240) : "",
      user,
    }));
    if (items.length >= limit) break;
  }
  return { items, total: items.length };
}

// ---------- 通道 4：磁力科普站 cilisousuov.com.cn（站内科普全文检索） ----------
interface CiliEntry { title: string; text: string; anchor: string; section: string }
let ciliCache: { entries: CiliEntry[]; exp: number } | null = null;

async function loadCiliEntries(): Promise<CiliEntry[]> {
  if (ciliCache && ciliCache.exp > Date.now()) return ciliCache.entries;
  const r = await fetchT("https://cilisousuov.com.cn/", { headers: { Accept: "text/html" } }, 12000);
  if (!r.ok) throw new Error("磁力科普站 HTTP " + r.status);
  const html = await r.text();
  const entries: CiliEntry[] = [];
  // 按 section 的 id 与 h2 归段，再抓 h3 + 后续正文
  const sections = html.split(/(?=<section[^>]*id=")/);
  for (const sec of sections) {
    const idM = sec.match(/^<section[^>]*id="([^"]+)"/);
    const anchor = idM ? idM[1] : "concepts";
    const h2 = (sec.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || "";
    const section = stripTags(h2).slice(0, 30);
    const parts = sec.split(/(?=<h3[^>]*>)/);
    for (const part of parts.slice(1)) {
      const h3 = part.match(/^<h3[^>]*>([\s\S]*?)<\/h3>/);
      if (!h3) continue;
      const title = stripTags(h3[1]);
      const rest = part.slice(h3[0].length).split(/<h[234][^>]*>/)[0];
      const text = stripTags(rest).slice(0, 500);
      if (title) entries.push({ title, text, anchor, section });
    }
  }
  ciliCache = { entries, exp: Date.now() + 600000 };
  return entries;
}

async function searchCili(q: string, limit: number): Promise<{ items: Item[]; total: number }> {
  const entries = await loadCiliEntries();
  const terms = q.toLowerCase().split(/[\s,，、/]+/).filter((t) => t.length >= 1);
  const scored = entries
    .map((e) => {
      const hay = (e.title + " " + e.text + " " + e.section).toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (e.title.toLowerCase().includes(t)) score += 5;
        if (hay.includes(t)) score += 1;
      }
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  const items = scored.map(({ e }) => makeItem({
    source: "cili",
    title: e.title,
    url: `https://cilisousuov.com.cn/#${e.anchor}`,
    detailUrl: `https://cilisousuov.com.cn/#${e.anchor}`,
    disk: "",
    note: `[${e.section}] ${e.text.slice(0, 180)}`,
  }));
  return { items, total: scored.length };
}

// ---------- 首页实时数据：真实热搜词 + 最新入库 ----------
interface HomeHot { word: string; rank: number; source: string }
interface HomeLatest { title: string; url: string; disk: string; category: string; source: string }
interface HomeTrend { title: string; url: string | null; disk: string; date: string; hotWord: string; revealable: boolean; reveal?: Item["reveal"] }
let homeCache: { data: unknown; exp: number } | null = null;

async function loadHome(): Promise<{
  hotWords: HomeHot[];
  trending: HomeTrend[];
  latest: HomeLatest[];
  hot_updated_at: string;
  fetched_at: string;
  sources: { mipan: string; esoua: string; quanpan: string };
}> {
  const status = { mipan: "ok", esoua: "ok", quanpan: "ok" };
  const [mp, es, qp] = await Promise.allSettled([
    fetchT("https://www.mipan.so/hot.json", { headers: { Accept: "application/json" } }, 10000)
      .then(async (r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
    fetchT("https://www.esoua.com/", { headers: { Accept: "text/html" } }, 12000)
      .then(async (r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }),
    fetchT("https://quanpan.xyz/api/hot-realtime", { headers: BROWSER_HEADERS }, 8000)
      .then(async (r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }),
  ]);

  const hotWords: HomeHot[] = [];
  if (mp.status === "fulfilled") {
    const words = Array.isArray(mp.value?.words) ? mp.value.words : [];
    words.forEach((w: unknown, i: number) => {
      const word = String(w || "").trim();
      if (word) hotWords.push({ word, rank: hotWords.length + 1, source: "觅盘实时热搜" });
    });
  } else status.mipan = mp.reason instanceof Error ? mp.reason.message : "unavailable";

  if (qp.status === "fulfilled") {
    const list = qp.value?.data?.list || [];
    for (const it of list) {
      const word = String(it?.word || it?.kw || it?.title || "").trim();
      if (word && !hotWords.some((h) => h.word === word)) {
        hotWords.push({ word, rank: hotWords.length + 1, source: "全盘热搜榜" });
      }
      if (hotWords.length >= 20) break;
    }
  } else status.quanpan = qp.reason instanceof Error ? qp.reason.message : "unavailable";

  const latest: HomeLatest[] = [];
  if (es.status === "fulfilled") {
    const html = String(es.value || "");
    const cards = html.match(/<div class="list-card">[\s\S]*?<\/div>\s*<\/div>/g) || [];
    for (const card of cards) {
      const cat = stripTags((card.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || "");
      const links = [...card.matchAll(/<li class="list-item">\s*<a title="([^"]*)" href="(\/doc\/[^"]+)"/g)];
      for (const m of links) {
        const title = stripTags(m[1]);
        const disk = (title.match(/^\[([^\]]+)\]/) || [])[1] || "";
        latest.push({
          title: title.replace(/^\[[^\]]+\]\s*/, ""),
          url: "https://www.esoua.com" + m[2],
          disk,
          category: cat,
          source: "爱搜最新入库",
        });
      }
    }
    // 兜底：按全局 li 解析
    if (!latest.length) {
      for (const m of html.matchAll(/<li class="list-item">\s*<a title="([^"]*)" href="(\/doc\/[^"]+)"/g).slice(0, 20)) {
        const title = stripTags(m[1]);
        latest.push({ title, url: "https://www.esoua.com" + m[2], disk: (title.match(/^\[([^\]]+)\]/) || [])[1] || "", category: "", source: "爱搜最新入库" });
      }
    }
  } else status.esoua = es.reason instanceof Error ? es.reason.message : "unavailable";

  const hotWordsFinal = hotWords.slice(0, 20);
  const hotUpdated = mp.status === "fulfilled" ? String(mp.value?.generated_at || "") : "";

  // 按前 3 个真实热搜词实时拉取资源，展示「别人正在搜什么、搜到了什么」
  const trending: HomeTrend[] = [];
  for (const hw of hotWordsFinal.slice(0, 3)) {
    try {
      const out = await searchMipan(hw.word, 1, 6);
      for (const it of out.items) {
        trending.push({
          title: it.title,
          url: it.url,
          disk: it.diskName,
          date: it.date,
          hotWord: hw.word,
          revealable: it.revealable,
          reveal: it.reveal,
        });
      }
    } catch { /* 单个词失败不影响首页 */ }
  }

  return {
    hotWords: hotWordsFinal,
    trending: trending.slice(0, 18),
    latest: latest.slice(0, 24),
    hot_updated_at: hotUpdated,
    fetched_at: new Date().toISOString(),
    sources: status,
  };
}

// ---------- 合并去重 ----------
function normKey(it: Item): string {
  const t = it.title.toLowerCase().replace(/[\s\[\]【】()（）《》_.\-:,，、|/\\]+/g, "").slice(0, 70);
  let u = (it.url || "").toLowerCase().replace(/[?&](pwd|password)=[^&]*/g, "").replace(/#.*$/, "").replace(/\/+$/, "");
  if (it.source === "mipan" && it.reveal) u = "";
  return u && u.length > 12 ? "u:" + u : "t:" + it.disk.toLowerCase() + ":" + t;
}

function mergeItems(channels: ChannelResult[]): Item[] {
  const map = new Map<string, Item>();
  const priority = ["quanpan", "mipan", "esoua", "cili"];
  for (const src of priority) {
    const ch = channels.find((c) => c.source === src);
    if (!ch || ch.status !== "ok") continue;
    for (const it of ch.items) {
      const key = normKey(it);
      const exist = map.get(key);
      if (exist) {
        exist.alsoIn = exist.alsoIn || [];
        if (!exist.alsoIn.includes(it.source)) exist.alsoIn.push(it.source);
        exist.dupCount = (exist.dupCount || 1) + 1;
        if (!exist.password && it.password) exist.password = it.password;
        if (!exist.url && it.url) exist.url = it.url;
      } else {
        map.set(key, { ...it, alsoIn: [], dupCount: 1 });
      }
    }
  }
  return [...map.values()]
    .sort((a, b) => {
      const da = a.date || "", db = b.date || "";
      if (da !== db) return db.localeCompare(da);
      return (b.dupCount || 1) - (a.dupCount || 1);
    })
    .slice(0, 200);
}

// ---------- 主入口 ----------
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const action = url.searchParams.get("action") || "search";
  const sourcesParam = url.searchParams.get("sources") || "quanpan,mipan,esoua,cili";
  const selected = sourcesParam.split(",").map((s) => s.trim()).filter((s) => SOURCE_META[s]);
  const page = Math.max(1, Math.min(5, Number(url.searchParams.get("page")) || 1));
  const limit = Math.max(1, Math.min(60, Number(url.searchParams.get("limit")) || 30));

  try {
    // 首页实时热搜与最新入库（60 秒缓存，避免重复打上游）
    if (action === "home") {
      if (!homeCache || homeCache.exp < Date.now()) {
        homeCache = { data: await loadHome(), exp: Date.now() + 60000 };
      }
      return new Response(JSON.stringify(homeCache.data), { headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
    }

    // 觅盘按需取真实直链
    if (action === "reveal") {
      let body: any = {};
      try { body = await req.json(); } catch { /* ignore */ }
      const id = body.id || url.searchParams.get("id") || "";
      const pos = Number(body.pos || url.searchParams.get("pos") || 1);
      const tpos = Number(body.tpos || url.searchParams.get("tpos") || 1);
      const kw = body.kw || url.searchParams.get("kw") || q;
      if (!id) return new Response(JSON.stringify({ error: "缺少 id" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
      let token = await getMipanToken();
      const send = (tok: string) => fetchT("https://www.mipan.so/api/v2/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Mipan-Token": tok },
        body: JSON.stringify({ id, act: "copy", pos, tpos, kw }),
      }, 12000);
      let r = await send(token);
      if (r.status === 403) {
        token = await getMipanToken(true);
        r = await send(token);
      }
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j?.url) return new Response(JSON.stringify({ error: j?.error || "觅盘取链失败 HTTP " + r.status }), { status: 502, headers: { ...CORS, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ url: j.url, pwd: j.pwd || "" }), { headers: { ...CORS, "Content-Type": "application/json" } });
    }

    if (!q) return new Response(JSON.stringify({ error: "请输入搜索关键词" }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });

    const jobs: Record<string, (kw: string) => Promise<{ items: Item[]; total: number }>> = {
      quanpan: (kw) => searchQuanpan(kw, limit),
      mipan: (kw) => searchMipan(kw, page, limit),
      esoua: (kw) => searchEsoua(kw, page, limit),
      cili: (kw) => searchCili(kw, 12),
    };

    const results = await Promise.all(selected.map(async (src): Promise<ChannelResult> => {
      const meta = SOURCE_META[src];
      const t0 = Date.now();
      try {
        const out = await jobs[src](q);
        return {
          source: src, name: meta.name, site: meta.site, kind: meta.kind,
          status: "ok", total: out.total, count: out.items.length,
          elapsed_ms: Date.now() - t0, error: null, items: out.items,
        };
      } catch (e) {
        return {
          source: src, name: meta.name, site: meta.site, kind: meta.kind,
          status: "error", total: 0, count: 0,
          elapsed_ms: Date.now() - t0,
          error: e instanceof Error ? e.message : String(e),
          items: [],
        };
      }
    }));

    const merged = mergeItems(results);
    const payload = {
      q,
      page,
      time: new Date().toISOString(),
      channels: results,
      merged,
      summary: {
        total: results.reduce((s, c) => s + c.count, 0),
        mergedTotal: merged.length,
        okChannels: results.filter((c) => c.status === "ok").length,
        channelTotal: results.length,
        elapsed_ms: Math.max(...results.map((c) => c.elapsed_ms), 0),
      },
    };
    return new Response(JSON.stringify(payload), { headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }
});
