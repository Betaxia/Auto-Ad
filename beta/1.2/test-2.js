/**
 * 全能广告关闭助手 1.1+2beta
 * 状态提示：idle / detected+countdown / running
 */

/* ==================== ★ 关键参数 ==================== */
var AD_WAIT_SECONDS = 14;
var AD_WAIT_MS = AD_WAIT_SECONDS * 1000;

/* ==================== 配置区 ==================== */
var CONFIG = {
    clickGap: 250,

    postClickSettleMs: 1200,
    maxIter: 16,
    autoInterval: 1500,

    useBackFallback: false,
    useForceStop: false,

    excludePkgs: [
        "com.android.systemui",
        "org.autojs.autojs6",
        "com.android.launcher",
        "com.android.launcher3",
        "com.miui.home",
        "com.huawei.android.launcher",
        "com.oppo.launcher",
        "com.vivo.launcher",
        "com.tencent.mm"
    ],

    confirmKeys: [
        "坚持退出", "坚持离开", "确定退出", "确认退出",
        "仍要退出", "仍要关闭", "残忍离开", "残忍拒绝"
    ],
    primaryKeys: [
        "关闭", "跳过", "关闭广告", "跳过广告",
        "跳过此广告", "关闭此广告", "Skip", "Skip Ad", "SkipAds",
        "Close", "CloseAd"
    ],

    abandonKeys: [
        "放弃奖励", "放弃获得奖励", "放弃下载",
        "取消", "下次再说", "以后再说",
        "残忍放弃", "狠心放弃", "忍痛放弃", "狠心离开",
        "放弃领取", "放弃福利", "放弃红包",
        "放弃金币", "放弃优惠", "放弃权益",
        "放弃本次", "放弃该奖励", "放弃道具",
        "不要奖励", "不要了", "不领了", "不看了",
        "确定放弃", "确认放弃", "放弃并退出",
        "坚持放弃", "继续放弃", "放弃任务",

        "免看本次广告", "我要免看本次广告", "免看广告", "免看",
        "不看本次广告", "跳过本次广告", "放弃本次广告"
    ],

    fallbackKeys: [
        "我知道了", "知道啦", "不感兴趣", "不再提示",
        "继续播放", "继续观看", "确定",
        "继续播放视频内容", "继续观看视频"
    ],

    descKeys: ["跳过", "关闭", "Skip", "Close", "close", "cancel", "dismiss", "跳過", "關閉"],

    abandonDescKeys: [
        "放弃奖励", "放弃获得奖励",
        "残忍放弃", "狠心放弃", "忍痛放弃",
        "放弃领取", "放弃福利", "放弃红包",
        "放弃金币", "放弃优惠", "放弃权益",
        "放弃本次", "放弃该奖励", "不要奖励",
        "免看本次广告", "我要免看本次广告", "免看广告", "免看"
    ],

    idKeys: [
        "skip", "close", "cancel", "dismiss",
        "iv_close", "img_close", "btn_close", "close_btn",
        "skip_btn", "ad_close", "ad_skip", "dislike",
        "close_tv", "get_rewards_close", "cancel_privilege_dialog",
        "btn_close_id", "close_id", "myoffer_btn_close",
        "adky_myoffer_btn_close", "full_screen_view", "countdown-root"
    ],

    cornerBadIds: [
        "avatar", "user", "setting", "switch", "start",
        "indicator", "recharge", "pay", "submit",
        "title", "banner", "product", "tag", "index"
    ],

    blacklistKeys: [
        "举报", "举报广告", "反馈", "投诉", "意见反馈",
        "关于", "隐私", "用户协议"
    ]
};

/* ==================== 基础工具 ==================== */

function getCurrentPkg() {

    for (var i = 0; i < 3; i++) {
        try {
            var p = currentPackage();
            if (p) return p;
        } catch (e) {}
        try {
            var c = currentComponent();
            if (c && c.packageName) return c.packageName;
        } catch (e) {}
        if (i < 2) {
            try { sleep(50); } catch (e) {}
        }
    }
    return "";
}

function isExcluded(pkg) {
    if (!pkg) return false;
    return CONFIG.excludePkgs.indexOf(pkg) >= 0;
}

function visible(node) {
    try {
        if (!node || !node.visibleToUser()) return false;
        var b = node.bounds();
        return b && b.width() > 2 && b.height() > 2;
    } catch (e) {
        return false;
    }
}

function nodeLabel(node) {
    try {
        return node.text() || node.desc() || (node.id ? node.id() : "") || "?";
    } catch (e) {
        return "?";
    }
}

function nodeSignature(node) {
    try {
        var b = node.bounds();
        var t = node.text ? (node.text() || "") : "";
        var id = node.id ? (node.id() || "") : "";
        var cls = node.className ? (node.className() || "") : "";
        if (!t && !id) {
            var w = device.width || 1;
            var h = device.height || 1;
            var nx = Math.round(b.left / w * 100);
            var ny = Math.round(b.top / h * 100);
            return "[noid]" + cls + "|" + nx + "," + ny;
        }
        return t + "|" + id + "|" + b.left + "," + b.top + "," + b.right + "," + b.bottom;
    } catch (e) {
        return "";
    }
}

function nodeClickKey(node) {
    try {
        var t = node.text ? (node.text() || "") : "";
        var d = node.desc ? (node.desc() || "") : "";
        var id = node.id ? (node.id() || "") : "";
        var cls = node.className ? (node.className() || "") : "";
        var b = node.bounds();
        var w = device.width || 1;
        var h = device.height || 1;

        var gx = Math.round(b.left / w * 20);
        var gy = Math.round(b.top / h * 20);
        return (t || d || "") + "|" + id + "|" + cls + "|" + gx + "," + gy;
    } catch (e) {
        return "";
    }
}

function nodePresenceKey(node) {
    try {
        var id = node.id ? (node.id() || "") : "";
        var cls = node.className ? (node.className() || "") : "";
        var b = node.bounds();
        var w = device.width || 1;
        var h = device.height || 1;
        var cx = Math.round((b.left + b.right) / 2 / w * 10);
        var cy = Math.round((b.top + b.bottom) / 2 / h * 10);
        return cls + "|" + id + "|" + cx + "," + cy;
    } catch (e) {
        return "";
    }
}

function clickNode(node) {
    // 界面即将变化，让关闭按钮扫描缓存立即失效，避免拿到点击前的旧节点
    try {
        if (typeof invalidateCloseScan === "function") invalidateCloseScan();
    } catch (e) {}
    try {
        var b = node.bounds();
        if (b && b.width() > 2 && b.height() > 2) {
            click(b.centerX(), b.centerY());
            return true;
        }
    } catch (e) {}
    try {
        return node.click();
    } catch (e) {
        return false;
    }
}

