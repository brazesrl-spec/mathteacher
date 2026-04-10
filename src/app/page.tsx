"use client";

import { useState, useRef } from "react";

interface Step {
  rule: string;
  general_rule?: string;
  substitution?: string;
  formula: string;
  explain: string;
}

interface DeriveResult {
  func: string;
  steps: Step[];
  result: string;
}

const KEYBOARD_ROWS = [
  {
    label: "Fonctions",
    keys: [
      { display: "ln(", insert: "ln(" },
      { display: "log(", insert: "log(" },
      { display: "sin(", insert: "sin(" },
      { display: "cos(", insert: "cos(" },
      { display: "tan(", insert: "tan(" },
      { display: "sqrt(", insert: "sqrt(" },
    ],
  },
  {
    label: "Structure",
    keys: [
      { display: "xⁿ", insert: "^" },
      { display: "EXP", insert: "^" },
      { display: "(", insert: "(" },
      { display: ")", insert: ")" },
      { display: "/", insert: "/" },
      { display: "·", insert: "*" },
    ],
  },
  {
    label: "Constantes",
    keys: [
      { display: "x", insert: "x" },
      { display: "π", insert: "pi" },
      { display: "e", insert: "e" },
      { display: "²", insert: "^2" },
      { display: "³", insert: "^3" },
    ],
  },
];

const EXAMPLES = [
  { label: "x^2", value: "x^2" },
  { label: "x^(n+1)", value: "x^(n+1)" },
  { label: "1/x", value: "1/x" },
  { label: "(x+1)/(x-2)", value: "(x+1)/(x-2)" },
  { label: "sqrt(x)", value: "sqrt(x)" },
  { label: "sqrt(x^3)", value: "sqrt(x^3)" },
  { label: "sin(x)", value: "sin(x)" },
  { label: "cos(2x)", value: "cos(2*x)" },
  { label: "tan(x^2)", value: "tan(x^2)" },
  { label: "ln(x)", value: "ln(x)" },
  { label: "log(x)", value: "log(x)" },
  { label: "log(x^2+1)", value: "log(x^2+1)" },
  { label: "3x^2+sin(x)", value: "3*x^2+sin(x)" },
  { label: "(2x+1)^3", value: "(2*x+1)^3" },
  { label: "ln(x)/x", value: "ln(x)/x" },
  { label: "x^2*cos(x)", value: "x^2*cos(x)" },
];

const FORMULAS = [
  { rule: "Constante", formula: "c → 0" },
  { rule: "Puissance", formula: "xⁿ → nxⁿ⁻¹" },
  { rule: "Linéarité", formula: "(af+bg)' = af'+bg'" },
  { rule: "Produit", formula: "(fg)' = f'g+fg'" },
  { rule: "Chaîne", formula: "(f∘g)' = f'(g)·g'" },
  { rule: "sin x", formula: "→ cos x" },
  { rule: "cos x", formula: "→ −sin x" },
  { rule: "ln x", formula: "→ 1/x" },
];

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const maxWidth = 1200;
      const scale = Math.min(1, maxWidth / img.width);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL("image/jpeg", 0.8);
      URL.revokeObjectURL(url);
      resolve(base64.split(",")[1]);
    };
    img.src = url;
  });
}

