# FinanceGuru AI – Personal Finance Advisor

## Overview

FinanceGuru AI is an autonomous AI-powered personal finance advisor built for GENAI Internship Milestone 2. It uses a **Node.js/Express backend** to securely proxy requests to the Groq API — the API key is stored in a `.env` file on the server and is never exposed to the browser.

The frontend is a clean dark-themed chat interface that communicates exclusively with the local backend at `/api/chat`. The AI (powered by Groq's `qwen/qwen3.6-27b` model) plans complex tasks, executes them step by step, and remembers user goals across the conversation.

## Project Structure

```
financeguru-ai/
├── backend/
│   ├── server.js          ← Express server (Groq API proxy)
│   ├── package.json       ← Node dependencies
│   ├── .env.example       ← Copy to .env and add your key
│   ├── .env               ← YOUR API KEY (never committed)
│   └── .gitignore
├── frontend/
│   ├── index.html         ← App UI
│   ├── style.css          ← Dark theme styles
│   └── agent.js           ← Chat logic (calls /api/chat, no keys)
├── .gitignore
└── README.md
```

---

## Agent Capabilities

### 🧠 Planning
For complex financial requests, the agent:
1. Analyses the user's goal
2. Breaks it into logical numbered steps
3. Executes each step sequentially
4. Delivers a comprehensive financial summary

### 🔧 Tool Usage
Built-in financial calculation tools:
- **Currency Conversion** – USD, EUR, GBP, AED → INR
- **EMI Calculator** – `EMI = P × r × (1+r)^n / ((1+r)^n − 1)`
- **Compound Interest** – `A = P(1 + r/n)^(nt)`
- **Savings Projections** – Monthly savings to reach a goal in N months

### 💾 Memory
The agent tracks across the conversation:
- Monthly income, budget allocations, savings goals
- Preferred currency, investment risk tolerance
- Last stated financial goal

---

## How It Works

```
User → Frontend (agent.js)
         ↓ POST /api/chat  (messages + memory)
       Backend (server.js)
         ↓ Injects GROQ_API_KEY from .env
         ↓ POST https://api.groq.com/openai/v1/chat/completions
       Groq API
         ↓ AI reply
       Backend
         ↓ Returns { reply }
       Frontend
         ↓ Extracts memory tags, renders markdown
       Chat UI
```

The API key **never** touches the browser.

---

## API Used

| API | Purpose |
|-----|---------|
| **Groq API** (`qwen/qwen3.6-27b`) | Ultra-fast LLM inference via Groq Cloud |

To switch models, update `GROQ_MODEL` in your `.env` file.

---

## Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/your-username/financeguru-ai.git
cd financeguru-ai
```

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Create your .env file
```bash
cp .env.example .env
```

### 4. Add your Groq API key
Open `backend/.env` and set your key:
```env
GROQ_API_KEY=gsk_your_actual_key_here
```
Get a free key at → https://console.groq.com/keys

### 5. Start the backend server
```bash
# from the backend/ folder:
npm start

# or for auto-reload during development:
npm run dev
```

You should see:
```
✅  FinanceGuru AI backend running on http://localhost:3000
    Model : qwen/qwen3.6-27b
    Health: http://localhost:3000/api/health
```

### 6. Open the app
Visit → **http://localhost:3000**

The backend serves the frontend automatically from the `frontend/` folder.

---

## Security

- `GROQ_API_KEY` is stored only in `backend/.env`
- `.env` is listed in `.gitignore` and is **never committed**
- The frontend (`agent.js`) contains zero API keys — it only calls `/api/chat`
- All sensitive Groq communication happens server-side

---

## Example Demonstrations

**Demo 1 – Budget Planning**
> "Create a monthly budget for ₹50,000 income"

**Demo 2 – Goal-Based Savings**
> "Help me save ₹5 lakhs in 3 years"

**Demo 3 – Currency + Planning**
> "I earn $2000 per month. Convert to INR and build a savings plan."

---

## Deployment

For production (e.g. Render, Railway, Heroku):
1. Set `GROQ_API_KEY` as an environment variable in your hosting dashboard
2. Set `FRONTEND_ORIGIN` to your deployed frontend URL
3. Deploy the `backend/` folder as a Node.js service
4. Update `BACKEND_URL` in `frontend/agent.js` to your deployed backend URL (or keep `window.location.origin` if serving frontend from backend)

---

## Author

**Your Full Name**
GENAI Internship – Milestone 2
Built with Node.js, Express, and Groq API