/* ==================== 批量查询工具 ==================== *
 * Auto.js 的每次 .exists()/.find() 都是一次跨进程全树扫描，原实现按关键词
 * 逐个调用（单次广告判定可达 70 次以上）。这里合并为一次正则扫描；若运行
 * 环境不支持 xxxMatches，自动回退到原来的逐个查询，保证行为不变。
 */
function _reEscape(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function _containsPattern(words) {
    return new RegExp(words.map(_reEscape).join("|"));
}

function anyTextContains(words) {
    try {
        return textMatches(_containsPattern(words)).exists();
    } catch (e) {
        for (var i = 0; i < words.length; i++) {
            try { if (textContains(words[i]).exists()) return true; } catch (e2) {}
        }
        return false;
    }
}

function anyIdContains(words) {
    try {
        return idMatches(_containsPattern(words)).exists();
    } catch (e) {
        for (var i = 0; i < words.length; i++) {
            try { if (idContains(words[i]).exists()) return true; } catch (e2) {}
        }
        return false;
    }
}

function anyDescContains(words) {
    try {
        return descMatches(_containsPattern(words)).exists();
    } catch (e) {
        for (var i = 0; i < words.length; i++) {
            try { if (descContains(words[i]).exists()) return true; } catch (e2) {}
        }
        return false;
    }
}

var WEBVIEW_AD_TEXTS = [
    "秒后可领奖", "秒后可领取", "秒后关闭", "秒后跳过",
    "再逛", "后可领奖", "后可领取",
    "距离领取", "倒计时", "剩余",

    "获取奖励", "领取奖励", "获得奖励", "打开微信", "允许打开",
    "领取福利", "立即领取", "提前领奖", "浏览广告", "观看广告"
];

var VIDEO_AD_PROBES = [
    "恭喜获得奖励", "恭喜获得", "获得奖励", "领取成功",
    "摇一摇", "跳转至第三方", "点击跳转",
    "跳转至第三方应用", "第三方应用或详情页",
    "摇一摇跳转"
];

var AD_CONTEXT_PROBES = [
    "跳过广告", "关闭广告", "跳过此广告", "关闭此广告",
    "放弃奖励", "领取奖励", "获取奖励", "观看", "秒广告",
    "跳过", "Skip", "Skip Ad",
    "再逛", "秒后可领奖", "秒后可领取", "后可领奖",
    "恭喜获得奖励", "获得奖励", "摇一摇", "跳转至第三方",

    "允许打开微信", "打开微信", "查看内容", "提前领奖", "领取福利"
];

var AD_ID_MARKS = ["dp_close", "dp_content_root", "dp_container",
    "reward_video", "voice_close", "_ad_close", "ad_close_iv"];

var SHELL_CLOSE_IDS = ["close_btn", "skip_button", "dialog_close_button",
    "dialog_action_button", "iv_close", "close_iv"];

var NORMAL_WORDS = ["返回", "分享", "收藏", "保存", "下载", "发送", "编辑", "删除", "投诉", "举报"];
var NORMAL_WORDS_CORE = ["返回", "分享", "收藏", "保存", "下载", "发送", "编辑", "删除"];
var CLOSE_TOKENS = ["close", "skip", "dismiss", "cancel", "关闭", "跳过", "放弃"];

// looksLikeButton 每次都会用到，避免在每个节点上重复 toLowerCase
var ID_KEYS_LOWER = CONFIG.idKeys.map(function(k) {
    return String(k).toLowerCase();
});

/* ==================== WebView 广告场景判定 ==================== */
function isWebviewAd(hasWvArg) {
    var hasWv = false;
    if (typeof hasWvArg === "boolean") {
        hasWv = hasWvArg;
    } else {
        try {
            hasWv = className("android.webkit.WebView").exists();
        } catch (e) {}
    }
    if (!hasWv) return false;
    return anyTextContains(WEBVIEW_AD_TEXTS);
}

/* ==================== 激励视频广告完成页判定 ==================== */
function isVideoAdPage() {
    try {
        if (!className("android.view.TextureView").exists()) return false;
    } catch (e) {
        return false;
    }
    return anyTextContains(VIDEO_AD_PROBES);
}

/* ==================== 广告场景判定 ==================== */

function hasCornerCloseEvidence() {
    try {
        var root = selector().findOne();
        if (!root) return false;
        var w = device.width;
        var h = device.height;
        var found = false;
        // 原来在 walk 内对每个候选都重新 selector().find() 并读取全部节点文本，
        // 现在整棵树只查一次；结果与逐个遍历 text 完全一致。
        var hasNormal = anyTextContains(NORMAL_WORDS);

        (function walk(n, d) {
            if (!n || d > 12 || found) return;
            try {
                if (n.visibleToUser && n.visibleToUser() &&
                    (n.clickable ? n.clickable() : false)) {
                    var b = n.bounds();
                    var bw = b.width();
                    var bh = b.height();
                    var cx = (b.left + b.right) / 2;
                    var cy = (b.top + b.bottom) / 2;
                    var cls = n.className ? (n.className() || "") : "";
                    var id = "";
                    var desc = "";
                    try { id = (n.id ? n.id() : "") || ""; } catch (e) {}
                    try { desc = (n.desc ? n.desc() : "") || ""; } catch (e) {}

                    var idl = id.toLowerCase();
                    var descl = desc.toLowerCase();
                    var explicitClose = false;
                    for (var ti = 0; ti < CLOSE_TOKENS.length; ti++) {
                        if (idl.indexOf(CLOSE_TOKENS[ti]) >= 0 ||
                            descl.indexOf(CLOSE_TOKENS[ti]) >= 0) {
                            explicitClose = true;
                            break;
                        }
                    }

                    var structuralCls = cls.indexOf("ImageView") >= 0 ||
                        cls.indexOf("ImageButton") >= 0 ||
                        cls.indexOf("Button") >= 0 ||
                        cls.indexOf("FrameLayout") >= 0 ||
                        cls.indexOf("RelativeLayout") >= 0 ||
                        cls.indexOf("LinearLayout") >= 0 ||
                        cls.indexOf("ViewGroup") >= 0;

                    var inTopRight = cx > w * 0.7 && cy < h * 0.25;
                    var sizeOK = bw >= 30 && bw <= Math.min(w * 0.25, 240) &&
                        bh >= 30 && bh <= Math.min(h * 0.12, 240);

                    if (inTopRight && sizeOK && structuralCls && explicitClose && !hasNormal) {
                        found = true;
                        return;
                    }
                }
                var c = n.childCount ? n.childCount() : 0;
                for (var ci = 0; ci < c && !found; ci++) {
                    try { walk(n.child(ci), d + 1); } catch (e) {}
                }
            } catch (e) {}
        })(root, 0);
        return found;
    } catch (e) {
        return false;
    }
}

function isAdContext() {
    // WebView 是否存在只查一次，isWebviewAd 与后面的壳层关闭按钮识别共用
    var hasWv = false;
    try { hasWv = className("android.webkit.WebView").exists(); } catch (e) {}

    try { if (isWebviewAd(hasWv)) return true; } catch (e) {}
    try { if (isVideoAdPage()) return true; } catch (e) {}

    if (anyTextContains(AD_CONTEXT_PROBES)) return true;

    try {
        if (textContains("放弃").exists() && textContains("奖励").exists()) return true;
    } catch (e) {}

    try {
        if (anyIdContains(AD_ID_MARKS)) return true;
        if (hasWv && (anyIdContains(SHELL_CLOSE_IDS) || anyDescContains(SHELL_CLOSE_IDS))) return true;
    } catch (e) {}

    try { if (hasCornerCloseEvidence()) return true; } catch (e) {}

    try {
        var root = selector().findOne();
        if (root) {
            var found = false;
            // 原本每个大图候选都重新全树扫描一次，这里只查一次
            var bigImgHasNormal = anyTextContains(NORMAL_WORDS_CORE);
            (function check(n, d) {
                if (!n || d > 12 || found) return;
                try {
                    if (n.visibleToUser && n.visibleToUser()) {
                        var b = n.bounds();
                        var cls = n.className ? (n.className() || "") : "";

                        if (cls.indexOf("ImageView") >= 0 &&
                            b.width() > device.width * 0.8 &&
                            b.height() > device.height * 0.5) {
                            var clkBig = n.clickable ? n.clickable() : false;
                            if (clkBig && !bigImgHasNormal) {
                                found = true;
                                return;
                            }
                        }
                    }
                    var c = n.childCount ? n.childCount() : 0;
                    for (var i = 0; i < c && !found; i++) {
                        check(n.child(i), d + 1);
                    }
                } catch (e) {}
            })(root, 0);
            if (found) return true;
        }
    } catch (e) {}
    return false;
}

/* ==================== looksLikeButton ==================== */
function looksLikeButton(node) {
    try {
        if (!node) return false;

        var t = node.text ? (node.text() || "") : "";
        var d = node.desc ? (node.desc() || "") : "";
        var label = t || d;
        var id = "";
        try {
            id = (node.id ? node.id() : "") || "";
        } catch (e) {}

        if (label) {
            for (var bi = 0; bi < CONFIG.blacklistKeys.length; bi++) {
                if (label.indexOf(CONFIG.blacklistKeys[bi]) >= 0) return false;
            }
        }

        var induce = false;
        if (label && (label.indexOf("观看") >= 0 || label.indexOf("浏览") >= 0 || label.indexOf("看广告") >= 0) &&
            (label.indexOf("奖励") >= 0 || label.indexOf("领取") >= 0 ||
             label.indexOf("福利") >= 0 || label.indexOf("金币") >= 0 ||
             label.indexOf("红包") >= 0 || label.indexOf("秒广告") >= 0)) {
            induce = true;
        }
        if (induce && label.length > 6) return false;
        if (label && (label.indexOf("\n") >= 0 || label.indexOf("\r") >= 0)) return false;
        if (label && (label.indexOf("？") >= 0 || label.indexOf("?") >= 0)) return false;

        if (id) {
            var idLower = id.toLowerCase();
            for (var i = 0; i < ID_KEYS_LOWER.length; i++) {
                if (idLower.indexOf(ID_KEYS_LOWER[i]) >= 0) {

                    if (!label) {
                        try {
                            var bb = node.bounds();
                            if (bb && (bb.width() > device.width * 0.5 ||
                                       bb.height() > device.height * 0.25)) return false;
                        } catch (e) {}
                    }
                    return true;
                }
            }
        }

        if (!label) return false;

        var kw = [
            "关闭广告", "跳过广告", "关闭此广告", "跳过此广告",
            "跳过", "关闭", "Skip", "Close"
        ];
        for (var j = 0; j < kw.length; j++) {
            if (label.indexOf(kw[j]) >= 0 && label.length <= 30) {
                return true;
            }
        }

        var kwAb = [
            "放弃", "残忍", "狠心", "忍痛", "不领", "不看了",
            "坚持退出", "坚持离开", "确认退出", "确定退出",
            "仍要退出", "仍要关闭", "残忍离开", "残忍拒绝",
            "免看", "不看本次", "跳过本次"
        ];
        for (var jj = 0; jj < kwAb.length; jj++) {
            if (label.indexOf(kwAb[jj]) >= 0 && label.length <= 30) {
                return true;
            }
        }

        if (label.length > 10) return false;
        return true;
    } catch (e) {
        return false;
    }
}

/* ==================== 选择器工厂 ==================== *
 * 原来每个关键词生成一个选择器，collectCandidates 每次要执行约 200 次
 * .find()（每次都是跨进程全树扫描）。现在把同一类关键词合并成一个正则
 * 选择器，仍然保持「精确优先、再模糊」的分组顺序；若运行环境不支持
 * xxxMatches，则回退到逐个查询，识别结果不变。
 */
var _sels = null;

function _exactRe(arr) {
    return new RegExp("^(?:" + arr.map(_reEscape).join("|") + ")$");
}

function _looseRe(arr) {
    return new RegExp(arr.map(_reEscape).join("|"));
}

function _batchSelector(kind, arr, exact) {
    var re = exact ? _exactRe(arr) : _looseRe(arr);
    var raw = null;
    try {
        if (kind === "text") raw = textMatches(re);
        else if (kind === "desc") raw = descMatches(re);
        else if (kind === "id") raw = idMatches(re);
    } catch (e) {}

    // 一次 find 拿到的是界面顺序；原实现按 CONFIG 关键词顺序逐个 find，
    // 这里按关键词下标重排，保证组内点击优先级不变（每个节点只读一次属性）。
    function order(nodes) {
        var decorated = [];
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            var v = "";
            try {
                if (kind === "text") v = n.text ? (n.text() || "") : "";
                else if (kind === "desc") v = n.desc ? (n.desc() || "") : "";
                else v = n.id ? (n.id() || "") : "";
            } catch (e) {}
            var idx = arr.length;
            for (var k = 0; k < arr.length; k++) {
                if (exact ? v === arr[k] : v.indexOf(arr[k]) >= 0) {
                    idx = k;
                    break;
                }
            }
            decorated.push({ node: n, idx: idx });
        }
        decorated.sort(function(a, b) {
            return a.idx - b.idx;
        });
        var ordered = [];
        for (var j = 0; j < decorated.length; j++) ordered.push(decorated[j].node);
        return ordered;
    }

    if (raw) {
        return {
            find: function() {
                return order(raw.find());
            },
            exists: function() {
                return raw.exists();
            }
        };
    }

    // 回退：保持与原来逐个 text/desc/id + contains 完全一致的行为（天然有序）
    return {
        find: function() {
            var out = [];
            for (var i = 0; i < arr.length; i++) {
                try {
                    var q;
                    if (kind === "text") q = exact ? text(arr[i]) : textContains(arr[i]);
                    else if (kind === "desc") q = exact ? desc(arr[i]) : descContains(arr[i]);
                    else q = exact ? id(arr[i]) : idContains(arr[i]);
                    var r = q.find();
                    for (var j = 0; j < r.length; j++) out.push(r[j]);
                } catch (e) {}
            }
            return out;
        }
    };
}

