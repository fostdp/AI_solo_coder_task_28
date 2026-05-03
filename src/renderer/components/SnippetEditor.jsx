import React, { useState, useEffect, useRef } from 'react';
import hljs from 'highlight.js';

// 支持的编程语言列表
const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'cpp',
  'c',
  'csharp',
  'php',
  'ruby',
  'go',
  'rust',
  'swift',
  'kotlin',
  'html',
  'css',
  'sql',
  'json',
  'xml',
  'yaml',
  'markdown',
  'bash',
  'shell',
  'other'
];

function SnippetEditor({ snippet, onSave, onCancel, onDirtyChange }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    code: '',
    language: 'javascript',
    tags: []
  });
  const [tagInput, setTagInput] = useState('');
  const initialFormDataRef = useRef(null);

  useEffect(() => {
    if (snippet) {
      const initialData = {
        title: snippet.title || '',
        description: snippet.description || '',
        code: snippet.code || '',
        language: snippet.language || 'javascript',
        tags: [...(snippet.tags || [])]
      };
      setFormData(initialData);
      initialFormDataRef.current = JSON.parse(JSON.stringify(initialData));
      
      // 如果有代码但语言是默认值，尝试自动检测语言
      if (initialData.code && (!snippet.language || snippet.language === 'javascript')) {
        const detectedLang = detectLanguage(initialData.code);
        if (detectedLang && detectedLang !== 'javascript') {
          setFormData(prev => ({ ...prev, language: detectedLang }));
        }
      }
    }
  }, [snippet]);

  // 检测语言
  const detectLanguage = (code) => {
    if (!code || code.trim().length < 10) return null;
    
    try {
      const detected = hljs.highlightAuto(code);
      if (detected && detected.language) {
        // 检查检测到的语言是否在我们的支持列表中
        if (SUPPORTED_LANGUAGES.includes(detected.language)) {
          return detected.language;
        }
      }
    } catch (e) {
      console.error('Language detection failed:', e);
    }
    return null;
  };

  // 检查表单是否被修改
  const checkIsDirty = () => {
    if (!initialFormDataRef.current) return false;
    
    const current = formData;
    const initial = initialFormDataRef.current;
    
    return (
      current.title !== initial.title ||
      current.description !== initial.description ||
      current.code !== initial.code ||
      current.language !== initial.language ||
      JSON.stringify(current.tags) !== JSON.stringify(initial.tags)
    );
  };

  // 当表单数据变化时，通知父组件
  useEffect(() => {
    if (onDirtyChange) {
      onDirtyChange(checkIsDirty());
    }
  }, [formData]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // 如果是代码输入变化，尝试自动检测语言
    if (name === 'code' && value && value.trim().length > 20) {
      const detectedLang = detectLanguage(value);
      if (detectedLang && detectedLang !== formData.language) {
        setFormData(prev => ({
          ...prev,
          [name]: value,
          language: detectedLang
        }));
        return;
      }
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTagInputKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    } else if (e.key === 'Backspace' && !tagInput && formData.tags.length > 0) {
      // 按下退格键且输入框为空时，删除最后一个标签
      removeTag(formData.tags.length - 1);
    }
  };

  const addTag = () => {
    const trimmedTag = tagInput.trim().toLowerCase();
    if (trimmedTag && !formData.tags.includes(trimmedTag)) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, trimmedTag]
      }));
    }
    setTagInput('');
  };

  const removeTag = (index) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    // 验证表单
    if (!formData.title.trim()) {
      alert('请输入代码片段标题');
      return;
    }
    
    if (!formData.code.trim()) {
      alert('请输入代码内容');
      return;
    }
    
    // 保存代码片段
    const savedSnippet = {
      ...snippet,
      ...formData,
      title: formData.title.trim(),
      description: formData.description.trim(),
      code: formData.code.trim(),
      updatedAt: new Date().toISOString()
    };
    
    // 如果是新建的，设置创建时间
    if (!snippet.createdAt) {
      savedSnippet.createdAt = new Date().toISOString();
    }
    
    onSave(savedSnippet);
  };

  return (
    <div className="snippet-editor">
      <div className="editor-header">
        <h2>{snippet && snippet.createdAt ? '编辑代码片段' : '新建代码片段'}</h2>
        <div className="editor-actions">
          <button type="button" className="btn btn-cancel" onClick={onCancel}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" form="snippet-form">
            保存
          </button>
        </div>
      </div>
      
      <form id="snippet-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="title">标题 *</label>
          <input
            type="text"
            id="title"
            name="title"
            className="form-control"
            value={formData.title}
            onChange={handleInputChange}
            placeholder="输入代码片段标题"
            required
          />
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="language">编程语言</label>
            <select
              id="language"
              name="language"
              className="form-control"
              value={formData.language}
              onChange={handleInputChange}
            >
              {SUPPORTED_LANGUAGES.map(lang => (
                <option key={lang} value={lang}>
                  {lang.charAt(0).toUpperCase() + lang.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="form-group">
          <label htmlFor="description">描述</label>
          <textarea
            id="description"
            name="description"
            className="form-control"
            value={formData.description}
            onChange={handleInputChange}
            placeholder="输入代码片段描述（可选）"
            rows="3"
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="tags">标签</label>
          <div className="tags-input-container">
            {formData.tags.map((tag, index) => (
              <span key={index} className="tag-input-item">
                {tag}
                <button type="button" onClick={() => removeTag(index)}>
                  ×
                </button>
              </span>
            ))}
            <input
              type="text"
              className="tags-input"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagInputKeyDown}
              onBlur={addTag}
              placeholder="输入标签后按回车添加"
            />
          </div>
          <small style={{ color: '#666', fontSize: '12px', marginTop: '5px', display: 'block' }}>
            按回车键或逗号添加标签，按退格键删除最后一个标签
          </small>
        </div>
        
        <div className="form-group">
          <label htmlFor="code">代码 *</label>
          <textarea
            id="code"
            name="code"
            className="form-control code-editor"
            value={formData.code}
            onChange={handleInputChange}
            placeholder="输入代码内容"
            required
          />
        </div>
      </form>
    </div>
  );
}

export default SnippetEditor;
