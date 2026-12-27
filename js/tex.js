// Pages and chats show plain text, but an AI often writes maths as LaTeX. This turns it into ordinary symbols: \frac{A}{\pi} becomes A/π and r^2 becomes r².
const pairs = s => Object.fromEntries(s.trim().split(/\s+/).map(x => x.split('=')));
const SIGN = { ...pairs(`alpha=α beta=β gamma=γ delta=δ epsilon=ε varepsilon=ε zeta=ζ eta=η theta=θ vartheta=θ iota=ι kappa=κ lambda=λ mu=μ nu=ν xi=ξ pi=π rho=ρ sigma=σ tau=τ upsilon=υ phi=φ varphi=φ chi=χ psi=ψ omega=ω
  Gamma=Γ Delta=Δ Theta=Θ Lambda=Λ Xi=Ξ Pi=Π Sigma=Σ Phi=Φ Psi=Ψ Omega=Ω times=× cdot=· div=÷ pm=± mp=∓ ast=* star=⋆ circ=° bullet=• le=≤ leq=≤ ge=≥ geq=≥ ne=≠ neq=≠ approx=≈ equiv=≡ sim=~ simeq=≃ cong=≅ propto=∝ ll=≪ gg=≫
  to=→ rightarrow=→ leftarrow=← Rightarrow=⇒ Leftarrow=⇐ leftrightarrow=↔ Leftrightarrow=⇔ implies=⇒ iff=⇔ longrightarrow=→ uparrow=↑ downarrow=↓ mapsto=↦ infty=∞ partial=∂ nabla=∇ int=∫ iint=∬ iiint=∭ oint=∮ sum=∑ prod=∏ in=∈ notin=∉ subset=⊂ subseteq=⊆ supset=⊃ cup=∪ cap=∩ emptyset=∅ varnothing=∅ setminus=∖
  forall=∀ exists=∃ neg=¬ land=∧ wedge=∧ lor=∨ vee=∨ oplus=⊕ otimes=⊗ perp=⊥ parallel=∥ angle=∠ triangle=△ square=□ therefore=∴ because=∵ ldots=… cdots=⋯ dots=… vdots=⋮ degree=° prime=′ hbar=ħ ell=ℓ Re=ℜ Im=ℑ mid=| vert=| Vert=‖ langle=⟨ rangle=⟩ lfloor=⌊ rfloor=⌋ lceil=⌈ rceil=⌉ checkmark=✓ blacksquare=■`), quad: '  ', qquad: '    ' };
