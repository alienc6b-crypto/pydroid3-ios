/* ==========================================================
   Pydroid 3 Dual Python 3 Runtime Engine
   1. Offline Zero-Dependency Python 3 Interpreter (instant)
   2. Real CPython 3.12 WebAssembly Bridge (Pyodide + micropip)
   ========================================================== */

(function (global) {
  "use strict";

  const PY_KEYWORDS = new Set([
    "False", "None", "True", "and", "as", "assert", "async", "await",
    "break", "class", "continue", "def", "del", "elif", "else", "except",
    "finally", "for", "from", "global", "if", "import", "in", "is",
    "lambda", "nonlocal", "not", "or", "pass", "raise", "return", "try",
    "while", "with", "yield"
  ]);

  /* ---------------- Exceptions / Control Signals ---------------- */
  class PySignal {
    constructor(type, value) { this.type = type; this.value = value; }
  }
  class PyError extends Error {
    constructor(type, message, line) {
      super(message);
      this.pyType = type || "RuntimeError";
      this.line = line || null;
    }
  }

  /* ---------------- Python Value Helpers ---------------- */
  function pyBool(v) {
    if (v === null || v === undefined || v === false || v === 0 || v === "") return false;
    if (Array.isArray(v)) return v.length > 0;
    if (v instanceof Set || v instanceof Map) return v.size > 0;
    if (v && v.__pyType === "tuple") return v.items.length > 0;
    if (v && v.__pyType === "dict") return v.map.size > 0;
    if (v && typeof v === "object" && !v.__pyInst && !v.__pyFunc && !v.__pyClass) {
      return Object.keys(v).length > 0;
    }
    return true;
  }

  function makeTuple(items) { return { __pyType: "tuple", items: Array.from(items) }; }
  function makeDict(entries) {
    const map = new Map();
    if (entries) {
      for (const [k, v] of entries) map.set(dictKey(k), { key: k, val: v });
    }
    return { __pyType: "dict", map };
  }
  function dictKey(k) {
    if (k === null) return "N:";
    if (typeof k === "boolean") return "B:" + (k ? "1" : "0");
    if (typeof k === "number") return "num:" + String(k);
    if (typeof k === "string") return "str:" + k;
    if (k && k.__pyType === "tuple") return "tup:" + JSON.stringify(k.items);
    return "obj:" + String(k);
  }
  function isPyDict(v) { return Boolean(v && v.__pyType === "dict"); }
  function isPyTuple(v) { return Boolean(v && v.__pyType === "tuple"); }
  function isPySet(v) { return v instanceof Set; }

  function pyStr(v, reprMode = false) {
    if (v === null || v === undefined) return "None";
    if (typeof v === "boolean") return v ? "True" : "False";
    if (typeof v === "number") return Number.isFinite(v) ? String(v) : (v > 0 ? "inf" : (v < 0 ? "-inf" : "nan"));
    if (typeof v === "string") return reprMode ? JSON.stringify(v).replace(/^"|"$/g, "'") : v;
    if (Array.isArray(v)) return "[" + v.map(x => pyStr(x, true)).join(", ") + "]";
    if (isPyTuple(v)) {
      if (v.items.length === 1) return "(" + pyStr(v.items[0], true) + ",)";
      return "(" + v.items.map(x => pyStr(x, true)).join(", ") + ")";
    }
    if (isPyDict(v)) {
      const parts = [];
      for (const entry of v.map.values()) {
        parts.push(pyStr(entry.key, true) + ": " + pyStr(entry.val, true));
      }
      return "{" + parts.join(", ") + "}";
    }
    if (isPySet(v)) {
      if (v.size === 0) return "set()";
      return "{" + Array.from(v).map(x => pyStr(x, true)).join(", ") + "}";
    }
    if (v && v.__pyInst) {
      if (v.__class.methods.__str__) {
        return String(v.__class.methods.__str__.syncCall ? v.__class.methods.__str__.syncCall([v]) : `<${v.__class.name} object>`);
      }
      return `<${v.__class.name} object>`;
    }
    if (v && v.__pyFunc) return `<function ${v.name}>`;
    if (v && v.__pyClass) return `<class '${v.name}'>`;
    if (v && v.__pyModule) return `<module '${v.__pyModule}'>`;
    if (typeof v === "function") return `<built-in function ${v.name || "fn"}>`;
    return String(v);
  }

  function pyIterable(v, line) {
    if (Array.isArray(v)) return v;
    if (isPyTuple(v)) return v.items;
    if (typeof v === "string") return Array.from(v);
    if (isPySet(v)) return Array.from(v);
    if (isPyDict(v)) return Array.from(v.map.values()).map(e => e.key);
    throw new PyError("TypeError", `'${pyTypeName(v)}' object is not iterable`, line);
  }

  function pyTypeName(v) {
    if (v === null || v === undefined) return "NoneType";
    if (typeof v === "boolean") return "bool";
    if (typeof v === "number") return Number.isInteger(v) ? "int" : "float";
    if (typeof v === "string") return "str";
    if (Array.isArray(v)) return "list";
    if (isPyTuple(v)) return "tuple";
    if (isPyDict(v)) return "dict";
    if (isPySet(v)) return "set";
    if (v && v.__pyInst) return v.__class.name;
    if (v && v.__pyClass) return "type";
    if (v && v.__pyFunc) return "function";
    if (v && v.__pyModule) return "module";
    return "object";
  }

  function pyEquals(a, b) {
    if (a === b) return true;
    if (typeof a === "boolean" && typeof b === "number") return (a ? 1 : 0) === b;
    if (typeof b === "boolean" && typeof a === "number") return a === (b ? 1 : 0);
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      return a.every((x, i) => pyEquals(x, b[i]));
    }
    if (isPyTuple(a) && isPyTuple(b)) {
      if (a.items.length !== b.items.length) return false;
      return a.items.every((x, i) => pyEquals(x, b.items[i]));
    }
    return false;
  }

  function formatSpec(val, spec) {
    if (!spec) return pyStr(val);
    const m = spec.match(/^([<>^]?)(\d*)(?:\.(\d+))?([fds%xXb]?)$/);
    if (!m) return pyStr(val);
    const [, align, widthStr, precStr, type] = m;
    let out = "";
    if (type === "f") {
      const prec = precStr !== undefined ? parseInt(precStr, 10) : 6;
      out = Number(val).toFixed(prec);
    } else if (type === "d") {
      out = String(Math.trunc(Number(val)));
    } else if (type === "%") {
      const prec = precStr !== undefined ? parseInt(precStr, 10) : 6;
      out = (Number(val) * 100).toFixed(prec) + "%";
    } else if (type === "x" || type === "X") {
      out = Math.trunc(Number(val)).toString(16);
      if (type === "X") out = out.toUpperCase();
    } else if (type === "b") {
      out = Math.trunc(Number(val)).toString(2);
    } else {
      out = pyStr(val);
      if (precStr !== undefined) out = out.slice(0, parseInt(precStr, 10));
    }
    const w = widthStr ? parseInt(widthStr, 10) : 0;
    if (w > out.length) {
      const pad = w - out.length;
      if (align === "<") out = out + " ".repeat(pad);
      else if (align === "^") {
        const l = Math.floor(pad / 2);
        out = " ".repeat(l) + out + " ".repeat(pad - l);
      } else out = " ".repeat(pad) + out;
    }
    return out;
  }

  /* ---------------- Tokenizer (Python Indentation + Lexemes) ---------------- */
  function tokenize(source) {
    const tokens = [];
    const indentStack = [0];
    let parenDepth = 0;
    let i = 0;
    let line = 1;
    const len = source.length;
    let atLineStart = true;

    const multiOps = ["//=", "**=", "<<=", ">>=", "**", "//", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=", "<<", ">>", "->"];

    while (i < len) {
      if (atLineStart && parenDepth === 0) {
        let col = 0;
        while (i < len && (source[i] === " " || source[i] === "\t")) {
          col += source[i] === "\t" ? 4 : 1;
          i++;
        }
        if (i >= len || source[i] === "\n" || source[i] === "\r" || source[i] === "#") {
          if (source[i] === "#") {
            while (i < len && source[i] !== "\n") i++;
          }
          if (source[i] === "\r") i++;
          if (source[i] === "\n") { i++; line++; }
          continue;
        }
        const top = indentStack[indentStack.length - 1];
        if (col > top) {
          indentStack.push(col);
          tokens.push({ type: "INDENT", val: "", line });
        } else if (col < top) {
          while (indentStack.length > 1 && indentStack[indentStack.length - 1] > col) {
            indentStack.pop();
            tokens.push({ type: "DEDENT", val: "", line });
          }
          if (indentStack[indentStack.length - 1] !== col) {
            throw new PyError("IndentationError", "unindent does not match any outer indentation level", line);
          }
        }
        atLineStart = false;
      }

      const ch = source[i];
      if (ch === " " || ch === "\t" || ch === "\r") { i++; continue; }
      if (ch === "\\") {
        if (source[i + 1] === "\n") { i += 2; line++; continue; }
        if (source[i + 1] === "\r" && source[i + 2] === "\n") { i += 3; line++; continue; }
      }
      if (ch === "#") {
        while (i < len && source[i] !== "\n") i++;
        continue;
      }
      if (ch === "\n") {
        if (parenDepth === 0) {
          if (tokens.length > 0 && tokens[tokens.length - 1].type !== "NEWLINE") {
            tokens.push({ type: "NEWLINE", val: "\n", line });
          }
          atLineStart = true;
        }
        i++; line++;
        continue;
      }

      // String prefix + literal
      let strPrefix = "";
      if (/[fFrRbBuU]/.test(ch) && (source[i + 1] === '"' || source[i + 1] === "'")) {
        strPrefix = ch.toLowerCase();
        i++;
      } else if (/[fFrR]{2}/.test(source.slice(i, i + 2)) && (source[i + 2] === '"' || source[i + 2] === "'")) {
        strPrefix = source.slice(i, i + 2).toLowerCase();
        i += 2;
      }
      if (source[i] === '"' || source[i] === "'") {
        const startLine = line;
        const q = source[i];
        const triple = source[i + 1] === q && source[i + 2] === q;
        i += triple ? 3 : 1;
        let val = "";
        let closed = false;
        while (i < len) {
          if (triple && source[i] === q && source[i + 1] === q && source[i + 2] === q) {
            i += 3; closed = true; break;
          }
          if (!triple && source[i] === q) {
            i++; closed = true; break;
          }
          if (source[i] === "\\" && !strPrefix.includes("r")) {
            const nxt = source[i + 1];
            if (nxt === "n") val += "\n";
            else if (nxt === "t") val += "\t";
            else if (nxt === "r") val += "\r";
            else if (nxt === "\\") val += "\\";
            else if (nxt === "'") val += "'";
            else if (nxt === '"') val += '"';
            else if (nxt === "\n") { line++; }
            else val += nxt || "";
            i += 2;
          } else {
            if (source[i] === "\n") {
              if (!triple) throw new PyError("SyntaxError", "unterminated string literal", startLine);
              line++;
            }
            val += source[i++];
          }
        }
        if (!closed) throw new PyError("SyntaxError", "unterminated string literal", startLine);
        tokens.push({ type: strPrefix.includes("f") ? "FSTRING" : "STRING", val, line: startLine });
        continue;
      }

      // Number
      if (/\d/.test(ch) || (ch === "." && /\d/.test(source[i + 1] || ""))) {
        let numStr = "";
        if (ch === "0" && /[xXbBoO]/.test(source[i + 1] || "")) {
          numStr += source[i++] + source[i++];
          while (i < len && /[0-9a-fA-F_]/.test(source[i])) numStr += source[i++];
          tokens.push({ type: "NUMBER", val: parseInt(numStr.replace(/_/g, ""), 0), line });
          continue;
        }
        let isFloat = false;
        while (i < len && /[0-9_]/.test(source[i])) numStr += source[i++];
        if (source[i] === "." && source[i + 1] !== ".") {
          isFloat = true;
          numStr += source[i++];
          while (i < len && /[0-9_]/.test(source[i])) numStr += source[i++];
        }
        if (source[i] === "e" || source[i] === "E") {
          isFloat = true;
          numStr += source[i++];
          if (source[i] === "+" || source[i] === "-") numStr += source[i++];
          while (i < len && /\d/.test(source[i])) numStr += source[i++];
        }
        const cleaned = numStr.replace(/_/g, "");
        tokens.push({ type: "NUMBER", val: isFloat ? parseFloat(cleaned) : parseInt(cleaned, 10), line });
        continue;
      }

      // Identifier / Keyword
      if (/[a-zA-Z_]/.test(ch)) {
        let id = "";
        while (i < len && /[a-zA-Z0-9_]/.test(source[i])) id += source[i++];
        tokens.push({ type: PY_KEYWORDS.has(id) ? "KW" : "NAME", val: id, line });
        continue;
      }

      // Grouping
      if ("([{".includes(ch)) {
        parenDepth++;
        tokens.push({ type: "OP", val: ch, line });
        i++; continue;
      }
      if (")]}".includes(ch)) {
        parenDepth = Math.max(0, parenDepth - 1);
        tokens.push({ type: "OP", val: ch, line });
        i++; continue;
      }

      // Multi-char operators
      let matchedOp = null;
      for (const op of multiOps) {
        if (source.startsWith(op, i)) { matchedOp = op; break; }
      }
      if (matchedOp) {
        tokens.push({ type: "OP", val: matchedOp, line });
        i += matchedOp.length;
        continue;
      }

      // Single-char operators & punctuation
      tokens.push({ type: "OP", val: ch, line });
      i++;
    }

    if (tokens.length > 0 && tokens[tokens.length - 1].type !== "NEWLINE") {
      tokens.push({ type: "NEWLINE", val: "\n", line });
    }
    while (indentStack.length > 1) {
      indentStack.pop();
      tokens.push({ type: "DEDENT", val: "", line });
    }
    tokens.push({ type: "EOF", val: "", line });
    return tokens;
  }

  /* ---------------- Recursive Descent Parser ---------------- */
  function parse(tokens) {
    let pos = 0;
    const peek = (off = 0) => tokens[Math.min(pos + off, tokens.length - 1)];
    const eat = () => tokens[pos++];
    const match = (type, val) => {
      const t = peek();
      if (t.type === type && (val === undefined || t.val === val)) { pos++; return t; }
      return null;
    };
    const expect = (type, val) => {
      const t = match(type, val);
      if (!t) {
        const cur = peek();
        throw new PyError("SyntaxError", `Expected '${val || type}' but got '${cur.val || cur.type}'`, cur.line);
      }
      return t;
    };
    const skipNewlines = () => { while (match("NEWLINE")) {} };

    function parseProgram() {
      const body = [];
      skipNewlines();
      while (peek().type !== "EOF") {
        body.push(parseStmt());
        skipNewlines();
      }
      return { type: "Program", body };
    }

    function parseBlock() {
      expect("OP", ":");
      if (peek().type === "NEWLINE") {
        skipNewlines();
        expect("INDENT");
        const body = [];
        skipNewlines();
        while (peek().type !== "DEDENT" && peek().type !== "EOF") {
          body.push(parseStmt());
          skipNewlines();
        }
        match("DEDENT");
        return body;
      }
      const stmt = parseSimpleStmt();
      return [stmt];
    }

    function parseStmt() {
      const t = peek();
      if (t.type === "KW") {
        if (t.val === "if") return parseIf();
        if (t.val === "for") return parseFor();
        if (t.val === "while") return parseWhile();
        if (t.val === "def") return parseDef();
        if (t.val === "class") return parseClass();
        if (t.val === "try") return parseTry();
      }
      if (t.type === "OP" && t.val === "@") {
        // skip decorators gently in offline runtime
        while (peek().type === "OP" && peek().val === "@") {
          eat();
          parseExpr();
          skipNewlines();
        }
        return parseStmt();
      }
      return parseSimpleStmt();
    }

    function parseSimpleStmt() {
      const t = peek();
      let node;
      if (t.type === "KW") {
        if (t.val === "pass") { eat(); node = { type: "Pass", line: t.line }; }
        else if (t.val === "break") { eat(); node = { type: "Break", line: t.line }; }
        else if (t.val === "continue") { eat(); node = { type: "Continue", line: t.line }; }
        else if (t.val === "return") {
          eat();
          const val = (peek().type === "NEWLINE" || peek().type === "EOF" || (peek().type === "OP" && peek().val === ";"))
            ? null : parseTupleOrExpr();
          node = { type: "Return", value: val, line: t.line };
        }
        else if (t.val === "import") node = parseImport();
        else if (t.val === "from") node = parseFromImport();
        else if (t.val === "raise") {
          eat();
          const val = (peek().type === "NEWLINE" || peek().type === "EOF") ? null : parseExpr();
          node = { type: "Raise", value: val, line: t.line };
        }
        else if (t.val === "global" || t.val === "nonlocal") {
          eat();
          while (peek().type === "NAME") { eat(); if (!match("OP", ",")) break; }
          node = { type: "Pass", line: t.line };
        }
        else if (t.val === "assert") {
          eat();
          const test = parseExpr();
          let msg = null;
          if (match("OP", ",")) msg = parseExpr();
          node = { type: "Assert", test, msg, line: t.line };
        }
        else if (t.val === "del") {
          eat();
          const target = parseExpr();
          node = { type: "Del", target, line: t.line };
        }
      }
      if (!node) {
        const expr = parseTupleOrExpr();
        const opT = peek();
        if (opT.type === "OP" && opT.val === "=") {
          const targets = [expr];
          while (match("OP", "=")) {
            targets.push(parseTupleOrExpr());
          }
          const value = targets.pop();
          node = { type: "Assign", targets, value, line: t.line };
        } else if (opT.type === "OP" && ["+=", "-=", "*=", "/=", "//=", "%=", "**="].includes(opT.val)) {
          eat();
          const value = parseTupleOrExpr();
          node = { type: "AugAssign", target: expr, op: opT.val.slice(0, -1), value, line: t.line };
        } else {
          node = { type: "Expr", value: expr, line: t.line };
        }
      }
      if (match("OP", ";")) return node;
      if (peek().type === "NEWLINE") eat();
      return node;
    }

    function parseIf() {
      const t = expect("KW", "if");
      const test = parseExpr();
      const body = parseBlock();
      const elifs = [];
      skipNewlines();
      while (match("KW", "elif")) {
        const et = parseExpr();
        const eb = parseBlock();
        elifs.push({ test: et, body: eb });
        skipNewlines();
      }
      let orelse = [];
      if (match("KW", "else")) orelse = parseBlock();
      return { type: "If", test, body, elifs, orelse, line: t.line };
    }

    function parseFor() {
      const t = expect("KW", "for");
      const target = parseTargetList();
      expect("KW", "in");
      const iter = parseTupleOrExpr();
      const body = parseBlock();
      let orelse = [];
      skipNewlines();
      if (match("KW", "else")) orelse = parseBlock();
      return { type: "For", target, iter, body, orelse, line: t.line };
    }

    function parseWhile() {
      const t = expect("KW", "while");
      const test = parseExpr();
      const body = parseBlock();
      let orelse = [];
      skipNewlines();
      if (match("KW", "else")) orelse = parseBlock();
      return { type: "While", test, body, orelse, line: t.line };
    }

    function parseDef() {
      const t = expect("KW", "def");
      const name = expect("NAME").val;
      const params = parseParamList();
      if (match("OP", "->")) parseExpr();
      const body = parseBlock();
      return { type: "Def", name, params, body, line: t.line };
    }

    function parseParamList() {
      expect("OP", "(");
      const params = [];
      while (!(peek().type === "OP" && peek().val === ")")) {
        let star = null;
        if (match("OP", "**")) star = "**";
        else if (match("OP", "*")) star = "*";
        const pname = expect("NAME").val;
        if (match("OP", ":")) parseExpr(); // skip type hint
        let defVal = null;
        if (match("OP", "=")) defVal = parseExpr();
        params.push({ name: pname, default: defVal, star });
        if (!match("OP", ",")) break;
      }
      expect("OP", ")");
      return params;
    }

    function parseClass() {
      const t = expect("KW", "class");
      const name = expect("NAME").val;
      let base = null;
      if (match("OP", "(")) {
        if (!(peek().type === "OP" && peek().val === ")")) {
          base = parseExpr();
          while (match("OP", ",")) parseExpr();
        }
        expect("OP", ")");
      }
      const body = parseBlock();
      return { type: "Class", name, base, body, line: t.line };
    }

    function parseTry() {
      const t = expect("KW", "try");
      const body = parseBlock();
      const handlers = [];
      skipNewlines();
      while (match("KW", "except")) {
        let excType = null, excName = null;
        if (!(peek().type === "OP" && peek().val === ":")) {
          excType = parseExpr();
          if (match("KW", "as")) excName = expect("NAME").val;
        }
        const hbody = parseBlock();
        handlers.push({ excType, excName, body: hbody });
        skipNewlines();
      }
      let fin = [];
      if (match("KW", "finally")) fin = parseBlock();
      return { type: "Try", body, handlers, fin, line: t.line };
    }

    function parseImport() {
      const t = expect("KW", "import");
      const modules = [];
      do {
        let mod = expect("NAME").val;
        while (match("OP", ".")) mod += "." + expect("NAME").val;
        let alias = mod.split(".")[0];
        if (match("KW", "as")) alias = expect("NAME").val;
        modules.push({ mod, alias });
      } while (match("OP", ","));
      return { type: "Import", modules, line: t.line };
    }

    function parseFromImport() {
      const t = expect("KW", "from");
      let mod = expect("NAME").val;
      while (match("OP", ".")) mod += "." + expect("NAME").val;
      expect("KW", "import");
      const names = [];
      if (match("OP", "*")) {
        names.push({ name: "*", alias: "*" });
      } else {
        do {
          const n = expect("NAME").val;
          let alias = n;
          if (match("KW", "as")) alias = expect("NAME").val;
          names.push({ name: n, alias });
        } while (match("OP", ","));
      }
      return { type: "FromImport", mod, names, line: t.line };
    }

    function parseTargetList() {
      const first = parsePrimary();
      if (match("OP", ",")) {
        const items = [first];
        if (!(peek().type === "KW" && peek().val === "in")) {
          do { items.push(parsePrimary()); } while (match("OP", ","));
        }
        return { type: "Tuple", items, line: first.line };
      }
      return first;
    }

    function parseTupleOrExpr() {
      const first = parseExpr();
      if (match("OP", ",")) {
        const items = [first];
        while (peek().type !== "NEWLINE" && peek().type !== "EOF" &&
               !(peek().type === "OP" && ["=", ")", "]", "}", ";", ":"].includes(peek().val))) {
          items.push(parseExpr());
          if (!match("OP", ",")) break;
        }
        return { type: "Tuple", items, line: first.line };
      }
      return first;
    }

    function parseExpr() {
      if (peek().type === "KW" && peek().val === "lambda") {
        const t = eat();
        const params = [];
        while (!(peek().type === "OP" && peek().val === ":")) {
          params.push({ name: expect("NAME").val, default: null, star: null });
          if (!match("OP", ",")) break;
        }
        expect("OP", ":");
        const body = parseExpr();
        return { type: "Lambda", params, body, line: t.line };
      }
      const expr = parseOr();
      if (match("KW", "if")) {
        const test = parseOr();
        expect("KW", "else");
        const orelse = parseExpr();
        return { type: "IfExp", test, body: expr, orelse, line: expr.line };
      }
      return expr;
    }

    function parseOr() {
      let left = parseAnd();
      while (match("KW", "or")) {
        left = { type: "BoolOp", op: "or", left, right: parseAnd(), line: left.line };
      }
      return left;
    }

    function parseAnd() {
      let left = parseNot();
      while (match("KW", "and")) {
        left = { type: "BoolOp", op: "and", left, right: parseNot(), line: left.line };
      }
      return left;
    }

    function parseNot() {
      const t = peek();
      if (match("KW", "not")) return { type: "Unary", op: "not", arg: parseNot(), line: t.line };
      return parseCompare();
    }

    function parseCompare() {
      let left = parseBitOr();
      const ops = [];
      const comparators = [];
      while (true) {
        const t = peek();
        if (t.type === "OP" && ["==", "!=", "<", "<=", ">", ">="].includes(t.val)) {
          eat(); ops.push(t.val); comparators.push(parseBitOr());
        } else if (t.type === "KW" && t.val === "in") {
          eat(); ops.push("in"); comparators.push(parseBitOr());
        } else if (t.type === "KW" && t.val === "not" && peek(1).type === "KW" && peek(1).val === "in") {
          eat(); eat(); ops.push("not in"); comparators.push(parseBitOr());
        } else if (t.type === "KW" && t.val === "is") {
          eat();
          if (match("KW", "not")) ops.push("is not");
          else ops.push("is");
          comparators.push(parseBitOr());
        } else break;
      }
      if (ops.length === 0) return left;
      return { type: "Compare", left, ops, comparators, line: left.line };
    }

    function parseBitOr() {
      let left = parseAdd();
      while (peek().type === "OP" && ["|", "^", "&"].includes(peek().val)) {
        const op = eat().val;
        left = { type: "BinOp", op, left, right: parseAdd(), line: left.line };
      }
      return left;
    }

    function parseAdd() {
      let left = parseMul();
      while (peek().type === "OP" && (peek().val === "+" || peek().val === "-")) {
        const op = eat().val;
        left = { type: "BinOp", op, left, right: parseMul(), line: left.line };
      }
      return left;
    }

    function parseMul() {
      let left = parseUnary();
      while (peek().type === "OP" && ["*", "/", "//", "%"].includes(peek().val)) {
        const op = eat().val;
        left = { type: "BinOp", op, left, right: parseUnary(), line: left.line };
      }
      return left;
    }

    function parseUnary() {
      const t = peek();
      if (t.type === "OP" && ["+", "-", "~"].includes(t.val)) {
        eat();
        return { type: "Unary", op: t.val, arg: parseUnary(), line: t.line };
      }
      return parsePow();
    }

    function parsePow() {
      let left = parsePostfix();
      if (match("OP", "**")) {
        left = { type: "BinOp", op: "**", left, right: parseUnary(), line: left.line };
      }
      return left;
    }

    function parsePostfix() {
      let node = parsePrimary();
      while (true) {
        if (match("OP", ".")) {
          const attr = expect("NAME").val;
          node = { type: "Attr", obj: node, attr, line: node.line };
        } else if (match("OP", "(")) {
          const args = [];
          const kwargs = [];
          while (!(peek().type === "OP" && peek().val === ")")) {
            if (peek().type === "NAME" && peek(1).type === "OP" && peek(1).val === "=") {
              const k = eat().val; eat();
              kwargs.push({ name: k, value: parseExpr() });
            } else if (match("OP", "*")) {
              args.push({ star: true, value: parseExpr() });
            } else {
              args.push({ star: false, value: parseExpr() });
            }
            if (!match("OP", ",")) break;
          }
          expect("OP", ")");
          node = { type: "Call", callee: node, args, kwargs, line: node.line };
        } else if (match("OP", "[")) {
          let isSlice = false;
          let start = null, stop = null, step = null;
          if (!(peek().type === "OP" && peek().val === ":")) start = parseExpr();
          if (match("OP", ":")) {
            isSlice = true;
            if (!(peek().type === "OP" && (peek().val === ":" || peek().val === "]"))) stop = parseExpr();
            if (match("OP", ":")) {
              if (!(peek().type === "OP" && peek().val === "]")) step = parseExpr();
            }
          }
          expect("OP", "]");
          node = isSlice
            ? { type: "Slice", obj: node, start, stop, step, line: node.line }
            : { type: "Subscript", obj: node, index: start, line: node.line };
        } else break;
      }
      return node;
    }

    function parseCompClauses() {
      const clauses = [];
      while (match("KW", "for")) {
        const target = parseTargetList();
        expect("KW", "in");
        const iter = parseOr();
        const ifs = [];
        while (match("KW", "if")) ifs.push(parseOr());
        clauses.push({ target, iter, ifs });
      }
      return clauses;
    }

    function parsePrimary() {
      const t = peek();
      if (t.type === "NUMBER") { eat(); return { type: "Lit", val: t.val, line: t.line }; }
      if (t.type === "STRING") { eat(); return { type: "Lit", val: t.val, line: t.line }; }
      if (t.type === "FSTRING") { eat(); return { type: "FString", raw: t.val, line: t.line }; }
      if (t.type === "KW" && t.val === "True") { eat(); return { type: "Lit", val: true, line: t.line }; }
      if (t.type === "KW" && t.val === "False") { eat(); return { type: "Lit", val: false, line: t.line }; }
      if (t.type === "KW" && t.val === "None") { eat(); return { type: "Lit", val: null, line: t.line }; }
      if (t.type === "NAME") { eat(); return { type: "Name", id: t.val, line: t.line }; }
      if (match("OP", "(")) {
        if (match("OP", ")")) return { type: "Tuple", items: [], line: t.line };
        const first = parseExpr();
        if (peek().type === "KW" && peek().val === "for") {
          const clauses = parseCompClauses();
          expect("OP", ")");
          return { type: "ListComp", elt: first, clauses, line: t.line };
        }
        if (match("OP", ",")) {
          const items = [first];
          while (!(peek().type === "OP" && peek().val === ")")) {
            items.push(parseExpr());
            if (!match("OP", ",")) break;
          }
          expect("OP", ")");
          return { type: "Tuple", items, line: t.line };
        }
        expect("OP", ")");
        return first;
      }
      if (match("OP", "[")) {
        if (match("OP", "]")) return { type: "List", items: [], line: t.line };
        const first = parseExpr();
        if (peek().type === "KW" && peek().val === "for") {
          const clauses = parseCompClauses();
          expect("OP", "]");
          return { type: "ListComp", elt: first, clauses, line: t.line };
        }
        const items = [first];
        while (match("OP", ",")) {
          if (peek().type === "OP" && peek().val === "]") break;
          items.push(parseExpr());
        }
        expect("OP", "]");
        return { type: "List", items, line: t.line };
      }
      if (match("OP", "{")) {
        if (match("OP", "}")) return { type: "Dict", entries: [], line: t.line };
        const first = parseExpr();
        if (match("OP", ":")) {
          const firstVal = parseExpr();
          if (peek().type === "KW" && peek().val === "for") {
            const clauses = parseCompClauses();
            expect("OP", "}");
            return { type: "DictComp", key: first, val: firstVal, clauses, line: t.line };
          }
          const entries = [[first, firstVal]];
          while (match("OP", ",")) {
            if (peek().type === "OP" && peek().val === "}") break;
            const k = parseExpr(); expect("OP", ":");
            const v = parseExpr();
            entries.push([k, v]);
          }
          expect("OP", "}");
          return { type: "Dict", entries, line: t.line };
        } else {
          const items = [first];
          while (match("OP", ",")) {
            if (peek().type === "OP" && peek().val === "}") break;
            items.push(parseExpr());
          }
          expect("OP", "}");
          return { type: "Set", items, line: t.line };
        }
      }
      throw new PyError("SyntaxError", `Unexpected token '${t.val || t.type}'`, t.line);
    }

    return parseProgram();
  }

  /* ---------------- Standard Library Modules (Offline) ---------------- */
  function createStdModules(io) {
    const math = {
      __pyModule: "math",
      pi: Math.PI, e: Math.E, tau: Math.PI * 2, inf: Infinity, nan: NaN,
      sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan,
      asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
      exp: Math.exp, log: (x, base) => base === undefined ? Math.log(x) : Math.log(x) / Math.log(base),
      log10: Math.log10, log2: Math.log2,
      floor: Math.floor, ceil: Math.ceil, trunc: Math.trunc, fabs: Math.abs,
      pow: Math.pow, degrees: r => r * 180 / Math.PI, radians: d => d * Math.PI / 180,
      hypot: Math.hypot, isnan: Number.isNaN, isinf: x => !Number.isFinite(x) && !Number.isNaN(x),
      factorial: n => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; },
      gcd: (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { [a, b] = [b, a % b]; } return a; }
    };

    const random = {
      __pyModule: "random",
      random: () => Math.random(),
      randint: (a, b) => Math.floor(Math.random() * (b - a + 1)) + a,
      uniform: (a, b) => a + Math.random() * (b - a),
      choice: seq => { const arr = pyIterable(seq); return arr[Math.floor(Math.random() * arr.length)]; },
      shuffle: arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return null; },
      sample: (seq, k) => { const c = Array.from(pyIterable(seq)); random.shuffle(c); return c.slice(0, k); }
    };

    const toJsObj = (v) => {
      if (isPyDict(v)) {
        const o = {};
        for (const e of v.map.values()) o[pyStr(e.key)] = toJsObj(e.val);
        return o;
      }
      if (isPyTuple(v)) return v.items.map(toJsObj);
      if (Array.isArray(v)) return v.map(toJsObj);
      return v;
    };
    const fromJsObj = (v) => {
      if (Array.isArray(v)) return v.map(fromJsObj);
      if (v && typeof v === "object") return makeDict(Object.entries(v).map(([k, val]) => [k, fromJsObj(val)]));
      return v;
    };

    const json = {
      __pyModule: "json",
      dumps: (obj, kw = {}) => JSON.stringify(toJsObj(obj), null, kw.indent || undefined),
      loads: (s) => fromJsObj(JSON.parse(String(s)))
    };

    const statistics = {
      __pyModule: "statistics",
      mean: arr => { const a = pyIterable(arr); return a.reduce((s, x) => s + x, 0) / a.length; },
      median: arr => {
        const s = Array.from(pyIterable(arr)).sort((a, b) => a - b);
        const m = Math.floor(s.length / 2);
        return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
      },
      stdev: arr => {
        const a = pyIterable(arr);
        const mu = statistics.mean(a);
        return Math.sqrt(a.reduce((s, x) => s + (x - mu) ** 2, 0) / (a.length - 1));
      },
      variance: arr => Math.pow(statistics.stdev(arr), 2)
    };

    const timeMod = {
      __pyModule: "time",
      time: () => Date.now() / 1000,
      sleep: async (sec) => new Promise(r => setTimeout(r, Math.min(Math.max(0, sec * 1000), 3000)))
    };

    const datetime = {
      __pyModule: "datetime",
      datetime: {
        now: () => {
          const d = new Date();
          return {
            year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
            hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(),
            toString: () => d.toISOString().replace("T", " ").slice(0, 19)
          };
        }
      }
    };

    const stringMod = {
      __pyModule: "string",
      ascii_lowercase: "abcdefghijklmnopqrstuvwxyz",
      ascii_uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
      ascii_letters: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
      digits: "0123456789",
      punctuation: "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~"
    };

    const reMod = {
      __pyModule: "re",
      findall: (p, s) => Array.from(String(s).matchAll(new RegExp(p, "g"))).map(m => m[0]),
      sub: (p, r, s) => String(s).replace(new RegExp(p, "g"), r),
      search: (p, s) => { const m = new RegExp(p).exec(String(s)); return m ? m[0] : null; },
      match: (p, s) => { const m = new RegExp("^" + p).exec(String(s)); return m ? m[0] : null; }
    };

    const sysMod = {
      __pyModule: "sys",
      version: "3.12.0 (Pydroid 3 iOS Offline Runtime)",
      platform: "ios",
      maxsize: Number.MAX_SAFE_INTEGER
    };

    const osMod = {
      __pyModule: "os",
      name: "posix",
      getcwd: () => "/home/pydroid3",
      listdir: () => io.listFiles ? io.listFiles() : []
    };

    // Live Turtle Canvas Module
    const turtleState = { bg: "#ffffff", cmds: [], x: 0, y: 0, angle: 0, color: "#111111", size: 2, pen: true };
    const turtleMod = {
      __pyModule: "turtle",
      bgcolor: (c) => { turtleState.bg = String(c); return null; },
      Turtle: () => ({
        speed: () => null,
        pensize: (s) => { turtleState.size = Number(s); return null; },
        width: (s) => { turtleState.size = Number(s); return null; },
        pencolor: (c) => { turtleState.color = String(c); return null; },
        color: (c) => { turtleState.color = String(c); return null; },
        penup: () => { turtleState.pen = false; return null; },
        pendown: () => { turtleState.pen = true; return null; },
        forward: (d) => {
          const rad = turtleState.angle * Math.PI / 180;
          const nx = turtleState.x + Math.cos(rad) * d;
          const ny = turtleState.y + Math.sin(rad) * d;
          if (turtleState.pen) turtleState.cmds.push({ x1: turtleState.x, y1: turtleState.y, x2: nx, y2: ny, color: turtleState.color, size: turtleState.size });
          turtleState.x = nx; turtleState.y = ny;
          return null;
        },
        fd: function (d) { return this.forward(d); },
        backward: function (d) { return this.forward(-d); },
        right: (a) => { turtleState.angle += a; return null; },
        rt: function (a) { return this.right(a); },
        left: (a) => { turtleState.angle -= a; return null; },
        lt: function (a) { return this.left(a); },
        goto: (x, y) => {
          if (turtleState.pen) turtleState.cmds.push({ x1: turtleState.x, y1: turtleState.y, x2: x, y2: -y, color: turtleState.color, size: turtleState.size });
          turtleState.x = x; turtleState.y = -y;
          return null;
        }
      }),
      done: () => {
        if (io.onCanvas) {
          const c = document.createElement("canvas");
          c.width = 340; c.height = 300;
          const ctx = c.getContext("2d");
          ctx.fillStyle = turtleState.bg;
          ctx.fillRect(0, 0, c.width, c.height);
          // Auto-fit bounds
          let minX = -50, maxX = 50, minY = -50, maxY = 50;
          for (const s of turtleState.cmds) {
            minX = Math.min(minX, s.x1, s.x2); maxX = Math.max(maxX, s.x1, s.x2);
            minY = Math.min(minY, s.y1, s.y2); maxY = Math.max(maxY, s.y1, s.y2);
          }
          const spanX = Math.max(1, maxX - minX);
          const spanY = Math.max(1, maxY - minY);
          const scale = Math.min((c.width - 36) / spanX, (c.height - 36) / spanY);
          const ox = c.width / 2 - ((minX + maxX) / 2) * scale;
          const oy = c.height / 2 - ((minY + maxY) / 2) * scale;
          for (const s of turtleState.cmds) {
            ctx.beginPath();
            ctx.strokeStyle = s.color;
            ctx.lineWidth = Math.max(1, s.size);
            ctx.lineCap = "round";
            ctx.moveTo(ox + s.x1 * scale, oy + s.y1 * scale);
            ctx.lineTo(ox + s.x2 * scale, oy + s.y2 * scale);
            ctx.stroke();
          }
          io.onCanvas(c, "Turtle Graphics Output");
        }
        return null;
      }
    };

    // Live Matplotlib Chart Canvas Module
    const pltState = { title: "", xlabel: "", ylabel: "", series: [], legend: false };
    const pltColors = ["#1e88e5", "#ffc107", "#43a047", "#e53935", "#8e24aa", "#00acc1"];
    const pltMod = {
      __pyModule: "matplotlib.pyplot",
      title: (t) => { pltState.title = String(t); return null; },
      xlabel: (t) => { pltState.xlabel = String(t); return null; },
      ylabel: (t) => { pltState.ylabel = String(t); return null; },
      legend: () => { pltState.legend = true; return null; },
      grid: () => null,
      figure: () => null,
      plot: (x, y, kw = {}) => {
        if (y === undefined || typeof y === "string") {
          const yy = pyIterable(x);
          pltState.series.push({ type: "line", x: yy.map((_, i) => i), y: yy, label: kw.label || "", color: kw.color || pltColors[pltState.series.length % pltColors.length] });
        } else {
          pltState.series.push({ type: "line", x: Array.from(pyIterable(x)), y: Array.from(pyIterable(y)), label: kw.label || "", color: kw.color || pltColors[pltState.series.length % pltColors.length] });
        }
        return null;
      },
      bar: (x, y, kw = {}) => {
        pltState.series.push({ type: "bar", x: Array.from(pyIterable(x)), y: Array.from(pyIterable(y)), label: kw.label || "", color: kw.color || "#3776ab" });
        return null;
      },
      scatter: (x, y, kw = {}) => {
        pltState.series.push({ type: "scatter", x: Array.from(pyIterable(x)), y: Array.from(pyIterable(y)), label: kw.label || "", color: kw.color || pltColors[pltState.series.length % pltColors.length] });
        return null;
      },
      show: () => {
        if (io.onCanvas) {
          const c = document.createElement("canvas");
          c.width = 360; c.height = 250;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, c.width, c.height);
          const padL = 46, padR = 16, padT = pltState.legend ? 50 : 34, padB = 38;
          const pw = c.width - padL - padR, ph = c.height - padT - padB;
          if (pltState.title) {
            ctx.fillStyle = "#1f2937"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(pltState.title, padL + pw / 2, 20);
          }
          // Grid
          ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 1;
          for (let g = 0; g <= 4; g++) {
            const gy = padT + (ph * g) / 4;
            ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + pw, gy); ctx.stroke();
          }
          const barS = pltState.series.find(s => s.type === "bar");
          if (barS) {
            const maxY = Math.max(1, ...barS.y) * 1.1;
            const bw = pw / barS.x.length;
            barS.y.forEach((v, idx) => {
              const bh = (v / maxY) * ph;
              ctx.fillStyle = barS.color;
              ctx.fillRect(padL + idx * bw + bw * 0.16, padT + ph - bh, bw * 0.68, bh);
              ctx.fillStyle = "#374151"; ctx.font = "10px sans-serif"; ctx.textAlign = "center";
              ctx.fillText(String(barS.x[idx]).slice(0, 8), padL + idx * bw + bw / 2, padT + ph + 14);
              ctx.fillText(String(v), padL + idx * bw + bw / 2, padT + ph - bh - 4);
            });
            for (let g = 0; g <= 4; g++) {
              const val = ((maxY * (4 - g)) / 4).toFixed(0);
              ctx.fillStyle = "#6b7280"; ctx.font = "10px monospace"; ctx.textAlign = "right";
              ctx.fillText(val, padL - 6, padT + (ph * g) / 4 + 3);
            }
          } else if (pltState.series.length > 0) {
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (const s of pltState.series) {
              for (const v of s.x) { minX = Math.min(minX, v); maxX = Math.max(maxX, v); }
              for (const v of s.y) { minY = Math.min(minY, v); maxY = Math.max(maxY, v); }
            }
            if (minX === maxX) maxX += 1;
            if (minY === maxY) maxY += 1;
            const sx = v => padL + ((v - minX) / (maxX - minX)) * pw;
            const sy = v => padT + ph - ((v - minY) / (maxY - minY)) * ph;
            for (let g = 0; g <= 4; g++) {
              const val = (minY + ((maxY - minY) * (4 - g)) / 4).toFixed(1);
              ctx.fillStyle = "#6b7280"; ctx.font = "10px monospace"; ctx.textAlign = "right";
              ctx.fillText(val, padL - 6, padT + (ph * g) / 4 + 3);
            }
            pltState.series.forEach(s => {
              if (s.type === "scatter") {
                ctx.fillStyle = s.color;
                s.x.forEach((xv, i) => { ctx.beginPath(); ctx.arc(sx(xv), sy(s.y[i]), 3.5, 0, Math.PI * 2); ctx.fill(); });
              } else {
                ctx.strokeStyle = s.color; ctx.lineWidth = 2.2; ctx.beginPath();
                s.x.forEach((xv, i) => { if (i === 0) ctx.moveTo(sx(xv), sy(s.y[i])); else ctx.lineTo(sx(xv), sy(s.y[i])); });
                ctx.stroke();
              }
            });
            if (pltState.legend) {
              let lx = padL + 4;
              pltState.series.forEach(s => {
                if (!s.label) return;
                ctx.fillStyle = s.color; ctx.fillRect(lx, padT - 14, 14, 3);
                ctx.fillStyle = "#1f2937"; ctx.font = "10.5px sans-serif"; ctx.textAlign = "left";
                ctx.fillText(s.label, lx + 18, padT - 9);
                lx += 18 + ctx.measureText(s.label).width + 16;
              });
            }
          }
          // Axes border
          ctx.strokeStyle = "#374151"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + pw, padT + ph); ctx.stroke();
          if (pltState.xlabel) {
            ctx.fillStyle = "#374151"; ctx.font = "11px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(pltState.xlabel, padL + pw / 2, c.height - 8);
          }
          if (pltState.ylabel) {
            ctx.save(); ctx.translate(12, padT + ph / 2); ctx.rotate(-Math.PI / 2);
            ctx.fillStyle = "#374151"; ctx.font = "11px sans-serif"; ctx.textAlign = "center";
            ctx.fillText(pltState.ylabel, 0, 0); ctx.restore();
          }
          io.onCanvas(c, "Matplotlib Figure 1");
          pltState.series = [];
          pltState.legend = false;
          pltState.title = "";
          pltState.xlabel = "";
          pltState.ylabel = "";
        }
        return null;
      }
    };

    // Mini Tkinter GUI Preview Module
    const tkWidgets = { title: "tk", items: [] };
    const tkMod = {
      __pyModule: "tkinter",
      Tk: () => ({
        title: (t) => { tkWidgets.title = String(t); return null; },
        geometry: () => null,
        mainloop: () => {
          if (io.onGui) io.onGui(tkWidgets);
          return null;
        }
      }),
      Label: (_p, kw = {}) => ({ pack: () => tkWidgets.items.push({ type: "label", text: kw.text || "" }) }),
      Button: (_p, kw = {}) => ({ pack: () => tkWidgets.items.push({ type: "button", text: kw.text || "Button" }) }),
      Entry: (_p, kw = {}) => ({ pack: () => tkWidgets.items.push({ type: "entry", placeholder: kw.placeholder || "" }) })
    };

    return {
      math, random, json, statistics, time: timeMod, datetime, string: stringMod,
      re: reMod, sys: sysMod, os: osMod, turtle: turtleMod,
      matplotlib: { __pyModule: "matplotlib", pyplot: pltMod },
      "matplotlib.pyplot": pltMod,
      tkinter: tkMod
    };
  }

  /* ---------------- Evaluator ---------------- */
  class Env {
    constructor(parent = null) { this.vars = new Map(); this.parent = parent; }
    get(name) {
      if (this.vars.has(name)) return this.vars.get(name);
      if (this.parent) return this.parent.get(name);
      throw new PyError("NameError", `name '${name}' is not defined`);
    }
    set(name, val) { this.vars.set(name, val); }
  }

  function createOfflineRunner(io, existingEnv = null) {
    const stdModules = createStdModules(io);
    const rootEnv = existingEnv || new Env(null);

    if (!existingEnv) {
      // Builtins
      const builtins = {
        print: (...args) => {
          const last = args.length && args[args.length - 1] && args[args.length - 1].__kw ? args.pop().__kw : {};
          const sep = last.sep !== undefined ? String(last.sep) : " ";
          const end = last.end !== undefined ? String(last.end) : "\n";
          io.onStdout(args.map(a => pyStr(a)).join(sep) + end);
          return null;
        },
        input: async (prompt = "") => {
          if (prompt) io.onStdout(String(prompt));
          const val = await io.onInput(String(prompt));
          return val;
        },
        len: (x) => {
          if (Array.isArray(x) || typeof x === "string") return x.length;
          if (isPyTuple(x)) return x.items.length;
          if (isPyDict(x)) return x.map.size;
          if (isPySet(x)) return x.size;
          throw new PyError("TypeError", `object of type '${pyTypeName(x)}' has no len()`);
        },
        range: (...args) => {
          let start = 0, stop = 0, step = 1;
          if (args.length === 1) stop = args[0];
          else if (args.length === 2) [start, stop] = args;
          else if (args.length >= 3) [start, stop, step] = args;
          const out = [];
          if (step > 0) for (let i = start; i < stop; i += step) out.push(i);
          else if (step < 0) for (let i = start; i > stop; i += step) out.push(i);
          return out;
        },
        int: (x = 0, base) => {
          if (typeof x === "boolean") return x ? 1 : 0;
          if (base !== undefined) return parseInt(String(x), base);
          const n = typeof x === "number" ? Math.trunc(x) : parseInt(String(x).trim(), 10);
          if (Number.isNaN(n)) throw new PyError("ValueError", `invalid literal for int(): '${x}'`);
          return n;
        },
        float: (x = 0) => {
          const n = parseFloat(String(x));
          if (Number.isNaN(n)) throw new PyError("ValueError", `could not convert string to float: '${x}'`);
          return n;
        },
        str: (x = "") => pyStr(x),
        bool: (x) => pyBool(x),
        list: (x) => x === undefined ? [] : Array.from(pyIterable(x)),
        tuple: (x) => makeTuple(x === undefined ? [] : pyIterable(x)),
        dict: (...args) => {
          const last = args.length && args[args.length - 1] && args[args.length - 1].__kw ? args.pop().__kw : {};
          const d = makeDict();
          if (args.length === 1 && isPyDict(args[0])) {
            for (const e of args[0].map.values()) d.map.set(dictKey(e.key), { key: e.key, val: e.val });
          }
          for (const [k, v] of Object.entries(last)) d.map.set(dictKey(k), { key: k, val: v });
          return d;
        },
        set: (x) => new Set(x === undefined ? [] : pyIterable(x)),
        abs: Math.abs,
        round: (n, d = 0) => d === 0 ? Math.round(n) : Number(Number(n).toFixed(d)),
        pow: (a, b) => Math.pow(a, b),
        divmod: (a, b) => makeTuple([Math.floor(a / b), a % b]),
        sum: (x, start = 0) => pyIterable(x).reduce((s, v) => s + v, start),
        min: (...args) => { const a = args.length === 1 ? pyIterable(args[0]) : args; return Math.min(...a); },
        max: (...args) => { const a = args.length === 1 ? pyIterable(args[0]) : args; return Math.max(...a); },
        sorted: (x, kw = {}) => {
          const r = Array.from(pyIterable(x)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
          return kw.__kw && kw.__kw.reverse ? r.reverse() : r;
        },
        reversed: (x) => Array.from(pyIterable(x)).reverse(),
        enumerate: (x, start = 0) => pyIterable(x).map((v, i) => makeTuple([start + i, v])),
        zip: (...seqs) => {
          const arrs = seqs.map(pyIterable);
          const m = Math.min(...arrs.map(a => a.length));
          const out = [];
          for (let i = 0; i < m; i++) out.push(makeTuple(arrs.map(a => a[i])));
          return out;
        },
        any: (x) => pyIterable(x).some(pyBool),
        all: (x) => pyIterable(x).every(pyBool),
        ord: (c) => String(c).charCodeAt(0),
        chr: (n) => String.fromCharCode(n),
        bin: (n) => (n < 0 ? "-0b" : "0b") + Math.abs(Math.trunc(n)).toString(2),
        hex: (n) => (n < 0 ? "-0x" : "0x") + Math.abs(Math.trunc(n)).toString(16),
        oct: (n) => (n < 0 ? "-0o" : "0o") + Math.abs(Math.trunc(n)).toString(8),
        repr: (x) => pyStr(x, true),
        type: (x) => `<class '${pyTypeName(x)}'>`,
        isinstance: (x, t) => pyTypeName(x) === String(t).replace(/^<class '|'>/g, ""),
        format: (v, s = "") => formatSpec(v, s)
      };
      for (const [k, v] of Object.entries(builtins)) rootEnv.set(k, v);
    }

    let steps = 0;
    const MAX_STEPS = 250000;

    async function callValue(fn, posArgs, kwObj, line) {
      if (fn && fn.__pyFunc) {
        const local = new Env(fn.closure);
        let pIdx = 0;
        for (const p of fn.params) {
          if (p.star === "*") {
            local.set(p.name, makeTuple(posArgs.slice(pIdx)));
            pIdx = posArgs.length;
          } else if (p.star === "**") {
            local.set(p.name, makeDict(Object.entries(kwObj)));
          } else if (kwObj && Object.prototype.hasOwnProperty.call(kwObj, p.name)) {
            local.set(p.name, kwObj[p.name]);
          } else if (pIdx < posArgs.length) {
            local.set(p.name, posArgs[pIdx++]);
          } else if (p.default !== null) {
            local.set(p.name, await evalExpr(p.default, fn.closure));
          } else {
            throw new PyError("TypeError", `${fn.name}() missing required argument '${p.name}'`, line);
          }
        }
        try {
          await execBlock(fn.body, local);
        } catch (sig) {
          if (sig instanceof PySignal && sig.type === "return") return sig.value;
          throw sig;
        }
        return null;
      }
      if (fn && fn.__pyClass) {
        const inst = { __pyInst: true, __class: fn, attrs: new Map() };
        if (fn.methods.__init__) {
          await callValue(fn.methods.__init__, [inst, ...posArgs], kwObj, line);
        }
        return inst;
      }
      if (typeof fn === "function") {
        const hasKw = kwObj && Object.keys(kwObj).length > 0;
        if (fn === rootEnv.get("print") || fn === rootEnv.get("sorted") || fn === rootEnv.get("dict")) {
          const callArgs = hasKw ? [...posArgs, { __kw: kwObj }] : posArgs;
          return await fn(...callArgs);
        }
        return hasKw ? await fn(...posArgs, kwObj) : await fn(...posArgs);
      }
      throw new PyError("TypeError", `'${pyTypeName(fn)}' object is not callable`, line);
    }

    function getAttr(obj, attr, line) {
      if (typeof obj === "string") {
        const m = {
          upper: () => obj.toUpperCase(),
          lower: () => obj.toLowerCase(),
          title: () => obj.replace(/\b\w/g, c => c.toUpperCase()),
          capitalize: () => obj ? obj[0].toUpperCase() + obj.slice(1).toLowerCase() : "",
          strip: (ch) => ch ? obj.replace(new RegExp(`^[${ch}]+|[${ch}]+$`, "g"), "") : obj.trim(),
          lstrip: () => obj.trimStart(),
          rstrip: () => obj.trimEnd(),
          split: (sep) => sep === undefined ? obj.trim().split(/\s+/).filter(Boolean) : obj.split(sep),
          join: (it) => pyIterable(it, line).map(x => pyStr(x)).join(obj),
          replace: (a, b) => obj.split(a).join(b),
          find: (s) => obj.indexOf(s),
          startswith: (s) => obj.startsWith(s),
          endswith: (s) => obj.endsWith(s),
          isdigit: () => /^\d+$/.test(obj),
          isalpha: () => /^[a-zA-Z]+$/.test(obj),
          isalnum: () => /^[a-zA-Z0-9]+$/.test(obj),
          isspace: () => /^\s+$/.test(obj),
          count: (s) => obj.split(s).length - 1,
          rjust: (w, f = " ") => obj.padStart(w, f),
          ljust: (w, f = " ") => obj.padEnd(w, f),
          zfill: (w) => obj.padStart(w, "0"),
          center: (w, f = " ") => {
            const p = Math.max(0, w - obj.length);
            const l = Math.floor(p / 2);
            return f.repeat(l) + obj + f.repeat(p - l);
          }
        };
        if (m[attr]) return m[attr];
      }
      if (Array.isArray(obj)) {
        const m = {
          append: (x) => { obj.push(x); return null; },
          extend: (it) => { obj.push(...pyIterable(it, line)); return null; },
          insert: (i, x) => { obj.splice(i, 0, x); return null; },
          pop: (i) => i === undefined ? obj.pop() : obj.splice(i, 1)[0],
          remove: (x) => { const idx = obj.findIndex(v => pyEquals(v, x)); if (idx < 0) throw new PyError("ValueError", "list.remove(x): x not in list", line); obj.splice(idx, 1); return null; },
          clear: () => { obj.length = 0; return null; },
          copy: () => obj.slice(),
          sort: () => { obj.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); return null; },
          reverse: () => { obj.reverse(); return null; },
          index: (x) => obj.findIndex(v => pyEquals(v, x)),
          count: (x) => obj.filter(v => pyEquals(v, x)).length
        };
        if (m[attr]) return m[attr];
      }
      if (isPyDict(obj)) {
        const m = {
          keys: () => Array.from(obj.map.values()).map(e => e.key),
          values: () => Array.from(obj.map.values()).map(e => e.val),
          items: () => Array.from(obj.map.values()).map(e => makeTuple([e.key, e.val])),
          get: (k, def = null) => obj.map.has(dictKey(k)) ? obj.map.get(dictKey(k)).val : def,
          pop: (k, def) => {
            const dk = dictKey(k);
            if (!obj.map.has(dk)) { if (def !== undefined) return def; throw new PyError("KeyError", pyStr(k), line); }
            const v = obj.map.get(dk).val; obj.map.delete(dk); return v;
          },
          clear: () => { obj.map.clear(); return null; },
          copy: () => makeDict(Array.from(obj.map.values()).map(e => [e.key, e.val])),
          update: (other) => {
            if (isPyDict(other)) { for (const [dk, e] of other.map.entries()) obj.map.set(dk, { key: e.key, val: e.val }); }
            return null;
          }
        };
        if (m[attr]) return m[attr];
      }
      if (isPySet(obj)) {
        const m = {
          add: (x) => { obj.add(x); return null; },
          discard: (x) => { obj.delete(x); return null; },
          remove: (x) => { obj.delete(x); return null; },
          clear: () => { obj.clear(); return null; }
        };
        if (m[attr]) return m[attr];
      }
      if (obj && obj.__pyInst) {
        if (obj.attrs.has(attr)) return obj.attrs.get(attr);
        let cls = obj.__class;
        while (cls) {
          if (cls.methods[attr]) {
            const method = cls.methods[attr];
            return { __pyFunc: true, name: method.name, params: method.params, body: method.body, closure: method.closure, _self: obj };
          }
          cls = cls.base;
        }
        throw new PyError("AttributeError", `'${obj.__class.name}' object has no attribute '${attr}'`, line);
      }
      if (obj && typeof obj === "object" && attr in obj) return obj[attr];
      throw new PyError("AttributeError", `'${pyTypeName(obj)}' object has no attribute '${attr}'`, line);
    }

    async function evalExpr(node, env) {
      if (++steps > MAX_STEPS) throw new PyError("RuntimeError", "Execution step limit reached (possible infinite loop)", node.line);
      switch (node.type) {
        case "Lit": return node.val;
        case "FString": {
          let out = "";
          let i = 0;
          const s = node.raw;
          while (i < s.length) {
            if (s[i] === "{" && s[i + 1] === "{") { out += "{"; i += 2; continue; }
            if (s[i] === "}" && s[i + 1] === "}") { out += "}"; i += 2; continue; }
            if (s[i] === "{") {
              let depth = 1, j = i + 1;
              while (j < s.length && depth > 0) {
                if (s[j] === "{") depth++;
                else if (s[j] === "}") depth--;
                j++;
              }
              const inner = s.slice(i + 1, j - 1);
              let exprPart = inner, spec = "";
              // split format spec at top-level ':'
              let colon = -1, pd = 0;
              for (let k = 0; k < inner.length; k++) {
                if ("([{".includes(inner[k])) pd++;
                else if (")]}".includes(inner[k])) pd--;
                else if (inner[k] === ":" && pd === 0) { colon = k; break; }
              }
              if (colon >= 0) { exprPart = inner.slice(0, colon); spec = inner.slice(colon + 1); }
              const subAst = parse(tokenize(exprPart.trim()));
              const val = await evalExpr(subAst.body[0].value, env);
              if (val && val.__pyInst && val.__class.methods.__str__) {
                out += formatSpec(await callValue(val.__class.methods.__str__, [val], {}, node.line), spec);
              } else {
                out += formatSpec(val, spec);
              }
              i = j;
              continue;
            }
            out += s[i++];
          }
          return out;
        }
        case "Name": return env.get(node.id);
        case "List": {
          const r = [];
          for (const it of node.items) r.push(await evalExpr(it, env));
          return r;
        }
        case "Tuple": {
          const r = [];
          for (const it of node.items) r.push(await evalExpr(it, env));
          return makeTuple(r);
        }
        case "Set": {
          const s = new Set();
          for (const it of node.items) s.add(await evalExpr(it, env));
          return s;
        }
        case "Dict": {
          const d = makeDict();
          for (const [k, v] of node.entries) {
            const kv = await evalExpr(k, env);
            const vv = await evalExpr(v, env);
            d.map.set(dictKey(kv), { key: kv, val: vv });
          }
          return d;
        }
        case "ListComp": {
          const out = [];
          const runClause = async (idx, cEnv) => {
            if (idx === node.clauses.length) { out.push(await evalExpr(node.elt, cEnv)); return; }
            const cl = node.clauses[idx];
            const items = pyIterable(await evalExpr(cl.iter, cEnv), node.line);
            for (const item of items) {
              const inner = new Env(cEnv);
              await assignTarget(cl.target, item, inner, node.line);
              let ok = true;
              for (const cond of cl.ifs) {
                if (!pyBool(await evalExpr(cond, inner))) { ok = false; break; }
              }
              if (ok) await runClause(idx + 1, inner);
            }
          };
          await runClause(0, env);
          return out;
        }
        case "DictComp": {
          const out = makeDict();
          const cl = node.clauses[0];
          const items = pyIterable(await evalExpr(cl.iter, env), node.line);
          for (const item of items) {
            const inner = new Env(env);
            await assignTarget(cl.target, item, inner, node.line);
            let ok = true;
            for (const cond of cl.ifs) if (!pyBool(await evalExpr(cond, inner))) { ok = false; break; }
            if (ok) {
              const k = await evalExpr(node.key, inner);
              const v = await evalExpr(node.val, inner);
              out.map.set(dictKey(k), { key: k, val: v });
            }
          }
          return out;
        }
        case "Unary": {
          const v = await evalExpr(node.arg, env);
          if (node.op === "not") return !pyBool(v);
          if (node.op === "-") return -v;
          if (node.op === "+") return +v;
          if (node.op === "~") return ~v;
          return v;
        }
        case "BoolOp": {
          const l = await evalExpr(node.left, env);
          if (node.op === "and") return pyBool(l) ? await evalExpr(node.right, env) : l;
          return pyBool(l) ? l : await evalExpr(node.right, env);
        }
        case "IfExp": {
          return pyBool(await evalExpr(node.test, env))
            ? await evalExpr(node.body, env)
            : await evalExpr(node.orelse, env);
        }
        case "BinOp": {
          const l = await evalExpr(node.left, env);
          const r = await evalExpr(node.right, env);
          switch (node.op) {
            case "+":
              if (Array.isArray(l) && Array.isArray(r)) return l.concat(r);
              return l + r;
            case "-": return l - r;
            case "*":
              if (typeof l === "string" && typeof r === "number") return l.repeat(Math.max(0, r));
              if (typeof r === "string" && typeof l === "number") return r.repeat(Math.max(0, l));
              if (Array.isArray(l) && typeof r === "number") { const a = []; for (let i = 0; i < r; i++) a.push(...l); return a; }
              return l * r;
            case "/":
              if (r === 0) throw new PyError("ZeroDivisionError", "division by zero", node.line);
              return l / r;
            case "//":
              if (r === 0) throw new PyError("ZeroDivisionError", "integer division or modulo by zero", node.line);
              return Math.floor(l / r);
            case "%":
              if (r === 0) throw new PyError("ZeroDivisionError", "modulo by zero", node.line);
              return ((l % r) + r) % r;
            case "**": return Math.pow(l, r);
            case "&": return l & r;
            case "|": return l | r;
            case "^": return l ^ r;
          }
          break;
        }
        case "Compare": {
          let cur = await evalExpr(node.left, env);
          for (let i = 0; i < node.ops.length; i++) {
            const nxt = await evalExpr(node.comparators[i], env);
            const op = node.ops[i];
            let ok = false;
            if (op === "==") ok = pyEquals(cur, nxt);
            else if (op === "!=") ok = !pyEquals(cur, nxt);
            else if (op === "<") ok = cur < nxt;
            else if (op === "<=") ok = cur <= nxt;
            else if (op === ">") ok = cur > nxt;
            else if (op === ">=") ok = cur >= nxt;
            else if (op === "is") ok = cur === nxt;
            else if (op === "is not") ok = cur !== nxt;
            else if (op === "in" || op === "not in") {
              let found = false;
              if (typeof nxt === "string") found = nxt.includes(cur);
              else if (isPyDict(nxt)) found = nxt.map.has(dictKey(cur));
              else if (isPySet(nxt)) found = nxt.has(cur);
              else found = pyIterable(nxt, node.line).some(x => pyEquals(x, cur));
              ok = op === "in" ? found : !found;
            }
            if (!ok) return false;
            cur = nxt;
          }
          return true;
        }
        case "Attr": {
          const obj = await evalExpr(node.obj, env);
          return getAttr(obj, node.attr, node.line);
        }
        case "Subscript": {
          const obj = await evalExpr(node.obj, env);
          const idx = await evalExpr(node.index, env);
          if (isPyDict(obj)) {
            const dk = dictKey(idx);
            if (!obj.map.has(dk)) throw new PyError("KeyError", pyStr(idx), node.line);
            return obj.map.get(dk).val;
          }
          const arr = isPyTuple(obj) ? obj.items : obj;
          const pos = idx < 0 ? arr.length + idx : idx;
          if (pos < 0 || pos >= arr.length) throw new PyError("IndexError", "index out of range", node.line);
          return arr[pos];
        }
        case "Slice": {
          const obj = await evalExpr(node.obj, env);
          const isStr = typeof obj === "string";
          const arr = isStr ? Array.from(obj) : (isPyTuple(obj) ? obj.items : obj);
          const len = arr.length;
          const step = node.step ? await evalExpr(node.step, env) : 1;
          let start = node.start ? await evalExpr(node.start, env) : (step > 0 ? 0 : len - 1);
          let stop = node.stop ? await evalExpr(node.stop, env) : (step > 0 ? len : -len - 1);
          if (start < 0) start += len;
          if (stop < 0) stop += len;
          const out = [];
          if (step > 0) {
            for (let i = Math.max(0, start); i < Math.min(len, stop); i += step) out.push(arr[i]);
          } else {
            for (let i = Math.min(len - 1, start); i > Math.max(-1, stop); i += step) out.push(arr[i]);
          }
          return isStr ? out.join("") : (isPyTuple(obj) ? makeTuple(out) : out);
        }
        case "Lambda": {
          return { __pyFunc: true, name: "<lambda>", params: node.params, body: [{ type: "Return", value: node.body, line: node.line }], closure: env };
        }
        case "Call": {
          const callee = await evalExpr(node.callee, env);
          const posArgs = [];
          if (callee && callee._self) posArgs.push(callee._self);
          for (const a of node.args) {
            const v = await evalExpr(a.value, env);
            if (a.star) posArgs.push(...pyIterable(v, node.line));
            else posArgs.push(v);
          }
          const kwObj = {};
          for (const kw of node.kwargs) kwObj[kw.name] = await evalExpr(kw.value, env);
          // Override str() to support __str__ on class instances
          if (callee === rootEnv.get("str") && posArgs.length === 1 && posArgs[0] && posArgs[0].__pyInst && posArgs[0].__class.methods.__str__) {
            return await callValue(posArgs[0].__class.methods.__str__, [posArgs[0]], {}, node.line);
          }
          if (callee === rootEnv.get("print")) {
            const formatted = [];
            for (const a of posArgs) {
              if (a && a.__pyInst && a.__class.methods.__str__) {
                formatted.push(await callValue(a.__class.methods.__str__, [a], {}, node.line));
              } else formatted.push(a);
            }
            return callee(...(Object.keys(kwObj).length ? [...formatted, { __kw: kwObj }] : formatted));
          }
          return await callValue(callee, posArgs, kwObj, node.line);
        }
      }
      return null;
    }

    async function assignTarget(target, val, env, line) {
      if (target.type === "Name") {
        env.set(target.id, val);
      } else if (target.type === "Tuple" || target.type === "List") {
        const items = pyIterable(val, line);
        if (items.length !== target.items.length) throw new PyError("ValueError", "cannot unpack sequence: length mismatch", line);
        for (let i = 0; i < target.items.length; i++) await assignTarget(target.items[i], items[i], env, line);
      } else if (target.type === "Subscript") {
        const obj = await evalExpr(target.obj, env);
        const idx = await evalExpr(target.index, env);
        if (isPyDict(obj)) obj.map.set(dictKey(idx), { key: idx, val });
        else obj[idx < 0 ? obj.length + idx : idx] = val;
      } else if (target.type === "Attr") {
        const obj = await evalExpr(target.obj, env);
        if (obj && obj.__pyInst) obj.attrs.set(target.attr, val);
        else obj[target.attr] = val;
      }
    }

    async function execBlock(body, env) {
      for (const stmt of body) {
        if (++steps > MAX_STEPS) throw new PyError("RuntimeError", "Execution step limit reached", stmt.line);
        await execStmt(stmt, env);
      }
    }

    async function execStmt(stmt, env) {
      switch (stmt.type) {
        case "Pass": return;
        case "Break": throw new PySignal("break");
        case "Continue": throw new PySignal("continue");
        case "Return": throw new PySignal("return", stmt.value ? await evalExpr(stmt.value, env) : null);
        case "Expr": return await evalExpr(stmt.value, env);
        case "Assign": {
          const val = await evalExpr(stmt.value, env);
          for (const tgt of stmt.targets) await assignTarget(tgt, val, env, stmt.line);
          return val;
        }
        case "AugAssign": {
          const cur = await evalExpr(stmt.target, env);
          const rhs = await evalExpr(stmt.value, env);
          let res = cur;
          if (stmt.op === "+") res = Array.isArray(cur) ? cur.concat(rhs) : cur + rhs;
          else if (stmt.op === "-") res = cur - rhs;
          else if (stmt.op === "*") res = cur * rhs;
          else if (stmt.op === "/") res = cur / rhs;
          else if (stmt.op === "//") res = Math.floor(cur / rhs);
          else if (stmt.op === "%") res = ((cur % rhs) + rhs) % rhs;
          else if (stmt.op === "**") res = Math.pow(cur, rhs);
          await assignTarget(stmt.target, res, env, stmt.line);
          return;
        }
        case "If": {
          if (pyBool(await evalExpr(stmt.test, env))) { await execBlock(stmt.body, env); return; }
          for (const el of stmt.elifs) {
            if (pyBool(await evalExpr(el.test, env))) { await execBlock(el.body, env); return; }
          }
          if (stmt.orelse.length) await execBlock(stmt.orelse, env);
          return;
        }
        case "For": {
          const items = pyIterable(await evalExpr(stmt.iter, env), stmt.line);
          let broke = false;
          for (const it of items) {
            await assignTarget(stmt.target, it, env, stmt.line);
            try { await execBlock(stmt.body, env); }
            catch (sig) {
              if (sig instanceof PySignal && sig.type === "break") { broke = true; break; }
              if (sig instanceof PySignal && sig.type === "continue") continue;
              throw sig;
            }
          }
          if (!broke && stmt.orelse.length) await execBlock(stmt.orelse, env);
          return;
        }
        case "While": {
          let broke = false;
          while (pyBool(await evalExpr(stmt.test, env))) {
            if (++steps > MAX_STEPS) throw new PyError("RuntimeError", "Execution step limit reached (possible infinite loop)", stmt.line);
            try { await execBlock(stmt.body, env); }
            catch (sig) {
              if (sig instanceof PySignal && sig.type === "break") { broke = true; break; }
              if (sig instanceof PySignal && sig.type === "continue") continue;
              throw sig;
            }
          }
          if (!broke && stmt.orelse.length) await execBlock(stmt.orelse, env);
          return;
        }
        case "Def": {
          env.set(stmt.name, { __pyFunc: true, name: stmt.name, params: stmt.params, body: stmt.body, closure: env });
          return;
        }
        case "Class": {
          const base = stmt.base ? await evalExpr(stmt.base, env) : null;
          const methods = {};
          const clsEnv = new Env(env);
          for (const s of stmt.body) {
            if (s.type === "Def") {
              methods[s.name] = { __pyFunc: true, name: s.name, params: s.params, body: s.body, closure: env };
            } else {
              await execStmt(s, clsEnv);
            }
          }
          env.set(stmt.name, { __pyClass: true, name: stmt.name, base, methods });
          return;
        }
        case "Import": {
          for (const m of stmt.modules) {
            const mod = stdModules[m.mod] || stdModules[m.mod.split(".")[0]];
            if (!mod) throw new PyError("ModuleNotFoundError", `No module named '${m.mod}' (enable CPython WebAssembly in Drawer for full PyPI packages)`, stmt.line);
            env.set(m.alias, mod);
          }
          return;
        }
        case "FromImport": {
          const mod = stdModules[stmt.mod];
          if (!mod) throw new PyError("ModuleNotFoundError", `No module named '${stmt.mod}'`, stmt.line);
          for (const n of stmt.names) {
            if (n.name === "*") { for (const [k, v] of Object.entries(mod)) if (k !== "__pyModule") env.set(k, v); }
            else if (n.name in mod) env.set(n.alias, mod[n.name]);
            else throw new PyError("ImportError", `cannot import name '${n.name}' from '${stmt.mod}'`, stmt.line);
          }
          return;
        }
        case "Try": {
          try { await execBlock(stmt.body, env); }
          catch (err) {
            if (err instanceof PySignal) throw err;
            let handled = false;
            for (const h of stmt.handlers) {
              if (!h.excType || (h.excType.type === "Name" && (h.excType.id === "Exception" || h.excType.id === err.pyType))) {
                if (h.excName) env.set(h.excName, err.message);
                await execBlock(h.body, env);
                handled = true; break;
              }
            }
            if (!handled) throw err;
          } finally {
            if (stmt.fin.length) await execBlock(stmt.fin, env);
          }
          return;
        }
        case "Raise": {
          const v = stmt.value ? await evalExpr(stmt.value, env) : "Error";
          throw new PyError("RuntimeError", pyStr(v), stmt.line);
        }
        case "Assert": {
          if (!pyBool(await evalExpr(stmt.test, env))) {
            const msg = stmt.msg ? pyStr(await evalExpr(stmt.msg, env)) : "AssertionError";
            throw new PyError("AssertionError", msg, stmt.line);
          }
          return;
        }
        case "Del": return;
      }
    }

    return {
      env: rootEnv,
      async run(code, filename = "main.py", replMode = false) {
        steps = 0;
        const ast = parse(tokenize(code));
        let lastVal = null;
        for (const stmt of ast.body) {
          const v = await execStmt(stmt, rootEnv);
          if (replMode && stmt.type === "Expr" && v !== null && v !== undefined) {
            lastVal = v;
            io.onStdout(pyStr(v, true) + "\n");
          }
        }
        return lastVal;
      }
    };
  }

  /* ---------------- Live Syntax Linter ---------------- */
  function lintCode(source) {
    const lines = source.split("\n");
    // Check unclosed brackets
    const stack = [];
    const pairs = { "(": ")", "[": "]", "{": "}" };
    let inStr = null;
    for (let li = 0; li < lines.length; li++) {
      const ln = lines[li];
      for (let ci = 0; ci < ln.length; ci++) {
        const ch = ln[ci];
        if (!inStr && ch === "#") break;
        if (inStr) {
          if (ch === "\\") { ci++; continue; }
          if (ln.startsWith(inStr, ci)) { ci += inStr.length - 1; inStr = null; }
          continue;
        }
        if (ln.startsWith('"""', ci) || ln.startsWith("'''", ci)) {
          inStr = ln.slice(ci, ci + 3); ci += 2; continue;
        }
        if (ch === '"' || ch === "'") { inStr = ch; continue; }
        if (pairs[ch]) stack.push({ ch, line: li + 1 });
        else if (ch === ")" || ch === "]" || ch === "}") {
          const top = stack.pop();
          if (!top || pairs[top.ch] !== ch) {
            return { line: li + 1, message: `Line ${li + 1}: Unexpected '${ch}'` };
          }
        }
      }
      const trimmed = ln.replace(/#.*$/, "").trim();
      if (!inStr && /^(def |class |if |elif |else$|for |while |try$|except|finally$|with )/.test(trimmed) && !trimmed.endsWith(":") && !trimmed.endsWith("\\") && stack.length === 0) {
        return { line: li + 1, message: `Line ${li + 1}: Expected ':' at end of statement` };
      }
    }
    if (stack.length > 0) {
      const last = stack[stack.length - 1];
      return { line: last.line, message: `Line ${last.line}: Unclosed '${last.ch}'` };
    }
    return null;
  }

  /* ---------------- Pyodide WebAssembly Bridge ---------------- */
  let pyodideInstance = null;
  let pyodideLoading = false;

  async function enablePyodide(onProgress) {
    if (pyodideInstance) return true;
    if (pyodideLoading) return false;
    pyodideLoading = true;
    try {
      if (onProgress) onProgress("Loading CPython 3.12 WebAssembly...");
      if (!global.loadPyodide) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
          s.onload = resolve;
          s.onerror = () => reject(new Error("Pyodide CDN unreachable (using offline engine)"));
          document.head.appendChild(s);
        });
      }
      pyodideInstance = await global.loadPyodide({
        indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/"
      });
      await pyodideInstance.loadPackage("micropip");
      pyodideLoading = false;
      if (onProgress) onProgress("CPython 3.12 WebAssembly ready!");
      return true;
    } catch (e) {
      pyodideLoading = false;
      if (onProgress) onProgress(e.message || "Offline engine active");
      return false;
    }
  }

  global.PydroidEngine = {
    isPyodideReady: () => Boolean(pyodideInstance),
    enablePyodide,
    lint: lintCode,
    createRepl(io) {
      return createOfflineRunner(io);
    },
    async installPackage(pkgName, onLog) {
      if (pyodideInstance) {
        if (onLog) onLog(`Collecting ${pkgName} via micropip...`);
        await pyodideInstance.runPythonAsync(`
import micropip
await micropip.install(${JSON.stringify(pkgName)})
`);
        if (onLog) onLog(`Successfully installed ${pkgName}!`);
        return { ok: true, mode: "pyodide" };
      }
      return { ok: true, mode: "simulated" };
    },
    async run(code, filename, io) {
      const started = performance.now();
      if (pyodideInstance && !/import\s+turtle|import\s+tkinter/.test(code)) {
        try {
          pyodideInstance.setStdout({ batched: (t) => io.onStdout(t + "\n") });
          pyodideInstance.setStderr({ batched: (t) => io.onStderr(t + "\n") });
          // Provide async input shim
          global.__pydroid_input = async (p) => await io.onInput(p);
          await pyodideInstance.runPythonAsync(code);
          return { ok: true, ms: Math.round(performance.now() - started), engine: "CPython 3.12 (WASM)" };
        } catch (err) {
          io.onStderr(String(err.message || err) + "\n");
          return { ok: false, ms: Math.round(performance.now() - started), engine: "CPython 3.12 (WASM)" };
        }
      }
      try {
        const runner = createOfflineRunner(io);
        await runner.run(code, filename, false);
        return { ok: true, ms: Math.round(performance.now() - started), engine: "Python 3.12 (Offline)" };
      } catch (err) {
        if (err instanceof PyError) {
          const lineInfo = err.line ? `, line ${err.line}` : "";
          io.onStderr(`Traceback (most recent call last):\n  File "${filename}"${lineInfo}\n${err.pyType}: ${err.message}\n`, err.line);
        } else {
          io.onStderr(`RuntimeError: ${err.message || err}\n`);
        }
        return { ok: false, ms: Math.round(performance.now() - started), engine: "Python 3.12 (Offline)" };
      }
    }
  };
})(window);
