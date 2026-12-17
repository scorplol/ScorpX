globalThis.MathSolverLicense = (() => {
  const FETCH_TIMEOUT_MS = 20000;
  const PASTE_HOST = "pastebin.com";
  const LICENSE_PATTERN = /KY-\{?([A-Za-z0-9._/+=:-]{16,})\}?:\{?(\d{1,4})\}?:\{?(\d{1,2})\}?:\{?(\d{1,2})\}?:\{?(\d{1,2})\}?:\{?(\d{1,2})\}?/;
  const CUSTOM_PREFIX = "SX1.";
  const LOCAL_PREFIX = "SX4.";
  const SX3_PREFIX = "SX3.";
  const CIPHER_SECRET = "ScorpX.Vault.2026!k9Q@zR#7mT$pL2";
  const CIPHER_ALPHABET = (() => {
    const chars = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"];
    let state = 0x811c9dc5;
    for (const ch of "scorpX-custom-alphabet-2026") {
      state ^= ch.charCodeAt(0);
      state = Math.imul(state, 0x01000193) >>> 0;
    }
    for (let index = chars.length - 1; index > 0; index -= 1) {
      state ^= state << 13; state >>>= 0;
      state ^= state >>> 17;
      state ^= state << 5; state >>>= 0;
      const swap = state % (index + 1);
      [chars[index], chars[swap]] = [chars[swap], chars[index]];
    }
    return chars.join("");
  })();
  const CIPHER_INDEX = (() => {
    const map = Object.create(null);
    for (let index = 0; index < CIPHER_ALPHABET.length; index += 1) {
      map[CIPHER_ALPHABET[index]] = index;
    }
    return map;
  })();
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function encodeCustomBytes(bytes) {
    let out = "";
    for (let index = 0; index < bytes.length; index += 3) {
      const b0 = bytes[index];
      const b1 = index + 1 < bytes.length ? bytes[index + 1] : 0;
      const b2 = index + 2 < bytes.length ? bytes[index + 2] : 0;
      const triplet = (b0 << 16) | (b1 << 8) | b2;
      out += CIPHER_ALPHABET[(triplet >> 18) & 63];
      out += CIPHER_ALPHABET[(triplet >> 12) & 63];
      if (index + 1 < bytes.length) out += CIPHER_ALPHABET[(triplet >> 6) & 63];
      if (index + 2 < bytes.length) out += CIPHER_ALPHABET[triplet & 63];
    }
    return out;
  }

  function decodeCustomBytes(value) {
    const clean = String(value ?? "").replace(/\s+/g, "");
    if (!clean) return new Uint8Array(0);
    const out = [];
    for (let index = 0; index < clean.length; index += 4) {
      const chunk = clean.slice(index, index + 4);
      if (chunk.length < 2) return null;
      const values = [];
      for (const ch of chunk) {
        const mapped = CIPHER_INDEX[ch];
        if (mapped === undefined) return null;
        values.push(mapped);
      }
      if (values.length === 4) {
        const triplet = (values[0] << 18) | (values[1] << 12) | (values[2] << 6) | values[3];
        out.push((triplet >> 16) & 255, (triplet >> 8) & 255, triplet & 255);
      } else if (values.length === 3) {
        const triplet = (values[0] << 18) | (values[1] << 12) | (values[2] << 6);
        out.push((triplet >> 16) & 255, (triplet >> 8) & 255);
      } else {
        const triplet = (values[0] << 18) | (values[1] << 12);
        out.push((triplet >> 16) & 255);
      }
    }
    return Uint8Array.from(out);
  }

  function encryptText(value, secret = CIPHER_SECRET) {
    const input = new TextEncoder().encode(String(value ?? ""));
    const key = new TextEncoder().encode(secret);
    const output = new Uint8Array(input.length + 2);
    let checksum = 0x5a;
    let state = 0x9e3779b9;
    for (let index = 0; index < input.length; index += 1) {
      state = (Math.imul((state ^ index) >>> 0, 2654435761) + key[index % key.length]) >>> 0;
      const mask = (key[(index * 7 + 3) % key.length] + key[(index * 13 + 5) % key.length] + (state & 255) + ((index * 31) & 255)) & 255;
      const byte = input[index] ^ mask;
      output[index] = byte;
      checksum = (checksum + byte * (index + 1) + (checksum << 1)) & 0xffff;
    }
    output[input.length] = (checksum >> 8) & 255;
    output[input.length + 1] = checksum & 255;
    return output;
  }

  function decryptBytes(bytes, secret = CIPHER_SECRET) {
    if (!bytes || bytes.length < 3) return "";
    const dataLength = bytes.length - 2;
    const expected = (bytes[dataLength] << 8) | bytes[dataLength + 1];
    const key = new TextEncoder().encode(secret);
    const output = new Uint8Array(dataLength);
    let checksum = 0x5a;
    let state = 0x9e3779b9;
    for (let index = 0; index < dataLength; index += 1) {
      state = (Math.imul((state ^ index) >>> 0, 2654435761) + key[index % key.length]) >>> 0;
      const mask = (key[(index * 7 + 3) % key.length] + key[(index * 13 + 5) % key.length] + (state & 255) + ((index * 31) & 255)) & 255;
      output[index] = bytes[index] ^ mask;
      checksum = (checksum + bytes[index] * (index + 1) + (checksum << 1)) & 0xffff;
    }
    if (checksum !== expected) return "";
    return new TextDecoder().decode(output);
  }

  function encodeKey(value) {
    return CUSTOM_PREFIX + encodeCustomBytes(encryptText(value));
  }

  function decodeKey(value) {
    const raw = text(value);
    if (!raw.startsWith(CUSTOM_PREFIX)) return "";
    const bytes = decodeCustomBytes(raw.slice(CUSTOM_PREFIX.length));
    if (!bytes) return "";
    return decryptBytes(bytes);
  }

  function signValue(value, secret = CIPHER_SECRET) {
    const source = `${secret}|${value}|${secret}`;
    let left = 0x811c9dc5;
    let right = 0x9e3779b9;
    for (let index = 0; index < source.length; index += 1) {
      const code = source.charCodeAt(index);
      left ^= code;
      left = Math.imul(left, 0x01000193) >>> 0;
      right = (Math.imul(right ^ code, 0x85ebca6b) + index + 1) >>> 0;
      left = (left + (right >>> 13)) >>> 0;
      right = (right ^ (left << 7)) >>> 0;
    }
    return left.toString(16).padStart(8, "0") + right.toString(16).padStart(8, "0");
  }

  function bytesToHex(bytes) {
    return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  function hexToBytes(value) {
    const clean = String(value ?? "");
    if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) return null;
    const out = new Uint8Array(clean.length / 2);
    for (let index = 0; index < out.length; index += 1) {
      out[index] = parseInt(clean.slice(index * 2, index * 2 + 2), 16);
    }
    return out;
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
      globalThis.crypto.getRandomValues(bytes);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }
    return bytes;
  }

  function randomSalt() {
    return bytesToHex(randomBytes(8));
  }

  function signatureBytes(value) {
    return hexToBytes(signValue(value).slice(0, 16));
  }

  function concatBytes(...parts) {
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  function sha256Bytes(input) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    const length = data.length;
    const bitLength = length * 8;
    const paddedLength = (((length + 9 + 63) >> 6) << 6);
    const padded = new Uint8Array(paddedLength);
    padded.set(data);
    padded[length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x100000000), false);
    view.setUint32(paddedLength - 4, bitLength >>> 0, false);
    const hash = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    const words = new Uint32Array(64);
    const rotr = (value, bits) => ((value >>> bits) | (value << (32 - bits))) >>> 0;
    for (let offset = 0; offset < paddedLength; offset += 64) {
      for (let index = 0; index < 16; index += 1) {
        words[index] = view.getUint32(offset + index * 4, false);
      }
      for (let index = 16; index < 64; index += 1) {
        const w15 = words[index - 15];
        const w2 = words[index - 2];
        const s0 = (rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3)) >>> 0;
        const s1 = (rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10)) >>> 0;
        words[index] = (words[index - 16] + s0 + words[index - 7] + s1) >>> 0;
      }
      let a = hash[0];
      let b = hash[1];
      let c = hash[2];
      let d = hash[3];
      let e = hash[4];
      let f = hash[5];
      let g = hash[6];
      let h = hash[7];
      for (let index = 0; index < 64; index += 1) {
        const sum1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
        const choose = ((e & f) ^ (~e & g)) >>> 0;
        const temp1 = (h + sum1 + choose + SHA256_K[index] + words[index]) >>> 0;
        const sum0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
        const majority = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (sum0 + majority) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }
      hash[0] = (hash[0] + a) >>> 0;
      hash[1] = (hash[1] + b) >>> 0;
      hash[2] = (hash[2] + c) >>> 0;
      hash[3] = (hash[3] + d) >>> 0;
      hash[4] = (hash[4] + e) >>> 0;
      hash[5] = (hash[5] + f) >>> 0;
      hash[6] = (hash[6] + g) >>> 0;
      hash[7] = (hash[7] + h) >>> 0;
    }
    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    for (let index = 0; index < 8; index += 1) {
      outView.setUint32(index * 4, hash[index], false);
    }
    return out;
  }

  function deriveLocalKeys(salt) {
    const encoder = new TextEncoder();
    const encPrefix = encoder.encode(`SX4:enc:${CIPHER_SECRET}:`);
    const macPrefix = encoder.encode(`SX4:mac:${CIPHER_SECRET}:`);
    return {
      encKey: sha256Bytes(concatBytes(encPrefix, salt)),
      macKey: sha256Bytes(concatBytes(macPrefix, salt))
    };
  }

  function xorKeystream(input, key) {
    const out = new Uint8Array(input.length);
    let counter = 0;
    for (let offset = 0; offset < input.length; offset += 32, counter += 1) {
      const counterBytes = new Uint8Array(4);
      new DataView(counterBytes.buffer).setUint32(0, counter, false);
      const block = sha256Bytes(concatBytes(key, counterBytes));
      const end = Math.min(32, input.length - offset);
      for (let index = 0; index < end; index += 1) {
        out[offset + index] = input[offset + index] ^ block[index];
      }
    }
    return out;
  }

  function localTag(key, data) {
    const inner = sha256Bytes(concatBytes(key, data));
    return sha256Bytes(concatBytes(key, inner)).slice(0, 8);
  }

  function createLocalKey({ apiKey, years = 0, months = 0, days = 0, hours = 0, minutes = 0 } = {}) {
    const keyValue = text(apiKey);
    if (!keyValue) return "";
    const salt = randomBytes(4);
    const keys = deriveLocalKeys(salt);
    const plain = new TextEncoder().encode([
      keyValue,
      Number(years) || 0,
      Number(months) || 0,
      Number(days) || 0,
      Number(hours) || 0,
      Number(minutes) || 0
    ].join("|"));
    const cipher = xorKeystream(plain, keys.encKey);
    const tag = localTag(keys.macKey, cipher);
    const combined = concatBytes(salt, cipher, tag);
    return `${LOCAL_PREFIX}${encodeCustomBytes(combined)}`;
  }

  function parseSX4(value) {
    const raw = text(value);
    if (!raw.startsWith(LOCAL_PREFIX)) return null;
    const bytes = decodeCustomBytes(raw.slice(LOCAL_PREFIX.length));
    if (!bytes || bytes.length < 13) return null;
    const salt = bytes.slice(0, 4);
    const cipher = bytes.slice(4, bytes.length - 8);
    const tag = bytes.slice(bytes.length - 8);
    const keys = deriveLocalKeys(salt);
    const expected = localTag(keys.macKey, cipher);
    if (!expected || expected.length !== tag.length) return null;
    let diff = 0;
    for (let index = 0; index < expected.length; index += 1) {
      diff |= expected[index] ^ tag[index];
    }
    if (diff !== 0) return null;
    const plain = new TextDecoder().decode(xorKeystream(cipher, keys.encKey));
    const parts = plain.split("|");
    if (parts.length !== 6) return null;
    const keyValue = parts[0].trim();
    if (!keyValue) return null;
    const numbers = parts.slice(1).map((part) => Number(part) || 0);
    if (numbers.some((value) => value < 0)) return null;
    return {
      apiKey: keyValue,
      years: numbers[0],
      months: numbers[1],
      days: numbers[2],
      hours: numbers[3],
      minutes: numbers[4]
    };
  }

  function parseSX3(value) {
    const raw = text(value);
    if (!raw.startsWith(SX3_PREFIX)) return null;
    const bytes = decodeCustomBytes(raw.slice(SX3_PREFIX.length));
    if (!bytes || bytes.length < 15) return null;
    const salt = bytes.slice(0, 4);
    const cipher = bytes.slice(4, bytes.length - 8);
    const signature = bytes.slice(bytes.length - 8);
    const expected = signatureBytes(`${bytesToHex(salt)}.${bytesToHex(cipher)}`);
    if (!expected || expected.length !== signature.length) return null;
    let diff = 0;
    for (let index = 0; index < expected.length; index += 1) {
      diff |= expected[index] ^ signature[index];
    }
    if (diff !== 0) return null;
    const plain = decryptBytes(cipher, `${CIPHER_SECRET}:${bytesToHex(salt)}`);
    if (!plain) return null;
    const parts = plain.split("|");
    if (parts.length !== 6) return null;
    const keyValue = parts[0].trim();
    if (!keyValue) return null;
    const numbers = parts.slice(1).map((part) => Number(part) || 0);
    if (numbers.some((value) => value < 0)) return null;
    return {
      apiKey: keyValue,
      years: numbers[0],
      months: numbers[1],
      days: numbers[2],
      hours: numbers[3],
      minutes: numbers[4]
    };
  }

  function parseSX2(value) {
    const raw = text(value);
    if (!raw.startsWith("SX2.")) return null;
    const parts = raw.split(".");
    if (parts.length !== 4) return null;
    const [, salt, body, signature] = parts;
    if (!salt || !body || !signature) return null;
    if (signValue(`${salt}.${body}`) !== signature) return null;
    const bytes = decodeCustomBytes(body);
    if (!bytes) return null;
    const plain = decryptBytes(bytes, `${CIPHER_SECRET}:${salt}`);
    if (!plain) return null;
    try {
      const data = JSON.parse(plain);
      if (!data || typeof data.k !== "string" || !data.k.trim()) return null;
      const numbers = [data.y, data.mo, data.d, data.h, data.mi].map((value) => Number(value) || 0);
      if (numbers.some((value) => value < 0)) return null;
      return {
        apiKey: data.k.trim(),
        years: numbers[0],
        months: numbers[1],
        days: numbers[2],
        hours: numbers[3],
        minutes: numbers[4]
      };
    } catch (error) {
      return null;
    }
  }

  function parseLocalKey(value) {
    return parseSX4(value);
  }

  const KEY_PASSWORD = encodeKey("keykeykeykeykey");

  function text(value) {
    return String(value ?? "").trim();
  }

  function decodeBase64(value) {
    const compact = text(value).replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
    if (compact.length < 8 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) {
      return "";
    }
    const padded = compact + "=".repeat((4 - (compact.length % 4)) % 4);
    try {
      const bytes = Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
      const decoded = new TextDecoder("utf-8").decode(bytes).trim();
      return /^[\x20-\x7E\r\n\t]+$/.test(decoded) ? decoded : "";
    } catch (error) {
      return "";
    }
  }

  function decodeText(value) {
    return decodeKey(value) || decodeBase64(value) || text(value);
  }

  function parsePasteUrl(value) {
    for (const candidate of [text(value), decodeKey(value), decodeBase64(value)]) {
      if (!candidate) continue;
      const match = candidate.match(
        new RegExp(`^(?:https?:\\/\\/)?(?:www\\.)?${PASTE_HOST.replace(".", "\\.")}\\/(?:raw\\/|paste\\/)?([A-Za-z0-9]{4,32})\\/?$`, "i")
      );
      if (match) {
        return { url: `https://${PASTE_HOST}/${match[1]}`, pasteId: match[1] };
      }
    }
    return null;
  }

  function parseLicense(content) {
    for (const candidate of [text(content), decodeKey(content), decodeBase64(content)]) {
      if (!candidate) continue;
      const match = candidate.match(LICENSE_PATTERN);
      if (!match) continue;
      const [years, months, days, hours, minutes] = match.slice(2).map((part) => Number(part) || 0);
      return { apiKey: match[1], years, months, days, hours, minutes };
    }
    return null;
  }

  function expiryFrom(license, start = new Date()) {
    if (license.years >= 2000) {
      const date = new Date(
        license.years,
        Math.max(0, (license.months || 1) - 1),
        Math.max(1, license.days || 1),
        license.hours,
        license.minutes
      );
      return Number.isFinite(date.getTime()) ? date : null;
    }
    if (![license.years, license.months, license.days, license.hours, license.minutes].some(Boolean)) {
      return null;
    }
    const date = new Date(start.getTime());
    date.setFullYear(date.getFullYear() + license.years);
    date.setMonth(date.getMonth() + license.months);
    date.setDate(date.getDate() + license.days);
    date.setHours(date.getHours() + license.hours);
    date.setMinutes(date.getMinutes() + license.minutes);
    return Number.isFinite(date.getTime()) ? date : null;
  }

  function describeLength(license) {
    const parts = [
      [license.years, "year"],
      [license.months, "month"],
      [license.days, "day"],
      [license.hours, "hour"],
      [license.minutes, "minute"]
    ]
      .filter(([amount]) => amount > 0)
      .map(([amount, unit]) => `${amount} ${unit}${amount === 1 ? "" : "s"}`);
    return parts.length ? parts.join(" ") : "no time limit";
  }

  function formatDate(date) {
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function endedMessage(date) {
    const when = formatDate(date);
    return when ? `This key ended on ${when}. Get a new key.` : "This key ended. Get a new key.";
  }

  function inactiveMessage(licenseStatus) {
    if (licenseStatus?.reason === "missing") return "Enter your ScorpX key.";
    return endedMessage(licenseStatus?.expiresAt);
  }

  function remaining(expiresAt, now = Date.now()) {
    const end = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
    const totalMs = Number.isFinite(end) ? Math.max(0, end - now) : 0;
    const totalSeconds = Math.floor(totalMs / 1000);
    return {
      totalMs,
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60
    };
  }

  function keyFingerprint(value) {
    return bytesToHex(sha256Bytes(new TextEncoder().encode(text(value))).slice(0, 16));
  }

  async function readRegistry() {
    try {
      const stored = await chrome.storage.sync.get("licenseRegistry");
      return stored?.licenseRegistry && typeof stored.licenseRegistry === "object" ? stored.licenseRegistry : {};
    } catch (error) {
      return {};
    }
  }

  async function writeRegistry(registry) {
    try {
      await chrome.storage.sync.set({ licenseRegistry: registry });
    } catch (error) {
    }
  }

  function decodeEntities(value) {
    return String(value ?? "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&amp;/gi, "&");
  }

  function stripTags(value) {
    return decodeEntities(String(value ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "")).trim();
  }

  function pasteTextFromHtml(html) {
    const source = String(html ?? "");
    if (typeof DOMParser !== "undefined") {
      try {
        const document = new DOMParser().parseFromString(source, "text/html");
        const lineNodes = [
          ...document.querySelectorAll(".source .text .de1"),
          ...document.querySelectorAll(".source textarea"),
          ...document.querySelectorAll("textarea")
        ];
        const lines = lineNodes.map((node) => text(node.value ?? node.textContent)).filter(Boolean);
        if (lines.length) {
          return [...new Set(lines)].join("\n");
        }
      } catch (error) {
      }
    }
    const lines = [...source.matchAll(/<div[^>]*class="[^"]*de1[^"]*"[^>]*>([\s\S]*?)<\/div>/gi)].map((match) => stripTags(match[1]));
    const textarea = source.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/i);
    if (textarea) {
      lines.push(stripTags(textarea[1]));
    }
    return [...new Set(lines.filter(Boolean))].join("\n");
  }

  function isLockedPage(html) {
    const source = String(html ?? "");
    return source.includes("PostPasswordVerificationForm") || source.includes("Locked Paste");
  }

  function readCsrfToken(html) {
    const match = String(html ?? "").match(/name="_csrf-frontend"\s+value="([^"]+)"/i) ||
      String(html ?? "").match(/name='_csrf-frontend'\s+value='([^']+)'/i);
    return match ? decodeEntities(match[1]) : "";
  }

  async function request(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      return await fetch(url, { credentials: "include", ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  function networkError(error) {
    if (error?.name === "AbortError") {
      return "Pastebin takes too long to answer. Check your internet and try again.";
    }
    return "Could not reach Pastebin. Check your internet and try again.";
  }

  function passwordVariants(password) {
    const typed = text(password);
    const decoded = decodeBase64(typed);
    const custom = decodeKey(typed);
    return [...new Set([typed, custom, decoded].filter(Boolean))];
  }

  async function fetchPasteText(url, password) {
    let response;
    try {
      response = await request(url, { headers: { Accept: "text/html,application/xhtml+xml" } });
    } catch (error) {
      throw new Error(networkError(error));
    }
    if (response.status === 404) {
      throw new Error("This key file was not found. It may have been deleted. Get a new key.");
    }
    if (!response.ok) {
      throw new Error(`Pastebin answered with HTTP ${response.status}. Try again later.`);
    }
    let html = await response.text();
    if (!isLockedPage(html)) {
      return pasteTextFromHtml(html);
    }
    const token = readCsrfToken(html);
    if (!token) {
      throw new Error("Could not read the lock of this key file. Try again.");
    }
    for (const candidate of passwordVariants(password)) {
      const body = new URLSearchParams();
      body.set("_csrf-frontend", token);
      body.set("PostPasswordVerificationForm[password]", candidate);
      let post;
      try {
        post = await request(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "text/html,application/xhtml+xml" },
          body: body.toString()
        });
      } catch (error) {
        throw new Error(networkError(error));
      }
      html = await post.text();
      if (isLockedPage(html)) {
        continue;
      }
      const paste = pasteTextFromHtml(html);
      if (paste) {
        return paste;
      }
    }
    throw new Error("The password is wrong. Check the password that came with this key.");
  }

  async function activate({ key }) {
    const license = parseLocalKey(key);
    if (!license) {
      return { ok: false, reason: "format", message: "This is not a ScorpX key. Paste the full ScorpX key." };
    }
    const keyId = keyFingerprint(text(key));
    const previous = await status();
    const registry = await readRegistry();
    let expiresAt = expiryFrom(license, new Date());
    const registered = registry[keyId] ? new Date(registry[keyId]) : null;
    if (registered && Number.isFinite(registered.getTime())) {
      expiresAt = registered;
    }
    if (previous.info?.expiresAt && previous.info.key === license.apiKey && previous.info.keyId === keyId) {
      const saved = new Date(previous.info.expiresAt);
      if (Number.isFinite(saved.getTime()) && (!expiresAt || saved.getTime() < expiresAt.getTime())) {
        expiresAt = saved;
      }
    }
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      if (!registered) {
        registry[keyId] = expiresAt.toISOString();
        await writeRegistry(registry);
      }
      return { ok: false, reason: "expired", expired: true, message: endedMessage(expiresAt) };
    }
    const check = await MathSolverKeys.validate(license.apiKey);
    if (!check.ok) {
      return { ok: false, reason: "apikey", message: check.message };
    }
    await MathSolverKeys.save(license.apiKey, check.provider);
    const info = {
      format: "SX4",
      keyId,
      provider: check.provider,
      key: license.apiKey,
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
      activatedAt: new Date().toISOString(),
      length: describeLength(license)
    };
    await chrome.storage.local.set({ licenseInfo: info });
    if (expiresAt) {
      registry[keyId] = expiresAt.toISOString();
      await writeRegistry(registry);
    }
    const providerName = MathSolverKeys.providerName(check.provider);
    return {
      ok: true,
      provider: check.provider,
      expiresAt,
      info,
      message: expiresAt
        ? `${providerName} key works. It lasts ${describeLength(license)}: until ${formatDate(expiresAt)}.`
        : `${providerName} key works. It has no end date.`
    };
  }

  async function status() {
    let info = null;
    try {
      const settings = await chrome.storage.local.get("licenseInfo");
      info = settings.licenseInfo || null;
    } catch (error) {
      info = null;
    }
    if (!info || info.format !== "SX4") {
      return { hasDate: false, active: false, expiresAt: null, info: null, reason: "missing" };
    }
    if (!info.expiresAt) {
      return { hasDate: false, active: true, expiresAt: null, info, reason: "active" };
    }
    const expiresAt = new Date(info.expiresAt);
    const valid = Number.isFinite(expiresAt.getTime());
    if (!valid) {
      return { hasDate: false, active: false, expiresAt: null, info, reason: "missing" };
    }
    const active = expiresAt.getTime() > Date.now();
    return {
      hasDate: true,
      active,
      expiresAt,
      info,
      reason: active ? "active" : "expired"
    };
  }

  function describe(licenseStatus) {
    if (!licenseStatus?.hasDate) return "No end date saved.";
    return `Active until ${formatDate(licenseStatus.expiresAt)}.`;
  }

  return {
    KEY_PASSWORD,
    decodeBase64,
    decodeText,
    parsePasteUrl,
    parseLicense,
    encodeKey,
    decodeKey,
    createLocalKey,
    parseLocalKey,
    expiryFrom,
    describeLength,
    formatDate,
    endedMessage,
    inactiveMessage,
    remaining,
    fetchPasteText,
    pasteTextFromHtml,
    activate,
    status,
    describe
  };
})();
