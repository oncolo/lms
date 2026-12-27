import { extractText } from 'unpdf';

// ─── PDF → Auto Lessons + Questions ───────────────────────────────────────────

/**
 * Split PDF text into lesson-sized chunks by detecting headings/chapters.
 * Returns [{module, topic, title, body}]
 */
export function splitPdfIntoLessons(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  const lines = text.split('\n');
  const sections = [];
  let current = null;

  // Heading patterns: "Chapter 1", "1.", "1.1", "UNIT 1", "Section 1", all-caps short line
  const headingRe = /^(?:chapter|unit|section|part|topic|module|lesson|ምዕራፍ|ክፍል)\s*[\d\-:.]*/i;
  const numberedRe = /^(\d{1,2})\.\s+[A-Z\u1200-\u137F].{2,60}$/;
  const allCapsRe = /^[A-Z\s\d\-:]{4,60}$/;

  const isHeading = (line) => {
    const t = line.trim();
    if (!t || t.length < 3 || t.length > 80) return false;
    if (headingRe.test(t)) return true;
    if (numberedRe.test(t)) return true;
    if (allCapsRe.test(t) && t.split(' ').length <= 8) return true;
    return false;
  };

  for (const line of lines) {
    if (isHeading(line)) {
      if (current && current.bodyLines.length > 3) sections.push(current);
      current = { title: line.trim(), bodyLines: [] };
    } else if (current) {
      current.bodyLines.push(line);
    } else {
      // text before first heading → intro section
      current = { title: 'Introduction', bodyLines: [line] };
    }
  }
  if (current && current.bodyLines.length > 3) sections.push(current);

  // If no headings detected, chunk by ~400 words
  if (sections.length === 0) {
    const words = text.split(/\s+/);
    const chunkSize = 400;
    for (let i = 0; i < words.length; i += chunkSize) {
      const chunk = words.slice(i, i + chunkSize).join(' ');
      sections.push({ title: `Part ${Math.floor(i / chunkSize) + 1}`, bodyLines: [chunk] });
    }
  }

  // Assign module numbers (group every 3 sections into a module)
  return sections.map((s, idx) => ({
    module: Math.floor(idx / 3) + 1,
    topic: `Topic ${idx + 1}`,
    title: s.title,
    body: s.bodyLines.join('\n').trim(),
    order: idx + 1,
  }));
}

/**
 * Generate MCQ questions from a text body using keyword/sentence extraction.
 * Returns [{text, options, answer}]
 */
export function generateQuestionsFromText(body, count = 5) {
  const text = String(body || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  // Extract meaningful sentences (>40 chars, not headings)
  const sentences = text
    .split(/[.!?\n]+/)
    .map(s => s.trim())
    .filter(s => s.length > 40 && s.length < 300 && /[a-zA-Z\u1200-\u137F]/.test(s));

  if (sentences.length < 2) return [];

  const questions = [];
  const used = new Set();

  for (const sentence of sentences) {
    if (questions.length >= count) break;
    if (used.has(sentence)) continue;

    // Find a key noun/phrase to blank out (last significant word group)
    const words = sentence.split(/\s+/).filter(w => w.length > 3);
    if (words.length < 5) continue;

    // Pick a keyword: prefer words in the middle-to-end, skip common words
    const stopWords = new Set(['that','this','with','from','have','been','were','they','their','which','when','where','what','will','would','could','should','about','after','before','there','these','those','then','than','also','into','onto','upon','over','under','between','through','during','because','however','therefore','although','whether','while','since','until','unless','without','within','against','toward','across','along','around','behind','below','above','beside','beyond','inside','outside','throughout','underneath']);
    const candidates = words.filter((w, i) => i > words.length * 0.3 && !stopWords.has(w.toLowerCase().replace(/[^a-z]/g, '')));
    if (!candidates.length) continue;

    const keyword = candidates[Math.floor(candidates.length * 0.6)];
    const questionText = sentence.replace(keyword, '______');

    // Generate 3 distractors from other sentences' keywords
    const distractors = sentences
      .filter(s => s !== sentence)
      .flatMap(s => s.split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w.toLowerCase().replace(/[^a-z]/g, ''))))
      .filter((w, _, arr) => w !== keyword && arr.indexOf(w) === arr.lastIndexOf(w))
      .slice(0, 3);

    if (distractors.length < 3) continue;

    const correctIdx = Math.floor(Math.random() * 4);
    const options = [...distractors];
    options.splice(correctIdx, 0, keyword);

    questions.push({ text: questionText + '?', options: options.slice(0, 4), answer: correctIdx });
    used.add(sentence);
  }

  return questions;
}

