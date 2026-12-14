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

