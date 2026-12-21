// --- 初期データ ---
const defaultApps = [
  {
    id: 'app-1',
    name: '修練会データ管理',
    url: 'https://silver-torte-f31fd0.netlify.app/',
    color: '#0071e3', // Apple Blue
    icon: 'ph-users-three',
    order: 0
  },
  {
    id: 'app-2',
    name: 'せいしょえほん',
    url: 'https://gs-coder8726.github.io/Bible-Picture-Book-App/webapp/',
    color: '#34c759', // Apple Green
    icon: 'ph-book-open-text',
    order: 1
  },
  {
    id: 'app-3',
    name: 'LINE面談報告',
    url: 'https://script.google.com/macros/s/AKfycbwJ5QI9ZgAHfhxxRz5mFKQQiI8SHnex6cnmy9Js3VkMPiLZAtmdC48wZOfvLOq7sCJtoA/exec',
    color: '#5856d6', // Apple Purple
    icon: 'ph-chat-circle-dots',
    order: 2
  }
];

let apps = [];
let activeAppId = null;
let unsubscribeSnapshot = null; // Firestoreリスナー解除用

// --- 要素の取得 ---
const sidebar = document.getElementById('sidebar');
const toggleSidebarBtn = document.getElementById('toggleSidebarBtn');

const appList = document.getElementById('appList');
const currentAppTitle = document.getElementById('currentAppTitle');
const topBarActions = document.getElementById('topBarActions');
const appFrame = document.getElementById('appFrame');
const welcomeScreen = document.getElementById('welcomeScreen');

const externalAppScreen = document.getElementById('externalAppScreen');
const externalAppTitle = document.getElementById('externalAppTitle');
const openExternalAppBtn = document.getElementById('openExternalAppBtn');

