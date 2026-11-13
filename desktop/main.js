// App desktop do NihongoClimb: a janelinha de flashcards numa janela própria, sempre por cima, sem abrir o navegador.
// Carrega a rota /flashcards/mini do site real, então usa a mesma conta, o mesmo banco e a mesma repetição espaçada.
// O login fica guardado na partição persistente "nihongo" (cookie HTTP-only do site, válido por SESSION_MAX_AGE).
const { app, BrowserWindow, Menu, Tray, globalShortcut, ipcMain, nativeImage, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const APP_URL = (process.env.NIHONGO_URL || 'https://nihongo-club.vercel.app').replace(/\/$/, '');
const ORIGIN = new URL(APP_URL).origin;
const MINI_URL = `${APP_URL}/flashcards/mini?shell=desktop`;
const MINI = { width: 340, height: 420 };
const AUTH = { width: 460, height: 720 };
const BOUNDS_FILE = () => path.join(app.getPath('userData'), 'window.json');

/** Atalhos globais: funcionam com qualquer programa em foco. */
const SHORTCUTS = {
  'CommandOrControl+Alt+Right': 'right',
  'CommandOrControl+Alt+Left': 'left',
  'CommandOrControl+Alt+Space': 'reveal',
  'CommandOrControl+Alt+Up': 'speak',
};

let win = null;
let tray = null;
let onMini = true;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { win.show(); win.focus(); } });

function readBounds() {
  try {
    const saved = JSON.parse(fs.readFileSync(BOUNDS_FILE(), 'utf8'));
    const visible = screen.getAllDisplays().some(({ workArea: a }) => saved.x >= a.x - 40 && saved.y >= a.y - 40 && saved.x < a.x + a.width - 60 && saved.y < a.y + a.height - 60);
    if (visible && saved.width >= 240 && saved.height >= 110) return saved;
  } catch { /* primeira vez */ }
  const { workArea } = screen.getPrimaryDisplay();
  return { ...MINI, x: workArea.x + workArea.width - MINI.width - 24, y: workArea.y + workArea.height - MINI.height - 24 };
}
let saveTimer;
function saveBounds() {
  if (!win || !onMini || win.isMinimized()) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { fs.writeFileSync(BOUNDS_FILE(), JSON.stringify(win.getBounds())); } catch { /* sem disco */ } }, 400);
}

const isOwn = (url) => { try { return new URL(url).origin === ORIGIN; } catch { return false; } };

function createWindow() {
  win = new BrowserWindow({
    ...readBounds(),
    minWidth: 240, minHeight: 110,
    title: 'NihongoClimb Flashcards',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#07070a',
    // Barra própria do site (arrastável); os botões de minimizar e fechar são os nativos do Windows, por cima dela.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#100c0f', symbolColor: '#c9c1c4', height: 32 },
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:nihongo',
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      additionalArguments: [`--nihongo-origin=${ORIGIN}`],
    },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.once('ready-to-show', () => win.show());
  win.on('move', saveBounds);
  win.on('resize', saveBounds);
  win.on('closed', () => { win = null; });

  // Só o site do NihongoClimb abre aqui dentro; qualquer outro link vai para o navegador.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) void shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (event, url) => { if (!isOwn(url)) { event.preventDefault(); if (/^https?:/.test(url)) void shell.openExternal(url); } });

  // Login e cadastro precisam de mais espaço; ao voltar para os flashcards, a janelinha volta ao tamanho salvo.
  // O site navega pelo cliente (o login usa router.push), então vale olhar as duas formas de navegação.
  let dragCss = null;
  const onNavigate = async (_event, url) => {
    if (!isOwn(url)) return;
    const { pathname } = new URL(url);
    const auth = pathname.startsWith('/login') || pathname.startsWith('/register');
    if (auth && onMini) {
      onMini = false;
      win.setBounds({ ...AUTH, ...center(AUTH) });
      // Faixa arrastável no topo das telas de login (elas não têm a barra da janelinha).
      dragCss = await win.webContents.insertCSS('html::before{content:"";position:fixed;inset:0 0 auto 0;height:32px;z-index:2147483647;-webkit-app-region:drag}');
    } else if (!auth && !onMini) {
      onMini = true;
      if (dragCss) { void win.webContents.removeInsertedCSS(dragCss); dragCss = null; }
      win.setBounds(readBounds());
    }
    // Qualquer outra tela do site (ex.: início depois do login) volta para os flashcards.
    if (!auth && !pathname.startsWith('/flashcards/mini')) void win.loadURL(MINI_URL);
  };
  win.webContents.on('did-navigate', onNavigate);
  win.webContents.on('did-navigate-in-page', onNavigate);
  win.webContents.on('did-fail-load', (_event, code, description, url) => {
    if (code === -3) return; // navegação cancelada
    const page = `<body style="margin:0;background:#07070a;color:#e8e2e4;font:14px system-ui;display:grid;place-items:center;height:100vh;text-align:center;-webkit-app-region:drag"><div><p style="font-size:16px;font-weight:600">Sem conexão com o NihongoClimb</p><p style="color:#9a9396">${String(description).replace(/[<>&]/g, '')}</p><button onclick="location.href='${MINI_URL}'" style="-webkit-app-region:no-drag;margin-top:8px;height:34px;padding:0 16px;border:0;border-radius:10px;background:#ef4444;color:#fff;font-weight:700;cursor:pointer">Tentar de novo</button></div></body>`;
    if (isOwn(url)) void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`);
  });

  void win.loadURL(MINI_URL);
}

function center(size) {
  const { workArea } = screen.getDisplayMatching(win.getBounds());
  return { x: Math.round(workArea.x + (workArea.width - size.width) / 2), y: Math.round(workArea.y + (workArea.height - size.height) / 2) };
}

function toggleWindow() {
  if (!win) { createWindow(); return; }
  if (win.isVisible() && !win.isMinimized()) win.hide(); else { win.show(); win.focus(); }
}

function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
  tray.setToolTip('NihongoClimb Flashcards');
  const menu = () => Menu.buildFromTemplate([
    { label: 'Mostrar ou esconder (Ctrl+Alt+N)', click: toggleWindow },
    { label: 'Sempre por cima', type: 'checkbox', checked: !!win?.isAlwaysOnTop(), click: (item) => win?.setAlwaysOnTop(item.checked, 'floating') },
    { label: 'Abrir o site', click: () => void shell.openExternal(APP_URL) },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() },
  ]);
  tray.on('click', toggleWindow);
  tray.on('right-click', () => tray.popUpContextMenu(menu()));
}

// Ponte com a página (preload.js). Só responde à própria janela.
const fromWin = (event) => win && event.sender === win.webContents;
ipcMain.on('win:close', (event) => { if (fromWin(event)) win.close(); });
ipcMain.on('win:minimize', (event) => { if (fromWin(event)) win.minimize(); });
ipcMain.on('win:set-top', (event, on) => { if (fromWin(event)) win.setAlwaysOnTop(!!on, 'floating'); });
ipcMain.handle('win:get-top', (event) => (fromWin(event) ? win.isAlwaysOnTop() : false));
ipcMain.on('open-site', (event) => { if (fromWin(event)) void shell.openExternal(`${APP_URL}/flashcards`); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  buildTray();
  for (const [accelerator, action] of Object.entries(SHORTCUTS)) {
    globalShortcut.register(accelerator, () => win?.webContents.send('flash-action', action));
  }
  globalShortcut.register('CommandOrControl+Alt+N', toggleWindow);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
