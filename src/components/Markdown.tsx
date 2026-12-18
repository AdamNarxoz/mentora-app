"use client";

import { Fragment, type ReactNode } from "react";

/** Small, safe Markdown renderer (no HTML injection): headings, lists, tables, code, quotes, bold/italic/code/links. */

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", n: "ⁿ" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };
const TEX: Record<string, string> = {
  cdot: "·", times: "×", div: "÷", pm: "±", leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", approx: "≈", infty: "∞",
  implies: "⇒", Rightarrow: "⇒", rightarrow: "→", to: "→", leftarrow: "←", Leftrightarrow: "⇔", iff: "⇔", alpha: "α", beta: "β",
  gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", Sigma: "Σ",
  tau: "τ", phi: "φ", omega: "ω", Omega: "Ω", circ: "°", degree: "°", sum: "Σ", int: "∫", partial: "∂", nabla: "∇", in: "∈",
  cup: "∪", cap: "∩", forall: "∀", exists: "∃", angle: "∠", perp: "⊥", parallel: "∥", sqrt: "√", quad: " ", qquad: "  ", ",": " ", ";": " ",
};

/** Converts common LaTeX fragments to readable Unicode (fallback if the model still uses LaTeX). */
export function texToText(src: string): string {
  return src.replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g, (_m, a, b, c, d) => {
    let s: string = a ?? b ?? c ?? d ?? "";
    for (let i = 0; i < 3; i++) {
      s = s
        .replace(/\\(?:d|t)?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)")
        .replace(/\\sqrt\{([^{}]*)\}/g, "√($1)")
        .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, "$1")
        .replace(/\\(?:vec|overrightarrow)\{([^{}]*)\}/g, "$1⃗")
        .replace(/\\(?:bar|overline)\{([^{}]*)\}/g, "$1̄");
    }
    s = s
      .replace(/\^\{([^{}]*)\}/g, (_x, e: string) => (/^[0-9+\-n]+$/.test(e) ? e.split("").map((ch) => SUP[ch]).join("") : `^(${e})`))
      .replace(/\^([0-9n])/g, (_x, e: string) => SUP[e])
      .replace(/_\{([0-9]+)\}/g, (_x, e: string) => e.split("").map((ch) => SUB[ch]).join(""))
      .replace(/_([0-9])/g, (_x, e: string) => SUB[e])
      .replace(/\\([a-zA-Z]+|[,;])/g, (m0, name: string) => TEX[name] ?? m0.slice(1))
      .replace(/[{}]/g, "")
      .replace(/\\left|\\right/g, "");
    return s.trim();
  });
}

function inline(text: string, keyBase = ""): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const k = `${keyBase}-${i++}`;
    if (tok.startsWith("`")) out.push(<code key={k} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-rose-600 dark:bg-slate-800 dark:text-rose-300">{tok.slice(1, -1)}</code>);
    else if (tok.startsWith("**") || tok.startsWith("__")) out.push(<strong key={k} className="font-semibold text-slate-900 dark:text-white">{inline(tok.slice(2, -2), k)}</strong>);
    else if (tok.startsWith("[")) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)!;
      const href = /^(https?:|mailto:)/i.test(mm[2]) ? mm[2] : "#";
      out.push(
        <a key={k} href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline dark:text-indigo-400">
          {mm[1]}
        </a>,
      );
    } else out.push(<em key={k}>{inline(tok.slice(1, -1), k)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function splitRow(line: string) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

export default function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = texToText(text.replace(/\r\n/g, "\n")).split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  while (i < lines.length) {
    const line = lines[i];
    const k = `b${key++}`;
    if (!line.trim()) {
      i++;
      continue;
    }
    // code block
    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={k} className="my-3 overflow-x-auto rounded-xl bg-slate-900 p-4 text-sm text-slate-100">
          <code>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const cls =
        level === 1
          ? "mt-2 mb-3 text-2xl font-bold text-slate-900 dark:text-white"
          : level === 2
            ? "mt-5 mb-2 text-lg font-semibold text-indigo-700 dark:text-indigo-300"
            : "mt-4 mb-1.5 text-base font-semibold text-slate-900 dark:text-white";
      const Tag = (`h${Math.min(level + 1, 6)}`) as "h2";
      blocks.push(<Tag key={k} className={cls}>{inline(h[2], k)}</Tag>);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push(<hr key={k} className="my-4 border-slate-200 dark:border-slate-700" />);
      i++;
      continue;
    }
    // table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
      blocks.push(
        <div key={k} className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="border border-slate-200 bg-slate-50 px-3 py-2 text-left font-semibold dark:border-slate-700 dark:bg-slate-800">
                    {inline(c, `${k}h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, j) => (
                    <td key={j} className="border border-slate-200 px-3 py-2 align-top dark:border-slate-700">
                      {inline(c, `${k}r${ri}c${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (line.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) q.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(
        <blockquote key={k} className="my-3 border-l-4 border-indigo-300 pl-4 italic text-slate-600 dark:border-indigo-500/50 dark:text-slate-300">
          {inline(q.join(" "), k)}
        </blockquote>,
      );
      continue;
    }
    // lists
    const isUl = (l: string) => /^\s*[-*+•]\s+/.test(l);
    const isOl = (l: string) => /^\s*\d+[.)]\s+/.test(l);
    if (isUl(line) || isOl(line)) {
      const ordered = isOl(line);
      const items: { text: string; indent: number }[] = [];
      while (i < lines.length && (isUl(lines[i]) || isOl(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i];
        const indent = l.match(/^\s*/)![0].length;
        if (isUl(l) || isOl(l)) items.push({ text: l.replace(/^\s*([-*+•]|\d+[.)])\s+/, ""), indent });
        else items[items.length - 1].text += " " + l.trim();
        i++;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag key={k} className={`my-2 space-y-1 pl-6 ${ordered ? "list-decimal" : "list-disc"} marker:text-indigo-400`}>
          {items.map((it, j) => (
            <li key={j} style={{ marginLeft: Math.min(it.indent, 8) * 6 }}>
              {inline(it.text, `${k}-${j}`)}
            </li>
          ))}
        </ListTag>,
      );
      continue;
    }
    // paragraph
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>|\s*[-*+•]\s|\s*\d+[.)]\s)/.test(lines[i])) para.push(lines[i++]);
    if (!para.length) para.push(lines[i++]);
    blocks.push(
      <p key={k} className="my-2 leading-relaxed">
        {para.map((p, j) => (
          <Fragment key={j}>
            {j > 0 && <br />}
            {inline(p, `${k}-${j}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className={`text-[15px] text-slate-700 dark:text-slate-200 ${className || ""}`}>{blocks}</div>;
}
