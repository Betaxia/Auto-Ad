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
        setStatus("status:running");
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
