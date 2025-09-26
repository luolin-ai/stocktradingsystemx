/**
 * 剪贴板工具函数
 * 提供兼容的文本复制功能，支持现代浏览器和降级方案
 */

export interface CopyResult {
  success: boolean;
  message: string;
}

/**
 * 检查运行环境是否支持剪贴板操作
 */
const checkEnvironment = () => {
  // 检查是否在浏览器环境
  if (typeof window === 'undefined') {
    return { supported: false, reason: '非浏览器环境' };
  }
  
  // 检查是否在HTTPS环境或localhost（Clipboard API要求）
  const isSecure = window.location.protocol === 'https:' || 
                   window.location.hostname === 'localhost' || 
                   window.location.hostname === '127.0.0.1';
  
  if (!isSecure && navigator.clipboard) {
    return { supported: false, reason: '非安全环境，Clipboard API不可用' };
  }
  
  return { supported: true, reason: '' };
};

/**
 * 复制文本到剪贴板
 * @param text 要复制的文本
 * @returns 复制结果
 */
export const copyToClipboard = async (text: string): Promise<CopyResult> => {
  // 环境检查
  const envCheck = checkEnvironment();
  if (!envCheck.supported) {
    return {
      success: false,
      message: `环境不支持：${envCheck.reason}`
    };
  }
  
  // 输入验证
  if (!text || typeof text !== 'string') {
    return {
      success: false,
      message: '无效的文本内容'
    };
  }
  
  try {
    // 优先使用现代 Clipboard API
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return {
        success: true,
        message: '复制成功'
      };
    }
    
    // 降级方案：使用 document.execCommand
    return fallbackCopyToClipboard(text);
  } catch (error) {
    console.error('复制失败:', error);
    
    // 如果是权限错误，尝试降级方案
    if (error instanceof Error && error.name === 'NotAllowedError') {
      console.log('权限被拒绝，尝试降级方案');
      return fallbackCopyToClipboard(text);
    }
    
    return {
      success: false,
      message: `复制失败：${error instanceof Error ? error.message : '未知错误'}`
    };
  }
};

/**
 * 降级复制方案
 * @param text 要复制的文本
 * @returns 复制结果
 */
const fallbackCopyToClipboard = (text: string): CopyResult => {
  try {
    // 检查是否支持 execCommand
    if (typeof document === 'undefined' || typeof document.execCommand !== 'function') {
      return {
        success: false,
        message: '降级方案不可用：execCommand 不支持'
      };
    }
    
    // 创建临时文本区域
    const textArea = document.createElement('textarea');
    textArea.value = text;
    
    // 设置样式，使其不可见
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    textArea.style.top = '-999999px';
    textArea.style.opacity = '0';
    textArea.style.pointerEvents = 'none';
    textArea.style.zIndex = '-1000';
    
    // 添加到DOM
    document.body.appendChild(textArea);
    
    // 聚焦并选择文本
    textArea.focus();
    textArea.select();
    
    // 尝试复制
    const successful = document.execCommand('copy');
    
    // 清理DOM
    document.body.removeChild(textArea);
    
    if (successful) {
      return {
        success: true,
        message: '复制成功（使用降级方案）'
      };
    } else {
      return {
        success: false,
        message: '复制失败：execCommand 返回 false'
      };
    }
  } catch (error) {
    console.error('降级复制失败:', error);
    return {
      success: false,
      message: `降级复制失败：${error instanceof Error ? error.message : '未知错误'}`
    };
  }
};

/**
 * 检查是否支持现代剪贴板API
 * @returns 是否支持
 */
export const isClipboardSupported = (): boolean => {
  const envCheck = checkEnvironment();
  if (!envCheck.supported) return false;
  
  return !!(navigator.clipboard && typeof navigator.clipboard.writeText === 'function');
};

/**
 * 检查是否支持降级复制方案
 * @returns 是否支持
 */
export const isFallbackCopySupported = (): boolean => {
  if (typeof document === 'undefined') return false;
  
  return typeof document.execCommand === 'function';
};

/**
 * 获取可用的复制方案信息
 * @returns 复制方案信息
 */
export const getCopyMethodInfo = () => {
  return {
    clipboardAPI: isClipboardSupported(),
    fallbackMethod: isFallbackCopySupported(),
    environment: checkEnvironment(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown'
  };
}; 