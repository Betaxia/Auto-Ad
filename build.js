#!/usr/bin/env node
/**
 * 把 src/ 下的模块按固定顺序合并成可运行的单文件脚本 1.2.js。
 *
 * 用法（在本文件所在目录执行）：
 *   node build.js            生成 ./1.2.js
 *   node build.js --apk      额外同步到 build_apk/project/1.2.js（覆盖该文件，用于打包 APK）
 *
 * 为什么还要合并成单文件：
 *   这是 Auto.js 6 脚本，build_apk/project/project.json 的 mainScriptFileName 指向 1.2.js，
 *   且原脚本所有 var / function 都依赖同一个全局作用域。保持单文件产物可以让运行与
 *   APK 打包流程完全不变；src/ 只是便于阅读和维护的源码分片。
 *
 * 注意：PARTS 的顺序就是 1.2.js 的章节顺序，不能随意调整。
 * 每个分片末尾自带一个空行，拼接不会增删代码，产物严格等于各分片之和。
 */

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, "src");
const OUT_FILE = path.join(ROOT, "1.2.js");
const APK_FILE = path.join(ROOT, "build_apk", "project", "1.2.js");

// 顺序 = 原文件章节顺序，勿调整
const PARTS = [
    ["01-config.js",        "头部说明、关键参数与 CONFIG 配置"],
    ["02-utils.js",         "基础工具：包名、节点签名、点击等"],
    ["03-ad-detection.js",  "广告场景判定与 looksLikeButton"],
    ["04-candidates.js",    "选择器工厂、复合节点与候选收集"],
    ["05-close-finders.js", "WebView / 角落 / 右上角关闭按钮识别"],
    ["06-diagnostics.js",   "屏幕节点扫描 dumpScreen"],
    ["07-core.js",          "核心：handleAdOnce 一轮处理"],
    ["08-auto-mode.js",     "状态提示与自动模式"],
    ["09-ui.js",            "悬浮窗 UI、按钮事件与入口"],
];

function build() {
    const chunks = [];
    for (const [name, desc] of PARTS) {
        const file = path.join(SRC_DIR, name);
        if (!fs.existsSync(file)) {
            throw new Error("缺少模块文件: src/" + name);
        }
        const buf = fs.readFileSync(file);
        if (buf.length === 0) {
            throw new Error("模块文件为空: src/" + name);
        }
        chunks.push(buf);
        console.log("  + src/" + name.padEnd(22) + desc);
    }

    const merged = Buffer.concat(chunks);
    fs.writeFileSync(OUT_FILE, merged);
    console.log("已生成 " + path.relative(ROOT, OUT_FILE) +
        "（" + merged.toString("utf8").split("\n").length + " 行, " + merged.length + " 字节）");

    if (process.argv.includes("--apk")) {
        if (!fs.existsSync(path.dirname(APK_FILE))) {
            throw new Error("打包目录不存在: " + path.dirname(APK_FILE));
        }
        fs.writeFileSync(APK_FILE, merged);
        console.log("已同步 " + path.relative(ROOT, APK_FILE) + "（用于 APK 打包）");
    }
}

try {
    build();
} catch (e) {
    console.error("构建失败: " + e.message);
    process.exit(1);
}
