const BaseCloudProvider = require('./BaseCloudProvider');
const https = require('https');
const http = require('http');
const url = require('url');

class WebDAVProvider extends BaseCloudProvider {
  constructor(config) {
    super(config);
    this.serverUrl = config.serverUrl;
    this.username = config.username;
    this.password = config.password;
    this.remotePath = config.remotePath || '/snippets.json';
  }

  getHttpClient() {
    const parsedUrl = url.parse(this.serverUrl);
    return parsedUrl.protocol === 'https:' ? https : http;
  }

  getAuthHeader() {
    return 'Basic ' + Buffer.from(`${this.username}:${this.password}`).toString('base64');
  }

  async request(method, path, options = {}, body = null) {
    return new Promise((resolve, reject) => {
      const parsedUrl = url.parse(this.serverUrl);
      const fullPath = (parsedUrl.pathname || '') + (path || this.remotePath);
      
      const requestOptions = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
        path: fullPath,
        method: method,
        headers: {
          'Authorization': this.getAuthHeader(),
          'Content-Type': 'application/json',
          ...options.headers
        }
      };

      const client = this.getHttpClient();
      const req = client.request(requestOptions, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: data
          });
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      if (body) {
        req.write(body);
      }
      req.end();
    });
  }

  async connect() {
    try {
      const response = await this.request('PROPFIND', '', {
        headers: {
          'Depth': '0',
          'Content-Type': 'application/xml; charset=utf-8'
        }
      }, `<?xml version="1.0" encoding="utf-8" ?>
         <D:propfind xmlns:D="DAV:">
           <D:prop>
             <D:displayname/>
           </D:prop>
         </D:propfind>`);
      
      this.connected = response.statusCode >= 200 && response.statusCode < 300;
      return this.connected;
    } catch (error) {
      console.error('WebDAV connection failed:', error);
      this.connected = false;
      return false;
    }
  }

  async testConnection() {
    return await this.connect();
  }

  async upload(data) {
    try {
      const jsonData = JSON.stringify(data, null, 2);
      const response = await this.request('PUT', this.remotePath, {
        headers: {
          'Content-Length': Buffer.byteLength(jsonData)
        }
      }, jsonData);
      
      return response.statusCode >= 200 && response.statusCode < 300;
    } catch (error) {
      console.error('WebDAV upload failed:', error);
      return false;
    }
  }

  async download() {
    try {
      const response = await this.request('GET', this.remotePath);
      
      if (response.statusCode === 200) {
        return JSON.parse(response.data);
      } else if (response.statusCode === 404) {
        return null;
      }
      return null;
    } catch (error) {
      console.error('WebDAV download failed:', error);
      return null;
    }
  }

  async getLastModified() {
    try {
      const response = await this.request('HEAD', this.remotePath);
      
      if (response.statusCode === 200 && response.headers['last-modified']) {
        return new Date(response.headers['last-modified']).toISOString();
      }
      return null;
    } catch (error) {
      console.error('WebDAV getLastModified failed:', error);
      return null;
    }
  }
}

module.exports = WebDAVProvider;