function getSelectors() {
    if (_sels) return _sels;

    function S(kind, arr, exact) {
        return _batchSelector(kind, arr, exact);
    }

    var s = {
        confirmExact: S("text", CONFIG.confirmKeys, true),
        confirmLoose: S("text", CONFIG.confirmKeys, false),
        confirmDescExact: S("desc", CONFIG.confirmKeys, true),
        confirmDescLoose: S("desc", CONFIG.confirmKeys, false),

        primaryExact: S("text", CONFIG.primaryKeys, true),
        primaryLoose: S("text", CONFIG.primaryKeys, false),

        abandonExact: S("text", CONFIG.abandonKeys, true),
        abandonLoose: S("text", CONFIG.abandonKeys, false),
        abandonDescExact: S("desc", CONFIG.abandonDescKeys, true),
        abandonDescLoose: S("desc", CONFIG.abandonDescKeys, false),

        fallbackExact: S("text", CONFIG.fallbackKeys, true),
        fallbackLoose: S("text", CONFIG.fallbackKeys, false),

        descExact: S("desc", CONFIG.descKeys, true),
        descLoose: S("desc", CONFIG.descKeys, false),

        idLoose: S("id", CONFIG.idKeys, false),

        comboLoose: [
            ["观看", "奖励"],
            ["观看", "秒广告"],
            ["广告", "奖励"],
            ["广告", "跳过"],
            ["广告", "关闭"],
            ["放弃", "奖励"]
        ].map(function(p) {
            try {
                return textContains(p[0]).textContains(p[1]);
            } catch (e) {
                return null;
            }
        }).filter(function(x) {
            return x;
        })
    };

    _sels = s;
    return s;
}

