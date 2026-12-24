import { h, type VNodeChild } from 'vue';
import { safeHref } from './markdown';
import { runParser } from './sheets';

// Перегляд docx: текст, заголовки, списки, таблиці, посилання й виділення. Картинки, колонтитули
// та розмітку сторінок не показуємо: за повною копією — завантажити файл.

export interface DocxRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  href?: string;
}

export type DocxBlock =
  | { type: 'p'; runs: DocxRun[] }
  | { type: 'heading'; level: number; runs: DocxRun[] }
  | { type: 'item'; level: number; ordered: boolean; value: number; runs: DocxRun[] }
  | { type: 'table'; rows: { span: number; blocks: DocxBlock[] }[][] };

const DOCUMENT = 'word/document.xml';
const STYLES = 'word/styles.xml';
const NUMBERING = 'word/numbering.xml';
const LINKS = 'word/_rels/document.xml.rels';
const MAX_BYTES = 20 * 1024 * 1024;

export async function readDocx(arrayBuffer: ArrayBuffer, signal: AbortSignal): Promise<DocxBlock[]> {
  const names = [DOCUMENT, STYLES, NUMBERING, LINKS];
  return parseDocx(await runParser<Record<string, string>>({ type: 'unzip', arrayBuffer, names, maxBytes: MAX_BYTES }, signal));
}

const children = (el: Element | undefined, name: string) => (el ? [...el.children].filter(c => c.localName === name) : []);
const child = (el: Element | undefined, ...path: string[]) =>
  path.reduce<Element | undefined>((found, name) => children(found, name)[0], el);
// простори імен у Transitional і Strict різні, тож шукаємо за локальною назвою
const attr = (el: Element | undefined, name: string) => [...(el?.attributes ?? [])].find(a => a.localName === name)?.value;
const isOn = (el: Element | undefined) => !!el && !['0', 'false', 'none', 'off'].includes(attr(el, 'val') ?? '');

function parseXml(source: string | undefined) {
  if (!source) return undefined;
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('invalid xml');
  return doc.documentElement;
}

export function parseDocx(files: Record<string, string>): DocxBlock[] {
  const body = child(parseXml(files[DOCUMENT]), 'body');
  if (!body) throw new Error('not a docx');

  const links = new Map(children(parseXml(files[LINKS]), 'Relationship').map(r => [attr(r, 'Id'), attr(r, 'Target') ?? '']));
  const styles = new Map(children(parseXml(files[STYLES]), 'style').map(s => [attr(s, 'styleId'), s]));
  const numbering = parseXml(files[NUMBERING]);
  const abstracts = new Map(children(numbering, 'abstractNum').map(n => [attr(n, 'abstractNumId'), n]));
  const numbers = new Map(children(numbering, 'num').map(n => [attr(n, 'numId'), abstracts.get(attr(child(n, 'abstractNumId'), 'val'))]));
  const counters = new Map<string, number[]>();

  function numberOf(props: Element | undefined, style: Element | undefined) {
    const own = child(props, 'numPr');
    const inherited = child(style, 'pPr', 'numPr');
    const id = attr(child(own, 'numId'), 'val') ?? attr(child(inherited, 'numId'), 'val');
    if (!id || id === '0') return undefined; // 0 — нумерацію вимкнено
    const level = Math.min(Number(attr(child(own, 'ilvl'), 'val') ?? attr(child(inherited, 'ilvl'), 'val') ?? 0) || 0, 8);
    const settings = children(numbers.get(id), 'lvl').find(l => attr(l, 'ilvl') === String(level));
    const format = attr(child(settings, 'numFmt'), 'val') ?? 'bullet';
    const count = counters.get(id) ?? [];
    count.length = Math.min(count.length, level + 1); // глибші рівні починаються спочатку
    count[level] = (count[level] ?? (Number(attr(child(settings, 'start'), 'val') ?? 1) || 0) - 1) + 1;
    counters.set(id, count);
    return { level, ordered: format !== 'bullet' && format !== 'none', value: count[level] };
  }

  function runsOf(parent: Element, href?: string): DocxRun[] {
    return [...parent.children].flatMap((el): DocxRun[] => {
      if (el.localName === 'hyperlink') return runsOf(el, links.get(attr(el, 'id')) ?? href);
      if (el.localName !== 'r') return ['pPr', 'del', 'moveFrom'].includes(el.localName) ? [] : runsOf(el, href);
      const props = child(el, 'rPr');
      if (isOn(child(props, 'vanish'))) return [];
      const text = [...el.children]
        .map(c => {
          if (c.localName === 't') return c.textContent ?? '';
          if (c.localName === 'tab') return '\t';
          if (c.localName === 'noBreakHyphen') return '-';
          return c.localName === 'br' || c.localName === 'cr' ? '\n' : '';
        })
        .join('');
      if (!text) return [];
      return [
        {
          text,
          bold: isOn(child(props, 'b')),
          italic: isOn(child(props, 'i')),
          underline: isOn(child(props, 'u')),
          strike: isOn(child(props, 'strike')),
          href,
        },
      ];
    });
  }

  function blocksOf(parent: Element): DocxBlock[] {
    return [...parent.children].flatMap((el): DocxBlock[] => {
      if (el.localName === 'tbl') {
        const rows = children(el, 'tr').map(row =>
          children(row, 'tc').map(cell => ({
            span: Number(attr(child(cell, 'tcPr', 'gridSpan'), 'val')) || 1,
            blocks: blocksOf(cell),
          })),
        );
        return rows.length ? [{ type: 'table', rows }] : [];
      }
      if (['sdt', 'sdtContent', 'customXml', 'ins'].includes(el.localName)) return blocksOf(el);
      if (el.localName !== 'p') return [];
      const runs = runsOf(el);
      if (!runs.some(r => r.text.trim())) return [];
      const props = child(el, 'pPr');
      const style = styles.get(attr(child(props, 'pStyle'), 'val'));
      const heading = /^(?:heading (\d)|title)$/i.exec(attr(child(style, 'name'), 'val') ?? '');
      if (heading) return [{ type: 'heading', level: Math.min(Number(heading[1] ?? 1), 6), runs }];
      const number = numberOf(props, style);
      return [number ? { type: 'item', ...number, runs } : { type: 'p', runs }];
    });
  }

  return blocksOf(body);
}

