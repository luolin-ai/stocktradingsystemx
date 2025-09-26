// API 基础配置
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || '';

// 请求配置接口
interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
  showError?: boolean;
  showSuccess?: boolean;
  credentials?: RequestCredentials;
}

// 响应接口
interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  details?: Record<string, string>;
}

// 获取认证令牌（兼容旧逻辑，后续可移除）
const getAuthToken = (): string | null => {
  return null;
};

// 设置/清除令牌（兼容占位）
const setAuthToken = (_token: string, _rememberMe: boolean = false): void => {};
const clearAuthToken = (): void => {};

// 基础请求函数
const request = async <T = any>(
  endpoint: string,
  config: RequestConfig = {}
): Promise<ApiResponse<T>> => {
  const {
    method = 'GET',
    headers = {},
    body,
    timeout = 30000,
    showError = true,
    showSuccess = false,
    credentials = 'include'
  } = config;

  try {
    // 构建请求URL
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

    // 构建请求头
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      ...headers
    };

    // 基于 Better Auth，使用 Cookie，会话无需 Authorization 头

    // 构建请求配置
    const requestConfig: RequestInit = {
      method,
      headers: requestHeaders,
      credentials,
      cache: 'no-store',
      signal: AbortSignal.timeout(timeout)
    };

    // 添加请求体
    if (body && method !== 'GET') {
      requestConfig.body = JSON.stringify(body);
    }

    // 发送请求
    const response = await fetch(url, requestConfig);

    // 处理响应
    const contentType = response.headers.get('content-type') || '';
    const hasBody = ((): boolean => {
      // 204/205/304 没有响应体
      if (response.status === 204 || response.status === 205 || response.status === 304) return false;
      // 如果没有 content-length，但有 transfer-encoding 也可能有体，这里尽量保守交给读取
      return true;
    })();

    let responseData: ApiResponse<T> | null = null;
    if (hasBody && contentType.includes('application/json')) {
      try {
        responseData = await response.json();
      } catch {
        // 非法 JSON：降级为通用错误
        responseData = { success: false, error: 'Invalid JSON response' } as ApiResponse<T>;
      }
    } else if (!hasBody) {
      // 无内容时按成功但无数据或直接返回失败，由调用方判断，这里返回统一结构
      responseData = { success: response.ok, data: undefined as unknown as T } as ApiResponse<T>;
    } else {
      // 非 JSON 响应，尝试读取文本，作为 message 返回
      try {
        const text = await response.text();
        responseData = { success: response.ok, message: text } as ApiResponse<T>;
      } catch {
        responseData = { success: response.ok } as ApiResponse<T>;
      }
    }

    // 处理成功响应
    if (response.ok && responseData && responseData.success) {
      if (showSuccess && responseData.message) {
        console.log('✅ API成功:', responseData.message);
      }
      return responseData;
    }

    // 构造更友好的错误信息
    const status = response.status;
    const statusText = response.statusText || '';
    const fallback = status ? `${status} ${statusText}`.trim() : '请求失败';
    const message = (responseData?.error || responseData?.message || fallback) as string;
    if (showError) {
      console.error('❌ API错误:', message, { url, status });
    }
    const failed: ApiResponse<T> = { success: false, error: message };
    return failed;

  } catch (error) {
    console.error('API请求失败:', error);
    const errorMessage = error instanceof Error ? error.message : '网络错误';
    if (showError) {
      console.error('❌ 网络错误:', errorMessage);
    }
    return { success: false, error: errorMessage } as ApiResponse<T>;
  }
};

// 导出请求方法
export const GET = <T = any>(endpoint: string, params?: Record<string, any>, config?: Omit<RequestConfig, 'method' | 'body'>) => {
  const queryString = params ? `?${new URLSearchParams(params).toString()}` : '';
  return request<T>(`${endpoint}${queryString}`, { ...config, method: 'GET' });
};

export const POST = <T = any>(endpoint: string, data?: any, config?: Omit<RequestConfig, 'method'>) => {
  return request<T>(endpoint, { ...config, method: 'POST', body: data });
};

export const PUT = <T = any>(endpoint: string, data?: any, config?: Omit<RequestConfig, 'method'>) => {
  return request<T>(endpoint, { ...config, method: 'PUT', body: data });
};

export const DELETE = <T = any>(endpoint: string, config?: Omit<RequestConfig, 'method'>) => {
  return request<T>(endpoint, { ...config, method: 'DELETE' });
};

export const PATCH = <T = any>(endpoint: string, data?: any, config?: Omit<RequestConfig, 'method'>) => {
  return request<T>(endpoint, { ...config, method: 'PATCH', body: data });
};

// 导出兼容占位（后续可清理）
export { getAuthToken, setAuthToken, clearAuthToken }; 