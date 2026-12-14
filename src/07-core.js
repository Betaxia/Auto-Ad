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
                    // 不结束整轮，继续检查是否还有后续按钮要点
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
                }

                // 这里不能 stopAll：广告常有多级弹窗（关闭 -> 确认退出 / 我知道了），
                // 点一下就退出会让后续按钮没人点。只跳出本轮候选循环，
                // 由外层 iter 继续收集下一批按钮，直到完全没有候选为止。
                handled = true;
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