const NAME = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln exp lim max min sup inf det dim gcd lcm mod bmod arg ker deg'.split(' ')), WRAP = new Set('text textbf textit textrm mathrm mathbf mathit mathsf mathbb mathcal operatorname boldsymbol boxed underline mbox'.split(' ')), MARK = { bar: '\u0304', overline: '\u0304', hat: '\u0302', widehat: '\u0302', vec: '\u20d7', dot: '\u0307', ddot: '\u0308', tilde: '\u0303' }, DROP = new Set('left right big Big bigg Bigg displaystyle textstyle limits nolimits'.split(' ')), FRAC = new Set(['frac', 'dfrac', 'tfrac', 'cfrac']);
const map = (a, b) => { const q = [...b]; return Object.fromEntries([...a].map((c, i) => [c, q[i]])); };
const SUP = map('0123456789+-−=()abcdefghijklmnoprstuvwxyzTN′', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᵀᴺ′'), SUB = map('0123456789+-−=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ');
const small = (s, m, sign) => { const t = s.replace(/\s/g, ''); if (t === '°') return t; return t && [...t].every(c => m[c]) ? [...t].map(c => m[c]).join('') : sign + ([...t].length > 1 ? `(${s.trim()})` : t); };
const one = s => /^(\d+(\.\d+)?|.[\u0300-\u036f\u20d7]?[⁰¹²³⁴-⁹₀-₉ⁿ]*|d[a-zA-Z])$/u.test(s) || /^\([^()]*\)$/.test(s), sum = s => /[\s+\-−±=/×·]/.test(s);

function tex(s) {
  let i = 0, o = ''; const word = () => { const m = /^\\([a-zA-Z]+)/.exec(s.slice(i)); return m && m[1]; };
  const arg = () => { // {…}, or the next single thing
    while (s[i] === ' ') i++; if (s[i] === '{') { let d = 0, a = i; for (; i < s.length; i++) if (s[i] === '\\') i++; else if (s[i] === '{') d++; else if (s[i] === '}' && !--d) break; return tex(s.slice(a + 1, i++)); }
    const w = word(); if (w) { const a = i; i += w.length + 1; if (FRAC.has(w) || w === 'sqrt' || WRAP.has(w) || MARK[w]) { i = a; return step(); } return tex(s.slice(a, i)); } return s[i++] || '';
  };
  const step = () => {
    const w = word();
    if (w) {
      i += w.length + 1;
      if (FRAC.has(w)) { const a = arg().trim(), b = arg().trim(); const f = (sum(a) && !one(a) ? `(${a})` : a) + '/' + (one(b) ? b : `(${b})`), was = o.at(-1) || '', next = /^\s*([a-zA-Z0-9(]|\\(sqrt|[dtc]?frac|left|pi|theta|alpha|beta|omega|lambda|mu)\b)/.test(s.slice(i)); return next || /[\p{L})]/u.test(was) ? `(${f})` : /\d/.test(was) ? ' ' + f : f; } // so that (√3/4)x² is not read as √3/(4x²)
      if (/^[dt]?binom$/.test(w)) { const a = arg().trim(), b = arg().trim(); return `C(${a}, ${b})`; } if (w === 'sqrt') { let n = ''; if (s[i] === '[') { const e = s.indexOf(']', i); if (e > 0) { n = tex(s.slice(i + 1, e)); i = e + 1; } } const a = arg().trim(); return (n === '3' ? '∛' : n === '4' ? '∜' : small(n, SUP, '') + '√') + (one(a) ? a : `(${a})`); }
      if (WRAP.has(w)) return arg(); if (MARK[w]) { const a = arg(); return [...a].length === 1 ? a + MARK[w] : a; }
      if (w === 'begin' || w === 'end') { arg(); return ''; } if (DROP.has(w)) { if (s[i] === '.') i++; return ''; }
      if (NAME.has(w)) { if (s[i] === '_' && /^(lim|max|min|sup|inf)$/.test(w)) { i++; return `${w}(${arg().replace(/\s/g, '')}) `; } return w + (/[a-zA-Z\\]/.test(s[i] || '') ? ' ' : ''); }
      if (SIGN[w] != null) { if (s[i] === ' ' && /[a-zA-Z0-9\\]/.test(s[i + 1] || '') && /^[α-ωΑ-Ω]$/.test(SIGN[w])) i++; return SIGN[w]; } return w;
    }
    const c = s[i++]; if (c === '\\') { const n = s[i++]; return n === '\\' ? '\n' : ',;: '.includes(n) ? ' ' : n === '!' || n == null ? '' : n === '|' ? '‖' : n; }
    if (c === '^') return small(arg(), SUP, '^'); if (c === '_') return small(arg(), SUB, '_'); if (c === '{' || c === '}') return ''; if (c === '&') return ' '; if (c === '~') return ' '; return c;
  };
  while (i < s.length) { const t = step(); o += t; } return o;
}
const knows = w => SIGN[w] != null || NAME.has(w) || WRAP.has(w) || MARK[w] || DROP.has(w) || FRAC.has(w) || w === 'sqrt' || /^[dt]?binom$/.test(w);
const LOST = [[/\f(?=rac)/g, '\\f'], [/\x08(?=eta|ar\{|oxed)/g, '\\b'], [/\t(?=imes|heta|ext\{|an\b|o\b|frac|herefore|riangle)/g, '\\t'], [/\r(?=ight|ho\b)/g, '\\r'], [/\n(?=eq\b|abla\b)/g, '\\n']]; // "\frac" written into JSON with one backslash arrives as a control character
// Some models write a line break as the two signs \ and n. One that no Latin letter or quote follows is surely that; then the others are too, unless they begin a sign such as \neq.
const BREAK = /\\n(?![a-zA-Z"'`])/, breaks = s => BREAK.test(s) ? s.replace(/(?:\\r)?\\n(?!["'`])([a-zA-Z]*)/g, (m, w) => w && knows('n' + w) ? m : '\n' + w).replace(/\\t(?![a-zA-Z])/g, '  ') : s;
export const mended = s => { s = breaks(s); for (const [a, b] of LOST) s = s.replace(a, b); return s; }; // LaTeX whose backslashes were lost on the way
export function plain(s) {
  s = String(s ?? ''); if (!/[$\\^\f\x08\t\r]/.test(s)) return s; s = mended(s);
  const t = x => tex(x).replace(/ {3,}/g, '  ').trim();
  s = s.replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)/g, (_, a, b, c) => t(a ?? b ?? c));
  s = s.replace(/(?<![\\$\w])\$(?=[^\s$])(?!(?:[astvkf]\d{1,2}|zero|ra|sp|gp|fp|at)\b(?![\s\S]*?[\\^_]))([^$\n]*?[^\s$\\])\$(?![\da-zA-Z])/g, (_, a) => t(a)); // "$5 and $6" is money: a closing sign never follows a space
  s = s.replace(/\\([a-zA-Z]+)(?:\[[^\]\n]*\])?(?:\s*\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\})*(?:[_^](?:\{[^{}]*\}|\w))*/g, (m, w) => knows(w) ? tex(m) : m);
  s = s.replace(/(?<![a-zA-Z])e\^([-−]?\d*[a-z])(?![a-zA-Z(])/g, (m, a) => small(a, SUP, '^').replace(/^(?!\^)/, 'e').replace(/^\^/, 'e^')); // e^4x means e to the 4x
  s = s.replace(/\\[,;:]\s*/g, ' ').replace(/\\!/g, '').replace(/(?<=[\p{L})\]])_\{([^{}\n]*)\}/gu, (m, a) => small(a, SUB, '_')); // spaces and indices written without $
  return s.replace(/\^°/g, '°').replace(/(?<=[\p{L}\p{N})\]])\^(\{[^{}\n]*\}|[-−]?\d+|[a-zA-Z](?![a-zA-Z]))/gu, (m, a) => small(a.replace(/^\{|\}$/g, ''), SUP, '^'));
}
export const plainChat = s => s.split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/).map((x, i) => i % 2 ? x : plain(x)).join('');
