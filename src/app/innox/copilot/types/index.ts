export interface StockWidgetData { [key: string]: any; }
export interface FinancialData { company_name?: string; symbol?: string; [key: string]: any; }
export interface NextFlowToolCall { status?: 'running' | 'done' | 'error' | string; name?: string; toolName?: string; functionName?: string; [key: string]: any; }

export interface Message {
  id: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
  isFavorite: boolean;
  lastUpdated: Date;
  sessionId?: string; // 关联后端会话ID（Mongo ObjectId）
}

export interface ChartCandlesPoint { x: Date | string | number; y: [number, number, number, number]; }
export interface ChartVolumePoint { x: Date | string | number; y: number; }
export interface ChartData {
  symbol: string;
  candles: ChartCandlesPoint[];
  volumes?: ChartVolumePoint[];
  begin?: string;
  end?: string;
  period?: string;
}

export interface ChatSidebarProps {
  chats: Chat[];
  currentChat: Chat | null;
  isHistoryExpanded: boolean;
  onNewChat: () => void;
  onChatSelect: (chat: Chat) => void;
  onToggleFavorite: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onToggleHistory: () => void;
  isMobile?: boolean;
}

export interface MessageBubbleProps { message: Message; }

export interface WelcomeScreenProps { onQuestionClick: (question: string) => void; }

export interface FixedInputBarProps {
  inputValue: string;
  onInputChange: (value: string) => void;
  onSendMessage: () => void;
  isLoading: boolean;
}

export interface ChatAreaProps {
  currentChat: Chat | null;
  isLoading: boolean;
  onQuestionClick: (question: string) => void;
  streamingContent?: string;
  stockWidgetData?: StockWidgetData;
  financialData?: FinancialData;
  currentToolCall?: NextFlowToolCall;
  chartData?: ChartData | null;
  openCompare?: (initial: string[]) => void;
  questionGuide?: string[];
  onRefreshQuestionGuide?: () => void;
} 