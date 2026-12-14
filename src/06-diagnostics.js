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

