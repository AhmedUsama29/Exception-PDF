// ===== Lightweight Floating Scientific Calculator (fx-style) =====
// Zero dependencies, lazy DOM build (0 RAM / 0 CPU while closed)

(function () {
  if (new URLSearchParams(window.location.search).get('split') === '1') return;
  const triggerBtn = document.getElementById('btn-calc');
  if (!triggerBtn) return;

  let panel = null;
  let state = {
    open: false,
    expr: '',
    result: '0',
    lastAns: 0,
    memory: 0,
    angleMode: 'DEG', // 'DEG' | 'RAD'
    shift: false,
    showFrac: true,
    mode: 'COMP', // 'COMP' | 'BASE'
    history: [],
    showHistory: false,
    justEvaluated: false
  };

  const ANS_CONTINUATION_TOKENS = new Set([
    '+', '−', '-', '×', '÷', '/', '^', '^2', '^3', '^(-1)', '!', '%', '×10^'
  ]);

  function insertToken(token) {
    if (state.justEvaluated) {
      if (ANS_CONTINUATION_TOKENS.has(token)) {
        state.expr = 'Ans' + token;
      } else {
        state.expr = token;
      }
      state.result = '';
      state.justEvaluated = false;
    } else {
      state.expr += token;
    }
    state.shift = false;
    updateDisplay();
  }

  function factorial(n) {
    if (!Number.isFinite(n) || n < 0) return NaN;
    if (n > 170) return Infinity;
    if (Math.floor(n) !== n) return NaN;
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  function toFraction(value, maxDenom = 10000) {
    if (!Number.isFinite(value) || Number.isInteger(value)) return null;
    const sign = value < 0 ? -1 : 1;
    const x = Math.abs(value);
    let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
    let b = x;
    for (let i = 0; i < 20; i++) {
      const a = Math.floor(b);
      let aux = h1; h1 = a * h1 + h2; h2 = aux;
      aux = k1; k1 = a * k1 + k2; k2 = aux;
      if (k1 > maxDenom) return null;
      const frac = b - a;
      if (frac < 1e-10) break;
      b = 1 / frac;
      if (Math.abs(x - h1 / k1) < 1e-9) break;
    }
    if (k1 <= 1 || Math.abs(x - h1 / k1) > 1e-8) return null;
    return `${sign < 0 ? '-' : ''}${h1}/${k1}`;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Natural-VPAM style stacked fraction & superscript formatter for the LCD!
  function formatNaturalHtml(raw) {
    let s = escapeHtml(raw || '');
    s = s.replace(/\^(-?\d+|[a-zA-Z]+|\([^()]+\))/g, '<sup>$1</sup>');
    s = s.replace(/(-?\d+(?:\.\d+)?|\([^()]+\))\/(\d+(?:\.\d+)?|\([^()]+\))/g, (_m, n, d) =>
      `<span class="cv-frac"><span class="cv-num">${n}</span><span class="cv-den">${d}</span></span>`
    );
    return s;
  }

  function formatNumber(val) {
    if (typeof val !== 'number' || Number.isNaN(val)) return 'Math ERROR';
    if (!Number.isFinite(val)) return val > 0 ? 'Infinity' : '-Infinity';
    if (Math.abs(val) < 1e-12) return '0';
    if (state.showFrac) {
      const f = toFraction(val);
      if (f) return f;
    }
    if (Math.abs(val) >= 1e12 || (Math.abs(val) > 0 && Math.abs(val) < 1e-8)) {
      return val.toExponential(6).replace(/\.?0+e/, 'e');
    }
    return String(Number(val.toPrecision(12)));
  }

  function safeEvaluate(rawExpr) {
    if (!rawExpr || !rawExpr.trim()) return 0;
    let s = rawExpr
      .replace(/×10\^/g, '*10**')
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/π/g, '(Math.PI)')
      .replace(/\bAns\b/g, `(${Number(state.lastAns) || 0})`)
      .replace(/\be\b/g, '(Math.E)')
      .replace(/(\d+(?:\.\d+)?)!/g, 'fact($1)')
      .replace(/%/g, '/100')
      .replace(/√\(/g, 'sqrt(')
      .replace(/∛\(/g, 'cbrt(')
      .replace(/10\^/g, '10**')
      .replace(/\^/g, '**');

    s = s
      .replace(/(\d)\s*(?=[a-zA-Z(])/g, '$1*')
      .replace(/\)\s*(?=\d|\(|[a-zA-Z])/g, ')*');

    const cleaned = s.replace(/\b(Math\.(PI|E)|sin|cos|tan|asin|acos|atan|log|ln|sqrt|cbrt|exp|abs|fact|pow)\b/g, '');
    if (!/^[0-9+\-*/().,\s]*$/.test(cleaned)) {
      throw new Error('Syntax ERROR');
    }

    const toRad = (v) => state.angleMode === 'DEG' ? (v * Math.PI) / 180 : v;
    const fromRad = (v) => state.angleMode === 'DEG' ? (v * 180) / Math.PI : v;

    const env = {
      sin: (v) => Math.sin(toRad(v)),
      cos: (v) => Math.cos(toRad(v)),
      tan: (v) => {
        const r = toRad(v);
        if (Math.abs(Math.cos(r)) < 1e-12) return NaN;
        return Math.tan(r);
      },
      asin: (v) => fromRad(Math.asin(v)),
      acos: (v) => fromRad(Math.acos(v)),
      atan: (v) => fromRad(Math.atan(v)),
      log: (v) => Math.log10(v),
      ln: (v) => Math.log(v),
      sqrt: (v) => Math.sqrt(v),
      cbrt: (v) => Math.cbrt(v),
      exp: (v) => Math.exp(v),
      abs: (v) => Math.abs(v),
      fact: (v) => factorial(v),
      pow: (a, b) => Math.pow(a, b)
    };

    const fn = new Function(...Object.keys(env), 'Math', `"use strict"; return (${s});`);
    const out = fn(...Object.values(env), Math);
    if (typeof out !== 'number' || Number.isNaN(out)) throw new Error('Math ERROR');
    return out;
  }

  function buildPanel() {
    panel = document.createElement('div');
    panel.id = 'casio-calc';
    panel.className = 'casio-calc hidden';
    panel.tabIndex = -1;
    panel.innerHTML = `
      <div class="casio-top" id="casio-drag-hdr">
        <div class="casio-brand-col">
          <div class="casio-logo">EXCEPTION</div>
          <div class="casio-model">SciCalc 991 <span>PRO</span></div>
        </div>
        <div class="casio-solar" title="Solar Panel">
          <span></span><span></span><span></span><span></span>
        </div>
        <div class="casio-hdr-actions">
          <button type="button" class="casio-mini-btn" id="casio-mode-btn" title="Switch Scientific / Base Converter">COMP</button>
          <button type="button" class="casio-mini-btn" id="casio-hist-btn" title="History">H</button>
          <button type="button" class="casio-mini-btn" id="casio-copy-btn" title="Copy result">Copy</button>
          <button type="button" class="casio-mini-btn casio-close" id="casio-close-btn" title="Close">✕</button>
        </div>
      </div>

      <div class="casio-screen-bezel">
        <div class="casio-screen">
          <div class="casio-indicators">
            <span id="casio-ind-shift" class="casio-ind ind-shift">S</span>
            <span id="casio-ind-mem" class="casio-ind">M</span>
            <span id="casio-ind-angle" class="casio-ind on">DEG</span>
            <span id="casio-ind-frac" class="casio-ind">S⇔D</span>
          </div>
          <div id="casio-expr" class="casio-expr" dir="ltr"></div>
          <div id="casio-res" class="casio-res" dir="ltr">0</div>
        </div>
      </div>

      <div id="casio-history-panel" class="casio-history hidden"></div>

      <div id="casio-comp-body" class="casio-body">
        <div class="casio-control-row">
          <div class="casio-ctrl-left">
            <button class="ck ck-shift" data-act="shift">SHIFT</button>
            <button class="ck ck-meta" data-act="angle">DEG/RAD</button>
          </div>
          <div class="casio-dpad" title="Replay">
            <span class="dpad-arrow up">▲</span>
            <span class="dpad-arrow down">▼</span>
            <span class="dpad-arrow left">◀</span>
            <span class="dpad-arrow right">▶</span>
          </div>
          <div class="casio-ctrl-right">
            <button class="ck ck-meta" data-act="sd">S⇔D</button>
            <button class="ck ck-meta" data-act="mem-plus">M+</button>
          </div>
        </div>

        <div class="casio-grid-fn">
          <div class="ck-wrap"><span class="ck-sub">d/c</span><button class="ck ck-fn" data-ins="/">a/b</button></div>
          <div class="ck-wrap"><span class="ck-sub">∛</span><button class="ck ck-fn" data-shift="√(" data-fn="∛(">√□</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="^2">x²</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="^3">x³</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="^">x□</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="^(-1)">x⁻¹</button></div>

          <div class="ck-wrap"><span class="ck-sub">10ˣ</span><button class="ck ck-fn" data-shift="log(" data-fn="10^">log</button></div>
          <div class="ck-wrap"><span class="ck-sub">eˣ</span><button class="ck ck-fn" data-shift="ln(" data-fn="exp(">ln</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="10^">10ˣ</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="exp(">eˣ</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="π">π</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="e">e</button></div>

          <div class="ck-wrap"><span class="ck-sub">sin⁻¹</span><button class="ck ck-fn" data-shift="sin(" data-fn="asin(">sin</button></div>
          <div class="ck-wrap"><span class="ck-sub">cos⁻¹</span><button class="ck ck-fn" data-shift="cos(" data-fn="acos(">cos</button></div>
          <div class="ck-wrap"><span class="ck-sub">tan⁻¹</span><button class="ck ck-fn" data-shift="tan(" data-fn="atan(">tan</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="(">(</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins=")">)</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="!">x!</button></div>

          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-act="mem-recall">MR</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-act="mem-clear">MC</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="%">%</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="abs(">|x|</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="√(">√</button></div>
          <div class="ck-wrap"><span class="ck-sub"></span><button class="ck ck-fn" data-ins="∛(">∛</button></div>
        </div>

        <div class="casio-grid-num">
          <button class="ck ck-num" data-ins="7">7</button>
          <button class="ck ck-num" data-ins="8">8</button>
          <button class="ck ck-num" data-ins="9">9</button>
          <button class="ck ck-del" data-act="del">DEL</button>
          <button class="ck ck-ac" data-act="ac">AC</button>

          <button class="ck ck-num" data-ins="4">4</button>
          <button class="ck ck-num" data-ins="5">5</button>
          <button class="ck ck-num" data-ins="6">6</button>
          <button class="ck ck-op" data-ins="×">×</button>
          <button class="ck ck-op" data-ins="÷">÷</button>

          <button class="ck ck-num" data-ins="1">1</button>
          <button class="ck ck-num" data-ins="2">2</button>
          <button class="ck ck-num" data-ins="3">3</button>
          <button class="ck ck-op" data-ins="+">+</button>
          <button class="ck ck-op" data-ins="−">−</button>

          <button class="ck ck-num" data-ins="0">0</button>
          <button class="ck ck-num" data-ins=".">.</button>
          <button class="ck ck-num-sub" data-ins="×10^">×10ˣ</button>
          <button class="ck ck-num-sub" data-ins="Ans">Ans</button>
          <button class="ck ck-eq" data-act="eq">=</button>
        </div>
      </div>

      <div id="casio-base-body" class="casio-base-body hidden">
        <label class="casio-base-row"><span>DEC</span><input id="casio-b-dec" type="text" placeholder="0" /></label>
        <label class="casio-base-row"><span>HEX</span><input id="casio-b-hex" type="text" placeholder="0" /></label>
        <label class="casio-base-row"><span>BIN</span><input id="casio-b-bin" type="text" placeholder="0" /></label>
        <label class="casio-base-row"><span>OCT</span><input id="casio-b-oct" type="text" placeholder="0" /></label>
      </div>
    `;
    document.body.appendChild(panel);
    wireEvents();
  }

  function updateDisplay() {
    if (!panel) return;
    panel.querySelector('#casio-expr').innerHTML = formatNaturalHtml(state.expr || '');
    panel.querySelector('#casio-res').innerHTML = formatNaturalHtml(state.result);
    panel.querySelector('#casio-ind-shift').classList.toggle('on', state.shift);
    panel.querySelector('#casio-ind-mem').classList.toggle('on', state.memory !== 0);
    const angEl = panel.querySelector('#casio-ind-angle');
    angEl.textContent = state.angleMode;
    angEl.classList.add('on');
    panel.querySelector('#casio-ind-frac').classList.toggle('on', state.showFrac);
    panel.querySelector('#casio-mode-btn').textContent = state.mode;
    panel.querySelector('#casio-comp-body').classList.toggle('hidden', state.mode !== 'COMP');
    panel.querySelector('#casio-base-body').classList.toggle('hidden', state.mode !== 'BASE');
    panel.querySelector('#casio-history-panel').classList.toggle('hidden', !state.showHistory);
  }

  function renderHistory() {
    const box = panel.querySelector('#casio-history-panel');
    if (!state.history.length) {
      box.innerHTML = '<div class="casio-hist-empty">No history yet</div>';
      return;
    }
    box.innerHTML = '';
    for (const h of state.history) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'casio-hist-row';
      row.innerHTML = `<span>${escapeHtml(h.expr)}</span><strong>= ${escapeHtml(h.res)}</strong>`;
      row.onclick = () => {
        state.expr = h.expr;
        state.result = h.res;
        state.showHistory = false;
        state.justEvaluated = false;
        updateDisplay();
      };
      box.appendChild(row);
    }
  }

  function evaluateNow() {
    try {
      const val = safeEvaluate(state.expr);
      state.lastAns = val;
      state.result = formatNumber(val);
      state.history.unshift({ expr: state.expr, res: state.result });
      if (state.history.length > 12) state.history.pop();
      state.justEvaluated = true;
    } catch (err) {
      state.result = err.message || 'Syntax ERROR';
      state.justEvaluated = false;
    }
    state.shift = false;
    updateDisplay();
  }

  function wireEvents() {
    panel.querySelector('#casio-close-btn').onclick = () => setOpen(false);
    panel.querySelector('#casio-copy-btn').onclick = () => {
      window.api?.copyText?.(state.result);
    };
    panel.querySelector('#casio-hist-btn').onclick = () => {
      state.showHistory = !state.showHistory;
      if (state.showHistory) renderHistory();
      updateDisplay();
    };
    panel.querySelector('#casio-mode-btn').onclick = () => {
      state.mode = state.mode === 'COMP' ? 'BASE' : 'COMP';
      state.showHistory = false;
      updateDisplay();
    };

    panel.querySelectorAll('.ck').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'shift') { state.shift = !state.shift; updateDisplay(); return; }
        if (act === 'angle') { state.angleMode = state.angleMode === 'DEG' ? 'RAD' : 'DEG'; updateDisplay(); return; }
        if (act === 'sd') {
          state.showFrac = !state.showFrac;
          if (Number.isFinite(state.lastAns)) state.result = formatNumber(state.lastAns);
          updateDisplay();
          return;
        }
        if (act === 'mem-plus') { state.memory += Number(state.lastAns) || 0; updateDisplay(); return; }
        if (act === 'mem-recall') {
          if (state.justEvaluated) {
            state.expr = String(state.memory);
            state.result = '';
            state.justEvaluated = false;
          } else {
            state.expr += String(state.memory);
          }
          updateDisplay();
          return;
        }
        if (act === 'mem-clear') { state.memory = 0; updateDisplay(); return; }
        if (act === 'del') { state.expr = state.expr.slice(0, -1); state.justEvaluated = false; updateDisplay(); return; }
        if (act === 'ac') { state.expr = ''; state.result = '0'; state.shift = false; state.justEvaluated = false; updateDisplay(); return; }
        if (act === 'eq') { evaluateNow(); return; }

        if (btn.dataset.shift && btn.dataset.fn) {
          insertToken(state.shift ? btn.dataset.fn : btn.dataset.shift);
          return;
        }
        if (btn.dataset.ins) {
          insertToken(btn.dataset.ins);
        }
      });
    });

    const inputs = {
      dec: [panel.querySelector('#casio-b-dec'), 10],
      hex: [panel.querySelector('#casio-b-hex'), 16],
      bin: [panel.querySelector('#casio-b-bin'), 2],
      oct: [panel.querySelector('#casio-b-oct'), 8]
    };
    Object.entries(inputs).forEach(([k, [inp, radix]]) => {
      inp.addEventListener('input', () => {
        const clean = inp.value.trim();
        if (!clean) {
          Object.values(inputs).forEach(([el]) => { el.value = ''; });
          return;
        }
        const n = parseInt(clean, radix);
        if (!Number.isFinite(n)) return;
        if (k !== 'dec') inputs.dec[0].value = n.toString(10);
        if (k !== 'hex') inputs.hex[0].value = n.toString(16).toUpperCase();
        if (k !== 'bin') inputs.bin[0].value = n.toString(2);
        if (k !== 'oct') inputs.oct[0].value = n.toString(8);
      });
    });

    panel.addEventListener('keydown', (e) => {
      if (state.mode === 'BASE') {
        if (e.key === 'Escape') setOpen(false);
        return;
      }
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); evaluateNow(); return; }
      if (e.key === 'Backspace') { e.preventDefault(); state.expr = state.expr.slice(0, -1); state.justEvaluated = false; updateDisplay(); return; }
      if (/^[0-9+\-*/().^%]$/.test(e.key)) {
        e.preventDefault();
        insertToken(e.key === '*' ? '×' : e.key);
      }
    });

    const hdr = panel.querySelector('#casio-drag-hdr');
    let drag = null;
    hdr.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const r = panel.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      hdr.setPointerCapture(e.pointerId);
    });
    hdr.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const x = Math.max(4, Math.min(window.innerWidth - panel.offsetWidth - 4, e.clientX - drag.dx));
      const y = Math.max(4, Math.min(window.innerHeight - panel.offsetHeight - 4, e.clientY - drag.dy));
      panel.style.left = `${x}px`;
      panel.style.top = `${y}px`;
      panel.style.right = 'auto';
    });
    const stopDrag = () => { drag = null; };
    hdr.addEventListener('pointerup', stopDrag);
    hdr.addEventListener('pointercancel', stopDrag);
  }

  function setOpen(open) {
    if (open && !panel) buildPanel();
    state.open = open;
    triggerBtn.classList.toggle('active', open);
    if (!panel) return;
    panel.classList.toggle('hidden', !open);
    if (open) {
      updateDisplay();
      panel.focus();
    }
  }

  triggerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!state.open);
  });
})();