/* ==================== 复合节点识别 ==================== */
function collectCompositeAbandon(result) {
    function textOf(n) {
        try {
            var t = (n.text && n.text()) || "";
            var d = (n.desc && n.desc()) || "";
            return t + d;
        } catch (e) {
            return "";
        }
    }

    function walkComposite(node, depth) {
        if (!node || depth > 40) return false;

        var kids = [];
        try {
            var cnt = node.childCount ? node.childCount() : 0;
            for (var i = 0; i < cnt; i++) {
                var c = null;
                try {
                    c = node.child(i);
                } catch (e) {}
                if (c) kids.push(c);
            }
        } catch (e) {}

        var childPushed = false;
        for (var k = 0; k < kids.length; k++) {
            if (walkComposite(kids[k], depth + 1)) childPushed = true;
        }

        var joined = "";
        for (var m = 0; m < kids.length; m++) joined += textOf(kids[m]);

        var hasAbandon = joined.indexOf("放弃") >= 0;
        var hasReward =
            joined.indexOf("奖励") >= 0 ||
            joined.indexOf("红包") >= 0 ||
            joined.indexOf("金币") >= 0 ||
            joined.indexOf("福利") >= 0;

        if (!(hasAbandon && hasReward)) return childPushed;

        try {
            var b = node.bounds();
            if (!b) return childPushed;
            if (b.width() < 20 || b.height() < 20) return childPushed;
            if (b.width() > device.width * 0.9) return childPushed;
            if (b.height() > device.height * 0.3) return childPushed;
            if (!visible(node)) return childPushed;
        } catch (e) {
            return childPushed;
        }

        if (!childPushed) {
            var bx = 0,
                by = 0;
            try {
                var bb = node.bounds();
                bx = bb.left;
                by = bb.top;
            } catch (e) {}
            result.push({
                node: node,
                sig: "composite_abandon@" + bx + "," + by,
                label: "放弃奖励(复合)",
                group: 3
            });
            return true;
        }
        return childPushed;
    }

    var root = null;
    try {
        root = selector().findOne();
    } catch (e) {}
    if (!root) {
        try {
            root = getRoot();
        } catch (e) {}
    }
    if (!root) return;
    try {
        walkComposite(root, 0);
    } catch (e) {}
}

/* ==================== 收集器 ==================== */
function collectCandidates() {
    var result = [];
    var seenSig = {};

    function push(node, group, allowNoLabel) {
        if (!node) return;
        if (!visible(node)) return;
        if (!allowNoLabel && !looksLikeButton(node)) return;
        var sig = nodeSignature(node);
        if (seenSig[sig]) return;
        seenSig[sig] = true;
        result.push({
            node: node,
            sig: sig,
            label: nodeLabel(node),
            group: group
        });
    }

    // 每类关键词已合并为一个批量选择器；comboLoose 仍是多个选择器的数组
    function collectGroup(selector, group) {
        if (!selector) return;
        var list = selector.find ? [selector] : selector;
        for (var i = 0; i < list.length; i++) {
            try {
                var arr = list[i].find();
                if (arr && arr.length > 0) {
                    for (var j = 0; j < arr.length; j++) push(arr[j], group, false);
                }
            } catch (e) {}
        }
    }

    var s = getSelectors();

    collectGroup(s.confirmExact, 1);
    collectGroup(s.confirmLoose, 1);
    collectGroup(s.confirmDescExact, 1);
    collectGroup(s.confirmDescLoose, 1);

    collectGroup(s.primaryExact, 2);
    collectGroup(s.primaryLoose, 2);

    collectGroup(s.abandonExact, 3);
    collectGroup(s.abandonLoose, 3);
    collectGroup(s.abandonDescExact, 3);
    collectGroup(s.abandonDescLoose, 3);

    collectGroup(s.fallbackExact, 4);
    collectGroup(s.fallbackLoose, 4);

    collectGroup(s.descExact, 5);
    collectGroup(s.descLoose, 5);

    collectGroup(s.idLoose, 6);

    collectGroup(s.comboLoose, 7);

    try {
        collectCompositeAbandon(result);
    } catch (e) {}

    result.sort(function(a, b) {
        return a.group - b.group;
    });
    return result;
}

/* ==================== 是否还有需要点击的后续按钮 ==================== *
 * 广告关闭后的完成页（"恭喜获得奖励"/"领取奖励"/"摇一摇"等）本身也在
 * isAdContext 的探针里，用它判断"是否关掉"会永远得到 false。
 * 这里只看确认 / 主要 / 放弃三类真正要点的按钮，用来区分
 * "广告仍在处理中"和"广告已经关闭、只是停在完成页"。
 */
