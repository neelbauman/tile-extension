// ルールID（固定）
const REMOVE_HEADERS_RULE_ID = 1;

// 拡張機能インストール時にルールを設定
chrome.runtime.onInstalled.addListener(() => {
  console.log("[background.js] ルールを設定します...");
  
  // 既存のルールを一旦クリア
  chrome.declarativeNetRequest.getDynamicRules(async (rules) => {
    const removeRuleIds = rules.map(r => r.id);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: removeRuleIds
    });

    // 新しいルールを追加
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [
        {
          "id": REMOVE_HEADERS_RULE_ID,
          "priority": 1,
          "action": {
            "type": "modifyHeaders",
            "responseHeaders": [
              // これら2つのヘッダーをレスポンスから削除する
              { "header": "x-frame-options", "operation": "remove" },
              { "header": "content-security-policy", "operation": "remove" }
            ]
          },
          "condition": {
            // "sub_frame" (iframe) として読み込まれるすべてのリソースを対象
            "resourceTypes": ["sub_frame"]
          }
        }
      ]
    });
    console.log("[background.js] ルール設定完了。");
  });
});

// アイコンクリック時に管理ページを開く
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.create({ url: "management.html" });
});


/**
 * content.js (iframe内) からのメッセージをリッスンする
 */
chrome.runtime.onMessage.addListener((message, sender) => {
    
    // ★★★ デバッグログ (A) ★★★
    // これが表示されれば、background.js が content.js からメッセージを受信した証拠
    console.log("[background.js] メッセージ受信:", message); 

    if (message.type === "IFRAME_URL_CHANGED" && sender.tab) {
        
        // ★★★ デバッグログ (B) ★★★
        // これが表示されれば、tile.js (タブID) へ転送処理を実行した証拠
        console.log(`[background.js] tile.js (TabID: ${sender.tab.id}) へ転送します`);
        
        chrome.tabs.sendMessage(sender.tab.id, message, (response) => {
            if (chrome.runtime.lastError) {
                // tile.html 以外のタブの iframe で発生した場合はエラーになるが、
                // 無視して問題ない
                // console.log(chrome.runtime.lastError.message);
            }
        });
    }
    
    return true; 
});