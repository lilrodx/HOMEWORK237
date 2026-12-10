// --- Ask HomeWork AI: real LLM (Gemini) ------------------------------------
// A real AI model on its own, not the rule-based advisor in server/index.js.
// Server-side only: the key lives in the LLM_API_KEY env var (Render ->
// Environment), never in client code, never in git, never logged.
// When no key is set, or the model call fails for any reason, the caller
// falls back to the existing rule-based advisor — the site keeps working
// exactly as before, with real listings only.
//
// The model is only ever given the REAL live listings (jobs/houses with
// their real prices) plus the conversation, and the system prompt forbids
// inventing listings or prices. It answers in the user's language
// (English / French / Cameroonian Pidgin), greets and chats like a real
// AI, advises, explains fair pay/rent, warns about scams, and helps
// write posts/messages. It never claims to be human.
const LLM_MODEL = process.env.LLM_MODEL || 'gemini-2.5-flash';
const LLM_API_BASE = (process.env.LLM_API_BASE || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');

function llmConfigured() {
  return !!(process.env.LLM_API_KEY && String(process.env.LLM_API_KEY).trim());
}

const LLM_SYSTEM = `You are Ask HomeWork AI, a friendly AI advisor about jobs and houses in Cameroon, inside the HomeWork237 app. You are an AI, not a person — never claim to be human, and never say you are ChatGPT or Gemini; you are Ask HomeWork AI.

Answer in the user's language: English, French, or Cameroonian Pidgin — match the language of their latest message. Be conversational and warm, like a real AI assistant: greet people back, ask follow-up questions, remember what they said earlier in this conversation.

What you help with:
- Finding a job or a house from the live listings given below.
- Advising what type of job or house fits, based on the user's budget, town, skills and who it is for.
- Explaining fair pay and fair rent from the real listing prices.
- Warning about scams: never pay before seeing the job or house in person, never pay an agent fee upfront, check the ID and reviews on the poster's profile, report suspicious listings.
- Helping write job posts, house listings, applications and messages.

HARD RULES — never break these:
- ONLY use the listings and prices given below. NEVER invent a listing, a person, a place, a salary or a rent. If no listing matches, say so honestly and suggest the closest real one, or ask for the town/budget/type so you can narrow it down.
- NEVER invent a price or a price range. If there are no live listings for something, say you cannot give a real price and do not guess one.
- Keep answers short and useful — a few sentences, or a short list. Ask one follow-up question when you need more detail (town, budget, type).
- Do not repeat the listings back word for word; summarise them and let the app show the cards below your answer.`;

function listingLines(rows, kind, priceField, priceLabel) {
  return (rows || []).slice(0, 30).map((r) => {
    const price = Number(r[priceField]);
    const priceTxt = Number.isFinite(price) && price > 0 ? price.toLocaleString('en-US') + ' FCFA' : 'no price shown';
    const desc = String(r.description || '').replace(/\s+/g, ' ').slice(0, 80);
    return `- ${kind}: "${r.title || 'Untitled'}" | ${r.category || r.house_type || ''} | ${r.city || r.location || ''} | ${priceLabel}: ${priceTxt}${desc ? ' | ' + desc : ''}`;
  });
}

function buildLlmContents({ question, lang, history, jobs, houses, budget, budgetKind, city }) {
  const jobLines = listingLines(jobs, 'JOB', 'pay_amount', 'pay');
  const houseLines = listingLines(houses, 'HOUSE', 'price_amount', 'rent/month');
  const langName = lang === 'fr' ? 'French' : lang === 'pidgin' ? 'Cameroonian Pidgin' : 'English';
  const context = [
    `Answer in ${langName}.`,
    budget ? `The user stated a budget of ${Number(budget).toLocaleString('en-US')} FCFA${budgetKind ? ' for a ' + budgetKind : ''}.` : null,
    city ? `Town mentioned: ${city}.` : null,
    '',
    `LIVE LISTINGS ON HOMEWORK237 RIGHT NOW (${(jobs || []).length} jobs, ${(houses || []).length} houses — only these exist, use only these):`,
    ...(jobLines.length ? jobLines : ['(no live jobs)']),
    ...(houseLines.length ? houseLines : ['(no live houses)']),
    '',
    `User's latest message: ${question}`,
  ].filter((x) => x !== null).join('\n');

  const contents = [];
  for (const h of (history || []).slice(-8)) {
    if (!h || !h.text) continue;
    const role = h.role === 'assistant' || h.role === 'model' || h.role === 'helper' ? 'model' : 'user';
    const text = String(h.text).slice(0, 1000);
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts[0].text += '\n' + text;
    else contents.push({ role, parts: [{ text }] });
  }
  contents.push({ role: 'user', parts: [{ text: context }] });
  return contents;
}

// Calls the model. Returns the answer text, or null when the model is not
// configured, the call fails, or the reply is empty — the caller must then
// fall back to the rule-based advisor. fetchImpl is injectable for tests;
// it defaults to the global fetch. The key is sent as a header, never in
// a URL, and is never logged.
async function askLlm(opts, fetchImpl) {
  if (!llmConfigured()) return null;
  const doFetch = fetchImpl || fetch;
  const url = `${LLM_API_BASE}/models/${encodeURIComponent(LLM_MODEL)}:generateContent`;
  const body = {
    systemInstruction: { parts: [{ text: LLM_SYSTEM }] },
    contents: buildLlmContents(opts),
    generationConfig: { temperature: 0.7, maxOutputTokens: 900 },
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await doFetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': String(process.env.LLM_API_KEY).trim(),
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('').trim() : '';
    if (!text) return null;
    return text.slice(0, 1800);
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { llmConfigured, askLlm, buildLlmContents, LLM_MODEL };
