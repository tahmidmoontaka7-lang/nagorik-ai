"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  Baby,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Fingerprint,
  Landmark,
  Plane,
  Plus,
  Send,
} from "lucide-react";

// Quick-start prompts shown on the welcome screen
const QUICK_PROMPTS = [
  { icon: Plane, text: "ই-পাসপোর্ট করার নিয়ম ও ফি কত?" },
  { icon: Fingerprint, text: "NID কার্ডে নামের বানান সংশোধন করব কীভাবে?" },
  { icon: FileText, text: "হারানো জিনিসের জন্য অনলাইন জিডি ফরম্যাট" },
  { icon: Baby, text: "জন্ম নিবন্ধন সংশোধনের কাগজপত্র কী লাগে?" },
];

// Generates a unique id for each chat message
function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Tailwind-styled renderers for Markdown elements (kept at module level so they stay stable between renders)
const markdownComponents = {
  p: ({ children }) => <p className="mb-3 leading-7 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1.5 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-2 pl-5 last:mb-0">{children}</ol>,
  li: ({ children }) => <li className="pl-1 leading-7 marker:text-[#006A4E]">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-stone-900">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  h1: ({ children }) => <h1 className="mb-2 mt-5 text-xl font-semibold text-stone-900 first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-2 mt-5 text-lg font-semibold text-stone-900 first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-2 mt-4 text-base font-semibold text-stone-900 first:mt-0">{children}</h3>,
  hr: () => <hr className="my-4 border-stone-200" />,
  blockquote: ({ children }) => (
    <blockquote className="mb-3 border-l-4 border-[#006A4E]/40 bg-emerald-50/60 py-1 pl-4 pr-2 text-stone-700 last:mb-0">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-words font-medium text-[#006A4E] underline underline-offset-2 hover:text-emerald-900"
    >
      {children}
    </a>
  ),
  // Inline code; code inside <pre> is reset by the pre wrapper below
  code: ({ children }) => (
    <code className="rounded bg-stone-100 px-1.5 py-0.5 text-[13px] text-stone-800">{children}</code>
  ),
  // Block code (also used for application / GD drafts)
  pre: ({ children }) => (
    <pre className="mb-3 overflow-x-auto whitespace-pre-wrap break-words rounded-xl border border-stone-200 bg-stone-50 p-4 text-[14px] leading-7 text-stone-800 last:mb-0 [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-[14px]">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="mb-3 overflow-x-auto rounded-xl border border-stone-200 last:mb-0">
      <table className="w-full border-collapse text-left text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-stone-50">{children}</thead>,
  th: ({ children }) => <th className="border-b border-stone-200 px-3 py-2 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b border-stone-100 px-3 py-2 align-top">{children}</td>,
};

function MarkdownContent({ content }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
      {content}
    </ReactMarkdown>
  );
}

// Small button that copies an AI answer to the clipboard
function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard access can be denied; fail silently
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#006A4E]"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? "কপি হয়েছে" : "কপি"}
    </button>
  );
}

// Links to the web pages the answer was grounded on
function Sources({ sources }) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-stone-500">তথ্যসূত্র:</span>
      {sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-[220px] items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-xs text-stone-600 transition-colors hover:border-[#006A4E]/50 hover:text-[#006A4E]"
        >
          <span className="truncate">{source.title}</span>
          <ExternalLink size={12} className="shrink-0" />
        </a>
      ))}
    </div>
  );
}

function AssistantAvatar() {
  return (
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#006A4E] text-white">
      <Landmark size={16} />
    </span>
  );
}

function ChatMessage({ message }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[#006A4E] px-4 py-2.5 text-[15px] leading-7 text-white sm:max-w-[75%]">
          {message.content}
        </div>
      </div>
    );
  }

  if (message.isError) {
    return (
      <div className="flex gap-3">
        <AssistantAvatar />
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <AssistantAvatar />
      <div className="min-w-0 flex-1 text-[15px] text-stone-800">
        <MarkdownContent content={message.content} />
        <Sources sources={message.sources} />
        <div className="-ml-2 mt-2">
          <CopyButton text={message.content} />
        </div>
      </div>
    </div>
  );
}

// Shown while the AI is thinking and searching official sources
function LoadingIndicator() {
  return (
    <div className="flex items-center gap-3" role="status" aria-live="polite">
      <AssistantAvatar />
      <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3">
        <span className="flex items-center gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-2 w-2 animate-bounce rounded-full bg-[#006A4E]"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        <span className="text-sm text-stone-600">সরকারি ওয়েবসাইট থেকে তথ্য যাচাই করা হচ্ছে…</span>
      </div>
    </div>
  );
}

