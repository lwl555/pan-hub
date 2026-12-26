// 网盘拉新推荐知识：2026-12-26 核对的公开规则与服务商公示信息
// 单价/结算以签约服务商后台及最新公告为准，不承诺收益。

export interface GuideTableRow {
  pan: string;
  nu: string;
  save: string;
  vip: string;
  settle: string;
  entry: string;
  note: string;
  source: { label: string; url: string }[];
}

export const GUIDE_CHECKED_AT = '2026-12-26';

export const GUIDE_INTRO = [
  {
    title: '钱从哪来：三类收益',
    text: '拉新（新设备+新账号注册并完成有效转存，按单给钱）、转存促活（老用户当日首次转存，按次给钱）、会员分成（用户通过你的链路开通会员，按比例长期或限时分成）。浏览量、保存量、下载量都不等于有效订单。',
  },
  {
    title: '入口在哪：多数不直招个人',
    text: '夸克、百度、UC、迅雷基本不向个人开放官方推广入口，要把预算交给一级服务商（任推邦、蜂小推、快快推管家、右豹等），由服务商招募推广员。个人能官方直连的是 115 推广联盟、123 云盘推广分佣、阿里云云大使（企业版/云产品，不是个人盘 CPA）。',
  },
  {
    title: '归因链路：先绑定，再分享',
    text: '服务商注册实名 → 在项目页生成服务商绑定链接 → 必须用对应网盘 App 打开完成渠道绑定 → 复制网盘 UID 并截图 → 提交申请推广并等审核 → 通过后分享带追踪参数的专属链接或口令。没绑定就分享出去的链接不产生归因数据。',
  },
];

