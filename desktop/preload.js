// Ponte mínima entre a janelinha (página do site) e o app. Só existe quando a página é do próprio NihongoClimb.
const { contextBridge, ipcRenderer } = require('electron');

const originArg = process.argv.find((arg) => arg.startsWith('--nihongo-origin='));
const origin = originArg ? originArg.slice('--nihongo-origin='.length) : '';
const ACTIONS = new Set(['right', 'left', 'reveal', 'speak']);

if (origin && location.origin === origin) {
  contextBridge.exposeInMainWorld('nihongoDesktop', {
    close: () => ipcRenderer.send('win:close'),
    minimize: () => ipcRenderer.send('win:minimize'),
    setAlwaysOnTop: (on) => ipcRenderer.send('win:set-top', !!on),
    isAlwaysOnTop: () => ipcRenderer.invoke('win:get-top'),
    openSite: () => ipcRenderer.send('open-site'),
    /** Atalhos globais (Ctrl+Alt+setas/espaço) chegam aqui mesmo com a janela sem foco. */
    onAction: (callback) => {
      const listener = (_event, action) => { if (ACTIONS.has(action)) callback(action); };
      ipcRenderer.on('flash-action', listener);
      return () => ipcRenderer.removeListener('flash-action', listener);
    },
  });
}
