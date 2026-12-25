export type SourceKey = 'quanpan' | 'mipan' | 'esoua' | 'cili';

export interface RevealParams {
  id: string;
  pos: number;
  tpos: number;
  kw: string;
}

export interface ResultItem {
  source: SourceKey;
  sourceName: string;
  kind: 'pan' | 'knowledge';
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
  reveal?: RevealParams;
  alsoIn?: SourceKey[];
  dupCount?: number;
}

export interface ChannelResult {
  source: SourceKey;
  name: string;
  site: string;
  kind: 'pan' | 'knowledge';
  status: 'ok' | 'error';
  total: number;
  count: number;
  elapsed_ms: number;
  error: string | null;
  items: ResultItem[];
}

export interface AggregateResponse {
  q: string;
  page: number;
  time: string;
  channels: ChannelResult[];
  merged: ResultItem[];
  summary: {
    total: number;
    mergedTotal: number;
    okChannels: number;
    channelTotal: number;
    elapsed_ms: number;
  };
  error?: string;
}

export interface HomeHot { word: string; rank: number; source: string }
export interface HomeLatest { title: string; url: string; disk: string; category: string; source: string }
export interface HomeTrend {
  title: string;
  url: string | null;
  disk: string;
  date: string;
  hotWord: string;
  revealable: boolean;
  reveal?: RevealParams;
}
export interface HomeResponse {
  hotWords: HomeHot[];
  trending: HomeTrend[];
  latest: HomeLatest[];
  hot_updated_at: string;
  fetched_at: string;
  sources: { mipan: string; esoua: string; quanpan: string };
}

export const SOURCES: { key: SourceKey; name: string; site: string; desc: string; kind: 'pan' | 'knowledge' }[] = [
  { key: 'quanpan', name: '全盘搜索', site: 'https://quanpan.xyz/', desc: '多网盘聚合索引', kind: 'pan' },
  { key: 'mipan', name: '觅盘', site: 'https://www.mipan.so/', desc: '全盘检索 · 按需取链', kind: 'pan' },
  { key: 'esoua', name: '爱搜', site: 'https://www.esoua.com/', desc: '网盘资源详情页', kind: 'pan' },
  { key: 'cili', name: '磁力科普站', site: 'https://cilisousuov.com.cn/', desc: '站内科普词条检索（无网盘链接）', kind: 'knowledge' },
];

export const SOURCE_COLORS: Record<SourceKey, string> = {
  quanpan: 'border-blue-200 bg-blue-50 text-blue-700',
  mipan: 'border-slate-300 bg-slate-100 text-slate-700',
  esoua: 'border-sky-200 bg-sky-50 text-sky-700',
  cili: 'border-amber-200 bg-amber-50 text-amber-800',
};