function formatFormula(raw: string): string {
  let s = raw;
  s = s.replace(/\*/g, " · ");
  s = s.replace(/\^(\d)/g, (_, d: string) => {
    const supers: Record<string, string> = {
      "0": "⁰", "1": "¹", "2": "²", "3": "³",
      "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷",
      "8": "⁸", "9": "⁹",
    };
    return supers[d] || `^${d}`;
  });
  s = s.replace(/sqrt\(/g, "√(");
  return s;
}

export default function Home() {
  const [func, setFunc] = useState("");
  const [data, setData] = useState<DeriveResult | null>(null);
  const [visibleSteps, setVisibleSteps] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrFunctions, setOcrFunctions] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function insert(text: string) {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const newVal = el.value.slice(0, start) + text + el.value.slice(end);
    setFunc(newVal);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    }, 0);
  }

  function handleBackspace() {
    const el = inputRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    if (start !== end) {
      const newVal = el.value.slice(0, start) + el.value.slice(end);
      setFunc(newVal);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start, start);
      }, 0);
    } else if (start > 0) {
      const newVal = el.value.slice(0, start - 1) + el.value.slice(start);
      setFunc(newVal);
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start - 1, start - 1);
      }, 0);
    }
  }

  const handleDerive = async () => {
    if (!func.trim()) return;
    setLoading(true);
    setError("");
    setData(null);
    setVisibleSteps(0);
    setOcrFunctions([]);

    try {
      const res = await fetch("/api/derive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ func: func.trim() }),
      });
      if (!res.ok) throw new Error("Erreur serveur");
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
    } catch {
      setError("Erreur lors du calcul. Vérifie ta fonction et réessaie.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset file input so same file can be re-selected
    e.target.value = "";

    setOcrLoading(true);
    setError("");
    setOcrFunctions([]);
    setData(null);

    try {
      let base64: string;
      let mediaType: string;

      if (file.type === "application/pdf") {
        // PDF: send raw base64, no compression
        if (file.size > 10 * 1024 * 1024) {
          setError("PDF trop volumineux (max 10 MB).");
          setOcrLoading(false);
          return;
        }
        const buffer = await file.arrayBuffer();
        base64 = btoa(
          new Uint8Array(buffer).reduce(
            (data, byte) => data + String.fromCharCode(byte),
            ""
          )
        );
        mediaType = "application/pdf";
      } else {
        // Image: compress to JPEG 1200px max width
        base64 = await compressImage(file);
        mediaType = "image/jpeg";
      }

      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ base64, mediaType }),
      });
      if (!res.ok) throw new Error("Erreur serveur");
      const json = await res.json();
      if (json.error) throw new Error(json.error);

      const fns: string[] = json.functions || [];
      if (fns.length === 0) {
        setError("Aucune fonction trouvée. Essaie de saisir manuellement.");
      } else if (fns.length === 1) {
        setFunc(fns[0]);
        inputRef.current?.focus();
      } else {
        setOcrFunctions(fns);
      }
    } catch {
      setError("Impossible de lire l'exercice, saisis manuellement.");
    } finally {
      setOcrLoading(false);
    }
  };

  const allStepsVisible = data ? visibleSteps >= data.steps.length : false;

  return (
    <main className="max-w-xl mx-auto px-4 py-8">
      {/* Title */}
      <h1 className="text-2xl font-bold text-gray-900 mb-6 text-center">
        Dérivées — Exercices
      </h1>

      {/* Input field + photo button */}
      <div className="mb-3">
        <div className="flex items-center gap-2">
          <label className="text-lg font-semibold text-gray-700 shrink-0">
            f(x) =
          </label>
          <input
            ref={inputRef}
            type="text"
            value={func}
            onChange={(e) => setFunc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleDerive();
            }}
            placeholder="ex: 3x^2 + 5x - 7"
            className="w-full border border-gray-300 rounded-lg px-4 py-3 font-mono text-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={ocrLoading}
            className="shrink-0 bg-gray-100 border border-gray-300 rounded-lg px-3 py-3 hover:bg-gray-200 active:bg-gray-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Photo / PDF"
          >
            {ocrLoading ? (
              <svg className="animate-spin h-5 w-5 text-gray-500" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <span className="text-base">📷</span>
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            capture="environment"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
        {ocrLoading && (
          <div className="mt-2 text-sm text-gray-500 flex items-center gap-2">
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Lecture en cours…
          </div>
        )}
      </div>

      {/* OCR multiple functions choice */}
      {ocrFunctions.length > 1 && (
        <div className="mb-4 p-3 bg-violet-50 border border-violet-200 rounded-xl">
          <div className="text-sm text-violet-700 font-medium mb-2">
            Plusieurs fonctions détectées — choisis-en une :
          </div>
          <div className="flex flex-wrap gap-2">
            {ocrFunctions.map((fn, i) => (
              <button
                key={i}
                onClick={() => {
                  setFunc(fn);
                  setOcrFunctions([]);
                  inputRef.current?.focus();
                }}
                className="px-3 py-1.5 font-mono text-sm bg-white border border-violet-300 rounded-lg hover:bg-violet-100 transition-colors cursor-pointer"
              >
                {fn}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Math Keyboard */}
      <div className="mb-4 space-y-1.5">
        {KEYBOARD_ROWS.map((row) => (
          <div key={row.label} className="flex flex-wrap gap-1.5 items-center">
            <span className="text-[11px] text-gray-400 w-[70px] shrink-0">
              {row.label}
            </span>
            {row.keys.map((k) => (
              <button
                key={k.display}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => insert(k.insert)}
                className="bg-gray-100 hover:bg-gray-200 active:bg-gray-300 border border-gray-300 rounded px-3 py-1.5 font-mono text-sm cursor-pointer select-none transition-colors"
              >
                {k.display}
              </button>
            ))}
            {row === KEYBOARD_ROWS[KEYBOARD_ROWS.length - 1] && (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleBackspace}
                  className="bg-gray-100 hover:bg-red-50 hover:border-red-300 active:bg-red-100 border border-gray-300 rounded px-3 py-1.5 font-mono text-sm cursor-pointer select-none transition-colors"
                >
                  ⌫
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setFunc("");
                    setTimeout(() => inputRef.current?.focus(), 0);
                  }}
                  className="bg-gray-100 hover:bg-red-50 hover:border-red-300 active:bg-red-100 border border-gray-300 rounded px-3 py-1.5 font-mono text-sm cursor-pointer select-none transition-colors"
                >
                  C
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Formula preview */}
      {func.trim() && (
        <div className="mb-4 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200">
          <span className="text-xs text-gray-400 mr-2">Aperçu :</span>
          <span className="font-mono text-lg">{formatFormula(func)}</span>
        </div>
      )}

      {/* Derive button */}
      <button
        onClick={handleDerive}
        disabled={loading || !func.trim()}
        className="w-full bg-violet-600 hover:bg-violet-700 text-white font-semibold py-3 rounded-xl mt-2 mb-6 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Calcul en cours…
          </span>
        ) : (
          "Dériver"
        )}
      </button>

      {/* Error */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Steps */}
      {data && (
        <div className="mb-6">
          <div className="text-sm text-gray-500 font-mono mb-4">
            {data.func}
          </div>

          <div className="space-y-3">
            {data.steps.slice(0, visibleSteps).map((step, i) => (
              <div
                key={i}
                className="animate-fade-in bg-white border border-gray-200 rounded-xl p-5 shadow-sm"
              >
                {/* Badge */}
                <span className="inline-block px-2.5 py-0.5 bg-violet-100 text-violet-800 text-xs font-semibold rounded-full mb-3">
                  {step.rule}
                </span>

                {/* General rule */}
                {step.general_rule && (
                  <div className="text-xs text-gray-400 italic border-b border-gray-100 pb-2 mb-3">
                    Règle : {step.general_rule}
                  </div>
                )}

                {/* Substitution */}
                {step.substitution && (
                  <div className="bg-[#f5f3ff] border-l-[3px] border-[#7c3aed] rounded-md px-3 py-2 my-2">
                    <div className="text-xs font-sans font-medium text-[#7c3aed] mb-1">
                      On pose :
                    </div>
                    <div className="font-mono text-[13px] text-[#5b21b6] leading-relaxed">
                      {step.substitution.split("\n").map((line, j) => (
                        <div key={j}>{line}</div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Formula application */}
                <div className="font-mono text-base text-gray-900 font-medium leading-[1.8] tracking-[0.01em]">
                  {step.formula.split("=").map((part, j, arr) => (
                    <div key={j} className={j > 0 ? "pl-4" : ""}>
                      {j > 0 && "= "}
                      {part.trim()}
                      {j < arr.length - 1 ? "" : ""}
                    </div>
                  ))}
                </div>

                {/* Explanation */}
                <div className="text-sm text-gray-500 mt-3 border-l-[3px] border-gray-200 pl-3 leading-relaxed">
                  {step.explain}
                </div>
              </div>
            ))}
          </div>

          {!allStepsVisible && (
            <button
              onClick={() => setVisibleSteps((v) => v + 1)}
              className="w-full py-2.5 border-2 border-dashed border-violet-300 text-violet-600 font-medium rounded-xl hover:bg-violet-50 transition-colors mt-3"
            >
              Étape suivante ({visibleSteps + 1}/{data.steps.length})
            </button>
          )}

          {allStepsVisible && (
            <div className="animate-fade-in bg-green-50 border border-green-300 rounded-xl p-5 mt-3">
              <div className="text-green-800 font-bold text-lg font-mono">
                {data.result}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Syntax guide */}
      <details className="mb-6">
        <summary className="cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-700">
          Guide de saisie — exemples cliquables
        </summary>
        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              onClick={() => {
                setFunc(ex.value);
                inputRef.current?.focus();
              }}
              className="text-left px-3 py-2 font-mono text-sm bg-gray-50 border border-gray-200 rounded-lg hover:bg-violet-50 hover:border-violet-300 transition-colors cursor-pointer"
            >
              {ex.label}
            </button>
          ))}
        </div>
      </details>

      {/* Formula reference */}
      <details className="mb-8">
        <summary className="cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-700">
          Rappel des formules
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {FORMULAS.map((f) => (
            <div
              key={f.rule}
              className="bg-gray-50 rounded-lg p-3 border border-gray-100"
            >
              <div className="text-xs font-semibold text-violet-600 mb-1">
                {f.rule}
              </div>
              <div className="font-mono text-sm text-gray-700">{f.formula}</div>
            </div>
          ))}
        </div>
      </details>
    </main>
  );
}
