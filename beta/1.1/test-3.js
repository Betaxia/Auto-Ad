/**
 * 全能广告关闭助手 v1.0+2beta
 * 状态提示：idle / detected+countdown / running
 */

/* ==================== ★ 关键参数 ==================== */
var AD_WAIT_SECONDS = 14;
var AD_WAIT_MS = AD_WAIT_SECONDS * 1000;

/* ==================== 配置区 ==================== */
var CONFIG = {
    clickGap: 150,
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
        "坚持放弃", "继续放弃", "放弃任务"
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
        "放弃本次", "放弃该奖励", "不要奖励"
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
    try {
        var p = currentPackage();
        if (p) return p;
    } catch (e) {}
    try {
        var c = currentComponent();
        if (c) return c.packageName || "";
    } catch (e) {}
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

// ★ 修复5：稳定的点击去重键。nodeSignature 含精确坐标，按钮有位移动画时
// 签名会变化，导致 clickedSigs 去重失效、同一按钮被连点 maxIter 次并漂移误触。
// 这里用语义标识（text/desc/id/class）+ 粗粒度位置网格，位移几像素不会改变键值。
function nodeClickKey(node) {
    try {
        var t = node.text ? (node.text() || "") : "";
        var d = node.desc ? (node.desc() || "") : "";
        var id = node.id ? (node.id() || "") : "";
        var cls = node.className ? (node.className() || "") : "";
        var b = node.bounds();
        var w = device.width || 1;
        var h = device.height || 1;
        // 5% 粗粒度网格：容忍广告按钮的小幅位移动画，同时区分不同区域的同类按钮
        var gx = Math.round(b.left / w * 20);
        var gy = Math.round(b.top / h * 20);
        return (t || d || "") + "|" + id + "|" + cls + "|" + gx + "," + gy;
    } catch (e) {
        return "";
    }
}

function clickNode(node) {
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

/* ==================== WebView 广告场景判定 ==================== */
function isWebviewAd() {
    var hasWv = false;
    try {
        hasWv = className("android.webkit.WebView").exists();
    } catch (e) {}
    if (!hasWv) return false;

    var adTexts = [
        "秒后可领奖", "秒后可领取", "秒后关闭", "秒后跳过",
        "再逛", "后可领奖", "后可领取",
        "距离领取", "倒计时", "剩余"
    ];
    for (var i = 0; i < adTexts.length; i++) {
        try {
            if (textContains(adTexts[i]).exists()) return true;
        } catch (e) {}
    }
    return false;
}

/* ==================== 激励视频广告完成页判定 ==================== */
function isVideoAdPage() {
    try {
        if (!className("android.view.TextureView").exists()) return false;
    } catch (e) {
        return false;
    }
    var probes = [
        "恭喜获得奖励", "恭喜获得", "获得奖励", "领取成功",
        "摇一摇", "跳转至第三方", "点击跳转",
        "跳转至第三方应用", "第三方应用或详情页",
        "摇一摇跳转"
    ];
    for (var i = 0; i < probes.length; i++) {
        try {
            if (textContains(probes[i]).exists()) return true;
        } catch (e) {}
    }
    return false;
}

/* ==================== 广告场景判定 ==================== */
function isAdContext() {
    try { if (isWebviewAd()) return true; } catch (e) {}
    try { if (isVideoAdPage()) return true; } catch (e) {}

    var probes = [
        "跳过广告", "关闭广告", "跳过此广告", "关闭此广告",
        "放弃奖励", "领取奖励", "观看", "秒广告",
        "跳过", "Skip", "Skip Ad",
        "再逛", "秒后可领奖", "秒后可领取", "后可领奖",
        "恭喜获得奖励", "获得奖励", "摇一摇", "跳转至第三方"
    ];
    for (var i = 0; i < probes.length; i++) {
        try {
            if (textContains(probes[i]).exists()) return true;
        } catch (e) {}
    }

    // ★ 修复1：复合"放弃 + 奖励"按钮的文字分散在多个子节点时，
    // 上面 probes 只匹配连续关键词会漏判，导致自动模式直接跳过。
    try {
        if (textContains("放弃").exists() && textContains("奖励").exists()) return true;
    } catch (e) {}

    try {
        var root = selector().findOne();
        if (root) {
            var found = false;
            (function check(n, d) {
                if (!n || d > 12 || found) return;
                try {
                    if (n.visibleToUser && n.visibleToUser()) {
                        var b = n.bounds();
                        var cls = n.className ? (n.className() || "") : "";
                        if (cls.indexOf("ImageView") >= 0 &&
                            b.width() > device.width * 0.8 &&
                            b.height() > device.height * 0.5) {
                            found = true;
                            return;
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

        if (id) {
            var idLower = id.toLowerCase();
            for (var i = 0; i < CONFIG.idKeys.length; i++) {
                if (idLower.indexOf(CONFIG.idKeys[i].toLowerCase()) >= 0) {
                    return true;
                }
            }
        }

        if (!label) return false;

        if (label.indexOf("\n") >= 0 || label.indexOf("\r") >= 0) return false;
        if (label.indexOf("？") >= 0 || label.indexOf("?") >= 0) return false;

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
            "仍要退出", "仍要关闭", "残忍离开", "残忍拒绝"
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

/* ==================== 选择器工厂 ==================== */
var _sels = null;

function getSelectors() {
    if (_sels) return _sels;

    function byExact(arr) {
        return arr.map(function(k) {
            return text(k);
        });
    }

    function byLoose(arr) {
        return arr.map(function(k) {
            return textContains(k);
        });
    }

    var s = {
        confirmExact: byExact(CONFIG.confirmKeys),
        primaryExact: byExact(CONFIG.primaryKeys),
        abandonExact: byExact(CONFIG.abandonKeys),
        fallbackExact: byExact(CONFIG.fallbackKeys),

        confirmLoose: byLoose(CONFIG.confirmKeys),
        primaryLoose: byLoose(CONFIG.primaryKeys),
        abandonLoose: byLoose(CONFIG.abandonKeys),
        fallbackLoose: byLoose(CONFIG.fallbackKeys),

        descExact: CONFIG.descKeys.map(function(k) {
            return desc(k);
        }),
        descLoose: CONFIG.descKeys.map(function(k) {
            return descContains(k);
        }),

        abandonDescExact: CONFIG.abandonDescKeys.map(function(k) {
            return desc(k);
        }),
        abandonDescLoose: CONFIG.abandonDescKeys.map(function(k) {
            return descContains(k);
        }),

        idLoose: CONFIG.idKeys.map(function(k) {
            return idContains(k);
        }),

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
    var seenSig = {};   // ★ 修复4：同一节点会被多个选择器命中，按签名去重

    function push(node, group, allowNoLabel) {
        if (!node) return;
        if (!visible(node)) return;
        if (!allowNoLabel && !looksLikeButton(node)) return;
        var sig = nodeSignature(node);
        if (seenSig[sig]) return;   // ★ 修复4
        seenSig[sig] = true;
        result.push({
            node: node,
            sig: sig,
            label: nodeLabel(node),
            group: group
        });
    }

    function collectGroup(selectors, group) {
        for (var i = 0; i < selectors.length; i++) {
            try {
                var arr = selectors[i].find();
                if (arr && arr.length > 0) {
                    for (var j = 0; j < arr.length; j++) push(arr[j], group, false);
                }
            } catch (e) {}
        }
    }

    var s = getSelectors();

    collectGroup(s.confirmExact, 1);
    collectGroup(s.confirmLoose, 1);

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

/* ==================== WebView 广告关闭按钮识别 ==================== */
function findWebviewClose() {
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

                        var clsOK = clk ||
                            cls.indexOf("RelativeLayout") >= 0 ||
                            cls.indexOf("FrameLayout") >= 0 ||
                            cls.indexOf("LinearLayout") >= 0 ||
                            cls.indexOf("ImageView") >= 0 ||
                            cls.indexOf("ImageButton") >= 0 ||
                            cls.indexOf("Button") >= 0;

                        if ((inTopLeft || inTopRight) && clsOK) {
                            candidates.push({
                                node: node,
                                score: inTopLeft ? 1 : 2,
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
function findCornerClose() {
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

                    if (clsOK && !isBadId(id)) {
                        candidates.push({
                            node: node,
                            score: inLeftArea ? 1 : 2,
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

function handleAdOnce() {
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
        var stopAll = false;   // ★ 修复6：点击一旦生效就结束整轮，不再空转外层循环

        for (var iter = 0; iter < CONFIG.maxIter && !stopAll; iter++) {
            var btns = collectCandidates();

            if (btns.length === 0) {
                if (isWebviewAd()) {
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
                }

                if (btns.length === 0 && isAdContext()) {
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

                // ★ 修复5：用不含精确坐标的稳定键去重，避免按钮位移动画导致
                // 同一按钮被连点 maxIter 次、坐标一路漂移误触其它元素。
                var clickKey = nodeClickKey(b.node);
                if (clickKey && clickedSigs[clickKey]) continue;
                if (clickKey) clickedSigs[clickKey] = true;

                console.log(">>> 第 " + (iter + 1) + " 轮：点击【" + b.label + "】(g" + b.group + ")");

                var beforeSig = b.sig;
                clickNode(b.node);
                acted = true;
                sleep(CONFIG.clickGap);

                // ★ 修复3：只有确认节点消失才算处理成功，避免点击无效时
                // 自动模式的 5 秒重试循环被提前 break。
                if (!beforeSig) {
                    handled = true;   // 拿不到签名，无法校验，保守认为已处理
                    stopAll = true;
                    break;
                }

                var still = false;
                try {
                    var btns2 = collectCandidates();
                    for (var k = 0; k < btns2.length; k++) {
                        if (btns2[k].sig === beforeSig) {
                            still = true;
                            break;
                        }
                    }
                } catch (e) {}

                if (still) {
                    console.log(">>> 点击无效（节点未消失），试下一个候选");
                    continue;
                }
                handled = true;   // ★ 修复3：点击确实生效（节点已消失）
                stopAll = true;   // ★ 修复6：一次成功点击即结束，避免空转多轮误点其它按钮
                break;
            }

            if (!acted) {
                console.log(">>> 第 " + (iter + 1) + " 轮：未产生点击，结束");
                break;
            }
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
//   status:idle                    —— 闲置
//   status:detected                —— 检测到广告（倒计时 14 秒的初始态）
//   status:countdown:X             —— 倒计时中（X 为剩余秒数，非 14）
//   status:running                 —— 正在关闭广告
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
        while (autoRunning) {
            try {
                if (!isAdContext()) {
                    setStatus("status:idle");
                } else {
                    var btns = collectCandidates();
                    if (btns.length > 0 || isWebviewAd() || isVideoAdPage()) {
                        // ★ 倒计时 14 秒（初始）只显示 detected，其余显示 countdown:X
                        setStatus("status:detected");
                        console.log(">>> 识别到广告，等待 " + AD_WAIT_SECONDS + " 秒后关闭...");

                        var lastSec = AD_WAIT_SECONDS;
                        sleepInterruptible(AD_WAIT_MS, function(remain) {
                            var sec = Math.ceil(remain / 1000);
                            if (sec !== lastSec && sec >= 0) {
                                lastSec = sec;
                                // ★ 完整等待秒数显示 detected，倒数中显示 countdown:X
                                setStatus(sec === AD_WAIT_SECONDS ? "status:detected" : "status:countdown:" + sec);
                            }
                        });

                        if (autoRunning) {
                            setStatus("status:running");   // ★ 正在关闭
                            console.log(">>> 等待结束，开始尝试关闭");
                            var endTs = Date.now() + 5000;
                            while (autoRunning && Date.now() < endTs) {
                                if (handleAdOnce()) break;
                                sleep(400);
                            }
                        }

                        setStatus("status:idle");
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
        setStatus("status:running");   // ★ 正在关闭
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