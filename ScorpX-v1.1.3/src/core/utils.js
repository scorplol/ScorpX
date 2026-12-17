const SUPERSCRIPT_CHARACTERS = Object.freeze({
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻"
});

function extractCorrectOptionNumbers(text) {
  if (!/(?:teising(?:i|os)\s+(?:teiginiai|variantai|atsakymai)|(?:correct|true)\s+(?:statements|options)|following\s+(?:statements|options)\s+(?:are\s+)?(?:correct|true))/i.test(text)) {
    return text;
  }
  const numbers = [...text.matchAll(/^\s*(\d+)[.)]\s+/gm)].map((match) => match[1]);
  return numbers.length ? [...new Set(numbers)].join(", ") : text;
}


const EXPRESSION_SUPERSCRIPTS = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-" };
function bigGcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    [a, b] = [b, a % b];
  }
  return a || 1n;
}
function makeRational(n, d = 1n) {
  if (d === 0n) {
    throw new Error("division by zero");
  }
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = bigGcd(n, d);
  return { n: n / g, d: d / g };
}
function evaluateExpression(source, variables = {}) {
  try {
    const text = String(source)
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) => `^(${[...run].map((c) => EXPRESSION_SUPERSCRIPTS[c]).join("")})`)
      .replace(/[\u2212\u2012\u2013\u2014]/g, "-")
      .replace(/[×·⋅]/g, "*")
      .replace(/÷/g, "/")
      .replace(/\s+/g, "");
    const tokens = [];
    for (let i = 0; i < text.length;) {
      const rest = text.slice(i);
      let m;
      if ((m = rest.match(/^\d+(?:[.,]\d+)?/))) {
        tokens.push({ t: "num", v: m[0].replace(",", ".") });
        i += m[0].length;
      } else if (/^[a-zA-Z]/.test(rest)) {
        tokens.push({ t: "var", v: rest[0] });
        i += 1;
      } else if (/^[-+*/^()]/.test(rest)) {
        tokens.push({ t: rest[0] });
        i += 1;
      } else {
        return null;
      }
    }
    let pos = 0;
    const peek = () => tokens[pos]?.t;
    const take = (type) => {
      if (peek() !== type) {
        throw new Error(`expected ${type}`);
      }
      return tokens[pos++];
    };
    const add = (a, b) => makeRational(a.n * b.d + b.n * a.d, a.d * b.d);
    const mul = (a, b) => makeRational(a.n * b.n, a.d * b.d);
    const neg = (a) => makeRational(-a.n, a.d);
    const inv = (a) => makeRational(a.d, a.n);
    const pow = (base, exponent) => {
      if (exponent.d !== 1n || exponent.n > 40n || exponent.n < -40n) {
        throw new Error("unsupported exponent");
      }
      let result = makeRational(1n);
      const times = exponent.n < 0n ? -exponent.n : exponent.n;
      for (let k = 0n; k < times; k += 1n) {
        result = mul(result, base);
      }
      return exponent.n < 0n ? inv(result) : result;
    };
    const parseNumber = (value) => {
      const [whole, fraction = ""] = value.split(".");
      return makeRational(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
    };
    function expression() {
      let value = term();
      while (peek() === "+" || peek() === "-") {
        const op = tokens[pos++].t;
        const right = term();
        value = op === "+" ? add(value, right) : add(value, neg(right));
      }
      return value;
    }
    function term() {
      let value = unary();
      for (;;) {
        const next = peek();
        if (next === "*" || next === "/") {
          pos += 1;
          const right = unary();
          value = next === "*" ? mul(value, right) : mul(value, inv(right));
        } else if (next === "var" || next === "(") {
          value = mul(value, power()); // implicit multiplication
        } else {
          return value;
        }
      }
    }
    function unary() {
      if (peek() === "-") {
        pos += 1;
        return neg(unary());
      }
      if (peek() === "+") {
        pos += 1;
        return unary();
      }
      return power();
    }
    function power() {
      const base = atom();
      if (peek() === "^") {
        pos += 1;
        let sign = 1n;
        if (peek() === "-") {
          pos += 1;
          sign = -1n;
        }
        const exponent = peek() === "(" ? atom() : parseNumber(take("num").v);
        return pow(base, makeRational(exponent.n * sign, exponent.d));
      }
      return base;
    }
    function atom() {
      const token = tokens[pos];
      if (!token) {
        throw new Error("unexpected end");
      }
      if (token.t === "num") {
        pos += 1;
        return parseNumber(token.v);
      }
      if (token.t === "var") {
        pos += 1;
        const value = variables[token.v] ?? variables[token.v.toLowerCase()];
        if (value === undefined) {
          throw new Error(`unknown variable ${token.v}`);
        }
        return value;
      }
      if (token.t === "(") {
        pos += 1;
        const value = expression();
        take(")");
        return value;
      }
      throw new Error("unexpected token");
    }
    const result = expression();
    if (pos !== tokens.length) {
      return null;
    }
    return result;
  } catch (error) {
    return null;
  }
}
function formatRational(value) {
  return value.d === 1n ? value.n.toString() : `${value.n}/${value.d}`;
}
function rationalForms(value, preferDecimal = false) {
  const fraction = value.d === 1n ? value.n.toString() : `${value.n}/${value.d}`;
  let d = value.d;
  let twos = 0;
  let fives = 0;
  while (d % 2n === 0n) { d /= 2n; twos += 1; }
  while (d % 5n === 0n) { d /= 5n; fives += 1; }
  const forms = [];
  if (value.d !== 1n && d === 1n) {
    const digits = Math.max(twos, fives);
    const negative = value.n < 0n;
    const abs = negative ? -value.n : value.n;
    const scaled = (abs * 10n ** BigInt(digits)) / value.d;
    let text = scaled.toString().padStart(digits + 1, "0");
    text = `${text.slice(0, text.length - digits)}.${text.slice(text.length - digits)}`;
    const dot = (negative ? "-" : "") + text;
    const comma = dot.replace(".", ",");
    forms.push(...(preferDecimal ? [dot, comma, fraction] : [fraction, dot, comma]));
  } else {
    forms.push(fraction);
  }
  return forms;
}
const POWER_DIGITS = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
function combinePowerProduct(line) {
  const field = String(line ?? "").match(/^(\s*\[\d+\]\s*)(.+)$/);
  if (field) {
    return field[1] + combinePowerProduct(field[2]);
  }
  const text = String(line ?? "").trim();
  if (!text || text.length > 120 || !/[×·⋅*]/.test(text)) {
    return line;
  }
  if (/[=<>≤≥≠≈√()[\]{}/,;:%π]/u.test(text)) {
    return line;
  }
  const caret = text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `^${[...run].map((character) => POWER_DIGITS[character]).join("")}`)
    .replace(/[\u2212\u2012\u2013\u2014]/g, "-");
  const sign = caret.startsWith("-") ? -1 : 1;
  let rest = caret.replace(/^[+-]/, "").trim();
  let coefficient = 1;
  let factors = 0;
  const exponents = new Map();
  while (rest) {
    if (factors > 0) {
      const separator = rest.match(/^\s*[×·⋅*]\s*/);
      if (separator) {
        rest = rest.slice(separator[0].length);
      } else if (/^[A-Za-z]/.test(rest)) {
        rest = rest.replace(/^\s+/, ""); // "2y" and "y x" are products too
      } else {
        return line;
      }
    }
    const factor = rest.match(/^(\d+(?:[.,]\d+)?)|^([A-Za-z])/);
    if (!factor) {
      return line;
    }
    rest = rest.slice(factor[0].length);
    let exponent = 1;
    const power = rest.match(/^\s*\^\s*\(?\s*(-?\d+)\s*\)?/);
    if (power) {
      exponent = Number(power[1]);
      rest = rest.slice(power[0].length);
    }
    if (factor[2]) {
      exponents.set(factor[2], (exponents.get(factor[2]) || 0) + exponent);
    } else if (power) {
      return line; // "6 × 10³" is scientific notation, not a power of a base
    } else {
      coefficient *= Number(factor[1].replace(",", "."));
    }
    factors += 1;
  }
  const variables = [...exponents.entries()]
    .filter(([, exponent]) => exponent !== 0)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  if (factors < 2 || !variables.length) {
    return line;
  }
  const variableText = variables
    .map(([name, exponent]) => (exponent === 1 ? name : `${name}^${exponent}`))
    .join("");
  const value = coefficient * sign;
  if (value === 0) {
    return "0";
  }
  if (value === 1) {
    return variableText;
  }
  if (value === -1) {
    return `-${variableText}`;
  }
  const coefficientText = Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)));
  return `${coefficientText}${variableText}`;
}

