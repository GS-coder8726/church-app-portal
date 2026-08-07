// --- 初期データ ---
const defaultApps = [
  {
    id: 'app-1',
    name: '修練会データ管理',
    url: 'https://silver-torte-f31fd0.netlify.app/',
    color: '#0071e3', // Apple Blue
    icon: 'ph-users-three'
  },
  {
    id: 'app-2',
    name: 'せいしょえほん',
    url: 'https://gs-coder8726.github.io/Bible-Picture-Book-App/webapp/',
    color: '#34c759', // Apple Green
    icon: 'ph-book-open-text'
  },
  {
    id: 'app-3',
    name: 'LINE面談報告',
    url: 'https://script.google.com/macros/s/AKfycbwJ5QI9ZgAHfhxxRz5mFKQQiI8SHnex6cnmy9Js3VkMPiLZAtmdC48wZOfvLOq7sCJtoA/exec',
    color: '#5856d6', // Apple Purple
    icon: 'ph-chat-circle-dots'
  }
];

let apps = [];
let activeAppId = null;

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

// --- 初期化 ---
function init() {
  loadApps();
  loadSidebarState();
  renderSidebar();
  setupEventListeners();
}

function loadApps() {
  const savedApps = localStorage.getItem('churchAppsV3');
  if (savedApps) {
    try {
      apps = JSON.parse(savedApps);
    } catch (e) {
      apps = [...defaultApps];
    }
  } else {
    // 過去データ引き継ぎ処理
    const oldApps = localStorage.getItem('churchAppsV2');
    if (oldApps) {
      try {
        apps = JSON.parse(oldApps);
        // カラーをApple風にマッピングし直す
        apps = apps.map(app => {
          if(app.color === '#3b82f6' || app.color === '#0ea5e9') app.color = '#0071e3';
          if(app.color === '#10b981') app.color = '#34c759';
          if(app.color === '#8b5cf6') app.color = '#5856d6';
          if(app.color === '#f59e0b') app.color = '#ff9500';
          if(app.color === '#ef4444' || app.color === '#f43f5e') app.color = '#ff2d55';
          return app;
        });
      } catch (e) {
        apps = [...defaultApps];
      }
    } else {
      apps = [...defaultApps];
    }
    saveApps();
  }
}

function saveApps() {
  localStorage.setItem('churchAppsV3', JSON.stringify(apps));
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
function renderSidebar() {
  appList.innerHTML = '';

  apps.forEach((app) => {
    const iconClass = app.icon || 'ph-app-window';
    
    const btn = document.createElement('button');
    btn.className = `app-nav-item ${activeAppId === app.id ? 'active' : ''}`;
    btn.setAttribute('data-id', app.id);
    
    btn.innerHTML = `
      <div class="app-icon-wrapper" style="--app-color: ${app.color || '#0071e3'};">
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
  currentAppTitle.textContent = 'Home';
  welcomeScreen.style.display = 'flex';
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

  addAppForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('appName').value.trim();
    const url = document.getElementById('appUrl').value.trim();
    
    const colorRadio = document.querySelector('input[name="appColor"]:checked');
    const color = colorRadio ? colorRadio.value : '#0071e3';

    const iconRadio = document.querySelector('input[name="appIcon"]:checked');
    const icon = iconRadio ? iconRadio.value : 'ph-star';

    if (!name || !url) return;

    const newApp = {
      id: 'app-' + Date.now(),
      name,
      url,
      color,
      icon
    };

    apps.push(newApp);
    saveApps();
    renderSidebar();
    closeAddModal();
    
    openApp(newApp);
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

  editAppForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!activeAppId) return;

    const name = document.getElementById('editAppName').value.trim();
    const url = document.getElementById('editAppUrl').value.trim();
    
    const colorRadio = document.querySelector('input[name="editAppColor"]:checked');
    const color = colorRadio ? colorRadio.value : '#0071e3';

    const iconRadio = document.querySelector('input[name="editAppIcon"]:checked');
    const icon = iconRadio ? iconRadio.value : 'ph-star';


    if (!name || !url) return;

    const index = apps.findIndex(a => a.id === activeAppId);
    if (index !== -1) {
      apps[index].name = name;
      apps[index].url = url;
      apps[index].color = color;
      apps[index].icon = icon;
      
      saveApps();
      renderSidebar();
      closeEditModal();
      
      // 開いているアプリをリロード
      openApp(apps[index]);
    }
  });

  // 削除ボタン (編集モーダル内)
  deleteAppBtn.addEventListener('click', () => {
    if (!activeAppId) return;
    
    const app = apps.find(a => a.id === activeAppId);
    if (!app) return;

    if (confirm(`「${app.name}」を削除してもよろしいですか？`)) {
      apps = apps.filter(a => a.id !== activeAppId);
      saveApps();
      showWelcome();
      renderSidebar();
      closeEditModal();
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
