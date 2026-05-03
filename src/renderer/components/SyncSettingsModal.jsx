import React, { useState, useEffect } from 'react';
import { ipcRenderer } from 'electron';

function SyncSettingsModal({ isOpen, onClose, onConfigSaved }) {
  const [providers, setProviders] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [configForm, setConfigForm] = useState({});
  const [currentConfig, setCurrentConfig] = useState(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    if (isOpen) {
      loadProviders();
      loadCurrentConfig();
    }
  }, [isOpen]);

  const loadProviders = async () => {
    try {
      const providerList = await ipcRenderer.invoke('get-sync-providers');
      setProviders(providerList);
    } catch (error) {
      console.error('Failed to load providers:', error);
    }
  };

  const loadCurrentConfig = async () => {
    try {
      const config = await ipcRenderer.invoke('get-sync-config');
      setCurrentConfig(config);
      
      if (config && config.provider) {
        setSelectedProvider(config.provider);
        setConfigForm(config.config || {});
      }
    } catch (error) {
      console.error('Failed to load config:', error);
    }
  };

  const handleProviderSelect = (providerId) => {
    setSelectedProvider(providerId);
    const provider = providers.find(p => p.id === providerId);
    if (provider) {
      const defaultConfig = {};
      provider.configFields.forEach(field => {
        defaultConfig[field.name] = field.defaultValue || '';
      });
      setConfigForm(defaultConfig);
    }
    setMessage({ text: '', type: '' });
  };

  const handleConfigChange = (fieldName, value) => {
    setConfigForm(prev => ({
      ...prev,
      [fieldName]: value
    }));
  };

  const testConnection = async () => {
    if (!selectedProvider) return;
    
    setTesting(true);
    setMessage({ text: '', type: '' });
    
    try {
      const result = await ipcRenderer.invoke('test-sync-connection', selectedProvider, configForm);
      
      if (result.success) {
        setMessage({ text: '连接成功！', type: 'success' });
      } else {
        setMessage({ text: result.error || '连接失败', type: 'error' });
      }
    } catch (error) {
      setMessage({ text: '连接测试失败: ' + error.message, type: 'error' });
    }
    
    setTesting(false);
  };

  const saveConfig = async () => {
    if (!selectedProvider) return;
    
    // 验证必填字段
    const provider = providers.find(p => p.id === selectedProvider);
    if (provider) {
      const missingFields = provider.configFields
        .filter(field => field.required && !configForm[field.name]?.trim())
        .map(field => field.label);
      
      if (missingFields.length > 0) {
        setMessage({ text: `请填写必填字段: ${missingFields.join(', ')}`, type: 'error' });
        return;
      }
    }
    
    setSaving(true);
    setMessage({ text: '', type: '' });
    
    try {
      const result = await ipcRenderer.invoke('enable-sync', selectedProvider, configForm);
      
      if (result.success) {
        setMessage({ text: '配置已保存并启用同步！', type: 'success' });
        if (onConfigSaved) {
          setTimeout(() => {
            onConfigSaved();
            onClose();
          }, 1500);
        }
      } else {
        setMessage({ text: result.error || '保存失败', type: 'error' });
      }
    } catch (error) {
      setMessage({ text: '保存失败: ' + error.message, type: 'error' });
    }
    
    setSaving(false);
  };

  const disableSync = async () => {
    if (!window.confirm('确定要禁用云同步吗？')) return;
    
    try {
      const result = await ipcRenderer.invoke('disable-sync');
      if (result.success) {
        setCurrentConfig(null);
        setSelectedProvider(null);
        setConfigForm({});
        setMessage({ text: '同步已禁用', type: 'success' });
        if (onConfigSaved) {
          onConfigSaved();
        }
      }
    } catch (error) {
      setMessage({ text: '禁用失败: ' + error.message, type: 'error' });
    }
  };

  if (!isOpen) return null;

  const selectedProviderInfo = providers.find(p => p.id === selectedProvider);

  return (
    <div className="modal-overlay">
      <div className="modal-content sync-settings-modal">
        <div className="modal-header">
          <h2>云同步设置</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="modal-body">
          {currentConfig && currentConfig.enabled && (
            <div className="current-sync-status">
              <h3>当前同步状态</h3>
              <p><strong>服务:</strong> {currentConfig.provider}</p>
              <p><strong>状态:</strong> <span className="status-enabled">已启用</span></p>
              {currentConfig.lastSyncAt && (
                <p><strong>上次同步:</strong> {new Date(currentConfig.lastSyncAt).toLocaleString()}</p>
              )}
              <button 
                className="btn btn-secondary btn-small"
                onClick={disableSync}
              >
                禁用同步
              </button>
            </div>
          )}
          
          <div className="provider-selection">
            <h3>选择云服务</h3>
            <div className="providers-list">
              {providers.map(provider => (
                <div
                  key={provider.id}
                  className={`provider-card ${selectedProvider === provider.id ? 'selected' : ''}`}
                  onClick={() => handleProviderSelect(provider.id)}
                >
                  <div className="provider-name">{provider.name}</div>
                  <div className="provider-description">{provider.description}</div>
                </div>
              ))}
            </div>
          </div>
          
          {selectedProviderInfo && (
            <div className="provider-config">
              <h3>配置 {selectedProviderInfo.name}</h3>
              <div className="config-fields">
                {selectedProviderInfo.configFields.map(field => (
                  <div key={field.name} className="form-group">
                    <label htmlFor={field.name}>
                      {field.label}
                      {field.required && <span className="required">*</span>}
                    </label>
                    <input
                      type={field.type || 'text'}
                      id={field.name}
                      value={configForm[field.name] || ''}
                      onChange={(e) => handleConfigChange(field.name, e.target.value)}
                      placeholder={field.placeholder}
                      className="form-control"
                    />
                  </div>
                ))}
              </div>
              
              <div className="config-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={testConnection}
                  disabled={testing}
                >
                  {testing ? '测试中...' : '测试连接'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={saveConfig}
                  disabled={saving}
                >
                  {saving ? '保存中...' : '保存并启用'}
                </button>
              </div>
            </div>
          )}
          
          {message.text && (
            <div className={`message message-${message.type}`}>
              {message.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SyncSettingsModal;
