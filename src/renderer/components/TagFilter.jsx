import React from 'react';

function TagFilter({ allTags, selectedTags, onToggleTag, onClearTags }) {
  return (
    <div className="tag-filter">
      <div className="tag-filter-header">
        <h3>标签过滤</h3>
        {selectedTags.length > 0 && (
          <button className="btn-clear" onClick={onClearTags}>
            清除筛选
          </button>
        )}
      </div>
      
      {allTags.length > 0 ? (
        <div className="tags-list">
          {allTags.map(tag => (
            <span
              key={tag}
              className={`tag ${selectedTags.includes(tag) ? 'selected' : ''}`}
              onClick={() => onToggleTag(tag)}
            >
              {tag}
            </span>
          ))}
        </div>
      ) : (
        <div className="tags-list">
          <span style={{ color: '#999', fontSize: '12px' }}>暂无标签</span>
        </div>
      )}
    </div>
  );
}

export default TagFilter;
