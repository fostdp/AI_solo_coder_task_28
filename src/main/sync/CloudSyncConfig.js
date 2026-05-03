const path = require('path');
const fs = require('fs');

class CloudSyncConfig {
  constructor(app) {
    this.configPath = path.join(app.getPath('userData'), 'sync-config.json');
    this.config = this.loadConfig();
  }

  loadConfig() {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('Error loading sync config:', error);
    }
    return {
      enabled: false,
      provider: null,
      config: {},
      lastSyncAt: null,
      autoSync: false,
      syncInterval: 300000
    };
  }

  saveConfig() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
      return true;
    } catch (error) {
      console.error('Error saving sync config:', error);
      return false;
    }
  }

  getConfig() {
    return { ...this.config };
  }

  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    return this.saveConfig();
  }

  enableSync(provider, providerConfig) {
    return this.updateConfig({
      enabled: true,
      provider: provider,
      config: providerConfig
    });
  }

  disableSync() {
    return this.updateConfig({
      enabled: false
    });
  }

  updateLastSyncAt(timestamp = new Date().toISOString()) {
    return this.updateConfig({
      lastSyncAt: timestamp
    });
  }

  setAutoSync(enabled, interval = 300000) {
    return this.updateConfig({
      autoSync: enabled,
      syncInterval: interval
    });
  }
}

module.exports = CloudSyncConfig;