export const GUIDE_TABLE: GuideTableRow[] = [
  {
    pan: '夸克网盘',
    nu: '移动 ¥10 / PC ¥3',
    save: '移动 ¥0.47 / PC ¥0.22',
    vip: '30%',
    settle: '出数据当天结算（日结），1~3 天到账',
    entry: '一级服务商（渠道绑定）',
    note: '2026-09-01 起执行现行价；要求手机号注册，第三方登录 24 小时内绑手机号也算；会员分成要求转存后 24 小时内开通且未转存他人资源。适合想日结的人。',
    source: [
      { label: '快快推管家价格对比（11-26 更新）', url: 'https://www.kktui.com/pricing' },
      { label: '右豹夸克项目页（12-04 核对）', url: 'https://www.feige177.com/projects/quark-netdisk' },
    ],
  },
  {
    pan: '百度网盘',
    nu: '移动 ¥12 / PC ¥3',
    save: '移动 ¥0.45 / PC ¥0.22',
    vip: '新客 20% / 老客 10%',
    settle: 'T+2 出数据、周四结算',
    entry: '一级服务商（任推邦等）',
    note: '有效口径严：新设备+新账号点链接注册+5 分钟内完成转存；只认真实自然流量，禁任务量/激励量/线下地推量；分享方式尽量一致并留截图。不同服务商报价有差异，核对是否长期价。',
    source: [
      { label: '快快推管家价格对比', url: 'https://www.kktui.com/pricing' },
      { label: '百度网盘项目规则整理', url: 'https://news.html5.qq.com/article?docId=2363615615822901570' },
    ],
  },
  {
    pan: 'UC 网盘',
    nu: '基础 ¥9；阶梯 ¥14 / ¥16（限时活动）',
    save: '移动 ¥0.7~0.9 / PC ¥0.1',
    vip: '35%',
    settle: 'T+2 出数据、周四结算',
    entry: '一级服务商（无个人官方入口）',
    note: '阶梯按「单日单账号」有效单量：<20 单 ¥9、20~33 单 ¥14、>33 单 ¥16；分散多账号都会卡在 ¥9 基础档。蜂小推 12-17 显示元旦激励最高 ¥18，属于限时活动，活动结束会回落，签约前务必问截止日。',
    source: [
      { label: '蜂小推项目页（12-17 数据）', url: 'https://app.fengxiaotui.com/#/' },
      { label: '快快推管家常见问题（活动价说明）', url: 'https://kktui.com/faq' },
      { label: '任推邦阶梯规则说明', url: 'https://e318.com/172004.html' },
    ],
  },
  {
    pan: '迅雷网盘',
    nu: '按每日评级 LV1~LV7：¥6 / 7 / 8 / 9 / 10 / 12 / 15',
    save: '促活 ¥0.5~1（新号 D 级约 ¥0.6）',
    vip: '40%',
    settle: 'T+2 更新数据，次周打款',
    entry: '迅雷推广联盟 / 一级服务商',
    note: '等级每天按前一日拉新数量与用户质量（会员付费率、次日活跃、在线时长）动态重算，不是固定单价。开通推广权益赠 1 个月会员 + 10TB 扩容；头部补贴另有拉新 +1 元、税率全免等。',
    source: [
      { label: '迅雷推广中心等级规则', url: 'https://my.feishu.cn/docx/RFh2dxNiioZcSixypuAc4GsenAe' },
      { label: '快快推管家价格对比', url: 'https://www.kktui.com/pricing' },
    ],
  },
  {
    pan: '115 网盘',
    nu: '无 CPA 拉新（销售分成制）',
    save: '—',
    vip: '月销阶梯 5%~30%',
    settle: '每日 0 点结前一日，每周可提取一次',
    entry: '官方直连 union.115.com',
    note: '个人可直接注册，不必绕服务商。按当月销售额超额累进：低于 ¥1,500 奖励 0%（改赠空间），¥1,500~5,000 为 5%，最高 ¥300,000 以上 30%。推广链接生成后 5 天内有效，老乡须在有效期内购买。',
    source: [{ label: '115 推广联盟官方帮助', url: 'https://union.115.com/?ac=help&i=7' }],
  },
  {
    pan: '123 云盘',
    nu: '1000 积分/人（可换会员）',
    save: '≥100MB 转存最高 ¥2.75/人',
    vip: '会员/套餐 30%，流量/容量包 10%',
    settle: '满 ¥10 可提，每周二、周五处理',
    entry: '官方直连，无需报名',
    note: '在 123 云盘内直接分享文件链接即参与。拉新认定：新用户 30 天内下载使用客户端，或已注册用户 24 小时内通过你的链接转存；绑定后 90 天内购买分佣；下载付费分佣 10% 且无需绑定。同 IP/同设备、海外 IP 不计入。',
    source: [{ label: '123 云盘官方推广分佣规则', url: 'https://www.123684.com/PromotionCommissionRules' }],
  },
  {
    pan: '阿里云盘',
    nu: '个人版无 CPA 拉新',
    save: '—',
    vip: '新客首购最高返佣 45%',
    settle: '首购后 30 天内可提现',
    entry: '阿里云云大使 dashi.aliyun.com',
    note: '推广对象是阿里云盘企业版与阿里云产品，不是个人版网盘拉新。新用户关联期 90 天，关联期内首购及后续新购/升级/续费按等级返佣 25%~45%；另有企业网盘邀请实物礼品档（活动至 2027-04-01）。别把它和夸克/百度放在同一张 CPA 表里比。',
    source: [
      { label: '阿里云云大使官方 FAQ', url: 'https://dashi.aliyun.com/#J_FAQ' },
      { label: '云存储征集令活动规则', url: 'https://dashi.aliyun.com/activity/cde%20' },
    ],
  },
  {
    pan: '其他补充',
    nu: '移动云盘 ~¥5.5 / QQ 浏览器云盘 ¥5（测试期）/ 悟空网盘 ¥8',
    save: '以服务商后台为准',
    vip: '以服务商后台为准',
    settle: '以服务商后台为准',
    entry: '一级服务商',
    note: '新项目变动快，只作补充参考。选项目时优先看数据透明度、是否扣量、结算稳定性，而不是只看单价最高的截图。',
    source: [{ label: '蜂小推项目页', url: 'https://app.fengxiaotui.com/#/' }],
  },
];

