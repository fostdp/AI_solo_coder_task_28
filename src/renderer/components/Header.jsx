import React from 'react';
import SyncStatusIndicator from './SyncStatusIndicator';

function Header({ 
  onAddSnippet, 
  onExportSnippets, 
  onImportSnippets,
  onOpenSyncSettings
}) {
  return (
    <header className="header">
      <h1>代码片段管理器</h1>
      <div className="header-actions">
        <SyncStatusIndicator onClick={onOpenSyncSettings} />
        
        <div className="header-action-divider"></div>
        
        <button className="btn btn-secondary" onClick={onOpenSyncSettings} title="云同步设置">
          ☁ 同步
        </button>
        
        <div className="header-action-divider"></div>
        
        <div className="dropdown">
          <button className="btn btn-secondary dropdown-toggle">
            导入/导出 ▼
          </button>
          <div className="dropdown-menu">
            <button 
              className="dropdown-item" 
              onClick={onImportSnippets}
            >
              导入代码片段
            </button>
            <button 
              className="dropdown-item" 
              onClick={() => onExportSnippets({ format: 'json' })}
            >
              导出为 JSON
            </button>
            <button 
              className="dropdown-item" 
              onClick={() => onExportSnippets({ format: 'markdown' })}
            >
              导出为 Markdown
            </button>
          </div>
        </div>
        
        <button className="btn btn-primary" onClick={onAddSnippet}>
          新建
        </button>
      </div>
    </header>
  );
}

export default Header;
