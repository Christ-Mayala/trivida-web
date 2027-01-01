'use client';

import IntelImport from '@/components/IntelImport';
import IntelMic from '@/components/IntelMic';
import IntelBatchReview from '@/components/IntelBatchReview';
import { correctionIntent, followUp, protectedChat, purchaseContext, isPurchaseRetry, draftTurn, draftQuestion, conversationRows, monthAnswer, readModelTurn, routeTurn, natural, paymentRow, caution, resolveGoals, extractList, wantsList, type DraftRow } from '@/lib/intelBatch.mjs';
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
  extractPurchases,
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
  const [dictating,setDictating]=useState(false);
  const [privateTurns,setPrivateTurns]=useState([] as {text:string;isBot:boolean}[]);
  const [listMode,setListMode]=useState('standard');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [contextEnabled, setContextEnabled] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ chat?:boolean; hint?:string; privateDraft?:boolean; intent: Extract<IntelIntent, { status: 'action' }>; userText: string; messageId: string; askOnce: boolean; currency: string; session:string|null; thread:string } | null>(null);
  const [banner, setBanner] = useState('');
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const sendingRef = useRef(false);
  const { execute, latestBatch, undoIntent } = useIntelActions();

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
    if (isGuest || !isAuthenticated) return;
    let active = true;
    (async () => {
      const local = loadLocalThreads().filter(t => t.messages.length > 0);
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
        // Le fil vide reste provisoire tant que le compte se recharge.
      }
      const merged = await hydrateThreads(isAuthenticated);
      if (!active) return;
      if (!merged.length) {
        if (local.length) {
          setThreads([]);
          setMessages([]);
          setCurrentThreadId(String(Date.now()));
        }
        return;
      }
      setThreads(merged);
      const current = merged.find(t => t.messages.length > 0) || merged[0];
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
      // Construire la version à envoyer avant la mise à jour React, qui peut être différée.
      const previous = threads.find(t => t.id === currentThreadId);
      const updated: ChatThread = {
        id: currentThreadId, date: now, messages: turnMessages,
        title: previous?.title && previous.title !== 'Nouveau Chat'
          ? previous.title : userText.substring(0, 30) + '...',
      };
      const next = [updated, ...threads.filter(t => t.id !== currentThreadId)];
      saveLocalThreads(next);
      setThreads(next);
      if (isAuthenticated) pushThreadRemote(updated);
    },
    [currentThreadId, isAuthenticated, threads],
  );

  const handleSend = async (overrideText?: string, imported?:DraftRow[]) => {
    let userText = (overrideText ?? inputText).trim();
    if (dictating || !userText || sendingRef.current || isGuest || !ready) return;
    if(listMode==='protected' && !pendingAction) {
      const turns=[...privateTurns,{text:userText,isBot:false}];
      setSending(true); sendingRef.current=true;setInputText('');setBanner('');
      try{
        const response=await protectedChat(turns,extractPurchases);
        setPrivateTurns([...turns,{text:response,isBot:true}].slice(-8));
      }catch{setBanner('Précise la question sans coordonnées ou réessaie plus tard.');setInputText(userText);}
      finally{sendingRef.current=false;setSending(false);}
      return;
    }
    if(pendingAction){
      if(!pendingAction.chat) return;
      if(pendingAction.thread!==currentThreadId || pendingAction.session!==storage.get('session_id')){setPendingAction(null);return;}
      const next=draftTurn(pendingAction.intent.payload?.rows as DraftRow[],userText,collections.transaction,pendingAction.currency);
      setInputText('');
      if(next.cancel){if(!pendingAction.privateDraft)setMessages(messages.slice(0,-1));setPendingAction(null);return;}
      setPendingAction({...pendingAction,chat:!next.review,hint:next.error,intent:{...pendingAction.intent,payload:{rows:next.rows}}});
      return;
    }
    const readOnly=['read','simulation','advice','discussion'].includes(routeTurn(userText));
    if(!readOnly && !imported && !userText.includes('?') && /momo|mobile money|airtel money|orange money|m-pesa/i.test(userText)){
      try {
        const payment=paymentRow(userText);
        if(!payment) throw Error('Indique le motif et le montant payé.');
        imported=[payment];
        userText='Justificatif · motif à préciser';
      } catch(e){setBanner(e instanceof Error?e.message:'Paiement à préciser');return;}
    }
    if(!imported && !readOnly && listMode!=='local' && isPurchaseRetry(userText)){
      const source=purchaseContext(userText,messages);
      if(!source){setBanner('Quels achats veux-tu enregistrer ? Précise leurs montants.');return;}
      userText=source;
    }
    const prepared=imported?null:conversationRows(userText);
    const purchases=!readOnly && (prepared || wantsList(natural(userText)) || wantsList(userText));
    if (!readOnly && !prepared && caution(userText)) { setBanner(caution(userText)); return; }
    sendingRef.current = true;
    setSending(true);
    setBanner('');
    const userMessage: StoredMessage = { id: String(Date.now()), text: userText, isBot: false };
    const session = storage.get('session_id');
    const privateDraft=!!imported || listMode==='local';
    if(privateDraft && !imported && (!purchases || followUp(userText))){
      setBanner('Indique les achats avec leurs prix ou sélectionne le chat standard pour poser une question.');
      sendingRef.current=false;setSending(false);return;
    }
    const turn = [...messages, userMessage];
    if(!privateDraft) setMessages(turn);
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
    const follow = readOnly?null:followUp(userText);
    const intent: IntelIntent | null = follow === 'correct' ? correctionIntent(userText,latestBatch(currentThreadId))
      : follow === 'undo' ? undoIntent(currentThreadId,/liste|saisie/i.test(userText))
      : !readOnly && isIntelWriteRequest(userText) ? parseIntelIntent(userText, collections) : null;
    if (imported || (ready && !follow && purchases)) {
      try {
        if (userText.length > 3000 || /\b(objectifs?|dettes?|budgets?|rappels?)\b|rembours|prêt(?![ée])|échéance/i.test(userText)) {
          throw Error('Sépare les achats en listes de 40 opérations maximum, sans demande de budget, de dette, de rappel ou d’objectif.');
        }
        const rows = resolveGoals(imported || prepared || await extractList(userText,currency,listMode,extractPurchases),collections.savings_goal);
        if (rows.length > 40) throw Error('Divise le récit en listes de 40 opérations au maximum.');
        setPendingAction({
          chat:!imported && rows.some(r=>!r.amount||!r.description||r.unresolved),privateDraft,intent:{status:'action',category:'sensitive',action:'create_transaction_batch',payload:{rows}},
          userText, messageId:userMessage.id, currency, session, thread:currentThreadId, askOnce:settings.intelSensitiveActionsEnabled !== true,
        });
        sendingRef.current=false;
        setSending(false);
        return;
      } catch (error) {
        botText = error instanceof Error && /^(Sépare|Divise|Précise)/.test(error.message) ? error.message :
          'Je n’ai pas pu préparer cette liste. Essaie « Riz 15000, taxi 1500 ». Rien n’a été enregistré.';
        if(privateDraft) {setBanner(botText);setInputText(imported?'':userText);sendingRef.current=false;setSending(false);return;}
        isError=true;
        setInputText(userText);
      }
    } else if (readOnly && monthAnswer(userText,collections.transaction,currency)) {
      botText=monthAnswer(userText,collections.transaction,currency)!;
    } else if (monthly && ready) {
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
          intent, userText, messageId: userMessage.id, currency, session, thread:currentThreadId,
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
        const proposal=readModelTurn(userText,await requestChatReply(turn, summary));
        if(proposal.rows){
          setPendingAction({chat:false,privateDraft:false,intent:{status:'action',category:'sensitive',action:'create_transaction_batch',payload:{rows:proposal.rows}},
            userText,messageId:userMessage.id,currency,session,thread:currentThreadId,askOnce:settings.intelSensitiveActionsEnabled!==true});
          sendingRef.current=false;setSending(false);return;
        }
        botText=proposal.answer;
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

  const confirmPendingAction = async (selection?: {rows:DraftRow[]; currency:string; acceptDuplicates:boolean}) => {
    if (!pendingAction || sendingRef.current) return;
    if (pendingAction.session !== storage.get('session_id') || pendingAction.thread !== currentThreadId) {
      setBanner('La session ou la conversation a changé. Renvoie ta demande.');
      setPendingAction(null);
      return;
    }
    const { intent, userText, messageId, askOnce } = pendingAction;
    const idempotencyKey = `ai-${currentThreadId}-${messageId}`;
    setPendingAction(null);
    sendingRef.current = true;
    setSending(true);
    const result = await execute({
      action: intent.action,
      payload: selection || intent.payload || {},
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
    if(pendingAction.privateDraft) {setBanner(executed.text);sendingRef.current=false;setSending(false);return;}
    const next = [...messages, botMessage];
    setMessages(next);
    persistThread(next, userText);
    sendingRef.current = false;
    setSending(false);
  };

  const cancelPendingAction = () => {
    if (!pendingAction || sendingRef.current) return;
    const { userText } = pendingAction;
    if (pendingAction.intent.action === 'create_transaction_batch') {
      setInputText(userText.startsWith('Justificatif ·')?'':userText);
      if(!pendingAction.privateDraft) setMessages(messages.slice(0,-1));
      setPendingAction(null);
      return;
    }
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
    if (isAuthenticated) void deleteThreadRemote(threadId);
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
        // Le fil vide reste provisoire tant que le compte se recharge.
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

  useEffect(()=>{setPrivateTurns([]);setPendingAction(old=>old && old.thread!==currentThreadId ? null : old);},[currentThreadId]);
  const isBusy = dictating || sending || Boolean(pendingAction && !pendingAction.chat);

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
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',fontSize:13,padding:'5px 10px'}}>
            <select disabled={isBusy||!!pendingAction} aria-label="Confidentialité" value={listMode} onChange={e=>{
              if(e.target.value!=='exact'||window.confirm('Autoriser l’envoi du récit complet avec les prix au modèle pour les listes complexes ?'))setListMode(e.target.value);
            }}>
              <option value="protected">Chat protégé</option>
              <option value="local">Listes · Local sans IA distante</option>
              <option value="standard">Listes · Standard</option>
              <option value="exact">Listes · Prix exacts</option>
            </select>
            <IntelImport local={listMode==='local'||listMode==='protected'} warn={setBanner} disabled={listMode==='protected'||isBusy||!!pendingAction||isGuest||!!inputText||!ready} open={rows=>void handleSend('Justificatif · vérifie les articles et la date',rows)}/>
          </div>
          {listMode==='protected' && <div style={{maxHeight:200,overflow:'auto',padding:8}} role="status">
            <strong>Questions masquées · sans action ni sauvegarde</strong>
            {privateTurns.slice(-2).map((t,i)=><p key={i} style={{whiteSpace:'pre-line'}}>{t.text}</p>)}
          </div>}
          {pendingAction?.chat && pendingAction.thread===currentThreadId && <div role="status" style={{padding:10}}>
            <strong>{pendingAction.hint||draftQuestion(pendingAction.intent.payload?.rows as DraftRow[])}</strong>
            <div style={{maxHeight:60,overflow:'auto'}}>{(pendingAction.intent.payload?.rows as DraftRow[]).map(r=>r.description+' '+(r.amount||'?')).join(' · ')}</div>
            <button className="btn btn-outline" onClick={cancelPendingAction}>Abandonner</button>
            <button className="btn" onClick={()=>setPendingAction({...pendingAction,chat:false})}>Vérifier les lignes</button>
          </div>}
          {dictating && <div role="status" style={{fontSize:13,padding:6}}>Je t’écoute… Clique sur le carré pour terminer.</div>}
          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
          >
            {listMode!=='local' && listMode!=='protected' && <IntelMic key={currentThreadId} disabled={isBusy} warn={setBanner} value={inputText} update={setInputText} onListening={setDictating}/> }
            <textarea
              ref={inputRef}
              className="ai-input"
              rows={1}
              placeholder="Question ou achats, par exemple riz 15000, taxi 1500…"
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
              {listMode==='protected'?'Seul le texte filtré est envoyé.':listMode==='local'?'Listes sans envoi à l’IA. Les opérations confirmées sont synchronisées.':listMode==='exact'?'Récit exact autorisé pour cette session.':contextEnabled
                ? 'Résumé partagé. Les messages du chat peuvent être transmis.'
                : contextNoticeVisible
                  ? 'Résumé privé. Les messages du chat peuvent être transmis.'
                  : 'Les messages du chat peuvent être transmis.'}
            </span>
            <span className="ai-footnote-dot" aria-hidden="true">·</span>
            <Link href="/settings">Confidentialité</Link>
            <span className="ai-footnote-extra">
              <span className="ai-footnote-dot" aria-hidden="true">·</span> Entrée pour envoyer, Maj + Entrée pour une nouvelle ligne
            </span>
          </p>
        </div>
      </div>

      <Modal open={Boolean(pendingAction && !pendingAction.chat)} onClose={cancelPendingAction} title={pendingAction?.intent.action === 'create_transaction_batch' ? 'Vérifie tes opérations' : 'Confirmer l’action Intel'}>
        {pendingAction?.intent.action === 'create_transaction_batch' ? (
          <IntelBatchReview resume={rows=>setPendingAction({...pendingAction,chat:true,hint:undefined,intent:{...pendingAction.intent,payload:{rows}}})} initial={pendingAction.intent.payload?.rows as DraftRow[]} text={pendingAction.userText}
            history={collections.transaction} currency={pendingAction.currency} askOnce={pendingAction.askOnce}
            cancel={cancelPendingAction} confirm={selection=>void confirmPendingAction(selection)}/>
        ) : pendingAction && (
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
