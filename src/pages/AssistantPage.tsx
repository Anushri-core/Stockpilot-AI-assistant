import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  User,
} from 'lucide-react';
import {
  CurrencySymbol,
  MovementRecord,
  Product,
} from '../types/inventory';

interface AssistantPageProps {
  products: Product[];
  movements: MovementRecord[];
  shopName: string;
  currencySymbol: CurrencySymbol;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

const SUGGESTED_QUESTIONS = [
  'Which items need restocking right now?',
  'Summarize my recent stock movements',
  'What is the current status of Notebook (NB001)?',
  'Calculate total stock value and recommend a restock order',
];

export function AssistantPage({
  products,
  movements,
  shopName,
  currencySymbol,
}: AssistantPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content: `Hello! I'm StockPilot AI Assistant for ${shopName}. I can analyze your live catalog (${products.length} products), review recent stock-in and stock-out movements, and help prioritize restocking. Ask a question below or pick a suggestion to get started.`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const sendQuestion = async (rawQuestion: string, appendUserMessage = true) => {
    const question = rawQuestion.trim();
    if (!question || isLoading) return;

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome-msg')
      .map((m) => ({ role: m.role, content: m.content }));

    if (appendUserMessage) {
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: question,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput('');
    }

    setErrorMsg(null);
    setLastFailedQuestion(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          history: historyForApi,
          inventory: {
            shopName,
            currencySymbol,
            products,
            movements,
          },
        }),
      });

      const data = (await response.json()) as {
        answer?: string;
        error?: string;
      };

      if (!response.ok || !data.answer) {
        const cleanError =
          data.error && !data.error.trim().startsWith('{')
            ? data.error
            : 'StockPilot AI is temporarily busy due to high demand. Please retry in a moment.';
        setErrorMsg(cleanError);
        setLastFailedQuestion(question);
        setIsLoading(false);
        return;
      }

      const assistantMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      setErrorMsg(
        'Network error reaching the StockPilot AI server. Please try again.'
      );
      setLastFailedQuestion(question);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleResetChat = () => {
    setErrorMsg(null);
    setLastFailedQuestion(null);
    setMessages([
      {
        id: 'welcome-msg',
        role: 'assistant',
        content: `Hello! I'm StockPilot AI Assistant for ${shopName}. I can analyze your live catalog (${products.length} products), review recent stock-in and stock-out movements, and help prioritize restocking. Ask a question below or pick a suggestion to get started.`,
        timestamp: new Date().toISOString(),
      },
    ]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Chat Container */}
      <section className="lg:col-span-8 rounded-2xl bg-[#1C2540] border border-[#303B5C] overflow-hidden flex flex-col h-[640px] shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-[#303B5C] bg-[#151B31] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#477BFF] to-[#986BFF] flex items-center justify-center text-white shadow-[0_6px_18px_rgba(71,123,255,0.3)] shrink-0">
              <Bot className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#F5F7FF]">
                StockPilot AI Assistant
              </h2>
              <p className="text-xs text-[#A7B1CC]">
                Connected to live catalog ({products.length} products · {movements.length} movements)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#986BFF]/60 hover:bg-[#2A3759] rounded-xl transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#C0A2FF]" aria-hidden="true" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Messages Area */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#101426]/80"
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  isUser ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#986BFF]/15 border border-[#986BFF]/35 text-[#C0A2FF] flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white shadow-[0_6px_18px_rgba(71,123,255,0.28)]'
                      : 'bg-[#1C2540] border border-[#303B5C] text-[#F5F7FF]'
                  }`}
                >
                  {msg.content}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-[#222D4A] border border-[#303B5C] text-[#36C9E8] flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" aria-hidden="true" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#986BFF]/15 border border-[#986BFF]/35 text-[#C0A2FF] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] px-4 py-3 text-sm text-[#A7B1CC]">
                Analyzing live stock levels and movement records...
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/40 px-4 py-3 text-sm text-[#FF8599] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="w-4 h-4 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
              {lastFailedQuestion && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void sendQuestion(lastFailedQuestion, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#FF647C] hover:bg-[#E84D67] disabled:opacity-55 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-[#303B5C] bg-[#151B31] flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask StockPilot AI about stock levels, restocking, or recent sales..."
            aria-label="Ask StockPilot AI Assistant"
            disabled={isLoading}
            className="flex-1 rounded-xl border border-[#303B5C] bg-[#101426] px-4 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-all shadow-[0_4px_14px_rgba(71,123,255,0.28)] whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </section>

      {/* Suggested Questions & Context Sidebar */}
      <aside className="lg:col-span-4 space-y-4">
        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-5">
          <h3 className="text-sm font-semibold text-[#F5F7FF]">
            Suggested Inventory Questions
          </h3>
          <p className="text-xs text-[#A7B1CC] mt-1">
            Click any prompt below to analyze your live inventory immediately.
          </p>

          <div className="mt-4 space-y-2.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => void sendQuestion(q)}
                className="w-full text-left rounded-xl bg-[#222D4A] hover:bg-[#2A3759] border border-[#303B5C] hover:border-[#986BFF]/60 px-4 py-3 text-xs font-medium text-[#F5F7FF] transition-all duration-150 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-5">
          <h3 className="text-sm font-semibold text-[#F5F7FF]">
            Live Context Snapshot
          </h3>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between text-[#A7B1CC]">
              <span>Products Tracked</span>
              <span className="font-mono tabular-nums font-semibold text-[#36C9E8]">
                {products.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#A7B1CC]">
              <span>Total Available Units</span>
              <span className="font-mono tabular-nums font-semibold text-[#C0A2FF]">
                {products.reduce((s, p) => s + p.stock, 0)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#A7B1CC]">
              <span>Low / Out-of-Stock Items</span>
              <span className="font-mono tabular-nums font-semibold text-[#FFC66D]">
                {products.filter((p) => p.stock <= p.reorderLevel).length}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#A7B1CC]">
              <span>Logged Transactions</span>
              <span className="font-mono tabular-nums font-semibold text-[#35C99A]">
                {movements.length}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
