import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { ChatTurn } from '../../shared/wire';
import type { Translate } from '../i18n';
import { BrandMark, Icon } from './Icon';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  error?: boolean;
}

export interface ComposerProps {
  t: Translate;
  onSend: (text: string, history: ChatTurn[]) => Promise<string>;
}

/**
 * Transient conversation UI. Sending delegates to the Host: the model interprets
 * the natural-language record and the returned snapshot refreshes the page.
 */
export function Composer({ t, onSend }: ComposerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = logRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length, sending]);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = Math.min(Math.max(element.scrollHeight, 36), 120) + 'px';
  }, [draft]);

  const submit = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const stamp = Date.now() + Math.random();
    const history: ChatTurn[] = messages
      .filter((message) => !message.error)
      .slice(-30)
      .map((message) => ({ role: message.role, text: message.text }));
    setMessages((previous) => [...previous, { id: 'user-' + stamp, role: 'user', text }]);
    setDraft('');
    setSending(true);
    try {
      const reply = await onSend(text, history);
      setMessages((previous) => [...previous, { id: 'assistant-' + stamp, role: 'assistant', text: reply }]);
    } catch (error) {
      const detail = error instanceof Error ? error.message : '';
      setMessages((previous) => [
        ...previous,
        {
          id: 'assistant-' + stamp,
          role: 'assistant',
          text: detail ? `${t('composer.error')} ${detail}` : t('composer.error'),
          error: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      if (!sending) void submit();
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  return (
    <footer className="bruce-footer">
      <div className="bruce-footer-inner">
        {messages.length > 0 || sending ? (
          <section className="bruce-chat" aria-label={t('composer.logTitle')}>
            <div className="bruce-chat-head">
              <span>{t('composer.logTitle')}</span>
              <button
                type="button"
                className="bruce-chat-clear"
                onClick={() => setMessages([])}
                disabled={sending}
              >
                {t('composer.clear')}
              </button>
            </div>
            <div className="bruce-chat-log" ref={logRef} aria-live="polite" aria-busy={sending}>
              {messages.map((message) =>
                message.role === 'user' ? (
                  <div key={message.id} className="bruce-msg bruce-msg-user">
                    <div className="bruce-bubble bruce-bubble-user">{message.text}</div>
                  </div>
                ) : (
                  <div key={message.id} className="bruce-msg bruce-msg-assistant">
                    <div className="bruce-msg-avatar">
                      <BrandMark size={20} />
                    </div>
                    <div className="bruce-msg-column">
                      <div className="bruce-msg-meta">
                        <span>{t('composer.assistant')}</span>
                      </div>
                      <div
                        className={
                          'bruce-bubble bruce-bubble-assistant' + (message.error ? ' bruce-bubble-error' : '')
                        }
                      >
                        {message.text}
                      </div>
                    </div>
                  </div>
                ),
              )}
              {sending ? (
                <div className="bruce-msg bruce-msg-assistant">
                  <div className="bruce-msg-avatar">
                    <BrandMark size={20} />
                  </div>
                  <div className="bruce-msg-column">
                    <div className="bruce-msg-meta">
                      <span>{t('composer.assistant')}</span>
                    </div>
                    <div className="bruce-bubble bruce-bubble-assistant" role="status">
                      {t('composer.thinking')}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </section>
        ) : null}
        <form className="bruce-composer" onSubmit={onSubmit} aria-busy={sending}>
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t('composer.placeholder')}
            aria-label={t('composer.inputLabel')}
          />
          <button
            type="submit"
            className="bruce-send"
            disabled={draft.trim().length === 0 || sending}
            aria-label={t('composer.sendLabel')}
          >
            {t('composer.send')}
            <Icon name="arrow-up" size={15} />
          </button>
        </form>
        <div className="bruce-composer-hint">
          <span>{t('composer.hint')}</span>
          <span>{t('header.localData')}</span>
        </div>
      </div>
    </footer>
  );
}
