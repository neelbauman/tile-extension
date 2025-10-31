/**
 * グローバル変数（このタブの状態を保持）
 */
let currentProjectName = null;
let currentUrlState = {
    frame1: null,
    frame2: null,
    frame3: null,
    frame4: null
};
let saveDebounceTimer = null; // 自動保存用のタイマー

/**
 * ページ読み込み完了時の処理
 */
document.addEventListener('DOMContentLoaded', async () => {
    
    // === 1. iframeにURLとNameを設定し、ページタイトルを変更 ===
    try {
        const data = await chrome.storage.local.get(['launchUrls', 'launchProjectName']);
        const urls = data.launchUrls;
        currentProjectName = data.launchProjectName; // プロジェクト名をグローバル変数に保持

        if (urls && urls.length === 4 && currentProjectName) {
            
            document.title = `[ ${currentProjectName} ] - 4画面タイル表示`; 

            // URLを現在の状態として初期化
            currentUrlState.frame1 = urls[0];
            currentUrlState.frame2 = urls[1];
            currentUrlState.frame3 = urls[2];
            currentUrlState.frame4 = urls[3];

            // iframe要素を取得
            const iframes = [
                document.getElementById('frame1'),
                document.getElementById('frame2'),
                document.getElementById('frame3'),
                document.getElementById('frame4')
            ];
            
            // 各iframeにURLを設定
            iframes.forEach((frame, index) => {
                frame.src = urls[index];
            });

            // 使用後、一時ストレージの起動データを削除
            await chrome.storage.local.remove(['launchUrls', 'launchProjectName']);

        } else {
            console.error('[tile.js] 起動するURLまたはプロジェクト名が見つかりません。', data);
            document.title = "起動エラー";
        }
    } catch (error) {
        console.error('[tile.js] URLの読み込みエラー:', error);
        document.title = "起動エラー";
    }

    
    // === 2. リサイズ処理のロジック ===
    setupResizingLogic();

    const reloadButtons = document.querySelectorAll('.reload-button');
    reloadButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            // イベントが親要素（リサイズハンドルなど）に伝播するのを防ぐ
            e.stopPropagation(); 
            
            const targetId = button.dataset.target;
            const iframe = document.getElementById(targetId);
            
            if (iframe) {
                console.log(`[tile.js] Reloading frame: ${targetId}`);
                iframe.src = iframe.src; // だとハッシュ(#)の変更がリロードされない場合がある
                // contentWindow.location.reload(true) のが強力
                // if (iframe.contentWindow) {
                //     iframe.contentWindow.location.reload(true);
                // } else {
                //     // contentWindowにアクセスできない場合（クロスオリジンなど）のフォールバック
                //     iframe.src = iframe.src; 
                // }
            }
        });
    });

    // === 4. background.js (経由 content.js) からのメッセージリスナー (自動保存機能付き) ===
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === "IFRAME_URL_CHANGED") {
            
            // console.log(`[tile.js] URL変更を検知: ${message.frameName} -> ${message.url}`);
            
            let urlChanged = false;
            switch (message.frameName) {
                case "frame_slot_1":
                    if (currentUrlState.frame1 !== message.url) {
                        currentUrlState.frame1 = message.url;
                        urlChanged = true;
                    }
                    break;
                case "frame_slot_2":
                    if (currentUrlState.frame2 !== message.url) {
                        currentUrlState.frame2 = message.url;
                        urlChanged = true;
                    }
                    break;
                case "frame_slot_3":
                    if (currentUrlState.frame3 !== message.url) {
                        currentUrlState.frame3 = message.url;
                        urlChanged = true;
                    }
                    break;
                case "frame_slot_4":
                    if (currentUrlState.frame4 !== message.url) {
                        currentUrlState.frame4 = message.url;
                        urlChanged = true;
                    }
                    break;
                default: 
                    break;
            }

            if (urlChanged && currentProjectName) {
                if (saveDebounceTimer) {
                    clearTimeout(saveDebounceTimer);
                }
                saveDebounceTimer = setTimeout(saveCurrentStateToProject, 2000);
            }
        }
        sendResponse({ received: true }); 
    });
});


/**
 * 現在の状態をプロジェクトに自動保存する関数
 */
async function saveCurrentStateToProject() {
    if (!currentProjectName) {
        return;
    }
    try {
        const data = await chrome.storage.sync.get('projects');
        const projects = data.projects || {};
        
        if (projects[currentProjectName]) {
            projects[currentProjectName] = [
                currentUrlState.frame1,
                currentUrlState.frame2,
                currentUrlState.frame3,
                currentUrlState.frame4
            ];
            await chrome.storage.sync.set({ projects: projects });
            console.log(`[tile.js] プロジェクト「${currentProjectName}」の状態を自動保存しました。`);
        } else {
            console.warn(`[tile.js] 保存しようとしたプロジェクト「${currentProjectName}」が見つかりません。`);
        }
    } catch (error) {
        console.error("プロジェクトの自動保存エラー:", error);
    }
}


/**
 * リサイズ処理のロジック (中央ポイントのみ)
 */
function setupResizingLogic() {
    const container = document.querySelector('.tile-container');
    const resizerV = document.getElementById('resizer-v');
    const resizerH = document.getElementById('resizer-h');
    const resizerCenter = document.getElementById('resizer-center');
    let isResizingCenter = false;

    function onMouseMoveV(e) {
        const containerRect = container.getBoundingClientRect();
        const newLeftWidth = e.clientX - containerRect.left;
        const newRightWidth = containerRect.width - newLeftWidth - resizerV.offsetWidth;
        if (newLeftWidth > 50 && newRightWidth > 50) {
             container.style.gridTemplateColumns = `${newLeftWidth}px ${resizerV.offsetWidth}px ${newRightWidth}px`;
        }
    }
    function onMouseMoveH(e) {
        const containerRect = container.getBoundingClientRect();
        const newTopHeight = e.clientY - containerRect.top;
        const newBottomHeight = containerRect.height - newTopHeight - resizerH.offsetHeight;
        if (newTopHeight > 50 && newBottomHeight > 50) {
            container.style.gridTemplateRows = `${newTopHeight}px ${resizerH.offsetHeight}px ${newBottomHeight}px`;
        }
    }
    resizerCenter.addEventListener('mousedown', (e) => {
        e.preventDefault();
        isResizingCenter = true;
        document.addEventListener('mousemove', onMouseMoveCenter);
        document.addEventListener('mouseup', onMouseUpCenter);
        toggleIframesPointerEvents(true);
    });
    function onMouseMoveCenter(e) {
        if (!isResizingCenter) return;
        onMouseMoveV(e);
        onMouseMoveH(e);
    }
    function onMouseUpCenter() {
        isResizingCenter = false;
        document.removeEventListener('mousemove', onMouseMoveCenter);
        document.removeEventListener('mouseup', onMouseUpCenter);
        toggleIframesPointerEvents(false);
    }
    function toggleIframesPointerEvents(disable) {
        const iframes = document.querySelectorAll('iframe');
        iframes.forEach(iframe => {
            iframe.style.pointerEvents = disable ? 'none' : 'auto';
        });
    }
}