function hasPendingAction() {
    try {
        var s = getSelectors();
        var groups = [
            s.confirmLoose, s.confirmDescLoose,
            s.primaryLoose,
            s.abandonLoose, s.abandonDescLoose
        ];
        for (var g = 0; g < groups.length; g++) {
            var arr = groups[g].find();
            for (var i = 0; i < arr.length; i++) {
                if (visible(arr[i]) && looksLikeButton(arr[i])) return true;
            }
        }
    } catch (e) {}
    return false;
}

/* ==================== 关闭按钮扫描缓存 ==================== *
 * handleAdOnce 在找不到候选时会连续调用下面三个 finder，原本每个都要
 * 独立递归整棵界面树。这里把一次扫描的结果缓存很短的一段时间，连续调用
 * 共用同一份结果；点击后由 core 调用 invalidateCloseScan 主动失效。
 */
var _closeScanCache = null;
var _closeScanAt = 0;

function invalidateCloseScan() {
    _closeScanCache = null;
    _closeScanAt = 0;
}

function _getCloseScan() {
    var now = Date.now();
    if (_closeScanCache && now - _closeScanAt < 400) return _closeScanCache;
    _closeScanAt = now;
    _closeScanCache = {
        wv: _scanWebviewClose(),
        tr: _scanTopRightImageClose(),
        corner: _scanCornerClose()
    };
    return _closeScanCache;
}

function findWebviewClose() {
    return _getCloseScan().wv;
}

function findTopRightImageClose() {
    return _getCloseScan().tr;
}

function findCornerClose() {
    return _getCloseScan().corner;
}

/* ==================== WebView 广告关闭按钮识别 ==================== */
function _scanWebviewClose() {
    var w = device.width;
    var h = device.height;
    var candidates = [];

    function isAppId(id) {
        if (!id) return false;
        var lower = id.toLowerCase();
        return lower.indexOf("booster") >= 0 ||
            lower.indexOf("etalien") >= 0 ||
            lower.indexOf("android:") >= 0;
    }

    function walk(node, depth) {
        if (!node || depth > 30) return;
        try {
            if (node.visibleToUser && node.visibleToUser()) {
                var b = node.bounds();
                var bw = b.width();
                var bh = b.height();

                if (bw >= 40 && bw <= 250 && bh >= 40 && bh <= 250) {
                    var clk = node.clickable ? node.clickable() : false;
                    var cls = node.className ? (node.className() || "") : "";
                    var id = node.id ? (node.id() || "") : "";

                    if (!isAppId(id)) {
                        var cx = (b.left + b.right) / 2;
                        var cy = (b.top + b.bottom) / 2;

                        var inTopLeft = cx < w * 0.25 && cy < h * 0.2;
                        var inTopRight = cx > w * 0.75 && cy < h * 0.2;

                        var clsOK = clk && (
                            cls.indexOf("RelativeLayout") >= 0 ||
                            cls.indexOf("FrameLayout") >= 0 ||
                            cls.indexOf("LinearLayout") >= 0 ||
                            cls.indexOf("ImageView") >= 0 ||
                            cls.indexOf("ImageButton") >= 0 ||
                            cls.indexOf("Button") >= 0 ||
                            cls === "android.view.View"
                        );

                        var lbl = "";
                        try { lbl = (node.text ? node.text() : "") || (node.desc ? node.desc() : "") || ""; } catch (e) {}
                        var lblKey = lbl.replace(/[|｜\s]/g, "");
                        var hasText = lblKey !== "";
                        var closeWord = /关闭|跳过|close|done/i.test(lbl) ||
                            /^(×|✕|✖|x)$/i.test(lblKey);

                        if ((inTopLeft || inTopRight) && clsOK && (!hasText || closeWord)) {
                            candidates.push({
                                node: node,

                                score: inTopRight ? 1 : 2,
                                area: bw * bh
                            });
                        }
                    }
                }
            }
            var n = node.childCount ? node.childCount() : 0;
            for (var i = 0; i < n; i++) {
                walk(node.child(i), depth + 1);
            }
        } catch (e) {}
    }

    var root = null;
    try {
        root = selector().findOne();
    } catch (e) {}
    if (!root) {
        try {
            root = getRoot();
        } catch (e) {}
    }
    if (!root) return null;

    walk(root, 0);
    if (candidates.length === 0) return null;

    candidates.sort(function(a, b) {
        if (a.score !== b.score) return a.score - b.score;
        return a.area - b.area;
    });
    return candidates[0].node;
}

/* ==================== 角落关闭按钮识别 ==================== */
function _scanCornerClose() {
    var w = device.width;
    var h = device.height;

    var topLimit = h * 0.35;
    var leftLimit = w * 0.25;
    var rightLimit = w * 0.6;

    var minSize = 40;
    var maxSize = Math.min(w * 0.15, 200);

    var candidates = [];

    function isBadId(id) {
        if (!id) return false;
        var lower = id.toLowerCase();
        for (var i = 0; i < CONFIG.cornerBadIds.length; i++) {
            if (lower.indexOf(CONFIG.cornerBadIds[i]) >= 0) return true;
        }
        return false;
    }

    function walk(node, depth) {
        if (!node || depth > 40) return;
        try {
            if (node.visibleToUser && node.visibleToUser()) {
                var b = node.bounds();
                var bw = b.width();
                var bh = b.height();
                var cx = (b.left + b.right) / 2;
                var cy = (b.top + b.bottom) / 2;

                var inTop = cy < topLimit;
                var inLeftArea = cx < leftLimit;
                var inRightArea = cx > rightLimit;
                var inRegion = inTop && (inLeftArea || inRightArea);

                var sizeOK = bw >= minSize && bw <= maxSize &&
                    bh >= minSize && bh <= maxSize;

                if (inRegion && sizeOK) {
                    var clk = node.clickable ? node.clickable() : false;
                    var cls = node.className ? (node.className() || "") : "";
                    var id = node.id ? (node.id() || "") : "";

                    var clsOK = clk && (
                        cls.indexOf("ImageView") >= 0 ||
                        cls.indexOf("ImageButton") >= 0 ||
                        cls.indexOf("Button") >= 0 ||
                        cls.indexOf("FrameLayout") >= 0 ||
                        cls.indexOf("RelativeLayout") >= 0
                    );

                    var lbl = "";
                    try { lbl = (node.text ? node.text() : "") || (node.desc ? node.desc() : "") || ""; } catch (e) {}
                    var lblKey = lbl.replace(/[|｜\s]/g, "");
                    var hasText = lblKey !== "";
                    var closeWord = /关闭|跳过|close|done/i.test(lbl) ||
                        /^(×|✕|✖|x)$/i.test(lblKey);

                    if (clsOK && !isBadId(id) && (!hasText || closeWord)) {
                        candidates.push({
                            node: node,

                            score: inRightArea ? 1 : 2,
                            area: bw * bh
                        });
                    }
                }
            }
            var n = 0;
            try {
                n = node.childCount ? node.childCount() : 0;
            } catch (e) {
                n = 0;
            }
            for (var i = 0; i < n; i++) {
                var c = null;
                try {
                    c = node.child(i);
                } catch (e) {}
                if (c) walk(c, depth + 1);
            }
        } catch (e) {}
    }

    var root = null;
    try {
        root = selector().findOne();
    } catch (e) {}
    if (!root) {
        try {
            root = getRoot();
        } catch (e) {}
    }
    if (!root) return null;

    walk(root, 0);
    if (candidates.length === 0) return null;

    candidates.sort(function(a, b) {
        if (a.score !== b.score) return a.score - b.score;
        return a.area - b.area;
    });
    return candidates[0].node;
}

