class BaseCloudProvider {
  constructor(config) {
    this.config = config;
    this.connected = false;
  }

  async connect() {
    throw new Error('connect() must be implemented by subclass');
  }

  async disconnect() {
    this.connected = false;
    return true;
  }

  async isConnected() {
    return this.connected;
  }

  async upload(data) {
    throw new Error('upload() must be implemented by subclass');
  }

  async download() {
    throw new Error('download() must be implemented by subclass');
  }

  async getLastModified() {
    throw new Error('getLastModified() must be implemented by subclass');
  }

  async testConnection() {
    throw new Error('testConnection() must be implemented by subclass');
  }
}

module.exports = BaseCloudProvider;
