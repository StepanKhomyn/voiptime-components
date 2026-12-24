import { h, type VNodeChild } from 'vue';

// Невеликий рендер Markdown у vnode, без v-html: HTML з файлу лишається текстом і не може виконатись.
// Картинки не завантажуємо, а показуємо посиланням: чужий файл не має звертатися до сторонніх серверів.

const MAX_DEPTH = 8;
const MAX_INLINE = 20_000;

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*))?$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])(\s+)(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const WORD = /[\p{L}\p{N}_]/u;

const INLINE = new RegExp(
  [
    /\\([!-/:-@[-`{-~])/, // 1: екранування
    /(`+)([\s\S]+?)\2(?!`)/, // 2, 3: код
    /(!?)\[((?:[^[\]\\]|\\.|\[[^[\]]*\])*)\]\(\s*<?([^\s<>()]*(?:\([^\s()]*\)[^\s<>()]*)*)>?(?:\s+"[^"]*")?\s*\)/, // 4–6: посилання, картинка
    /<?(https?:\/\/[^\s<>]*[^\s<>.,;:!?)"'\]*])>?/, // 7: адреса в тексті
    String.raw`(\*\*|__)(?=\S)([\s\S]*?\S)\8`, // 8, 9: жирний
    /~~(?=\S)([\s\S]*?\S)~~/, // 10: закреслений
    String.raw`([*_])(?![\s*_])((?:(?!\11)[\s\S]|\11\11)*?[^\s*_])\11(?!\11)`, // 11, 12: курсив
    /( {2,}|\\)\n/, // 13: перенос рядка
  ]
    .map(r => (typeof r === 'string' ? r : r.source))
    .join('|'),
  'g',
);

export function safeHref(url: string) {
  return /^(https?:\/\/|mailto:)/i.test(url) ? url : '';
}

function link(url: string, children: VNodeChild[]) {
  const href = safeHref(url);
  return href ? h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, children) : h('span', children);
}

export function renderInline(text: string, depth = 0): VNodeChild[] {
  if (depth > MAX_DEPTH || text.length > MAX_INLINE) return [text];
  const out: VNodeChild[] = [];
  const re = new RegExp(INLINE.source, 'g');
  let plain = '';
  let pos = 0;
  const push = (node: VNodeChild) => {
    if (plain) out.push(plain);
    plain = '';
    out.push(node);
  };
  const inner = (s: string) => renderInline(s, depth + 1);

  for (let m = re.exec(text); m; m = re.exec(text)) {
    plain += text.slice(pos, m.index);
    // snake_case — не курсив і не жирний
    const mark = m[8] ?? m[11];
    if (mark?.[0] === '_' && (WORD.test(text[m.index - 1] ?? ' ') || WORD.test(text[re.lastIndex] ?? ' '))) {
      plain += mark;
      pos = re.lastIndex = m.index + mark.length;
      continue;
    }
    pos = re.lastIndex;
    if (m[1]) plain += m[1];
    else if (m[2]) push(h('code', m[3].trim() || m[3]));
    else if (m[6] !== undefined) push(link(m[6], m[4] ? [m[5] || m[6]] : inner(m[5])));
    else if (m[7]) push(link(m[7], [m[7]]));
    else if (m[8]) push(h('strong', inner(m[9])));
    else if (m[10]) push(h('del', inner(m[10])));
    else if (m[11]) push(h('em', inner(m[12])));
    else push(h('br'));
  }
  plain += text.slice(pos);
  if (plain) out.push(plain);
  return out;
}

function splitRow(line: string) {
  const cells: string[] = [];
  let cell = '';
  const s = line.trim().replace(/^\|/, '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') cell += s[++i];
    else if (s[i] === '|') {
      cells.push(cell.trim());
      cell = '';
    } else cell += s[i];
  }
  if (cell.trim()) cells.push(cell.trim());
  return cells;
}

const isTable = (lines: string[], i: number) =>
  lines[i].includes('|') && !!lines[i + 1]?.includes('-') && TABLE_RULE.test(lines[i + 1]) &&
  splitRow(lines[i]).length === splitRow(lines[i + 1]).length;

const startsBlock = (lines: string[], i: number) =>
  FENCE.test(lines[i]) || HEADING.test(lines[i]) || RULE.test(lines[i]) || QUOTE.test(lines[i]) || ITEM.test(lines[i]) || isTable(lines, i);

function renderBlocks(lines: string[], depth: number, tight = false): VNodeChild[] {
  if (depth > MAX_DEPTH) return [lines.join('\n')];
  const out: VNodeChild[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const code: string[] = [];
      for (i++; i < lines.length; i++) {
        const end = lines[i].trim();
        if (end.length >= fence[1].length && end === fence[1][0].repeat(end.length)) break;
        code.push(lines[i]);
      }
      i++;
      out.push(h('pre', { tabindex: 0 }, h('code', code.join('\n'))));
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      out.push(h(`h${heading[1].length}`, renderInline((heading[2] ?? '').replace(/\s+#+\s*$/, ''))));
      i++;
      continue;
    }

    if (RULE.test(line)) {
      out.push(h('hr'));
      i++;
      continue;
    }

    if (QUOTE.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quote.push(lines[i++].replace(QUOTE, ''));
      out.push(h('blockquote', renderBlocks(quote, depth + 1)));
      continue;
    }

    if (isTable(lines, i)) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map(c =>
        c.endsWith(':') ? { textAlign: c.startsWith(':') ? ('center' as const) : ('right' as const) } : undefined,
      );
      const body: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes('|'); i++) body.push(splitRow(lines[i]));
      const cells = (tag: string, row: string[]) => head.map((_, c) => h(tag, { style: align[c] }, renderInline(row[c] ?? '')));
      out.push(
        h('div', { class: 'vt-chat-markdown__table' }, [
          h('table', [h('thead', h('tr', cells('th', head))), h('tbody', body.map(row => h('tr', cells('td', row))))]),
        ]),
      );
      continue;
    }

    const first = ITEM.exec(line);
    if (first) {
      const ordered = /\d/.test(first[2]);
      const base = first[1].length;
      const items: string[][] = [];
      let loose = false;
      while (i < lines.length) {
        const m = ITEM.exec(lines[i]);
        if (!m || RULE.test(lines[i]) || /\d/.test(m[2]) !== ordered || m[1].length > base + 3 || m[1].length < base) break;
        const indent = m[1].length + m[2].length + Math.min(m[3].length, 4);
        const item = [m[4]];
        for (i++; i < lines.length; i++) {
          const next = lines[i];
          const pad = next.length - next.trimStart().length;
          if (!next.trim()) {
            // порожній рядок належить пункту, лише якщо далі йде його продовження
            const after = lines[i + 1];
            if (!after?.trim() || after.length - after.trimStart().length < indent) break;
            loose = true;
            item.push('');
          } else if (pad >= indent) item.push(next.slice(indent));
          else if (pad > m[1].length && ITEM.test(next)) item.push(next.trimStart());
          else if (startsBlock(lines, i)) break;
          else item.push(next.trimStart());
        }
        items.push(item);
        // між пунктами може бути порожній рядок
        if (i + 1 < lines.length && !lines[i].trim()) {
          const next = ITEM.exec(lines[i + 1]);
          if (next && /\d/.test(next[2]) === ordered && next[1].length === base) i++;
        }
      }
      out.push(
        h(
          ordered ? 'ol' : 'ul',
          ordered ? { start: parseInt(first[2], 10) } : {},
          items.map(item => {
            const task = /^\[([ xX])\]\s+/.exec(item[0]);
            if (!task) return h('li', renderBlocks(item, depth + 1, !loose));
            const content = [item[0].slice(task[0].length), ...item.slice(1)];
            return h('li', { class: 'is-task' }, [
              h('input', { type: 'checkbox', disabled: true, checked: task[1] !== ' ' }),
              ...renderBlocks(content, depth + 1, !loose),
            ]);
          }),
        ),
      );
      continue;
    }

    const paragraph = [line.trimStart()];
    for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines, i); i++) paragraph.push(lines[i].trimStart());
    const content = renderInline(paragraph.join('\n').trimEnd());
    if (tight) out.push(...content);
    else out.push(h('p', content));
  }
  return out;
}

export function renderMarkdown(source: string): VNodeChild[] {
  const lines = source.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  // службовий блок «--- … ---» на початку файлу — як код
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1;
  if (end < 2) return renderBlocks(lines, 0);
  return [h('pre', h('code', lines.slice(1, end).join('\n'))), ...renderBlocks(lines.slice(end + 1), 0)];
}
