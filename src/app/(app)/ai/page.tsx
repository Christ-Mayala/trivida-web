'use client';

import { syncPrivacy } from '@/lib/webPrivacy';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUp,
  BarChart3,
  History,
  MessageSquarePlus,
  PiggyBank,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useData } from '@/context/DataProvider';
import { Modal, PageHeader } from '@/components/ui';
import { getSettings } from '@/lib/settings';
import { monthlyScenario, projectSavings } from '@/lib/intelConsultation';
import { storage } from '@/lib/storage';
import {
  AI_DRAFT_KEY,
  AI_SUGGESTIONS,
  type AiSuggestionIcon,
} from '@/lib/aiSuggestions';
import {
  describeIntelAction,
  isIntelWriteRequest,
  parseIntelIntent,
  type IntelIntent,
} from '@/lib/intelActions';
import { useIntelActions, type ExecuteResult } from '@/lib/useIntelActions';
import {
  buildFinanceSummary,
  deleteAllThreadsRemote,
  deleteThreadRemote,
  errorToUserMessage,
  hydrateThreads,
  loadLocalThreads,
  pushThreadRemote,
  requestChatReply,
  saveLocalThreads,
  type ChatMessage,
  type ChatThread,
} from '@/lib/ai';

const SUGGESTION_ICONS: Record<AiSuggestionIcon, React.ComponentType<{ size?: number }>> = {
  chart: BarChart3,
  piggy: PiggyBank,
  target: Target,
  alert: TriangleAlert,
  receipt: ReceiptText,
};

// ─── Rendu Markdown léger (mêmes règles que MarkdownText du mobile) ────────
function inline(value: string, keyPrefix: string) {
  return value
    .split(/(\*\*.+?\*\*|\*.+?\*|`.+?`)/g)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
      if (part.startsWith('*') && part.endsWith('*')) return <em key={key}>{part.slice(1, -1)}</em>;
      if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
      return <React.Fragment key={key}>{part}</React.Fragment>;
    });
}

function MarkdownText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const cells = (line: string) =>
    line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
  const blocks: React.ReactNode[] = [];

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      if (blocks.length) blocks.push(<div key={`gap-${index}`} className="ai-gap" />);
      continue;
    }
    if (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[index + 1])) {
      const headers = cells(line);
      index += 2;
      let rowIndex = 0;
      while (index < lines.length && lines[index].includes('|')) {
        const values = cells(lines[index]);
        const readable = values
          .map((value, cellIndex) => (headers[cellIndex] ? `${headers[cellIndex]} : ${value}` : value))
          .filter(Boolean)
          .join('  •  ');
        if (readable) {
          blocks.push(
            <div key={`table-${index}`} className="ai-table-row">
              {inline(readable, `table-${rowIndex}`)}
            </div>,
          );
        }
        index += 1;
        rowIndex += 1;
      }
      index -= 1;
      continue;
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(
        <div key={`heading-${index}`} className={`ai-h${level}`}>
          {inline(heading[2], `heading-${index}`)}
        </div>,
      );
      continue;
    }
    const bullet = line.match(/^(?:[-*+]\s+|\d+[.)]\s+)(.+)$/);
    if (bullet) {
      blocks.push(
        <div key={`list-${index}`} className="ai-bullet">
          <span>•</span>
          <span>{inline(bullet[1], `list-${index}`)}</span>
        </div>,
      );
      continue;
    }
    blocks.push(
      <div key={`para-${index}`} className="ai-paragraph">
        {inline(line, `para-${index}`)}
      </div>,
    );
  }
  return <>{blocks}</>;
}

