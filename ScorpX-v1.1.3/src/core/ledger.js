globalThis.MathSolverLedger = (() => {
  const canon = (value) => MathSolverUtils.normalizeAnswerText(String(value || ""))
    .replace(/[\s·×*]/g, "")
    .replace(/,/g, ".")
    .replace(/[\u2212\u2012\u2013\u2014]/g, "-")
    .toLowerCase();

  function isPlain(value) {
    const rest = String(value || "").replace(/[\d\s.,/+\-−×·^²³%°]/g, "").toLowerCase();
    return /^(mm|cm|dm|m|km|a|ha|ml|l|g|kg|t|s|min|h|eur|€)?$/.test(rest);
  }

  const FIELD_LINE = /^\s*\[(\d+)\]\s*(.+?)(?:\s{2}\((rejected|accepted|verdict unknown)\b.*\))?\s*$/;

  function parseFields(answer) {
    const fields = [];
    for (const line of String(answer || "").split(/\r?\n/)) {
      const match = line.match(/^\s*\[(\d+)\]\s*(.+?)\s*$/);
      if (match) {
        fields[Number(match[1]) - 1] = match[2];
      }
    }
    return fields;
  }

  function build(summaries) {
    const ledger = { locked: new Map(), banned: new Map(), tuples: [], texts: new Set(), history: 0 };
    for (const summary of Array.isArray(summaries) ? summaries : []) {
      const rows = [];
      for (const line of String(summary || "").split(/\r?\n/)) {
        const match = line.match(FIELD_LINE);
        if (match) {
          rows.push({ index: Number(match[1]) - 1, value: match[2].replace(/\s{2}\((?:rejected|accepted|verdict unknown)\b.*$/, "").trim(), verdict: match[3] || "unknown" });
        }
      }
      ledger.history += 1;
      if (!rows.length) {
        const text = String(summary || "").split(/Checker's explanation:/)[0];
        if (canon(text)) {
          ledger.texts.add(canon(text));
        }
        continue;
      }
      const anyRed = rows.some((row) => row.verdict === "rejected");
      for (const row of rows) {
        if (row.verdict === "accepted") {
          ledger.locked.set(row.index, row.value);
        } else if (row.verdict === "rejected") {
          ledger.locked.delete(row.index);
          if (!ledger.banned.has(row.index)) {
            ledger.banned.set(row.index, new Map());
          }
          ledger.banned.get(row.index).set(canon(row.value), row.value);
        }
      }
      if (!anyRed) {
        const values = [];
        for (const row of rows) {
          values[row.index] = row.value;
        }
        ledger.tuples.push(Array.from(values, (value) => value ?? ""));
      }
    }
    return ledger;
  }

  function applyLocks(answer, ledger) {
    if (!ledger.locked.size) {
      return answer;
    }
    const fields = parseFields(answer);
    if (!fields.length) {
      return answer;
    }
    let changed = false;
    for (const [index, value] of ledger.locked) {
      if (index < fields.length && canon(fields[index]) !== canon(value)) {
        fields[index] = value;
        changed = true;
      }
    }
    return changed ? Array.from(fields, (value, index) => `[${index + 1}] ${value}`).join("\n") : answer;
  }

  function violations(answer, ledger) {
    const hard = [];
    const soft = [];
    const fields = parseFields(answer);
    if (fields.length) {
      fields.forEach((value, index) => {
        const bannedValue = ledger.banned.get(index)?.get(canon(value));
        if (bannedValue !== undefined) {
          (isPlain(value) ? hard : soft).push(index);
        }
      });
      for (const tuple of ledger.tuples) {
        const same = tuple.length === fields.length && tuple.every((value, index) => canon(value) === canon(fields[index]));
        if (same) {
          const all = fields.every((value, index) => ledger.locked.has(index) || isPlain(value));
          (all ? hard : soft).push(-1);
        }
      }
    } else if (ledger.texts.has(canon(answer))) {
      hard.push(-1);
    }
    return { hard: [...new Set(hard)], soft: [...new Set(soft)] };
  }

  function hasHardViolation(answer, ledger) {
    return violations(answer, ledger).hard.length > 0;
  }

  function same(a, b) {
    const fa = parseFields(a);
    const fb = parseFields(b);
    if (fa.length || fb.length) {
      return fa.length === fb.length && fa.every((value, index) => canon(value) === canon(fb[index]));
    }
    return canon(String(a).split(/\r?\n/)[0]) === canon(String(b).split(/\r?\n/)[0]);
  }

  function promptBlock(ledger) {
    const lines = [];
    for (const [index, value] of ledger.locked) {
      lines.push(`- Field [${index + 1}] is CORRECT (the checker accepted it). Keep it exactly: ${value}`);
    }
    for (const [index, values] of ledger.banned) {
      lines.push(`- Field [${index + 1}] must NEVER be any of these (the checker rejected every one of them): ${[...values.values()].join(" ; ")}`);
    }
    for (const tuple of ledger.tuples) {
      lines.push(`- This whole combination was rejected, do not answer with it again: ${tuple.map((value, index) => `[${index + 1}] ${value}`).join(" | ")}`);
    }
    return lines.length ? `HARD CONSTRAINTS FROM THE CHECKER (they override everything else):\n${lines.join("\n")}` : "";
  }

  return Object.freeze({ canon, isPlain, parseFields, build, applyLocks, violations, hasHardViolation, same, promptBlock });
})();
