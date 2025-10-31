// === DOM要素の取得 ===
const select = document.getElementById('projectSelect');
const launchBtn = document.getElementById('launchButton');
const deleteBtn = document.getElementById('deleteButton');
const saveBtn = document.getElementById('saveButton');
const projectNameInput = document.getElementById('newProjectName');
const urlInputs = [
    document.getElementById('url1'),
    document.getElementById('url2'),
    document.getElementById('url3'),
    document.getElementById('url4')
];

/**
 * 1. ストレージからプロジェクト一覧を読み込み、ドロップダウンを更新する
 * ドロップダウンの更新後、最初のプロジェクトのURLを自動表示する
 */
async function loadProjects() {
    const data = await chrome.storage.sync.get('projects');
    const projects = data.projects || {};
    
    select.innerHTML = ''; // ドロップダウンをクリア

    if (Object.keys(projects).length === 0) {
        const option = document.createElement('option');
        option.textContent = 'プロジェクトがありません';
        option.disabled = true;
        select.appendChild(option);
        // プロジェクトがない場合は削除ボタンも無効化
        deleteBtn.disabled = true;
        launchBtn.disabled = true;
        clearInputs(); // 入力欄もクリア
        projectNameInput.value = ''; // プロジェクト名もクリア
        return;
    } else {
        deleteBtn.disabled = false;
        launchBtn.disabled = false;
    }

    // ドロップダウンにプロジェクトを追加
    for (const projectName in projects) {
        const option = document.createElement('option');
        option.value = projectName;
        option.textContent = projectName;
        select.appendChild(option);
    }
    
    // プロジェクトが選択された状態でページを開いた場合
    // ドロップダウンの最初の項目をデフォルトで選択し、そのURLを表示
    if (select.options.length > 0) {
        select.selectedIndex = 0; // 最初の項目を選択
        await displaySelectedProjectUrls(); // URLを表示する
    }
}

/**
 * 2. 「保存」ボタンの処理
 */
saveBtn.addEventListener('click', async () => {
    const projectName = projectNameInput.value.trim();
    if (!projectName) {
        alert('プロジェクト名を入力してください。');
        return;
    }

    const urls = urlInputs.map(input => input.value.trim());
    if (urls.some(url => !url)) {
        alert('4つのURLをすべて入力してください。');
        return;
    }
    // URLのバリデーション (簡易版: http/httpsで始まるか)
    if (urls.some(url => !url.startsWith('http://') && !url.startsWith('https://'))) {
        alert('URLは "http://" または "https://" で始まる必要があります。');
        return;
    }


    const data = await chrome.storage.sync.get('projects');
    const projects = data.projects || {};
    
    // データをセット
    projects[projectName] = urls;
    
    // ストレージに保存 (chrome.storage.sync は複数デバイスで同期される)
    await chrome.storage.sync.set({ projects: projects });
    
    alert(`プロジェクト「${projectName}」を保存しました。`);
    await loadProjects(); // ドロップダウンを再読み込み
    clearInputs(); // 入力欄をクリア
    projectNameInput.value = ''; // プロジェクト名入力欄もクリア
});

/**
 * 3. 「起動」ボタンの処理
 */
launchBtn.addEventListener('click', async () => {
    const projectName = select.value;
    if (!projectName || select.disabled) { // プロジェクトがない場合も無効
        alert('起動するプロジェクトを選択してください。');
        return;
    }

    // ストレージからURLを取得
    const data = await chrome.storage.sync.get('projects');
    const urls = data.projects[projectName];

    if (!urls || urls.length !== 4) {
        alert('プロジェクトのデータが不正です。');
        return;
    }

    // 取得したURLとプロジェクト名を「一時ストレージ」に保存する
    await chrome.storage.local.set({ 
        'launchUrls': urls,
        'launchProjectName': projectName 
    });

    // tile.html を新しいタブで開く
    chrome.tabs.create({ url: "tile.html" });
});


/**
 * 4. 「削除」ボタンの処理
 */
deleteBtn.addEventListener('click', async () => {
    const projectName = select.value;
    if (!projectName || select.disabled) { // プロジェクトがない場合も無効
        alert('削除するプロジェクトを選択してください。');
        return;
    }

    if (!confirm(`プロジェクト「${projectName}」を削除してもよろしいですか？`)) {
        return;
    }

    const data = await chrome.storage.sync.get('projects');
    const projects = data.projects || {};
    
    delete projects[projectName]; // プロジェクトを削除
    
    await chrome.storage.sync.set({ projects: projects }); // 保存
    
    alert(`プロジェクト「${projectName}」を削除しました。`);
    await loadProjects(); // ドロップダウンを再読み込み
    clearInputs(); // フォームもクリア
    projectNameInput.value = ''; // プロジェクト名入力欄もクリア
});

/**
 * 5. ドロップダウンで選択したプロジェクトのURLをフォームに読み込む
 * (新しい関数として切り出し)
 */
async function displaySelectedProjectUrls() {
    const projectName = select.value;
    if (!projectName) {
        clearInputs(); // プロジェクトが選択されていない場合は入力欄をクリア
        projectNameInput.value = ''; // プロジェクト名入力欄もクリア
        return;
    }

    const data = await chrome.storage.sync.get('projects');
    const urls = data.projects[projectName];

    if (urls) {
        // プロジェクト名入力欄にも選択されたプロジェクト名を表示
        projectNameInput.value = projectName;
        // URL入力欄にURLをセット
        urlInputs.forEach((input, i) => {
            input.value = urls[i] || '';
        });
    } else {
        // データが不正な場合はクリア
        clearInputs();
        projectNameInput.value = '';
    }
}

/**
 * 6. ドロップダウン選択時のイベントリスナー
 */
select.addEventListener('change', displaySelectedProjectUrls);


/**
 * ユーティリティ: URL入力フォームをクリアする
 */
function clearInputs() {
    urlInputs.forEach(input => input.value = '');
}

// ページ（management.html）が読み込まれたときにプロジェクト一覧を読み込み、
// 最初のプロジェクトのURLを自動表示する
document.addEventListener('DOMContentLoaded', loadProjects);