/* ==================== 选择器工厂 ==================== *
 * 原来每个关键词生成一个选择器，collectCandidates 每次要执行约 200 次
 * .find()（每次都是跨进程全树扫描）。现在每次只 find 一次全树，本地按
 * 关键词匹配并排序，保持「精确优先、再模糊」的分组顺序。
 * 不使用 xxxMatches，避免真机上返回空结果导致识别不到广告。
 */
var _sels = null;

function _batchSelector(kind, arr, exact) {
    function read(n) {
        try {
            if (kind === "text") return n.text ? (n.text() || "") : "";
            if (kind === "desc") return n.desc ? (n.desc() || "") : "";
            return n.id ? (n.id() || "") : "";
        } catch (e) {
            return "";
        }
    }

    return {
        find: function() {
            var decorated = [];
            try {
                var nodes = selector().find();
                for (var i = 0; i < nodes.length; i++) {
                    var n = nodes[i];
                    var v = read(n);
                    if (!v) continue;
                    for (var k = 0; k < arr.length; k++) {
                        if (exact ? v === arr[k] : v.indexOf(arr[k]) >= 0) {
                            decorated.push({ node: n, idx: k });
                            break;
                        }
                    }
                }
            } catch (e) {}
            // 原实现按 CONFIG 关键词顺序逐个 find，这里按关键词下标排序，
            // 保证组内点击优先级与原来一致。
            decorated.sort(function(a, b) {
                return a.idx - b.idx;
            });
            var out = [];
            for (var j = 0; j < decorated.length; j++) out.push(decorated[j].node);
            return out;
        },
        exists: function() {
            return this.find().length > 0;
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
 * isAdContext 的探针里，不能拿它判断"是否关掉"。这里复用完整的候选收集：
 * 凡是有可点击的关闭/跳过/确认按钮就算还有后续操作，包括角落图标在内的
 * 各类兜底按钮则由 core 的三个 finder 负责。
 */
function hasPendingAction() {
    try {
        return collectCandidates().length > 0;
    } catch (e) {}
    return false;
}

