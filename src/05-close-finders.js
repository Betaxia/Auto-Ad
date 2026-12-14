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