/* ==================== 右上角图片关闭按钮（clickable=false） ==================== */

function _scanTopRightImageClose() {
    var w = device.width;
    var h = device.height;
    var candidates = [];

    function walk(node, depth) {
        if (!node || depth > 30) return;
        try {
            if (node.visibleToUser && node.visibleToUser()) {
                var b = node.bounds();
                var bw = b.width();
                var bh = b.height();
                var cx = (b.left + b.right) / 2;
                var cy = (b.top + b.bottom) / 2;
                var cls = node.className ? (node.className() || "") : "";
                var lbl = "";
                try { lbl = (node.text ? node.text() : "") || (node.desc ? node.desc() : "") || ""; } catch (e) {}
                var lblKey = lbl.replace(/[|｜\s]/g, "");
                var closeWord = /关闭|跳过|close|done/i.test(lbl) ||
                    /^(×|✕|✖|x)$/i.test(lblKey);
                var clsOK = cls.indexOf("ImageView") >= 0 ||
                    cls.indexOf("ImageButton") >= 0 ||
                    cls.indexOf("FrameLayout") >= 0 ||
                    cls === "android.view.View";
                var sizeOK = bw >= 30 && bw <= Math.min(w * 0.12, 160) &&
                    bh >= 30 && bh <= Math.min(h * 0.08, 160);
                var inTopRight = cx > w * 0.75 && cy < h * 0.12;
                if (sizeOK && inTopRight && clsOK && (!lblKey || closeWord)) {
                    candidates.push({
                        node: node,
                        area: bw * bh,
                        edge: (w - b.right) + b.top
                    });
                }
            }
            var n = node.childCount ? node.childCount() : 0;
            for (var i = 0; i < n; i++) {
                try { walk(node.child(i), depth + 1); } catch (e) {}
            }
        } catch (e) {}
    }

    var root = null;
    try { root = selector().findOne(); } catch (e) {}
    if (!root) {
        try { root = getRoot(); } catch (e) {}
    }
    if (!root) return null;
    walk(root, 0);
    if (!candidates.length) return null;
    candidates.sort(function(a, b) {

        if (a.edge !== b.edge) return a.edge - b.edge;
        return a.area - b.area;
    });
    return candidates[0].node;
}

/* ==================== 屏幕诊断 ==================== */
function dumpScreen() {
    console.log("========== 屏幕节点扫描开始 ==========");
    console.log("包名: " + getCurrentPkg());
    console.log("屏幕: " + device.width + " x " + device.height);
    console.log("WebView广告: " + isWebviewAd());
    console.log("视频广告页: " + isVideoAdPage());
    console.log("广告场景: " + isAdContext());

    var root = null;
    try {
        root = selector().findOne();
    } catch (e) {}
    if (!root) {
        try {
            root = getRoot();
        } catch (e) {}
    }
    if (!root) {
        console.error(">>> 拿不到根节点");
        toast("拿不到根节点");
        return;
    }

    var count = 0;

    function walk(node, depth) {
        if (!node || depth > 40) return;
        try {
            var t = node.text ? (node.text() || "") : "";
            var d = node.desc ? (node.desc() || "") : "";
            var id = node.id ? (node.id() || "") : "";
            var cls = node.className ? (node.className() || "") : "";
            var vis = node.visibleToUser ? node.visibleToUser() : false;
            var clk = node.clickable ? node.clickable() : false;

            var rectStr = "?";
            try {
                var b = node.bounds();
                rectStr = "(" + b.left + "," + b.top + "," + b.right + "," + b.bottom + ")";
            } catch (e) {}

            console.log(
                "[" + (count++) + "] dep=" + depth +
                " vis=" + vis + " clk=" + clk +
                " t=\"" + t + "\" d=\"" + d + "\" id=\"" + id + "\"" +
                " cls=" + cls + " rect=" + rectStr
            );

            var n = 0;
            try {
                n = node.childCount ? node.childCount() : 0;
            } catch (e) {
                n = 0;
            }
            for (var i = 0; i < n; i++) {
                var child = null;
                try {
                    child = node.child(i);
                } catch (e) {}
                if (child) walk(child, depth + 1);
            }
        } catch (e) {}
    }

    walk(root, 0);
    console.log("========== 扫描结束，共 " + count + " 个节点 ==========");
    toast("扫描完成");
}

/* ==================== 核心：一轮处理 ==================== */
var busy = false;

