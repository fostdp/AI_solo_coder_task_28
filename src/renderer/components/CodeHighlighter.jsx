import React, { useEffect, useRef } from 'react';
import hljs from 'highlight.js';

function CodeHighlighter({ code, language, searchQuery }) {
  const codeRef = useRef(null);
  const detectedLanguageRef = useRef(null);

  // 自动检测语言
  const detectLanguage = (codeText) => {
    if (!codeText || codeText.trim().length < 10) return null;
    
    try {
      const detected = hljs.highlightAuto(codeText);
      if (detected && detected.language) {
        return detected.language;
      }
    } catch (e) {
      console.error('Language detection failed:', e);
    }
    return null;
  };

  useEffect(() => {
    if (codeRef.current) {
      // 先清空之前的内容
      codeRef.current.innerHTML = '';
      
      // 确定要使用的语言
      let useLanguage = language;
      if (!useLanguage || useLanguage === 'other' || !hljs.getLanguage(useLanguage)) {
        // 如果没有指定语言或语言不支持，尝试自动检测
        if (!detectedLanguageRef.current && code) {
          detectedLanguageRef.current = detectLanguage(code);
        }
        useLanguage = detectedLanguageRef.current;
      }
      
      // 如果有搜索查询，先处理搜索高亮
      if (searchQuery && code) {
        const highlightedCode = highlightSearchTerms(code, searchQuery);
        codeRef.current.innerHTML = highlightedCode;
        
        // 然后应用语法高亮
        if (useLanguage && hljs.getLanguage(useLanguage)) {
          codeRef.current.className = `language-${useLanguage}`;
          hljs.highlightElement(codeRef.current);
        }
      } else {
        // 没有搜索查询，直接应用语法高亮
        codeRef.current.textContent = code || '';
        if (useLanguage && hljs.getLanguage(useLanguage)) {
          codeRef.current.className = `language-${useLanguage}`;
          hljs.highlightElement(codeRef.current);
        }
      }
    }
  }, [code, language, searchQuery]);

  // 搜索词高亮函数
  const highlightSearchTerms = (text, query) => {
    if (!query || !text) return text;
    
    // 转义正则表达式特殊字符
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    // 创建不区分大小写的正则表达式
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    
    // 替换匹配的文本，添加高亮标记
    return text.replace(regex, '<span class="search-highlight">$1</span>');
  };

  return (
    <pre>
      <code 
        ref={codeRef} 
        className={`language-${language || 'text'}`}
      />
    </pre>
  );
}

export default CodeHighlighter;
