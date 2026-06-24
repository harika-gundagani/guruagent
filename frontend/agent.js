// ──────────────────────────────────────────────────────────────────
//  FinanceGuru AI – Frontend Agent
//  All API calls go to /api/chat on the backend.
//  No API keys are stored or exposed here.
// ──────────────────────────────────────────────────────────────────

// Backend base URL — auto-detects same host (works locally & deployed)
const BACKEND_URL = window.location.origin;

// ─── In-memory state ──────────────────────────────────────────────
let memory = {
  income:   '',
  budget:   '',
  goal:     '',
  currency: 'INR',
  risk:     '',
  lastGoal: '',
};
let chatHistory = [];
let isLoading   = false;

// ─── Status indicator ─────────────────────────────────────────────
function setStatus(state) {
  const dot  = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  const map  = {
    idle:      ['idle',      'Idle'],
    planning:  ['planning',  'Planning'],
    executing: ['executing', 'Executing'],
    tool:      ['tool',      'Using Tool'],
    memory:    ['memory',    'Accessing Memory'],
    completed: ['completed', 'Completed'],
  };
  const [cls, label] = map[state] || map.idle;
  dot.className    = 'status-dot ' + cls;
  text.textContent = label;
}

// ─── Memory sidebar ────────────────────────────────────────────────
function updateMemoryUI() {
  const fieldMap = {
    income:   'mem-income',
    budget:   'mem-budget',
    goal:     'mem-goal',
    currency: 'mem-currency',
    risk:     'mem-risk',
    lastGoal: 'mem-lastgoal',
  };
  for (const [key, id] of Object.entries(fieldMap)) {
    const el = document.getElementById(id);
    if (memory[key]) {
      el.textContent = memory[key];
      el.className   = 'memory-val';
    } else {
      el.textContent = '—';
      el.className   = 'memory-val empty';
    }
  }
}

// ─── Textarea auto-resize ─────────────────────────────────────────
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

// ─── Add a chat bubble ────────────────────────────────────────────
function addMessage(role, html) {
  const msgs = document.getElementById('messages');
  const div  = document.createElement('div');
  div.className = 'msg ' + role;
  const icon = role === 'ai' ? '💰' : '👤';
  div.innerHTML = `
    <div class="avatar ${role}">${icon}</div>
    <div class="bubble">${html}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

// ─── Typing animation ─────────────────────────────────────────────
function showTyping() {
  const msgs = document.getElementById('messages');
  const div  = document.createElement('div');
  div.className = 'msg ai';
  div.id = 'typing';
  div.innerHTML = `
    <div class="avatar ai">💰</div>
    <div class="bubble">
      <div class="typing-indicator">
        <span></span><span></span><span></span>
      </div>
    </div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}
function removeTyping() {
  const el = document.getElementById('typing');
  if (el) el.remove();
}

// ─── Markdown → HTML ──────────────────────────────────────────────
function parseMarkdown(text) {
  // Tables
  text = text.replace(/(\|.+\|\n)+/g, match => {
    const rows = match.trim().split('\n');
    let html = '<table>';
    rows.forEach((row, i) => {
      if (row.match(/^\|[-| ]+\|$/)) return;
      const cells = row.split('|').slice(1, -1);
      const tag   = i === 0 ? 'th' : 'td';
      html += '<tr>' + cells.map(c => `<${tag}>${c.trim()}</${tag}>`).join('') + '</tr>';
    });
    return html + '</table>';
  });
  return text
    .replace(/^### (.+)$/gm,   '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,     '<em>$1</em>')
    .replace(/`(.+?)`/g,       '<code>$1</code>')
    .replace(/^- (.+)$/gm,     '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g, m => `<ul>${m}</ul>`)
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/\n\n/g,          '</p><p>')
    .replace(/^(?!<[hut<]|<li|<ta)(.+)$/gm, '<p>$1</p>');
}

// ─── Extract memory tags from AI response ─────────────────────────
function extractMemory(text) {
  const match = text.match(/<memory>([\s\S]*?)<\/memory>/);
  if (match) {
    try {
      const extracted = JSON.parse(match[1]);
      for (const [k, v] of Object.entries(extracted)) {
        if (v) memory[k] = v;
      }
      updateMemoryUI();
    } catch (_) {}
    return text.replace(/<memory>[\s\S]*?<\/memory>/, '').trim();
  }
  return text;
}

// ─── Send message → backend → render reply ────────────────────────
async function sendMessage() {
  if (isLoading) return;
  const input = document.getElementById('userInput');
  const text  = input.value.trim();
  if (!text) return;

  // Reset input
  input.value = '';
  input.style.height = 'auto';
  document.getElementById('sendBtn').disabled = true;
  isLoading = true;

  // Remove welcome screen on first message
  const welcome = document.querySelector('.welcome-msg');
  if (welcome) welcome.remove();

  // Show user message
  addMessage('user', text.replace(/</g, '&lt;').replace(/>/g, '&gt;'));
  chatHistory.push({ role: 'user', content: text });

  showTyping();
  setStatus('planning');

  // Animate status through agent stages
  const stages = ['planning', 'executing', 'tool', 'memory', 'executing', 'completed'];
  let   si     = 0;
  const timer  = setInterval(() => {
    if (si < stages.length - 1) setStatus(stages[++si]);
  }, 900);

  try {
    // ── Call our own backend (API key is safe on the server) ──────
    const res = await fetch(`${BACKEND_URL}/api/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: chatHistory,
        memory,
      }),
    });

    clearInterval(timer);
    removeTyping();

    const data = await res.json();

    if (!res.ok) {
      addMessage('ai',
        `<p>⚠️ <strong>Error:</strong> ${data.error || 'Something went wrong. Please try again.'}</p>`
      );
      setStatus('idle');
    } else {
      let raw = data.reply || '';
      chatHistory.push({ role: 'assistant', content: raw });

      // Extract memory, then render
      setStatus('memory');
      raw = extractMemory(raw);
      addMessage('ai', parseMarkdown(raw));

      setStatus('completed');
      setTimeout(() => setStatus('idle'), 2500);
    }

  } catch (err) {
    clearInterval(timer);
    removeTyping();
    addMessage('ai',
      `<p>⚠️ <strong>Connection error:</strong> ${err.message}.<br>Make sure the backend server is running on port 3000.</p>`
    );
    setStatus('idle');
  }

  document.getElementById('sendBtn').disabled = false;
  isLoading = false;
}

// ─── Example query helper ─────────────────────────────────────────
function useExample(btn) {
  const input = document.getElementById('userInput');
  input.value = btn.textContent.trim();
  autoResize(input);
  input.focus();
}

// ─── Enter to send, Shift+Enter for newline ───────────────────────
document.getElementById('userInput').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Initialise memory sidebar
updateMemoryUI();