const MONOMIAL_SUPERSCRIPTS = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };
const VULGAR_FRACTIONS = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8" };

function monomialSource(raw) {
  let text = String(raw ?? "");
  for (const [fraction, plain] of Object.entries(VULGAR_FRACTIONS)) {
    text = text.split(fraction).join(plain);
  }
  return text
    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2")
    .replace(/\\(?:cdot|times)/g, " × ")
    .replace(/[·⋅]/g, " × ")
    .replace(/\*\*/g, "^")
    .replace(/\\left|\\right/g, " ")
    .replace(/[{}]/g, "")
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (run) => `^${[...run].map((character) => MONOMIAL_SUPERSCRIPTS[character]).join("")}`)
    .replace(/[\u2212\u2012\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/(\d)\s+([A-Za-z])/g, "$1$2");
}

function decimalRational(text) {
  const [whole, fraction = ""] = String(text).replace(",", ".").split(".");
  if (!fraction) {
    return makeRational(BigInt(whole || "0"), 1n);
  }
  return makeRational(BigInt((whole || "0") + fraction), 10n ** BigInt(fraction.length));
}

function parseMonomialFactor(source) {
  let text = String(source).replace(/\s+/g, "");
  if (!text) {
    return null;
  }
  let sign = 1n;
  if (/^[+-]/.test(text)) {
    if (text[0] === "-") {
      sign = -1n;
    }
    text = text.slice(1);
  }
  let numerator = 1n;
  let denominator = 1n;
  const fraction = text.match(/^(\d+(?:[.,]\d+)?)\/(\d+(?:[.,]\d+)?)/);
  if (fraction) {
    const top = decimalRational(fraction[1]);
    const bottom = decimalRational(fraction[2]);
    if (bottom.n === 0n) {
      return null;
    }
    numerator = top.n * bottom.d;
    denominator = top.d * bottom.n;
    text = text.slice(fraction[0].length);
  } else {
    const number = text.match(/^\d+(?:[.,]\d+)?/);
    if (number) {
      const value = decimalRational(number[0]);
      numerator = value.n;
      denominator = value.d;
      text = text.slice(number[0].length);
    }
  }
  const powers = new Map();
  let letters = 0;
  while (text) {
    const letter = text.match(/^([A-Za-z])/);
    if (!letter) {
      return null;
    }
    text = text.slice(1);
    let exponent = 1;
    const power = text.match(/^\^\(?([+-]?\d+)\)?/);
    if (power) {
      exponent = Number(power[1]);
      if (!Number.isInteger(exponent) || Math.abs(exponent) > 40) {
        return null;
      }
      text = text.slice(power[0].length);
    }
    powers.set(letter[1], (powers.get(letter[1]) || 0) + exponent);
    letters += 1;
    if (letters > 4) {
      return null;
    }
  }
  return { coefficient: makeRational(numerator * sign, denominator), powers, letters };
}