function renderRuns(runs: DocxRun[]): VNodeChild[] {
  return runs.map(run => {
    let node: VNodeChild = run.text;
    if (run.bold) node = h('strong', [node]);
    if (run.italic) node = h('em', [node]);
    if (run.strike) node = h('del', [node]);
    const href = safeHref(run.href ?? '');
    if (href) return h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, [node]);
    return run.underline ? h('u', [node]) : node;
  });
}

const PRE_WRAP = { whiteSpace: 'pre-wrap' as const };

type Item = Extract<DocxBlock, { type: 'item' }>;

/** Пункти підряд → вкладені списки за рівнем */
function renderList(items: Item[]): VNodeChild[] {
  const out: VNodeChild[] = [];
  for (let i = 0; i < items.length; ) {
    const { level, ordered } = items[i];
    const rows: VNodeChild[] = [];
    while (i < items.length && items[i].level <= level && items[i].ordered === ordered) {
      const item = items[i++];
      const nested: Item[] = [];
      while (i < items.length && items[i].level > level) nested.push(items[i++]);
      rows.push(h('li', ordered ? { value: item.value } : {}, [h('span', { style: PRE_WRAP }, renderRuns(item.runs)), ...renderList(nested)]));
    }
    out.push(h(ordered ? 'ol' : 'ul', rows));
  }
  return out;
}

export function renderDocx(blocks: DocxBlock[]): VNodeChild[] {
  const out: VNodeChild[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.type === 'item') {
      const items = [block];
      for (let next = blocks[i + 1]; next?.type === 'item'; next = blocks[i + 1]) {
        items.push(next);
        i++;
      }
      out.push(...renderList(items));
    } else if (block.type === 'table') {
      const rows = block.rows.map(row => h('tr', row.map(cell => h('td', { colspan: cell.span }, renderDocx(cell.blocks)))));
      out.push(h('div', { class: 'vt-chat-markdown__table' }, [h('table', [h('tbody', rows)])]));
    } else {
      out.push(h(block.type === 'heading' ? `h${block.level}` : 'p', { style: PRE_WRAP }, renderRuns(block.runs)));
    }
  }
  return out;
}
