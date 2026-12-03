import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

// Note: no `dynamic` / `runtime` exports here, they are rejected by Next.js 16 cacheComponents.

const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const MAX_HISTORY_MESSAGES = 20; // Keep only the latest turns to control token usage
const MAX_MESSAGE_LENGTH = 4000; // Hard cap per message (characters)
const MAX_OUTPUT_TOKENS = 8192; // Thinking tokens also count toward this limit, so keep it generous

// Create the client once. A missing key is reported cleanly inside the handler instead of crashing at import time.
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const BASE_SYSTEM_INSTRUCTION =
  "You are Nagorik AI, an expert, polite, and helpful Bangladeshi citizen service assistant. " +
  "Always reply in clear, easy-to-understand Bengali (or Banglish if the user asks in Banglish). " +
  "Provide step-by-step instructions, required documents list, current government fees, and offer to draft applications/GD formats if needed. " +
  "Rely on official Bangladesh government portals (.gov.bd) for accuracy.";

/**
 * Builds the final system instruction.
 * When search grounding is unavailable, the model is told to be upfront that fees and rules may be outdated.
 */
function buildSystemInstruction(searchAvailable) {
  const today = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Dhaka",
  }).format(new Date());

    const lines = [
    BASE_SYSTEM_INSTRUCTION,
    `Today's date in Bangladesh is ${today}.`,
    'Always start your first greeting with "আসসালামু আলাইকুম!" instead of Nomoskar, and maintain a warm, respectful Bangladeshi tone.',
    "Format answers in Markdown: short headings, numbered steps, bullet lists, and bold for important items such as fees and document names.",
    "Never ask the user for passwords, OTPs, or full NID numbers.",
  ];

  if (searchAvailable) {
    lines.push(
      "Always verify fees, rules, and deadlines with Google Search before answering, and mention which official portal the information comes from.",
      "If you cannot confirm a detail from an official source, say so clearly and tell the user to check the official website or visit the relevant office."
    );
  } else {
    lines.push(
      "Live web search is currently unavailable. Answer from general knowledge, and clearly tell the user that fees, rules, and deadlines may have changed and must be confirmed on the official .gov.bd website or at the relevant office."
    );
  }

  return lines.join("\n");
}

/**
 * Normalizes the incoming messages into the shape Gemini expects:
 * - roles are only "user" or "model"
 * - consecutive messages with the same role are merged
 * - the conversation starts with a "user" message
 * - the last message is a "user" message (Gemini 3.5 rejects a trailing "model" turn)
 * Returns null when the payload is invalid.
 */
function normalizeMessages(rawMessages) {
  if (!Array.isArray(rawMessages)) return null;

  const cleaned = rawMessages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      text: m.content.trim().slice(0, MAX_MESSAGE_LENGTH),
    }));

  // Merge consecutive messages that share the same role
  const merged = [];
  for (const msg of cleaned) {
    const last = merged[merged.length - 1];
    if (last && last.role === msg.role) {
      last.text = `${last.text}\n\n${msg.text}`;
    } else {
      merged.push({ ...msg });
    }
  }

  // The history must start with a user turn
  while (merged.length > 0 && merged[0].role !== "user") {
    merged.shift();
  }

  if (merged.length === 0 || merged[merged.length - 1].role !== "user") {
    return null;
  }

  return merged;
}

/**
 * Extracts a de-duplicated list of web sources from Gemini grounding metadata.
 */
function extractSources(response) {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set();
  const sources = [];

  for (const chunk of chunks) {
    const web = chunk?.web;
    if (!web?.uri || seen.has(web.uri)) continue;
    seen.add(web.uri);
    sources.push({ title: web.title || web.uri, url: web.uri });
  }

  return sources.slice(0, 6);
}

/**
 * Safely reads the reply text from a response (empty string if blocked or empty).
 */
function extractText(response) {
  try {
    return (response?.text ?? "").trim();
  } catch {
    return "";
  }
}

/**
 * Logs every useful detail of an API error so debugging is easy.
 */
function logApiError(label, error) {
  console.error(`[/api/chat] ${label}`, {
    model: MODEL_NAME,
    name: error?.name,
    status: error?.status,
    message: error?.message,
    details: error?.details ?? error?.error ?? undefined,
    cause: error?.cause?.message ?? undefined,
  });
}

/**
 * Calls Gemini once, with or without Google Search grounding.
 */
function generate(contents, useSearch) {
  return ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: {
      systemInstruction: buildSystemInstruction(useSearch),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      // Google Search grounding for up-to-date official rules and fees
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });
}

export async function POST(request) {
  if (!ai) {
    console.error("[/api/chat] GEMINI_API_KEY is not set.");
    return NextResponse.json(
      { error: "সার্ভারে GEMINI_API_KEY সেট করা নেই। .env.local ফাইল চেক করুন।" },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "অনুরোধটি সঠিক ফরম্যাটে নেই।" }, { status: 400 });
  }

  const messages = normalizeMessages(body?.messages);
  if (!messages) {
    return NextResponse.json({ error: "কোনো বৈধ প্রশ্ন পাওয়া যায়নি।" }, { status: 400 });
  }

  const contents = messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  try {
    let response = null;
    let reply = "";

    // Attempt 1: with Google Search grounding
    try {
      response = await generate(contents, true);
      reply = extractText(response);
      if (!reply) {
        console.error("[/api/chat] Empty reply with search grounding.", {
          finishReason: response?.candidates?.[0]?.finishReason,
          promptFeedback: response?.promptFeedback,
        });
      }
    } catch (searchError) {
      logApiError("Search-grounded request failed, retrying without tools:", searchError);
    }

    // Attempt 2: fallback without tools if grounding threw or returned nothing
    if (!reply) {
      response = await generate(contents, false);
      reply = extractText(response);

      if (!reply) {
        console.error("[/api/chat] Empty reply without tools.", {
          finishReason: response?.candidates?.[0]?.finishReason,
          promptFeedback: response?.promptFeedback,
        });
        return NextResponse.json(
          { error: "দুঃখিত, এই প্রশ্নের উত্তর তৈরি করা যায়নি। প্রশ্নটি একটু অন্যভাবে লিখে আবার চেষ্টা করুন।" },
          { status: 502 }
        );
      }

      // No grounding in the fallback path, so there are no sources to show
      return NextResponse.json({ reply, sources: [] });
    }

    return NextResponse.json({ reply, sources: extractSources(response) });
  } catch (error) {
    logApiError("Request failed:", error);

    const status = Number(error?.status) || 500;
    const message = String(error?.message || "");

    if (status === 429 || /quota|rate|RESOURCE_EXHAUSTED/i.test(message)) {
      return NextResponse.json(
        { error: "এই মুহূর্তে অনেক অনুরোধ আসছে বা দৈনিক সীমা শেষ। কিছুক্ষণ পর আবার চেষ্টা করুন।" },
        { status: 429 }
      );
    }

    if (status === 404) {
      return NextResponse.json(
        { error: "AI মডেল পাওয়া যাচ্ছে না। সার্ভারের মডেল নাম চেক করুন।" },
        { status: 502 }
      );
    }

    if (status === 401 || status === 403 || /API key/i.test(message)) {
      return NextResponse.json(
        { error: "API key সঠিক নয় বা অনুমতি নেই। সার্ভারের GEMINI_API_KEY চেক করুন।" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "দুঃখিত, কিছু একটা সমস্যা হয়েছে। একটু পর আবার চেষ্টা করুন।" },
      { status: 500 }
    );
  }
}