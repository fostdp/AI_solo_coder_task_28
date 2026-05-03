import React from 'react';

// 搜索高亮函数
function highlightText(text, searchQuery) {
  if (!searchQuery || !text) return text;
  
  const regex = new RegExp(`(${searchQuery})`, 'gi');
  const parts = text.split(regex);
  
  return parts.map((part, index) => 
    part.toLowerCase() === searchQuery.toLowerCase() ? (
      <span key={index} className="highlight">{part}</span>
    ) : (
      <React.Fragment key={index}>{part}</React.Fragment>
    )
  );
}

function SnippetList({ snippets, selectedSnippetId, onSelectSnippet, onDeleteSnippet, searchQuery }) {
  const handleDelete = (e, id) => {
    e.stopPropagation();
    if (window.confirm('确定要删除这个代码片段吗？')) {
      onDeleteSnippet(id);
    }
  };

  return (
    <div className="snippet-list">
      <div className="snippet-list-header">
        <h3>代码片段列表</h3>
        <span className="snippet-count">{snippets.length} 个片段</span>
      </div>
      
      {snippets.length > 0 ? (
        snippets.map(snippet => (
          <div
            key={snippet.id}
            className={`snippet-item ${selectedSnippetId === snippet.id ? 'selected' : ''}`}
            onClick={() => onSelectSnippet(snippet)}
          >
            <div className="snippet-title">
              {highlightText(snippet.title, searchQuery)}
            </div>
            
            <div className="snippet-meta">
              <span className="snippet-language-badge">
                {snippet.language}
              </span>
              
              {snippet.tags.length > 0 && (
                <div className="snippet-tags-small">
                  {snippet.tags.slice(0, 3).map(tag => (
                    <span key={tag} className="snippet-tag-small">
                      {highlightText(tag, searchQuery)}
                    </span>
                  ))}
                  {snippet.tags.length > 3 && (
                    <span className="snippet-tag-small">+{snippet.tags.length - 3}</span>
                  )}
                </div>
              )}
            </div>
            
            {snippet.description && (
              <div className="snippet-description-preview">
                {highlightText(snippet.description, searchQuery)}
              </div>
            )}
            
            <div className="snippet-item-actions" style={{ marginTop: '10px', display: 'flex', justifyContent: 'flex-end' }}>
              <button 
                className="btn btn-delete" 
                style={{ padding: '4px 8px', fontSize: '12px' }}
                onClick={(e) => handleDelete(e, snippet.id)}
              >
                删除
              </button>
            </div>
          </div>
        ))
      ) : (
        <div className="snippet-list-empty">
          暂无代码片段
        </div>
      )}
    </div>
  );
}

export default SnippetList;
