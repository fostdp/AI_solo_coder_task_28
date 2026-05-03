const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

const CloudSyncConfig = require('./src/main/sync/CloudSyncConfig');
const { SyncEngine, SYNC_STATUS, CONFLICT_RESOLUTION } = require('./src/main/sync/SyncEngine');
const ProviderFactory = require('./src/main/sync/providers/ProviderFactory');

let mainWindow;
const dataPath = path.join(app.getPath('userData'), 'snippets.json');
let syncConfig = null;
let syncEngine = null;
let autoSyncTimer = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  mainWindow.loadFile('index.html');

  // 开发环境下打开开发者工具
  // mainWindow.webContents.openDevTools();

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

function initializeSync() {
  syncConfig = new CloudSyncConfig(app);
  syncEngine = new SyncEngine(syncConfig, dataPath, fs);
  
  // 监听同步状态变化，通知渲染进程
  syncEngine.onStatusChange((status) => {
    if (mainWindow) {
      mainWindow.webContents.send('sync-status-changed', status);
    }
  });

  // 启动自动同步
  startAutoSync();
}

function startAutoSync() {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }

  const config = syncConfig.getConfig();
  if (config.autoSync && config.enabled) {
    autoSyncTimer = setInterval(async () => {
      if (syncEngine) {
        await syncEngine.sync();
      }
    }, config.syncInterval || 300000);
  }
}

app.on('ready', () => {
  createWindow();
  initializeSync();
});

app.on('window-all-closed', function () {
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});

// 确保数据目录和文件存在
function ensureDataFileExists() {
  if (!fs.existsSync(dataPath)) {
    fs.writeFileSync(dataPath, JSON.stringify([]));
  }
}

// 导出为 Markdown 格式
function exportToMarkdown(snippets) {
  let markdown = '# 代码片段集合\n\n';
  
  snippets.forEach((snippet, index) => {
    markdown += `## ${index + 1}. ${snippet.title}\n\n`;
    
    if (snippet.description) {
      markdown += `${snippet.description}\n\n`;
    }
    
    markdown += `**语言:** ${snippet.language}\n\n`;
    
    if (snippet.tags && snippet.tags.length > 0) {
      markdown += `**标签:** ${snippet.tags.join(', ')}\n\n`;
    }
    
    markdown += `**代码:**\n\n`;
    markdown += '```' + snippet.language + '\n';
    markdown += snippet.code + '\n';
    markdown += '```\n\n';
    
    if (index < snippets.length - 1) {
      markdown += '---\n\n';
    }
  });
  
  return markdown;
}

// IPC 处理程序
ipcMain.handle('load-snippets', async () => {
  ensureDataFileExists();
  try {
    const data = fs.readFileSync(dataPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error loading snippets:', error);
    return [];
  }
});

ipcMain.handle('save-snippets', async (event, snippets) => {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(snippets, null, 2));
    return { success: true };
  } catch (error) {
    console.error('Error saving snippets:', error);
    return { success: false, error: error.message };
  }
});

// 增强的导出功能 - 支持多种格式
ipcMain.handle('export-snippets', async (event, options = {}) => {
  const { format = 'json' } = options;
  
  try {
    const filters = [
      { name: 'JSON Files', extensions: ['json'] },
      { name: 'Markdown Files', extensions: ['md'] },
      { name: 'All Files', extensions: ['*'] }
    ];

    const defaultExt = format === 'markdown' ? 'md' : 'json';
    const defaultName = `snippets.${defaultExt}`;

    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出代码片段',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: filters
    });

    if (!result.canceled && result.filePath) {
      ensureDataFileExists();
      const data = fs.readFileSync(dataPath, 'utf8');
      
      let exportData = data;
      
      // 如果是 Markdown 格式
      if (result.filePath.endsWith('.md') || format === 'markdown') {
        const snippets = JSON.parse(data);
        exportData = exportToMarkdown(snippets);
      }
      
      fs.writeFileSync(result.filePath, exportData);
      return { success: true, format: result.filePath.endsWith('.md') ? 'markdown' : 'json' };
    }
    return { success: false, canceled: true };
  } catch (error) {
    console.error('Error exporting snippets:', error);
    return { success: false, error: error.message };
  }
});

