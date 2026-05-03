const ProviderFactory = require('./providers/ProviderFactory');

const SYNC_STATUS = {
  IDLE: 'idle',
  SYNCING: 'syncing',
  SUCCESS: 'success',
  ERROR: 'error'
};

const CONFLICT_RESOLUTION = {
  LOCAL_WINS: 'local_wins',
  REMOTE_WINS: 'remote_wins',
  MERGE: 'merge',
  ASK: 'ask'
};

class SyncEngine {
  constructor(syncConfig, dataPath, fs) {
    this.syncConfig = syncConfig;
    this.dataPath = dataPath;
    this.fs = fs;
    this.provider = null;
    this.status = SYNC_STATUS.IDLE;
    this.lastError = null;
    this.statusListeners = [];
  }

  onStatusChange(listener) {
    this.statusListeners.push(listener);
    return () => {
      this.statusListeners = this.statusListeners.filter(l => l !== listener);
    };
  }

  notifyStatusChange() {
    this.statusListeners.forEach(listener => {
      listener({
        status: this.status,
        lastError: this.lastError,
        lastSyncAt: this.syncConfig.getConfig().lastSyncAt
      });
    });
  }

  getStatus() {
    return {
      status: this.status,
      lastError: this.lastError,
      lastSyncAt: this.syncConfig.getConfig().lastSyncAt,
      config: this.syncConfig.getConfig()
    };
  }

  async initializeProvider() {
    const config = this.syncConfig.getConfig();
    
    if (!config.enabled || !config.provider) {
      return false;
    }

    try {
      this.provider = ProviderFactory.createProvider(config.provider, config.config);
      const connected = await this.provider.connect();
      return connected;
    } catch (error) {
      console.error('Failed to initialize provider:', error);
      return false;
    }
  }

