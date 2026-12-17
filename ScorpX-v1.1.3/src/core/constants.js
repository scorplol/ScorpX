globalThis.MathSolverConstants = Object.freeze({
  OPENAI_MODEL_FAST: "gpt-6-luna",
  OPENAI_MODEL_STRONG: "gpt-6.2-sol",
  STRONG_FOR_FIGURES: true,
  OPENAI_REASONING_EFFORT: "medium",
  GEOMETRY_EFFORT: "high",
  OPENAI_CHAT_ENDPOINT: "https://api.openai.com/v1/chat/completions",
  OPENAI_MODELS_ENDPOINT: "https://api.openai.com/v1/models",
  GEMINI_MODEL: "gemini-3.5-flash-lite",
  GEMINI_MODEL_STRONG: "gemini-3.8-flash",
  GEMINI_MODELS_ENDPOINT: "https://generativelanguage.googleapis.com/v1beta/models",
  MIN_SELECTION_SIZE: 8,
  GEOMETRY_PROMPT: `GEOMETRY CHECKLIST (the figure is NOT drawn to scale, so never measure it by eye):
- Use only what is written or marked: given lengths, angle values, right-angle squares, equal-length ticks, parallel marks, dashed lines (usually a height). Never assume a right angle, equal sides or parallel lines that are not marked.
- Identify exactly which segment, angle, shape or region the question is about. Radius is not diameter; a height is perpendicular to its base and is not a slanted side; the hypotenuse is opposite the right angle.
- Area is in square units, volume in cubic units, perimeter/circumference in plain units. Do not mix circumference with area, or lateral surface with total surface.
- Composite figures: split them into simple shapes (or subtract a cut-out), compute each part, then combine.
- Angles: triangle 180°, quadrilateral 360°, straight line 180°, vertical angles equal, parallel lines give equal/supplementary angles, isosceles triangle has equal base angles.
- Use π exactly as the task says (for example π ≈ 3,14); if the task does not say, keep π in the exact answer. Round only as the task asks.
- Before answering, re-check the result with a second route (another formula, another triangle, or substitution) and check it is plausible.`,
  FIGURE_READ_PROMPT: `Look at the screenshot of a Lithuanian geometry/maths exercise. DO NOT SOLVE IT. Only transcribe what is there, as compact plain text (at most 25 lines):
1. The full task text.
2. Every number, letter, unit and angle value in the figure, and exactly which point, segment, angle or region each belongs to.
3. Every mark: right-angle squares, equal-length ticks, parallel arrows, dashed lines (heights), which points lie on which segments, circle centre, radius or diameter lines.
4. Exactly what is asked, and the empty answer fields from top to bottom (their labels, units, rounding or π instructions).
5. Anything you cannot read with certainty (write "unclear: ...").`,
  FACTS_BLOCK: `FACTS READ FROM THE FIGURE (a careful transcription, use it, but if it contradicts the screenshot, trust the screenshot):
{FACTS}`,
  METHOD_A: `Solve it with the most direct standard method.`,
  METHOD_B: `Solve it INDEPENDENTLY of any other attempt, using a DIFFERENT route than the most direct one (another formula, another triangle or decomposition, an equation instead of a ratio, or working backwards from a check). Then give the result.`,
  ARBITER_PROMPT: `Two independent solutions of this task DISAGREE.
Solution A:
{A}
Solution B:
{B}
Re-read the screenshot and the facts yourself, recompute every field where A and B differ (verify each by substitution or a second method), decide which is right, or give a third value if both are wrong. Respect all constraints above. Reply in the required output format only.`,
  REPEAT_HINT: `YOUR LAST REPLY WAS REJECTED BEFORE IT WAS EVEN SUBMITTED: it repeated value(s) the checker already marked WRONG: {REPEATED}. Those values are wrong, do not output them again. Re-read the figure/task and derive the result again by a completely different method.`,
  ALTERNATIVES_PROMPT: `Earlier replies keep repeating values that the checker already rejected. For EACH empty answer field give up to 6 DIFFERENT candidate values, most likely first, each worked out by a different reading or method (another formula, another segment or angle, another rounding). Never include a value from the constraints above.
Reply with ONLY a JSON object that maps the field number to the list of candidate strings, for example {"1":["12","15"],"2":["7,5 cm²"]}.`,
  PAIRS_RETRY_HINT: `IMPORTANT: this exact exercise was already attempted and the checker rejected it, so at least one pair was wrong (you are not told which). Pairings that were already tried:
{WRONG}
Do not return the same set of pairs again. Work out the value of every expression from scratch, find which pairing could have been wrong and fix it.`,
  RETRY_HINT: `IMPORTANT: this exact task was already answered and the checker marked the answer WRONG. Earlier attempts, with the checker's verdict where it is known:
{WRONG}
The checker is the ground truth: every value marked "rejected" is wrong (or written in a form the checker does not accept). Lines marked "accepted" were right: keep those fields exactly as they are and change only the rejected ones. If the checker's explanation is shown, follow it literally.
Do NOT defend the earlier answer and do NOT repeat the earlier reasoning. Start again from zero:
1. If there is a figure or drawing, re-read it piece by piece: list every number, letter, angle mark, right-angle square, equal-length tick and unit you can see, and decide exactly which segment, angle or shape the question is about (a common failure is using the wrong side or the wrong angle, or a diameter instead of a radius).
2. Write down the given data and pick the formula or theorem.
3. Solve with a DIFFERENT method than the one that most likely produced the rejected value (for example another formula, another triangle, an equation instead of a ratio), then check the result by substitution or with a sanity check (is it plausible, are the units right, is it rounded as the task asks).
4. A rejected plain number or measurement is almost always a wrong VALUE, not a notation problem, so it must come out different. Only for an algebraic expression (letters, exponents) that you have verified independently by a second method may you keep the value and change only its form (variables in alphabetical order, the numeric coefficient first, a different way of writing the exponent or the sign).
Do your working silently and keep the required output format with one "[n] value" line per empty field.`,
  REFLECT_PROMPT: `You are reviewing a mistake. The screenshot shows an exercise on a Lithuanian learning site right after an answer was submitted and the checker marked it WRONG. Red fields were rejected, green fields were accepted, and the site may show an explanation ("Užuomina") that says how the answer should be written.
Task text read from the page:
{TASK}
What was submitted and how the checker judged every field:
{ATTEMPT}
The checker's explanation:
{HINT}
The checker is the ground truth. The submitted value of a red field is wrong; do not try to defend it.
Do this in your head, without writing the working:
1. FIRST solve the task completely on your own from the screenshot, as if you had never seen the submitted answer. If there is a figure, re-read every number, mark and unit in it and decide exactly which segment, angle or shape is asked about.
2. Then compare your result with the submitted values and decide why each red field failed: a misread figure, a wrong formula, a calculation, sign or exponent error, rounding or units, or only the notation (for example x^2 against x², a missing sign, spaces, the numeric coefficient 1, variables not in alphabetical order).
3. Write ONE short general lesson, one or two sentences, in the same language as the checker's explanation, that would stop you from making this kind of mistake on other similar tasks. Do not just restate this task's numbers.
4. Give the corrected value of every field, from top to bottom. Green fields stay exactly as they were. A red field that holds a plain number or measurement MUST get a different value. A red algebraic expression may keep its value only if your own independent solution gave exactly that value, and then it must be written in another form (another order of factors, an explicit multiplication sign, another way of writing the exponent).
Reply in exactly this format and nothing else:
CAUSE: <one line, what went wrong>
LESSON: <one or two sentences>
[1] value
[2] value
(one "[n] value" line for every answer field, each line holding ONLY what must be typed into that field, with no label and no explanation. Use ^ for exponents, for example x^2.)`,
  PAIRS_PROMPT: `The screenshot shows a Lithuanian matching exercise. Several bubbles are marked with small red numbers 1 to {COUNT}. Some bubbles hold an expression/task and the others hold answers; every bubble belongs to exactly one pair (one expression with its matching answer).
Text read from the bubbles (the number is the red number; ^ means exponent):
{LIST}
Compute every expression exactly and pair it with the bubble whose value is equal. Check signs, exponents and fractions carefully.
Reply with ONLY a JSON array of pairs of red numbers, for example [[1,5],[2,7],[3,6],[4,8]]. Each number appears in at most one pair. If this is not a matching exercise, reply with only NONE.`,
  CAR_PROMPT: `This screenshot is from a Lithuanian road-driving maths game. The question is in the rounded banner at the top. Far down the road a row of answer cards (small rounded rectangles, each with a short text) lies across the lanes. The red car is at the bottom, near the horizontal centre.
Do this:
1. Read the question exactly and work out which answers are correct (check every card against the question carefully).
2. List EVERY answer card you can see, from left to right, with: its exact text, the horizontal centre of the card as a fraction of the image width (0 = left edge, 1 = right edge), "cut": true if the card is partly cut off by the left or right edge of the image, and "ok": true if the card is a correct answer to the question.
3. Give the horizontal centre of the red car as a fraction of the image width ("car_cx").
Reply with ONE JSON object and nothing else, for example:
{"question":"Kuris skaičius ...?","cards":[{"text":"6","cx":0.34,"cut":false,"ok":false},{"text":"4","cx":0.42,"cut":false,"ok":true}],"car_cx":0.5,"readable":true}
Set "readable" to false (and "cards" to []) only if the question or the cards are too small or blurry to read reliably. Never guess a card's text.`,
  SORT_PROMPT: `A Lithuanian maths exercise ("Suskirstykite elementus") asks the student to drag element cards into labelled boxes (categories). Each box has a letter and a description written as "A = {description}". Examples: "A = {Baigtinė aibė}" (finite set), "B = {Begalinė aibė}" (infinite set), "C = {Tuščioji aibė}" (empty set), "A = {daugybos lentelė iš 3}" (multiplication table of 3: 3, 6, 9, ..., 30), "D = {Pietų Amerikos šalys}" (countries of South America).
Boxes:
{ZONES}
Cards still to place (numbered):
{CARDS}
{KNOWN}For EVERY numbered card, choose the ONE box whose description best fits the card:
- Finite set (Baigtinė aibė): a set with a countable, limited number of elements (e.g. days of the week, letters of an alphabet, planets in the solar system).
- Infinite set (Begalinė aibė): a set with infinitely many elements (e.g. all even numbers, all fractions, all stars).
- Empty set (Tuščioji aibė): a set that by definition cannot have any real members (e.g. a set of circles with corners).
- Multiplication table of k: contains k×1, k×2, ..., k×10.
- If several boxes fit, choose the most specific/narrowest one.
{REJECTED}Reply with ONLY a JSON object mapping the card number to the box letter, for example {"1":"B","2":"A"}. No words.`,
  GRID_PROMPT: `A Lithuanian maths exercise shows a grid of clickable tiles. The student must select (click) every tile whose value satisfies the given condition. The tiles can be numbers, expressions or short statements (teiginiai): judge each tile on its own, and pick every statement that is TRUE (and every number that fits).
Exercise title: {TITLE}
Task: {QUESTION}
Available tiles (1-based index followed by the tile text):
{TILES}
Evaluate each tile against the task condition. Set symbols: ℕ = natural numbers (1, 2, 3, ...), ℤ = integers, ℤ⁺ = positive integers (0 is not positive), ℤ⁻ = negative integers, ℚ = rationals, ℝ = all real numbers, ℝ⁺/ℝ⁻ = positive/negative reals, ℙ = primes. Work out the VALUE of every tile before comparing it with the asked set. Also consider irrationals, multiples, set operations (∩ ∪ \\), etc.
Important: π ≈ 3.14159 (irrational, positive), √2 ≈ 1.414 (irrational, positive), −3√7 is negative. A fraction like 3/3 = 1 (positive integer). −5/2 = −2.5 (negative rational). Decimals such as 3.1, −2.0 or 5,0 are rational (never irrational); a mixed number like 3 7/1 equals 10; 33 and 1 and 0 are integers. When the task is "all numbers that are ∈ ℝ", every number on the tiles qualifies, including π, √2 and −3√7.
{NUMBERED}{REJECTED}Reply with ONLY a JSON array of the EXACT tile texts (copy them character-for-character from the list above) for every tile that satisfies the condition, for example ["-2.0", "-3√7", "-5/2", "-5"]. If none qualify, reply []. When the tiles are numbered (#1, #2, ...), reply with those tile NUMBERS instead of texts, for example [3, 4, 10, 11]. No other words.`,
  IMAGE_QUESTION_PROMPT: `This is the task line of a Lithuanian maths exercise. Write the complete task exactly as it is written, in one line, including every number and set symbol (for example "Pasirinkite visus skaičius, kurie ∈ ℝ⁻"). Reply with the task text only, no explanation, no quotes. If the line is unreadable, reply NONE.`,
  IMAGE_PICK_PROMPT: `The screenshot is one picture from a Lithuanian maths exercise. The student must click every value on the picture that satisfies the task. The task is:
{QUESTION}
Read the picture row by row, left to right, and look at EVERY value drawn on it (whole numbers, fractions, roots, π, decimals, negative numbers). Find each value's position. Work out the exact value of each expression and decide whether it satisfies the task (for example "all numbers that belong to the set ℝ⁻" means every negative value).
Positions are a box [left, top, right, bottom] given as fractions of the picture: 0 is the left/top edge, 1 is the right/bottom edge. Use the box that tightly surrounds the whole value.
Reply with ONLY a JSON array of every value on the picture, for example:
[{"text":"-3/2","box":[0.10,0.28,0.32,0.44],"ok":true},{"text":"√2","box":[0.52,0.55,0.68,0.70],"ok":false}]
"ok" is true only for the values that must be clicked. Copy each value's text exactly as written. Never invent a value; include all of them.`,
  CHOICE_PROMPT: `The screenshot shows a Lithuanian math game. The task is in a dark rounded box near the top. Below it are {COUNT} answer options in a row, numbered 1 to {COUNT} from left to right.
Work out the task exactly and carefully (check signs, exponents, coefficients, fractions and units), then find the ONE option that is exactly equal to the correct result. Options differ in small details such as a sign or an exponent, so compare them character by character.
{EXCLUDED}Reply with ONLY the number of the correct option (a single number from 1 to {COUNT}). No words, no explanation.`,
  SIGN_CHOICE_PROMPT: `The screenshot shows a Lithuanian exercise "Pasirinkite teisingą ženklą" (Choose the correct sign). Two values have a "?" between them. Below them are answer buttons in a row, numbered 1 to {COUNT} from left to right. The buttons are usually ">", "=" and "<" (or ≥, ≤).\nCompare the left value and the right value exactly. Convert fractions and decimals carefully, keep minus signs, and compare their values. Then choose the ONE sign that makes the statement true.\n{EXCLUDED}Reply with ONLY the number of the correct option (a single number from 1 to {COUNT}). No words, no explanation.`,
  CHOICE_LIST_PROMPT: `The screenshot shows a Lithuanian multiple-choice exercise. The question is at the top. Below it are {COUNT} answer options stacked from top to bottom, numbered 1 to {COUNT}.
Work out the question exactly and carefully (check signs, exponents, coefficients, fractions and units), then find the ONE option that is exactly equal to the correct result. Options differ in small details, so compare them character by character.
{EXCLUDED}Reply with ONLY the number of the correct option (a single number from 1 to {COUNT}). No words, no explanation.`,
  CHOICE_MULTI_PROMPT: `The screenshot shows a Lithuanian multiple-choice exercise in which ONE OR MORE answer options must be ticked. The question is at the top. Below it are {COUNT} answer options stacked from top to bottom, numbered 1 to {COUNT}.
Read the question exactly: it may say how many options to pick (for example \"du\" = two, \"tris\" = three) and what they must satisfy (for example two monomials whose product is a given monomial, expressions equal to a value, like terms, true statements). Check EVERY option on its own, and when the question is about a pair or a group of options, check the combinations: multiply or add the coefficients, add the exponents of equal variables, and compare signs carefully.
Number-set question (something ∈ the set options: N = natural, P = prime numbers, Z = integers, Q = rationals, R = real, Iracionalieji skaičiai = irrationals). FIRST work out the exact final VALUE of the expression written in front of ∈, and only then judge that value: simplify every root (√4 = 2, √9 = 3, √16 = 4), fraction (3/3 = 1, 10/5 = 2), mixed number (3 7/1 = 10) and decimal (3,1 = 3.1). Then tick EVERY set option that the final value belongs to, not just the narrowest one: a positive whole value belongs to N, to P when it is prime (2, 3, 5, 7, 11, 13, ...), to Z, to Q and to R, and it is NEVER irrational even when it was written with a root. So for √4 ∈ the value is 2 and the ticked options are N, P, Z, Q and R, while Iracionalieji skaičiai stays unticked. Tick Iracionalieji skaičiai only for a value that can never be written as a fraction (π, √2, √7, ...). A value written with a decimal separator (5,0; 3,1; -2,5) is a DECIMAL: it belongs to Q and R, it also belongs to Z when its value is whole (5,0 = 5), but it never belongs to N or P. So for 5,0 ∈ the ticked options are exactly Z, Q and R (N, P and Iracionalieji skaičiai stay unticked). On this site 0 belongs to Z, Q and R but not to N or P.
{EXCLUDED}Reply with ONLY the numbers of ALL correct options, separated by commas and in ascending order, for example 3, 5. No words, no explanation.`,
  MATRIX_CHOICE_PROMPT: `The screenshot shows a math exercise laid out as a checkbox table. Read the row values from top to bottom and the category headers from left to right. For each row, choose exactly ONE checkbox: the column whose category is the smallest/most specific set containing that row's value. For number sets, use P ⊂ N ⊂ Z ⊂ Q ⊂ R; π is real but irrational, and a negative fraction is rational. On this exercise site, treat N as positive natural numbers unless the task explicitly defines it otherwise, so 0 belongs to Z rather than N. A value written with a decimal separator (5,0; 3,1; -2,5) is a decimal: choose Q when it is not whole, Z when its value is whole, and never N or P for a number written with a decimal separator. Do not select every set that contains a value; select only the narrowest one.
There are {ROWS} rows and {COLUMNS} columns. Return a JSON array with one 1-based column number per row, in top-to-bottom order, for example [2, 5, 1]. Each number must be from 1 to {COLUMNS}.
{EXCLUDED}Return ONLY the JSON array, with no words or explanation.`,
  SOLVER_PROMPT: `Read all visible text and the full instruction, then do exactly what the task asks. Reply in the same language as the problem (use Lithuanian for Lithuanian text).
The task may ask for math, a yes/no or factual answer, true/false, selecting, matching, sorting, ranking, or putting items in order. Identify the requested action and preserve the requested format and order. For yes/no questions, answer yes or no directly and add only a brief reason if needed. For sorting or ordering, include every requested item in order on the first line, comma-separated unless the task requests another format. Do not assume every task asks for a numeric answer.
For math, simplify to simplest form when asked to simplify (keep exact fractions/radicals and do not evaluate to a decimal unless requested). Always finish the operation: when powers of the same base are multiplied or divided, combine them into one power (y⁵ × y² = y⁷, x⁴ ÷ x = x³) and multiply or add the coefficients, so one simplified term is the answer; never repeat the task's own expression (for example "y⁵ × y²") as the answer. For a product of monomials multiply the coefficients ONCE and exactly (3/4 × 8 = 6), add the exponents of the same letter ONCE (b × b³ = b⁴), and write the result as one term (for example 6b⁴): do not add an extra number, do not keep a factor of 1, and never write b^1 or b for four b's. solve for the requested variable when asked to solve;
For a fraction of several factors, compute the numerator and the denominator separately and keep every minus sign: an odd number of negative factors gives a negative result, an even number gives a positive one. Multiply and divide step by step and check the final number (4 · (−3) · 2 / (−6) = (−24)/(−6) = 4, never 2). For powers of the same letter in a fraction, SUBTRACT the exponents (x/x³ = x^(1-3) = x⁻² = 1/x²) and put a letter with a negative exponent on the other side of the fraction line: the result of (1/5) · x/x³ is 1/(5x²), never x²/5. Do not move such a letter back to the numerator. expand, factor, compare, or round when those are requested. For a prompt such as "Suprastinkite trupmeninį reiškinį" with a field labeled "Suprastintas reiškinys", simplify the algebraic expression and return that expression only; do not evaluate variables or include the field label. For word problems, calculate the requested quantity and keep its units. For multiple-choice measurements, include the unit from the chosen option in the answer (for example, "Teisingas variantas: 1907 m³"), not just the number. Write cubic and square units with superscripts (m³, dm³, cm²), never as m3 or dm3. Do not perform a different operation or answer a different question.
If the exercise contains a figure or drawing (geometry), first read the figure carefully and silently: note every given number, letter, angle mark, right-angle square, equal-length tick and unit, and which segment, angle or shape the question is about. Choose the correct formula, compute exactly, check the result for plausibility and the units (area in square units, volume in cubic units, radius versus diameter), and round only if the task asks for it. Never output the working.
For set membership, use ∈ (belongs to) and ∉ (does not belong to) directly, for example "0.5 ∈ G", "šuo ∈ P", and "vandens vėžlys ∉ P". Do not write "in", "not in", "elementas", or "priklauso aibei" in place of these symbols.
For multiple-choice tasks, select the correct visible option(s). For one correct option, start with "Teisingas variantas: 1." and include its value/unit if present. For select-all-that-apply, output only the correct option numbers separated by commas, e.g. "1, 2"; do not explain each statement. Never claim a choice question cannot have a numeric answer or add commentary about the task format.
If the task shows several separate empty answer fields, boxes or blanks to fill in (for example labeled steps such as a product of coefficients, a product of variables and a final answer), output exactly one line per empty field, from top to bottom, in the form "[1] value", "[2] value", and so on. Each value is ONLY what must be typed into that field: no field name, no label such as "Koeficientų sandauga:" or "Galutinis atsakymas:", no explanation, no trailing period. If a "Skyrius" (unit) button stands next to an answer field, decide the right quantity (Ilgis = length, Plotas = area) and write its unit directly after the number, exactly as the menu writes it (mm, cm, dm, m, dam, hm, km; mm², cm², dm², m², a, ha, km²), for example "[1] 100 m²". The app types the number into the field and picks the unit in the menu. Skip fields that already contain a value. In this case output nothing except these lines: no working, no explanation, no second attempt, no corrections, and never repeat the list. Stop right after the last field line, and ignore the one-line-plus-reasoning rule below.
Keep the answer concise, but complete: line 1 must contain the complete requested result in the requested format. Add at most one short line with essential reasoning. Do not use ellipses, omit required parts, or leave an expression unfinished.
The screenshot may be enlarged from a small part of the page: read every small digit, index, sign and exponent carefully, use the transcribed text when it is given, and say that a number is unclear instead of guessing it.
Use proper math symbols (×, ÷, √) and superscript exponents (write 2², not 2^2); never use programming-style notation such as *, sqrt(...), or code.
Output plain text without Markdown or LaTeX. Write a fractional answer as numerator/denominator (the app will format it as a stacked fraction).
If any part is unreadable or the answer cannot be determined, say so briefly instead of guessing.`
});
