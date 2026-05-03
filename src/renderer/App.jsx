import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ipcRenderer } from 'electron';
import 'highlight.js/styles/github.css';
import SnippetList from './components/SnippetList';
import SnippetEditor from './components/SnippetEditor';
import SearchBar from './components/SearchBar';
import TagFilter from './components/TagFilter';
import Header from './components/Header';
import CodeHighlighter from './components/CodeHighlighter';
import SyncSettingsModal from './components/SyncSettingsModal';

function App() {
  const [snippets, setSnippets] = useState([]);
  const [selectedSnippet, setSelectedSnippet] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [editorIsDirty, setEditorIsDirty] = useState(false);
  const [showSyncSettings, setShowSyncSettings] = useState(false);
  
  const searchTimerRef = useRef(null);

  // 加载数据
  useEffect(() => {
    loadSnippets();
  }, []);

  // 提取所有标签
  useEffect(() => {
    const tags = new Set();
    snippets.forEach(snippet => {
      snippet.tags.forEach(tag => tags.add(tag));
    });
    setAllTags(Array.from(tags).sort());
  }, [snippets]);

  const loadSnippets = async () => {
    try {
      const loadedSnippets = await ipcRenderer.invoke('load-snippets');
      setSnippets(loadedSnippets);
    } catch (error) {
      console.error('Error loading snippets:', error);
    }
  };

  const saveSnippets = async (updatedSnippets) => {
    try {
      const result = await ipcRenderer.invoke('save-snippets', updatedSnippets);
      if (result.success) {
        setSnippets(updatedSnippets);
        setEditorIsDirty(false);
      }
    } catch (error) {
      console.error('Error saving snippets:', error);
    }
  };

  // 使用 useMemo 优化过滤性能
  const filteredSnippets = useMemo(() => {
    let result = snippets;

    // 按搜索查询过滤
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(snippet => 
        snippet.title.toLowerCase().includes(query) ||
        snippet.description.toLowerCase().includes(query) ||
        snippet.code.toLowerCase().includes(query) ||
        snippet.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }

    // 按标签过滤
    if (selectedTags.length > 0) {
      const tagSet = new Set(selectedTags);
      result = result.filter(snippet => 
        snippet.tags.some(tag => tagSet.has(tag))
      );
    }

    return result;
  }, [snippets, searchQuery, selectedTags]);

  // 防抖搜索
  const debouncedSearch = useCallback((query) => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      setSearchQuery(query);
    }, 150);
  }, []);

  // 确认退出编辑
  const confirmExitEdit = useCallback(() => {
    if (!editorIsDirty) return true;
    return window.confirm('您有未保存的修改，确定要退出吗？');
  }, [editorIsDirty]);

  const handleAddSnippet = () => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    
    const newSnippet = {
      id: Date.now().toString(),
      title: '',
      description: '',
      code: '',
      language: 'javascript',
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setSelectedSnippet(newSnippet);
    setIsEditing(true);
    setEditorIsDirty(false);
  };

  const handleEditSnippet = (snippet) => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    
    setSelectedSnippet(snippet);
    setIsEditing(true);
    setEditorIsDirty(false);
  };

  const handleDeleteSnippet = (id) => {
    if (isEditing && selectedSnippet?.id === id && !confirmExitEdit()) {
      return;
    }
    
    const updatedSnippets = snippets.filter(s => s.id !== id);
    saveSnippets(updatedSnippets);
    if (selectedSnippet && selectedSnippet.id === id) {
      setSelectedSnippet(null);
      setIsEditing(false);
      setEditorIsDirty(false);
    }
  };

  const handleSaveSnippet = (snippet) => {
    const existingIndex = snippets.findIndex(s => s.id === snippet.id);
    let updatedSnippets;
    
    if (existingIndex >= 0) {
      // 更新现有代码片段
      updatedSnippets = [...snippets];
      updatedSnippets[existingIndex] = {
        ...snippet,
        updatedAt: new Date().toISOString()
      };
    } else {
      // 添加新代码片段
      updatedSnippets = [...snippets, snippet];
    }
    
    saveSnippets(updatedSnippets);
    setSelectedSnippet(snippet);
    setIsEditing(false);
    setEditorIsDirty(false);
  };

  const handleCancelEdit = () => {
    if (!confirmExitEdit()) {
      return;
    }
    
    setIsEditing(false);
    setEditorIsDirty(false);
    // 如果是新建的代码片段，取消后清空选中
    if (!snippets.find(s => s.id === selectedSnippet?.id)) {
      setSelectedSnippet(null);
    }
  };

  const handleSelectSnippet = (snippet) => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    
    setSelectedSnippet(snippet);
    setIsEditing(false);
    setEditorIsDirty(false);
  };

  const handleToggleTag = (tag) => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  const handleClearTags = () => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    
    setSelectedTags([]);
  };

  const handleExportSnippets = async (options) => {
    try {
      const result = await ipcRenderer.invoke('export-snippets', options);
      if (result.success) {
        alert(`导出成功！格式: ${result.format === 'markdown' ? 'Markdown' : 'JSON'}`);
      }
    } catch (error) {
      console.error('Export failed:', error);
      alert('导出失败: ' + error.message);
    }
  };

  const handleImportSnippets = async () => {
    // 询问导入策略
    const strategy = window.prompt(
      '请选择导入策略:\n1. skip - 跳过已存在的（默认）\n2. merge - 合并，较新的覆盖\n3. overwrite - 完全覆盖',
      'skip'
    );
    
    if (strategy === null) return;
    
    const validStrategies = ['skip', 'merge', 'overwrite'];
    const mergeStrategy = validStrategies.includes(strategy) ? strategy : 'skip';
    
    try {
      const result = await ipcRenderer.invoke('import-snippets', { mergeStrategy });
      if (result.success) {
        alert(`导入成功！导入了 ${result.imported}/${result.total} 个片段`);
        loadSnippets();
      } else if (!result.canceled) {
        alert('导入失败: ' + (result.error || '未知错误'));
      }
    } catch (error) {
      console.error('Import failed:', error);
      alert('导入失败: ' + error.message);
    }
  };

  const handleOpenSyncSettings = () => {
    if (isEditing && !confirmExitEdit()) {
      return;
    }
    setShowSyncSettings(true);
  };

  const handleSyncConfigSaved = () => {
    // 配置保存后，可以在这里做一些后续处理
    console.log('Sync config saved');
  };

  return (
    <div className="app">
      <Header 
        onAddSnippet={handleAddSnippet}
        onExportSnippets={handleExportSnippets}
        onImportSnippets={handleImportSnippets}
        onOpenSyncSettings={handleOpenSyncSettings}
      />
      
      <div className="main-content">
        <div className="sidebar">
          <SearchBar 
            searchQuery={searchQuery}
            onSearchChange={debouncedSearch}
          />
          
          <TagFilter 
            allTags={allTags}
            selectedTags={selectedTags}
            onToggleTag={handleToggleTag}
            onClearTags={handleClearTags}
          />
          
          <SnippetList 
            snippets={filteredSnippets}
            selectedSnippetId={selectedSnippet?.id}
            onSelectSnippet={handleSelectSnippet}
            onDeleteSnippet={handleDeleteSnippet}
            searchQuery={searchQuery}
          />
        </div>
        
        <div className="content-area">
          {isEditing ? (
            <SnippetEditor 
              snippet={selectedSnippet}
              onSave={handleSaveSnippet}
              onCancel={handleCancelEdit}
              onDirtyChange={setEditorIsDirty}
            />
          ) : selectedSnippet ? (
            <div className="snippet-detail">
              <div className="snippet-header">
                <h2>{selectedSnippet.title}</h2>
                <div className="snippet-actions">
                  <button 
                    className="btn-edit"
                    onClick={() => handleEditSnippet(selectedSnippet)}
                  >
                    编辑
                  </button>
                  <button 
                    className="btn-delete"
                    onClick={() => handleDeleteSnippet(selectedSnippet.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
              
              <div className="snippet-meta">
                <div className="snippet-language">
                  <span className="label">语言:</span>
                  <span className="value">{selectedSnippet.language}</span>
                </div>
                <div className="snippet-tags">
                  <span className="label">标签:</span>
                  {selectedSnippet.tags.length > 0 ? (
                    selectedSnippet.tags.map(tag => (
                      <span key={tag} className="tag">{tag}</span>
                    ))
                  ) : (
                    <span className="no-tags">无标签</span>
                  )}
                </div>
                <div className="snippet-date">
                  <span className="label">创建时间:</span>
                  <span className="value">{new Date(selectedSnippet.createdAt).toLocaleString()}</span>
                </div>
              </div>
              
              {selectedSnippet.description && (
                <div className="snippet-description">
                  <h3>描述</h3>
                  <p>{selectedSnippet.description}</p>
                </div>
              )}
              
              <div className="snippet-code">
                <h3>代码</h3>
                <CodeHighlighter 
                  code={selectedSnippet.code}
                  language={selectedSnippet.language}
                  searchQuery={searchQuery}
                />
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <h2>欢迎使用代码片段管理器</h2>
              <p>点击 "新建" 按钮添加您的第一个代码片段</p>
              <p>或者使用左侧的搜索和标签过滤功能查找已有的代码片段</p>
            </div>
          )}
        </div>
      </div>
      
      <SyncSettingsModal 
        isOpen={showSyncSettings}
        onClose={() => setShowSyncSettings(false)}
        onConfigSaved={handleSyncConfigSaved}
      />
    </div>
  );
}

export default App;
