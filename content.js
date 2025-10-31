// このスクリプトは <all_urls> の all_frames (iframeを含む) で実行される

// 自分が iframe の中にいるかだけを確認
if (window.top !== window.self) {
    
    // ★★★ デバッグログ (1) ★★★
    // これがコンソールに表示されれば、content.jsがiframeに注入された証拠
    console.log(`[content.js] 実行開始 (iframe内) - Name: ${window.name}`);

    let previousUrl = ""; // 前回のURLを保持する変数

    // 2秒ごとに現在のURLを確認する (ポーリング)
    setInterval(() => {
        
        // name のチェックを setInterval の「内側」に移動
        if (window.name.startsWith("frame_slot_")) {
            
            // ★★★ デバッグログ (2) ★★★
            // これが2秒ごとに出れば、nameを正しく認識し「監視中」である証拠
            // （※このログは確認できたら後で削除しないと、コンソールが埋まります）
            // console.log(`[content.js] 監視中... (Name: ${window.name})`);
        
            const currentUrl = window.location.href;

            if (currentUrl !== previousUrl) {
                
                previousUrl = currentUrl; 

                // ★★★ デバッグログ (3) ★★★
                // これが表示されれば、URL変更を検知し、background.js へ送信した証拠
                console.log(`[content.js] URL変更を検知! 送信します: ${currentUrl}`);

                // background.js にメッセージを送信
                chrome.runtime.sendMessage({
                    type: "IFRAME_URL_CHANGED",
                    frameName: window.name, 
                    url: currentUrl
                });
            }
        }
    }, 2000); // 2000ミリ秒 = 2秒
}