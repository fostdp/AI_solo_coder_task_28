const WebDAVProvider = require('./WebDAVProvider');

class ProviderFactory {
  static createProvider(providerType, config) {
    switch (providerType) {
      case 'webdav':
        return new WebDAVProvider(config);
      default:
        throw new Error(`Unknown provider type: ${providerType}`);
    }
  }

  static getSupportedProviders() {
    return [
      {
        id: 'webdav',
        name: 'WebDAV',
        description: '支持 Nextcloud、ownCloud、坚果云等支持 WebDAV 协议的云服务',
        configFields: [
          { name: 'serverUrl', label: '服务器地址', type: 'text', placeholder: 'https://example.com/remote.php/dav/files/username/', required: true },
          { name: 'username', label: '用户名', type: 'text', placeholder: '输入用户名', required: true },
          { name: 'password', label: '密码/应用令牌', type: 'password', placeholder: '输入密码或应用令牌', required: true },
          { name: 'remotePath', label: '远程文件路径', type: 'text', placeholder: '/snippets.json', defaultValue: '/snippets.json', required: false }
        ]
      }
    ];
  }
}

module.exports = ProviderFactory;