const openInNewTabBtn = document.getElementById('openInNewTabBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const editAppBtn = document.getElementById('editAppBtn');

const addAppModal = document.getElementById('addAppModal');
const openAddModalBtn = document.getElementById('openAddModalBtn');
const closeAddModalBtn = document.getElementById('closeAddModalBtn');
const cancelAddBtn = document.getElementById('cancelAddBtn');
const addAppForm = document.getElementById('addAppForm');

// 編集・削除関連
const editAppModal = document.getElementById('editAppModal');
const closeEditModalBtn = document.getElementById('closeEditModalBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const editAppForm = document.getElementById('editAppForm');
const deleteAppBtn = document.getElementById('deleteAppBtn');

const mainContent = document.getElementById('mainContent');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');

// モバイル用オーバーレイ要素を動的に生成
const sidebarOverlay = document.createElement('div');
sidebarOverlay.className = 'sidebar-overlay';
sidebarOverlay.id = 'sidebarOverlay';
document.body.appendChild(sidebarOverlay);

// --- Firestore ヘルパー ---
function getDB() { return window.firebaseDB; }
function getAppsCollection() {
  return window.firebaseCollection(getDB(), 'apps');
}
function getAppDoc(docId) {
  return window.firebaseDoc(getDB(), 'apps', docId);
}

// --- 初期化 ---
function init() {
  loadSidebarState();
  setupEventListeners();

  // Firebaseが準備できていれば即実行、そうでなければイベント待ち
  if (window.firebaseDB) {
    startFirestoreSync();
  } else {
    window.addEventListener('firebase-ready', () => {
      startFirestoreSync();
    });
  }
}

// Firestoreとのリアルタイム同期を開始
async function startFirestoreSync() {
  const db = getDB();
  const appsRef = getAppsCollection();
  
  // まずデータが存在するか確認（初回のみデフォルトデータを投入）
  const q = window.firebaseQuery(appsRef, window.firebaseOrderBy('order'));
  
  // リアルタイムリスナーを設定
  unsubscribeSnapshot = window.firebaseOnSnapshot(q, (snapshot) => {
    if (snapshot.empty && apps.length === 0) {
      // データベースが空の場合、デフォルトアプリを投入
      seedDefaultApps();
      return;
    }
    
    // Firestoreのデータでアプリ一覧を更新
    apps = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    renderSidebar();
    
    // アクティブなアプリが削除されていたらウェルカム画面に戻す
    if (activeAppId && !apps.find(a => a.id === activeAppId)) {
      showWelcome();
    }
    
    // アクティブなアプリの名前が変わっていたらタイトルを更新
    if (activeAppId) {
      const activeApp = apps.find(a => a.id === activeAppId);
      if (activeApp) {
        currentAppTitle.textContent = activeApp.name;
      }
    }
  }, (error) => {
    console.error('Firestore同期エラー:', error);
    // フォールバック: localStorageから読み込み
    loadAppsFromLocalStorage();
    renderSidebar();
  });
}

// デフォルトアプリをFirestoreに投入（閲覧専用ロック時はメモリ内デフォルトを表示）
async function seedDefaultApps() {
  try {
    for (const app of defaultApps) {
      const docId = app.id;
      const appData = { ...app };
      delete appData.id; // idはドキュメントIDとして使うのでデータからは除外
      await window.firebaseSetDoc(getAppDoc(docId), appData);
    }
    console.log('デフォルトアプリをFirestoreに投入しました');
  } catch (e) {
    console.warn('Firestore書き込み制限中のため初期アプリ一覧を表示します:', e);
    apps = [...defaultApps];
    renderSidebar();
  }
}

// 書き込みエラー時のわかりやすい案内メッセージ
function notifyWriteRestricted(e, actionLabel) {
  const code = e && e.code ? String(e.code) : '';
  if (code.includes('permission-denied')) {
    alert(`セキュリティ保護のため、アプリの${actionLabel}は管理者のみ（Firebaseコンソール）から行えます。`);
  } else {
    alert(`アプリの${actionLabel}に失敗しました。時間をおいて再度お試しください。`);
  }
}

// Firestoreにアプリを追加
async function addAppToFirestore(appData) {
  try {
    const docRef = await window.firebaseAddDoc(getAppsCollection(), appData);
    return docRef.id;
  } catch (e) {
    console.error('アプリ追加エラー:', e);
    notifyWriteRestricted(e, '追加');
    return null;
  }
}

// Firestoreのアプリを更新
async function updateAppInFirestore(docId, appData) {
  try {
    await window.firebaseSetDoc(getAppDoc(docId), appData, { merge: true });
    return true;
  } catch (e) {
    console.error('アプリ更新エラー:', e);
    notifyWriteRestricted(e, '更新');
    return false;
  }
}

// Firestoreからアプリを削除
async function deleteAppFromFirestore(docId) {
  try {
    await window.firebaseDeleteDoc(getAppDoc(docId));
    return true;
  } catch (e) {
    console.error('アプリ削除エラー:', e);
    notifyWriteRestricted(e, '削除');
    return false;
  }
}

// フォールバック: localStorageからの読み込み
function loadAppsFromLocalStorage() {
  const savedApps = localStorage.getItem('churchAppsV3');
  if (savedApps) {
    try {
      apps = JSON.parse(savedApps);
    } catch (e) {
      apps = [...defaultApps];
    }
  } else {
    apps = [...defaultApps];
  }
}

function loadSidebarState() {
  const isCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
  if (isCollapsed) {
    sidebar.classList.add('collapsed');
  }
}

function toggleSidebar() {
  sidebar.classList.toggle('collapsed');
  const isCollapsed = sidebar.classList.contains('collapsed');
  localStorage.setItem('sidebarCollapsed', isCollapsed);
}

function openMobileSidebar() {
  sidebar.classList.add('mobile-open');
  sidebarOverlay.classList.add('active');
}

function closeMobileSidebar() {
  sidebar.classList.remove('mobile-open');
  sidebarOverlay.classList.remove('active');
}

function isMobile() {
  return window.matchMedia('(max-width: 768px)').matches;
}

// --- UI描画 ---
function getHostBadge(url) {
  try {
    const host = new URL(url).hostname;
    if (host.includes('firebaseapp.com') || host.includes('web.app')) return 'Firebase';
    if (host.includes('netlify.app')) return 'Netlify';
    if (host === 'script.google.com') return 'GAS';
    if (host.includes('github.io')) return 'GitHub Pages';
    return host.replace(/^www\./, '');
  } catch (e) {
    return 'Web App';
  }
}

function renderHomeGrid() {
  const homeGrid = document.getElementById('homeAppGrid');
  const homeCount = document.getElementById('homeAppCount');
  if (!homeGrid) return;

  if (homeCount) {
    homeCount.textContent = apps.length > 0 ? `全${apps.length}アプリ` : 'アプリ未登録';
  }

  homeGrid.innerHTML = '';

  if (apps.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'bento-empty';
    empty.innerHTML = `
      <i class="ph-bold ph-squares-four"></i>
      <p>左の「アプリ追加」からアプリを登録すると、ここにカードが表示されます。</p>
    `;
    homeGrid.appendChild(empty);
    return;
  }

  apps.forEach((app, idx) => {
    const iconClass = escapeHTML(app.icon || 'ph-app-window');
    const hostLabel = escapeHTML(getHostBadge(app.url || ''));
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `bento-card ${idx < 2 ? 'bento-card-hero' : ''}`;
    card.setAttribute('data-id', app.id);

    card.innerHTML = `
      <div class="bento-card-top">
        <div class="bento-icon-box">
          <i class="ph-bold ${iconClass}"></i>
        </div>
        <span class="bento-tag">${hostLabel}</span>
      </div>
      <div class="bento-card-body">
        <div class="bento-card-title">${escapeHTML(app.name)}</div>
        <div class="bento-card-sub">${hostLabel} で運用中</div>
      </div>
      <div class="bento-card-footer">
        <span class="bento-open-label">アプリを開く <i class="ph-bold ph-arrow-right"></i></span>
      </div>
    `;

    card.addEventListener('click', () => {
      openApp(app);
      if (isMobile()) {
        closeMobileSidebar();
      }
    });

    homeGrid.appendChild(card);
  });
}

function renderSidebar() {
  appList.innerHTML = '';

  apps.forEach((app) => {
    const iconClass = app.icon || 'ph-app-window';
    
    const btn = document.createElement('button');
    btn.className = `app-nav-item ${activeAppId === app.id ? 'active' : ''}`;
    btn.setAttribute('data-id', app.id);
    
    btn.innerHTML = `
      <div class="app-icon-wrapper">
        <i class="ph-bold ${iconClass}"></i>
      </div>
      <span class="app-nav-name">${escapeHTML(app.name)}</span>
    `;

    // アプリ切り替え
    btn.addEventListener('click', () => {
      openApp(app);
      // モバイルではサイドバーを自動で閉じる
      if (isMobile()) {
        closeMobileSidebar();
      }
    });

    appList.appendChild(btn);
  });

  renderHomeGrid();
}

function isIframeBlocked(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes('google.com') && !u.hostname.includes('youtube.com') && u.hostname !== 'script.google.com') return true;
    if (u.hostname === 'github.com') return true; 
    return false;
  } catch(e) {
    return false;
  }
}

