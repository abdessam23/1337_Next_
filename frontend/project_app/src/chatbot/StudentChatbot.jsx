import { isStudentDemo } from "../lib/studentDemo";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "../i18n/Locale";
import { answerQuestion, linkLabels, pageTopics, topics } from "./guide";
import { api } from "../lib/api";
import s from "./StudentChatbot.module.css";

export default function StudentChatbot({ page, signedIn }) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  const sending = useRef(false);
  const input = useRef(null);
  const launcher = useRef(null);
  const log = useRef(null);
  const nextId = useRef(0);
  const currentTopic = pageTopics[page] || "help";

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => { if (open && log.current) log.current.scrollTop = log.current.scrollHeight; }, [open, messages]);

  useEffect(() => () => { generation.current++; }, []);

  function close() { setOpen(false); launcher.current?.focus(); }
  async function ask(question, selectedTopic) {
    if (!question.trim() || sending.current) return;
    const topic = selectedTopic || answerQuestion(question, page, messages.at(-1)?.topic);
    const id = nextId.current++;
    const useAI = signedIn && !selectedTopic;
    const version = generation.current;
    setMessages((items) => [...items, { id, question: question.trim(), topic, translated: Boolean(selectedTopic), ai: useAI, loading: useAI }].slice(-30));
    setDraft("");
    input.current?.focus();
    if (!useAI) return;
    sending.current = true;
    setPending(true);
    try {
      const answer = await api.chat(question.trim(), locale);
      if (generation.current === version) setMessages(items => items.map(item => item.id === id ? { ...item, answer, loading: false } : item));
    } catch (error) {
      if (generation.current === version) setMessages(items => items.map(item => item.id === id ? {
        ...item, loading: false, error: error.status === 401 ? "Please sign in again." : "The AI assistant is unavailable. Try again or use the app guide below.",
      } : item));
    } finally {
      if (generation.current === version) { sending.current = false; setPending(false); }
    }
  }
  function links(topic) {
    return <div className={s.links}>{topics[topic].links.map((route) => <a key={route} href={`#${route}`}>
      {t(route === "login" && !signedIn ? "Sign in" : linkLabels[route])}<span aria-hidden="true"> ↗</span>
    </a>)}</div>;
  }
  return <div className={s.widget}>
    {open && <section id="student-guide" className={s.panel} role="region" aria-labelledby="student-guide-title" onKeyDown={(event) => {
      if (event.key === "Escape") { event.stopPropagation(); close(); }
    }}>
      <header className={s.header}>
        <span className={s.mark} aria-hidden="true">✦</span>
        <div><h2 id="student-guide-title">{t("Student guide")}</h2><p>{t("Your guide to 1337 next")}</p></div>
        <button type="button" onClick={close} aria-label={t("Close guide")}>×</button>
      </header>
      <div className={s.context}>{t("Here to help with: {page}", { page: t(linkLabels[page] || "Your account") })}</div>
      <div className={s.log} ref={log} role="log" aria-label={t("Guide conversation")} aria-live="polite" aria-relevant="additions">

        <div className={s.answer}><strong>{t("A little help along the way.")}</strong><p>{t(topics.help.text)}</p>{signedIn && !isStudentDemo && <p>{t("Questions are sent to Gemini with relevant community reviews. AI answers can be mistaken.")}</p>}</div>

        {messages.map((message) => <div key={message.id}>
          <p className={s.question} dir="auto"><span className={s.srOnly}>{t("You")}: </span>{message.translated ? t(message.question) : message.question}</p>
          <div className={s.answer}><span className={s.srOnly}>{t("Student guide")}: </span>{message.ai ? <>
              <p dir="auto">{message.loading ? t("Thinking...") : message.error ? t(message.error) : message.answer}</p>
              {message.error && <button type="button" disabled={pending} onClick={() => ask(message.question)}>{t("Try again")}</button>}
            </> : <p>{t(topics[message.topic].text)}</p>}
            {!signedIn && ["reviews", "profile"].includes(message.topic) && <p>{t("Sign in with a student account to use this feature.")}</p>}
            {!message.ai && links(message.topic)}
          </div>
        </div>)}
      </div>
      <div className={s.suggestions} aria-label={t("Suggested questions")}>
        <button type="button" disabled={pending} onClick={() => ask("What can I do here?", currentTopic)}>{t("What can I do here?")}</button>
        <button type="button" disabled={pending} onClick={() => ask("Find opportunities", "offers")}>{t("Find opportunities")}</button>
        <button type="button" disabled={pending} onClick={() => ask("Can I apply?", "applications")}>{t("Can I apply?")}</button>
      </div>
      <form className={s.composer} onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
        <label className={s.srOnly} htmlFor="student-guide-question">{t("Ask about the app")}</label>
        <input id="student-guide-question" ref={input} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t("Ask about the app")} maxLength={500} autoComplete="off" dir="auto" />
        <button type="submit" disabled={pending || !draft.trim()} aria-label={t("Send message")}><span aria-hidden="true">↑</span></button>
      </form>
      <footer className={s.footer}><span>{t(isStudentDemo ? "Demo assistant · fictional examples" : signedIn ? "AI answers · app guide shortcuts" : "Built-in guidance · no AI service")}</span><button type="button" disabled={!messages.length} onClick={() => { generation.current++; sending.current = false; setPending(false); setMessages([]); setDraft(""); input.current?.focus(); }}>{t("Clear chat")}</button></footer>
    </section>}
    <button ref={launcher} type="button" className={s.launcher} aria-expanded={open} aria-controls={open ? "student-guide" : undefined} onClick={() => open ? close() : setOpen(true)}>
      <span aria-hidden="true">✦</span> {t(open ? "Close guide" : "Ask your guide")}
    </button>
  </div>;
}
