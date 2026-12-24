/* ==========================================================
   Pydroid 3 for iOS — Complete IDE Controller
   ========================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "pydroid3_ios_state_v1";

  const THEMES = [
    { id: "default", label: "Light" },
    { id: "dark", label: "Dark" },
    { id: "monokai", label: "Monokai" },
    { id: "dracula", label: "Dracula" },
    { id: "solarized", label: "Solarized" },
    { id: "atom", label: "Atom One" }
  ];

  const I18N = {
    en: {
      ide_subtitle: "IDE for Python 3 · iOS",
      interpreter: "Interpreter",
      terminal: "Terminal",
      pip: "Pip",
      share: "Share",
      samples: "Samples",
      files: "File Manager",
      settings: "Settings",
      install_ios: "Install on iPhone",
      load_pyodide: "Enable CPython WebAssembly",
      about: "About",
      save: "Save",
      save_as: "Save as...",
      new_file: "New file",
      search: "Search / Replace",
      goto_line: "Go to line",
      toggle_comment: "Comment / Uncomment",
      format_code: "Format code",
      code_analysis: "Code analysis",
      word_wrap: "Word wrap",
      switch_theme: "Switch theme",
      language: "العربية / EN"
    },
    ar: {
      ide_subtitle: "بيئة تطوير بايثون 3 · آيفون",
      interpreter: "المفسّر التفاعلي",
      terminal: "الطرفية (Terminal)",
      pip: "مدير الحزم (Pip)",
      share: "مشاركة الكود",
      samples: "أمثلة جاهزة",
      files: "مدير الملفات",
      settings: "الإعدادات",
      install_ios: "تثبيت على الآيفون",
      load_pyodide: "تفعيل CPython WebAssembly",
      about: "حول التطبيق",
      save: "حفظ",
      save_as: "حفظ باسم...",
      new_file: "ملف جديد",
      search: "بحث واستبدال",
      goto_line: "انتقال إلى سطر",
      toggle_comment: "تعليق / إلغاء التعليق",
      format_code: "تنسيق الكود",
      code_analysis: "فحص الأخطاء",
      word_wrap: "التفاف الأسطر",
      switch_theme: "تغيير المظهر",
      language: "العربية / EN"
    }
  };

  const QUICK_PACKAGES = [
    { name: "numpy", version: "1.26.4", desc: "Fundamental package for scientific computing" },
    { name: "matplotlib", version: "3.8.4", desc: "Comprehensive 2D plotting & charts library" },
    { name: "pandas", version: "2.2.2", desc: "Data analysis and manipulation tool" },
    { name: "scipy", version: "1.13.0", desc: "Scientific algorithms & math toolkit" },
    { name: "pillow", version: "10.3.0", desc: "Python Imaging Library (PIL fork)" },
    { name: "requests", version: "2.31.0", desc: "Elegant HTTP requests library" },
    { name: "sympy", version: "1.12", desc: "Symbolic mathematics library" },
    { name: "flask", version: "3.0.3", desc: "Lightweight WSGI web framework" },
    { name: "beautifulsoup4", version: "4.12.3", desc: "HTML/XML parser for scraping" },
    { name: "colorama", version: "0.4.6", desc: "ANSI colored terminal text" },
    { name: "pytest", version: "8.2.0", desc: "Python unit testing framework" },
    { name: "openpyxl", version: "3.1.2", desc: "Read/write Excel 2010 xlsx/xlsm files" }
  ];

  const BUILTIN_LIBS = [
    { name: "math", version: "stdlib", desc: "Mathematical functions & constants" },
    { name: "random", version: "stdlib", desc: "Pseudo-random number generators" },
    { name: "json", version: "stdlib", desc: "JSON encoder and decoder" },
    { name: "statistics", version: "stdlib", desc: "Mean, median, stdev, variance" },
    { name: "datetime", version: "stdlib", desc: "Dates, times & timestamps" },
    { name: "time", version: "stdlib", desc: "Time access & sleep()" },
    { name: "re", version: "stdlib", desc: "Regular expression operations" },
    { name: "string", version: "stdlib", desc: "Common string constants" },
    { name: "os", version: "stdlib", desc: "Operating system & directory listing" },
    { name: "sys", version: "stdlib", desc: "Python runtime parameters" },
    { name: "turtle", version: "canvas", desc: "Live Turtle graphics renderer" },
    { name: "matplotlib.pyplot", version: "canvas", desc: "Live line, bar & scatter charts" },
    { name: "tkinter", version: "preview", desc: "Tkinter GUI widget preview" }
  ];

  const DEFAULT_CODE = `# Pydroid 3 for iPhone — Complete Python 3 IDE
# Tap the yellow ▶ button to run!

print("Hello from Pydroid 3 on iOS! 🐍")

name = "Developer"
squares = [i ** 2 for i in range(1, 7)]
print(f"Welcome, {name}!")
print("Squares:", squares)
print("Sum of squares:", sum(squares))

# Try Drawer (☰) → Samples for Turtle, Matplotlib & Games!
`;

  const DEFAULT_SETTINGS = {
    theme: "default",
    fontSize: 14,
    tabSize: 4,
    useSpaces: true,
    autoIndent: true,
    lineNumbers: true,
    wordWrap: false,
    highlightActiveLine: true,
    codeAnalysis: true,
    lang: "en"
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.files && Object.keys(parsed.files).length > 0) {
          parsed.settings = Object.assign({}, DEFAULT_SETTINGS, parsed.settings || {});
          parsed.installed = parsed.installed || [];
          parsed.openTabs = (parsed.openTabs || []).filter(f => f in parsed.files);
          if (parsed.openTabs.length === 0) parsed.openTabs = [Object.keys(parsed.files)[0]];
          if (!parsed.activeFile || !(parsed.activeFile in parsed.files)) parsed.activeFile = parsed.openTabs[0];
          return parsed;
        }
      }
    } catch (_) {}
    return {
      files: {
        "newfile.py": DEFAULT_CODE,
        "chart_demo.py": window.PYDROID_SAMPLES.find(c => c.category === "Matplotlib Charts").items[0].code,
        "turtle_demo.py": window.PYDROID_SAMPLES.find(c => c.category === "Turtle Graphics").items[0].code
      },
      openTabs: ["newfile.py"],
      activeFile: "newfile.py",
      dirty: {},
      installed: [],
      settings: Object.assign({}, DEFAULT_SETTINGS)
    };
  }

  const state = loadState();
  const undoStacks = {};
  const redoStacks = {};
  let replInstance = null;
  let replHistory = [];
  let replHistIdx = -1;
  let termHistory = [];
  let termHistIdx = -1;
  let currentPipTab = "install";
  let pendingInputResolve = null;
  let findMatches = [];
  let findIdx = -1;
  let lastLintLine = null;
  let lintTimer = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        files: state.files,
        openTabs: state.openTabs,
        activeFile: state.activeFile,
        dirty: state.dirty,
        installed: state.installed,
        settings: state.settings
      }));
    } catch (_) {}
  }

  /* ---------------- DOM Refs ---------------- */
  const $ = (id) => document.getElementById(id);
  const elTextarea = $("editor-textarea");
  const elHighlight = $("editor-highlight");
  const elGutter = $("editor-gutter");
  const elActiveLine = $("editor-active-line");
  const elStage = $("editor-stage");
  const elTabsBar = $("tabs-bar");
  const elStatusFile = $("status-file");
  const elStatusPos = $("status-pos");
  const elLintStrip = $("lint-strip");
  const elLintMsg = $("lint-msg");
  const elSymbolBar = $("symbol-bar");
  const elToast = $("toast");

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function showToast(msg) {
    elToast.textContent = msg;
    elToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elToast.classList.remove("show"), 2300);
  }

  /* ---------------- Localization ---------------- */
  function applyI18n() {
    const lang = state.settings.lang || "en";
    const dict = I18N[lang] || I18N.en;
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (dict[key]) el.textContent = dict[key];
    });
    $("lang-indicator").textContent = lang.toUpperCase();
    const drawer = $("nav-drawer");
    if (lang === "ar") drawer.classList.add("rtl-ui");
    else drawer.classList.remove("rtl-ui");
  }

  /* ---------------- Theme & Editor Preferences ---------------- */
  function applySettings() {
    const s = state.settings;
    document.documentElement.setAttribute("data-theme", s.theme);
    document.documentElement.style.setProperty("--ed-font-size", s.fontSize + "px");
    document.documentElement.style.setProperty("--ed-tab-size", String(s.tabSize));
    elGutter.classList.toggle("hidden", !s.lineNumbers);
    elStage.classList.toggle("editor-wrap", s.wordWrap);
    elActiveLine.style.display = s.highlightActiveLine ? "block" : "none";
    $("wrap-indicator").textContent = s.wordWrap ? "ON" : "OFF";
    const th = THEMES.find(t => t.id === s.theme) || THEMES[0];
    $("theme-indicator").textContent = th.label;
    applyI18n();
    updateEditorView();
  }

  /* ---------------- Safe Python Syntax Highlighter ---------------- */
  const PY_KW = new Set([
    "False","None","True","and","as","assert","async","await","break","class",
    "continue","def","del","elif","else","except","finally","for","from",
    "global","if","import","in","is","lambda","nonlocal","not","or","pass",
    "raise","return","try","while","with","yield"
  ]);
  const PY_BUILTINS = new Set([
    "print","input","len","range","int","float","str","bool","list","tuple",
    "dict","set","abs","round","pow","divmod","sum","min","max","sorted",
    "reversed","enumerate","zip","map","filter","any","all","ord","chr",
    "bin","hex","oct","repr","type","isinstance","format","open","super"
  ]);

  function escHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightPython(code) {
    let out = "";
    let i = 0;
    const len = code.length;
    let prevWord = "";

    while (i < len) {
      const ch = code[i];

      // Comment
      if (ch === "#") {
        let end = code.indexOf("\n", i);
        if (end < 0) end = len;
        out += `<span class="tok-com">${escHtml(code.slice(i, end))}</span>`;
        i = end;
        continue;
      }

      // Decorator
      if (ch === "@" && (i === 0 || code[i - 1] === "\n" || /\s/.test(code[i - 1]))) {
        let j = i + 1;
        while (j < len && /[a-zA-Z0-9_.]/.test(code[j])) j++;
        out += `<span class="tok-dec">${escHtml(code.slice(i, j))}</span>`;
        i = j;
        continue;
      }

      // String / f-string / triple-quoted string
      let start = i;
      if (/[fFrRbBuU]/.test(ch) && (code[i + 1] === '"' || code[i + 1] === "'")) {
        i++;
      }
      if (code[i] === '"' || code[i] === "'") {
        const q = code[i];
        const triple = code[i + 1] === q && code[i + 2] === q;
        i += triple ? 3 : 1;
        while (i < len) {
          if (code[i] === "\\") { i += 2; continue; }
          if (triple && code[i] === q && code[i + 1] === q && code[i + 2] === q) { i += 3; break; }
          if (!triple && (code[i] === q || code[i] === "\n")) { if (code[i] === q) i++; break; }
          i++;
        }
        out += `<span class="tok-str">${escHtml(code.slice(start, i))}</span>`;
        prevWord = "";
        continue;
      } else {
        i = start;
      }

      // Number
      if (/\d/.test(ch)) {
        let j = i;
        while (j < len && /[0-9a-fA-FxXbBoO._]/.test(code[j])) j++;
        out += `<span class="tok-num">${escHtml(code.slice(i, j))}</span>`;
        i = j;
        prevWord = "";
        continue;
      }

      // Identifier / Keyword / Builtin / Def / Class
      if (/[a-zA-Z_]/.test(ch)) {
        let j = i;
        while (j < len && /[a-zA-Z0-9_]/.test(code[j])) j++;
        const word = code.slice(i, j);
        const safe = escHtml(word);
        if (prevWord === "def") out += `<span class="tok-def">${safe}</span>`;
        else if (prevWord === "class") out += `<span class="tok-cls">${safe}</span>`;
        else if (word === "self" || word === "cls") out += `<span class="tok-self">${safe}</span>`;
        else if (PY_KW.has(word)) out += `<span class="tok-kw">${safe}</span>`;
        else if (PY_BUILTINS.has(word)) out += `<span class="tok-builtin">${safe}</span>`;
        else out += safe;
        prevWord = word;
        i = j;
        continue;
      }

      // Operators
      if ("+-*/%=<>!&|^~:".includes(ch)) {
        out += `<span class="tok-op">${escHtml(ch)}</span>`;
        i++;
        continue;
      }

      out += escHtml(ch);
      if (!/\s/.test(ch)) prevWord = "";
      i++;
    }
    return out + "\n";
  }

  /* ---------------- Tabs & Files ---------------- */
  function renderTabs() {
    elTabsBar.innerHTML = "";
    state.openTabs.forEach(name => {
      const tab = document.createElement("div");
      tab.className = "file-tab" + (name === state.activeFile ? " active" : "");
      tab.setAttribute("role", "tab");
      tab.addEventListener("click", () => switchToFile(name));

      const label = document.createElement("span");
      label.textContent = name;
      tab.appendChild(label);

      if (state.dirty[name]) {
        const dot = document.createElement("span");
        dot.className = "dirty-dot";
        tab.appendChild(dot);
      }

      if (state.openTabs.length > 1) {
        const closeBtn = document.createElement("button");
        closeBtn.className = "tab-close";
        closeBtn.textContent = "×";
        closeBtn.setAttribute("aria-label", "Close " + name);
        closeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          closeTab(name);
        });
        tab.appendChild(closeBtn);
      }
      elTabsBar.appendChild(tab);
    });

    const addBtn = document.createElement("button");
    addBtn.className = "tab-add-btn";
    addBtn.textContent = "+";
    addBtn.title = "New file";
    addBtn.addEventListener("click", createNewFilePrompt);
    elTabsBar.appendChild(addBtn);
  }

  function switchToFile(name) {
    if (!(name in state.files)) return;
    state.activeFile = name;
    if (!state.openTabs.includes(name)) state.openTabs.push(name);
    elTextarea.value = state.files[name];
    elStatusFile.textContent = name;
    updateUndoButtons();
    renderTabs();
    updateEditorView();
    saveState();
  }

  function closeTab(name) {
    const idx = state.openTabs.indexOf(name);
    if (idx < 0) return;
    state.openTabs.splice(idx, 1);
    if (state.openTabs.length === 0) {
      const fallback = Object.keys(state.files)[0];
      state.openTabs.push(fallback);
    }
    if (state.activeFile === name) {
      switchToFile(state.openTabs[Math.max(0, idx - 1)]);
    } else {
      renderTabs();
      saveState();
    }
  }

  function uniqueFileName(base = "untitled") {
    let n = 1;
    let name = `${base}.py`;
    while (name in state.files) { name = `${base}_${n++}.py`; }
    return name;
  }

  function createNewFilePrompt() {
    const suggested = uniqueFileName("script");
    showModal("New Python File", `
      <label style="font-size:13px;color:var(--text-secondary);">File name</label>
      <input id="modal-newfile-name" class="field-input" value="${escHtml(suggested)}" />
    `, [
      { label: "Cancel", cls: "btn-secondary", onClick: closeModal },
      {
        label: "Create", cls: "btn-primary", onClick: () => {
          let name = $("modal-newfile-name").value.trim() || suggested;
          if (!name.includes(".")) name += ".py";
          if (!(name in state.files)) state.files[name] = "# " + name + "\n";
          switchToFile(name);
          closeModal();
          showToast("Created " + name);
        }
      }
    ]);
    setTimeout(() => $("modal-newfile-name")?.select(), 60);
  }

  function saveCurrentFile() {
    state.files[state.activeFile] = elTextarea.value;
    delete state.dirty[state.activeFile];
    renderTabs();
    saveState();
    showToast(`Saved ${state.activeFile}`);
  }

  function saveAsPrompt() {
    showModal("Save As", `
      <input id="modal-saveas-name" class="field-input" value="${escHtml(state.activeFile)}" />
    `, [
      { label: "Cancel", cls: "btn-secondary", onClick: closeModal },
      {
        label: "Save", cls: "btn-primary", onClick: () => {
          let name = $("modal-saveas-name").value.trim();
          if (!name) return;
          if (!name.includes(".")) name += ".py";
          state.files[name] = elTextarea.value;
          delete state.dirty[name];
          switchToFile(name);
          closeModal();
          showToast(`Saved as ${name}`);
        }
      }
    ]);
  }

  /* ---------------- Undo / Redo ---------------- */
  function pushUndo(file, value) {
    if (!undoStacks[file]) undoStacks[file] = [];
    const stack = undoStacks[file];
    if (stack[stack.length - 1] !== value) {
      stack.push(value);
      if (stack.length > 80) stack.shift();
    }
    redoStacks[file] = [];
    updateUndoButtons();
  }

  function updateUndoButtons() {
    const f = state.activeFile;
    $("btn-undo").disabled = !(undoStacks[f] && undoStacks[f].length > 0);
    $("btn-redo").disabled = !(redoStacks[f] && redoStacks[f].length > 0);
  }

  function doUndo() {
    const f = state.activeFile;
    const u = undoStacks[f];
    if (!u || !u.length) return;
    if (!redoStacks[f]) redoStacks[f] = [];
    redoStacks[f].push(elTextarea.value);
    const prev = u.pop();
    elTextarea.value = prev;
    state.files[f] = prev;
    updateUndoButtons();
    updateEditorView();
  }

  function doRedo() {
    const f = state.activeFile;
    const r = redoStacks[f];
    if (!r || !r.length) return;
    if (!undoStacks[f]) undoStacks[f] = [];
    undoStacks[f].push(elTextarea.value);
    const next = r.pop();
    elTextarea.value = next;
    state.files[f] = next;
    updateUndoButtons();
    updateEditorView();
  }

  /* ---------------- Editor Update / Gutter / Active Line / Linter ---------------- */
  function getCursorLineCol() {
    const pos = elTextarea.selectionStart || 0;
    const before = elTextarea.value.slice(0, pos);
    const lines = before.split("\n");
    return { line: lines.length, col: lines[lines.length - 1].length + 1 };
  }

  function updateEditorView() {
    const code = elTextarea.value;
    elHighlight.innerHTML = highlightPython(code);

    const { line, col } = getCursorLineCol();
    elStatusPos.textContent = `Ln ${line}, Col ${col}`;

    const totalLines = code.split("\n").length;
    const gutterWidth = Math.max(36, String(totalLines).length * 9 + 18);
    elGutter.style.minWidth = gutterWidth + "px";
    let gHtml = "";
    for (let i = 1; i <= totalLines; i++) {
      let cls = "gutter-line";
      if (i === line) cls += " active-line";
      if (lastLintLine === i) cls += " has-error";
      gHtml += `<div class="${cls}">${i}</div>`;
    }
    elGutter.innerHTML = gHtml;

    syncScroll();
    updateActiveLineBar(line);

    clearTimeout(lintTimer);
    lintTimer = setTimeout(runLiveLint, 280);
  }

  function updateActiveLineBar(line) {
    const lh = state.settings.fontSize * 1.55;
    const top = 12 + (line - 1) * lh - elTextarea.scrollTop;
    elActiveLine.style.top = top + "px";
    elActiveLine.style.height = lh + "px";
  }

  function syncScroll() {
    elHighlight.scrollTop = elTextarea.scrollTop;
    elHighlight.scrollLeft = elTextarea.scrollLeft;
    elGutter.scrollTop = elTextarea.scrollTop;
    updateActiveLineBar(getCursorLineCol().line);
  }

  function runLiveLint() {
    if (!state.settings.codeAnalysis) {
      elLintStrip.classList.remove("visible");
      lastLintLine = null;
      return;
    }
    const err = window.PydroidEngine.lint(elTextarea.value);
    if (err) {
      lastLintLine = err.line;
      elLintMsg.textContent = "⚠ " + err.message;
      elLintStrip.classList.add("visible");
    } else {
      lastLintLine = null;
      elLintStrip.classList.remove("visible");
    }
    // Update gutter dot without re-highlighting whole file
    elGutter.querySelectorAll(".gutter-line").forEach((d, idx) => {
      d.classList.toggle("has-error", lastLintLine === idx + 1);
    });
  }

  function jumpToLine(lineNum) {
    const lines = elTextarea.value.split("\n");
    const target = Math.max(1, Math.min(lines.length, lineNum));
    let pos = 0;
    for (let i = 0; i < target - 1; i++) pos += lines[i].length + 1;
    elTextarea.focus();
    elTextarea.setSelectionRange(pos, pos);
    const lh = state.settings.fontSize * 1.55;
    elTextarea.scrollTop = Math.max(0, (target - 4) * lh);
    updateEditorView();
  }

  /* ---------------- Extra Symbol Keyboard Bar ---------------- */
  const SYMBOLS = [
    { label: "TAB", val: "TAB", wide: true },
    { label: ":", val: ":" },
    { label: "(", val: "()" },
    { label: ")", val: ")" },
    { label: "[", val: "[]" },
    { label: "]", val: "]" },
    { label: "{", val: "{}" },
    { label: "}", val: "}" },
    { label: "=", val: "=" },
    { label: "+", val: "+" },
    { label: "-", val: "-" },
    { label: "*", val: "*" },
    { label: "/", val: "/" },
    { label: '"', val: '""' },
    { label: "'", val: "''" },
    { label: "_", val: "_" },
    { label: "#", val: "#" },
    { label: "<", val: "<" },
    { label: ">", val: ">" },
    { label: "!", val: "!" },
    { label: ".", val: "." },
    { label: ",", val: "," },
    { label: ";", val: ";" },
    { label: "\\", val: "\\" },
    { label: "←", val: "LEFT", wide: true },
    { label: "→", val: "RIGHT", wide: true }
  ];

  function buildSymbolBar() {
    elSymbolBar.innerHTML = "";
    SYMBOLS.forEach(sym => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sym-key" + (sym.wide ? " wide" : "");
      btn.textContent = sym.label;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        insertSymbol(sym.val);
      });
      elSymbolBar.appendChild(btn);
    });
  }

  function insertSymbol(val) {
    elTextarea.focus();
    const s = elTextarea.selectionStart;
    const e = elTextarea.selectionEnd;
    if (val === "LEFT") { elTextarea.setSelectionRange(Math.max(0, s - 1), Math.max(0, s - 1)); updateEditorView(); return; }
    if (val === "RIGHT") { elTextarea.setSelectionRange(e + 1, e + 1); updateEditorView(); return; }
    pushUndo(state.activeFile, elTextarea.value);
    const indentStr = state.settings.useSpaces ? " ".repeat(state.settings.tabSize) : "\t";
    let ins = val;
    let caretOff = ins.length;
    if (val === "TAB") { ins = indentStr; caretOff = ins.length; }
    else if (val === "()" || val === "[]" || val === "{}" || val === '""' || val === "''") {
      if (s !== e) {
        const selected = elTextarea.value.slice(s, e);
        ins = val[0] + selected + val[1];
        caretOff = ins.length;
      } else {
        caretOff = 1;
      }
    }
    elTextarea.setRangeText(ins, s, e, "end");
    elTextarea.setSelectionRange(s + caretOff, s + caretOff);
    onCodeChanged();
  }

  function onCodeChanged() {
    state.files[state.activeFile] = elTextarea.value;
    state.dirty[state.activeFile] = true;
    renderTabs();
    updateEditorView();
    saveState();
  }

  /* Smart Enter, Auto-indent, Auto-pair, Shortcuts */
  elTextarea.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === "Enter") { e.preventDefault(); runProgram(); return; }
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); saveCurrentFile(); return; }
    if (mod && e.key.toLowerCase() === "f") { e.preventDefault(); openFindBar(); return; }
    if (mod && e.key.toLowerCase() === "z" && !e.shiftKey) { e.preventDefault(); doUndo(); return; }
    if (mod && ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y")) { e.preventDefault(); doRedo(); return; }

    if (e.key === "Tab") {
      e.preventDefault();
      insertSymbol("TAB");
      return;
    }

    if (e.key === "Enter" && state.settings.autoIndent) {
      e.preventDefault();
      pushUndo(state.activeFile, elTextarea.value);
      const s = elTextarea.selectionStart;
      const before = elTextarea.value.slice(0, s);
      const lineStart = before.lastIndexOf("\n") + 1;
      const curLine = before.slice(lineStart);
      const match = curLine.match(/^([ \t]*)/);
      let indent = match ? match[1] : "";
      const trimmed = curLine.trim();
      const unit = state.settings.useSpaces ? " ".repeat(state.settings.tabSize) : "\t";
      if (trimmed.endsWith(":")) indent += unit;
      else if (/^(return|pass|break|continue|raise)\b/.test(trimmed) && indent.length >= unit.length) {
        indent = indent.slice(0, indent.length - unit.length);
      }
      const ins = "\n" + indent;
      elTextarea.setRangeText(ins, s, elTextarea.selectionEnd, "end");
      onCodeChanged();
      return;
    }
  });

  elTextarea.addEventListener("input", () => {
    onCodeChanged();
  });
  elTextarea.addEventListener("beforeinput", () => {
    pushUndo(state.activeFile, elTextarea.value);
  });
  elTextarea.addEventListener("scroll", syncScroll);
  elTextarea.addEventListener("click", updateEditorView);
  elTextarea.addEventListener("keyup", updateEditorView);

  /* ---------------- Comment / Format / Find / Goto ---------------- */
  function toggleComment() {
    pushUndo(state.activeFile, elTextarea.value);
    const val = elTextarea.value;
    const s = elTextarea.selectionStart;
    const e = elTextarea.selectionEnd;
    const lineStart = val.lastIndexOf("\n", s - 1) + 1;
    let lineEnd = val.indexOf("\n", e);
    if (lineEnd < 0) lineEnd = val.length;
    const block = val.slice(lineStart, lineEnd).split("\n");
    const allCommented = block.every(l => l.trim() === "" || l.trimStart().startsWith("#"));
    const next = block.map(l => {
      if (l.trim() === "") return l;
      if (allCommented) return l.replace(/^(\s*)#\s?/, "$1");
      return "# " + l;
    }).join("\n");
    elTextarea.setRangeText(next, lineStart, lineEnd, "select");
    onCodeChanged();
  }

  function formatCode() {
    pushUndo(state.activeFile, elTextarea.value);
    const lines = elTextarea.value.split("\n").map(l => l.replace(/\s+$/, ""));
    // Normalize tabs to 4 spaces if useSpaces
    const normalized = state.settings.useSpaces
      ? lines.map(l => l.replace(/\t/g, " ".repeat(state.settings.tabSize)))
      : lines;
    elTextarea.value = normalized.join("\n").trimEnd() + "\n";
    onCodeChanged();
    showToast("Code formatted");
  }

  function openFindBar() {
    $("find-bar").classList.add("open");
    $("find-input").focus();
    updateFindMatches();
  }

  function updateFindMatches() {
    const q = $("find-input").value;
    findMatches = [];
    findIdx = -1;
    if (q) {
      const hay = elTextarea.value;
      let idx = 0;
      while ((idx = hay.indexOf(q, idx)) >= 0) {
        findMatches.push({ start: idx, end: idx + q.length });
        idx += Math.max(1, q.length);
      }
      if (findMatches.length) findIdx = 0;
    }
    $("find-count").textContent = findMatches.length ? `${findIdx + 1}/${findMatches.length}` : "0/0";
  }

  function selectMatch(delta) {
    if (!findMatches.length) return;
    findIdx = (findIdx + delta + findMatches.length) % findMatches.length;
    const m = findMatches[findIdx];
    elTextarea.focus();
    elTextarea.setSelectionRange(m.start, m.end);
    $("find-count").textContent = `${findIdx + 1}/${findMatches.length}`;
    updateEditorView();
  }

  /* ---------------- Program Execution Console ---------------- */
  function appendConsoleLine(container, text, cls = "console-line-out", errLine = null) {
    const span = document.createElement("span");
    span.className = cls;
    if (errLine && cls === "console-line-err") {
      span.innerHTML = escHtml(text).replace(/(line \d+)/g, `<span class="console-err-link" data-line="${errLine}">$1</span>`);
      span.querySelectorAll(".console-err-link").forEach(lnk => {
        lnk.addEventListener("click", () => {
          closePanel("panel-console");
          jumpToLine(parseInt(lnk.dataset.line, 10));
        });
      });
    } else {
      span.textContent = text;
    }
    container.appendChild(span);
    container.scrollTop = container.scrollHeight;
  }

  function appendCanvasToConsole(container, canvas, label) {
    const wrap = document.createElement("div");
    wrap.className = "console-canvas-wrap";
    const cap = document.createElement("div");
    cap.className = "console-line-sys";
    cap.style.fontSize = "12px";
    cap.textContent = `[${label}]`;
    wrap.appendChild(cap);
    wrap.appendChild(canvas);
    container.appendChild(wrap);
    container.scrollTop = container.scrollHeight;
  }

  function appendGuiToConsole(container, tk) {
    const wrap = document.createElement("div");
    wrap.className = "console-canvas-wrap";
    const win = document.createElement("div");
    win.className = "console-gui-preview";
    const tb = document.createElement("div");
    tb.className = "console-gui-titlebar";
    tb.textContent = tk.title || "tk";
    const body = document.createElement("div");
    body.className = "console-gui-content";
    tk.items.forEach(item => {
      if (item.type === "label") {
        const el = document.createElement("div");
        el.textContent = item.text;
        body.appendChild(el);
      } else if (item.type === "entry") {
        const el = document.createElement("input");
        el.className = "console-gui-entry";
        el.placeholder = item.placeholder;
        body.appendChild(el);
      } else if (item.type === "button") {
        const el = document.createElement("button");
        el.className = "console-gui-btn";
        el.textContent = item.text;
        el.addEventListener("click", () => showToast(`Clicked: ${item.text}`));
        body.appendChild(el);
      }
    });
    win.appendChild(tb);
    win.appendChild(body);
    wrap.appendChild(win);
    container.appendChild(wrap);
    container.scrollTop = container.scrollHeight;
  }

  async function runProgram() {
    const code = elTextarea.value;
    state.files[state.activeFile] = code;
    saveState();

    const out = $("console-output");
    out.innerHTML = "";
    $("console-title").textContent = state.activeFile;
    $("console-status-msg").textContent = "Running...";
    $("console-input-row").style.display = "none";
    openPanel("panel-console");

    const io = {
      onStdout: (txt) => appendConsoleLine(out, txt, "console-line-out"),
      onStderr: (txt, line) => appendConsoleLine(out, txt, "console-line-err", line),
      onCanvas: (c, label) => appendCanvasToConsole(out, c, label),
      onGui: (tk) => appendGuiToConsole(out, tk),
      listFiles: () => Object.keys(state.files),
      onInput: (prompt) => new Promise((resolve) => {
        $("console-input-prompt").textContent = prompt ? ">" : "input:";
        $("console-input-row").style.display = "flex";
        const inp = $("console-input");
        inp.value = "";
        setTimeout(() => inp.focus(), 40);
        pendingInputResolve = (val) => {
          $("console-input-row").style.display = "none";
          appendConsoleLine(out, val + "\n", "console-line-prompt");
          resolve(val);
        };
      })
    };

    const res = await window.PydroidEngine.run(code, state.activeFile, io);
    $("console-engine-badge").textContent = res.engine;
    const footer = `\n[Program finished in ${res.ms} ms]`;
    appendConsoleLine(out, footer, res.ok ? "console-line-dim" : "console-line-err");
    $("console-status-msg").textContent = res.ok ? `Finished (${res.ms} ms)` : `Exited with error`;
  }

  function submitConsoleInput() {
    if (!pendingInputResolve) return;
    const val = $("console-input").value;
    const fn = pendingInputResolve;
    pendingInputResolve = null;
    fn(val);
  }

  /* ---------------- Interpreter (REPL) ---------------- */
  function initRepl() {
    const out = $("repl-output");
    if (!replInstance) {
      out.innerHTML = "";
      appendConsoleLine(out, "Python 3.12.0 (Pydroid 3 iOS Interactive Shell)\nType Python expressions or statements below.\n\n", "console-line-sys");
      replInstance = window.PydroidEngine.createRepl({
        onStdout: (t) => appendConsoleLine(out, t, "console-line-out"),
        onStderr: (t) => appendConsoleLine(out, t, "console-line-err"),
        onCanvas: (c, l) => appendCanvasToConsole(out, c, l),
        onGui: (tk) => appendGuiToConsole(out, tk),
        onInput: async () => ""
      });
    }
    setTimeout(() => $("repl-input").focus(), 100);
  }

  async function runReplLine() {
    const inp = $("repl-input");
    const cmd = inp.value;
    if (!cmd.trim()) return;
    inp.value = "";
    replHistory.push(cmd);
    replHistIdx = replHistory.length;
    const out = $("repl-output");
    appendConsoleLine(out, ">>> " + cmd + "\n", "console-line-prompt");
    try {
      await replInstance.run(cmd, "<stdin>", true);
    } catch (err) {
      appendConsoleLine(out, `${err.pyType || "Error"}: ${err.message}\n`, "console-line-err");
    }
  }

  /* ---------------- Terminal Emulator ---------------- */
  function initTerminal() {
    const out = $("term-output");
    if (!out.dataset.init) {
      out.dataset.init = "1";
      appendConsoleLine(out, "Pydroid 3 Terminal (iOS Sandbox)\nType 'help' for available commands.\n\n", "console-line-ok");
    }
    setTimeout(() => $("term-input").focus(), 100);
  }

  async function execTermCmd() {
    const inp = $("term-input");
    const raw = inp.value.trim();
    if (!raw) return;
    inp.value = "";
    termHistory.push(raw);
    termHistIdx = termHistory.length;
    const out = $("term-output");
    appendConsoleLine(out, "$ " + raw + "\n", "console-line-ok");

    const parts = raw.split(/\s+/);
    const cmd = parts[0];
    const args = parts.slice(1);

    if (cmd === "clear") { out.innerHTML = ""; return; }
    if (cmd === "help") {
      appendConsoleLine(out, "Commands: ls, cat <file>, touch <file>, rm <file>, pwd, whoami, uname, echo, python3 <file>, pip list, pip install <pkg>, clear, help\n", "console-line-dim");
      return;
    }
    if (cmd === "ls") {
      appendConsoleLine(out, Object.keys(state.files).join("  ") + "\n");
      return;
    }
    if (cmd === "pwd") { appendConsoleLine(out, "/home/pydroid3\n"); return; }
    if (cmd === "whoami") { appendConsoleLine(out, "ios_developer\n"); return; }
    if (cmd === "uname") { appendConsoleLine(out, "Pydroid3-iOS 3.12 arm64 WebKit\n"); return; }
    if (cmd === "echo") { appendConsoleLine(out, args.join(" ") + "\n"); return; }
    if (cmd === "cat") {
      const f = args[0];
      if (!f || !(f in state.files)) appendConsoleLine(out, `cat: ${f || ""}: No such file\n`, "console-line-err");
      else appendConsoleLine(out, state.files[f] + "\n");
      return;
    }
    if (cmd === "touch") {
      const f = args[0];
      if (!f) appendConsoleLine(out, "usage: touch <filename>\n", "console-line-err");
      else { if (!(f in state.files)) state.files[f] = ""; saveState(); renderTabs(); appendConsoleLine(out, `created ${f}\n`, "console-line-dim"); }
      return;
    }
    if (cmd === "rm") {
      const f = args[0];
      if (!f || !(f in state.files)) appendConsoleLine(out, `rm: ${f || ""}: No such file\n`, "console-line-err");
      else if (Object.keys(state.files).length <= 1) appendConsoleLine(out, "rm: cannot remove last file\n", "console-line-err");
      else { delete state.files[f]; closeTab(f); saveState(); appendConsoleLine(out, `removed ${f}\n`, "console-line-dim"); }
      return;
    }
    if (cmd === "python" || cmd === "python3") {
      if (!args[0] || args[0] === "-V" || args[0] === "--version") {
        appendConsoleLine(out, "Python 3.12.0 (Pydroid 3 iOS)\n");
        return;
      }
      const f = args[0];
      if (!(f in state.files)) { appendConsoleLine(out, `python3: can't open file '${f}': No such file\n`, "console-line-err"); return; }
      await window.PydroidEngine.run(state.files[f], f, {
        onStdout: (t) => appendConsoleLine(out, t),
        onStderr: (t) => appendConsoleLine(out, t, "console-line-err"),
        onCanvas: (c, l) => appendCanvasToConsole(out, c, l),
        onGui: (tk) => appendGuiToConsole(out, tk),
        onInput: async () => ""
      });
      return;
    }
    if (cmd === "pip" || cmd === "pip3") {
      if (args[0] === "list") {
        const lines = [...BUILTIN_LIBS.map(l => `${l.name.padEnd(20)} ${l.version}`), ...state.installed.map(l => `${l.name.padEnd(20)} ${l.version}`)];
        appendConsoleLine(out, "Package              Version\n-------------------- --------\n" + lines.join("\n") + "\n");
      } else if (args[0] === "install" && args[1]) {
        appendConsoleLine(out, `Installing ${args[1]}...\n`, "console-line-sys");
        const res = await installPipPackage(args[1], (m) => appendConsoleLine(out, m + "\n", "console-line-dim"));
        if (res) appendConsoleLine(out, `Successfully installed ${args[1]}\n`, "console-line-ok");
      } else {
        appendConsoleLine(out, "usage: pip list | pip install <package>\n", "console-line-dim");
      }
      return;
    }
    appendConsoleLine(out, `sh: ${cmd}: command not found\n`, "console-line-err");
  }

  /* ---------------- Pip Manager ---------------- */
  async function installPipPackage(pkgName, onLog) {
    const clean = pkgName.trim().toLowerCase();
    if (!clean) return false;
    try {
      const res = await window.PydroidEngine.installPackage(clean, onLog);
      const known = QUICK_PACKAGES.find(p => p.name === clean);
      if (!state.installed.some(p => p.name === clean)) {
        state.installed.push({
          name: clean,
          version: known ? known.version : "latest",
          desc: known ? known.desc : (res.mode === "pyodide" ? "Installed via micropip" : "Registered package (enable CPython WASM for binary wheels)")
        });
        saveState();
      }
      showToast(`Installed ${clean}`);
      if ($("panel-pip").classList.contains("open")) renderPip();
      return true;
    } catch (err) {
      if (onLog) onLog("Error: " + (err.message || err));
      showToast("Install failed: " + clean);
      return false;
    }
  }

  function renderPip() {
    const body = $("pip-body");
    document.querySelectorAll("[data-pip-tab]").forEach(b => b.classList.toggle("active", b.dataset.pipTab === currentPipTab));

    if (currentPipTab === "install") {
      body.innerHTML = `
        <div class="pip-content">
          <div class="pip-card">
            <div class="list-item-title">Install Python package</div>
            <div class="list-item-desc">${window.PydroidEngine.isPyodideReady() ? "CPython WebAssembly active — real micropip installation!" : "Offline mode — tap 'Enable CPython WebAssembly' in Menu for real PyPI packages."}</div>
            <div class="pip-row">
              <input id="pip-pkg-input" class="field-input" placeholder="Library name (e.g. sympy, numpy)" />
              <button id="pip-install-btn" class="btn-primary">INSTALL</button>
            </div>
            <div id="pip-log" style="font-family:var(--font-mono);font-size:12px;color:var(--text-secondary);white-space:pre-wrap;"></div>
          </div>
        </div>
      `;
      $("pip-install-btn").addEventListener("click", async () => {
        const name = $("pip-pkg-input").value.trim();
        if (!name) return;
        $("pip-log").textContent = `> pip install ${name}\nCollecting ${name}...`;
        await installPipPackage(name, (m) => { $("pip-log").textContent += "\n" + m; });
        $("pip-log").textContent += `\nDone! (${name})`;
      });
    } else if (currentPipTab === "quick") {
      body.innerHTML = `<div class="pip-content">${QUICK_PACKAGES.map(p => {
        const done = state.installed.some(i => i.name === p.name);
        return `
          <div class="list-item-card">
            <div class="list-item-info">
              <div class="list-item-title">${escHtml(p.name)} <span style="font-weight:400;font-size:12px;color:var(--text-secondary);">v${p.version}</span></div>
              <div class="list-item-desc">${escHtml(p.desc)}</div>
            </div>
            ${done
              ? `<span class="badge">Installed</span>`
              : `<button class="btn-primary" style="height:34px;padding:0 14px;" data-quick-install="${escHtml(p.name)}">Install</button>`}
          </div>`;
      }).join("")}</div>`;
      body.querySelectorAll("[data-quick-install]").forEach(b => {
        b.addEventListener("click", () => installPipPackage(b.dataset.quickInstall));
      });
    } else if (currentPipTab === "libraries") {
      const rows = [
        ...state.installed.map(p => `
          <div class="list-item-card">
            <div class="list-item-info">
              <div class="list-item-title">${escHtml(p.name)} <span class="badge">${escHtml(p.version)}</span></div>
              <div class="list-item-desc">${escHtml(p.desc)}</div>
            </div>
            <button class="btn-secondary btn-danger" data-uninstall="${escHtml(p.name)}">Remove</button>
          </div>`),
        ...BUILTIN_LIBS.map(p => `
          <div class="list-item-card">
            <div class="list-item-info">
              <div class="list-item-title">${escHtml(p.name)} <span class="badge builtin">${escHtml(p.version)}</span></div>
              <div class="list-item-desc">${escHtml(p.desc)}</div>
            </div>
          </div>`)
      ];
      body.innerHTML = `<div class="pip-content">${rows.join("")}</div>`;
      body.querySelectorAll("[data-uninstall]").forEach(b => {
        b.addEventListener("click", () => {
          state.installed = state.installed.filter(x => x.name !== b.dataset.uninstall);
          saveState();
          renderPip();
          showToast(`Removed ${b.dataset.uninstall}`);
        });
      });
    } else if (currentPipTab === "search") {
      body.innerHTML = `
        <div class="pip-content">
          <input id="pip-search-input" class="field-input" placeholder="Search PyPI catalog..." />
          <div id="pip-search-results" style="display:flex;flex-direction:column;gap:8px;"></div>
        </div>`;
      const updateSearch = () => {
        const q = $("pip-search-input").value.trim().toLowerCase();
        const matches = QUICK_PACKAGES.filter(p => !q || p.name.includes(q) || p.desc.toLowerCase().includes(q));
        $("pip-search-results").innerHTML = matches.length
          ? matches.map(p => `
            <div class="list-item-card">
              <div class="list-item-info">
                <div class="list-item-title">${escHtml(p.name)}</div>
                <div class="list-item-desc">${escHtml(p.desc)}</div>
              </div>
              <button class="btn-primary" style="height:34px;padding:0 12px;" data-search-install="${escHtml(p.name)}">Install</button>
            </div>`).join("")
          : `<div class="list-item-desc">No matches in offline catalog.</div>`;
        $("pip-search-results").querySelectorAll("[data-search-install]").forEach(b => {
          b.addEventListener("click", () => installPipPackage(b.dataset.searchInstall));
        });
      };
      $("pip-search-input").addEventListener("input", updateSearch);
      updateSearch();
    }
  }

  /* ---------------- Samples Browser ---------------- */
  function renderSamples() {
    const body = $("samples-body");
    body.innerHTML = window.PYDROID_SAMPLES.map((cat, ci) => `
      <div class="samples-cat">${escHtml(cat.category)}</div>
      ${cat.items.map((item, ii) => `
        <div class="sample-card">
          <div class="list-item-info">
            <div class="list-item-title">${escHtml(item.name)}</div>
            <div class="list-item-desc">${escHtml(item.desc)} · <code>${escHtml(item.file)}</code></div>
          </div>
          <button class="btn-primary" style="height:34px;padding:0 14px;" data-sample="${ci}:${ii}">Open</button>
        </div>
      `).join("")}
    `).join("");
    body.querySelectorAll("[data-sample]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [ci, ii] = btn.dataset.sample.split(":").map(Number);
        const item = window.PYDROID_SAMPLES[ci].items[ii];
        state.files[item.file] = item.code;
        delete state.dirty[item.file];
        switchToFile(item.file);
        closePanel("panel-samples");
        showToast(`Opened ${item.file}`);
      });
    });
  }

  /* ---------------- Settings Panel ---------------- */
  function renderSettings() {
    const s = state.settings;
    $("settings-body").innerHTML = `
      <div class="settings-group-title">Appearance</div>
      <div class="settings-card">
        <div class="setting-row">
          <div><div class="setting-label">Editor Theme</div><div class="setting-sub">Match Android Pydroid 3 themes</div></div>
          <select id="set-theme" class="setting-select">
            ${THEMES.map(t => `<option value="${t.id}" ${s.theme === t.id ? "selected" : ""}>${t.label}</option>`).join("")}
          </select>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Interface Language</div><div class="setting-sub">English or Arabic menu labels</div></div>
          <select id="set-lang" class="setting-select">
            <option value="en" ${s.lang === "en" ? "selected" : ""}>English</option>
            <option value="ar" ${s.lang === "ar" ? "selected" : ""}>العربية</option>
          </select>
        </div>
      </div>

      <div class="settings-group-title">Editor</div>
      <div class="settings-card">
        <div class="setting-row">
          <div><div class="setting-label">Font Size</div><div class="setting-sub">${s.fontSize}px monospace</div></div>
          <select id="set-fontsize" class="setting-select">
            ${[11,12,13,14,15,16,18,20,22].map(n => `<option value="${n}" ${s.fontSize === n ? "selected" : ""}>${n}px</option>`).join("")}
          </select>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Tab Width</div><div class="setting-sub">Indentation width</div></div>
          <select id="set-tabsize" class="setting-select">
            ${[2,4,8].map(n => `<option value="${n}" ${s.tabSize === n ? "selected" : ""}>${n}</option>`).join("")}
          </select>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Use spaces for tabs</div></div>
          <label class="switch"><input id="set-spaces" type="checkbox" ${s.useSpaces ? "checked" : ""}><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Auto-indent</div><div class="setting-sub">Indent automatically after ':'</div></div>
          <label class="switch"><input id="set-autoindent" type="checkbox" ${s.autoIndent ? "checked" : ""}><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Line numbers</div></div>
          <label class="switch"><input id="set-linenums" type="checkbox" ${s.lineNumbers ? "checked" : ""}><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Word wrap</div></div>
          <label class="switch"><input id="set-wrap" type="checkbox" ${s.wordWrap ? "checked" : ""}><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">Highlight current line</div></div>
          <label class="switch"><input id="set-activeline" type="checkbox" ${s.highlightActiveLine ? "checked" : ""}><span class="slider"></span></label>
        </div>
      </div>

      <div class="settings-group-title">Code Analysis</div>
      <div class="settings-card">
        <div class="setting-row">
          <div><div class="setting-label">Real-time syntax check</div><div class="setting-sub">Show red gutter dots on errors</div></div>
          <label class="switch"><input id="set-lint" type="checkbox" ${s.codeAnalysis ? "checked" : ""}><span class="slider"></span></label>
        </div>
      </div>

      <div style="margin-top:18px;display:flex;justify-content:center;">
        <button id="set-reset" class="btn-secondary btn-danger">Reset Defaults</button>
      </div>
    `;

    $("set-theme").addEventListener("change", (e) => { state.settings.theme = e.target.value; applySettings(); saveState(); });
    $("set-lang").addEventListener("change", (e) => { state.settings.lang = e.target.value; applySettings(); saveState(); });
    $("set-fontsize").addEventListener("change", (e) => { state.settings.fontSize = Number(e.target.value); applySettings(); saveState(); renderSettings(); });
    $("set-tabsize").addEventListener("change", (e) => { state.settings.tabSize = Number(e.target.value); applySettings(); saveState(); });
    $("set-spaces").addEventListener("change", (e) => { state.settings.useSpaces = e.target.checked; saveState(); });
    $("set-autoindent").addEventListener("change", (e) => { state.settings.autoIndent = e.target.checked; saveState(); });
    $("set-linenums").addEventListener("change", (e) => { state.settings.lineNumbers = e.target.checked; applySettings(); saveState(); });
    $("set-wrap").addEventListener("change", (e) => { state.settings.wordWrap = e.target.checked; applySettings(); saveState(); });
    $("set-activeline").addEventListener("change", (e) => { state.settings.highlightActiveLine = e.target.checked; applySettings(); saveState(); });
    $("set-lint").addEventListener("change", (e) => { state.settings.codeAnalysis = e.target.checked; runLiveLint(); saveState(); });
    $("set-reset").addEventListener("click", () => {
      state.settings = Object.assign({}, DEFAULT_SETTINGS);
      applySettings(); saveState(); renderSettings(); showToast("Defaults restored");
    });
  }

  /* ---------------- File Manager / Share / Install / About Modals ---------------- */
  function openFileManagerModal() {
    const names = Object.keys(state.files);
    showModal("File Manager", `
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button id="fm-new" class="btn-primary" style="height:34px;padding:0 12px;">+ New</button>
        <button id="fm-import" class="btn-secondary" style="height:34px;">Import .py</button>
        <button id="fm-export" class="btn-secondary" style="height:34px;">Export current</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
        ${names.map(n => `
          <div class="file-list-row ${n === state.activeFile ? "active" : ""}">
            <button style="text-align:start;font-weight:500;flex:1;overflow:hidden;text-overflow:ellipsis;" data-fm-open="${escHtml(n)}">${escHtml(n)}</button>
            <button class="btn-secondary" style="height:28px;padding:0 9px;font-size:12px;" data-fm-ren="${escHtml(n)}">Rename</button>
            ${names.length > 1 ? `<button class="btn-secondary btn-danger" style="height:28px;padding:0 9px;font-size:12px;" data-fm-del="${escHtml(n)}">Del</button>` : ""}
          </div>
        `).join("")}
      </div>
    `, [{ label: "Close", cls: "btn-secondary", onClick: closeModal }]);

    $("fm-new").addEventListener("click", () => { closeModal(); createNewFilePrompt(); });
    $("fm-import").addEventListener("click", () => { $("import-file-input").click(); });
    $("fm-export").addEventListener("click", () => exportFile(state.activeFile, elTextarea.value));
    $("modal-body").querySelectorAll("[data-fm-open]").forEach(b => b.addEventListener("click", () => { switchToFile(b.dataset.fmOpen); closeModal(); }));
    $("modal-body").querySelectorAll("[data-fm-ren]").forEach(b => b.addEventListener("click", () => {
      const old = b.dataset.fmRen;
      const next = prompt("Rename file:", old);
      if (next && next.trim() && next !== old) {
        const clean = next.trim();
        state.files[clean] = state.files[old];
        delete state.files[old];
        state.openTabs = state.openTabs.map(t => t === old ? clean : t);
        if (state.activeFile === old) state.activeFile = clean;
        saveState(); renderTabs(); openFileManagerModal();
      }
    }));
    $("modal-body").querySelectorAll("[data-fm-del]").forEach(b => b.addEventListener("click", () => {
      const target = b.dataset.fmDel;
      delete state.files[target];
      closeTab(target);
      saveState();
      openFileManagerModal();
    }));
  }

  function exportFile(name, content) {
    const blob = new Blob([content], { type: "text/x-python;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    showToast("Downloaded " + name);
  }

  function openShareModal() {
    showModal("Share " + state.activeFile, `
      <div style="font-size:13px;color:var(--text-secondary);">Share your script via iOS Share Sheet, copy to clipboard, or download as a <code>.py</code> file.</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
        <button id="sh-copy" class="btn-primary">Copy Code to Clipboard</button>
        <button id="sh-download" class="btn-secondary" style="height:40px;">Download ${escHtml(state.activeFile)}</button>
        <button id="sh-native" class="btn-secondary" style="height:40px;">Open iOS Share Sheet</button>
      </div>
    `, [{ label: "Close", cls: "btn-secondary", onClick: closeModal }]);
    $("sh-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(elTextarea.value); showToast("Code copied!"); }
      catch (_) { showToast("Copy unavailable"); }
      closeModal();
    });
    $("sh-download").addEventListener("click", () => { exportFile(state.activeFile, elTextarea.value); closeModal(); });
    $("sh-native").addEventListener("click", async () => {
      if (navigator.share) {
        try { await navigator.share({ title: state.activeFile, text: elTextarea.value }); } catch (_) {}
      } else {
        showToast("Use Safari on iPhone for Share Sheet");
      }
      closeModal();
    });
  }

  function openInstallIosModal() {
    showModal("Install Pydroid 3 on iPhone / تثبيت على الآيفون", `
      <div class="rtl-ui" style="display:flex;flex-direction:column;gap:8px;">
        <div class="ios-step"><span class="ios-step-num">1</span><div>افتح التطبيق في متصفح <strong>Safari</strong> على جهاز iPhone أو iPad.</div></div>
        <div class="ios-step"><span class="ios-step-num">2</span><div>اضغط على زر <strong>المشاركة (Share ⬆︎)</strong> أسفل الشاشة.</div></div>
        <div class="ios-step"><span class="ios-step-num">3</span><div>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</div></div>
        <div class="ios-step"><span class="ios-step-num">4</span><div>اضغط <strong>إضافة (Add)</strong> — سيظهر تطبيق <strong>Pydroid 3</strong> بأيقونته الأصلية ويعمل بملء الشاشة بدون شريط المتصفح وأوفلاين!</div></div>
      </div>
      <div style="font-size:12px;color:var(--text-secondary);margin-top:6px;">
        Tip: Developers with Xcode/macOS can also package this project as a native <code>.ipa</code> using the included <code>capacitor.config.json</code> and <code>BUILD_IPA.md</code>.
      </div>
    `, [{ label: "Got it", cls: "btn-primary", onClick: closeModal }]);
  }

  function openAboutModal() {
    showModal("About Pydroid 3 (iOS)", `
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="icons/icon-192.png" alt="Pydroid 3" style="width:52px;height:52px;border-radius:12px;" />
        <div>
          <div style="font-weight:700;font-size:16px;">Pydroid 3 — IDE for Python 3</div>
          <div style="font-size:12px;color:var(--text-secondary);">iOS Edition · PWA + CPython 3.12</div>
        </div>
      </div>
      <p style="font-size:13px;color:var(--text-secondary);margin:6px 0 0;">
        Includes syntax highlighting, multi-file tabs, undo/redo, live syntax checker, extra symbol keyboard bar, interactive REPL, Terminal emulator, Pip manager, Samples library, Turtle graphics, Matplotlib charts, Tkinter preview, and 6 authentic editor themes.
      </p>
    `, [{ label: "Close", cls: "btn-primary", onClick: closeModal }]);
  }

  /* ---------------- Drawer, Panels & Modal Helpers ---------------- */
  function openDrawer() {
    $("nav-drawer").classList.add("open");
    $("drawer-backdrop").classList.add("open");
  }
  function closeDrawer() {
    $("nav-drawer").classList.remove("open");
    $("drawer-backdrop").classList.remove("open");
  }
  function openPanel(id) {
    $(id).classList.add("open");
  }
  function closePanel(id) {
    $(id).classList.remove("open");
    if (id === "panel-console" && pendingInputResolve) {
      const fn = pendingInputResolve;
      pendingInputResolve = null;
      fn("");
    }
  }
  function showModal(title, html, buttons = []) {
    $("modal-title").textContent = title;
    $("modal-body").innerHTML = html;
    const foot = $("modal-footer");
    foot.innerHTML = "";
    buttons.forEach(b => {
      const el = document.createElement("button");
      el.className = b.cls || "btn-secondary";
      el.textContent = b.label;
      el.addEventListener("click", b.onClick);
      foot.appendChild(el);
    });
    $("modal-backdrop").classList.add("open");
  }
  function closeModal() {
    $("modal-backdrop").classList.remove("open");
  }

  /* ---------------- Enable Pyodide ---------------- */
  async function activatePyodide() {
    const dot = $("engine-dot");
    const dDot = $("drawer-engine-dot");
    dot.className = "engine-dot loading";
    dDot.className = "engine-dot loading";
    $("engine-status-text").textContent = "Loading CPython...";
    const ok = await window.PydroidEngine.enablePyodide((msg) => {
      showToast(msg);
      $("drawer-engine-label").textContent = msg;
    });
    if (ok) {
      dot.className = "engine-dot";
      dDot.className = "engine-dot";
      $("engine-status-text").textContent = "CPython 3.12 (WASM)";
      $("drawer-engine-label").textContent = "CPython 3.12 (WASM)";
    } else {
      dot.className = "engine-dot offline";
      dDot.className = "engine-dot offline";
      $("engine-status-text").textContent = "Python 3.12 ready";
      $("drawer-engine-label").textContent = "Offline Python 3.12";
    }
  }

  /* ---------------- Event Wiring ---------------- */
  $("btn-drawer").addEventListener("click", openDrawer);
  $("drawer-backdrop").addEventListener("click", closeDrawer);
  $("btn-undo").addEventListener("click", doUndo);
  $("btn-redo").addEventListener("click", doRedo);
  $("btn-files").addEventListener("click", openFileManagerModal);
  $("fab-run").addEventListener("click", runProgram);
  $("lint-jump").addEventListener("click", () => { if (lastLintLine) jumpToLine(lastLintLine); });

  $("btn-more").addEventListener("click", (e) => {
    e.stopPropagation();
    $("more-menu").classList.toggle("open");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#more-menu") && !e.target.closest("#btn-more")) {
      $("more-menu").classList.remove("open");
    }
  });

  $("more-menu").querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      $("more-menu").classList.remove("open");
      const act = btn.dataset.action;
      if (act === "save") saveCurrentFile();
      else if (act === "save-as") saveAsPrompt();
      else if (act === "new-file") createNewFilePrompt();
      else if (act === "find") openFindBar();
      else if (act === "goto") {
        showModal("Go to line", `<input id="goto-input" class="field-input" type="number" min="1" placeholder="Line number..." />`, [
          { label: "Cancel", cls: "btn-secondary", onClick: closeModal },
          { label: "Go", cls: "btn-primary", onClick: () => { jumpToLine(parseInt($("goto-input").value, 10) || 1); closeModal(); } }
        ]);
        setTimeout(() => $("goto-input")?.focus(), 60);
      } else if (act === "comment") toggleComment();
      else if (act === "format") formatCode();
      else if (act === "analyze") {
        runLiveLint();
        showToast(lastLintLine ? elLintMsg.textContent : "✓ No syntax errors found!");
      } else if (act === "wrap") { state.settings.wordWrap = !state.settings.wordWrap; applySettings(); saveState(); }
      else if (act === "theme-cycle") {
        const idx = THEMES.findIndex(t => t.id === state.settings.theme);
        state.settings.theme = THEMES[(idx + 1) % THEMES.length].id;
        applySettings(); saveState();
      } else if (act === "lang-toggle") {
        state.settings.lang = state.settings.lang === "en" ? "ar" : "en";
        applyI18n(); saveState();
      } else if (act === "install-ios") openInstallIosModal();
      else if (act === "share") openShareModal();
    });
  });

  $("nav-drawer").querySelectorAll("[data-nav]").forEach(btn => {
    btn.addEventListener("click", () => {
      closeDrawer();
      const nav = btn.dataset.nav;
      if (nav === "interpreter") { openPanel("panel-repl"); initRepl(); }
      else if (nav === "terminal") { openPanel("panel-terminal"); initTerminal(); }
      else if (nav === "pip") { openPanel("panel-pip"); renderPip(); }
      else if (nav === "share") openShareModal();
      else if (nav === "samples") { openPanel("panel-samples"); renderSamples(); }
      else if (nav === "files") openFileManagerModal();
      else if (nav === "settings") { openPanel("panel-settings"); renderSettings(); }
      else if (nav === "install-ios") openInstallIosModal();
      else if (nav === "load-pyodide") activatePyodide();
      else if (nav === "about") openAboutModal();
    });
  });

  document.querySelectorAll("[data-close-panel]").forEach(b => {
    b.addEventListener("click", () => closePanel(b.dataset.closePanel));
  });

  document.querySelectorAll("[data-pip-tab]").forEach(b => {
    b.addEventListener("click", () => { currentPipTab = b.dataset.pipTab; renderPip(); });
  });

  // Find bar events
  $("find-input").addEventListener("input", updateFindMatches);
  $("btn-find-next").addEventListener("click", () => selectMatch(1));
  $("btn-find-prev").addEventListener("click", () => selectMatch(-1));
  $("btn-find-close").addEventListener("click", () => $("find-bar").classList.remove("open"));
  $("btn-replace-one").addEventListener("click", () => {
    if (!findMatches.length || findIdx < 0) return;
    pushUndo(state.activeFile, elTextarea.value);
    const m = findMatches[findIdx];
    elTextarea.setRangeText($("replace-input").value, m.start, m.end, "end");
    onCodeChanged();
    updateFindMatches();
  });
  $("btn-replace-all").addEventListener("click", () => {
    const q = $("find-input").value;
    if (!q) return;
    pushUndo(state.activeFile, elTextarea.value);
    elTextarea.value = elTextarea.value.split(q).join($("replace-input").value);
    onCodeChanged();
    updateFindMatches();
    showToast("Replaced all matches");
  });

  // Console events
  $("btn-console-rerun").addEventListener("click", runProgram);
  $("btn-console-clear").addEventListener("click", () => { $("console-output").innerHTML = ""; });
  $("btn-console-copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("console-output").innerText); showToast("Output copied!"); }
    catch (_) { showToast("Copy unavailable"); }
  });
  $("console-send-btn").addEventListener("click", submitConsoleInput);
  $("console-input").addEventListener("keydown", (e) => { if (e.key === "Enter") submitConsoleInput(); });

  // REPL events
  $("btn-repl-clear").addEventListener("click", () => { $("repl-output").innerHTML = ""; });
  $("repl-send-btn").addEventListener("click", runReplLine);
  $("repl-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") runReplLine();
    else if (e.key === "ArrowUp" && replHistIdx > 0) { replHistIdx--; $("repl-input").value = replHistory[replHistIdx]; }
    else if (e.key === "ArrowDown" && replHistIdx < replHistory.length - 1) { replHistIdx++; $("repl-input").value = replHistory[replHistIdx]; }
  });

  // Terminal events
  $("btn-term-clear").addEventListener("click", () => { $("term-output").innerHTML = ""; });
  $("term-send-btn").addEventListener("click", execTermCmd);
  $("term-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") execTermCmd();
    else if (e.key === "ArrowUp" && termHistIdx > 0) { termHistIdx--; $("term-input").value = termHistory[termHistIdx]; }
    else if (e.key === "ArrowDown" && termHistIdx < termHistory.length - 1) { termHistIdx++; $("term-input").value = termHistory[termHistIdx]; }
  });

  // Modal close
  $("modal-close-x").addEventListener("click", closeModal);
  $("modal-backdrop").addEventListener("click", (e) => { if (e.target === $("modal-backdrop")) closeModal(); });

  // Import file input
  $("import-file-input").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.files[file.name] = String(reader.result);
      switchToFile(file.name);
      closeModal();
      showToast(`Imported ${file.name}`);
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  // Service worker registration for iPhone offline PWA
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  /* ---------------- Boot ---------------- */
  buildSymbolBar();
  elTextarea.value = state.files[state.activeFile] || DEFAULT_CODE;
  elStatusFile.textContent = state.activeFile;
  renderTabs();
  applySettings();
  updateUndoButtons();
})();