function openApp(app) {
  activeAppId = app.id;
  
  // UI更新
  document.querySelectorAll('.app-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-id') === app.id);
  });

  currentAppTitle.textContent = app.name;
  welcomeScreen.style.display = 'none';
  topBarActions.style.display = 'flex';
  
  if (isIframeBlocked(app.url)) {
    appFrame.style.display = 'none';
    appFrame.src = '';
    
    externalAppScreen.style.display = 'flex';
    externalAppTitle.textContent = app.name;
    openExternalAppBtn.onclick = () => window.open(app.url, '_blank');
  } else {
    externalAppScreen.style.display = 'none';
    appFrame.src = app.url;
    appFrame.style.display = 'block';
  }

  openInNewTabBtn.onclick = () => window.open(app.url, '_blank');
}

function showWelcome() {
  activeAppId = null;
  currentAppTitle.textContent = 'ホーム';
  welcomeScreen.style.display = 'block';
  externalAppScreen.style.display = 'none';
  appFrame.style.display = 'none';
  appFrame.src = '';
  topBarActions.style.display = 'none';
  
  document.querySelectorAll('.app-nav-item').forEach(btn => {
    btn.classList.remove('active');
  });
}

// --- イベントリスナー ---
function setupEventListeners() {
  
  // サイドバートグル（デスクトップ用）
  toggleSidebarBtn.addEventListener('click', toggleSidebar);

  // ブランドロゴクリックでホームへ戻る
  const brandContainer = document.querySelector('.brand-container');
  if (brandContainer) {
    brandContainer.style.cursor = 'pointer';
    brandContainer.setAttribute('title', 'ホームに戻る');
    brandContainer.addEventListener('click', () => {
      showWelcome();
      if (isMobile()) {
        closeMobileSidebar();
      }
    });
  }

  // モバイルメニューボタン
  mobileMenuBtn.addEventListener('click', openMobileSidebar);

  // モバイルオーバーレイクリックで閉じる
  sidebarOverlay.addEventListener('click', closeMobileSidebar);

  // --- アプリ追加モーダル ---
  openAddModalBtn.addEventListener('click', () => {
    addAppModal.classList.add('active');
    document.getElementById('appName').focus();
  });

  const closeAddModal = () => {
    addAppModal.classList.remove('active');
    addAppForm.reset();
  };

  closeAddModalBtn.addEventListener('click', closeAddModal);
  cancelAddBtn.addEventListener('click', closeAddModal);
  addAppModal.addEventListener('click', (e) => {
    if (e.target === addAppModal) closeAddModal();
  });

  addAppForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('appName').value.trim();
    const url = document.getElementById('appUrl').value.trim();
    
    const colorRadio = document.querySelector('input[name="appColor"]:checked');
    const color = colorRadio ? colorRadio.value : '#0071e3';

    const iconRadio = document.querySelector('input[name="appIcon"]:checked');
    const icon = iconRadio ? iconRadio.value : 'ph-star';

    if (!name || !url) return;

    const appData = {
      name,
      url,
      color,
      icon,
      order: apps.length, // 末尾に追加
      createdAt: Date.now()
    };

    // Firestoreに追加（リアルタイムリスナーが自動で画面を更新する）
    const docId = await addAppToFirestore(appData);
    if (docId) {
      closeAddModal();
      // 新しいアプリを開く（少し待ってからリスナーが更新したデータで開く）
      setTimeout(() => {
        const newApp = apps.find(a => a.id === docId);
        if (newApp) openApp(newApp);
      }, 500);
    }
  });

  // --- アプリ編集モーダル ---
  editAppBtn.addEventListener('click', () => {
    if (!activeAppId) return;
    const app = apps.find(a => a.id === activeAppId);
    if (!app) return;

    // フォームに現在の値をセット
    document.getElementById('editAppName').value = app.name;
    document.getElementById('editAppUrl').value = app.url;
    
    // カラーラジオボタンのセット
    const colorRadios = document.querySelectorAll('input[name="editAppColor"]');
    let colorFound = false;
    colorRadios.forEach(radio => {
      if (radio.value === app.color) {
        radio.checked = true;
        colorFound = true;
      }
    });
    if(!colorFound && colorRadios.length > 0) colorRadios[0].checked = true;

    // アイコンラジオボタンのセット
    const iconRadios = document.querySelectorAll('input[name="editAppIcon"]');
    let iconFound = false;
    iconRadios.forEach(radio => {
      if (radio.value === app.icon) {
        radio.checked = true;
        iconFound = true;
      }
    });
    if(!iconFound && iconRadios.length > 0) iconRadios[0].checked = true;

    editAppModal.classList.add('active');
    document.getElementById('editAppName').focus();
  });

  const closeEditModal = () => {
    editAppModal.classList.remove('active');
    editAppForm.reset();
  };

  closeEditModalBtn.addEventListener('click', closeEditModal);
  cancelEditBtn.addEventListener('click', closeEditModal);
  editAppModal.addEventListener('click', (e) => {
    if (e.target === editAppModal) closeEditModal();
  });

  editAppForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeAppId) return;

    const name = document.getElementById('editAppName').value.trim();
    const url = document.getElementById('editAppUrl').value.trim();
    
    const colorRadio = document.querySelector('input[name="editAppColor"]:checked');
    const color = colorRadio ? colorRadio.value : '#0071e3';

    const iconRadio = document.querySelector('input[name="editAppIcon"]:checked');
    const icon = iconRadio ? iconRadio.value : 'ph-star';

    if (!name || !url) return;

    // Firestoreを更新（リアルタイムリスナーが自動で画面を更新する）
    const success = await updateAppInFirestore(activeAppId, { name, url, color, icon });
    if (success) {
      closeEditModal();
    }
  });

  // 削除ボタン (編集モーダル内)
  deleteAppBtn.addEventListener('click', async () => {
    if (!activeAppId) return;
    
    const app = apps.find(a => a.id === activeAppId);
    if (!app) return;

    if (confirm(`「${app.name}」を削除してもよろしいですか？`)) {
      // Firestoreから削除（リアルタイムリスナーが自動で画面を更新する）
      const success = await deleteAppFromFirestore(activeAppId);
      if (success) {
        showWelcome();
        closeEditModal();
      }
    }
  });

  // --- 全画面表示ボタン ---
  fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      if (mainContent.requestFullscreen) {
        mainContent.requestFullscreen();
      } else if (mainContent.webkitRequestFullscreen) { 
        mainContent.webkitRequestFullscreen();
      } else if (mainContent.msRequestFullscreen) { 
        mainContent.msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) { 
        document.webkitExitFullscreen();
      } else if (document.msExitFullscreen) { 
        document.msExitFullscreen();
      }
    }
  });

  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  document.addEventListener('msfullscreenchange', handleFullscreenChange);

  function handleFullscreenChange() {
    const icon = fullscreenBtn.querySelector('i');
    const text = fullscreenBtn.querySelector('span');
    if (document.fullscreenElement) {
      icon.classList.remove('ph-corners-out');
      icon.classList.add('ph-corners-in');
      text.textContent = '元に戻す';
    } else {
      icon.classList.remove('ph-corners-in');
      icon.classList.add('ph-corners-out');
      text.textContent = '最大化';
    }
  }
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag])
  );
}

// 起動
init();