function formatMonomialProduct(coefficient, powers) {
  const variables = [...powers.entries()]
    .filter(([, exponent]) => exponent !== 0)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  const variableText = variables
    .map(([name, exponent]) => (exponent === 1 ? name : `${name}^${exponent}`))
    .join("");
  if (!variableText) {
    return coefficient.d === 1n ? coefficient.n.toString() : `${coefficient.n}/${coefficient.d}`;
  }
  if (coefficient.d === 1n) {
    if (coefficient.n === 1n) {
      return variableText;
    }
    if (coefficient.n === -1n) {
      return `-${variableText}`;
    }
    return `${coefficient.n}${variableText}`;
  }
  const negative = coefficient.n < 0n;
  const top = negative ? -coefficient.n : coefficient.n;
  return `${negative ? "-" : ""}${top}/${coefficient.d}${variableText}`;
}

function solveMonomialProductLocally(source) {
  const text = monomialSource(source);
  if (!text) {
    return null;
  }
  const termPattern = /([+-]?(?:\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?)?(?:[A-Za-z](?:\^[+-]?\d+)?)+|[+-]?\d+(?:[.,]\d+)?)/g;
  const terms = [];
  let match;
  while ((match = termPattern.exec(text))) {
    terms.push({ text: match[0], start: match.index, end: match.index + match[0].length });
  }
  for (let i = 0; i < terms.length; i += 1) {
    const first = parseMonomialFactor(terms[i].text);
    if (!first) {
      continue;
    }
    let coefficient = first.coefficient;
    const powers = new Map(first.powers);
    let letters = first.letters;
    let product = null;
    let end = terms[i].end;
    for (let j = i + 1; j < terms.length; j += 1) {
      if (!/^×$/.test(text.slice(terms[j - 1].end, terms[j].start).trim())) {
        break;
      }
      const factor = parseMonomialFactor(terms[j].text);
      if (!factor) {
        break;
      }
      coefficient = makeRational(coefficient.n * factor.coefficient.n, coefficient.d * factor.coefficient.d);
      for (const [name, exponent] of factor.powers) {
        powers.set(name, (powers.get(name) || 0) + exponent);
      }
      letters += factor.letters;
      end = terms[j].end;
      product = { coefficient, powers, letters };
    }
    if (product && product.letters > 0) {
      return {
        answer: formatMonomialProduct(product.coefficient, product.powers),
        expression: text.slice(terms[i].start, end).trim()
      };
    }
  }
  return null;
}