export const GUIDE_SERVICES = [
  { name: '任推邦', desc: '聚名科技集团，一级服务商；UC 代理编码 1002', url: 'https://gw.bd.cn/' },
  { name: '蜂小推', desc: '合肥蜂推网络，UC / 夸克合作一级服务商', url: 'https://app.fengxiaotui.com/#/' },
  { name: '快快推管家', desc: '茂名龙腾网络，公示四大网盘收益对比', url: 'https://www.kktui.com/pricing' },
  { name: '右豹', desc: '夸克渠道 1008 报备，出单当日结算', url: 'https://www.feige177.com/projects/quark-netdisk' },
  { name: '115 推广联盟', desc: '官方直连销售分成', url: 'https://union.115.com/' },
  { name: '123 云盘分佣', desc: '官方直连，无需报名', url: 'https://www.123684.com/PromotionCommissionRules' },
  { name: '阿里云云大使', desc: '官方直连，企业版/云产品返佣', url: 'https://dashi.aliyun.com/' },
];

export const GUIDE_RULES = [
  {
    title: '版权是第一条红线（2026 明显收紧）',
    text: '「剑网 2026」专项行动明确把网盘/社交平台传播售卖盗版影视、直播引流盗版列为重点整治；2026-11-24 通过的《网络视听领域版权保护行业自律公约》确立「先授权、后使用，先合规、后传播」，要求平台不对盗版引流奖励或支持。影视剧、付费课程、正版电子书、商业字体素材不要碰；优先分享自己创作或整理的学习资料、办公模板、公开数据合集。',
    source: [
      { label: '国家广电总局：自律公约全文', url: 'https://www.nrta.gov.cn/col/col114/art/2026/art_926fff0003144e06a7d5c4e151558887.html' },
      { label: '「剑网 2026」专项行动公告', url: 'https://www.thepaper.cn/newsdetail_forward_33996379' },
    ],
  },
  {
    title: '反作弊与无效单',
    text: '严禁机刷、脚本批量注册、外挂、秒注册秒注销、任务平台/悬赏平台/激励下载、线下放单、网盘内三方引流。同一设备只算一次 NU，注销重注册不算新用户；海外 IP、同 IP/同设备注册在 123 云盘等平台明确不计入。违规通常清空收益并永久封禁权限。',
    source: [{ label: '快快推管家合规 FAQ', url: 'https://kktui.com/faq' }],
  },
  {
    title: '服务商与结算风险',
    text: '服务商分「一级服务商」（直接对接官方）和「二级机构」，能选一级就别对接二级；一个网盘账号通常只能绑一个渠道，绑定务必用网盘 App 打开。服务商自身也可能因税务、作弊流量等问题收不到官方结算，先小额试结算再放量。',
    source: [{ label: 'UC 网盘授权与服务商层级说明', url: 'https://www.bilibili.com/read/cv53894118' }],
  },
  {
    title: '宣传话术与收益预期',
    text: '服务商合规页普遍写明「平台不承诺收益水平」，别用「稳赚」「躺赚」「日入千元」做预期或对外宣传；价格以签约服务商后台与最新公告为准，活动价随时可能结束。',
    source: [{ label: '快快推管家常见问题', url: 'https://kktui.com/faq' }],
  },
];

export const GUIDE_PICKS = [
  { scene: '想日结、起步稳', pick: '夸克网盘', why: '出数据当天结算，移动拉新 ¥10 + 转存 ¥0.47 + 会员 30%，政策 2026-09 起稳定执行' },
  { scene: '自然搜索流量、用户基数大', pick: '百度网盘', why: '移动端拉新 ¥12，T+2 周四结；但有效口径严、只认真实自然流量' },
  { scene: '单账号能冲量', pick: 'UC 网盘', why: '阶梯价按单日单账号走，>33 单可到 ¥16（活动期），会员分成 35%；活动价需核对截止日' },
  { scene: '内容质量高、用户付费率好', pick: '迅雷网盘', why: '等级随用户质量每日重算，最高 LV7 ¥15，会员返佣 40%' },
  { scene: '不想过服务商 / 卖自有产品', pick: '123 云盘 / 115 / 阿里云大使', why: '三家都有官方直连入口，分别适合分享分佣、销售分成、企业版返佣' },
];
