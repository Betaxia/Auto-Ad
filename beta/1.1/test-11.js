/**
 * 全能广告关闭助手 v1.0+11beta
 * 状态提示：idle / detected+countdown / running
 */

/* ==================== ★ 关键参数 ==================== */
var AD_WAIT_SECONDS = 14;
var AD_WAIT_MS = AD_WAIT_SECONDS * 1000;

/* ==================== 配置区 ==================== */
var CONFIG = {
    clickGap: 250,
    // ★ 修复19（真机同一广告反复5次 / QuickNote 00:38:12–00:39:46）：
    // 点击生效后先等一个稳定缓冲再复查，排除"页面刷新导致节点暂时消失"的假成功。
    // 默认 1200ms：足以跨过多数广告页刷新的短暂过渡，又不过分拖慢正常关闭。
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
        // ★ 修复17（真机 ksad 完成弹窗 / QuickNote 00:28:48）：快手激励视频
        // 完成弹窗的退出按钮文案是"我要免看本次广告"，旧词表全漏判→只点到
        // 视频阶段已失效的"跳过"→反复无效。补入"免看"系列强放弃语义词。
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

// ★ 修复8：节点"存在性"判定键，专用于判断点击后节点是否消失。
// 完全不含 text/desc——广告"跳过"按钮文字会随倒计时秒数变化
// （"| 跳过" → "59s | 跳过"），含 text 的键会把"文字变化"误判为"节点消失"。
// 只用 class + id + 中心点粗网格（10%），容忍小幅位移，文字变化不影响。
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
        "距离领取", "倒计时", "剩余",
        // ★ 修复9（敌意测试H1）：真机落地页广告用词与启发式词表不同，
        // QuickNote 实测为"查看内容，获取奖励""点击允许打开微信"。
        "获取奖励", "领取奖励", "获得奖励", "打开微信", "允许打开",
        "领取福利", "立即领取", "提前领奖", "浏览广告", "观看广告"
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

/* 修复22：无文字 / 纯图像广告的结构性判定。
   真机日志里多次出现「候选为空 → 靠 findWebviewClose 兜底」，说明词表和
   WebView + id 组合都没命中；这类广告右上角有一个可点击的关闭控件
   （如 com.vivo.hybrid:id/right_close_layout，LinearLayout，无文字）。
   这里把「右上角 + 可点击 + 关闭语义 id/desc 或无文字图像/容器 + 无正常内容证据」
   作为广告场景铁证。只用 id/desc 做关闭语义判断，不用 text，避免把普通
   App 的「关闭」文字按钮误判成广告。*/
function hasCornerCloseEvidence() {
    try {
        var root = selector().findOne();
        if (!root) return false;
        var w = device.width;
        var h = device.height;
        var closeTokens = ["close", "skip", "dismiss", "cancel", "关闭", "跳过", "放弃"];
        var normalWords = ["返回", "分享", "收藏", "保存", "下载", "发送", "编辑", "删除", "投诉", "举报"];
        var found = false;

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
                    for (var ti = 0; ti < closeTokens.length; ti++) {
                        if (idl.indexOf(closeTokens[ti]) >= 0 ||
                            descl.indexOf(closeTokens[ti]) >= 0) {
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

                    if (inTopRight && sizeOK && structuralCls && explicitClose) {
                        var hasNormal = false;
                        try {
                            var all = selector().find();
                            for (var ai = 0; ai < all.length; ai++) {
                                var at = (all[ai].text && all[ai].text()) || "";
                                for (var wi = 0; wi < normalWords.length; wi++) {
                                    if (at.indexOf(normalWords[wi]) >= 0) {
                                        hasNormal = true;
                                        break;
                                    }
                                }
                                if (hasNormal) break;
                            }
                        } catch (e) {}
                        if (!hasNormal) {
                            found = true;
                            return;
                        }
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
    try { if (isWebviewAd()) return true; } catch (e) {}
    try { if (isVideoAdPage()) return true; } catch (e) {}

    var probes = [
        "跳过广告", "关闭广告", "跳过此广告", "关闭此广告",
        "放弃奖励", "领取奖励", "获取奖励", "观看", "秒广告",
        "跳过", "Skip", "Skip Ad",
        "再逛", "秒后可领奖", "秒后可领取", "后可领奖",
        "恭喜获得奖励", "获得奖励", "摇一摇", "跳转至第三方",
        // ★ 修复9（敌意测试H1）：真机落地页广告用语
        "允许打开微信", "打开微信", "查看内容", "提前领奖", "领取福利"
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

    // ★ 修复11（真机 168 节点扫描）：广告落地页上可见文字可能只有"待领取"
    // "获得9.9元话费"等，词表全部漏判，但页面存在广告 SDK 的标准关闭控件
    // （dp_close_iv / dp_content_root_container_rl / *_reward_*_close 等）。
    // 这类 id 是结构性铁证，不依赖易变的诱导文案。命中即判定为广告场景，
    // 否则自动模式入口 if(!isAdContext()) 会跳过，出现"手动能关、自动不关"。
    try {
        var adIdMarks = ["dp_close", "dp_content_root", "dp_container",
            "reward_video", "voice_close", "_ad_close", "ad_close_iv"];
        for (var ai = 0; ai < adIdMarks.length; ai++) {
            if (idContains(adIdMarks[ai]).exists()) return true;
        }

        // ★ 修复18（真机 00:27:47 落地页扫描 / 161 节点）：推广落地页是
        // WebView + 裸关闭控件 id（close_btn / skip_button / dialog_close_button），
        // 无任何广告文案、无 dp_* SDK id，旧版 isAdContext=false → 自动模式跳过。
        // 单看 close_btn 会误伤普通 App，但"WebView + 关闭控件 id"组合足够特异。
        var hasWv = false;
        try { hasWv = className("android.webkit.WebView").exists(); } catch (e) {}
        if (hasWv) {
            var shellCloseIds = ["close_btn", "skip_button", "dialog_close_button",
                "dialog_action_button", "iv_close", "close_iv"];
            for (var si = 0; si < shellCloseIds.length; si++) {
                if (idContains(shellCloseIds[si]).exists()) return true;
                if (descContains(shellCloseIds[si]).exists()) return true;
            }
        }
    } catch (e) {}

    // 修复22：无文字 / 纯图像广告，靠右上角可点击关闭控件做结构性判定
    try { if (hasCornerCloseEvidence()) return true; } catch (e) {}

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
                        // ★ 修复16（探针R3）：原"任何全屏 ImageView 即判广告"过于激进，
                        // 图库/相册/文章大图页会被误判为广告→自动模式误点返回键/乱点。
                        // 收紧：必须可点击 + 同页无"正常内容"证据（返回/分享/收藏/页码等），
                        // 才当作全屏广告图。真机落地页已由 isWebviewAd/adIdMarks/文案三重覆盖，
                        // 不依赖这条弱规则。
                        if (cls.indexOf("ImageView") >= 0 &&
                            b.width() > device.width * 0.8 &&
                            b.height() > device.height * 0.5) {
                            var clkBig = n.clickable ? n.clickable() : false;
                            var hasNormalEvidence = false;
                            try {
                                var normalWords = ["返回", "分享", "收藏", "保存", "下载", "发送", "编辑", "删除"];
                                var allN = selector().find();
                                for (var ni = 0; ni < allN.length; ni++) {
                                    var nt = (allN[ni].text && allN[ni].text()) || "";
                                    for (var nw = 0; nw < normalWords.length; nw++) {
                                        if (nt.indexOf(normalWords[nw]) >= 0) { hasNormalEvidence = true; break; }
                                    }
                                    if (hasNormalEvidence) break;
                                }
                            } catch (e) {}
                            if (clkBig && !hasNormalEvidence) {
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

        if (id) {
            var idLower = id.toLowerCase();
            for (var i = 0; i < CONFIG.idKeys.length; i++) {
                if (idLower.indexOf(CONFIG.idKeys[i].toLowerCase()) >= 0) {
                    return true;
                }
            }
        }

        if (!label) return false;

        // ★ 修复21（真机 QuickNote 13:24:33/13:24:35）：过滤"看广告领奖励"类诱导
        // 按钮。真机"观看16秒广告领取奖励｜关闭广告"含"关闭广告"字样被当关闭
        // 候选反复点击，虽点击无效但可能触发广告 SDK 其它动作。规则：含
        // "观看/浏览/看广告" 且同时含 "奖励/领取/福利/金币/红包/秒广告"，
        // 且长度>6（真关闭按钮都很短）。dp_close_iv 这类无文字靠 id 命中的
        // 真按钮 label 为空不会走到这里，不受影响。
        var induce = false;
        if ((label.indexOf("观看") >= 0 || label.indexOf("浏览") >= 0 || label.indexOf("看广告") >= 0) &&
            (label.indexOf("奖励") >= 0 || label.indexOf("领取") >= 0 ||
             label.indexOf("福利") >= 0 || label.indexOf("金币") >= 0 ||
             label.indexOf("红包") >= 0 || label.indexOf("秒广告") >= 0)) {
            induce = true;
        }
        if (induce && label.length > 6) return false;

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
            "仍要退出", "仍要关闭", "残忍离开", "残忍拒绝",
            "免看", "不看本次", "跳过本次"   // ★ 修复17：真机 ksad 完成弹窗退出词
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
        // ★ 修复14：confirmKeys（坚持退出/残忍离开等最关键的退出按钮）
        // 之前只查 text，真机上若用 desc 表达就整组漏判，脚本会误点回"跳过"。
        // 与 abandon 组一样，text/desc 双通道收集。
        confirmDescExact: CONFIG.confirmKeys.map(function(k) {
            return desc(k);
        }),
        confirmDescLoose: CONFIG.confirmKeys.map(function(k) {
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
    collectGroup(s.confirmDescExact, 1);   // ★ 修复14：退出按钮 text/desc 双通道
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

                        // ★ 修复12（真机 268 节点扫描 / 23:29:52）：
                        // 原 clsOK 允许 clk=false 的装饰图混入候选（左上角的商品图恰好
                        // 是 ImageView），findWebviewClose 又按"左上优先"排序，于是
                        // 选中了左上角不可点击的装饰图 (49,175,203,231)，点它什么也
                        // 关不掉却报"本轮处理完成"→ 广告循环。
                        // 关闭按钮必须可点击；且真机广告关闭图几乎都在右上角，右上角优先。
                        var clsOK = clk && (
                            cls.indexOf("RelativeLayout") >= 0 ||
                            cls.indexOf("FrameLayout") >= 0 ||
                            cls.indexOf("LinearLayout") >= 0 ||
                            cls.indexOf("ImageView") >= 0 ||
                            cls.indexOf("ImageButton") >= 0 ||
                            cls.indexOf("Button") >= 0 ||
                            cls === "android.view.View"
                        );
                        // ★ 修复12：带文字的可点击控件（如右上角"投诉""立即打开"）
                        // 不能当关闭按钮。真机 23:24:37 右上角"投诉" clk=true、
                        // class=TextView，曾被误选。关闭图是无文字的图像/容器控件。
                        var lbl = "";
                        try { lbl = (node.text ? node.text() : "") || (node.desc ? node.desc() : "") || ""; } catch (e) {}
                        var hasText = lbl.replace(/[|｜\s]/g, "") !== "";
                        // ★ 修复15（真机跳转 Edge / 探针 R1、R2）：原 closeWord 含裸 X 且带 i，
                        // 会把任意含字母 x 的品牌/外链角标(如 Ximalaya)当成关闭按钮——这类
                        // 角标多为外链，点了直接跳浏览器。改为：标签整体是关闭符号(×/✕/✖/x)
                        // 或含明确的"关闭/跳过/close/done"词才算；补入真机常见 ✕(U+2715)、✖(U+2716)。
                        var lblKey = lbl.replace(/[|｜\s]/g, "");
                        var closeWord = /关闭|跳过|close|done/i.test(lbl) ||
                            /^(×|✕|✖|x)$/i.test(lblKey);

                        if ((inTopLeft || inTopRight) && clsOK && (!hasText || closeWord)) {
                            candidates.push({
                                node: node,
                                // 右上角优先（score 更小）；同为右上角时面积小的优先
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
                    // ★ 修复13（成功样本的鲁棒性探针）：带文字的控件（如"投诉""举报"
                    // "立即打开"）不是关闭图，必须排除；否则角落兜底会误点它们。
                    // 只取真实 text/desc，不用 nodeLabel（它无文字时返回"?"占位符，
                    // 会把纯关闭图误判成"有文字"而排除）。
                    var lbl = "";
                    try { lbl = (node.text ? node.text() : "") || (node.desc ? node.desc() : "") || ""; } catch (e) {}
                    var hasText = lbl.replace(/[|｜\s]/g, "") !== "";
                    // ★ 修复15：与 findWebviewClose 同步——关闭符号必须整体匹配，
                    // 避免含 x 的品牌/外链角标被误当关闭按钮点了跳浏览器；补入 ✕/✖。
                    var lblKey = lbl.replace(/[|｜\s]/g, "");
                    var closeWord = /关闭|跳过|close|done/i.test(lbl) ||
                        /^(×|✕|✖|x)$/i.test(lblKey);

                    if (clsOK && !isBadId(id) && (!hasText || closeWord)) {
                        candidates.push({
                            node: node,
                            // ★ 右上优先：真机广告关闭图绝大多数在右上角，
                            // 左上角常是返回箭头/装饰 logo，原"左上优先"会误选装饰图。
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
        var stopAll = false;   // ★ 修复6：点击一旦生效就结束整轮，不再空转外层循环

        for (var iter = 0; iter < CONFIG.maxIter && !stopAll; iter++) {
            var btns = collectCandidates();

            if (btns.length === 0) {
                // ★ 修复12：兜底结构识别不再依赖 isWebviewAd()/isAdContext()。
                // 真机 23:24:37 快应用落地页：广告场景:false、WebView广告:false，
                // 词表全漏判，但左上角有 clk=true 的真关闭图。若继续用 isAdContext
                // 当门，findCornerClose 永远走不到，出现"手动能关、自动无候选"。
                // 角落识别本身是结构特征，误伤概率低，候选为空时无条件尝试即可。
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

                // ★ 修复5：用不含精确坐标的稳定键去重，避免按钮位移动画导致
                // 同一按钮被连点 maxIter 次、坐标一路漂移误触其它元素。
                var clickKey = nodeClickKey(b.node);
                if (clickKey && clickedSigs[clickKey]) continue;
                if (clickKey) clickedSigs[clickKey] = true;

                // 修复23：点击前确认仍在来源应用，避免广告已跳走后乱点别的 App
                if (expectedPkg && getCurrentPkg() !== expectedPkg) {
                    console.log(">>> 广告已跳转到其他应用，中止本轮点击");
                    stopAll = true;
                    break;
                }

                console.log(">>> 第 " + (iter + 1) + " 轮：点击【" + b.label + "】(g" + b.group + ")");

                // ★ 修复8：判活用 nodePresenceKey（不含 text），不用 nodeSignature。
                // 真机根因：广告"跳过"按钮文字随倒计时变化（"| 跳过"→"59s | 跳过"），
                // nodeSignature 含 text 会误变，导致脚本把"文字变化"当成"节点消失"，
                // 误判点击成功 → 广告没关 → 循环下一轮 14 秒倒计时。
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
                    handled = true;   // 拿不到键，无法校验，保守认为已处理
                    stopAll = true;
                    break;
                }

                var still = false;
                try {
                    var btns2 = collectCandidates();
                    for (var k = 0; k < btns2.length; k++) {
                        // 存在性键只含 class/id/粗网格位置：文字变化、小幅位移都不影响，
                        // 只有节点真的消失才判为点击成功。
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

                // ★ 修复20（真机 QuickNote 13:24:16–13:24:39）：节点消失 ≠ 广告关闭。
                // 真机现象：点"关闭"/dp_close_iv 后节点消失，但同时弹出"残忍离开"
                // 确认框，拼多多 WebView 广告主体仍在。旧逻辑立刻 stopAll 结束本轮，
                // 只能等外层 1.2s 复查发现没关→重走整个循环→同一广告反复。
                // 修复：点击成功后立刻复查广告场景，仍在则不结束本轮，跳回外层重新
                // 收集候选（"残忍离开"会以 g1 优先被点）。这样一次 handleAdOnce 即可
                // 串行走完"点关闭→弹确认→点残忍离开→广告消失"。
                if (CONFIG.postClickSettleMs > 0) {
                    sleep(CONFIG.postClickSettleMs);
                    var adStillAfter = false;
                    try { adStillAfter = isAdContext(); } catch (e) {}
                    if (adStillAfter) {
                        console.log(">>> 节点消失但广告场景仍在，继续处理确认弹窗");
                        handled = false;
                        break;   // 跳出内层 for(i)，外层 for(iter) 重新 collectCandidates
                    }
                }

                handled = true;   // ★ 节点消失 + 广告场景消失 = 真成功
                stopAll = true;
                break;
            }

            if (!acted) {
                console.log(">>> 第 " + (iter + 1) + " 轮：未产生点击，结束");
                break;
            }
        }

        // ★ 修复10（敌意测试H2）：候选全是"假关闭文案"（诱导句里含"关闭广告"
        // 但节点不是按钮，点击无效）时，collectCandidates 非空导致角落兜底从未触发。
        // 真机 QuickNote：右上角真实关闭是无文字的角落控件，必须用角落识别兜底。
        // ★ 修复12：去掉 isAdContext() 门——广告场景词表漏判时兜底也应生效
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
                        // 角落控件通常不在候选表里，需直接复查节点是否还在
                        try { if (corner2.visibleToUser()) still2 = true; } catch (e) {}
                        if (!still2) handled = true;
                    } else {
                        handled = true;
                    }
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

/* 修复23：广告点击后跳到其他应用（设置/浏览器/应用商店）时，
   不要在陌生应用里继续找按钮乱点；先返回来源 App 并重置本轮。*/
/* 只按返回键尝试回到来源应用；成功返回 true。期间不推进倒计时。*/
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

/* onJump：返回 true 表示跳转已按返回键处理并成功回到来源应用（计时暂停期间不累加 waited）；
   返回 false 表示倒计时结束但仍在别的 App，调用方按失败处理。*/
/* 倒计时循环内不做任何 getCurrentPkg 调用：真机上该调用耗时数秒，
   每轮调用两次会把 14 秒倒计时拖成几十秒。跳转检测放在点击阶段和缓冲复查阶段。*/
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

        // ★ 修复7：同一广告未关掉时不重复完整倒计时。
        // 真机现象：一个广告循环两次（广告视频阶段倒计时→关闭失败→弹窗出现又倒计时一轮）。
        // 根因：自动模式对"没关掉的广告"没有记忆，每轮都从头等 14 秒。
        var lastAttemptFailed = false;   // 上一次关闭尝试是否失败
        var failStreak = 0;              // 连续失败次数

        while (autoRunning) {
            try {
                if (!isAdContext()) {
                    // 广告场景消失（说明已关闭或从未出现），重置失败记忆
                    if (failStreak > 0) console.log(">>> 广告场景消失，重置失败计数");
                    lastAttemptFailed = false;
                    failStreak = 0;
                    setStatus("status:idle");
                } else {
                    var btns = collectCandidates();
                    if (btns.length > 0 || isWebviewAd() || isVideoAdPage()) {
                        var originPkg = getCurrentPkg();   // 修复23：记住广告来源应用
                        var jumped = false;
                        if (lastAttemptFailed) {
                            // 同一广告尚未关掉：跳过 14 秒等待，直接快速重试
                            console.log(">>> 广告仍在，跳过等待直接重试（第 " + (failStreak + 1) + " 次）");
                            setStatus("status:running");
                        } else {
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
                        }

                        if (jumped) {
                            recoverFromJump(originPkg);
                            lastAttemptFailed = false;
                            failStreak = 0;
                            setStatus("status:idle");
                            continue;
                        }

                        if (autoRunning) {
                            setStatus("status:running");   // ★ 正在关闭
                            console.log(">>> 开始尝试关闭");
                            var retryMs = lastAttemptFailed ? 2000 : 5000;
                            var endTs = Date.now() + retryMs;
                            var closed = false;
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

                            // ★ 修复19（真机同一广告反复5次 / QuickNote 00:38:12–00:39:46）：
                            // 用户注释"处理结束太快、没刷新出来就进下一个循环"。根因：点击成功
                            // 只说明按钮节点消失，可能只是广告页刷新的中间态，广告并没关掉；
                            // 旧版立即当成功→清零失败记忆→下一轮又等 14 秒→同一个广告反复。
                            // 修复：报成功后缓冲一小段，复查广告场景是否整体消失；仍在则视为
                            // 未真正关闭，走失败记忆快速重试（跳过 14 秒），不再当新广告处理。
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
                                var adStillOn = false;
                                try { adStillOn = isAdContext(); } catch (e) {}
                                if (adStillOn) {
                                    console.log(">>> 缓冲后广告场景仍在，判定未真正关闭，快速重试");
                                    closed = false;
                                }
                            }

                            if (closed) {
                                // 关闭成功，清除失败记忆
                                lastAttemptFailed = false;
                                failStreak = 0;
                            } else {
                                // 关闭失败：记住，下一轮不再重复 14 秒倒计时
                                lastAttemptFailed = true;
                                failStreak++;
                                console.log(">>> 关闭未成功，已累计失败 " + failStreak + " 次");
                                // 连续失败退避：超过 5 次则暂停较长一段时间，避免高频空转。
                                // 注意：不重置 lastAttemptFailed，否则下一轮又会误当新广告
                                // 重新倒计时 14 秒（真机"循环两次"的根因）。
                                if (failStreak >= 5) {
                                    console.log(">>> 连续失败过多，暂停 30 秒后快速重试");
                                    var cw = 0;
                                    while (autoRunning && cw < 30000) { sleep(200); cw += 200; }
                                    failStreak = 0;   // 仅清计数用于再次触发退避，保留失败记忆
                                }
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