function handleAdOnce(expectedPkg) {
    if (busy) {
        console.log(">>> 已在处理中");
        return false;
    }
    busy = true;

    try {
        var pkg = getCurrentPkg();
        if (isExcluded(pkg)) {
            console.log(">>> [" + (pkg || "未知") + "] 白名单，跳过");
            return false;
        }

        var handled = false;
        var clickedSigs = {};
        var stopAll = false;

        for (var iter = 0; iter < CONFIG.maxIter && !stopAll; iter++) {
            var btns = collectCandidates();

            if (btns.length === 0) {

                var wvClose = findWebviewClose();
                if (wvClose) {
                    console.log(">>> 检测到 WebView 广告，尝试左上/右上关闭按钮");
                    btns = [{
                        node: wvClose,
                        sig: nodeSignature(wvClose),
                        label: "WebView关闭",
                        group: 8
                    }];
                }

                if (btns.length === 0 && isAdContext()) {
                    var trClose = findTopRightImageClose();
                    if (trClose) {
                        console.log(">>> 广告场景，尝试右上角图片关闭按钮");
                        btns = [{
                            node: trClose,
                            sig: nodeSignature(trClose),
                            label: "右上角图片关闭",
                            group: 8
                        }];
                    }
                }

                if (btns.length === 0) {
                    var corner = findCornerClose();
                    if (corner) {
                        var bNode = corner.bounds();
                        var posTip = bNode.centerX() < device.width * 0.5 ? "左上角" : "右上角";
                        console.log(">>> 广告场景，尝试" + posTip + "关闭按钮");
                        btns = [{
                            node: corner,
                            sig: nodeSignature(corner),
                            label: posTip + "广告关闭",
                            group: 8
                        }];
                    }
                }
            }

            if (btns.length === 0) {
                console.log(">>> 第 " + (iter + 1) + " 轮：无候选按钮");
                break;
            }

            var acted = false;
            for (var i = 0; i < btns.length; i++) {
                var b = btns[i];

                var clickKey = nodeClickKey(b.node);
                if (clickKey && clickedSigs[clickKey]) continue;
                if (clickKey) clickedSigs[clickKey] = true;

                if (expectedPkg && getCurrentPkg() !== expectedPkg) {
                    console.log(">>> 广告已跳转到其他应用，中止本轮点击");
                    stopAll = true;
                    break;
                }

                console.log(">>> 第 " + (iter + 1) + " 轮：点击【" + b.label + "】(g" + b.group + ")");

                var beforePresence = nodePresenceKey(b.node);
                clickNode(b.node);
                acted = true;
                sleep(CONFIG.clickGap);

                if (expectedPkg && getCurrentPkg() !== expectedPkg) {
                    console.log(">>> 点击后跳转到其他应用，停止本轮处理");
                    stopAll = true;
                    break;
                }

                if (!beforePresence) {
                    handled = true;
                    stopAll = true;
                    break;
                }

                var still = false;
                try {
                    var btns2 = collectCandidates();
                    for (var k = 0; k < btns2.length; k++) {

                        if (nodePresenceKey(btns2[k].node) === beforePresence) {
                            still = true;
                            break;
                        }
                    }
                } catch (e) {}

                if (still) {
                    console.log(">>> 点击无效（节点未消失），试下一个候选");
                    continue;
                }

                if (CONFIG.postClickSettleMs > 0) {
                    sleep(CONFIG.postClickSettleMs);
                    // 完成页文案仍会命中 isAdContext，不能据此判定没关掉；
                    // 只有出现真正需要点的确认/关闭/放弃按钮才继续处理。
                    if (hasPendingAction()) {
                        console.log(">>> 出现后续确认按钮，继续处理");
                        handled = false;
                        break;
                    }
                }

                handled = true;
                stopAll = true;
                break;
            }

            if (!acted) {
                console.log(">>> 第 " + (iter + 1) + " 轮：未产生点击，结束");
                break;
            }
        }

        if (!handled) {
            try {
                var corner2 = findCornerClose();
                if (corner2) {
                    var posTip2 = corner2.bounds().centerX() < device.width * 0.5 ? "左上角" : "右上角";
                    console.log(">>> 候选点击均无效，尝试" + posTip2 + "角落关闭按钮兜底");
                    var cpKey = nodePresenceKey(corner2);
                    clickNode(corner2);
                    sleep(CONFIG.clickGap);
                    if (cpKey) {
                        var still2 = false;
                        var after2 = collectCandidates();
                        for (var q = 0; q < after2.length; q++) {
                            if (nodePresenceKey(after2[q].node) === cpKey) { still2 = true; break; }
                        }

                        try { if (corner2.visibleToUser()) still2 = true; } catch (e) {}
                        if (!still2) handled = true;
                    } else {
                        handled = true;
                    }
                }
            } catch (e) {}
        }

        if (!handled && isAdContext()) {
            try {
                var trClose2 = findTopRightImageClose();
                if (trClose2) {
                    console.log(">>> 尝试右上角图片关闭按钮兜底");
                    clickNode(trClose2);
                    sleep(CONFIG.clickGap);
                    var trStill = false;
                    try { if (trClose2.visibleToUser()) trStill = true; } catch (e) {}
                    var trAdStill = false;
                    try { trAdStill = isAdContext(); } catch (e) {}
                    if (!trStill && !trAdStill) handled = true;
                }
            } catch (e) {}
        }

        if (!handled) {
            if (CONFIG.useBackFallback) {
                console.log(">>> 未找到，返回键兜底");
                back();
                sleep(300);
                handled = true;
            } else if (CONFIG.useForceStop && pkg) {
                console.log(">>> 强杀: " + pkg);
                toast("强杀进程");
                try {
                    if (typeof $shell === "function") $shell("am force-stop " + pkg);
                    else if (typeof shell === "function") shell("am force-stop " + pkg, true);
                    else home();
                } catch (e) {
                    home();
                }
                handled = true;
            }
        }

        console.log(handled ? ">>> 本轮处理完成" : ">>> 未发现广告按钮");
        return handled;
    } finally {
        busy = false;
    }
}

/* ==================== ★ 状态提示（新语义） ==================== */

var lastStatusText = "";

function setStatus(text) {
    if (!text) return;
    if (text === lastStatusText) return;
    lastStatusText = text;
    try {
        if (typeof ui !== "undefined" && ui.run) {
            ui.run(function() {
                try { win.statusText.setText(text); } catch (e) {}
            });
        } else {
            win.statusText.setText(text);
        }
    } catch (e) {
        try { win.statusText.setText(text); } catch (e2) {}
    }
}

/* ==================== 自动模式 ==================== */
var autoRunning = false;
var autoThread = null;

function backToOrigin(originPkg) {
    if (!originPkg) return false;
    for (var i = 0; i < 5; i++) {
        var p = getCurrentPkg();
        if (!p || p === originPkg) return true;
        try { back(); } catch (e) {}
        sleep(350);
    }
    var now = getCurrentPkg();
    return !now || now === originPkg;
}

function recoverFromJump(originPkg) {
    if (!originPkg) return false;
    console.log(">>> 检测到广告跳转，尝试返回来源应用: " + originPkg);
    if (backToOrigin(originPkg)) {
        console.log(">>> 返回键已回到来源应用: " + originPkg);
        return true;
    }
    var now = getCurrentPkg();
    if (now && now !== originPkg) {
        try {
            if (typeof app !== "undefined" && app.launchPackage) {
                app.launchPackage(originPkg);
                sleep(800);
            } else {
                home();
                sleep(300);
            }
        } catch (e) {
            try { home(); } catch (e2) {}
        }
    }
    now = getCurrentPkg();
    console.log(">>> 返回结果: " + (now || "未知"));
    return !now || now === originPkg;
}

function sleepInterruptible(totalMs, onTick) {
    var step = 200;
    var waited = 0;
    while (waited < totalMs && autoRunning) {
        sleep(step);
        waited += step;
        if (onTick) {
            try { onTick(totalMs - waited); } catch (e) {}
        }
    }
}

