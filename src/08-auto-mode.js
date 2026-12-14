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
                                if (handleAdOnce(originPkg)) {
                                    // handleAdOnce 内部已连点完当前所有候选，这里再确认一次
                                    // 有没有刚弹出的下一级按钮；有就继续点，而不是
                                    // 直接判成功、等下一轮 14 秒重新检测。
                                    if (!hasPendingAction()) {
                                        closed = true;
                                        break;
                                    }
                                    console.log(">>> 仍有后续按钮，继续关闭");
                                }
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

