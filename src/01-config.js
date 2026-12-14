/**
 * 全能广告关闭助手 1.2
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