function startAuto() {
    if (autoRunning) return;
    autoRunning = true;
    autoThread = threads.start(function() {
        console.log(">>> 自动模式开启（识别后等待 " + AD_WAIT_SECONDS + " 秒再关闭）");
        setStatus("status:idle");

        var lastAttemptFailed = false;
        var failStreak = 0;

        while (autoRunning) {
            try {
                // 同一轮只判定一次广告场景；下面 collectCandidates 不改变界面，
                // 原来紧接着的第二次 isAdContext() 是纯粹的多余全树扫描。
                var adCtx = isAdContext();
                if (!adCtx) {

                    if (failStreak > 0) console.log(">>> 广告场景消失，重置失败计数");
                    lastAttemptFailed = false;
                    failStreak = 0;
                    setStatus("status:idle");
                } else {
                    var btns = collectCandidates();

                    if (btns.length > 0 || adCtx || isWebviewAd() || isVideoAdPage()) {
                        var originPkg = getCurrentPkg();
                        var jumped = false;
                        var closed = false;
                        if (lastAttemptFailed) {

                            console.log(">>> 广告仍在，跳过等待直接重试（第 " + (failStreak + 1) + " 次）");
                            setStatus("status:running");
                        } else {

                            setStatus("status:detected");
                            console.log(">>> 识别到广告，等待 " + AD_WAIT_SECONDS + " 秒后关闭...");

                            var lastSec = AD_WAIT_SECONDS;
                            sleepInterruptible(AD_WAIT_MS, function(remain) {
                                var sec = Math.ceil(remain / 1000);
                                if (sec !== lastSec && sec >= 0) {
                                    lastSec = sec;

                                    setStatus(sec === AD_WAIT_SECONDS ? "status:detected" : "status:countdown:" + sec);
                                }
                            });
                        }

                        if (jumped) {
                            recoverFromJump(originPkg);
                            lastAttemptFailed = false;
                            failStreak = 0;
                            setStatus("status:idle");
                            continue;
                        }

                        if (autoRunning) {
                            setStatus("status:running");
                            console.log(">>> 开始尝试关闭");
                            var retryMs = lastAttemptFailed ? 2000 : 5000;
                            var endTs = Date.now() + retryMs;
                            while (autoRunning && Date.now() < endTs) {
                                if (handleAdOnce(originPkg)) { closed = true; break; }
                                if (originPkg && getCurrentPkg() !== originPkg) {
                                    console.log(">>> 关闭过程中跳转到其他应用");
                                    recoverFromJump(originPkg);
                                    jumped = true;
                                    break;
                                }
                                sleep(400);
                            }

                            if (jumped) {
                                closed = false;
                                lastAttemptFailed = false;
                                failStreak = 0;
                            } else if (closed && CONFIG.postClickSettleMs > 0) {
                                sleep(CONFIG.postClickSettleMs);
                                if (originPkg && getCurrentPkg() !== originPkg) {
                                    console.log(">>> 缓冲期间跳转到其他应用，返回来源");
                                    recoverFromJump(originPkg);
                                    jumped = true;
                                    closed = false;
                                }
                                // 完成页仍会命中 isAdContext，只有真正还需要点击的
                                // 确认/关闭/放弃按钮出现时才判定为未关闭。
                                if (hasPendingAction()) {
                                    console.log(">>> 缓冲后出现后续确认按钮，继续处理");
                                    closed = false;
                                }
                            }

                            if (closed) {

                                lastAttemptFailed = false;
                                failStreak = 0;
                            } else {

                                lastAttemptFailed = true;
                                failStreak++;
                                console.log(">>> 关闭未成功，已累计失败 " + failStreak + " 次");

                                if (failStreak >= 5) {
                                    console.log(">>> 连续失败过多，暂停 30 秒后快速重试");
                                    var cw = 0;
                                    while (autoRunning && cw < 30000) { sleep(200); cw += 200; }
                                    failStreak = 0;
                                }
                            }
                        }

                        // 关闭未成功时保持 running，避免悬浮窗在 running / idle 之间反复闪烁；
                        // 广告真正消失后下一轮会走 !adCtx 分支回到 idle。
                        if (!closed && !jumped && autoRunning) {
                            // 保持 running
                        } else {
                            setStatus("status:idle");
                        }
                    } else {
                        setStatus("status:idle");
                    }
                }
            } catch (e) {
                console.error("自动异常: " + e);
                setStatus("status:idle");
            }

            var step = 100;
            for (var t = 0; t < CONFIG.autoInterval && autoRunning; t += step) {
                sleep(step);
            }
        }
        setStatus("status:idle");
        console.log(">>> 自动模式结束");
    });
}

function stopAuto() {
    if (!autoRunning) return;
    autoRunning = false;
    if (autoThread) {
        try {
            autoThread.interrupt();
        } catch (e) {}
        autoThread = null;
    }
    setStatus("status:idle");
    console.log(">>> 自动模式关闭");
}

/* ==================== UI ==================== */
var win = floaty.window(
    <vertical bg="#CC1E1E1E" padding="4" margin="4" w="88">
        <button id="btnManual" text="关广告" textSize="12sp" w="*"
        padding="10 6" bg="#E53935" textColor="#FFFFFF"/>
        <button id="btnAuto" text="自动:关" textSize="12sp" w="*"
        padding="10 6" bg="#455A64" textColor="#FFFFFF"/>
        <button id="btnDump" text="扫描" textSize="12sp" w="*"
        padding="10 6" bg="#F9A825" textColor="#000000"/>
        <text id="statusText" text="status:idle" textSize="9sp" w="*" h="30"
        maxLines="2" textColor="#FFFFFF" gravity="center" padding="2 2" bg="#33222222"/>
    </vertical>
);

win.setPosition(20, Math.round(device.height * 0.1));

win.btnManual.click(function() {
    threads.start(function() {
        console.log(">>> 手动触发（立即关闭）");
        setStatus("status:running");
        try {
            handleAdOnce();
        } catch (e) {
            console.error("手动异常: " + e);
        } finally {
            if (!autoRunning) setStatus("status:idle");
        }
    });
});

win.btnAuto.click(function() {
    if (autoRunning) {
        stopAuto();
        win.btnAuto.setText("自动:关");
    } else {
        startAuto();
        win.btnAuto.setText("自动:开");
    }
});

win.btnDump.click(function() {
    threads.start(function() {
        try {
            dumpScreen();
        } catch (e) {
            console.error("扫描异常: " + e);
        }
    });
});

function quitScript() {
    stopAuto();
    toast("脚本已退出");
    try {
        win.close();
    } catch (e) {}
    exit();
}
win.btnManual.setOnLongClickListener(function() {
    quitScript();
    return true;
});
win.btnAuto.setOnLongClickListener(function() {
    quitScript();
    return true;
});
win.btnDump.setOnLongClickListener(function() {
    quitScript();
    return true;
});
win.statusText.setOnLongClickListener(function() {
    quitScript();
    return true;
});

setInterval(function() {}, 1000);