export async function extractTextFromPdfBuffer(buffer) {
  if (!buffer || !buffer.length) throw new Error('Empty file buffer.');
  const uint8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let text = '';
  try {
    const warn = console.warn;
    console.warn = () => {};
    const { text: pages } = await extractText(uint8);
    console.warn = warn;
    text = Array.isArray(pages) ? pages.map(p=>String(p||'')).join('\n') : String(pages || '');
  } catch (err) {
    throw new Error(`PDF read failed: ${err?.message || err}`);
  }
  text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (!text) throw new Error('Could not extract text from this PDF. Make sure it is a text-based PDF, not a scanned image.');
  return text;
}

export function parseQuestionsFromText(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  // Extract optional trailing Answer Key section (e.g. "Answer Key\n1. B\n2. C")
  const answerKey = new Map();
  let bodyText = text;
  const keySplit = text.search(/(?:^|\n)\s*(?:answer\s*key|correct\s*answers|solutions?)\s*:?\s*\n/i);
  if (keySplit !== -1) {
    const keySection = text.slice(keySplit);
    bodyText = text.slice(0, keySplit);
    for (const m of keySection.matchAll(/(?:^|\n)\s*(?:Q?\s*)?(\d{1,3})\s*[.):\-]?\s*([A-Ea-e]|[1-5])\b/g)) {
      const qNum = Number(m[1]);
      const rawAns = m[2].toUpperCase();
      const idx = /[A-E]/.test(rawAns) ? rawAns.charCodeAt(0) - 65 : Number(rawAns) - 1;
      answerKey.set(qNum, idx);
    }
  }

  // Split body into question blocks starting with "1." / "1)" / "Q1." / "Q1:"
  const blocks = bodyText
    .split(/(?=(?:^|\n)\s*(?:Q(?:uestion)?\s*)?\d{1,3}\s*[.):\-]\s+\S)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  const parsed = [];
  for (const block of blocks) {
    const qMatch = block.match(/^(?:Q(?:uestion)?\s*)?(\d{1,3})\s*[.):\-]\s+([\s\S]+)$/i);
    if (!qMatch) continue;

    const qNum = Number(qMatch[1]);
    const lines = qMatch[2].split('\n').map((l) => l.trim()).filter(Boolean);

    const stemLines = [];
    const options = [];
    let answer = answerKey.has(qNum) ? answerKey.get(qNum) : null;

    for (const line of lines) {
      const ansLine = line.match(/^(?:answer|ans|correct(?:\s*answer)?|key)\s*[:=\-]\s*([A-Ea-e]|[1-5])\b/i);
      if (ansLine) {
        const val = ansLine[1].toUpperCase();
        answer = /[A-E]/.test(val) ? val.charCodeAt(0) - 65 : Number(val) - 1;
        continue;
      }

      const optLine = line.match(/^([A-Ea-e]|[1-5])\s*[.):\-]\s+(.+)$/);
      if (optLine && (stemLines.length > 0 || options.length > 0)) {
        let optText = optLine[2].trim();
        if (/\*$/.test(optText) || /\(correct\)$/i.test(optText)) {
          answer = options.length;
          optText = optText.replace(/(\*|\(correct\))$/i, '').trim();
        }
        options.push(optText);
        continue;
      }

      if (options.length > 0) {
        // Continuation line of previous option
        options[options.length - 1] += ' ' + line;
      } else {
        stemLines.push(line);
      }
    }

    const stem = stemLines.join(' ').trim();
    if (stem && options.length >= 2) {
      const safeAnswer =
        Number.isInteger(answer) && answer >= 0 && answer < options.length ? answer : 0;
      parsed.push({
        text: stem,
        options,
        answer: safeAnswer,
        inferredDefaultAnswer: answer == null,
      });
    }
  }

  return parsed;
}
