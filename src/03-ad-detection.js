/* ==================== 批量查询工具 ==================== *
 * 不使用 textMatches/idMatches/descMatches：真机上它们可能不抛异常却返回空结果，
 * 导致广告识别整体失效（原实现的回退分支因此永远不会触发）。
 * 改为一次 selector().find() 拿全树、本地遍历判断包含关系：
 * 语义与逐个 textContains 完全一致，但仍比每个关键词一次全树扫描快得多。
 */
function _matchAny(words, getter) {
    try {
        var nodes = selector().find();
        for (var i = 0; i < nodes.length; i++) {
            var v = "";
            try { v = getter(nodes[i]) || ""; } catch (e) {}
            if (!v) continue;
            for (var j = 0; j < words.length; j++) {
                if (v.indexOf(words[j]) >= 0) return true;
            }
        }
    } catch (e) {}
    return false;
}

function anyTextContains(words) {
    return _matchAny(words, function(n) {
        return n.text ? n.text() : "";
    });
}

function anyIdContains(words) {
    return _matchAny(words, function(n) {
        return n.id ? n.id() : "";
    });
}

function anyDescContains(words) {
    return _matchAny(words, function(n) {
        return n.desc ? n.desc() : "";
    });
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

