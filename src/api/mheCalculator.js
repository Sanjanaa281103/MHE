/**
 * MHE Formula Parser & Calculation Engine
 * Implements dynamic MHE calculation per Understanding Document Section 7.4:
 * - Manhours = Manpower * 8 hrs (or configured shift hours)
 * - MHE = evaluated MHE Formula (default: (Manpower * 8) / Engines)
 * - Safe expression evaluation (no eval) with division-by-zero protection.
 */

export const DEFAULT_MHE_FORMULA = '(Manpower * 8) / Engines';

const ALLOWED_VARS = {
  manpower: 'manpower',
  mp: 'manpower',
  hours: 'hours',
  shifthours: 'hours',
  manhours: 'manhours',
  mh: 'manhours',
  engines: 'engines',
  production: 'engines',
  prod: 'engines'
};

/**
 * Tokenize an arithmetic MHE formula expression
 */
function tokenize(expr) {
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dotCount++;
        numStr += expr[i];
        i++;
      }
      if (dotCount > 1 || numStr === '.') {
        throw new Error(`Invalid number "${numStr}"`);
      }
      tokens.push({ type: 'num', value: parseFloat(numStr) });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) {
        ident += expr[i];
        i++;
      }
      const key = ALLOWED_VARS[ident.toLowerCase()];
      if (!key) {
        throw new Error(`Unknown variable "${ident}". Allowed: Manpower, Hours, Manhours, Engines`);
      }
      tokens.push({ type: 'var', value: key });
      continue;
    }

    throw new Error(`Unsupported character "${ch}"`);
  }

  return tokens;
}

/**
 * Recursive-descent parser & evaluator for arithmetic expressions
 */
function evaluateTokens(tokens, scope) {
  let pos = 0;

  function peek() {
    return tokens[pos];
  }

  function consume() {
    return tokens[pos++];
  }

  function parseExpression() {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) {
          const err = new Error('Division by zero');
          err.code = 'ZERO_DIVISION';
          throw err;
        }
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor() {
    const tok = peek();
    if (!tok) {
      throw new Error('Unexpected end of expression');
    }

    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseFactor();
      return tok.value === '-' ? -val : val;
    }

    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const val = parseExpression();
      if (!peek() || peek().value !== ')') {
        throw new Error('Missing closing parenthesis ")"');
      }
      consume();
      return val;
    }

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'var') {
      consume();
      return scope[tok.value] ?? 0;
    }

    throw new Error(`Unexpected token "${tok.value}"`);
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error(`Unexpected token "${tokens[pos].value}"`);
  }
  return result;
}

/**
 * Validate an MHE formula expression before saving
 */
export function validateMheFormula(formula) {
  if (!formula || typeof formula !== 'string' || !formula.trim()) {
    return { valid: false, error: 'Formula expression cannot be empty.' };
  }

  try {
    const tokens = tokenize(formula.trim());
    if (tokens.length === 0) {
      return { valid: false, error: 'Formula expression cannot be empty.' };
    }
    const sampleScope = { manpower: 150, hours: 8, manhours: 1200, engines: 280 };
    const sampleResult = evaluateTokens(tokens, sampleScope);
    if (!Number.isFinite(sampleResult)) {
      return { valid: false, error: 'Formula did not evaluate to a finite number.' };
    }
    return { valid: true, sampleResult: Number(sampleResult.toFixed(2)) };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Calculate Manhours and MHE safely with zero-production handling
 */
export function calculateMhe({
  manpower = 0,
  engines = 0,
  shiftHours = 8,
  formula = DEFAULT_MHE_FORMULA
} = {}) {
  const mp = Math.max(0, Number(manpower) || 0);
  const eng = Math.max(0, Number(engines) || 0);
  const hrs = Math.max(0, Number(shiftHours) || 8);
  const manhours = mp * hrs;

  const expr = (formula && formula.trim()) ? formula.trim() : DEFAULT_MHE_FORMULA;

  try {
    const tokens = tokenize(expr);
    const val = evaluateTokens(tokens, {
      manpower: mp,
      hours: hrs,
      manhours,
      engines: eng
    });

    if (!Number.isFinite(val) || val < 0) {
      return { manhours, mhe: null, displayMhe: 'N/A', zeroDivision: true };
    }

    const rounded = Number(val.toFixed(2));
    return { manhours, mhe: rounded, displayMhe: rounded.toFixed(2), zeroDivision: false };
  } catch (err) {
    return {
      manhours,
      mhe: null,
      displayMhe: err.code === 'ZERO_DIVISION' ? 'N/A' : 'Err',
      zeroDivision: err.code === 'ZERO_DIVISION',
      error: err.message
    };
  }
}