  loadLocalData() {
    try {
      if (this.fs.existsSync(this.dataPath)) {
        const data = this.fs.readFileSync(this.dataPath, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Error loading local data:', error);
    }
    return [];
  }

  saveLocalData(data) {
    try {
      this.fs.writeFileSync(this.dataPath, JSON.stringify(data, null, 2));
      return true;
    } catch (error) {
      console.error('Error saving local data:', error);
      return false;
    }
  }

  async sync(conflictResolution = CONFLICT_RESOLUTION.MERGE) {
    this.status = SYNC_STATUS.SYNCING;
    this.lastError = null;
    this.notifyStatusChange();

    try {
      const config = this.syncConfig.getConfig();
      
      if (!config.enabled) {
        this.status = SYNC_STATUS.ERROR;
        this.lastError = '同步未启用';
        this.notifyStatusChange();
        return { success: false, error: '同步未启用' };
      }

      const initialized = await this.initializeProvider();
      if (!initialized) {
        this.status = SYNC_STATUS.ERROR;
        this.lastError = '无法连接到云服务';
        this.notifyStatusChange();
        return { success: false, error: '无法连接到云服务' };
      }

      const localData = this.loadLocalData();
      const remoteData = await this.provider.download();

      let result;

      if (!remoteData) {
        result = await this.uploadLocal(localData);
      } else if (localData.length === 0) {
        result = await this.downloadRemote(remoteData);
      } else {
        result = await this.resolveConflict(localData, remoteData, conflictResolution);
      }

      if (result.success) {
        this.syncConfig.updateLastSyncAt();
        this.status = SYNC_STATUS.SUCCESS;
      } else {
        this.status = SYNC_STATUS.ERROR;
        this.lastError = result.error;
      }

      this.notifyStatusChange();
      return result;

    } catch (error) {
      console.error('Sync failed:', error);
      this.status = SYNC_STATUS.ERROR;
      this.lastError = error.message;
      this.notifyStatusChange();
      return { success: false, error: error.message };
    }
  }

  async uploadLocal(localData) {
    const success = await this.provider.upload(localData);
    if (success) {
      return { 
        success: true, 
        action: 'upload',
        message: '已将本地数据上传到云端' 
      };
    }
    return { success: false, error: '上传失败' };
  }

  async downloadRemote(remoteData) {
    const success = this.saveLocalData(remoteData);
    if (success) {
      return { 
        success: true, 
        action: 'download',
        data: remoteData,
        message: '已从云端下载数据' 
      };
    }
    return { success: false, error: '下载失败' };
  }

  async resolveConflict(localData, remoteData, resolution) {
    switch (resolution) {
      case CONFLICT_RESOLUTION.LOCAL_WINS:
        return await this.uploadLocal(localData);

      case CONFLICT_RESOLUTION.REMOTE_WINS:
        return await this.downloadRemote(remoteData);

      case CONFLICT_RESOLUTION.MERGE:
      default:
        return await this.mergeAndSync(localData, remoteData);
    }
  }

  async mergeAndSync(localData, remoteData) {
    const localMap = new Map(localData.map(s => [s.id, s]));
    const remoteMap = new Map(remoteData.map(s => [s.id, s]));
    const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);
    
    const mergedData = [];
    
    for (const id of allIds) {
      const local = localMap.get(id);
      const remote = remoteMap.get(id);
      
      if (local && remote) {
        const localUpdated = new Date(local.updatedAt || local.createdAt);
        const remoteUpdated = new Date(remote.updatedAt || remote.createdAt);
        
        mergedData.push(localUpdated > remoteUpdated ? local : remote);
      } else if (local) {
        mergedData.push(local);
      } else {
        mergedData.push(remote);
      }
    }

    this.saveLocalData(mergedData);
    const uploadSuccess = await this.provider.upload(mergedData);

    if (uploadSuccess) {
      return {
        success: true,
        action: 'merge',
        data: mergedData,
        message: '已合并本地和云端数据'
      };
    }

    return { success: false, error: '合并后上传失败' };
  }

  async push() {
    this.status = SYNC_STATUS.SYNCING;
    this.notifyStatusChange();

    try {
      const initialized = await this.initializeProvider();
      if (!initialized) {
        this.status = SYNC_STATUS.ERROR;
        this.lastError = '无法连接到云服务';
        this.notifyStatusChange();
        return { success: false, error: '无法连接到云服务' };
      }

      const localData = this.loadLocalData();
      const success = await this.provider.upload(localData);

      if (success) {
        this.syncConfig.updateLastSyncAt();
        this.status = SYNC_STATUS.SUCCESS;
        this.notifyStatusChange();
        return { success: true, message: '已推送到云端' };
      }

      this.status = SYNC_STATUS.ERROR;
      this.lastError = '推送失败';
      this.notifyStatusChange();
      return { success: false, error: '推送失败' };

    } catch (error) {
      this.status = SYNC_STATUS.ERROR;
      this.lastError = error.message;
      this.notifyStatusChange();
      return { success: false, error: error.message };
    }
  }

  async pull() {
    this.status = SYNC_STATUS.SYNCING;
    this.notifyStatusChange();

    try {
      const initialized = await this.initializeProvider();
      if (!initialized) {
        this.status = SYNC_STATUS.ERROR;
        this.lastError = '无法连接到云服务';
        this.notifyStatusChange();
        return { success: false, error: '无法连接到云服务' };
      }

      const remoteData = await this.provider.download();
      if (remoteData === null) {
        this.status = SYNC_STATUS.SUCCESS;
        this.notifyStatusChange();
        return { success: true, message: '云端无数据' };
      }

      const success = this.saveLocalData(remoteData);
      
      if (success) {
        this.syncConfig.updateLastSyncAt();
        this.status = SYNC_STATUS.SUCCESS;
        this.notifyStatusChange();
        return { success: true, data: remoteData, message: '已从云端拉取' };
      }

      this.status = SYNC_STATUS.ERROR;
      this.lastError = '保存本地数据失败';
      this.notifyStatusChange();
      return { success: false, error: '保存本地数据失败' };

    } catch (error) {
      this.status = SYNC_STATUS.ERROR;
      this.lastError = error.message;
      this.notifyStatusChange();
      return { success: false, error: error.message };
    }
  }
}

module.exports = { SyncEngine, SYNC_STATUS, CONFLICT_RESOLUTION };