function parseRationalText(value) {
  const text = String(value).replace(/[\u2212\u2012\u2013\u2014]/g, "-").replace(/\s+/g, "");
  const match = text.match(/^(-?\d+(?:[.,]\d+)?)(?:\/(-?\d+(?:[.,]\d+)?))?$/);
  if (!match) {
    return null;
  }
  const result = evaluateExpression(match[2] ? `${match[1]}/${match[2]}` : match[1]);
  return result;
}

globalThis.MathSolverUtils = Object.freeze({
  evaluateExpression,
  formatRational,
  rationalForms,
  parseRationalText,
  solveMonomialProductLocally,
  normalizeAnswerText(text) {
    const normalized = text
      .replace(/\$\$?/g, "")
      .replace(/\*\*(.*?)\*\*/gs, "$1")
      .replace(/__(.*?)__/gs, "$1")
      .replace(/(^|\n)\s{0,3}#{1,6}\s*/g, "$1")
      .replace(/\\cdot\b/g, "×")
      .replace(/\\times\b/g, "×")
      .replace(/\\div\b/g, "÷")
      .replace(/\\pm\b/g, "±")
      .replace(/\\notin\b/g, "∉")
      .replace(/\\in\b/g, "∈")
      .replace(/(^|[\s,;])([^\n,;:]+?)\s+(?:nepriklauso(?:\s+(?:aibei|aibėje|aibeje))?|n(?:ėra|era)\s+(?:aibėje|aibeje|aibei)|not\s+in|not\s+an?\s+element\s+of|does\s+not\s+belong\s+to)\s+([A-Z][A-Za-z0-9_]*|[ℕℤℚℝℂ])(?=$|[\s,.;:])/giu, "$1$2 ∉ $3")
      .replace(/(^|[\s,;])([^\n,;:]+?)\s+(?:in|(?:(?:yra\s+)?elementas(?:\s+(?:aibei|aibėje|aibeje))?|priklauso(?:\s+(?:aibei|aibėje|aibeje))?|belongs(?:\s+to)?(?:\s+the\s+set)?|is\s+(?:an?\s+)?element\s+of))\s+([A-Z][A-Za-z0-9_]*|[ℕℤℚℝℂ])(?=$|[\s,.;:])/giu, "$1$2 ∈ $3")
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)")
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2")
      .replace(/\\text\s*\{([^{}]*)\}/g, "$1")
      .replace(/\\([{}])/g, "$1")
      .replace(/\bsqrt\s*\(\s*(\d+(?:[.,]\d+)?)\s*\)/gi, "√$1")
      .replace(/\bsqrt\s*\(([^()]*)\)/gi, "√($1)")
      .replace(/([A-Za-z0-9)\]])\s*\^\s*\{?([+-]?\d+)\}?/g, (_, base, exponent) =>
        base + [...exponent].map((character) => SUPERSCRIPT_CHARACTERS[character]).join("")
      )
      .replace(/\b((?:km|hm|dam|dm|cm|mm|m))([23])\b/gi, (_, unit, power) =>
        unit + SUPERSCRIPT_CHARACTERS[power]
      )
      .replace(/\s*\*\s*/g, " × ")
      .replace(/\)\s*\/\s*\(/g, ") ÷ (")
      .replace(/[ \t]+\n/g, "\n")
      .split("\n")
      .map((line) => combinePowerProduct(line))
      .join("\n")
      .trim();
    return extractCorrectOptionNumbers(normalized);
  }
});
