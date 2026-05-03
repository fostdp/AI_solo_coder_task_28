import React, { useState, useEffect, useCallback } from 'react';
import { ipcRenderer } from 'electron';

const STATUS_ICONS = {
  idle: '○',
  syncing: '↻',
  success: '✓',
  error: '✕'
};

const STATUS_LABELS = {
  idle: '未同步',
  syncing: '同步中...',
  success: '已同步',
  error: '同步失败'
};

function SyncStatusIndicator({ onClick }) {
  const [status, setStatus] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const currentStatus = await ipcRenderer.invoke('get-sync-status');
      setStatus(currentStatus);
    } catch (error) {
      console.error('Failed to load sync status:', error);
    }
  }, []);

  useEffect(() => {
    loadStatus();

    // 监听同步状态变化
    const handleStatusChange = (newStatus) => {
      setStatus(newStatus);
      setSyncing(newStatus.status === 'syncing');
    };

    ipcRenderer.on('sync-status-changed', handleStatusChange);

    return () => {
      ipcRenderer.removeListener('sync-status-changed', handleStatusChange);
    };
  }, [loadStatus]);

  const handleSyncNow = async (e) => {
    e.stopPropagation();
    if (syncing) return;
    
    setSyncing(true);
    try {
      await ipcRenderer.invoke('sync-now');
    } catch (error) {
      console.error('Sync failed:', error);
    }
    setTimeout(() => loadStatus(), 500);
  };

  // 如果没有启用同步，不显示指示器
  if (!status || !status.config?.enabled) {
    return null;
  }

  const currentStatus = status.status || 'idle';
  const statusClass = `sync-status-${currentStatus}`;

  return (
    <div className="sync-status-indicator" onClick={onClick}>
      <div className={`sync-status-icon ${statusClass} ${syncing ? 'spinning' : ''}`}>
        {STATUS_ICONS[currentStatus] || '○'}
      </div>
      <span className="sync-status-label">{STATUS_LABELS[currentStatus]}</span>
      {currentStatus !== 'syncing' && (
        <button
          className="sync-now-btn"
          onClick={handleSyncNow}
          title="立即同步"
        >
          ↻
        </button>
      )}
    </div>
  );
}

export default SyncStatusIndicator;