// 增强的导入功能 - 支持多种格式和导入选项
ipcMain.handle('import-snippets', async (event, options = {}) => {
  const { mergeStrategy = 'skip' } = options; // skip, overwrite, merge
  
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '导入代码片段',
      defaultPath: app.getPath('documents'),
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['openFile']
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const importData = fs.readFileSync(result.filePaths[0], 'utf8');
      let importedSnippets;
      
      try {
        importedSnippets = JSON.parse(importData);
      } catch (e) {
        return { success: false, error: '无效的 JSON 格式' };
      }
      
      if (!Array.isArray(importedSnippets)) {
        return { success: false, error: '数据格式错误，应为数组' };
      }
      
      // 加载现有数据
      ensureDataFileExists();
      const existingData = fs.readFileSync(dataPath, 'utf8');
      const existingSnippets = JSON.parse(existingData);
      
      let mergedSnippets;
      let importedCount = 0;
      
      switch (mergeStrategy) {
        case 'overwrite':
          // 覆盖现有数据
          mergedSnippets = importedSnippets;
          importedCount = importedSnippets.length;
          break;
          
        case 'merge':
          // 合并，相同 ID 取较新的
          const existingMap = new Map(existingSnippets.map(s => [s.id, s]));
          
          importedSnippets.forEach(snippet => {
            const existing = existingMap.get(snippet.id);
            if (!existing) {
              existingMap.set(snippet.id, snippet);
              importedCount++;
            } else {
              // 比较更新时间，取较新的
              const existingTime = new Date(existing.updatedAt || existing.createdAt);
              const newTime = new Date(snippet.updatedAt || snippet.createdAt);
              if (newTime > existingTime) {
                existingMap.set(snippet.id, snippet);
                importedCount++;
              }
            }
          });
          
          mergedSnippets = Array.from(existingMap.values());
          break;
          
        case 'skip':
        default:
          // 跳过已存在的
          const existingIds = new Set(existingSnippets.map(s => s.id));
          const newSnippets = importedSnippets.filter(s => !existingIds.has(s.id));
          mergedSnippets = [...existingSnippets, ...newSnippets];
          importedCount = newSnippets.length;
          break;
      }
      
      fs.writeFileSync(dataPath, JSON.stringify(mergedSnippets, null, 2));
      
      return { 
        success: true, 
        imported: importedCount,
        total: importedSnippets.length,
        strategy: mergeStrategy,
        data: mergedSnippets
      };
    }
    return { success: false, canceled: true };
  } catch (error) {
    console.error('Error importing snippets:', error);
    return { success: false, error: error.message };
  }
});

// 云同步相关 IPC
ipcMain.handle('get-sync-providers', async () => {
  return ProviderFactory.getSupportedProviders();
});

ipcMain.handle('get-sync-config', async () => {
  if (!syncConfig) return null;
  return syncConfig.getConfig();
});

ipcMain.handle('save-sync-config', async (event, config) => {
  if (!syncConfig) return { success: false, error: 'Sync config not initialized' };
  
  const success = syncConfig.updateConfig(config);
  
  // 重启自动同步
  startAutoSync();
  
  return { success };
});

ipcMain.handle('test-sync-connection', async (event, providerType, providerConfig) => {
  try {
    const provider = ProviderFactory.createProvider(providerType, providerConfig);
    const connected = await provider.testConnection();
    return { success: connected };
  } catch (error) {
    console.error('Test connection failed:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('enable-sync', async (event, providerType, providerConfig) => {
  if (!syncConfig) return { success: false, error: 'Sync config not initialized' };
  
  // 先测试连接
  try {
    const provider = ProviderFactory.createProvider(providerType, providerConfig);
    const connected = await provider.testConnection();
    
    if (!connected) {
      return { success: false, error: '无法连接到云服务，请检查配置' };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
  
  const success = syncConfig.enableSync(providerType, providerConfig);
  
  // 重启自动同步
  startAutoSync();
  
  return { success };
});

ipcMain.handle('disable-sync', async () => {
  if (!syncConfig) return { success: false, error: 'Sync config not initialized' };
  
  const success = syncConfig.disableSync();
  
  // 停止自动同步
  if (autoSyncTimer) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
  }
  
  return { success };
});

ipcMain.handle('sync-now', async (event, conflictResolution) => {
  if (!syncEngine) return { success: false, error: 'Sync engine not initialized' };
  
  const resolution = conflictResolution || CONFLICT_RESOLUTION.MERGE;
  return await syncEngine.sync(resolution);
});

ipcMain.handle('sync-push', async () => {
  if (!syncEngine) return { success: false, error: 'Sync engine not initialized' };
  return await syncEngine.push();
});

ipcMain.handle('sync-pull', async () => {
  if (!syncEngine) return { success: false, error: 'Sync engine not initialized' };
  return await syncEngine.pull();
});

ipcMain.handle('get-sync-status', async () => {
  if (!syncEngine) return null;
  return syncEngine.getStatus();
});