const timeLabel = (id: string) => {
  const date = /^\d+$/.test(String(id)) ? new Date(Number(id)) : new Date(id);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

interface StoredMessage extends ChatMessage {
  isError?: boolean;
}

function executeResultText(result: ExecuteResult): { text: string; isError: boolean } {
  if (result.status === 'executed' || result.status === 'idempotent') {
    return { text: result.summary, isError: false };
  }
  if (result.status === 'permission_denied') {
    return { text: 'L’autorisation a changé. Rien n’a été enregistré. Renvoie la demande pour la confirmer.', isError: true };
  }
  if (result.status === 'confirmation_required') {
    return { text: 'Confirmation requise. Rien n’a été changé.', isError: true };
  }
  return { text: result.message, isError: true };
}

export default function AiPage() {
  const { isAuthenticated, isGuest } = useAuth();
  const { collections, ready } = useData();
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [currentThreadId, setCurrentThreadId] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [contextEnabled, setContextEnabled] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ intent: Extract<IntelIntent, { status: 'action' }>; userText: string; messageId: string; askOnce: boolean; currency: string } | null>(null);
  const [banner, setBanner] = useState('');
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const sendingRef = useRef(false);
  const loadedRef = useRef(false);
  const { execute } = useIntelActions();

  // Les anciens navigateurs ne savent pas adapter une zone de texte à son contenu.
  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el || CSS.supports('field-sizing', 'content')) return;
    const resize = () => {
      const scroll = el.scrollTop;
      el.style.height = 'auto';
      el.style.height = el.scrollHeight + 'px';
      el.scrollTop = el.selectionEnd === el.value.length ? el.scrollHeight : scroll;
    };
    resize();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return;
      width = el.clientWidth;
      resize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [inputText]);

  useEffect(() => {
    const update = () => setContextEnabled(getSettings().aiFinancialContextEnabled === true);
    update();
    window.addEventListener('storage', update);
    window.addEventListener('trivida-privacy', update);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener('trivida-privacy', update);
    };
  }, []);

  // Brouillon transmis depuis les raccourcis du tableau de bord : pré-remplit la question.
  useEffect(() => {
    if (isGuest) return;
    const draft = storage.get(AI_DRAFT_KEY);
    if (!draft) return;
    storage.remove(AI_DRAFT_KEY);
    setInputText(draft);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [isGuest]);

  // Chargement initial : historique local + distant (GET /ai/conversations)
  useEffect(() => {
    if (isGuest || loadedRef.current) return;
    loadedRef.current = true;
    let active = true;
    (async () => {
      const local = loadLocalThreads();
      if (!active) return;
      if (local.length) {
        setThreads(local);
        setCurrentThreadId(local[0].id);
        setMessages(local[0].messages as StoredMessage[]);
      } else {
        const id = String(Date.now());
        const fresh: ChatThread = { id, title: 'Nouveau Chat', messages: [], date: new Date().toISOString() };
        setThreads([fresh]);
        setCurrentThreadId(id);
        saveLocalThreads([fresh]);
      }
      const merged = await hydrateThreads(isAuthenticated);
      if (!active || !merged.length) return;
      setThreads(merged);
      const current = merged.find((t) => t.id === currentThreadId) || merged[0];
      setCurrentThreadId(current.id);
      setMessages(current.messages as StoredMessage[]);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isGuest]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => {
      const el = messagesRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  useEffect(() => {
    // Ne pas faire défiler l'écran d'accueil vide : seules les conversations défilent.
    if (messages.length === 0 && !sending) return;
    scrollToEnd();
  }, [messages, sending, scrollToEnd]);

  const persistThread = useCallback(
    (turnMessages: StoredMessage[], userText: string) => {
      const now = new Date().toISOString();
      let updated: ChatThread | null = null;
      setThreads((prev) => {
        const index = prev.findIndex((t) => String(t.id) === String(currentThreadId));
        if (index >= 0) {
          const old = prev[index];
          updated = {
            ...old,
            messages: turnMessages,
            date: now,
            title: old.title === 'Nouveau Chat' ? `${userText.substring(0, 30)}...` : old.title,
          };
          const next = prev.map((item, i) => (i === index ? updated! : item));
          saveLocalThreads(next);
          return next;
        }
        updated = { id: currentThreadId, title: `${userText.substring(0, 30)}...`, messages: turnMessages, date: now };
        const next = [updated, ...prev];
        saveLocalThreads(next);
        return next;
      });
      if (isAuthenticated) pushThreadRemote(updated);
    },
    [currentThreadId, isAuthenticated],
  );

  const handleSend = async (overrideText?: string) => {
    const userText = (overrideText ?? inputText).trim();
    if (!userText || sendingRef.current || isGuest || pendingAction) return;
    sendingRef.current = true;
    setSending(true);
    setBanner('');
    const userMessage: StoredMessage = { id: String(Date.now()), text: userText, isBot: false };
    const turn = [...messages, userMessage];
    setMessages(turn);
    setInputText('');

    let botText: string;
    let isError = false;
    if (!(await syncPrivacy())) {
      setBanner('Autorisations non vérifiées. Réessayez une fois la connexion rétablie.');
      setMessages(messages);
      setInputText(userText);
      sendingRef.current = false;
      setSending(false);
      return;
    }
    const settings = getSettings();
    const currency = storage.get('currency') || 'XAF';
    const monthly = monthlyScenario(userText, currency);
    const intent = isIntelWriteRequest(userText) ? parseIntelIntent(userText, collections) : null;
    if (monthly && ready) {
      const goals = settings.aiFinancialContextEnabled === true ? collections.savings_goal : [];
      botText = projectSavings(userText, monthly, goals, currency);
    } else if (intent && intent.status !== 'not_action') {
      if (intent.status !== 'action') {
        botText = intent.status === 'clarification'
          ? intent.question || 'Précise ta demande pour que je puisse agir.'
          : 'Je ne peux pas traiter cette demande comme une action. Rien n’a été changé.';
        isError = true;
      } else if (intent.category === 'simple' && settings.intelSimpleActionsEnabled === true) {
        const result = await execute({
          action: intent.action,
          payload: intent.payload || {},
          confirmed: false,
          allowDirectSimpleAction: true,
          idempotencyKey: `ai-${currentThreadId}-${userMessage.id}`,
        });
        const executed = executeResultText(result);
        botText = executed.text;
        isError = executed.isError;
      } else {
        setPendingAction({
          intent, userText, messageId: userMessage.id, currency,
          askOnce: intent.category === 'sensitive' && settings.intelSensitiveActionsEnabled !== true,
        });
        sendingRef.current = false;
        setSending(false);
        return;
      }
    } else if (!ready) {
      botText = "Les données locales ne sont pas encore chargées. Réessayez dans un instant.";
      isError = true;
    } else {
      try {
        const summary = buildFinanceSummary(collections);
        botText = await requestChatReply(turn, summary);
      } catch (error) {
        botText = errorToUserMessage(error);
        isError = true;
      }
    }

    const botMessage: StoredMessage = { id: String(Date.now() + 1), text: botText, isBot: true, isError };
    const finalMessages = [...turn, botMessage];
    setMessages(finalMessages);
    persistThread(finalMessages, userText);
    sendingRef.current = false;
    setSending(false);
    inputRef.current?.focus();
  };

  const confirmPendingAction = async () => {
    if (!pendingAction || sendingRef.current) return;
    const { intent, userText, messageId, askOnce } = pendingAction;
    const idempotencyKey = `ai-${currentThreadId}-${messageId}`;
    setPendingAction(null);
    sendingRef.current = true;
    setSending(true);
    const result = await execute({
      action: intent.action,
      payload: intent.payload || {},
      confirmed: true,
      allowDirectSimpleAction: false,
      idempotencyKey,
      authorizedOnceFor: askOnce ? idempotencyKey : undefined,
    });
    const executed = executeResultText(result);
    const botMessage: StoredMessage = {
      id: String(Date.now() + 1),
      text: executed.text,
      isBot: true,
      isError: executed.isError,
    };
    const next = [...messages, botMessage];
    setMessages(next);
    persistThread(next, userText);
    sendingRef.current = false;
    setSending(false);
  };

  const cancelPendingAction = () => {
    if (!pendingAction || sendingRef.current) return;
    const { userText } = pendingAction;
    setPendingAction(null);
    const botMessage: StoredMessage = {
      id: String(Date.now() + 1),
      text: 'Action annulée. Rien n’a été changé.',
      isBot: true,
    };
    const next = [...messages, botMessage];
    setMessages(next);
    persistThread(next, userText);
  };

  const startNewChat = () => {
    const id = String(Date.now());
    const fresh: ChatThread = { id, title: 'Nouveau Chat', messages: [], date: new Date().toISOString() };
    const next = [fresh, ...threads];
    setThreads(next);
    setCurrentThreadId(id);
    setMessages([]);
    saveLocalThreads(next);
    setHistoryOpen(false);
    setBanner('Nouvelle conversation.');
  };

  const switchThread = (threadId: string) => {
    const thread = threads.find((t) => t.id === threadId);
    if (!thread) return;
    setCurrentThreadId(threadId);
    setMessages(thread.messages as StoredMessage[]);
    setHistoryOpen(false);
  };

  const deleteThread = (threadId: string) => {
    const next = threads.filter((t) => t.id !== threadId);
    setThreads(next);
    saveLocalThreads(next);
    if (isAuthenticated) deleteThreadRemote(threadId);
    if (currentThreadId === threadId) {
      if (next.length) {
        setCurrentThreadId(next[0].id);
        setMessages(next[0].messages as StoredMessage[]);
      } else {
        const id = String(Date.now());
        const fresh: ChatThread = { id, title: 'Nouveau Chat', messages: [], date: new Date().toISOString() };
        setThreads([fresh]);
        setCurrentThreadId(id);
        setMessages([]);
        saveLocalThreads([fresh]);
      }
    }
  };

  const clearAll = () => {
    const id = String(Date.now());
    const fresh: ChatThread = { id, title: 'Nouveau Chat', messages: [], date: new Date().toISOString() };
    setThreads([fresh]);
    setCurrentThreadId(id);
    setMessages([]);
    saveLocalThreads([fresh]);
    if (isAuthenticated) deleteAllThreadsRemote();
    setConfirmClear(false);
    setHistoryOpen(false);
  };

  const isEmpty = messages.length === 0;
  const contextNoticeVisible = !isGuest && !contextEnabled;

  const isBusy = sending || Boolean(pendingAction);

  if (isGuest) {
    return (
      <div className="stack ai-page ai-page--guest">
        <PageHeader title="Assistant" subtitle="Questions sur tes finances, à partir de tes données" />
        <div className="card ai-guest-card">
          <div className="ai-guest-icon"><Sparkles size={22} /></div>
          <strong>L’assistant n’est pas disponible en mode invité.</strong>
          <p className="muted small">
            Créez un compte gratuit pour poser des questions sur vos dépenses, votre budget et vos objectifs.
            Aucune réponse n’est simulée sans compte.
          </p>
          <div className="row wrap">
            <Link href="/register" className="btn">Créer un compte</Link>
            <Link href="/login" className="btn btn-outline">Se connecter</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ai-page">
      <div className="ai-head">
        <div className="ai-head-left">
          <div className="ai-avatar">
            <Sparkles size={20} />
            <span className="ai-avatar-dot" aria-hidden="true" />
          </div>
          <div>
            <h1 className="page-title">Assistant</h1>
            <p className="page-subtitle">Questions sur tes finances, à partir de tes données</p>
          </div>
        </div>
        <div className="row ai-head-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setHistoryOpen(true)}
            aria-label="Ouvrir l’historique des conversations"
          >
            <History size={15} /> <span className="ai-action-label">Historique</span>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={startNewChat}
            aria-label="Nouvelle conversation"
          >
            <MessageSquarePlus size={15} /> <span className="ai-action-label">Nouvelle conversation</span>
          </button>
        </div>
      </div>

      {banner && (
        <div className="ai-banner" role="status">
          <span>{banner}</span>
          <button type="button" className="icon-btn" aria-label="Fermer le message" onClick={() => setBanner('')}>
            <X size={14} />
          </button>
        </div>
      )}

      <div ref={messagesRef} className="ai-messages" role="log" aria-live="polite" aria-label="Conversation">
        <div className={`ai-stream ${isEmpty ? 'ai-stream--empty' : ''}`}>
          {isEmpty ? (
            <div className="ai-empty">
              <div className="ai-empty-icon"><Sparkles size={26} /></div>
              <strong className="ai-empty-title">Comment puis-je t’aider ?</strong>
              <p className="muted ai-empty-text">
                Posez une question sur vos dépenses, votre budget ou vos objectifs.
              </p>
              <div className="ai-suggestion-grid">
                {AI_SUGGESTIONS.map((suggestion, index) => {
                  const Icon = SUGGESTION_ICONS[suggestion.icon];
                  return (
                    <button
                      key={suggestion.id}
                      type="button"
                      className="ai-suggestion-card"
                      style={{ animationDelay: `${index * 55}ms` }}
                      onClick={() => void handleSend(suggestion.question)}
                      disabled={isBusy}
                    >
                      <span className="ai-suggestion-icon"><Icon size={17} /></span>
                      <span className="ai-suggestion-text">
                        <strong>{suggestion.label}</strong>
                        <span>{suggestion.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`ai-msg ${msg.isBot ? 'bot' : 'user'} ${msg.isError ? 'error' : ''}`}>
                {msg.isBot && (
                  <span className="ai-msg-avatar" aria-hidden="true">
                    <Sparkles size={15} />
                  </span>
                )}
                <div className="ai-msg-content">
                  <div className="ai-bubble">
                    {msg.isBot ? <MarkdownText text={msg.text} /> : msg.text}
                  </div>
                  <div className="ai-time">{timeLabel(msg.id)}</div>
                </div>
              </div>
            ))
          )}
          {sending && (
            <>
              <div className="ai-msg bot ai-loading">
                <span className="ai-msg-avatar" aria-hidden="true">
                  <Sparkles size={15} />
                </span>
                <div className="ai-msg-content">
                  <div className="ai-bubble">
                    <span className="ai-dot" /><span className="ai-dot" /><span className="ai-dot" />
                  </div>
                </div>
              </div>
              <div className="ai-msg bot ai-temp" style={{ display: 'none' }} />
            </>
          )}
        </div>
      </div>

      <div className="ai-composer">
        <div className="ai-composer-inner">
          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
          >
            <textarea
              ref={inputRef}
              className="ai-input"
              rows={1}
              placeholder="Écris ta question…"
              value={inputText}
              aria-label="Message à envoyer à l’assistant"
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              disabled={isBusy}
            />
            <button
              type="submit"
              className="btn ai-send"
              aria-label="Envoyer le message"
              disabled={isBusy || !inputText.trim()}
            >
              <ArrowUp size={19} strokeWidth={2.4} />
              <span className="ai-send-label">Envoyer</span>
            </button>
          </form>
          <p className="ai-footnote">
            <ShieldCheck size={12} aria-hidden="true" />
            <span>
              {contextEnabled
                ? 'Résumé financier partagé avec l’assistant'
                : contextNoticeVisible
                  ? 'Résumé financier non partagé'
                  : 'Données protégées'}
            </span>
            <span className="ai-footnote-dot" aria-hidden="true">·</span>
            <Link href="/settings">Confidentialité</Link>
            <span className="ai-footnote-extra">
              <span className="ai-footnote-dot" aria-hidden="true">·</span> Entrée pour envoyer, Maj + Entrée pour une nouvelle ligne
            </span>
          </p>
        </div>
      </div>

      <Modal open={Boolean(pendingAction)} onClose={cancelPendingAction} title="Confirmer l’action Intel">
        {pendingAction && (
          <>
            <p style={{ whiteSpace: 'pre-wrap' }}>
              {describeIntelAction(pendingAction.intent.action, pendingAction.intent.payload || {}, pendingAction.currency)}
            </p>
            <p className="small muted">
              {pendingAction.askOnce
                ? 'Si tu confirmes, Intel effectuera uniquement cette opération. Ton réglage restera désactivé.'
                : 'Vérifie les détails avant de confirmer.'}
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-outline" onClick={cancelPendingAction}>Annuler</button>
              <button type="button" className="btn" onClick={() => void confirmPendingAction()}>
                {pendingAction.askOnce ? 'Autoriser une fois' : 'Confirmer'}
              </button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Conversations passées">
        <div className="ai-thread-list">
          {threads.length === 0 && <div className="ai-empty small muted">Aucun historique</div>}
          {threads.map((thread) => (
            <div key={thread.id} className={`ai-thread ${thread.id === currentThreadId ? 'active' : ''}`}>
              <button type="button" className="ai-thread-main" onClick={() => switchThread(thread.id)}>
                <strong className="ellipsis">{thread.title || 'Conversation'}</strong>
                <span className="small muted">
                  {new Date(thread.date).toLocaleDateString('fr-FR')} · {thread.messages.length} message{thread.messages.length > 1 ? 's' : ''}
                </span>
              </button>
              <button type="button" className="icon-btn ai-thread-del" aria-label={`Supprimer ${thread.title || 'la conversation'}`} onClick={() => deleteThread(thread.id)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <div className="row-between" style={{ marginTop: 16, gap: 10 }}>
          <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmClear(true)} disabled={threads.length === 0}>
            <Trash2 size={14} /> Tout effacer
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setHistoryOpen(false)}>Fermer</button>
        </div>
      </Modal>

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title="Tout effacer">
        <p className="muted" style={{ marginBottom: 14 }}>
          Voulez-vous vraiment supprimer tout votre historique de conversation ? Cette action est irréversible.
        </p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={() => setConfirmClear(false)}>Annuler</button>
          <button type="button" className="btn btn-danger" onClick={clearAll}>Tout supprimer</button>
        </div>
      </Modal>
    </div>
  );
}
