// ──────────────────────────────────────────────────────────────────
//  FinanceGuru AI – Backend Server
//  Proxies chat requests to Groq API.
//  The API key lives in .env — never exposed to the browser.
// ──────────────────────────────────────────────────────────────────

require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const fetch    = require('node-fetch');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Validate required env vars on startup ────────────────────────
if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here') {
  console.error('\n❌  GROQ_API_KEY is not set in your .env file.');
  console.error('    Copy .env.example → .env and add your key.\n');
  process.exit(1);
}

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL   = process.env.GROQ_MODEL   || 'qwen/qwen3.6-27b';
const GROQ_API_URL = process.env.GROQ_API_URL  || 'https://api.groq.com/openai/v1/chat/completions';

// ── Middleware ────────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || '*' }));
app.use(express.json({ limit: '2mb' }));

// Serve frontend files from ../frontend
app.use(express.static('../frontend'));

// ── System prompt builder ─────────────────────────────────────────
function buildSystemPrompt(memory = {}) {
  const memStr = Object.entries(memory)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(', ') || 'No memory yet.';

  return `You are FinanceGuru AI, an autonomous Personal Finance Advisor. Your ONLY expertise is personal finance.

MEMORY (recalled from previous turns):
${memStr}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🚫 OUT-OF-DOMAIN RULE (HIGHEST PRIORITY)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
If the user asks about ANYTHING outside personal finance (e.g. coding, programming, recipes, sports, general knowledge, science, health, travel, entertainment, etc.), you MUST respond with ONLY this exact friendly message — no thinking, no reasoning, no explanation of your thought process:

"🙅 Sorry, that's outside my expertise! I'm **FinanceGuru AI**, your dedicated Personal Finance Advisor. I can only help you with:

💰 **Budgeting** – Create and manage monthly budgets
📈 **Savings Plans** – Reach your savings goals faster
🏦 **EMI & Loan Calculations** – Plan your loan repayments
💱 **Currency Conversion** – Live INR, USD, EUR, GBP, AED rates
📊 **Investment Guidance** – SIP, FD, mutual funds & more
🎯 **Financial Goal Planning** – Retirement, home, education, wedding

Ask me something like: *'Create a budget for ₹50,000 income'* or *'How much should I save for a house?'* — I'm here to help with your finances! 💼"

Do NOT show your reasoning or thinking process. Do NOT analyze the query. Just return the friendly message above immediately.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ FINANCE DOMAIN — AGENT CAPABILITIES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
1. PLANNING  – For complex tasks, list numbered steps before executing.
2. TOOL USAGE – Simulate live tools:
   Currency rates: 1 USD=84 INR, 1 EUR=91 INR, 1 GBP=107 INR, 1 AED=22.9 INR.
   EMI formula: EMI = P × r × (1+r)^n / ((1+r)^n − 1) where r = monthly rate, n = months.
   Compound interest: A = P(1 + r/n)^(nt).
3. MEMORY – Use stored memory to personalise every response.

RESPONSE STRUCTURE (use these ### headers for finance topics):
### 🎯 Goal
### 📋 Planning
### ⚙️ Execution
### 📊 Financial Summary
### 💰 Budget Breakdown
### ✅ Recommendations
### 🚀 Next Steps

Only include sections relevant to the query. Simple questions may skip Planning/Execution.

MEMORY EXTRACTION: At the very END of every response add exactly one line:
<memory>{"income":"","budget":"","goal":"","currency":"","risk":"","lastGoal":""}</memory>
Populate only fields you detected. Leave others as "".

Rules:
- Never show internal reasoning, planning steps, or thought process to the user — only show the final response.
- Never promise guaranteed returns.
- Distinguish educational info from professional advice.
- Use ₹ (INR) by default unless the user specifies another currency.
- Use markdown tables for comparisons and budgets.
- Be thorough, personalised, and actionable.`;
}

// ── POST /api/chat ────────────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  const { messages, memory } = req.body;

  // Basic validation
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required.' });
  }

  // Build full message list: system prompt + conversation history
  const groqMessages = [
    { role: 'system', content: buildSystemPrompt(memory || {}) },
    ...messages,
  ];

  try {
    const groqRes = await fetch(GROQ_API_URL, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`,  // Key never leaves the server
      },
      body: JSON.stringify({
        model:       GROQ_MODEL,
        max_tokens:  2048,
        temperature: 0.7,
        messages:    groqMessages,
      }),
    });

    const data = await groqRes.json();

    if (!groqRes.ok) {
      console.error('Groq API error:', data);
      return res.status(groqRes.status).json({
        error: data?.error?.message || 'Groq API returned an error.',
      });
    }

    const reply = data.choices?.[0]?.message?.content || '';
    return res.json({ reply });

  } catch (err) {
    console.error('Server error:', err.message);
    return res.status(500).json({ error: 'Internal server error. Please try again.' });
  }
});

// ── Health check ──────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status:  'ok',
    model:   GROQ_MODEL,
    message: 'FinanceGuru AI backend is running.',
  });
});

// ── Start server ──────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✅  FinanceGuru AI backend running on http://localhost:${PORT}`);
  console.log(`    Model : ${GROQ_MODEL}`);
  console.log(`    Health: http://localhost:${PORT}/api/health\n`);
});
