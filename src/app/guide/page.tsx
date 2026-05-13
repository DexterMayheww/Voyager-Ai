'use client'

import { Navbar } from '@/components/Navbar';
import { useTheme } from '@/components/ThemeProvider';
import { guideWebhookResponseSchema } from '@/lib/contracts.schemas';
import {
  CONTRACT_VERSION,
  type ChatMessage as ContractChatMessage,
  type GuideWebhookRequest,
} from '@/lib/contracts';
import { mapGuideResponseToUiMessage } from '@/lib/display-models';
import { createClientTraceId, getClientSessionId, nowIso } from '@/lib/observability';
import { postToWebhook } from '@/lib/webhook-client';
import { AlertTriangle, Bot, RotateCcw, Send, Sparkles, User } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  status?: 'error' | 'streaming' | 'complete';
  retryPrompt?: string;
  traceId?: string;
  sources?: Array<{ title: string; url?: string }>;
  suggestions?: string[];
  metaLabel?: string;
};

const HISTORY_KEY = 'voyager:guide:history:v1';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi, I am your Voyager AI guide. Ask me about places, transport, food, stay options, or trip planning around Imphal.',
  createdAt: new Date().toISOString(),
  status: 'complete',
};

function formatTime(value: string): string {
  try {
    return new Date(value).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

async function streamAssistantMessage(
  fullText: string,
  messageId: string,
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>
) {
  const chars = fullText.split('');
  let built = '';

  for (let index = 0; index < chars.length; index += 1) {
    built += chars[index];
    setMessages((prev) =>
      prev.map((message) =>
        message.id === messageId
          ? { ...message, content: built, status: 'streaming' }
          : message
      )
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  setMessages((prev) =>
    prev.map((message) =>
      message.id === messageId ? { ...message, status: 'complete' } : message
    )
  );
}

export default function GuidePage() {
  const { isLightMode } = useTheme();
  const messageCounterRef = useRef(1);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === 'undefined') return [WELCOME_MESSAGE];
    try {
      const raw = window.localStorage.getItem(HISTORY_KEY);
      if (!raw) return [WELCOME_MESSAGE];
      const parsed = JSON.parse(raw) as ChatMessage[];
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [WELCOME_MESSAGE];
    } catch {
      return [WELCOME_MESSAGE];
    }
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState<string>(() =>
    typeof window === 'undefined' ? 'server-session' : getClientSessionId()
  );

  useEffect(() => {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
  }, [messages]);

  const canSend = useMemo(() => input.trim().length > 0 && !isLoading, [input, isLoading]);

  async function sendPrompt(prompt: string) {
    const userId = `user-${messageCounterRef.current++}`;
    const userMessage: ChatMessage = {
      id: userId,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
      status: 'complete',
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    try {
      const traceId = createClientTraceId();
      const timestamp = nowIso();
      const payload: GuideWebhookRequest = {
        contractVersion: CONTRACT_VERSION,
        page: 'guide',
        userId: 'demo-user-01',
        timestamp,
        observability: {
          traceId,
          sessionId,
          clientSentAt: timestamp,
        },
        messages: nextMessages.map(
          (message): ContractChatMessage => ({
            role: message.role,
            content: message.content,
          })
        ),
      };

      const rawResponse = await postToWebhook({
        endpoint: '/api/guide',
        payload,
        timeoutMs: 120000,
        retries: 0,
        responseSchema: guideWebhookResponseSchema,
        telemetry: {
          traceId,
          sessionId,
          page: 'guide',
        },
      });

      const uiResponse = mapGuideResponseToUiMessage(rawResponse);
      const assistantId = `assistant-${messageCounterRef.current++}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantId,
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString(),
          status: 'streaming',
          traceId: uiResponse.traceId,
          sources: uiResponse.sources,
          suggestions: uiResponse.suggestions,
          metaLabel: uiResponse.metaLabel,
        },
      ]);

      await streamAssistantMessage(uiResponse.content, assistantId, setMessages);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-error-${messageCounterRef.current++}`,
          role: 'assistant',
          content:
            'I am having trouble reaching the AI service. Please check your API setup and try again.',
          createdAt: new Date().toISOString(),
          status: 'error',
          retryPrompt: prompt,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    await sendPrompt(trimmed);
  }

  async function retryPrompt(prompt: string) {
    if (isLoading) return;
    await sendPrompt(prompt);
  }

  return (
    <main
      className={`min-h-screen pb-32 transition-colors ${
        isLightMode ? 'bg-[#ECFEFF] text-[#0F172A]' : 'bg-[#050505] text-[#EDEDED]'
      }`}
    >
      <div
        className={`fixed inset-0 pointer-events-none transition-all duration-500 ${
          isLightMode
            ? 'bg-[radial-gradient(circle_at_20%_15%,#8BE9FF_0%,#6FCF97_35%,#5DA9E9_100%)] opacity-20'
            : 'bg-[radial-gradient(circle_at_50%_10%,#1B1B1B_0%,#050505_55%)]'
        }`}
      />

      <section className="relative z-10 max-w-5xl mx-auto px-6 sm:px-10 pt-16 sm:pt-20">
        <div className="w-16 h-16 bg-[#7C3AED] rounded-3xl flex items-center justify-center shadow-2xl shadow-[#7C3AED]/30 mb-6">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-serif italic tracking-tight">AI Travel Guide</h1>
        <p
          className={`mt-4 max-w-3xl leading-relaxed ${
            isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/55'
          }`}
        >
          Ask for routes, local recommendations, estimated budgets, day plans, or emergency options.
          The assistant responds like a local trip planner.
        </p>

        <div
          className={`mt-10 rounded-3xl backdrop-blur-sm overflow-hidden ${
            isLightMode
              ? 'border border-sky-100 bg-white/85 shadow-[0_20px_45px_rgba(14,165,233,0.12)]'
              : 'border border-white/10 bg-[#0F0F0F]/80'
          }`}
        >
          <div className="h-[55vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start gap-3 ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {message.role === 'assistant' && (
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-none ${
                      isLightMode
                        ? 'bg-[#E0F2FE] border border-[#7DD3FC]'
                        : 'bg-[#7C3AED]/20 border border-[#7C3AED]/40'
                    }`}
                  >
                    {message.status === 'error' ? (
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                    ) : (
                      <Bot className="w-4 h-4 text-[#A78BFA]" />
                    )}
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'bg-[#7C3AED] text-white border border-[#8B5CF6]'
                      : isLightMode
                      ? 'bg-[#F8FAFC] text-slate-800 border border-sky-100'
                      : 'bg-[#171717] text-[#EDEDED] border border-white/10'
                  }`}
                >
                  <p>{message.content}</p>
                  <div
                    className={`mt-2 flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.12em] ${
                      message.role === 'user'
                        ? 'text-white/75'
                        : isLightMode
                        ? 'text-slate-500'
                        : 'text-[#EDEDED]/55'
                    }`}
                  >
                    <span>{formatTime(message.createdAt)}</span>
                    {message.metaLabel && <span>{message.metaLabel}</span>}
                    {message.traceId && <span>{message.traceId}</span>}
                  </div>
                  {message.sources && message.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {message.sources.map((source) => (
                        <span
                          key={`${message.id}-${source.title}`}
                          className={`rounded-full px-2 py-1 text-[10px] ${
                            isLightMode
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                          }`}
                        >
                          {source.title}
                        </span>
                      ))}
                    </div>
                  )}
                  {message.suggestions && message.suggestions.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {message.suggestions.map((suggestion) => (
                        <span
                          key={`${message.id}-${suggestion}`}
                          className={`rounded-full px-2 py-1 text-[10px] ${
                            isLightMode
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {suggestion}
                        </span>
                      ))}
                    </div>
                  )}
                  {message.status === 'error' && message.retryPrompt && (
                    <button
                      type="button"
                      onClick={() => retryPrompt(message.retryPrompt!)}
                      className="mt-3 h-8 px-3 rounded-lg bg-rose-500 text-white text-[10px] font-bold uppercase tracking-[0.12em]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </span>
                    </button>
                  )}
                </div>
                {message.role === 'user' && (
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-none ${
                      isLightMode
                        ? 'bg-[#F8FAFC] border border-sky-100'
                        : 'bg-[#1F1F1F] border border-white/10'
                    }`}
                  >
                    <User
                      className={`w-4 h-4 ${
                        isLightMode ? 'text-slate-700' : 'text-[#EDEDED]/80'
                      }`}
                    />
                  </div>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-none ${
                    isLightMode
                      ? 'bg-[#E0F2FE] border border-[#7DD3FC]'
                      : 'bg-[#7C3AED]/20 border border-[#7C3AED]/40'
                  }`}
                >
                  <Bot className="w-4 h-4 text-[#A78BFA]" />
                </div>
                <div
                  className={`rounded-2xl px-4 py-3 text-sm ${
                    isLightMode
                      ? 'bg-[#F8FAFC] border border-sky-100 text-slate-600'
                      : 'bg-[#171717] border border-white/10 text-[#EDEDED]/70'
                  }`}
                >
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            className={`p-4 sm:p-5 ${
              isLightMode ? 'border-t border-sky-100' : 'border-t border-white/10'
            }`}
          >
            <div
              className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${
                isLightMode
                  ? 'bg-[#F8FAFC] border border-sky-100'
                  : 'bg-[#131313] border border-white/10'
              }`}
            >
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about places, traffic, fares, food, or accommodations..."
                className={`flex-1 bg-transparent outline-none text-sm ${
                  isLightMode
                    ? 'text-slate-900 placeholder:text-slate-400'
                    : 'text-[#EDEDED] placeholder:text-[#EDEDED]/35'
                }`}
              />
              <button
                type="submit"
                disabled={!canSend}
                className="h-10 px-4 rounded-xl bg-[#7C3AED] text-white text-xs font-bold uppercase tracking-[0.12em] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="inline-flex items-center gap-2">
                  <Send className="w-3.5 h-3.5" />
                  Send
                </span>
              </button>
            </div>
          </form>
        </div>
      </section>

      <Navbar />
    </main>
  );
}
