// ==UserScript==
// @name         线报屋 · 聚焦筛选
// @namespace    https://github.com/wfles/linebaowu-focus
// @version      2.3.1
// @description  为线报屋（hxm5.com）提供类别与持卡精准筛选、居中单栏降噪、弹框键盘速览、时间分组收藏与原生深色适配，只看真正用得上的线报。
// @author       wfles
// @license      MIT
// @homepageURL  https://github.com/wfles/linebaowu-focus
// @supportURL   https://github.com/wfles/linebaowu-focus/issues
// @match        https://hxm5.com/*
// @match        https://www.hxm5.com/*
// @match        http://hxm5.com/*
// @match        http://www.hxm5.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_addStyle
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @noframes
// @sandbox      raw
// @run-at       document-start
// ==/UserScript==

(() => {
    'use strict';

    const USEFUL = 'useful';
    const IRRELEVANT = 'irrelevant';
    const ALL = 'all';
    const CONFIRMED = 'confirmed';
    const NAMES = { [USEFUL]: '我的线报', [IRRELEVANT]: '已过滤', [CONFIRMED]: '已收藏' };
    const VIEW_PARAM = 'lbw_focus';
    const SETTINGS_PARAM = 'lbw_settings';
    const LAST_VIEW_KEY = 'focus:lastView';
    const CHANGE_KEY = 'focus:change';
    const REFRESH_MINUTES = 10;
    const FEEDBACK_LIMIT = 500;
    const POST_LINK = 'a[href*="/t/"], a[href^="t/"]';
    const DETAIL_PATH = /^\/t\/(\d+)\/?$/;
    const MANUAL_PREFIX = 'focus:manual:';
    const OPENED_PREFIX = 'focus:opened:';
    const SITE_SCRIPT = /https?:\/\/(?:www\.)?hxm5\.com\/ui\/hxm5\.js[?:]/;
    const AUTO_REFRESH_CALLBACK = /^\(\s*\)\s*=>\s*\{\s*[$\w]+\s*=\s*null\s*,\s*[$\w]+\(\s*!0\s*\)\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)\s*;?\s*\}$/;
    let usesFocusInterval = false;
    let pendingRefresh = null;

    function isFilteredHome() {
        return location.pathname === '/' && currentView() !== ALL;
    }

    function installRefreshInterval() {
        const page = unsafeWindow;
        const nativeSetTimeout = page.setTimeout;
        // The site clears and reschedules this timer itself on refresh, pause, and resume.
        // The refresh button calls the site's refresh function directly.
        page.setTimeout = function (callback, delay, ...args) {
            if (isFilteredHome() && typeof callback === 'function' &&
                AUTO_REFRESH_CALLBACK.test(Function.prototype.toString.call(callback)) &&
                SITE_SCRIPT.test(new Error().stack ?? '')) {
                usesFocusInterval = true;
                pendingRefresh = null;
                delay = REFRESH_MINUTES * 60 * 1000;
                page._APP?.pageProgress?.countdown?.(delay);
                const run = () => {
                    if (document.hidden) {
                        pendingRefresh = () => callback.apply(page, args);
                        return;
                    }
                    callback.apply(page, args);
                };
                return Reflect.apply(nativeSetTimeout, page, [run, delay]);
            }
            return Reflect.apply(nativeSetTimeout, page, [callback, delay, ...args]);
        };
    }

    const ICONS = {
        gear: '<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" stroke="currentColor" stroke-width="1.35"/><path d="M13.1 9.8a1.1 1.1 0 0 0 .22 1.2l.04.04a1.33 1.33 0 1 1-1.88 1.88l-.04-.04a1.1 1.1 0 0 0-1.2-.22 1.1 1.1 0 0 0-.67 1.01v.11a1.33 1.33 0 1 1-2.67 0v-.06a1.1 1.1 0 0 0-.72-1 1.1 1.1 0 0 0-1.2.22l-.04.04a1.33 1.33 0 1 1-1.88-1.88l.04-.04a1.1 1.1 0 0 0 .22-1.2 1.1 1.1 0 0 0-1.01-.67h-.11a1.33 1.33 0 1 1 0-2.67h.06a1.1 1.1 0 0 0 1-.72 1.1 1.1 0 0 0-.22-1.2l-.04-.04a1.33 1.33 0 1 1 1.88-1.88l.04.04a1.1 1.1 0 0 0 1.2.22h.05a1.1 1.1 0 0 0 .67-1.01v-.11a1.33 1.33 0 1 1 2.67 0v.06a1.1 1.1 0 0 0 .67 1 1.1 1.1 0 0 0 1.2-.22l.04-.04a1.33 1.33 0 1 1 1.88 1.88l-.04.04a1.1 1.1 0 0 0-.22 1.2v.05a1.1 1.1 0 0 0 1.01.67h.11a1.33 1.33 0 1 1 0 2.67h-.06a1.1 1.1 0 0 0-1 .67Z" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/></svg>',
        star: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m8 1.9 1.85 3.75 4.14.6-3 2.92.71 4.12L8 11.34l-3.7 1.95.71-4.12-3-2.92 4.14-.6L8 1.9Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>',
        starFilled: '<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="m8 1.9 1.85 3.75 4.14.6-3 2.92.71 4.12L8 11.34l-3.7 1.95.71-4.12-3-2.92 4.14-.6L8 1.9Z" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
        dismiss: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.2 4.2 11.8 11.8M11.8 4.2 4.2 11.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
        restore: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.2 4.5 2.8 7.8l3.4 3.3M3.2 7.8h6.1a3.4 3.4 0 1 1 0 6.8H7.8" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        external: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6.5 3.5H4a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 4 13.5h7a1.5 1.5 0 0 0 1.5-1.5V9.5M9.5 2.5h4v4M13.3 2.7 7.5 8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        close: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/></svg>',
        checkSm: '<svg class="lbw-chip-check" width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 6.2 4.9 8.6 9.6 3.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        chevronLeft: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        chevronRight: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    };

    function renderRefreshInterval() {
        const countdown = document.querySelector('.latest-feed-countdown');
        if (!countdown) return;
        let label = document.querySelector('.lbw-refresh-interval');
        if (!usesFocusInterval || !isFilteredHome() || currentView() === CONFIRMED) {
            label?.remove();
            countdown.classList.remove('lbw-native-countdown');
            return;
        }
        if (!label?.isConnected || label.previousElementSibling !== countdown) {
            label?.remove();
            label = document.createElement('span');
            label.className = 'lbw-refresh-interval';
            countdown.insertAdjacentElement('afterend', label);
        }
        const text = '每 ' + REFRESH_MINUTES + ' 分钟自动刷新';
        if (label.textContent !== text) label.textContent = text;
        countdown.classList.add('lbw-native-countdown');
    }

    // === 1. 常量与扩展注册表（类别 / 银行词典 / 规则配置） ===
    const BENEFIT = /立减|抵扣|减[\s¥￥]*\d|\d\s*猫|红包|返现|领|送|免|兑换|兑\s*\d|抽|[到入]账|优惠|补贴|权益|好价|低价|免费|\d\s*[元毛块折]/;
    const FOOD_DIRECT = /外卖(?:券|红包|满减)|淘宝闪购|京东外卖|美团外卖|饿了么(?:红包|券)?|闪购红包/;
    const FOOD_REWARD = /外卖|闪购|奶茶|咖啡|瑞幸|霸王茶姬|星巴克|肯德基|麦当劳|汉堡王|必胜客|喜茶|奈雪|库迪|茶百道|蜜雪冰城|堂食|餐饮|美食|配送费|茶饮|火锅/i;
    const MEMBERSHIP_DIRECT = /(?:88\s*VIP|京东\s*PLUS|大会员|视频会员|音乐会员|联合会员|神会员)/i;
    const MEMBERSHIP_REWARD = /(?:腾讯视频|爱奇艺|优酷|芒果\s*TV|B站|哔哩哔哩|QQ音乐|网易云(?:音乐)?|酷狗|喜马拉雅|百度网盘|夸克网盘|阿里云盘|WPS|88\s*VIP|京东\s*PLUS|山姆|美团|iCloud|视频|音乐|网盘|影视|联合).{0,10}(?:会员|年卡|季卡|月卡|周卡|VIP|PLUS|续费|权益)/i;
    const SHOPPING = /凑\s*单|购物(?:金|券|红包)|(?:商品|店铺|单品|直播间|超市)(?:补贴|券|红包)|消费券|指定商品|限购商品|全品(?:类)?券|满减券|淘金币|淘礼金|首购|会员购|买[一二三四五六七八九十\d]+件|拍[一二三四五六七八九十\d]+件|加\s*购|到手(?:价|[\s¥￥💰]*\d)|下单立减|下单返|购物满减|仅限.{0,12}(?:下单|买商品)|(?:羽绒服|洗衣液|牙膏|抽纸|洗脸巾|运动鞋|童鞋|纸尿裤|饼干).{0,12}(?:元|好价|折|包邮)/i;
    const SHOP_REWARD = /纸巾|好价|电商|淘宝|拼多多|唯品会|天猫|京东(?:APP|商城|自营)|包邮|运费险|直播间|服饰|百亿补贴/i;
    const BILLS = /(?:水电(?:燃气)?|水费|电费|燃气|煤气|宽带).{0,11}(?:费|缴|充|付|账单)|(?:缴|交|充|付).{0,10}(?:水费|水或燃气|水电|电费|燃气|宽带)|缴费|话费/;
    const REPAYMENT = /还(?:款|信用卡)|信用卡.{0,6}还|信用卡账单/;
    const BANK = /(?:银行|[招交农工中建浦邮民光兴平浙宁][行银]|招行|交行|农行|工行|中行|建行|浦发|邮储|中信|民生|光大|华夏|兴业|平安银行|广发|掌上生活|云闪付|闪付|银联|支付宝|微信支付|京东金融|京东金绒)/;
    const BANK_BENEFIT = /立减金|刷卡金|微信立减|(?:微信|支付宝|云闪付)?支付红包|转账(?:红包|立减|减)|(?:刷卡|支付)(?:立减|满.{0,5}减)|红包|积分.{0,10}(?:立减|抵扣|兑换|兑)|(?:支付宝|云闪付).{0,12}[-−][\s¥￥]*\d.{0,8}兑/;
    const BANK_REWARDS = /十元风暴|10\s*元风暴/;
    const RESEARCH_OR_PROMOTION = /有必要买吗|怎么回收|网点激活吗|基金|理财|股票|期货|融资|开户|保险|黄金|分期|贷款|借款|不受邀|资格查询/;

    const PARTICIPATION_THRESHOLD = /开户|开立账户|入金|存入|存款|存钱|资产达标|消费达标|消费满|累计消费|刷卡满|刷卡达标|分期(?:满|达标|活动)/;
    const CLEAR_REWARD = /红包|立减|刷卡金|支付券|返现|话费|现金|奖励|[送返领赠减免]\s*[￥¥]?\s*\d+(?:\.\d+)?\s*[元毛块]/;
    const THRESHOLD_CONTEXT = /开户|开立账户|入金|存入|存款|存钱|资产达标/;

    const CONFIG_KEY = 'focus:config:2';
    const CONFIG_REVISION = 3;
    const TOPICS = {
        bank: '银行支付',
        bills: '话费缴费',
        repay: '还款优惠',
        food: '外卖餐饮',
        shopping: '电商好价',
        local: '出行本地',
        membership: '数字会员',
        other: '其他福利',
    };

    // 六大国有行 + 九大主流股份制银行（按国内用户认知顺序排列）
    const PRESET_BANKS = [
        { name: '工商银行', short: '工商', aliases: ['工行', '中国工商银行', '宇宙行'] },
        { name: '农业银行', short: '农业', aliases: ['农行', '中国农业银行'] },
        { name: '中国银行', short: '中国', aliases: ['中行'] },
        { name: '建设银行', short: '建设', aliases: ['建行', '中国建设银行'] },
        { name: '交通银行', short: '交通', aliases: ['交行'] },
        { name: '邮储银行', short: '邮储', aliases: ['邮储', '邮政银行', '中国邮政储蓄银行', '邮政储蓄银行'] },
        { name: '招商银行', short: '招商', aliases: ['招行', '掌上生活'] },
        { name: '中信银行', short: '中信', aliases: ['中信'] },
        { name: '兴业银行', short: '兴业', aliases: ['兴业'] },
        { name: '光大银行', short: '光大', aliases: ['光大', '中国光大银行'] },
        { name: '浦发银行', short: '浦发', aliases: ['浦发', '上海浦东发展银行'] },
        { name: '平安银行', short: '平安', aliases: ['平安'] },
        { name: '民生银行', short: '民生', aliases: ['民生', '中国民生银行'] },
        { name: '华夏银行', short: '华夏', aliases: ['华夏'] },
        { name: '广发银行', short: '广发', aliases: ['广发', '广东发展银行'] },
    ];

    // 扩展银行词典（用于简写归一化与文本识别；城商行不使用裸城市名避免地区误匹配）
    const EXTRA_BANKS = [
        { name: '浙商银行', aliases: ['浙商', '浙行'] },
        { name: '恒丰银行', aliases: ['恒丰'] },
        { name: '渤海银行', aliases: ['渤海'] },
        { name: '北京银行', aliases: ['北行', '京行'] },
        { name: '上海银行', aliases: ['上行'] },
        { name: '江苏银行', aliases: ['苏行'] },
        { name: '宁波银行', aliases: ['宁行'] },
        { name: '南京银行', aliases: ['南行'] },
        { name: '杭州银行', aliases: ['杭行'] },
        { name: '徽商银行', aliases: ['徽商', '徽行'] },
        { name: '长沙银行', aliases: [] },
        { name: '成都银行', aliases: [] },
        { name: '重庆银行', aliases: [] },
        { name: '中原银行', aliases: ['中原'] },
        { name: '盛京银行', aliases: ['盛京'] },
        { name: '汉口银行', aliases: ['汉口'] },
        { name: '广州银行', aliases: [] },
        { name: '东莞银行', aliases: [] },
        { name: '苏州银行', aliases: [] },
        { name: '青岛银行', aliases: [] },
        { name: '齐鲁银行', aliases: ['齐鲁'] },
        { name: '西安银行', aliases: [] },
        { name: '厦门银行', aliases: [] },
        { name: '海峡银行', aliases: ['福建海峡银行'] },
        { name: '桂林银行', aliases: [] },
        { name: '贵阳银行', aliases: [] },
        { name: '兰州银行', aliases: [] },
        { name: '宁夏银行', aliases: [] },
        { name: '天津银行', aliases: [] },
        { name: '河北银行', aliases: [] },
        { name: '吉林银行', aliases: [] },
        { name: '哈尔滨银行', aliases: [] },
        { name: '龙江银行', aliases: [] },
        { name: '大连银行', aliases: [] },
        { name: '郑州银行', aliases: [] },
        { name: '温州银行', aliases: [] },
        { name: '台州银行', aliases: [] },
        { name: '泰隆银行', aliases: ['浙江泰隆商业银行'] },
        { name: '民泰银行', aliases: ['浙江民泰商业银行'] },
        { name: '网商银行', aliases: ['网商'] },
        { name: '微众银行', aliases: ['微众'] },
        { name: '百信银行', aliases: ['百信'] },
        { name: '新网银行', aliases: ['新网'] },
        { name: '众邦银行', aliases: ['众邦'] },
        { name: '苏商银行', aliases: ['苏宁银行', '苏商'] },
        { name: '亿联银行', aliases: ['亿联'] },
        { name: '汇丰银行', aliases: ['汇丰', 'HSBC'] },
        { name: '渣打银行', aliases: ['渣打'] },
        { name: '花旗银行', aliases: ['花旗'] },
        { name: '东亚银行', aliases: ['东亚'] },
        { name: '星展银行', aliases: ['星展'] },
        { name: '北京农商银行', aliases: ['北京农商行', '北农商'] },
        { name: '上海农商银行', aliases: ['上海农商行', '沪农商'] },
        { name: '广州农商银行', aliases: ['广州农商行'] },
        { name: '深圳农商银行', aliases: ['深圳农商行'] },
        { name: '重庆农商银行', aliases: ['重庆农商行', '渝农商'] },
        { name: '江南农商银行', aliases: ['江南农商行'] },
        { name: '浙江农信', aliases: ['丰收互联'] },
        { name: '广东农信', aliases: [] },
        { name: '江苏农信', aliases: [] },
        { name: '四川农信', aliases: [] },
        { name: '福建农信', aliases: [] },
    ];

    const PRESET_BANK_NAMES = PRESET_BANKS.map(bank => bank.name);
    const PRESET_SHORT = Object.fromEntries(PRESET_BANKS.map(bank => [bank.name, bank.short]));
    const BANK_INDEX = new Map();
    const ALL_BANK_TOKENS = new Set();
    for (const bank of [...PRESET_BANKS, ...EXTRA_BANKS]) {
        const tokens = [bank.name, ...(bank.short ? [bank.short] : []), ...bank.aliases];
        for (const token of tokens) {
            BANK_INDEX.set(token.toLowerCase(), bank.name);
            ALL_BANK_TOKENS.add(token);
        }
    }
    const GENERIC_BANK_TERMS = new Set([
        '银行', '手机银行', '网上银行', '直销银行', '电子银行', '任意银行', '所有银行',
        '其他银行', '各大银行', '多家银行', '合作银行', '指定银行', '商业银行', '人民银行',
        '发卡银行', '开户银行', '银联银行', '本地银行', '全部银行', '全国银行',
    ]);
    const CUSTOM_BANK_PATTERN = /^[\p{Script=Han}]{2,10}(?:银行|农商行|农商银行|农信社|农信)$/u;
    const DYNAMIC_BANK_MENTION = /[\p{Script=Han}]{2,6}(?:银行|农商行|农商银行)/gu;

    const DEFAULT_SETTINGS = {
        schemaRevision: CONFIG_REVISION,
        topics: Object.keys(TOPICS),
        ownedCreditCards: [],
        ownedDebitCards: [],
        includeWords: [],
        excludeWords: [],
        openMode: 'site',
        closeOnCollect: false,
    };

    function issuerName(value) {
        const name = clean(value);
        return BANK_INDEX.get(name.toLowerCase()) ?? name;
    }

    function resolveBankInput(raw) {
        const text = clean(raw);
        if (!text) return { ok: false, error: '' };
        const matched = BANK_INDEX.get(text.toLowerCase());
        if (matched) return { ok: true, name: matched, preset: Object.hasOwn(PRESET_SHORT, matched) };
        if (CUSTOM_BANK_PATTERN.test(text) && !GENERIC_BANK_TERMS.has(text)) {
            return { ok: true, name: text, preset: false };
        }
        return { ok: false, error: '未识别该银行，请输入简称或完整银行名' };
    }

    // === 2. 用户配置与版本兼容 ===
    function normalizeSettings(value) {
        const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
        const words = array => Array.isArray(array) ?
            [...new Set(array.filter(word => typeof word === 'string').map(word => clean(word).slice(0, 80)).filter(Boolean))].slice(0, 80) : [];
        const revision = Number(source.schemaRevision) || 0;

        let topics = Array.isArray(source.topics) ?
            words(source.topics).filter(key => Object.hasOwn(TOPICS, key)) : [...DEFAULT_SETTINGS.topics];
        if (revision < CONFIG_REVISION && Array.isArray(source.topics)) {
            if (topics.includes('shopping') && !topics.includes('food')) topics.push('food');
            if (topics.includes('other') && !topics.includes('membership')) topics.push('membership');
        }

        const hasOwned = Array.isArray(source.ownedCreditCards) || Array.isArray(source.ownedDebitCards);
        let ownedCreditCards = [...new Set(words(source.ownedCreditCards).map(issuerName))];
        let ownedDebitCards = [...new Set(words(source.ownedDebitCards).map(issuerName))];
        if (!hasOwned) {
            const legacyExcludedCredit = words(source.excludedCards).map(issuerName);
            const legacyExcludedDebit = words(source.excludedDebitCards).map(issuerName);
            if (legacyExcludedCredit.length || legacyExcludedDebit.length) {
                ownedCreditCards = PRESET_BANK_NAMES.filter(bank => !legacyExcludedCredit.includes(bank));
                ownedDebitCards = PRESET_BANK_NAMES.filter(bank => !legacyExcludedDebit.includes(bank));
            }
        }

        return {
            schemaRevision: CONFIG_REVISION,
            topics,
            ownedCreditCards,
            ownedDebitCards,
            includeWords: words(source.includeWords),
            excludeWords: words(source.excludeWords),
            openMode: ['site', 'modal', 'tab'].includes(source.openMode) ? source.openMode : DEFAULT_SETTINGS.openMode,
            closeOnCollect: typeof source.closeOnCollect === 'boolean' ? source.closeOnCollect : DEFAULT_SETTINGS.closeOnCollect,
        };
    }

    let configCache;
    function activeSettings() {
        if (configCache) return configCache;
        const previous = GM_getValue(CONFIG_KEY, null);
        if (previous) configCache = normalizeSettings(previous);
        else {
            const keys = GM_listValues();
            const upgrading = keys.some(key => /^(?:focus:(?:preference|manual|confirmed|opened|feedback):|focus:change$)/.test(key));
            configCache = normalizeSettings(upgrading ? {
                openMode: GM_getValue(PREF_PREFIX + 'modal', true) ? 'modal' :
                    GM_getValue(PREF_PREFIX + 'newTab', false) ? 'tab' : 'site',
            } : DEFAULT_SETTINGS);
        }
        return configCache;
    }

    // === 3. 确定性分类与持卡过滤引擎 ===
    const ANY_BANK = /不限银行|任意银行|所有银行|全行通用|其他银行的?(?:信用卡|借记卡|储蓄卡)(?:也|亦|均|都)?(?:可以|可(?!能)|能|支持)/;
    const DEBIT_ALTERNATIVE = /(?:储蓄卡|借记卡)(?:(?:也|亦|均|都)(?:可以|可(?!能)|能|支持)|可(?:参加|参与|领取|使用|支付))|信用卡(?:或|和|、|\/)(?:储蓄卡|借记卡)|(?:储蓄卡|借记卡)(?:和|或|、|\/)信用卡|(?:不(?:限|用|需要)|无需)信用卡/;
    const CREDIT_ALTERNATIVE = /信用卡(?:(?:也|亦|均|都)(?:可以|可(?!能)|能|支持)|可(?:参加|参与|领取|使用|支付))|信用卡(?:或|和|、|\/)(?:储蓄卡|借记卡)|(?:储蓄卡|借记卡)(?:和|或|、|\/)信用卡|(?:不(?:限|用|需要)|无需)(?:储蓄卡|借记卡)/;
    const CREDIT_TERM = /(?<!还)信用卡/;
    const CREDIT_CHANNEL_REPAY = /(?:APP|手机银行|云闪付|支付宝|微信)\s*信用卡(?:还款|账单)/i;
    const CREDIT_REQUIREMENT = /(?:仅限|仅支持|须(?:使用|持有|绑定|用)|必须|限用|只限).{0,48}信用卡|信用卡.{0,12}(?:专享|限定|专用|持卡人限定|用户限定)|限.{0,35}信用卡(?:用户|持卡人)/;
    const DEBIT_TERM = /(?:借记卡|储蓄卡|一类卡|二类卡|工资卡)/;
    const DEBIT_REQUIREMENT = /(?:仅限|仅支持|须(?:使用|持有|绑定|用)|必须|限用|只限).{0,48}(?:借记卡|储蓄卡|一类卡|二类卡|工资卡)|(?:借记卡|储蓄卡|一类卡|二类卡|工资卡).{0,12}(?:专享|限定|专用|持卡人限定|用户限定)|限.{0,35}(?:借记卡|储蓄卡|一类卡|二类卡|工资卡)(?:用户|持卡人)/;
    const BANK_EVENT_CONTEXT = /银行|卡|APP|立减金|刷卡金|红包|满\s*\d|立减|还款|账单|专享|限定|仅限|达标|积分|抽奖|十元风暴|10\s*元风暴|掌上生活|云闪付|微信|支付宝/i;
    const CARD_QUESTION = /^(?:请问|问一下|求助|咨询|是不是|是否|难道)|(?:是不是|是否|难道)(?:仅限|只限)|(?:能用吗|可以吗|能参加吗|能领吗|值得办吗|好用吗)/;
    const DIRECT_PAYMENT_REWARD = /刷卡金|银联立减金|微信立减金|通用立减金/;
    const LOCAL_REWARD = /打车|出行|车票|机票|酒店|住宿|公交|地铁|景区|停车|出游|出行券|景点|加油|电影票/;
    const MISC_REWARD = /赠票|礼品卡|兑换码|体验券|免费领取|抽奖|抽(?:红包|奖)|红包|话费券/;
    const CLOSED = /已(?:领完|抢完|结束|售罄|过期|下架)|(?:活动|本场)(?:已)?取消|(?:全部|券已)领完/;
    const REOPENED = /(?:又|重新|恢复|补了|补充|新一轮|补货|再次).{0,12}(?:开放|能领|可领|开抢|有了|放出)|(?:已领完|已结束).{0,25}(?:又能领|补了|重新开放|新一轮)/;
    const QUESTION = /^(?:请问|问一下|求助|咨询)|(?:能用吗|可以吗|怎么办|怎么回收|是不是|有没有|为啥|为什么|有必要买吗|网点激活吗)/;
    const LOW_CONTEXT = /^(?:速度|快去|快来|大水|有水|有货|手慢无|速来|冲一下|捡漏|上车|快冲|新一轮)(?:[\s,，、。.!！]*(?:速度|有水|快冲|速来|手慢无|来不及解释了))*[\s,，、。.!！]*$/;
    const VAGUE_PAYMENT_REWARD = /^(?:试试|抽|领|速领)\s*[\d.]*\s*(?:元)?(?:通用)?立减金[\s。！!]*$/;
    const REGION_LIMIT = /仅限.{0,15}(?:地区|市内|省内|本地|居民)|(?:某市|某省|[\p{Script=Han}]{2,8}(?:省|市))(?:用户|专属|专享|限定)/u;
    const RULESET_VERSION = '2.3.1';
    const RULES = {
        restrictedCreditCard: '未持有该银行信用卡',
        restrictedDebitCard: '未持有该银行借记卡',
        restrictedBank: '未持有该银行卡',
        excludedWord: '命中屏蔽词',
        closed: '明确结束或领完',
        includedWord: '命中保留词',
        topic: '属于关注类别',
        unselected: '未选择此类别',
        review: '信息较简略',
        noMatch: '未发现可识别的优惠',
    };

    function clean(value) {
        return value.normalize('NFKC').replace(/[\u200B-\u200F\u2060\u2800\uFEFF]/g, '')
            .replace(/^\s*回复\s*\d+\s*条\s*/, '').trim();
    }

    function escapePattern(word) {
        return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    let bankRegexCacheKey = '';
    let bankRegexCache = null;
    function getBankMatcher(customBanks) {
        const extras = customBanks.filter(name => !ALL_BANK_TOKENS.has(name)).sort();
        const key = extras.join('|');
        if (bankRegexCache && bankRegexCacheKey === key) return bankRegexCache;
        const tokenPattern = token => {
            if (token === '平安') return '平安(?!夜|果|符|喜乐|健康|无事)';
            if (token === '中国') return '中国(?=银行)';
            if (token === '建设') return '建设(?=银行)';
            if (token === '工商') return '工商(?=银行)';
            if (token === '农业') return '农业(?=银行)';
            if (token === '交通') return '交通(?=银行)';
            if (token === '招商') return '招商(?=银行)';
            return escapePattern(token);
        };
        const tokens = [...new Set([...ALL_BANK_TOKENS, ...extras])].sort((a, b) => b.length - a.length);
        bankRegexCache = new RegExp(tokens.map(tokenPattern).join('|'), 'gi');
        bankRegexCacheKey = key;
        return bankRegexCache;
    }

    function extractBanksFrom(snippet, matcher) {
        const found = new Set();
        for (const match of snippet.match(matcher) || []) {
            found.add(issuerName(match));
        }
        for (const match of snippet.match(DYNAMIC_BANK_MENTION) || []) {
            if (!GENERIC_BANK_TERMS.has(match)) found.add(issuerName(match));
        }
        return [...found];
    }

    function cardRestrictions(text, config) {
        const ownedCredit = config.ownedCreditCards || [];
        const ownedDebit = config.ownedDebitCards || [];
        if ((!ownedCredit.length && !ownedDebit.length) || ANY_BANK.test(text)) return null;
        const ownedAny = new Set([...ownedCredit, ...ownedDebit]);
        const matcher = getBankMatcher([...ownedCredit, ...ownedDebit]);
        const allTextBanks = extractBanksFrom(text, matcher);
        if (!allTextBanks.length) return null;

        const hasDebitAlt = DEBIT_ALTERNATIVE.test(text);
        const hasCreditAlt = CREDIT_ALTERNATIVE.test(text);

        for (const statement of text.split(/[\n。！？!?；;]/)) {
            if (!statement.trim() || CARD_QUESTION.test(statement)) continue;

            let creditChecked = false;
            const creditReq = statement.match(CREDIT_REQUIREMENT);
            if (creditReq) {
                const context = statement.slice(Math.max(0, creditReq.index - 30), creditReq.index + creditReq[0].length + 12);
                const named = extractBanksFrom(context, matcher);
                const targets = named.length ? named : (extractBanksFrom(statement, matcher).length ? [] : allTextBanks);
                if (targets.length) {
                    creditChecked = true;
                    const canUseCredit = targets.some(bank => ownedCredit.includes(bank));
                    const canUseDebit = hasDebitAlt && targets.some(bank => ownedDebit.includes(bank));
                    if (!canUseCredit && !canUseDebit) {
                        const anyOwned = targets.some(bank => ownedAny.has(bank));
                        return {
                            rule: anyOwned ? 'restrictedCreditCard' : 'restrictedBank',
                            evidence: statement,
                            reason: anyOwned ? RULES.restrictedCreditCard : RULES.restrictedBank,
                        };
                    }
                }
            }
            if (!creditChecked && CREDIT_TERM.test(statement)) {
                for (const match of statement.matchAll(/(?<!还)信用卡/g)) {
                    const around = statement.slice(Math.max(0, match.index - 8), match.index + 8);
                    if (CREDIT_CHANNEL_REPAY.test(around)) continue;
                    const rawPrefix = statement.slice(Math.max(0, match.index - 14), match.index);
                    const tightPrefix = rawPrefix.split(/借记卡|储蓄卡|一类卡|二类卡|工资卡|用|给|帮|从|在|向|还|转|，|,/).at(-1) || '';
                    const targets = extractBanksFrom(tightPrefix, matcher);
                    if (!targets.length) continue;
                    creditChecked = true;
                    const canUseCredit = targets.some(bank => ownedCredit.includes(bank));
                    const canUseDebit = hasDebitAlt && targets.some(bank => ownedDebit.includes(bank));
                    if (!canUseCredit && !canUseDebit) {
                        const anyOwned = targets.some(bank => ownedAny.has(bank));
                        return {
                            rule: anyOwned ? 'restrictedCreditCard' : 'restrictedBank',
                            evidence: statement,
                            reason: anyOwned ? RULES.restrictedCreditCard : RULES.restrictedBank,
                        };
                    }
                }
            }

            let debitChecked = false;
            const debitReq = statement.match(DEBIT_REQUIREMENT);
            const directDebit = !debitReq && statement.match(DEBIT_TERM);
            if (debitReq || directDebit) {
                const match = debitReq || directDebit;
                const context = debitReq ?
                    statement.slice(Math.max(0, match.index - 30), match.index + match[0].length + 12) :
                    statement.slice(Math.max(0, match.index - 12), match.index + match[0].length);
                const named = extractBanksFrom(context, matcher);
                const targets = named.length ? named : (debitReq && !extractBanksFrom(statement, matcher).length ? allTextBanks : []);
                if (targets.length) {
                    debitChecked = true;
                    const canUseDebit = targets.some(bank => ownedDebit.includes(bank));
                    const canUseCredit = hasCreditAlt && targets.some(bank => ownedCredit.includes(bank));
                    if (!canUseDebit && !canUseCredit) {
                        const anyOwned = targets.some(bank => ownedAny.has(bank));
                        return {
                            rule: anyOwned ? 'restrictedDebitCard' : 'restrictedBank',
                            evidence: statement,
                            reason: anyOwned ? RULES.restrictedDebitCard : RULES.restrictedBank,
                        };
                    }
                }
            }
            if (creditChecked || debitChecked) continue;

            if (BANK_EVENT_CONTEXT.test(statement)) {
                const named = extractBanksFrom(statement, matcher);
                if (named.length && !named.some(bank => ownedAny.has(bank))) {
                    return { rule: 'restrictedBank', evidence: statement, reason: RULES.restrictedBank };
                }
            }
        }
        return null;
    }

    function classifyTopic(part) {
        const thresholdOffer = PARTICIPATION_THRESHOLD.test(part) && CLEAR_REWARD.test(part) &&
            (BANK.test(part) || THRESHOLD_CONTEXT.test(part));
        if (RESEARCH_OR_PROMOTION.test(part) && !thresholdOffer) return null;
        if (FOOD_DIRECT.test(part) || (FOOD_REWARD.test(part) && BENEFIT.test(part))) return 'food';
        if ((MEMBERSHIP_DIRECT.test(part) || MEMBERSHIP_REWARD.test(part)) && BENEFIT.test(part)) return 'membership';
        if (SHOPPING.test(part) || (SHOP_REWARD.test(part) && BENEFIT.test(part))) return 'shopping';
        if (BENEFIT.test(part) && REPAYMENT.test(part)) return 'repay';
        if (BENEFIT.test(part) && BILLS.test(part)) return 'bills';
        if (LOCAL_REWARD.test(part) && BENEFIT.test(part)) return 'local';
        if (thresholdOffer || BANK_REWARDS.test(part) || (BANK.test(part) && BANK_BENEFIT.test(part)) ||
            DIRECT_PAYMENT_REWARD.test(part)) return 'bank';
        if (MISC_REWARD.test(part) && BENEFIT.test(part)) return 'other';
        return null;
    }

    function classify(textParts, config = activeSettings()) {
        const parts = textParts.map(value => clean(value));
        const [headline = ''] = parts;
        const text = parts.join('\n');
        const folded = text.toLowerCase();
        const matched = words => words.find(word => folded.includes(word.toLowerCase()));
        const result = (category, rule, evidence, reason, badges = []) => ({
            category, summary: category === USEFUL ? evidence : '', reason, badges,
            matches: [{ rule, text: evidence }],
        });

        const restricted = cardRestrictions(text, config);
        if (restricted) return result(IRRELEVANT, restricted.rule, restricted.evidence, restricted.reason);
        const excluded = matched(config.excludeWords);
        if (excluded) return result(IRRELEVANT, 'excludedWord', excluded, '命中屏蔽词「' + excluded + '」');
        if (CLOSED.test(headline) && !REOPENED.test(text)) return result(IRRELEVANT, 'closed', headline, RULES.closed);

        const included = matched(config.includeWords);
        const candidates = parts.flatMap(source => source.split(/[\n。！？!?；;]+/))
            .map(part => ({ part, topic: classifyTopic(part) })).filter(entry => entry.topic);
        const accepted = candidates.find(({topic}) => config.topics.includes(topic));
        if (!included && !accepted) {
            if (candidates.length) {
                const {part, topic} = candidates[0];
                return result(IRRELEVANT, 'unselected', part, '未选择「' + TOPICS[topic] + '」');
            }
            if (config.topics.includes('bank') && VAGUE_PAYMENT_REWARD.test(headline)) {
                return result(USEFUL, 'review', headline, '疑似支付立减金，发放方不明确', []);
            }
            if (LOW_CONTEXT.test(headline)) return result(USEFUL, 'review', headline, '有线报提示，缺少具体内容', []);
            return result(IRRELEVANT, 'noMatch', '', RULES.noMatch);
        }

        const badges = [];
        if (REGION_LIMIT.test(text)) badges.push('限地区');
        if (PARTICIPATION_THRESHOLD.test(text)) badges.push('有门槛');
        const evidence = included || accepted.part;
        const reason = included ? '命中保留词「' + included + '」' :
            (QUESTION.test(headline) ? '相关提问 · ' : '') + '属于「' + TOPICS[accepted.topic] + '」';
        return result(USEFUL, included ? 'includedWord' : 'topic', evidence, reason, badges);
    }

    function opposite(category) {
        return category === USEFUL ? IRRELEVANT : USEFUL;
    }

    function currentView() {
        const view = new URLSearchParams(location.search).get(VIEW_PARAM);
        if ([IRRELEVANT, CONFIRMED, ALL, USEFUL].includes(view)) return view;
        const remembered = GM_getValue(LAST_VIEW_KEY, null);
        if (remembered === ALL || remembered === USEFUL) return remembered;
        const legacyStart = GM_getValue(CONFIG_KEY, null)?.startView;
        if (legacyStart === ALL || legacyStart === USEFUL) return legacyStart;
        return USEFUL;
    }

    function viewUrl(view) {
        const url = location.pathname === '/' ? new URL(location.href) : new URL('/', location.href);
        url.searchParams.set(VIEW_PARAM, view);
        url.searchParams.delete(SETTINGS_PARAM);
        url.hash = '';
        return url.href;
    }

    function postId(link) {
        const url = new URL(link.href, location.href);
        if (!['hxm5.com', 'www.hxm5.com'].includes(url.hostname)) return null;
        return url.pathname.match(DETAIL_PATH)?.[1] ?? null;
    }

    function categoryFor(id, automatic) {
        return GM_getValue(MANUAL_PREFIX + id, automatic);
    }

    function buttonFor(button, id, category, entry, text, onMove) {
        const target = opposite(category);
        const label = target === IRRELEVANT ? '忽略（移至已过滤）' : '恢复到我的线报';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.dataset.target = target;
        if (text) {
            if (button.textContent !== text) button.textContent = text;
        } else {
            const iconKey = target === IRRELEVANT ? 'dismiss' : 'restore';
            if (button.dataset.icon !== iconKey) {
                button.dataset.icon = iconKey;
                button.innerHTML = ICONS[iconKey];
            }
        }
        button.onclick = event => {
            event.preventDefault();
            event.stopPropagation();
            const before = categoryFor(id, entry.classification.result.category);
            if (before !== category || confirmedPost(id)) {
                render();
                return;
            }
            const hadManualCategory = GM_getValue(MANUAL_PREFIX + id, null) !== null;
            GM_setValue(MANUAL_PREFIX + id, target);
            recordFeedback(id, target === IRRELEVANT ? 'dismiss' : 'restore', entry, before, target, hadManualCategory);
            announceChange(id);
            onMove?.(target);
        };
    }

    function newButton() {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'lbw-move';
        return button;
    }

    const READ_PREFIX = 'focus:processed:';
    const PREF_PREFIX = 'focus:preference:';
    const expandedCampaigns = new Set();
    let popup = null;

    const CONFIRMED_PREFIX = 'focus:confirmed:';
    const READ_HISTORY_KEY = 'hxm5_browse_history_v1';
    const CLOSE_TAB_PARAM = 'lbw_close_tab';
    const localReadIds = new Set();
    let readHistoryRaw = null;
    let readHistorySet = new Set();
    let returnTopicId = null;
    let archiveSignature;

    function isPostRead(id) {
        const key = String(id ?? '');
        if (!key) return false;
        if (localReadIds.has(key)) return true;
        try {
            const raw = localStorage.getItem(READ_HISTORY_KEY);
            if (raw !== readHistoryRaw) {
                readHistoryRaw = raw;
                const parsed = raw ? JSON.parse(raw) : [];
                const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.items) ? parsed.items : []);
                readHistorySet = new Set(list.map(entry => String(entry?.id ?? entry?.ID ?? '')).filter(Boolean));
            }
            if (readHistorySet.has(key)) {
                localReadIds.add(key);
                return true;
            }
        } catch { /* Ignore unavailable localStorage. */ }
        return false;
    }

    function markPostRead(id) {
        const key = String(id ?? '');
        if (!key) return;
        localReadIds.add(key);
        for (const link of document.querySelectorAll(POST_LINK)) {
            if (postId(link) === key) {
                link.querySelector('.mini-title, .card-title')?.classList.add('is-read');
            }
        }
    }

    function syncRowReadState(id, link) {
        const titleEl = link?.querySelector('.mini-title, .card-title');
        if (!titleEl) return;
        if (titleEl.classList.contains('is-read')) {
            localReadIds.add(String(id));
        } else if (isPostRead(id)) {
            titleEl.classList.add('is-read');
        }
    }

    const COMMENT_ICON = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 4.2A1.7 1.7 0 0 1 4.7 2.5h6.6A1.7 1.7 0 0 1 13 4.2v5.1a1.7 1.7 0 0 1-1.7 1.7H7.4l-2.6 2.1c-.4.3-.9 0-.9-.5V11H4.7A1.7 1.7 0 0 1 3 9.3V4.2Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/></svg>';

    function replyCountFor(item, id, fallback = 0) {
        const key = String(id ?? '');
        const fromApi = nativeReplies.get(key);
        if (Number.isFinite(fromApi)) return fromApi;
        const badgeText = item?.querySelector('.mini-avatar-badge')?.textContent?.trim();
        if (badgeText && /^\d+$/.test(badgeText)) {
            const count = Number(badgeText);
            nativeReplies.set(key, count);
            return count;
        }
        const cached = todaySnapshot().rows.get(key)?.reply;
        if (Number.isFinite(cached)) return cached;
        return Number.isFinite(fallback) ? fallback : 0;
    }

    function displayReplyCount(item, link, count, shown) {
        let el = item.querySelector('.lbw-reply-count');
        if (!shown || !count || count <= 0) {
            el?.remove();
            return;
        }
        const timeCell = item.querySelector('.mini-time');
        if (!el) {
            el = document.createElement('span');
            el.className = 'lbw-reply-count';
            if (timeCell) timeCell.prepend(el);
            else link.insertAdjacentElement('afterend', el);
        } else if (timeCell && el.parentElement !== timeCell) {
            timeCell.prepend(el);
        }
        const text = String(count);
        if (el.dataset.count !== text) {
            el.dataset.count = text;
            el.innerHTML = COMMENT_ICON + '<span>' + text + '</span>';
            el.title = count + ' 条评论';
            el.setAttribute('aria-label', count + ' 条评论');
        }
    }

    function confirmedPost(id) {
        return GM_getValue(CONFIRMED_PREFIX + id, null);
    }

    function archivePost(entry, previousCategory) {
        const reply = Number.isFinite(entry.reply) ? entry.reply : replyCountFor(null, entry.id, 0);
        GM_setValue(CONFIRMED_PREFIX + entry.id, {
            id: entry.id,
            title: clean(entry.title) || '线报 ' + entry.id,
            hash: entry.hash || '',
            stamp: Date.now(),
            reply,
            classification: entry.classification,
        });
        if (processed(entry.id)) GM_deleteValue(READ_PREFIX + entry.id);
        recordFeedback(entry.id, 'confirm', entry, previousCategory, CONFIRMED);
        announceChange(entry.id);
    }

    function standaloneTopicUrl(url) {
        const link = new URL(url.href);
        link.searchParams.set(CLOSE_TAB_PARAM, '1');
        return link.href;
    }

    function finishFullDetail(id) {
        if (new URLSearchParams(location.search).get(CLOSE_TAB_PARAM) === '1') {
            window.close();
            window.setTimeout(() => {
                if (!window.closed) location.replace(viewUrl(USEFUL));
            }, 160);
        } else if (returnTopicId === id && history.length > 1) {
            returnTopicId = null;
            history.back();
        } else {
            location.replace(viewUrl(USEFUL));
        }
    }

    function dayDiffFromToday(stamp, now = Date.now()) {
        const todayMs = Date.parse(dateKey(now) + 'T00:00:00+08:00');
        const itemMs = Date.parse(dateKey(stamp) + 'T00:00:00+08:00');
        return Math.max(0, Math.round((todayMs - itemMs) / 86400000));
    }

    const BROOM_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10.8 2.2 13.8 5.2M9.8 3.2 5.4 7.6l3 3 4.4-4.4M5.4 7.6 3.1 8.4a1 1 0 0 0-.4 1.6l3.3 3.3a1 1 0 0 0 1.6-.4l.8-2.3M4.5 11.5l1.3-1.3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    function renderConfirmedList() {
        const nativeList = document.querySelector('.latest-feed-list[data-role="list-body"]');
        if (!nativeList) return;
        let archive = document.getElementById('lbw-confirmed-list');
        const active = currentView() === CONFIRMED;
        if (!active) {
            if (archive) archive.hidden = true;
            return;
        }
        if (!archive) {
            archive = document.createElement('section');
            archive.id = 'lbw-confirmed-list';
            archive.className = 'latest-feed-list lbw-confirmed-container';
            archive.setAttribute('aria-label', NAMES[CONFIRMED]);
            nativeList.insertAdjacentElement('afterend', archive);
            archiveSignature = undefined;
        }
        archive.hidden = false;
        const saved = GM_listValues()
            .filter(key => key.startsWith(CONFIRMED_PREFIX))
            .map(key => GM_getValue(key, null))
            .filter(entry => entry && /^\d+$/.test(entry.id) && Number.isFinite(entry.stamp))
            .sort((a, b) => b.stamp - a.stamp);
        const signature = dateKey() + '|' + saved.map(entry => entry.id + ':' + entry.stamp).join(',');
        if (archiveSignature === signature) return;
        archiveSignature = signature;
        archive.replaceChildren();
        if (!saved.length) {
            const card = document.createElement('div');
            card.className = 'lbw-archive-card';
            const empty = document.createElement('p');
            empty.className = 'lbw-empty';
            empty.textContent = '还没有收藏的线报。';
            card.append(empty);
            archive.append(card);
            return;
        }

        const buckets = [
            { key: 'today', label: '今天', clearable: false, tip: '', items: [] },
            { key: 'week', label: '近 7 天', clearable: true, tip: '清空近 7 天收藏', items: [] },
            { key: 'older', label: '更早', clearable: true, tip: '清空更早收藏', items: [] },
        ];
        for (const entry of saved) {
            const diff = dayDiffFromToday(entry.stamp);
            if (diff === 0) buckets[0].items.push(entry);
            else if (diff <= 6) buckets[1].items.push(entry);
            else buckets[2].items.push(entry);
        }

        const rowMap = new Map();
        for (const bucket of buckets) {
            if (!bucket.items.length) continue;
            const group = document.createElement('div');
            group.className = 'lbw-archive-group lbw-archive-card';

            const head = document.createElement('div');
            head.className = 'lbw-archive-head';
            const titleWrap = document.createElement('div');
            titleWrap.className = 'lbw-archive-title';
            const titleText = document.createElement('span');
            titleText.textContent = bucket.label;
            const countText = document.createElement('span');
            countText.className = 'lbw-archive-count';
            countText.textContent = String(bucket.items.length);
            titleWrap.append(titleText, countText);
            head.append(titleWrap);

            if (bucket.clearable) {
                const broom = document.createElement('button');
                broom.type = 'button';
                broom.className = 'lbw-broom-btn';
                broom.title = bucket.tip;
                broom.setAttribute('aria-label', bucket.tip);
                broom.innerHTML = BROOM_ICON;
                let armTimer;
                const resetBroom = () => {
                    window.clearTimeout(armTimer);
                    armTimer = undefined;
                    broom.classList.remove('is-armed');
                    broom.innerHTML = BROOM_ICON;
                    broom.title = bucket.tip;
                    broom.setAttribute('aria-label', bucket.tip);
                };
                broom.onclick = () => {
                    if (!broom.classList.contains('is-armed')) {
                        broom.classList.add('is-armed');
                        broom.textContent = '确认清空';
                        broom.title = '再次点击以' + bucket.tip;
                        broom.setAttribute('aria-label', '再次点击以' + bucket.tip);
                        armTimer = window.setTimeout(resetBroom, 3000);
                        return;
                    }
                    window.clearTimeout(armTimer);
                    for (const entry of bucket.items) {
                        const classification = entry.classification?.inputs?.length ?
                            classifyForFeedback(entry.classification.inputs, entry.classification.source) :
                            topicClassification(entry.id, entry.title);
                        const category = categoryFor(entry.id, classification.result.category);
                        GM_deleteValue(CONFIRMED_PREFIX + entry.id);
                        recordFeedback(entry.id, 'withdrawConfirmation', { ...entry, classification, surface: 'confirmedList' }, CONFIRMED, category);
                    }
                    archiveSignature = undefined;
                    announceChange('clear-' + bucket.key);
                };
                head.append(broom);
            }

            const card = document.createElement('div');
            card.className = 'vlist';
            const table = document.createElement('table');
            table.className = 'card_table';
            const body = table.createTBody();
            for (const entry of bucket.items) {
                const [row, link] = makeCachedRow(entry);
                syncRowReadState(entry.id, link);
                row.cells[1].textContent = chinaDateTime.format(entry.stamp);
                row.cells[1].title = '收藏时间';
                displayReplyCount(row, link, replyCountFor(row, entry.id, entry.reply || 0), true);
                const cell = row.insertCell();
                cell.className = 'lbw-actions';
                const undo = newProcessedButton();
                const classification = entry.classification?.inputs?.length ?
                    classifyForFeedback(entry.classification.inputs, entry.classification.source) :
                    topicClassification(entry.id, entry.title);
                updateProcessedButton(undo, entry.id, { ...entry, classification, surface: 'confirmedList' }, null, entry);
                cell.append(undo);
                link.addEventListener('pointerdown', rememberOpenedCategory, { passive: true });
                link.addEventListener('click', rememberOpenedCategory, { passive: true });
                body.append(row);
                rowMap.set(row, link);
            }
            card.append(table);
            group.append(head, card);
            archive.append(group);
        }
        restorePosition(rowMap, true);
    }

    const chinaDateTime = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });

    function readingPreferences() {
        const { openMode, closeOnCollect } = activeSettings();
        return { unread: true, fold: true, modal: openMode === 'modal', newTab: openMode === 'tab', closeOnCollect };
    }

    const FEEDBACK_PREFIX = 'focus:feedback:event:';
    const FEEDBACK_RULES_PREFIX = 'focus:feedback:rules:';
    let feedbackWarningShown = false;

    function classifyForFeedback(inputs, source) {
        return { inputs, source, result: classify(inputs) };
    }

    function rememberListingClassification(item, link) {
        const id = postId(link);
        if (!id) return;
        const archivedInputs = item.closest('#lbw-confirmed-list') && confirmedPost(id)?.classification?.inputs;
        const { title, snippets } = readListing(item, link);
        const inputs = archivedInputs?.length ? archivedInputs : [title, ...snippets];
        GM_setValue(OPENED_PREFIX + id, { inputs, source: 'listing' });
    }

    function topicClassification(id, title) {
        const opened = GM_getValue(OPENED_PREFIX + id, null);
        if (opened?.inputs) return classifyForFeedback(opened.inputs, opened.source);
        const classification = classifyForFeedback([title || ''], 'title');
        if (opened === USEFUL || opened === IRRELEVANT) {
            if (classification.result.category !== opened) {
                // Earlier versions only saved the list's category, so its evidence cannot be recovered.
                return { ...classification, source: 'legacyListCategory', inputs: [],
                    result: { category: opened, summary: '', matches: [] } };
            }
        }
        return classification;
    }

    function detailExcerpt(page, id, title) {
        if (!page) return '';
        const content = page.querySelector(`li.card[data-thread-id="${id}"][data-floor="1"] > .desc`) ?? page.querySelector(
            '.topic_content, .topic-content, .post-content, .post_content, .cache_content, .markdown-body, [itemprop="articleBody"]',
        );
        const text = content?.innerText || content?.textContent ||
            page.querySelector('meta[property="og:description"], meta[name="description"]')?.content || '';
        return excerpt(text, title, true);
    }

    function excerpt(text, title, stripTitle = false) {
        let value = clean(text).replace(/\s+/g, ' ');
        const headline = clean(title).replace(/\s+/g, ' ');
        if (!value || value === headline) return '';
        if (stripTitle && headline && value.startsWith(headline + ' ')) value = value.slice(headline.length).trim();
        return value.length > 240 ? value.slice(0, 240) + '…' : value;
    }

    function feedbackEvents(prefix = FEEDBACK_PREFIX) {
        return GM_listValues()
            .filter(key => key.startsWith(prefix))
            .map(key => GM_getValue(key, null))
            .filter(Boolean)
            .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    }

    function feedbackRules() {
        const settings = activeSettings();
        const serialized = JSON.stringify(settings);
        let hash = 2166136261;
        for (const character of serialized) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
        const base = RULESET_VERSION + '-' + (hash >>> 0).toString(36);
        let key = base;
        for (let suffix = 1; ; suffix++) {
            const storageKey = FEEDBACK_RULES_PREFIX + key;
            const existing = GM_getValue(storageKey, null);
            if (!existing) {
                GM_setValue(storageKey, { version: RULESET_VERSION, settings, rules: RULES, categories: NAMES });
                return key;
            }
            if (JSON.stringify(existing.settings) === serialized) return key;
            key = base + '-' + suffix;
        }
    }

    function pruneFeedback() {
        const events = feedbackEvents();
        if (events.length <= FEEDBACK_LIMIT) return;
        const remove = events.slice(0, events.length - FEEDBACK_LIMIT);
        const kept = events.slice(events.length - FEEDBACK_LIMIT);
        for (const event of remove) GM_deleteValue(FEEDBACK_PREFIX + event.id);
        const activeRules = new Set(kept.map(event => event.ruleSnapshot).filter(Boolean));
        for (const key of GM_listValues()) {
            if (key.startsWith(FEEDBACK_RULES_PREFIX) && !activeRules.has(key.slice(FEEDBACK_RULES_PREFIX.length))) {
                GM_deleteValue(key);
            }
        }
    }

    function recordFeedback(id, action, entry, before, after, hadManualCategory = false) {
        try {
            const { classification, title, surface } = entry;
            const { inputs, source, result } = classification;
            const previous = action === 'restore' || action === 'withdrawConfirmation' ?
                feedbackEvents(FEEDBACK_PREFIX + id + ':') : [];
            const prior = action === 'withdrawConfirmation' ?
                previous.findLast(event => event.action === 'confirm' || event.action === 'withdrawConfirmation') :
                previous.findLast(event => event.action === 'dismiss' || event.action === 'restore');
            const reverses = prior?.action === (action === 'withdrawConfirmation' ? 'confirm' : 'dismiss') ?
                prior.id : null;
            let summary = entry.readExcerpt?.() || '';
            let summarySource = summary ? 'detail' : null;
            if (!summary) {
                summary = excerpt(result.summary, title) ||
                    inputs.slice(1).map(text => excerpt(text, title)).find(Boolean) || '';
                if (summary) summarySource = 'listing';
            }
            if (!summary && prior?.post?.summary) {
                summary = prior.post.summary;
                summarySource = prior.post.summarySource;
            }
            const order = performance.timeOrigin + performance.now();
            const random = crypto.getRandomValues(new Uint32Array(2)).join('-');
            const eventId = id + ':' + order + '-' + random;
            const signal = action === 'confirm' ? 'confirmedUseful' : action === 'dismiss' ? 'dismissed' :
                action === 'restore' && !reverses && !hadManualCategory && result.category === IRRELEVANT ?
                    'restoredFromAutomaticExclusion' : null;
            GM_setValue(FEEDBACK_PREFIX + eventId, {
                id: eventId,
                order,
                occurredAt: new Date(order).toISOString(),
                action,
                surface,
                before,
                after,
                reverses,
                signal,
                post: {
                    id,
                    url: new URL('/t/' + id, location.origin).href,
                    title: clean(title),
                    summary,
                    summarySource,
                },
                ruleSnapshot: feedbackRules(),
                automatic: { category: result.category, matches: result.matches, reason: result.reason ?? null, inputs, source },
            });
            pruneFeedback();
        } catch (error) {
            console.warn('线报屋反馈记录保存失败', error);
            if (!feedbackWarningShown) {
                feedbackWarningShown = true;
            }
        }
    }

    function exportFeedback() {
        const events = feedbackEvents();
        const canceled = new Set(events.map(event => event.reverses).filter(Boolean));
        const effectiveByPost = new Map();
        for (const event of events) {
            if (event.signal && !canceled.has(event.id)) effectiveByPost.set(event.post.id, event.id);
        }
        const ruleSnapshots = Object.fromEntries([...new Set(events.map(event => event.ruleSnapshot))]
            .map(key => [key, GM_getValue(FEEDBACK_RULES_PREFIX + key, null)]));
        const data = {
            schemaVersion: 1,
            exportedAt: new Date().toISOString(),
            ruleSnapshots,
            events,
            effectiveFeedbackIds: [...effectiveByPost.values()],
        };
        downloadJson(data, 'linebaowu-feedback-' + dateKey() + '.json');
    }

    function announceChange(id) {
        GM_setValue(CHANGE_KEY, { id, at: Date.now() });
        render();
    }

    function processed(id) {
        return GM_getValue(READ_PREFIX + id, false);
    }

    let unreadOnly = false;

    function renderPreferences() {
        const bar = document.querySelector('.latest-feed-bar');
        if (!bar) return;
        const head = bar.closest('.latest-feed-head');
        const view = currentView();
        let unreadToggle = head?.querySelector('.lbw-unread-filter');
        if (view === USEFUL && head) {
            if (!unreadToggle) {
                unreadToggle = document.createElement('div');
                unreadToggle.className = 'lbw-segmented lbw-unread-filter';
                unreadToggle.setAttribute('role', 'tablist');
                unreadToggle.setAttribute('aria-label', '阅读状态筛选');
                for (const [mode, text] of [['all', '全部'], ['unread', '未读']]) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.setAttribute('role', 'tab');
                    btn.dataset.unreadMode = mode;
                    btn.textContent = text;
                    btn.onclick = () => {
                        const next = mode === 'unread';
                        if (unreadOnly === next) return;
                        unreadOnly = next;
                        render();
                    };
                    unreadToggle.append(btn);
                }
                head.prepend(unreadToggle);
            }
            for (const btn of unreadToggle.querySelectorAll('[data-unread-mode]')) {
                const selected = (btn.dataset.unreadMode === 'unread') === unreadOnly;
                btn.setAttribute('aria-selected', String(selected));
            }
        } else {
            unreadToggle?.remove();
            if (unreadOnly) unreadOnly = false;
        }
        let summary = bar.querySelector('.lbw-confirmed-summary');
        const inConfirmed = view === CONFIRMED;
        if (inConfirmed) {
            const count = GM_listValues().filter(key => key.startsWith(CONFIRMED_PREFIX)).length;
            if (!summary) {
                summary = document.createElement('span');
                summary.className = 'lbw-confirmed-summary';
                bar.prepend(summary);
            }
            const text = '共 ' + count + ' 条收藏';
            if (summary.textContent !== text) summary.textContent = text;
        } else {
            summary?.remove();
        }
        if (bar.querySelector('.lbw-settings-button')) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'lbw-settings-button';
        button.innerHTML = ICONS.gear + '<span>设置</span>';
        button.addEventListener('click', openSettings);
        bar.append(button);
    }

    function downloadJson(data, filename) {
        const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.documentElement.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // === 6. 页内设置弹窗（Settings Modal） ===
    let settingsDialog = null;
    let syncSettingsModal = null;

    function isLegacySettingsUrl() {
        return new URLSearchParams(location.search).get(SETTINGS_PARAM) === '1';
    }

    function countTodayMatches(config) {
        const day = dateKey();
        const entries = new Map();
        const feed = findFeed();
        if (feed) {
            const [, items] = feed;
            for (const [item, link] of items) {
                const id = postId(link);
                if (!id || entries.has(id)) continue;
                const stamp = nativeTimes.get(id) ?? rowTimes.get(item) ?? todaySnapshot().rows.get(id)?.stamp;
                if (Number.isFinite(stamp) && dateKey(stamp) !== day) continue;
                const { title, snippets } = readListing(item, link);
                entries.set(id, [title, ...snippets]);
            }
        }
        if (!entries.size) {
            for (const row of todaySnapshot().rows.values()) {
                if (dateKey(row.stamp) !== day) continue;
                const extra = nativeSnippets.get(row.id);
                entries.set(row.id, extra ? [row.title, extra] : [row.title]);
            }
        }
        let matched = 0;
        for (const [id, parts] of entries) {
            if (confirmedPost(id) || processed(id)) continue;
            const auto = classify(parts, config);
            if (categoryFor(id, auto.category) === USEFUL) matched += 1;
        }
        return { matched, total: entries.size };
    }

    function closeSettingsModal() {
        if (!settingsDialog) return;
        const { control, opener, flush, isDirty } = settingsDialog;
        flush?.();
        const shouldRender = isDirty?.();
        settingsDialog = null;
        syncSettingsModal = null;
        if (control.open) control.close();
        control.remove();
        document.documentElement.classList.remove('lbw-settings-open');
        opener?.focus?.({ preventScroll: true });
        if (shouldRender) render();
    }

    function openSettings() {
        if (settingsDialog) {
            syncSettingsModal?.();
            return;
        }
        if (!document.body) {
            document.addEventListener('DOMContentLoaded', openSettings, { once: true });
            return;
        }
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const dialog = document.createElement('dialog');
        dialog.className = 'lbw-settings-dialog';
        dialog.setAttribute('aria-labelledby', 'lbw-settings-title');
        dialog.innerHTML = `
            <header class="lbw-settings-head">
                <div class="lbw-settings-head-left">
                    <h2 id="lbw-settings-title">设置</h2>
                    <span class="lbw-hit-pill" data-field="hitCount" hidden></span>
                    <span class="lbw-settings-status" data-field="status" role="status" aria-live="polite"></span>
                </div>
                <button type="button" class="lbw-settings-close" data-action="close" aria-label="关闭设置">${ICONS.close}</button>
            </header>
            <div class="lbw-settings-body">
                <section class="lbw-settings-section">
                    <div class="lbw-settings-row-head">
                        <span class="lbw-settings-label">关注类别</span>
                        <span class="lbw-field-warn" data-field="topicWarn" hidden>未选类别</span>
                    </div>
                    <div class="lbw-topics-grid" data-field="topics"></div>
                </section>
                <section class="lbw-settings-section">
                    <div class="lbw-settings-row-head">
                        <div class="lbw-label-group">
                            <span class="lbw-settings-label">我的银行卡</span>
                            <span class="lbw-unlimited-pill" data-field="bankUnlimited" hidden>不限</span>
                        </div>
                        <div class="lbw-segmented" role="tablist" aria-label="银行卡类型">
                            <button type="button" role="tab" data-bank-tab="credit" aria-selected="true">信用卡<span class="lbw-seg-count" data-count="credit" hidden></span></button>
                            <button type="button" role="tab" data-bank-tab="debit" aria-selected="false">借记卡<span class="lbw-seg-count" data-count="debit" hidden></span></button>
                        </div>
                    </div>
                    <div class="lbw-chip-grid lbw-bank-grid" data-field="banks"></div>
                    <p class="lbw-bank-error" data-field="bankError" role="alert" hidden></p>
                </section>
                <details class="lbw-settings-more">
                    <summary>
                        <span class="lbw-settings-label lbw-more-trigger"><svg class="lbw-chevron" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M4.25 2.5 7.75 6l-3.5 3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>更多设置</span>
                        <span class="lbw-more-meta" data-field="moreMeta"></span>
                    </summary>
                    <div class="lbw-more-content">
                        <div class="lbw-more-group">
                            <div class="lbw-settings-inline">
                                <span class="lbw-more-sublabel">打开方式</span>
                                <div class="lbw-segmented" role="radiogroup" aria-label="打开方式" data-field="openMode">
                                    <button type="button" role="radio" data-open-mode="site" aria-checked="false">原站</button>
                                    <button type="button" role="radio" data-open-mode="modal" aria-checked="false">弹框</button>
                                    <button type="button" role="radio" data-open-mode="tab" aria-checked="false">新标签</button>
                                </div>
                            </div>
                            <label class="lbw-switch-row" data-field="closeOnCollectRow">
                                <input type="checkbox" name="closeOnCollect">
                                <span data-field="closeOnCollectLabel">收藏后关闭弹框</span>
                            </label>
                        </div>
                        <div class="lbw-more-group">
                            <span class="lbw-more-sublabel">关键词过滤</span>
                            <div class="lbw-words-grid">
                                <label><span>保留词</span><textarea name="includeWords" rows="3" placeholder="每行一词，如：山姆、iCloud、水电"></textarea></label>
                                <label><span>屏蔽词</span><textarea name="excludeWords" rows="3" placeholder="每行一词，如：凑单、拼多多、邀请"></textarea></label>
                            </div>
                        </div>
                        <div class="lbw-more-group lbw-settings-inline">
                            <span class="lbw-more-sublabel">配置备份</span>
                            <div class="lbw-foot-actions">
                                <button type="button" class="lbw-ghost-btn" data-action="import"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 10V2.5m0 0L5 5.5m3-3 3 3M2.5 11.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>导入配置</button>
                                <button type="button" class="lbw-ghost-btn" data-action="export"><svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.5v7.5m0 0L5 7m3 3 3-3M2.5 11.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>导出配置</button>
                                <input type="file" name="configuration" accept=".json,application/json" hidden>
                            </div>
                        </div>
                    </div>
                </details>
            </div>`;

        const q = selector => dialog.querySelector(selector);
        const topicsBox = q('[data-field="topics"]');
        const topicWarn = q('[data-field="topicWarn"]');
        const banksBox = q('[data-field="banks"]');
        const bankUnlimited = q('[data-field="bankUnlimited"]');
        const bankError = q('[data-field="bankError"]');
        const openModeBox = q('[data-field="openMode"]');
        const includeInput = q('textarea[name="includeWords"]');
        const excludeInput = q('textarea[name="excludeWords"]');
        const closeRow = q('[data-field="closeOnCollectRow"]');
        const closeInput = q('input[name="closeOnCollect"]');
        const closeLabel = q('[data-field="closeOnCollectLabel"]');
        const moreMeta = q('[data-field="moreMeta"]');
        const hitCountEl = q('[data-field="hitCount"]');
        const statusEl = q('[data-field="status"]');
        const importFile = q('input[name="configuration"]');

        let bankTab = 'credit';
        let dirty = false;
        let statusTimer;
        let wordsTimer;

        function flashStatus(message, isError = false) {
            window.clearTimeout(statusTimer);
            statusEl.textContent = message;
            statusEl.classList.toggle('is-error', isError);
            statusEl.classList.add('is-visible');
            if (!isError) {
                statusTimer = window.setTimeout(() => {
                    statusEl.classList.remove('is-visible');
                }, 1500);
            }
        }

        function setBankError(message) {
            bankError.textContent = message || '';
            bankError.hidden = !message;
            const addInput = banksBox.querySelector('.lbw-bank-add');
            addInput?.classList.toggle('is-invalid', Boolean(message));
        }

        function updateHitCount(config) {
            const { matched, total } = countTodayMatches(config);
            hitCountEl.hidden = total === 0;
            if (total > 0) hitCountEl.textContent = '今日命中 ' + matched + ' 条';
        }

        function persist(next, message = '已保存') {
            const normalized = normalizeSettings(next);
            try {
                GM_setValue(CONFIG_KEY, normalized);
            } catch {
                flashStatus('保存失败', true);
                return false;
            }
            configCache = normalized;
            dirty = true;
            updateHitCount(normalized);
            flashStatus(message);
            return true;
        }

        function updateMoreMeta(config) {
            const parts = [];
            if (config.openMode !== 'site') parts.push(config.openMode === 'modal' ? '弹框' : '新标签');
            if (config.includeWords.length) parts.push('保留 ' + config.includeWords.length);
            if (config.excludeWords.length) parts.push('屏蔽 ' + config.excludeWords.length);
            if (config.closeOnCollect && config.openMode !== 'site') {
                parts.push(config.openMode === 'modal' ? '收藏关弹框' : '收藏关标签');
            }
            moreMeta.textContent = parts.join(' · ');
        }

        function syncCloseOption(config) {
            const supportsClose = config.openMode === 'modal' || config.openMode === 'tab';
            closeInput.disabled = !supportsClose;
            closeRow.classList.toggle('is-disabled', !supportsClose);
            closeInput.checked = config.closeOnCollect;
            closeLabel.textContent = config.openMode === 'modal' ? '收藏后关闭弹框' :
                config.openMode === 'tab' ? '收藏后关闭标签页' : '收藏后关闭弹框 / 标签页';
        }

        function renderTopics(config) {
            topicWarn.hidden = config.topics.length > 0;
            topicsBox.replaceChildren();
            for (const [key, label] of Object.entries(TOPICS)) {
                const selected = config.topics.includes(key);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'lbw-chip lbw-chip-include';
                btn.innerHTML = (selected ? ICONS.checkSm : '') + '<span>' + label + '</span>';
                btn.setAttribute('aria-pressed', String(selected));
                btn.onclick = () => {
                    const current = activeSettings();
                    const set = new Set(current.topics);
                    if (set.has(key)) set.delete(key);
                    else set.add(key);
                    if (persist({ ...current, topics: [...set] })) renderTopics(activeSettings());
                };
                topicsBox.append(btn);
            }
        }

        function renderBanks(config) {
            const creditSet = new Set(config.ownedCreditCards);
            const debitSet = new Set(config.ownedDebitCards);
            const activeSet = bankTab === 'credit' ? creditSet : debitSet;
            bankUnlimited.hidden = creditSet.size > 0 || debitSet.size > 0;

            for (const [tab, count] of [['credit', creditSet.size], ['debit', debitSet.size]]) {
                const tabBtn = q(`[data-bank-tab="${tab}"]`);
                tabBtn.setAttribute('aria-selected', String(bankTab === tab));
                const badge = q(`[data-count="${tab}"]`);
                badge.hidden = count === 0;
                badge.textContent = String(count);
            }

            const custom = [...new Set([...creditSet, ...debitSet])]
                .filter(name => !Object.hasOwn(PRESET_SHORT, name));
            banksBox.replaceChildren();
            setBankError('');

            const allBanks = [...PRESET_BANK_NAMES, ...custom];
            for (let idx = 0; idx < allBanks.length; idx++) {
                if (idx === 6) {
                    const sep = document.createElement('span');
                    sep.className = 'lbw-bank-sep';
                    sep.setAttribute('aria-hidden', 'true');
                    banksBox.append(sep);
                }
                const bank = allBanks[idx];
                const isCustom = !Object.hasOwn(PRESET_SHORT, bank);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'lbw-chip lbw-chip-include' + (isCustom ? ' lbw-chip-custom' : '');
                btn.title = bank;
                btn.setAttribute('aria-pressed', String(activeSet.has(bank)));
                btn.textContent = PRESET_SHORT[bank] || bank;
                if (isCustom && activeSet.has(bank)) {
                    const mark = document.createElement('span');
                    mark.className = 'lbw-chip-remove';
                    mark.setAttribute('aria-hidden', 'true');
                    mark.textContent = '×';
                    btn.append(mark);
                }
                btn.onclick = () => {
                    const current = activeSettings();
                    const fieldName = bankTab === 'credit' ? 'ownedCreditCards' : 'ownedDebitCards';
                    const nextSet = new Set(current[fieldName]);
                    if (nextSet.has(bank)) nextSet.delete(bank);
                    else nextSet.add(bank);
                    if (persist({ ...current, [fieldName]: [...nextSet] })) renderBanks(activeSettings());
                };
                banksBox.append(btn);
            }

            const addInput = document.createElement('input');
            addInput.type = 'text';
            addInput.className = 'lbw-bank-add';
            addInput.placeholder = '+ 其他银行';
            addInput.maxLength = 30;
            addInput.setAttribute('aria-label', '添加其他银行');
            const commitCustom = (refocus = false) => {
                const raw = addInput.value.trim();
                if (!raw) {
                    setBankError('');
                    return;
                }
                const pieces = raw.split(/[、,，\n]/).map(s => s.trim()).filter(Boolean);
                const resolved = [];
                for (const piece of pieces) {
                    const check = resolveBankInput(piece);
                    if (!check.ok) {
                        setBankError(check.error);
                        return;
                    }
                    resolved.push(check.name);
                }
                setBankError('');
                const current = activeSettings();
                const fieldName = bankTab === 'credit' ? 'ownedCreditCards' : 'ownedDebitCards';
                const nextSet = new Set([...current[fieldName], ...resolved]);
                addInput.value = '';
                const label = resolved.length === 1 ? '已选 ' + resolved[0] : '已保存';
                if (persist({ ...current, [fieldName]: [...nextSet] }, label)) {
                    renderBanks(activeSettings());
                    if (refocus) banksBox.querySelector('.lbw-bank-add')?.focus();
                }
            };
            addInput.addEventListener('input', () => {
                if (!bankError.hidden) setBankError('');
            });
            addInput.addEventListener('keydown', event => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    commitCustom(true);
                }
            });
            addInput.addEventListener('blur', () => commitCustom(false));
            banksBox.append(addInput);
        }

        function renderOpenMode(config) {
            for (const btn of openModeBox.querySelectorAll('[data-open-mode]')) {
                btn.setAttribute('aria-checked', String(btn.dataset.openMode === config.openMode));
            }
        }

        function syncAll() {
            const config = activeSettings();
            renderTopics(config);
            renderBanks(config);
            renderOpenMode(config);
            syncCloseOption(config);
            if (document.activeElement !== includeInput) includeInput.value = config.includeWords.join('\n');
            if (document.activeElement !== excludeInput) excludeInput.value = config.excludeWords.join('\n');
            updateMoreMeta(config);
            updateHitCount(config);
        }

        for (const tabBtn of dialog.querySelectorAll('[data-bank-tab]')) {
            tabBtn.onclick = () => {
                bankTab = tabBtn.dataset.bankTab;
                renderBanks(activeSettings());
            };
        }

        for (const modeBtn of openModeBox.querySelectorAll('[data-open-mode]')) {
            modeBtn.onclick = () => {
                const current = activeSettings();
                const openMode = modeBtn.dataset.openMode;
                if (current.openMode === openMode) return;
                if (persist({ ...current, openMode })) {
                    const updated = activeSettings();
                    renderOpenMode(updated);
                    syncCloseOption(updated);
                    updateMoreMeta(updated);
                }
            };
        }

        const saveWords = () => {
            window.clearTimeout(wordsTimer);
            wordsTimer = undefined;
            const current = activeSettings();
            const includeWords = includeInput.value.split(/\n/);
            const excludeWords = excludeInput.value.split(/\n/);
            if (persist({ ...current, includeWords, excludeWords })) updateMoreMeta(activeSettings());
        };
        for (const area of [includeInput, excludeInput]) {
            area.addEventListener('input', () => {
                window.clearTimeout(wordsTimer);
                wordsTimer = window.setTimeout(saveWords, 260);
            });
            area.addEventListener('change', saveWords);
        }

        closeInput.addEventListener('change', () => {
            const current = activeSettings();
            if (persist({ ...current, closeOnCollect: closeInput.checked })) updateMoreMeta(activeSettings());
        });

        q('[data-action="export"]').onclick = () => {
            downloadJson({ schema: 'linebaowu-settings-v2', settings: activeSettings() }, '线报屋-设置.json');
            flashStatus('已导出');
        };
        q('[data-action="import"]').onclick = () => importFile.click();
        importFile.onchange = async () => {
            const file = importFile.files[0];
            if (!file) return;
            try {
                if (file.size > 64 * 1024) throw Error('文件过大');
                const value = JSON.parse(await file.text());
                const validCards = Array.isArray(value?.settings?.ownedCreditCards) ||
                    Array.isArray(value?.settings?.excludedCards);
                if (value?.schema !== 'linebaowu-settings-v2' || !Array.isArray(value.settings?.topics) ||
                    !validCards) throw Error('格式不匹配');
                if (persist(value.settings, '已导入')) syncAll();
            } catch (error) {
                flashStatus('导入失败：' + error.message, true);
            } finally {
                importFile.value = '';
            }
        };

        q('[data-action="close"]').onclick = closeSettingsModal;
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            closeSettingsModal();
        });
        dialog.addEventListener('click', event => {
            if (event.target !== dialog) return;
            const rect = dialog.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right ||
                event.clientY < rect.top || event.clientY > rect.bottom) closeSettingsModal();
        });

        syncAll();
        settingsDialog = {
            control: dialog,
            opener,
            isDirty: () => dirty,
            flush: () => {
                if (wordsTimer !== undefined) saveWords();
                const addInput = banksBox.querySelector('.lbw-bank-add');
                if (addInput?.value.trim()) {
                    const check = resolveBankInput(addInput.value.trim());
                    if (check.ok) addInput.dispatchEvent(new Event('blur'));
                }
            },
        };
        syncSettingsModal = syncAll;
        document.body.append(dialog);
        document.documentElement.classList.add('lbw-settings-open');
        dialog.showModal();
    }

    function displayClassification(item, link, automatic, shown, category) {
        let status = item.querySelector('.lbw-classification-badges');
        if (!shown || category !== USEFUL || !automatic.badges.length) {
            status?.remove();
            return;
        }
        if (!status) {
            status = document.createElement('span');
            status.className = 'lbw-classification-badges';
            link.insertAdjacentElement('afterend', status);
        }
        const sig = automatic.badges.join('|');
        if (status.dataset.sig !== sig) {
            status.dataset.sig = sig;
            status.replaceChildren(...automatic.badges.map(badge => {
                const tag = document.createElement('span');
                tag.className = 'lbw-badge';
                tag.textContent = badge;
                return tag;
            }));
        }
        status.title = automatic.reason;
    }

    function updateProcessedButton(button, id, entry, closeDetail, saved = confirmedPost(id)) {
        const automatic = entry.classification.result.category;
        const inReader = entry.surface === 'popup' || entry.surface === 'detail';
        button.hidden = categoryFor(id, automatic) !== USEFUL && !saved && !inReader;
        const pressed = Boolean(saved);
        button.setAttribute('aria-pressed', String(pressed));
        const state = pressed ? '1' : '0';
        if (button.dataset.saved !== state) {
            button.dataset.saved = state;
            button.innerHTML = pressed ? ICONS.starFilled : ICONS.star;
        }
        const label = pressed ? '取消收藏' : '收藏';
        button.setAttribute('aria-label', label);
        button.title = label;
        button.onclick = event => {
            event.stopPropagation();
            if (Boolean(confirmedPost(id)) !== pressed) {
                render();
                return;
            }
            const category = categoryFor(id, automatic);
            if (pressed) {
                GM_deleteValue(CONFIRMED_PREFIX + id);
                recordFeedback(id, 'withdrawConfirmation', entry, CONFIRMED, category);
                announceChange(id);
                return;
            }
            archivePost({ ...entry, id }, category);
            if (activeSettings().closeOnCollect) closeDetail?.();
        };
    }

    function newProcessedButton() {
        const button = newButton();
        button.classList.add('lbw-processed-button');
        button.dataset.saved = '0';
        button.innerHTML = ICONS.star;
        return button;
    }

    function campaignKey(title) {
        const normalized = clean(title).toLowerCase()
            .replace(/招商银行/g, '招行')
            .replace(/中国工商银行|工商银行/g, '工行')
            .replace(/中国农业银行|农业银行/g, '农行')
            .replace(/中国建设银行|建设银行/g, '建行')
            .replace(/交通银行/g, '交行')
            .replace(/浦发银行/g, '浦发')
            .replace(/[\u0000-\u001f\uFE00-\uFE0F\s]/g, '');
        if (/招行|招商|掌上生活/.test(normalized) && /十元风暴|10元风暴/.test(normalized)) {
            return '招行十元风暴';
        }
        const bank = normalized.match(/招行|工行|农行|中行|建行|交行|浦发|光大|中信|兴业|平安|邮储/)?.[0];
        const quantity = normalized.match(/(\d{2,7})份/)?.[1];
        if (bank && quantity && /红包/.test(normalized)) {
            const start = normalized.match(/(\d{1,2})(?:点|:)(\d{1,2})?(?:分)?(?:开|抢|撸)/);
            return [bank, '红包', quantity, start ? start[1] + ':' + (start[2] || '00') : ''].join('/');
        }
        const exact = normalized.replace(/[。！!？?，,、：:（）()【】\uFFFD]/g, '');
        return exact.length >= 12 && /\d|红包|立减|话费|积分|好价/.test(exact) ? exact : null;
    }

    function applyCampaignGroups(items, enabled) {
        if (!enabled) return;
        const groups = new Map();
        for (const { item, title, stamp } of items) {
            const key = campaignKey(title);
            if (!key) continue;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ item, stamp });
        }

        // A numbered batch can repeat during the day. Combine nearby reports and
        // only borrow a start time when that batch has one matching candidate.
        for (const [key, entries] of groups) {
            if (!key.endsWith('/')) continue;
            const timed = [...groups.entries()].filter(([other]) => other.startsWith(key) && other !== key);
            const unmatched = [];
            for (const entry of entries) {
                const nearby = timed.filter(([, reports]) => reports.some(report =>
                    Number.isFinite(report.stamp) && Number.isFinite(entry.stamp) &&
                    Math.abs(report.stamp - entry.stamp) <= 45 * 60000));
                if (nearby.length === 1) nearby[0][1].push(entry);
                else unmatched.push(entry);
            }
            groups.set(key, unmatched);
        }

        const clusters = [];
        for (const [key, entries] of groups) {
            const knownTime = key.includes('/') && !key.endsWith('/');
            const ordered = entries.sort((a, b) => (b.stamp ?? 0) - (a.stamp ?? 0));
            let cluster;
            for (const entry of ordered) {
                if (!cluster || (!knownTime && Number.isFinite(entry.stamp) &&
                    (cluster.start ?? entry.stamp) - entry.stamp > 60 * 60000)) {
                    cluster = { start: entry.stamp, rows: [] };
                    clusters.push([key + '/' + (cluster.start ?? ''), cluster.rows]);
                }
                cluster.rows.push(entry.item);
            }
        }

        for (const [key, rows] of clusters) {
            if (rows.length < 2) continue;
            rows.sort((a, b) =>
                a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
            const expanded = expandedCampaigns.has(key);
            const control = rows[0].querySelector('.lbw-campaign-button');
            if (!control) continue;
            control.hidden = false;
            const label = (expanded ? '收起' : '展开') + '相似活动的 ' + rows.length + ' 条线报';
            const text = '相似 ' + rows.length + ' ' + (expanded ? '▴' : '▾');
            if (control.textContent !== text) control.textContent = text;
            control.title = label;
            control.setAttribute('aria-label', label);
            control.setAttribute('aria-expanded', String(expanded));
            control.onclick = event => {
                event.stopPropagation();
                if (expandedCampaigns.has(key)) expandedCampaigns.delete(key);
                else expandedCampaigns.add(key);
                render();
            };
            if (!expanded) rows.slice(1).forEach(row => row.classList.add('lbw-hidden'));
        }
    }

    function sameSiteTopic(link) {
        const href = link?.href;
        if (!href) return null;
        let url;
        try {
            url = new URL(href, location.href);
        } catch {
            return null;
        }
        if (!/^https?:$/.test(url.protocol) || !['hxm5.com', 'www.hxm5.com'].includes(url.hostname) ||
            !DETAIL_PATH.test(url.pathname)) return null;
        return new URL(url.pathname + url.search + url.hash, location.origin);
    }

    function topicTitle(link) {
        return clean(link.querySelector('.mini-title, .card-title, h2, h3')?.textContent ||
            link.getAttribute('title') || link.textContent);
    }

    const zoomBoundDocs = new WeakSet();
    function bindImageZoom(page) {
        if (!page || zoomBoundDocs.has(page)) return;
        zoomBoundDocs.add(page);
        const targetWin = page.defaultView || page;
        targetWin.addEventListener('click', event => {
            const img = event.target?.tagName === 'IMG' ? event.target : null;
            if (!img || img.closest('.card_top') || img.matches('.avatar, .imgt, .icon')) return;
            if (!img.closest('.desc, .thread_imgs, .replylist, .threadlist.reply, .topic_content, .post-content, .post_content, .markdown-body, li.card')) return;
            const w = img.naturalWidth || img.width || 0;
            const h = img.naturalHeight || img.height || 0;
            if (img.complete && w > 0 && h > 0 && Math.max(w, h) < 60) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            img.classList.toggle('lbw-img-zoomed');
        }, true);
    }

    function collectVisibleTopics() {
        const view = location.pathname === '/' ? currentView() : null;
        const links = view === CONFIRMED ?
            [...document.querySelectorAll('#lbw-confirmed-list tbody tr a.mini-link')] :
            [...document.querySelectorAll('.latest-feed-list[data-role="list-body"] tbody tr:not(.lbw-hidden):not(.lbw-day-divider) a.mini-link')];
        const items = [];
        const seen = new Set();
        for (const link of links) {
            const url = sameSiteTopic(link);
            const id = url?.pathname.match(DETAIL_PATH)?.[1];
            if (!id || seen.has(id)) continue;
            seen.add(id);
            items.push({ id, url, title: topicTitle(link), link });
        }
        return items;
    }

    function updatePopupNav() {
        if (!popup) return;
        const { navGroup, prevBtn, nextBtn, items, index } = popup;
        const hasMultiple = items.length > 1 && index >= 0;
        navGroup.hidden = !hasMultiple;
        if (!hasMultiple) return;
        prevBtn.disabled = index <= 0;
        nextBtn.disabled = index >= items.length - 1;
    }

    function renderTopicActions() {
        if (!popup) return;
        const { id, title, control, frame } = popup;
        const classification = topicClassification(id, title);
        const entry = { title, classification, hash: popup.url.hash, surface: 'popup',
            readExcerpt: () => detailExcerpt(frame.contentDocument, id, title) };
        const category = categoryFor(id, classification.result.category);
        const saved = confirmedPost(id);
        const starBtn = control.querySelector('.lbw-processed-button');
        updateProcessedButton(starBtn, id, entry, dismissTopicPopup, saved);
        starBtn.title = (saved ? '取消收藏' : '收藏') + ' (S)';
        const moveButton = control.querySelector('.lbw-topic-move');
        moveButton.hidden = Boolean(saved);
        const target = opposite(category);
        buttonFor(moveButton, id, category, entry, target === IRRELEVANT ? '忽略' : '恢复', movedTo => {
            if (movedTo === IRRELEVANT) dismissTopicPopup();
        });
        moveButton.title = (target === IRRELEVANT ? '忽略' : '恢复') + ' (X)';
        updatePopupNav();
    }

    function navigateTopicPopup(delta) {
        if (!popup || popup.index < 0) return;
        const nextIndex = popup.index + delta;
        if (nextIndex < 0 || nextIndex >= popup.items.length) return;
        const next = popup.items[nextIndex];
        popup.index = nextIndex;
        popup.id = next.id;
        popup.title = next.title;
        popup.url = next.url;
        popup.heading.textContent = next.title || '线报详情';
        popup.heading.title = popup.heading.textContent;
        popup.standalone.href = standaloneTopicUrl(next.url);
        popup.status.hidden = false;
        popup.status.textContent = '加载中…';
        markPostRead(next.id);
        const row = next.link?.closest?.('tr, article, li');
        if (row && next.link?.isConnected) {
            rememberListingClassification(row, next.link);
            row.scrollIntoView?.({ block: 'nearest' });
        }
        popup.frame.src = next.url.href;
        renderTopicActions();
    }

    function handlePopupKeydown(event, inFrame) {
        if (!popup || event.ctrlKey || event.metaKey || event.altKey) return;
        const tag = event.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
        const key = event.key;
        if (key === 'Escape') {
            event.preventDefault();
            dismissTopicPopup();
            return;
        }
        if (key === 'j' || key === 'J' || (!inFrame && key === 'ArrowDown')) {
            event.preventDefault();
            navigateTopicPopup(1);
            return;
        }
        if (key === 'k' || key === 'K' || (!inFrame && key === 'ArrowUp')) {
            event.preventDefault();
            navigateTopicPopup(-1);
            return;
        }
        if (key === 's' || key === 'S') {
            const btn = popup.control.querySelector('.lbw-processed-button');
            if (btn && !btn.hidden) {
                event.preventDefault();
                btn.click();
            }
            return;
        }
        if (key === 'x' || key === 'X') {
            const btn = popup.control.querySelector('.lbw-topic-move');
            if (btn && !btn.hidden) {
                event.preventDefault();
                btn.click();
            }
        }
    }

    function finishTopicPopup() {
        if (!popup) return;
        const { control, opener, keyHandler } = popup;
        popup = null;
        document.removeEventListener('keydown', keyHandler, true);
        control.close();
        control.remove();
        document.documentElement.classList.remove('lbw-topic-open');
        opener?.focus({ preventScroll: true });
    }

    function dismissTopicPopup() {
        finishTopicPopup();
    }

    function focusEmbeddedReader(page) {
        if (document.documentElement.getAttribute('data-theme') === 'dark') {
            page.documentElement.setAttribute('data-theme', 'dark');
        }
        const style = page.createElement('style');
        style.textContent = `
            header, .entry-header, .top_nav, .pc-header, .pc-side, .bottom-coupon, .top_bg,
            .lbw-frame-header, .lbw-frame-sidebar, html .cache_head, .cache-head-gap, footer,
            .social-history-loader, .thread-favorite-toggle,
            .push-subscribe-entry, :has(> .push-subscribe-entry),
            #lbw-detail, [aria-label="热门内容"], [aria-label="订阅推送"],
            [aria-controls="activities-drawer"], #activities-drawer { display: none !important; }
            html::before, body::before, .body_all::before { display: none !important; content: none !important; }
            html:not([data-theme="dark"]), html:not([data-theme="dark"]) body {
                background: #fff !important; background-image: none !important; }
            html[data-theme="dark"], html[data-theme="dark"] body {
                background: #1c1c1e !important; background-image: none !important; color: #eceef2 !important; }
            html[data-theme="dark"] .body_all, html[data-theme="dark"] .box,
            html[data-theme="dark"] .social-current-thread, html[data-theme="dark"] li.card {
                background: #1c1c1e !important; border-color: #2e2e32 !important; }
            html[data-theme="dark"] .social-thread-footer { border-top-color: #2e2e32 !important; }
            html, body { padding-top: 0 !important; padding-bottom: 12px !important; margin-top: 0 !important; }
            body.has-fixed-coupon { padding-bottom: 12px !important; }
            html body .body_all, html body .body_all.body_rk, html body .body_all.has-header-edge,
            html body .body_row, html body .pc-main, html body .pc-shell {
                padding-top: 0 !important; margin-top: 0 !important; max-width: none !important; width: 100% !important; }
            html body .body_row > .box, html body .lbw-frame-main > .box,
            html body .box.social-thread-page, html body .box {
                margin-top: 0 !important; padding-top: 0 !important; border: 0 !important;
                box-shadow: none !important; background: transparent !important; }
            html body .social-current-thread, html body .threadlist {
                margin-top: 0 !important; padding-top: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
            html body .threadlist > li.card:first-child {
                margin-top: 0 !important; border-top: 0 !important; padding-top: 12px !important; }
            .lbw-frame-layout { grid-template-columns: minmax(0, 1fr) !important; }
            .lbw-frame-main { flex: 1 1 auto !important; width: 100% !important; max-width: none !important; }
            html.h5-mode { font-size: 50px !important; }
            html.h5-mode .card_top h3, html.h5-mode .reply-user-line h3 { font-size: 13.5px !important; }
            html.h5-mode .card_top .time, html.h5-mode .card_user_meta { font-size: 12px !important; }
            html.h5-mode h1, html.h5-mode .thread_title { font-size: 18px !important; line-height: 1.45 !important; }
            html.h5-mode .desc, html.h5-mode .desc p { font-size: 14.5px !important; line-height: 1.65 !important; }
            html.h5-mode .reply .desc, html.h5-mode .replylist .desc { font-size: 13.5px !important; line-height: 1.6 !important; }
            .desc img, .thread_imgs img, .thread_gallery_img, .replylist img, .threadlist.reply img,
            .topic_content img, .post-content img, .post_content img, .markdown-body img {
                max-width: min(100%, 460px) !important; max-height: 340px !important;
                width: auto !important; height: auto !important; object-fit: contain !important;
                border-radius: 6px; cursor: zoom-in !important;
            }
            .card_top img, img.avatar, img.imgt, img.icon {
                max-width: none !important; max-height: none !important; cursor: auto !important;
            }
            html body .desc img.lbw-img-zoomed,
            html body .thread_imgs img.lbw-img-zoomed,
            html body .thread_gallery_img.lbw-img-zoomed,
            html body .replylist img.lbw-img-zoomed,
            html body .threadlist.reply img.lbw-img-zoomed,
            html body .topic_content img.lbw-img-zoomed,
            html body .post-content img.lbw-img-zoomed,
            html body .post_content img.lbw-img-zoomed,
            html body .markdown-body img.lbw-img-zoomed {
                max-width: 100% !important; max-height: none !important;
                width: auto !important; height: auto !important;
                aspect-ratio: auto !important; flex: 0 0 100% !important;
                cursor: zoom-out !important;
            }
        `;
        page.head.append(style);
        bindImageZoom(page);

        const arrange = () => {
            const thread = page.querySelector('.cache_head, li.card[data-thread-id]')?.closest('.box');
            if (!thread) return false;
            const navMarker = page.querySelector('.app-search-form, .logo-img') || [...page.querySelectorAll('a')].find(link =>
                (link.textContent.trim() === '推送订阅' || link.textContent.trim() === '推送') && link.pathname === '/xianbao/1/');
            let header = navMarker;
            while (header?.parentElement && header.parentElement !== page.body &&
                !header.parentElement.contains(thread) && header.parentElement.getBoundingClientRect().height < 180) {
                header = header.parentElement;
            }
            header?.classList.add('lbw-frame-header');

            const hot = page.querySelector('[aria-label="热门内容"]');
            let sidebar = hot;
            while (sidebar?.parentElement && sidebar.parentElement !== page.body &&
                !sidebar.parentElement.contains(thread)) {
                sidebar = sidebar.parentElement;
            }
            const layout = sidebar?.parentElement;
            if (layout && layout !== page.body && layout.contains(thread)) {
                sidebar.classList.add('lbw-frame-sidebar');
                layout.classList.add('lbw-frame-layout');
                [...layout.children].find(child => child.contains(thread))?.classList.add('lbw-frame-main');
            }
            return true;
        };
        if (!arrange()) {
            const observer = new MutationObserver(() => {
                if (arrange()) observer.disconnect();
            });
            observer.observe(page.body, { childList: true, subtree: true });
        }
    }

    function openTopicPopup(url, label, opener) {
        if (popup) {
            const previousOpener = popup.opener;
            finishTopicPopup();
            opener = previousOpener;
        }
        const id = url.pathname.match(DETAIL_PATH)[1];
        const items = collectVisibleTopics();
        const index = items.findIndex(entry => entry.id === id);

        const control = document.createElement('dialog');
        control.className = 'lbw-topic-dialog';
        control.setAttribute('aria-label', '线报详情');
        const bar = document.createElement('div');
        bar.className = 'lbw-topic-toolbar';

        const navGroup = document.createElement('div');
        navGroup.className = 'lbw-topic-nav';
        const prevBtn = newButton();
        prevBtn.classList.add('lbw-topic-nav-btn');
        prevBtn.innerHTML = ICONS.chevronLeft;
        prevBtn.title = '上一条 (K)';
        prevBtn.setAttribute('aria-label', '上一条');
        prevBtn.addEventListener('click', () => navigateTopicPopup(-1));
        const nextBtn = newButton();
        nextBtn.classList.add('lbw-topic-nav-btn');
        nextBtn.innerHTML = ICONS.chevronRight;
        nextBtn.title = '下一条 (J)';
        nextBtn.setAttribute('aria-label', '下一条');
        nextBtn.addEventListener('click', () => navigateTopicPopup(1));
        navGroup.append(prevBtn, nextBtn);

        const heading = document.createElement('strong');
        heading.className = 'lbw-topic-title';
        heading.textContent = label || '线报详情';
        heading.title = heading.textContent;
        const move = newButton();
        move.classList.add('lbw-topic-move');
        const standalone = document.createElement('a');
        standalone.className = 'lbw-topic-ext';
        standalone.href = standaloneTopicUrl(url);
        standalone.target = '_blank';
        standalone.rel = 'noopener noreferrer';
        standalone.dataset.lbwStandalone = '1';
        standalone.innerHTML = ICONS.external;
        standalone.title = '在新标签页打开';
        standalone.setAttribute('aria-label', '在新标签页打开');
        const sep = document.createElement('span');
        sep.className = 'lbw-topic-sep';
        sep.setAttribute('aria-hidden', 'true');
        const close = newButton();
        close.classList.add('lbw-topic-close');
        close.innerHTML = ICONS.close;
        close.title = '关闭弹框 (Esc)';
        close.setAttribute('aria-label', '关闭弹框');
        close.addEventListener('click', dismissTopicPopup);
        bar.append(navGroup, heading, newProcessedButton(), move, standalone, sep, close);

        const frame = document.createElement('iframe');
        frame.title = '线报正文和回复';
        const status = document.createElement('p');
        status.className = 'lbw-topic-status';
        status.textContent = '加载中…';
        status.setAttribute('role', 'status');
        frame.addEventListener('load', () => {
            if (popup?.control !== control) return;
            const page = frame.contentDocument;
            if (!page?.body || !page.head) {
                status.textContent = '浏览器无法在弹框中显示此帖，可在新标签页查看。';
                return;
            }
            status.hidden = true;
            focusEmbeddedReader(page);
            page.addEventListener('keydown', event => handlePopupKeydown(event, true), true);
            page.addEventListener('click', event => {
                const link = event.target.closest?.('a');
                const next = sameSiteTopic(link);
                if (event.defaultPrevented || event.button !== 0 || !next) return;
                if (next.pathname === popup.url.pathname && next.search === popup.url.search && next.hash) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                openTopicPopup(next, topicTitle(link), opener);
            }, true);
        });
        control.append(bar, status, frame);
        control.addEventListener('cancel', event => {
            event.preventDefault();
            dismissTopicPopup();
        });
        control.addEventListener('click', event => {
            if (event.target !== control) return;
            const rect = control.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right ||
                event.clientY < rect.top || event.clientY > rect.bottom) dismissTopicPopup();
        });
        const keyHandler = event => handlePopupKeydown(event, false);
        document.addEventListener('keydown', keyHandler, true);
        popup = {
            id, title: label, url, control, frame, opener, base: location.href,
            items, index, navGroup, prevBtn, nextBtn, heading, standalone, status, keyHandler,
        };
        frame.src = url.href;
        document.body.append(control);
        document.documentElement.classList.add('lbw-topic-open');
        renderTopicActions();
        control.showModal();
        close.focus();
    }

    function interceptTopic(event, link) {
        if (link?.dataset.lbwStandalone || link?.hasAttribute('download')) return false;
        const url = sameSiteTopic(link);
        if (!url || (url.pathname === location.pathname && url.search === location.search && url.hash)) return false;
        const { modal, newTab } = readingPreferences();
        if (!modal && !newTab) return false;
        if (event.altKey || event.button > 1) return false;
        if (!modal && (event.button === 1 || event.ctrlKey || event.metaKey || event.shiftKey)) return false;
        event.preventDefault();
        event.stopImmediatePropagation();
        const title = topicTitle(link);
        const id = postId(link);
        if (id) markPostRead(id);
        const item = link.closest('tr, article, li');
        if (item) {
            rememberListingClassification(item, link);
            rememberPosition(item, link);
        }
        if (modal) openTopicPopup(url, title, link);
        else window.open(standaloneTopicUrl(url), '_blank', 'noopener,noreferrer');
        return true;
    }

    function isNativeLatestLink(link) {
        if (!link) return false;
        const text = link.textContent.trim();
        if (text !== '最新线报' && text !== '最新') return false;
        try {
            return new URL(link.href, location.href).pathname === '/';
        } catch {
            return false;
        }
    }

    function navigation() {
        const latest = [...document.querySelectorAll('.top_nav_scroll a, nav a, header a, a')].find(isNativeLatestLink);
        if (!latest) return;
        const allUrl = viewUrl(ALL);
        if (latest.href !== allUrl) latest.href = allUrl;

        const host = latest.parentElement.tagName === 'LI' ? latest.parentElement : latest;
        let after = host;
        const view = location.pathname === '/' ? currentView() : null;
        for (const category of [USEFUL, CONFIRMED, IRRELEVANT]) {
            let link = document.getElementById('lbw-tab-' + category);
            if (!link) {
                link = document.createElement('a');
                link.id = 'lbw-tab-' + category;
                link.className = 'lbw-tab';
                link.textContent = NAMES[category];
                if (host.tagName === 'LI') {
                    const li = document.createElement('li');
                    li.append(link);
                    after.insertAdjacentElement('afterend', li);
                } else {
                    after.insertAdjacentElement('afterend', link);
                }
            } else {
                const node = host.tagName === 'LI' ? (link.closest('li') || link) : link;
                if (node.parentElement !== after.parentElement) {
                    after.insertAdjacentElement('afterend', node);
                }
            }
            after = host.tagName === 'LI' ? (link.closest('li') || link) : link;
            const url = viewUrl(category);
            if (link.href !== url) link.href = url;
            const active = view === category;
            link.classList.toggle('nav_hov', active);
            if (active) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
            }
        }
        document.documentElement.classList.toggle('lbw-focused', !!view && view !== ALL);
        document.documentElement.classList.toggle('lbw-confirmed-view', view === CONFIRMED);
        document.documentElement.classList.toggle('lbw-filtered-view', view === IRRELEVANT);
        latest.classList.toggle('lbw-native-current', !!view && view !== ALL);
        if (location.pathname === '/') latest.classList.toggle('nav_hov', view === ALL);
    }

    function findFeed() {
        const latestTable = document.querySelector('.latest-feed-list[data-role="list-body"] table');
        if (latestTable?.tBodies[0]) {
            const rows = [...latestTable.tBodies[0].rows]
                .map(row => [row, row.querySelector(POST_LINK)])
                .filter(([, link]) => link && postId(link));
            return [latestTable, new Map(rows)];
        }
        const candidates = new Map();
        for (const link of document.querySelectorAll(POST_LINK)) {
            if (!postId(link)) continue;
            const item = link.closest('tr') ?? link.closest('article, li');
            if (!item) continue;
            const list = item.closest('table') ?? item.parentElement;
            if (!list || list.closest('aside, [aria-label="热门内容"]')) continue;
            if (!candidates.has(list)) candidates.set(list, new Map());
            const items = candidates.get(list);
            if (!items.has(item)) items.set(item, link);
        }
        const bySize = [...candidates].sort((a, b) => b[1].size - a[1].size);
        const chosen = bySize.find(([list]) => list.tagName === 'TABLE') ?? bySize[0];
        return chosen && chosen[1].size > 1 ? chosen : null;
    }

    const DAILY_STORE = 'lbw:today:v1';
    const LOAD_DELAY = 1300; // The native pagination handler has a 1,200 ms cooldown.
    const PAGE_BOUNDARY_ROWS = 12;
    const CST_OFFSET = 8 * 60 * 60 * 1000;
    const nativeTimes = new Map();
    const nativeSnippets = new Map();
    const nativeReplies = new Map();
    const rowTimes = new WeakMap();
    let displayDays = 0;
    let snapshot = null;
    let saveTimer;
    let loadTimer;
    let loadMarker;
    let failedPulses = 0;
    let queuedPosition = null;

    function dateKey(now = Date.now()) {
        return new Date(now + CST_OFFSET).toISOString().slice(0, 10);
    }

    function timeOf(value, now = Date.now()) {
        if (typeof value !== 'string') return null;
        const valueText = value.trim();
        const absolute = valueText.match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d)?)$/);
        if (absolute) return Date.parse(absolute[1] + 'T' + absolute[2] + '+08:00');
        const relative = valueText.match(/^(\d+)\s*(秒|分钟|小时|天)前$/);
        if (relative) {
            const unit = { 秒: 1000, 分钟: 60000, 小时: 3600000, 天: 86400000 };
            return now - Number(relative[1]) * unit[relative[2]];
        }
        if (/^(刚刚|几秒前)$/.test(valueText)) return now;
        if (valueText === '昨天') return Date.parse(dateKey(now - 86400000) + 'T12:00:00+08:00');
        const short = valueText.match(/^(\d\d)-(\d\d)(?: (\d\d:\d\d))?$/);
        if (short) {
            const currentDate = dateKey(now);
            const datePart = short[1] + '-' + short[2];
            const year = Number(currentDate.slice(0, 4)) - Number(datePart > currentDate.slice(5));
            return Date.parse(year + '-' + datePart + 'T' + (short[3] || '12:00') + ':00+08:00');
        }
        return null;
    }

    function watchNativeListTimes() {
        const page = unsafeWindow;
        const fetch = page.fetch;
        page.fetch = function (input, ...options) {
            const result = Reflect.apply(fetch, page, [input, ...options]);
            if (!isFilteredHome()) return result;
            let url;
            try {
                url = new URL(input?.url ?? String(input), location.href);
            } catch {
                return result;
            }
            if (url.origin === location.origin && url.pathname === '/api' && url.searchParams.get('cate') === '0') {
                // Observe responses to requests made by the site's own loader.
                result.then(response => response.ok ? response.clone().json() : null)
                    .then(payload => {
                        const items = payload?.data?.list ?? payload?.list;
                        if (!Array.isArray(items) || !isFilteredHome()) return;
                        for (const item of items) {
                            const { ID, time, Content, Reply } = item || {};
                            const idKey = String(ID);
                            const stamp = timeOf(time);
                            if (Number.isFinite(stamp)) nativeTimes.set(idKey, stamp);
                            if (Reply !== undefined && Number.isFinite(Number(Reply))) {
                                nativeReplies.set(idKey, Math.max(0, Number(Reply)));
                            }
                            if (typeof Content === 'string' && Content.trim()) {
                                const plain = clean(Content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
                                if (plain) nativeSnippets.set(idKey, plain.slice(0, 400));
                            }
                        }
                        scheduleRender();
                    }).catch(() => {});
            }
            return result;
        };
    }

    function todaySnapshot() {
        const day = dateKey();
        if (snapshot?.day === day) return snapshot;
        snapshot = { day, coveredTop: 0, rows: new Map() };
        try {
            const stored = JSON.parse(sessionStorage.getItem(DAILY_STORE) || 'null');
            if (stored?.day === day && Array.isArray(stored.rows)) {
                snapshot.coveredTop = Number(stored.coveredTop) || 0;
                for (const entry of stored.rows) {
                    if (/^\d+$/.test(entry.id) && typeof entry.title === 'string' &&
                        Number.isFinite(entry.stamp) && dateKey(entry.stamp) === day) {
                        snapshot.rows.set(entry.id, entry);
                    }
                }
            }
        } catch { /* The in-memory snapshot still works if session storage is unavailable. */ }
        return snapshot;
    }

    function saveSnapshot() {
        window.clearTimeout(saveTimer);
        try {
            const { day, coveredTop, rows } = todaySnapshot();
            sessionStorage.setItem(DAILY_STORE, JSON.stringify({ day, coveredTop, rows: [...rows.values()] }));
        } catch { /* Same-document navigation still reuses the loaded list. */ }
    }

    function makeCachedRow(entry) {
        const row = document.createElement('tr');
        row.dataset.lbwCached = entry.id;
        const titleCell = row.insertCell();
        const link = document.createElement('a');
        link.className = 'mini-link';
        link.href = '/t/' + entry.id + (/^#\d{1,5}$/.test(entry.hash) ? entry.hash : '');
        const title = document.createElement('span');
        title.className = 'mini-title' + (isPostRead(entry.id) ? ' is-read' : '');
        title.textContent = entry.title;
        link.append(title);
        titleCell.append(link);
        const time = row.insertCell();
        time.className = 'mini-time mini-time-force';
        time.textContent = chinaClock.format(entry.stamp);
        return [row, link];
    }

    const chinaClock = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });

    function reconcileToday(list, items) {
        const data = todaySnapshot();
        const live = new Map();
        const cached = new Map();
        for (const [row, link] of items) {
            const id = postId(link);
            if (row.dataset.lbwCached) {
                cached.set(id, [row, link]);
                continue;
            }
            if (!rowTimes.has(row)) {
                const time = row.querySelector('.mini-time');
                const ownText = time ? [...time.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim() : '';
                rowTimes.set(row, timeOf(time?.getAttribute('title')) ?? timeOf(ownText || time?.textContent));
            }
            const stamp = nativeTimes.get(id) ?? rowTimes.get(row) ?? data.rows.get(id)?.stamp;
            live.set(id, { row, link, stamp });
            if (Number.isFinite(stamp) && dateKey(stamp) === data.day) {
                const { title } = readListing(row, link);
                const hash = link.hash;
                const reply = replyCountFor(row, id, 0);
                const previous = data.rows.get(id);
                if (previous?.title !== title || previous?.hash !== hash || previous?.stamp !== stamp || previous?.reply !== reply) {
                    data.rows.set(id, { id, title, hash, stamp, reply });
                    window.clearTimeout(saveTimer);
                    saveTimer = window.setTimeout(saveSnapshot, 350);
                }
            }
        }

        for (const [id, [row]] of cached) {
            if (live.has(id) || !data.rows.has(id)) {
                row.remove();
                items.delete(row);
            }
        }
        const tbody = list.tBodies[0];
        let hasCachedRows = false;
        for (const entry of data.rows.values()) {
            if (live.has(entry.id)) continue;
            hasCachedRows = true;
            if (cached.has(entry.id)) continue;
            const [row, link] = makeCachedRow(entry);
            tbody.append(row);
            items.set(row, link);
        }
        if (hasCachedRows) {
            const order = [...items].sort(([, a], [, b]) => Number(postId(b)) - Number(postId(a)));
            let cursor = tbody.firstElementChild;
            for (const [row] of order) {
                if (row === cursor) cursor = cursor.nextElementSibling;
                else tbody.insertBefore(row, cursor);
            }
        }

        const cutoffDay = dateKey(Date.now() - displayDays * 86400000);
        const prefetchCutoff = dateKey(Date.now() - (displayDays + 1) * 86400000);
        const raw = [...live.entries()];
        const reachedBefore = boundary => raw.length >= PAGE_BOUNDARY_ROWS &&
            raw.slice(-PAGE_BOUNDARY_ROWS).every(([, { stamp }]) =>
                Number.isFinite(stamp) && dateKey(stamp) < boundary);
        const reachedSnapshot = displayDays === 0 && data.coveredTop > 0 && raw.some(([id]) => Number(id) <= data.coveredTop) &&
            (!raw.length || Number(raw[0][0]) >= data.coveredTop || data.rows.has(raw[0][0]));
        const tip = list.closest('.box')?.querySelector('[data-role="auto-load"]');
        const siteDone = tip?.dataset.state === 'done';
        const complete = reachedBefore(cutoffDay) || reachedSnapshot || siteDone;
        const prefetchComplete = reachedBefore(prefetchCutoff) || siteDone;
        const hasOlderLoaded = raw.some(([, { stamp }]) => Number.isFinite(stamp) && dateKey(stamp) < cutoffDay);
        if (displayDays === 0 && complete && raw.length) {
            const top = Math.max(...raw.map(([id]) => Number(id)));
            if (top > data.coveredTop) {
                data.coveredTop = top;
                saveSnapshot();
            }
        }
        updateDailyLoader(tip, prefetchComplete, raw.at(-1)?.[0]);
        return { live, day: data.day, cutoffDay, complete, prefetchComplete, siteDone, hasOlderLoaded };
    }

    function updateDailyLoader(tip, complete, tail) {
        if (!tip) return;
        if (loadMarker?.tip !== tip || loadMarker?.tail !== tail) {
            loadMarker = { tip, tail };
            failedPulses = 0;
        }
        tip.classList.toggle('lbw-prefetch-tip', !complete && failedPulses < 4 && tip.dataset.state !== 'error');
        tip.classList.toggle('lbw-prefetch-done', complete);
        if (complete || loadTimer !== undefined || failedPulses >= 4 ||
            document.hidden || tip.dataset.state === 'error') return;
        loadTimer = window.setTimeout(() => {
            loadTimer = undefined;
            if (document.hidden || !isFilteredHome() || currentView() === CONFIRMED || !tip.isConnected ||
                tip.classList.contains('lbw-prefetch-done')) return;
            if (tip.dataset.state !== 'loading') {
                failedPulses += 1;
                tip.dispatchEvent(new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true }));
            }
            scheduleRender();
        }, LOAD_DELAY);
    }

    function rememberPosition(item, link) {
        if (!isFilteredHome()) return;
        returnTopicId = postId(link);
        const position = { view: currentView(), id: returnTopicId, top: window.scrollY,
            offset: item.getBoundingClientRect().top };
        history.replaceState({ ...history.state, lbwPosition: position }, '');
        if (snapshot) saveSnapshot();
    }

    function restorePosition(items, complete) {
        if (!queuedPosition || queuedPosition.view !== currentView()) return;
        const { id, top, offset } = queuedPosition;
        const match = [...items].find(([row, link]) => postId(link) === id && !row.classList.contains('lbw-hidden'));
        if (!match && !complete) return;
        queuedPosition = null;
        window.requestAnimationFrame(() => {
            const row = match?.[0];
            window.scrollTo({ top: row?.isConnected ? window.scrollY + row.getBoundingClientRect().top - offset : top,
                behavior: 'instant' });
        });
    }

    function readListing(item, link) {
        const titleElement = link.querySelector('h2, h3, [data-title], [class*="title"]');
        const title = clean(titleElement?.textContent || link.getAttribute('title') || link.textContent);
        const snippets = [...item.querySelectorAll('p, [class*="excerpt"], [class*="summary"], [class*="snippet"]')]
            .map(element => element.textContent.trim()).filter(Boolean);
        const id = postId(link);
        const passive = id ? nativeSnippets.get(id) : null;
        if (passive && !snippets.includes(passive)) snippets.push(passive);
        return { title, snippets };
    }

    function placeRowButtons(item, link, id, category, view, entry, saved) {
        let slot = item.querySelector(':scope > .lbw-actions');
        let group = item.querySelector('.lbw-campaign-button');
        if (view === ALL) {
            slot?.remove();
            group?.remove();
            item.classList.remove('lbw-card-with-actions');
            return;
        }
        if (!group) {
            group = newButton();
            group.className = 'lbw-campaign-button';
            link.insertAdjacentElement('afterend', group);
        }
        group.hidden = true;
        if (!slot) {
            const isTableRow = item.tagName === 'TR';
            slot = document.createElement(isTableRow ? 'td' : 'div');
            slot.className = 'lbw-actions';
            if (!isTableRow) item.classList.add('lbw-card-with-actions');
            const controls = document.createElement('div');
            controls.className = 'lbw-row-controls';
            controls.append(newProcessedButton(), newButton());
            slot.append(controls);
            item.append(slot);
        }
        updateProcessedButton(slot.querySelector('.lbw-processed-button'), id, entry, null, saved);
        buttonFor(slot.querySelector('.lbw-row-controls').lastElementChild, id, category, entry);
    }

    let emptyNotice = null;
    let loadMoreBar = null;
    let lastDividerSig = '';

    function dayDividerLabel(day, todayDay) {
        if (day === todayDay) return '今天 · ' + day.slice(5);
        if (day === dateKey(Date.now() - 86400000)) return '昨天 · ' + day.slice(5);
        return day.slice(5);
    }

    function syncDayDividers(list, displayed, today) {
        const tbody = list.tBodies?.[0];
        if (!tbody) return;
        const plan = [];
        if (today && displayDays > 0) {
            const visible = displayed.filter(({ item }) => !item.classList.contains('lbw-hidden'));
            const days = visible.map(({ stamp }) => Number.isFinite(stamp) ? dateKey(stamp) : null);
            const hasOlder = days.some(day => day && day < today.day);
            if (hasOlder) {
                let currentDay = null;
                for (let i = 0; i < visible.length; i++) {
                    const day = days[i] || currentDay || today.day;
                    if (currentDay === null || day < currentDay) {
                        plan.push([visible[i].item, dayDividerLabel(day, today.day)]);
                        currentDay = day;
                    }
                }
            }
        }
        const sig = plan.map(([, label], idx) => idx + ':' + label).join('|');
        const existing = [...tbody.querySelectorAll(':scope > tr.lbw-day-divider')];
        if (sig === lastDividerSig && existing.length === plan.length &&
            plan.every(([row], idx) => existing[idx]?.nextElementSibling === row)) return;
        lastDividerSig = sig;
        for (const el of existing) el.remove();
        for (const [row, label] of plan) {
            const tr = document.createElement('tr');
            tr.className = 'lbw-day-divider';
            const td = document.createElement('td');
            td.colSpan = 3;
            td.textContent = label;
            tr.append(td);
            tbody.insertBefore(tr, row);
        }
    }

    function syncLoadMoreBar(anchor, view, today) {
        if (!loadMoreBar?.isConnected) {
            loadMoreBar = document.createElement('div');
            loadMoreBar.id = 'lbw-load-more';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lbw-load-more-btn';
            btn.onclick = () => {
                displayDays += 1;
                failedPulses = 0;
                render();
            };
            loadMoreBar.append(btn);
            anchor.insertAdjacentElement('afterend', loadMoreBar);
        }
        const show = (view === USEFUL || view === IRRELEVANT) && Boolean(today);
        loadMoreBar.hidden = !show;
        if (!show) return;
        const btn = loadMoreBar.firstElementChild;
        if (!today.complete) {
            btn.disabled = true;
            btn.textContent = '正在加载 ' + today.cutoffDay.slice(5) + '…';
        } else if (today.siteDone && !today.hasOlderLoaded) {
            btn.disabled = true;
            btn.textContent = '已没有更早的线报';
        } else {
            const nextDay = dateKey(Date.now() - (displayDays + 1) * 86400000);
            btn.disabled = false;
            btn.textContent = today.prefetchComplete ?
                '加载前一天（' + nextDay.slice(5) + '）' :
                '加载前一天（' + nextDay.slice(5) + ' · 预载中）';
        }
    }

    function renderFeed() {
        const view = currentView();
        if (view === CONFIRMED) return;
        const preferences = readingPreferences();
        const feed = findFeed();
        if (!feed) return;
        const [list, items] = feed;
        if (view === ALL) {
            for (const [item] of [...items]) {
                if (item.dataset.lbwCached) {
                    item.remove();
                    items.delete(item);
                }
            }
            const tip = list.closest('.box')?.querySelector('[data-role="auto-load"]');
            tip?.classList.remove('lbw-prefetch-tip', 'lbw-prefetch-done');
        }
        const today = view !== ALL && list.tagName === 'TABLE' && list.closest('.latest-feed-list') ?
            reconcileToday(list, items) : null;
        const displayed = [];
        const seen = new Set();
        for (const [item, link] of items) {
            const id = postId(link);
            syncRowReadState(id, link);
            const { title, snippets } = readListing(item, link);
            const reply = replyCountFor(item, id, 0);
            const classification = classifyForFeedback([title, ...snippets], 'listing');
            const automatic = classification.result;
            const category = categoryFor(id, automatic.category);
            const stamp = today?.live.get(id)?.stamp;
            const withinWindow = !Number.isFinite(stamp) || !today || dateKey(stamp) >= today.cutoffDay;
            const saved = view !== ALL && confirmedPost(id);
            const checked = view !== ALL && processed(id);
            const filteredProcessed = view === USEFUL && preferences.unread && checked;
            const filteredRead = view === USEFUL && unreadOnly && isPostRead(id);
            const shown = view === ALL || (withinWindow && view === category && !saved && !filteredProcessed && !filteredRead && !seen.has(id));
            seen.add(id);
            item.classList.toggle('lbw-hidden', !shown);
            item.classList.toggle('lbw-processed-row', checked && category === USEFUL);
            if (shown && view !== ALL) displayed.push({
                item, title, stamp: stamp ?? todaySnapshot().rows.get(id)?.stamp,
            });
            placeRowButtons(item, link, id, category, view,
                { title, hash: link.hash, reply, classification, surface: 'listing' }, saved);

            displayReplyCount(item, link, reply, shown && view !== ALL);
            displayClassification(item, link, automatic, shown && view !== ALL, category);
            item.dataset.lbwReady = '1';

            link.addEventListener('pointerdown', rememberOpenedCategory, { passive: true });
            link.addEventListener('click', rememberOpenedCategory, { passive: true });
        }
        applyCampaignGroups(displayed, preferences.fold);
        syncDayDividers(list, displayed, view === ALL ? null : today);
        if (!emptyNotice?.isConnected) {
            emptyNotice = document.createElement('p');
            emptyNotice.className = 'lbw-empty';
            emptyNotice.setAttribute('role', 'status');
            emptyNotice.textContent = '当前已载入的线报中暂无符合条件的内容。';
            list.insertAdjacentElement('afterend', emptyNotice);
        }
        const emptyText = view === USEFUL && unreadOnly ?
            '当前已载入的线报已全部阅读。' : '当前已载入的线报中暂无符合条件的内容。';
        if (emptyNotice.textContent !== emptyText) emptyNotice.textContent = emptyText;
        emptyNotice.hidden = view === ALL || displayed.length > 0;
        syncLoadMoreBar(emptyNotice, view, today);
        if (today) restorePosition(items, today.complete);
    }

    function rememberOpenedCategory(event) {
        if (event.type === 'click' ? event.detail !== 0 : event.button > 1) return;
        const link = event.currentTarget;
        const id = postId(link);
        if (id) markPostRead(id);
        const item = link.closest('tr, article, li');
        if (!item) return;
        rememberListingClassification(item, link);
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
            rememberPosition(item, link);
        }
    }

    function renderDetail(id) {
        bindImageZoom(document);
        const floorHash = location.hash.match(/^#(\d{1,5})$/)?.[1];
        const firstCard = (floorHash && document.querySelector(`li.card[data-thread-id="${id}"][data-floor="${floorHash}"], li.card[data-floor="${floorHash}"]`)) ||
            document.querySelector(`li.card[data-thread-id="${id}"][data-floor="1"]`) ||
            document.querySelector('li.card[data-floor="1"]') || document.querySelector('li.card');
        const cardTop = firstCard?.querySelector('.card_top');
        const title = document.querySelector('main h1, article h1, h1, article h2');
        const fallback = document.querySelector('main, article') ?? document.body;
        const headline = title?.textContent ?? document.title.replace(/\s*-\s*线报屋$/, '');
        const classification = topicClassification(id, headline);
        const category = categoryFor(id, classification.result.category);
        const entry = { title: headline, hash: location.hash, classification, surface: 'detail',
            readExcerpt: () => detailExcerpt(document, id, headline) };
        let control = document.getElementById('lbw-detail');
        if (control && (control.dataset.postId !== id || (cardTop && control.parentElement !== cardTop))) {
            control.remove();
            control = null;
        }
        if (!control) {
            control = document.createElement('div');
            control.id = 'lbw-detail';
            control.dataset.postId = id;
            const moveBtn = newButton();
            moveBtn.classList.add('lbw-topic-move');
            control.append(newProcessedButton(), moveBtn);
            if (cardTop) {
                control.classList.add('lbw-detail-inline');
                cardTop.append(control);
            } else if (title) {
                title.insertAdjacentElement('afterend', control);
            } else {
                fallback.prepend(control);
                control.classList.add('lbw-detail-floating');
            }
        }
        const saved = confirmedPost(id);
        const canCloseTab = new URLSearchParams(location.search).get(CLOSE_TAB_PARAM) === '1';
        updateProcessedButton(control.querySelector('.lbw-processed-button'), id, entry,
            canCloseTab ? () => finishFullDetail(id) : null, saved);
        const moveBtn = control.querySelector('.lbw-topic-move');
        moveBtn.hidden = Boolean(saved);
        const target = opposite(category);
        buttonFor(moveBtn, id, category, entry, target === IRRELEVANT ? '忽略' : '恢复');
    }

    function render() {
        navigation();
        if (location.pathname === '/') {
            renderFeed();
            renderConfirmedList();
            renderRefreshInterval();
            renderPreferences();
        }
        renderTopicActions();
        const id = location.pathname.match(DETAIL_PATH)?.[1];
        document.documentElement.classList.toggle('lbw-detail-page', Boolean(id));
        if (id) renderDetail(id);
        else document.getElementById('lbw-detail')?.remove();
    }

    function startInterface() {
        GM_addStyle(`
        [aria-controls="activities-drawer"], #activities-drawer { display: none !important; }
        .lbw-tab { position: relative; white-space: nowrap; text-decoration: none; }
        :not(.top_nav_scroll) > .lbw-tab { display: inline-flex; align-items: center; padding: 8px 10px;
            color: inherit; font-weight: 600; }
        :not(.top_nav_scroll) > .lbw-tab[aria-current="page"] { color: var(--primary, #1687ef); }
        :not(.top_nav_scroll) > .lbw-tab[aria-current="page"]::after { content: ''; position: absolute;
            bottom: 0; left: 50%; transform: translateX(-50%); width: 24px; height: 3px;
            border-radius: 999px; background: var(--primary, #1687ef); pointer-events: none; }
        .lbw-native-current::after { visibility: hidden !important; }
        html.h5-mode .top_nav_scroll > .lbw-tab { padding-inline: 8px !important; }
        .lbw-focused .card_table td .mini-avatar-wrap,
        html.h5-mode.lbw-focused .card_table td .mini-avatar-wrap { display: none !important; }
        .lbw-focused .latest-feed-list[data-role="list-body"] tbody > tr:not([data-lbw-ready]):not(.lbw-day-divider) {
            display: none !important; }
        html.lbw-focused .card_table td .mini-title:not(.is-read),
        html.lbw-focused .card_table td .mini-title.pushed:not(.is-read) { color: #333 !important; }
        html.lbw-focused .card_table td .mini-title.pushed.is-read,
        html.lbw-focused .card_table td .mini-title.is-read { color: #8c96a5 !important; }
        html.lbw-focused #lbw-confirmed-list .card_table td .mini-title,
        html.lbw-focused #lbw-confirmed-list .card_table td .mini-title.is-read { color: #333 !important; }
        html.pc-mode.lbw-focused .pc-side { display: none !important; }
        html.pc-mode.lbw-focused .pc-shell { grid-template-columns: minmax(0, 920px) !important;
            justify-content: center !important; }
        html.pc-mode.lbw-focused .pc-main,
        html.pc-mode.lbw-focused .body_row,
        html.pc-mode.lbw-focused .body_row > .box { width: 100% !important; max-width: 920px !important;
            margin-inline: auto !important; }
        .lbw-focused .bottom-coupon { display: none !important; }
        html.lbw-focused .latest-feed-head .push-subscribe-entry { display: none !important; }
        html.lbw-focused .cache_head.latest-feed-head,
        html.pc-mode.lbw-focused .cache_head.latest-feed-head { display: flex !important;
            align-items: center !important; justify-content: space-between !important; gap: 12px !important; }
        html.lbw-focused .cache_head.latest-feed-head .latest-feed-bar { margin-inline-start: auto !important;
            justify-content: flex-end !important; }
        .lbw-unread-filter { flex-shrink: 0; }
        .lbw-unread-filter button { height: 24px; padding: 0 9px; font-size: 12px; }
        html.lbw-focused .latest-feed-status { display: none !important; }
        html.lbw-focused .card_table td:first-child { white-space: nowrap !important; overflow: hidden !important; }
        html.lbw-focused .card_table td:first-child > a.mini-link { display: inline-flex !important;
            width: auto !important; max-width: 100%; vertical-align: middle; }
        html.lbw-focused .card_table td:first-child:has(.lbw-campaign-button:not([hidden])) > a.mini-link {
            max-width: calc(100% - 76px) !important; }
        html.lbw-focused .card_table td:first-child:has(.lbw-classification-badges) > a.mini-link {
            max-width: calc(100% - 90px) !important; }
        html.lbw-focused .card_table td:first-child:has(.lbw-campaign-button:not([hidden])):has(.lbw-classification-badges) > a.mini-link {
            max-width: calc(100% - 160px) !important; }
        html.lbw-focused .card_table tbody > tr:not(.lbw-day-divider) { transition: background-color .1s ease; }
        html.lbw-focused .card_table tbody > tr:not(.lbw-day-divider):hover { background-color: #f8fafd; }
        .lbw-focused .card_table td.mini-time,
        #lbw-confirmed-list td.mini-time { width: auto !important; max-width: none !important;
            overflow: visible !important; text-overflow: clip !important; white-space: nowrap !important;
            padding-inline-start: 10px !important; font-variant-numeric: tabular-nums; }
        .lbw-reply-count { display: inline-flex; align-items: center; gap: 2px; margin-inline-end: 8px;
            color: #7b8ca0; font: 500 11.5px/1 system-ui, -apple-system, sans-serif;
            font-variant-numeric: tabular-nums; vertical-align: -1px; white-space: nowrap; }
        .lbw-reply-count svg { flex-shrink: 0; opacity: .82; }
        .lbw-hidden, #lbw-confirmed-list[hidden], #lbw-load-more[hidden],
        .lbw-confirmed-view .latest-feed-list[data-role="list-body"],
        .lbw-confirmed-view [data-role="auto-load"], .lbw-confirmed-view #lbw-load-more,
        .lbw-confirmed-view .lbw-empty:not(#lbw-confirmed-list .lbw-empty),
        .lbw-confirmed-view .latest-feed-status, .lbw-confirmed-view .latest-feed-countdown,
        .lbw-confirmed-view .lbw-refresh-interval, .lbw-confirmed-view .latest-feed-refresh,
        .lbw-confirmed-view .latest-feed-head .push-subscribe-entry {
            display: none !important;
        }
        html.lbw-confirmed-view .cache_head.latest-feed-head .latest-feed-bar { width: 100% !important;
            margin-inline-start: 0 !important; justify-content: space-between !important; }
        .lbw-confirmed-summary { font: 500 12.5px/1 system-ui, -apple-system, sans-serif;
            color: #526478; font-variant-numeric: tabular-nums; margin-inline-end: auto; white-space: nowrap; }
        #lbw-confirmed-list { margin-top: 14px; }
        #lbw-confirmed-list table { width: 100%; }
        #lbw-confirmed-list .card_table td:first-child { padding-inline-start: 14px !important; }
        #lbw-confirmed-list td.lbw-actions { width: 48px !important; min-width: 48px; }
        #lbw-confirmed-list .mini-time { white-space: nowrap; }
        .lbw-archive-group + .lbw-archive-group { margin-top: 14px; }
        .lbw-archive-card { background: #fff; border: 1px solid #e6edf4; border-radius: 12px;
            overflow: hidden; box-shadow: 0 1px 3px rgba(15, 29, 46, .04); }
        .lbw-archive-card .vlist { background: transparent !important; border: 0 !important;
            box-shadow: none !important; margin: 0 !important; padding: 0 !important; border-radius: 0 !important; }
        .lbw-archive-head { display: flex; justify-content: space-between; align-items: center;
            padding: 8px 14px; background: #f8fafc; border-bottom: 1px solid #edf2f7;
            font: 600 12.5px/1.4 system-ui, -apple-system, sans-serif; color: #475569; }
        .lbw-archive-title { display: inline-flex; align-items: center; gap: 6px; }
        .lbw-archive-count { display: inline-flex; align-items: center; justify-content: center;
            min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px;
            background: #e9eff5; color: #526478; font-size: 11px; font-weight: 600;
            font-variant-numeric: tabular-nums; }
        .lbw-broom-btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px;
            min-width: 24px; height: 24px; padding: 0 5px; border: 1px solid transparent;
            border-radius: 6px; background: transparent; color: #7b8ca0;
            font: 12px/1 system-ui, -apple-system, sans-serif; cursor: pointer; transition: all .12s; }
        .lbw-broom-btn:hover { color: #475569; background: #e8eff6; }
        .lbw-broom-btn.is-armed { padding: 0 8px; border-color: #f3c4c4; background: #fef2f2;
            color: #b91c1c; font-weight: 550; }
        .lbw-day-divider td { padding: 7px 15px !important; background: #f6f8fb; color: #64748b;
            font: 600 12px/1.3 system-ui, -apple-system, sans-serif; border-top: 1px solid #e9eef4;
            border-bottom: 1px solid #e9eef4; }
        #lbw-load-more { display: flex; justify-content: center; padding: 14px 0 8px; }
        .lbw-load-more-btn { height: 32px; padding: 0 16px; border: 1px solid #d6e0ea; border-radius: 8px;
            background: #fff; color: #3b5169; font: 12.5px/1 system-ui, -apple-system, sans-serif;
            cursor: pointer; transition: background-color .12s, border-color .12s; }
        .lbw-load-more-btn:hover:not(:disabled) { border-color: #9bb5cf; background: #f4f8fc; color: #0877df; }
        .lbw-load-more-btn:disabled { border-color: transparent; background: transparent; color: #8c9aab; cursor: default; }

        .lbw-focused [aria-label="热门内容"], .lbw-focused [aria-label="订阅推送"] {
            display: none !important; }
        .lbw-native-countdown { display: none !important; }
        .lbw-refresh-interval { grid-column: auto; display: inline-flex; align-items: center; gap: 6px;
            white-space: nowrap; font-size: 12px; color: #64748b; }
        .lbw-refresh-interval::before { content: ''; width: 6px; height: 6px; border-radius: 50%;
            background: #10b981; flex-shrink: 0; }
        .lbw-move { box-sizing: border-box; display: inline-grid; place-items: center;
            flex: 0 0 28px; width: 28px; height: 28px; margin: 0; padding: 0; vertical-align: middle;
            border-radius: 6px; background: transparent; border: 1px solid transparent;
            color: #64748b; cursor: pointer;
            transition: opacity .12s ease, background-color .12s ease, color .12s ease, border-color .12s ease; }
        .lbw-move svg { display: block; flex-shrink: 0; }
        .lbw-move:hover, .lbw-move:focus-visible {
            border-color: #cbd8e6; color: #0877df; background-color: #edf5fa; }
        .lbw-move[data-target="irrelevant"]:hover, .lbw-move[data-target="irrelevant"]:focus-visible {
            border-color: #fecaca; color: #dc2626; background-color: #fef2f2; }
        .lbw-move[data-target="useful"]:hover, .lbw-move[data-target="useful"]:focus-visible {
            border-color: #93ccb4; color: #146347; background-color: #e6f4ee; }
        table tr > td.lbw-actions { box-sizing: border-box; width: 76px !important;
            min-width: 76px; padding: 0 10px 0 4px !important; text-align: end !important;
            vertical-align: middle !important; white-space: nowrap;
            overflow: visible !important; text-overflow: clip !important; }
        html.lbw-filtered-view table tr > td.lbw-actions { width: 48px !important; min-width: 48px; }
        td.lbw-actions .lbw-move { opacity: .30; }
        @media (hover: none), (pointer: coarse) {
            td.lbw-actions .lbw-move { opacity: .82; }
        }
        html.h5-mode.lbw-focused .card_table td.mini-time { padding-inline-end: 6px !important; }
        html.h5-mode.lbw-focused table tr > td.lbw-actions { width: 64px !important; min-width: 64px;
            padding: 0 6px 0 2px !important; }
        html.h5-mode.lbw-filtered-view table tr > td.lbw-actions,
        html.h5-mode #lbw-confirmed-list td.lbw-actions { width: 42px !important; min-width: 42px; }
        tr:hover td.lbw-actions .lbw-move, tr:focus-within td.lbw-actions .lbw-move,
        td.lbw-actions .lbw-move:focus-visible, td.lbw-actions .lbw-processed-button[aria-pressed="true"] {
            opacity: 1; }
        .lbw-row-controls { display: flex; gap: 3px; justify-content: flex-end; align-items: center; }
        .lbw-processed-button[aria-pressed="true"] { color: #d97706; background: #fef7e6; border-color: #f6d899; }
        .lbw-processed-button[aria-pressed="true"]:hover { color: #b45309; background: #fdeec9; border-color: #f2c97d; }
        .lbw-processed-row .mini-title { opacity: .65; }
        .lbw-move[hidden], .lbw-campaign-button[hidden] { display: none !important; }
        .lbw-campaign-button { box-sizing: border-box; display: inline-flex; align-items: center;
            margin-inline-start: 6px; padding: 1px 6px; border: 1px solid #e2e8f0; border-radius: 999px;
            background: #f8fafc; color: #475569; font: 500 11px/1.45 system-ui, -apple-system, sans-serif;
            vertical-align: 1px; white-space: nowrap; cursor: pointer; transition: all .12s ease; }
        .lbw-campaign-button:hover { border-color: #cbd5e1; background: #eef4fa; color: #0877df; }
        .lbw-card-with-actions { position: relative; padding-inline-end: 82px !important; }
        .lbw-card-with-actions > .lbw-actions { position: absolute; inset-inline-end: 8px;
            top: 50%; transform: translateY(-50%); }
        .lbw-focused [data-role="auto-load"].lbw-prefetch-tip { position: fixed !important;
            inset: auto auto 0 0 !important; width: 1px !important; height: 1px !important;
            padding: 0 !important; margin: 0 !important; overflow: hidden; opacity: 0; pointer-events: none; }
        .lbw-focused [data-role="auto-load"].lbw-prefetch-done { position: fixed !important;
            inset: calc(100vh + 200px) auto auto 0 !important; visibility: hidden !important; }
        .lbw-settings-button { display: inline-flex; align-items: center; gap: 4px;
            padding: 4px 8px; margin-inline-start: 4px; border: 0; border-radius: 6px;
            background: transparent; color: #465a72; font: 500 12px/1 system-ui, -apple-system, sans-serif;
            cursor: pointer; white-space: nowrap; transition: background-color .12s, color .12s; }
        .lbw-settings-button svg { flex-shrink: 0; opacity: .85; }
        .lbw-settings-button:hover { background: #edf4fb; color: #0877df; }
        .lbw-settings-open, .lbw-settings-open body { overflow: hidden !important; }
        dialog.lbw-settings-dialog { box-sizing: border-box; position: fixed; inset: 0; margin: auto;
            display: flex; flex-direction: column; width: min(540px, calc(100vw - 24px));
            max-height: min(86dvh, 680px); max-width: none; padding: 0;
            border: 1px solid #d9e2ec; border-radius: 14px; background: #fff;
            color: #1f2d3d; font: 13.5px/1.5 system-ui, -apple-system, sans-serif;
            box-shadow: 0 20px 48px rgba(15, 29, 46, .22), 0 2px 8px rgba(15, 29, 46, .08);
            overflow: hidden; animation: lbw-modal-in .14s ease-out; }
        dialog.lbw-settings-dialog:not([open]) { display: none; }
        dialog.lbw-settings-dialog::backdrop { background: rgba(15, 29, 46, .42); backdrop-filter: blur(2px); }
        @keyframes lbw-modal-in { from { opacity: 0; transform: translateY(6px) scale(.985); } }
        @media (prefers-reduced-motion: reduce) {
            dialog.lbw-settings-dialog, dialog.lbw-topic-dialog { animation: none; }
        }
        .lbw-settings-head { display: flex; justify-content: space-between; align-items: center;
            gap: 10px; padding: 13px 18px; border-bottom: 1px solid #ebf0f5; }
        .lbw-settings-head-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
        .lbw-settings-head h2 { margin: 0; font: 650 16px/1.3 system-ui, -apple-system, sans-serif; color: #162230; }
        .lbw-hit-pill { display: inline-flex; align-items: center; height: 22px; padding: 0 8px;
            border-radius: 99px; background: #eef4fa; color: #365270;
            font: 550 11.5px/1 system-ui, -apple-system, sans-serif; font-variant-numeric: tabular-nums;
            white-space: nowrap; }
        .lbw-hit-pill[hidden] { display: none; }
        .lbw-settings-close { display: inline-grid; place-items: center; width: 28px; height: 28px;
            padding: 0; border: 0; border-radius: 7px; background: transparent; color: #64748b;
            cursor: pointer; transition: background-color .12s, color .12s; }
        .lbw-settings-close:hover { background: #f1f5f9; color: #1e293b; }
        .lbw-settings-body { flex: 1 1 auto; overflow-y: auto; padding: 4px 18px 14px; }
        .lbw-settings-section { padding: 12px 0; border-bottom: 1px solid #eef2f6; }
        .lbw-settings-row-head { display: flex; justify-content: space-between; align-items: center;
            gap: 10px; margin-bottom: 9px; flex-wrap: wrap; }
        .lbw-label-group { display: inline-flex; align-items: center; gap: 6px; }
        .lbw-unlimited-pill { display: inline-flex; align-items: center; height: 19px; padding: 0 6px;
            border-radius: 99px; background: #f1f5f9; color: #64748b;
            font: 500 11px/1 system-ui, -apple-system, sans-serif; }
        .lbw-unlimited-pill[hidden] { display: none; }
        .lbw-settings-inline { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .lbw-settings-label { font-size: 13px; font-weight: 600; color: #334155; }
        .lbw-field-warn { font-size: 11.5px; font-weight: 550; color: #b45309; background: #fef3c7;
            padding: 2px 7px; border-radius: 99px; }
        .lbw-field-warn[hidden] { display: none; }
        .lbw-topics-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
        .lbw-topics-grid .lbw-chip { justify-content: center; padding: 0 6px; }
        .lbw-chip-check { flex-shrink: 0; }
        .lbw-chip-grid { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        .lbw-chip { position: relative; box-sizing: border-box; display: inline-flex; align-items: center;
            gap: 4px; height: 29px; padding: 0 10px; border: 1px solid #dce4ec; border-radius: 7px;
            background: #fff; color: #475569; font: 12.5px/1 system-ui, -apple-system, sans-serif;
            cursor: pointer; transition: background-color .12s, border-color .12s, color .12s; }
        .lbw-chip:hover { border-color: #b8c7d6; background: #f8fafc; }
        .lbw-chip-include[aria-pressed="true"] { background: #e6f4ee; border-color: #93ccb4; color: #146347; font-weight: 550; }
        .lbw-chip-remove { font-size: 13px; line-height: 1; opacity: .65; }
        .lbw-bank-grid .lbw-chip { padding: 0 9px; }
        .lbw-bank-sep { align-self: center; width: 1px; height: 14px; margin: 0 2px; background: #dce4ec; flex-shrink: 0; }
        .lbw-bank-add { box-sizing: border-box; height: 29px; min-width: 96px; width: 96px; padding: 0 8px;
            border: 1px dashed #cbd5e1; border-radius: 7px; background: #fafcff; color: #334155;
            font: 12.5px/1 system-ui, -apple-system, sans-serif; outline: none; transition: border-color .12s, width .15s; }
        .lbw-bank-add:focus { width: 126px; border-style: solid; border-color: #166549; background: #fff; }
        .lbw-bank-add.is-invalid { border-style: solid; border-color: #dc2626; background: #fef2f2;
            box-shadow: 0 0 0 2px rgba(220, 38, 38, .12); }
        .lbw-bank-error { margin: 7px 0 0; font-size: 12px; color: #b91c1c; }
        .lbw-bank-error[hidden] { display: none; }
        .lbw-segmented { display: inline-flex; padding: 2px; border-radius: 8px; background: #f1f5f9; gap: 2px; }
        .lbw-segmented button { display: inline-flex; align-items: center; gap: 4px; height: 26px;
            padding: 0 10px; border: 0; border-radius: 6px; background: transparent; color: #475569;
            font: 12px/1 system-ui, -apple-system, sans-serif; cursor: pointer; white-space: nowrap;
            transition: background-color .12s, color .12s, box-shadow .12s; }
        .lbw-segmented button:hover { color: #1e293b; }
        .lbw-segmented button[aria-selected="true"], .lbw-segmented button[aria-checked="true"] {
            background: #fff; color: #0f172a; font-weight: 600;
            box-shadow: 0 1px 2px rgba(15, 23, 42, .08); }
        .lbw-seg-count { display: inline-flex; align-items: center; justify-content: center;
            min-width: 15px; height: 15px; padding: 0 4px; border-radius: 99px;
            background: #dcf2e7; color: #146347; font: 600 10.5px/1 system-ui, sans-serif; }
        .lbw-seg-count[hidden] { display: none; }
        .lbw-settings-more { padding: 12px 0 2px; }
        .lbw-settings-more > summary { display: flex; justify-content: space-between; align-items: center;
            list-style: none; cursor: pointer; user-select: none; }
        .lbw-settings-more > summary::-webkit-details-marker { display: none; }
        .lbw-more-trigger { display: inline-flex; align-items: center; gap: 5px; }
        .lbw-chevron { color: #64748b; transition: transform .14s ease-out; flex-shrink: 0; }
        .lbw-settings-more[open] .lbw-chevron { transform: rotate(90deg); }
        .lbw-settings-more[open] .lbw-more-meta { display: none; }
        .lbw-more-meta { font-size: 12px; color: #64748b; }
        .lbw-more-content { padding-top: 8px; display: flex; flex-direction: column; }
        .lbw-more-group { display: flex; flex-direction: column; gap: 8px; padding: 10px 0;
            border-bottom: 1px solid #eef2f6; }
        .lbw-more-group:first-child { padding-top: 2px; }
        .lbw-more-group:last-child { padding-bottom: 2px; border-bottom: 0; }
        .lbw-more-group.lbw-settings-inline { flex-direction: row; }
        .lbw-more-sublabel { font-size: 12.5px; font-weight: 600; color: #475569; }
        .lbw-words-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .lbw-words-grid label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #475569; }
        .lbw-words-grid textarea { box-sizing: border-box; width: 100%; min-height: 68px; padding: 6px 8px;
            border: 1px solid #d8e1ea; border-radius: 7px; background: #fafcff; color: #1e293b;
            font: 12.5px/1.45 system-ui, -apple-system, sans-serif; resize: none;
            transition: border-color .12s, box-shadow .12s, background-color .12s; }
        .lbw-words-grid textarea::placeholder { color: #94a3b8; }
        .lbw-words-grid textarea:focus { outline: none; border-color: #166549; background: #fff;
            box-shadow: 0 0 0 3px rgba(22, 101, 73, .1); }
        .lbw-more-foot { display: flex; justify-content: space-between; align-items: center; gap: 10px;
            flex-wrap: wrap; padding-top: 2px; }
        .lbw-switch-row { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px;
            color: #334155; cursor: pointer; user-select: none; }
        .lbw-switch-row input { accent-color: #166549; margin: 0; }
        .lbw-switch-row.is-disabled { opacity: .45; cursor: not-allowed; }
        .lbw-foot-actions { display: flex; align-items: center; gap: 6px; }
        .lbw-ghost-btn { display: inline-flex; align-items: center; gap: 4px; height: 27px; padding: 0 9px;
            border: 1px solid #dce4ec; border-radius: 7px; background: #fff; color: #475569;
            font: 12px/1 system-ui, -apple-system, sans-serif; cursor: pointer; }
        .lbw-ghost-btn:hover { border-color: #b8c7d6; color: #0f172a; background: #f8fafc; }
        .lbw-settings-status { font-size: 12px; color: #166549; opacity: 0; transition: opacity .18s; white-space: nowrap; }
        .lbw-settings-status.is-visible { opacity: 1; }
        .lbw-settings-status.is-error { color: #b91c1c; }
        .lbw-classification-badges { display: inline-flex; align-items: center; gap: 4px;
            margin-inline-start: 6px; vertical-align: middle; }
        .lbw-badge { display: inline-block; padding: 1px 5px; border-radius: 4px;
            background: #f5efe4; color: #7c581c; font: 500 11px/1.45 system-ui, -apple-system, sans-serif;
            white-space: nowrap; }
        .lbw-topic-open, .lbw-topic-open body { overflow: hidden !important; }
        dialog.lbw-topic-dialog { box-sizing: border-box; position: fixed; inset: 0; margin: auto;
            display: grid; grid-template-rows: auto minmax(0, 1fr); width: min(820px, 86vw);
            height: min(720px, 82dvh); max-width: none; max-height: none; padding: 0;
            border: 1px solid #d9e2ec; border-radius: 14px; background: #fff;
            color: #1f2d3d; overflow: hidden;
            box-shadow: 0 20px 48px rgba(15, 29, 46, .22), 0 2px 8px rgba(15, 29, 46, .08);
            animation: lbw-modal-in .14s ease-out; }
        dialog.lbw-topic-dialog:not([open]) { display: none; }
        dialog.lbw-topic-dialog::backdrop { background: rgba(15, 29, 46, .42); backdrop-filter: blur(2px); }
        .lbw-topic-toolbar { display: flex; align-items: center; gap: 6px; padding: 10px 14px;
            border-bottom: 1px solid #eef2f6; background: #fff;
            font: 13.5px/1.3 system-ui, -apple-system, sans-serif; }
        .lbw-topic-nav { display: inline-flex; align-items: center; gap: 2px; margin-inline-end: 2px; flex-shrink: 0; }
        .lbw-topic-nav[hidden] { display: none !important; }
        .lbw-topic-nav-btn { flex: 0 0 26px; width: 26px; height: 26px; border-radius: 6px; color: #64748b; }
        .lbw-topic-nav-btn:disabled { opacity: .28; cursor: default; pointer-events: none; }
        .lbw-topic-title { flex: 1 1 8ch; min-width: 0; overflow: hidden;
            white-space: nowrap; text-overflow: ellipsis; font-size: 14.5px; font-weight: 600; color: #162230; }
        .lbw-topic-move { flex: 0 0 auto; width: auto; height: 28px; padding: 0 10px;
            border: 1px solid #dce4ec; border-radius: 7px; background: #fff; color: #475569;
            font: 500 12px/1 system-ui, -apple-system, sans-serif; white-space: nowrap; }
        .lbw-topic-ext { box-sizing: border-box; display: inline-grid; place-items: center;
            flex: 0 0 28px; width: 28px; height: 28px; border-radius: 7px; color: #64748b;
            text-decoration: none; transition: background-color .12s, color .12s; }
        .lbw-topic-ext:hover, .lbw-topic-ext:focus-visible { background: #f1f5f9; color: #0877df; }
        .lbw-topic-sep { width: 1px; height: 16px; margin: 0 2px; background: #e2e8f0; flex-shrink: 0; }
        .lbw-topic-close { border: 0; border-radius: 7px; color: #64748b; }
        .lbw-topic-close:hover, .lbw-topic-close:focus-visible { border-color: transparent; background: #f1f5f9; color: #1e293b; }
        .lbw-topic-status { position: absolute; inset: 70px 12px auto; text-align: center;
            pointer-events: none; color: #465d75; font-size: 14px; }
        .lbw-topic-dialog iframe { display: block; width: 100%; height: 100%; border: 0; }
        @media (max-width: 600px) {
            dialog.lbw-topic-dialog { width: 96vw; height: 90dvh; }
            dialog.lbw-settings-dialog { width: calc(100vw - 16px); max-height: 90dvh; }
            .lbw-topics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            .lbw-words-grid { grid-template-columns: 1fr; }
        }
        .lbw-empty { padding: 18px; margin: 0; color: #667385; text-align: center; }
        .card_top:has(> #lbw-detail) { display: flex !important; align-items: center !important; gap: 8px; }
        .card_top:has(> #lbw-detail) > .card_user_info { flex: 1 1 auto; min-width: 0; }
        #lbw-detail { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #dce4ec;
            border-radius: 9px; padding: 4px 7px; margin: 5px 0 9px; background: #fff;
            color: #334155; box-shadow: 0 2px 8px rgba(15, 29, 46, .08); }
        #lbw-detail.lbw-detail-inline { margin: 0 0 0 auto; padding: 0; border: 0; background: transparent;
            box-shadow: none; flex-shrink: 0; }
        #lbw-detail.lbw-detail-floating { position: fixed; top: 110px; right: 14px; z-index: 20; }
        html.lbw-detail-page .desc img, html.lbw-detail-page .thread_imgs img,
        html.lbw-detail-page .thread_gallery_img, html.lbw-detail-page .replylist img,
        html.lbw-detail-page .threadlist.reply img, html.lbw-detail-page .topic_content img,
        html.lbw-detail-page .post-content img, html.lbw-detail-page .post_content img,
        html.lbw-detail-page .markdown-body img {
            max-width: min(100%, 460px) !important; max-height: 340px !important;
            width: auto !important; height: auto !important; object-fit: contain !important;
            border-radius: 6px; cursor: zoom-in !important;
        }
        html.lbw-detail-page .card_top img, html.lbw-detail-page img.avatar,
        html.lbw-detail-page img.imgt, html.lbw-detail-page img.icon {
            max-width: none !important; max-height: none !important; cursor: auto !important;
        }
        html.lbw-detail-page body .desc img.lbw-img-zoomed,
        html.lbw-detail-page body .thread_imgs img.lbw-img-zoomed,
        html.lbw-detail-page body .thread_gallery_img.lbw-img-zoomed,
        html.lbw-detail-page body .replylist img.lbw-img-zoomed,
        html.lbw-detail-page body .threadlist.reply img.lbw-img-zoomed,
        html.lbw-detail-page body .topic_content img.lbw-img-zoomed,
        html.lbw-detail-page body .post-content img.lbw-img-zoomed,
        html.lbw-detail-page body .post_content img.lbw-img-zoomed,
        html.lbw-detail-page body .markdown-body img.lbw-img-zoomed {
            max-width: 100% !important; max-height: none !important;
            width: auto !important; height: auto !important;
            aspect-ratio: auto !important; flex: 0 0 100% !important;
            cursor: zoom-out !important;
        }

        /* === 深色模式适配（原生跟随 html[data-theme="dark"]） === */
        html[data-theme="dark"].lbw-focused .card_table td .mini-title:not(.is-read),
        html[data-theme="dark"].lbw-focused .card_table td .mini-title.pushed:not(.is-read),
        html[data-theme="dark"].lbw-focused #lbw-confirmed-list .card_table td .mini-title,
        html[data-theme="dark"].lbw-focused #lbw-confirmed-list .card_table td .mini-title.is-read {
            color: #e8ecf2 !important; }
        html[data-theme="dark"].lbw-focused .card_table td .mini-title.pushed.is-read,
        html[data-theme="dark"].lbw-focused .card_table td .mini-title.is-read { color: #6f7785 !important; }
        html[data-theme="dark"].lbw-focused .card_table tbody > tr:not(.lbw-day-divider):hover {
            background-color: rgba(255, 255, 255, .04); }
        html[data-theme="dark"] .lbw-reply-count { color: #8d96a6; }
        html[data-theme="dark"] .lbw-badge { background: #302819; color: #e5b769; }
        html[data-theme="dark"] .lbw-campaign-button { background: #2b2d31; border-color: #3f434a; color: #cbd2dc; }
        html[data-theme="dark"] .lbw-campaign-button:hover { background: #343840; border-color: #525965; color: #60a5fa; }
        html[data-theme="dark"] .lbw-day-divider td { background: #1c1d20 !important; color: #9ca3af !important;
            border-top-color: #2e3036 !important; border-bottom-color: #2e3036 !important; }
        html[data-theme="dark"] .lbw-load-more-btn { background: #26272b; border-color: #3a3d45; color: #d1d5db; }
        html[data-theme="dark"] .lbw-load-more-btn:hover:not(:disabled) {
            background: #30333a; border-color: #525866; color: #60a5fa; }
        html[data-theme="dark"] .lbw-load-more-btn:disabled { color: #6b7280; }
        html[data-theme="dark"] .lbw-refresh-interval,
        html[data-theme="dark"] .lbw-confirmed-summary { color: #9ca3af; }
        html[data-theme="dark"] .lbw-settings-button { color: #cbd2dc; }
        html[data-theme="dark"] .lbw-settings-button:hover { background: rgba(255, 255, 255, .08); color: #60a5fa; }
        html[data-theme="dark"] .lbw-move { color: #9ca3af; }
        html[data-theme="dark"] .lbw-move:hover, html[data-theme="dark"] .lbw-move:focus-visible {
            background-color: rgba(255, 255, 255, .08); border-color: #464a53; color: #60a5fa; }
        html[data-theme="dark"] .lbw-move[data-target="irrelevant"]:hover,
        html[data-theme="dark"] .lbw-move[data-target="irrelevant"]:focus-visible {
            background-color: rgba(239, 68, 68, .15); border-color: rgba(239, 68, 68, .35); color: #f87171; }
        html[data-theme="dark"] .lbw-move[data-target="useful"]:hover,
        html[data-theme="dark"] .lbw-move[data-target="useful"]:focus-visible {
            background-color: rgba(16, 185, 129, .15); border-color: rgba(16, 185, 129, .35); color: #34d399; }
        html[data-theme="dark"] .lbw-processed-button[aria-pressed="true"] {
            color: #f59e0b; background: rgba(245, 158, 11, .16); border-color: rgba(245, 158, 11, .35); }
        html[data-theme="dark"] .lbw-processed-button[aria-pressed="true"]:hover {
            color: #fbbf24; background: rgba(245, 158, 11, .24); border-color: rgba(245, 158, 11, .5); }
        html[data-theme="dark"] .lbw-archive-card { background: #222225; border-color: #34363c;
            box-shadow: 0 2px 8px rgba(0, 0, 0, .28); }
        html[data-theme="dark"] .lbw-archive-head { background: #2a2b30; border-bottom-color: #363840; color: #d1d5db; }
        html[data-theme="dark"] .lbw-archive-count { background: #383b44; color: #cbd2dc; }
        html[data-theme="dark"] .lbw-broom-btn { color: #9ca3af; }
        html[data-theme="dark"] .lbw-broom-btn:hover { color: #e5e7eb; background: rgba(255, 255, 255, .08); }
        html[data-theme="dark"] .lbw-broom-btn.is-armed {
            border-color: rgba(239, 68, 68, .42); background: rgba(239, 68, 68, .18); color: #fca5a5; }
        html[data-theme="dark"] dialog.lbw-settings-dialog,
        html[data-theme="dark"] dialog.lbw-topic-dialog {
            background: #1e1f23; border-color: #353840; color: #e5e7eb;
            box-shadow: 0 24px 56px rgba(0, 0, 0, .55), 0 2px 10px rgba(0, 0, 0, .35); }
        html[data-theme="dark"] dialog.lbw-settings-dialog::backdrop,
        html[data-theme="dark"] dialog.lbw-topic-dialog::backdrop { background: rgba(0, 0, 0, .62); }
        html[data-theme="dark"] .lbw-settings-head,
        html[data-theme="dark"] .lbw-settings-section,
        html[data-theme="dark"] .lbw-more-group { border-color: #2f323a; }
        html[data-theme="dark"] .lbw-topic-toolbar { background: #1e1f23; border-bottom-color: #2f323a; }
        html[data-theme="dark"] .lbw-settings-head h2,
        html[data-theme="dark"] .lbw-topic-title { color: #f3f4f6; }
        html[data-theme="dark"] .lbw-settings-label,
        html[data-theme="dark"] .lbw-more-sublabel,
        html[data-theme="dark"] .lbw-switch-row { color: #d1d5db; }
        html[data-theme="dark"] .lbw-hit-pill { background: #2a3140; color: #93c5fd; }
        html[data-theme="dark"] .lbw-unlimited-pill { background: #2b2e35; color: #9ca3af; }
        html[data-theme="dark"] .lbw-field-warn { background: rgba(245, 158, 11, .18); color: #fbbf24; }
        html[data-theme="dark"] .lbw-chip { background: #26282e; border-color: #3a3e47; color: #cbd2dc; }
        html[data-theme="dark"] .lbw-chip:hover { background: #2f323a; border-color: #4d5360; }
        html[data-theme="dark"] .lbw-chip-include[aria-pressed="true"] {
            background: #16362b; border-color: #2e7d60; color: #6ee7b7; }
        html[data-theme="dark"] .lbw-bank-sep { background: #3a3e47; }
        html[data-theme="dark"] .lbw-bank-add { background: #16171b; border-color: #3e424c; color: #e5e7eb; }
        html[data-theme="dark"] .lbw-bank-add::placeholder { color: #6b7280; }
        html[data-theme="dark"] .lbw-bank-add:focus { background: #141518; border-color: #34d399; }
        html[data-theme="dark"] .lbw-bank-add.is-invalid {
            background: rgba(239, 68, 68, .14); border-color: #f87171; box-shadow: 0 0 0 2px rgba(248, 113, 113, .18); }
        html[data-theme="dark"] .lbw-bank-error { color: #fca5a5; }
        html[data-theme="dark"] .lbw-segmented { background: #141518; }
        html[data-theme="dark"] .lbw-segmented button { color: #9ca3af; }
        html[data-theme="dark"] .lbw-segmented button:hover { color: #e5e7eb; }
        html[data-theme="dark"] .lbw-segmented button[aria-selected="true"],
        html[data-theme="dark"] .lbw-segmented button[aria-checked="true"] {
            background: #2c2f36; color: #f3f4f6; box-shadow: 0 1px 2px rgba(0, 0, 0, .38); }
        html[data-theme="dark"] .lbw-seg-count { background: #16362b; color: #6ee7b7; }
        html[data-theme="dark"] .lbw-words-grid label,
        html[data-theme="dark"] .lbw-more-meta,
        html[data-theme="dark"] .lbw-chevron,
        html[data-theme="dark"] .lbw-empty,
        html[data-theme="dark"] .lbw-topic-status { color: #9ca3af; }
        html[data-theme="dark"] .lbw-words-grid textarea {
            background: #16171b; border-color: #383c45; color: #e5e7eb; }
        html[data-theme="dark"] .lbw-words-grid textarea::placeholder { color: #6b7280; }
        html[data-theme="dark"] .lbw-words-grid textarea:focus {
            background: #141518; border-color: #34d399; box-shadow: 0 0 0 3px rgba(52, 211, 153, .14); }
        html[data-theme="dark"] .lbw-ghost-btn,
        html[data-theme="dark"] .lbw-topic-move {
            background: #26282e; border-color: #3a3e47; color: #d1d5db; }
        html[data-theme="dark"] .lbw-ghost-btn:hover,
        html[data-theme="dark"] .lbw-topic-move:hover {
            background: #31343d; border-color: #4f5563; color: #f3f4f6; }
        html[data-theme="dark"] .lbw-settings-close,
        html[data-theme="dark"] .lbw-topic-ext,
        html[data-theme="dark"] .lbw-topic-close,
        html[data-theme="dark"] .lbw-topic-nav-btn { color: #9ca3af; }
        html[data-theme="dark"] .lbw-settings-close:hover,
        html[data-theme="dark"] .lbw-topic-ext:hover,
        html[data-theme="dark"] .lbw-topic-close:hover,
        html[data-theme="dark"] .lbw-topic-nav-btn:hover {
            background: rgba(255, 255, 255, .08); color: #f3f4f6; }
        html[data-theme="dark"] .lbw-topic-sep { background: #353840; }
        html[data-theme="dark"] .lbw-settings-status { color: #34d399; }
        html[data-theme="dark"] .lbw-settings-status.is-error { color: #fca5a5; }
        html[data-theme="dark"] #lbw-detail:not(.lbw-detail-inline) {
            background: #1e1f23; border-color: #353840; color: #e5e7eb; }
        `);
        if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
            queuedPosition = history.state?.lbwPosition ?? null;
        }
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && pendingRefresh && isFilteredHome()) {
                const run = pendingRefresh;
                pendingRefresh = null;
                run();
            }
            scheduleRender();
        });
        new MutationObserver(records => {
            if (!document.getElementById('lbw-tab-' + USEFUL)) navigation();
            if (records.every(({ target }) => {
                const el = target.nodeType === 1 ? target : target.parentElement;
                return el?.closest('.latest-feed-countdown.lbw-native-countdown, dialog.lbw-settings-dialog, #lbw-load-more, .lbw-day-divider');
            })) return;
            if (isFilteredHome() && records.some(({ addedNodes }) =>
                [...addedNodes].some(node => node.nodeType === 1 && (node.tagName === 'TR' || node.querySelector?.('tr'))))) {
                renderFeed();
                return;
            }
            scheduleRender();
        }).observe(document.body, {
            childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href'],
        });
        render();
        if (isLegacySettingsUrl()) {
            const cleanUrl = new URL(location.href);
            cleanUrl.searchParams.delete(SETTINGS_PARAM);
            history.replaceState(history.state, '', cleanUrl.href);
            window.setTimeout(openSettings, 0);
        }
    }

    let timer;
    function scheduleRender() {
        if (timer !== undefined) return;
        timer = window.setTimeout(() => {
            timer = undefined;
            render();
        }, 80);
    }

    document.addEventListener('click', event => {
        const link = event.target.closest?.('a');
        if (!link || event.defaultPrevented) return;
        if (event.button === 0 && link.dataset.lbwStandalone) {
            event.preventDefault();
            event.stopImmediatePropagation();
            window.open(link.href, '_blank', 'noopener,noreferrer');
            dismissTopicPopup();
            return;
        }
        if (event.button === 0 && interceptTopic(event, link)) return;
        if (event.button !== 0 ||
            event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!link.id.startsWith('lbw-tab-') && !isNativeLatestLink(link)) return;
        const url = new URL(link.href);
        if (url.origin !== location.origin || !url.searchParams.has(VIEW_PARAM)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const nextView = url.searchParams.get(VIEW_PARAM);
        if (nextView === ALL || nextView === USEFUL) GM_setValue(LAST_VIEW_KEY, nextView);
        if (url.href === location.href) return;
        if (location.pathname !== '/') {
            history.pushState(null, '', url);
            window.dispatchEvent(new PopStateEvent('popstate'));
            window.scrollTo({ top: 0 });
            return;
        }
        history.pushState(null, '', url);
        render();
        window.scrollTo({ top: 0 });
    }, true);
    document.addEventListener('auxclick', event => {
        if (event.button === 1 && !event.defaultPrevented) {
            interceptTopic(event, event.target.closest?.('a'));
        }
    }, true);
    GM_addValueChangeListener(CONFIG_KEY, (_key, _old, _new, remote) => {
        if (remote) {
            configCache = undefined;
            syncSettingsModal?.();
            scheduleRender();
        }
    });
    GM_addValueChangeListener(CHANGE_KEY, (_key, _old, _new, remote) => {
        if (remote) scheduleRender();
    });
    window.addEventListener('popstate', () => {
        if (popup) finishTopicPopup();
        queuedPosition = isFilteredHome() ? history.state?.lbwPosition ?? null : null;
        scheduleRender();
    }, true);
    GM_registerMenuCommand('脚本设置', openSettings);
    GM_registerMenuCommand('导出线报反馈（JSON）', exportFeedback);
    installRefreshInterval();
    watchNativeListTimes();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startInterface, { once: true });
    } else {
        startInterface();
    }
})();
