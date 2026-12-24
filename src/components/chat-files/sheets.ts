import ParserWorker from '@/components/upload/parser.worker?worker&inline';

/** Аркуш для перегляду: значення так, як їх видно у файлі */
export interface VChatFileSheet {
  name: string;
  rows: string[][];
  /** Скільки рядків і стовпців у файлі: показуємо не більше MAX_ROWS × MAX_COLS */
  rowCount: number;
  colCount: number;
}

export const MAX_ROWS = 500;
export const MAX_COLS = 50;
const TIMEOUT = 20_000;

/** Excel і Word розбираємо в окремому воркері: завеликий чи зіпсований файл не підвісить сторінку */
export function runParser<T>(message: { type: string; arrayBuffer: ArrayBuffer; [key: string]: unknown }, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const worker = new ParserWorker();
    const finish = (done: () => void) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      worker.terminate();
      done();
    };
    const fail = (message: string) => finish(() => reject(new Error(message)));
    const abort = () => fail('aborted');
    const timer = setTimeout(() => fail('timeout'), TIMEOUT);
    signal.addEventListener('abort', abort);
    worker.onmessage = (e: MessageEvent) =>
      e.data.type === 'success' ? finish(() => resolve(e.data.result)) : fail(e.data.error);
    worker.onerror = () => fail('worker');
    worker.postMessage({ id: 0, ...message }, [message.arrayBuffer]);
  });
}

export const readWorkbook = (arrayBuffer: ArrayBuffer, signal: AbortSignal) =>
  runParser<VChatFileSheet[]>({ type: 'grid', arrayBuffer, maxRows: MAX_ROWS, maxCols: MAX_COLS }, signal);

// роздільник — той, якого в першому рядку найбільше (Excel з українською локаллю зберігає через «;»)
function detectDelimiter(text: string) {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
  let quoted = false;
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === '\n') break;
    else if (!quoted && c in counts) counts[c]++;
  }
  return Object.keys(counts).reduce((best, c) => (counts[c] > counts[best] ? c : best), ',');
}

export function readCsv(text: string, delimiter = detectDelimiter(text)): VChatFileSheet {
  const rows: string[][] = [];
  let rowCount = 0;
  let colCount = 0;
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    if (row.length > 1 || row[0].trim()) {
      rowCount++;
      colCount = Math.max(colCount, row.length);
      if (rows.length < MAX_ROWS) rows.push(row.slice(0, MAX_COLS));
    }
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === delimiter) endCell();
    else if (c === '\n') endRow();
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) endRow();
  // рядки різної довжини вирівнюємо, щоб жодна клітинка не загубилась
  const width = Math.min(colCount, MAX_COLS);
  rows.forEach(r => {
    while (r.length < width) r.push('');
  });
  return { name: '', rows, rowCount, colCount };
}
