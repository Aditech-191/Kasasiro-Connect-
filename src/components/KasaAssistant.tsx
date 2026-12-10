import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  MessageCircle,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, streamKasaChat } from '../lib/api';
import {
  KASA_MAX_MESSAGE_LENGTH,
  buildKasaSupportWhatsappUrl,
  getKasaChips,
  getKasaWelcome,
  validateNavigationScreen,
} from '../lib/kasaRules';
import type { KasaAction, KasaChatMessage, KasaScreenRoute, Profile } from '../types/taka';
import { Button } from './ui';

interface KasaAssistantProps {
  profile: Profile | null;
  activeScreen: 'pickups' | 'recyclers' | 'learn' | 'impact';
  appLanguage: 'en' | 'lg';
  onNavigate: (screen: KasaScreenRoute) => void;
  onToast?: (msg: string) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function KasaAvatar({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const cls = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  return (
    <span
      className={`${cls} rounded-full bg-[#1B7F3B] border-2 border-[#FFC72C] inline-flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="w-4/6 h-4/6">
        <path
          d="M12 3C7.5 3 4 6.5 4 11c0 5.5 7 9.5 8 10 1-.5 8-4.5 8-10 0-4.5-3.5-8-8-8Z"
          fill="#FFC72C"
        />
        <path
          d="M9 12.5c1.5-2.5 4.2-3.7 6-4-.5 2-1.8 4.4-4.5 5.2-.6.2-1.2.1-1.5-1.2Z"
          fill="#1B7F3B"
        />
      </svg>
    </span>
  );
}

function renderFormattedReply(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function KasaAssistant({
  profile,
  activeScreen,
  appLanguage,
  onNavigate,
  onToast,
}: KasaAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'lg'>(appLanguage);
  const [messages, setMessages] = useState<KasaChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<{
    message: string;
    failedPrompt: string;
    whatsappUrl: string;
  } | null>(null);
  const [listening, setListening] = useState(false);

  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const role = profile?.role ?? 'guest';
  const chips = getKasaChips({ role, screen: activeScreen, language });
  const welcomeText = getKasaWelcome({
    role,
    language,
    firstName: profile?.fullName.split(' ')[0],
  });

  useEffect(() => {
    setLanguage(appLanguage);
  }, [appLanguage]);

  // Load persisted chat history for signed-in user
  useEffect(() => {
    let active = true;
    if (!profile) {
      setMessages([]);
      return;
    }
    apiRequest<{ messages: KasaChatMessage[] }>('/api/chat/history')
      .then((res) => {
        if (active) {
          setMessages(res.messages ?? []);
        }
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [profile]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streaming, isOpen]);

  // Accessible focus management, Esc close, and Focus Trap inside drawer
  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        triggerBtnRef.current?.focus();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const closePanel = () => {
    recognitionRef.current?.stop();
    setListening(false);
    setIsOpen(false);
    window.setTimeout(() => triggerBtnRef.current?.focus(), 0);
  };

  const sendQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim().slice(0, KASA_MAX_MESSAGE_LENGTH);
    if (!trimmed || streaming) return;

    setLastError(null);
    setInput('');

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: 'user',
        content: trimmed,
        language,
        createdAt: new Date().toISOString(),
      },
      {
        id: assistantMsgId,
        sender: 'assistant',
        content: '',
        language,
        action: null,
        fallbackWhatsappUrl: null,
        createdAt: new Date().toISOString(),
      },
    ]);

    setStreaming(true);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamKasaChat(
        { message: trimmed, language, screen: activeScreen },
        {
          onDelta: (chunk) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + chunk } : m,
              ),
            );
          },
          onAction: (action) => {
            const validated = validateNavigationScreen(action.screen, language);
            if (validated) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId ? { ...m, action: validated } : m,
                ),
              );
            }
          },
          onDone: (payload) => {
            const validated = payload.action
              ? validateNavigationScreen(payload.action.screen, payload.language)
              : null;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: payload.reply || m.content,
                      action: validated ?? m.action ?? null,
                      fallbackWhatsappUrl: payload.fallbackWhatsappUrl,
                    }
                  : m,
              ),
            );
          },
          onError: (errPayload) => {
            setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.length > 0));
            setLastError({
              message: errPayload.error,
              failedPrompt: trimmed,
              whatsappUrl: errPayload.whatsappUrl || buildKasaSupportWhatsappUrl(trimmed),
            });
          },
        },
        controller.signal,
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId || m.content.length > 0));
        setLastError({
          message: 'Connection interrupted. Please retry or message support on WhatsApp.',
          failedPrompt: trimmed,
          whatsappUrl: buildKasaSupportWhatsappUrl(trimmed),
        });
      }
    } finally {
      setStreaming(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteHistory = async () => {
    if (streaming) {
      abortRef.current?.abort();
      setStreaming(false);
    }
    if (profile) {
      try {
        await apiRequest('/api/chat/history', { method: 'DELETE' });
      } catch {
        onToast?.('Could not clear saved chat history.');
        return;
      }
    }
    setMessages([]);
    setLastError(null);
    onToast?.('Chat history cleared.');
  };

  const toggleVoiceInput = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = language === 'lg' ? 'lg-UG' : 'en-UG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript ?? '';
      if (spoken) {
        setInput((prev) => `${prev ? `${prev} ` : ''}${spoken}`.slice(0, KASA_MAX_MESSAGE_LENGTH));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const handleActionClick = (action: KasaAction) => {
    onNavigate(action.screen);
    if (window.innerWidth < 768) {
      closePanel();
    }
  };

  return (
    <>
      {/* Floating Kasa Trigger Button (above mobile BottomNav) */}
      {!isOpen && (
        <button
          ref={triggerBtnRef}
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Ask Kasa assistant"
          data-testid="kasa-launcher-btn"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 min-h-[50px] pl-2.5 pr-4 py-1.5 rounded-full bg-[#1B7F3B] hover:bg-[#15662F] text-white border-2 border-[#FFC72C] shadow-lg inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <KasaAvatar size="sm" />
          <span className="font-display font-bold text-sm whitespace-nowrap">Ask Kasa</span>
        </button>
      )}

      {/* Kasa Bottom Sheet (mobile) / Side Panel (desktop) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 md:inset-auto md:bottom-6 md:right-6 flex items-end md:items-stretch justify-center bg-black/40 md:bg-transparent backdrop-blur-[1px] md:backdrop-blur-none"
          onClick={(e) => {
            if (e.target === e.currentTarget && window.innerWidth < 768) {
              closePanel();
            }
          }}
        >
          <section
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="kasa-dialog-title"
            data-testid="kasa-panel"
            className="w-full md:w-[400px] md:max-w-[92vw] h-[84vh] md:h-[min(640px,84vh)] bg-white dark:bg-slate-900 border border-[#DDE5D7] dark:border-slate-700 rounded-t-2xl md:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="h-1.5 w-full ankole-border-top shrink-0" aria-hidden="true" />

            {/* Header */}
            <header className="px-4 py-3 border-b border-[#DDE5D7] dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAF5] dark:bg-slate-900 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <KasaAvatar size="md" />
                <div className="min-w-0">
                  <h2
                    id="kasa-dialog-title"
                    className="font-display font-bold text-base text-[#1F2937] dark:text-slate-100 leading-tight"
                  >
                    Kasa · Guide
                  </h2>
                  <p className="text-[11px] text-[#4B5563] dark:text-slate-400 truncate capitalize">
                    {role === 'guest' ? 'Kampala Visitor' : `${role} helper`} ·{' '}
                    {language === 'lg' ? 'Luganda [review]' : 'English'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setLanguage((l) => (l === 'en' ? 'lg' : 'en'))}
                  aria-label="Toggle Kasa language between English and Luganda"
                  className="min-h-[44px] px-2.5 rounded-lg border border-[#DDE5D7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#1F2937] dark:text-slate-200 hover:border-[#1B7F3B] cursor-pointer"
                >
                  {language === 'en' ? 'EN / LG' : 'LG / EN'}
                </button>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteHistory}
                    aria-label="Delete my chat"
                    title="Delete my chat"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#D9622B] hover:bg-[#FCECE5] dark:hover:bg-orange-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closePanel}
                  aria-label="Close Kasa assistant"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[#4B5563] dark:text-slate-300 hover:bg-[#E8EFE5] dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Message Feed */}
            <div
              ref={scrollRef}
              aria-live="polite"
              aria-relevant="additions text"
              className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#F8FAF5] dark:bg-[#0e1712]"
            >
              {/* Welcome Bubble */}
              <div className="flex items-start gap-2.5">
                <KasaAvatar size="sm" />
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white dark:bg-slate-800 border border-[#DDE5D7] dark:border-slate-700 px-3.5 py-2.5 text-sm text-[#1F2937] dark:text-slate-100 leading-relaxed shadow-xs">
                  {welcomeText}
                </div>
              </div>

              {messages.map((msg, idx) => {
                const isUser = msg.sender === 'user';
                const isCurrentStream = !isUser && streaming && idx === messages.length - 1;
                const isEmptyAssistant = !isUser && !msg.content && streaming;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && <KasaAvatar size="sm" />}
                    <div
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        isUser
                          ? 'rounded-tr-sm bg-[#1B7F3B] text-white'
                          : 'rounded-tl-sm bg-white dark:bg-slate-800 border border-[#DDE5D7] dark:border-slate-700 text-[#1F2937] dark:text-slate-100 shadow-xs'
                      }`}
                    >
                      {isEmptyAssistant ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#4B5563] dark:text-slate-300">
                          <Sparkles className="w-3.5 h-3.5 text-[#FFC72C]" aria-hidden="true" />
                          <span>Kasa is checking...</span>
                        </span>
                      ) : (
                        <div className="whitespace-pre-line">{renderFormattedReply(msg.content)}</div>
                      )}

                      {/* Action button + Copy + Support Fallback (shown once stream completes) */}
                      {!isUser && msg.content && !isCurrentStream && (
                        <div className="mt-2.5 pt-2 border-t border-[#E8EFE5] dark:border-slate-700/80 flex flex-wrap items-center gap-2">
                          {msg.action && (
                            <Button
                              variant="accent"
                              onClick={() => handleActionClick(msg.action!)}
                              className="min-h-[38px] px-3 py-1 text-xs"
                            >
                              <span>{msg.action.label}</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </Button>
                          )}

                          {msg.fallbackWhatsappUrl && (
                            <a
                              href={msg.fallbackWhatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-3 py-1 rounded-lg bg-[#EAF6EE] dark:bg-emerald-950/60 border border-[#1B7F3B] text-xs font-semibold text-[#1B7F3B] dark:text-emerald-300 inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WhatsApp Support</span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            aria-label="Copy reply"
                            className="ml-auto min-h-[34px] px-2 rounded-lg text-[11px] font-medium text-[#4B5563] dark:text-slate-400 hover:bg-[#F8FAF5] dark:hover:bg-slate-700 inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-[#1B7F3B]" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Friendly Error State with Retry & WhatsApp Support */}
              {lastError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FCECE5] dark:bg-orange-950/70 border border-[#D9622B] text-xs text-[#7C2D12] dark:text-orange-100 space-y-2"
                >
                  <p>{lastError.message}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sendQuestion(lastError.failedPrompt)}
                      className="min-h-[38px] px-3 py-1 rounded-lg bg-[#FFC72C] text-[#1F2937] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                    <a
                      href={lastError.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[38px] px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-[#D9622B] font-semibold inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp Support</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Role & Screen Quick-Reply Chips */}
            <div className="px-3 py-2 border-t border-[#DDE5D7] dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap gap-1.5 shrink-0">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={streaming}
                  onClick={() => void sendQuestion(chip.prompt)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D4DDD0] dark:border-slate-700 bg-[#F8FAF5] dark:bg-slate-800 hover:border-[#1B7F3B] text-xs font-medium text-[#1F2937] dark:text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleFormSubmit}
              className="p-3 border-t border-[#DDE5D7] dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2 shrink-0"
            >
              <label htmlFor="kasa-chat-input" className="sr-only">
                Ask Kasa a question
              </label>
              <input
                ref={inputRef}
                id="kasa-chat-input"
                type="text"
                maxLength={KASA_MAX_MESSAGE_LENGTH}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'lg'
                    ? 'Buuza Kasa mu Luganda...'
                    : 'Ask Kasa about sorting or pickups...'
                }
                className="flex-1 min-w-0 min-h-[48px] px-3.5 rounded-xl border border-[#D4DDD0] dark:border-slate-700 bg-[#F8FAF5] dark:bg-slate-800 text-sm text-[#1F2937] dark:text-slate-100"
              />

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                  className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl border cursor-pointer shrink-0 ${
                    listening
                      ? 'bg-[#D9622B] border-[#D9622B] text-white'
                      : 'border-[#D4DDD0] dark:border-slate-700 text-[#1F2937] dark:text-slate-200 hover:border-[#1B7F3B]'
                  }`}
                >
                  {listening ? (
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}

              <Button
                type="submit"
                variant="primary"
                disabled={streaming || !input.trim()}
                aria-label="Send message to Kasa"
                className="min-h-[48px] px-3.5 shrink-0"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
              </Button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