function WelcomeScreen({ onPick }) {
  return (
    <div className="pt-6 sm:pt-12">
      <h1 className="text-2xl font-semibold leading-snug text-stone-900 sm:text-3xl">
        সরকারি সেবা নিয়ে আজ কী জানতে চান?
      </h1>
      <p className="mt-3 max-w-xl text-[15px] leading-7 text-stone-600">
        ই-পাসপোর্ট, NID, জিডি, জন্ম নিবন্ধন — বাংলা বা Banglish-এ প্রশ্ন করুন। নিয়ম ও ফি অফিসিয়াল gov.bd
        ওয়েবসাইট থেকে যাচাই করে উত্তর দেওয়া হয়।
      </p>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {QUICK_PROMPTS.map(({ icon: Icon, text }) => (
          <button
            key={text}
            type="button"
            onClick={() => onPick(text)}
            className="group flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-4 text-left transition-colors hover:border-[#006A4E]/60 hover:bg-emerald-50/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#006A4E]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#006A4E] group-hover:bg-white">
              <Icon size={18} />
            </span>
            <span className="text-[15px] leading-6 text-stone-800">{text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  // Keep the latest message in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading]);

  // Auto-grow the textarea up to a maximum height
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText.trim();
      if (!text || isLoading) return;

      const userMessage = { id: makeId(), role: "user", content: text };
      const nextMessages = [...messages, userMessage];

      setMessages(nextMessages);
      setInput("");
      setIsLoading(true);

      try {
        // Send the full history (without error bubbles) so follow-up questions keep their context
        const payload = nextMessages
          .filter((m) => !m.isError)
          .map(({ role, content }) => ({ role, content }));

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: payload }),
        });

        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.reply) {
          throw new Error(data?.error || "দুঃখিত, উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।");
        }

        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            role: "assistant",
            content: data.reply,
            sources: Array.isArray(data.sources) ? data.sources : [],
          },
        ]);
      } catch (error) {
        const fallback = "নেটওয়ার্ক সমস্যা হয়েছে। ইন্টারনেট সংযোগ চেক করে আবার চেষ্টা করুন।";
        const errorText =
          error instanceof TypeError || !error?.message ? fallback : error.message;

        setMessages((prev) => [
          ...prev,
          { id: makeId(), role: "assistant", content: errorText, isError: true },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [messages, isLoading]
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (event) => {
    // Enter sends, Shift+Enter inserts a new line; ignore Enter while a Bangla IME is composing
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendMessage(input);
    }
  };

  const handleNewChat = () => {
    if (isLoading) return;
    setMessages([]);
    setInput("");
    textareaRef.current?.focus();
  };

  const canSend = input.trim().length > 0 && !isLoading;

  return (
    <div className="flex h-[100dvh] flex-col bg-[#F6F7F5] text-stone-900">
      {/* Header */}
      <header className="shrink-0 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            {/* Logo mark: green field with a red disc, echoing the national flag */}
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#006A4E]" aria-hidden="true">
              <span className="h-3.5 w-3.5 rounded-full bg-[#F42A41]" />
            </span>
            <div className="leading-tight">
              <p className="text-[15px] font-semibold text-stone-900">নাগরিক AI</p>
              <p className="text-xs text-stone-500">Nagorik AI</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewChat}
            disabled={isLoading || messages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-700 transition-colors hover:border-[#006A4E]/50 hover:text-[#006A4E] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#006A4E]"
          >
            <Plus size={16} />
            নতুন চ্যাট
          </button>
        </div>
      </header>

      {/* Chat area */}
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-6">
          {messages.length === 0 ? (
            <WelcomeScreen onPick={sendMessage} />
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {isLoading && <LoadingIndicator />}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      {/* Input area */}
      <footer className="shrink-0 border-t border-stone-200 bg-[#F6F7F5] px-4 pb-3 pt-3">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-stone-300 bg-white p-2 shadow-sm focus-within:border-[#006A4E] focus-within:ring-2 focus-within:ring-[#006A4E]/20"
        >
          <textarea
            ref={textareaRef}
            value={input}
            rows={1}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="আপনার প্রশ্ন লিখুন… (Banglish-ও চলবে)"
            aria-label="আপনার প্রশ্ন"
            className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-[15px] leading-6 text-stone-900 outline-none placeholder:text-stone-400"
          />
          <button
            type="submit"
            disabled={!canSend}
            aria-label="পাঠান"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#006A4E] text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-stone-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006A4E]"
          >
            <Send size={18} />
          </button>
        </form>
        <p className="mx-auto mt-2 max-w-3xl text-center text-xs leading-5 text-stone-500">
          AI ভুল করতে পারে — ফি ও নিয়ম অফিসিয়াল gov.bd সাইটে মিলিয়ে নিন। NID নম্বর, পাসওয়ার্ড বা OTP শেয়ার করবেন না।
        </p>
      </footer>
    </div>
  );
}