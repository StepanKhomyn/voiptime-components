/** Завантажений файл: те, що повернула функція upload (зайві поля зберігаються) */
export interface VChatFile {
  id: string | number;
  name: string;
}

/** Прикріплення файлів у полі чату. Без upload скріпки немає */
export interface VChatUploadProps {
  /** Завантажує один файл на сервер. Якщо не вдалося — кидає помилку: картка зникне, прийде подія upload-error */
  upload?: (file: File) => Promise<VChatFile>;
  /** Прикріплені файли (v-model:files). Не задано — компонент веде свій список */
  files?: VChatFile[];
  /** Дозволені типи, як в input: '.pdf,.docx,image/*' */
  accept?: string;
  /** Максимальний розмір файлу, байт */
  maxSize?: number;
  /** Скільки файлів можна додати до одного повідомлення. 0 — без обмеження */
  maxFiles?: number;
  /** Підказка скріпки. Не задано — «Прикріпити файл» */
  attachHint?: string;
}

export interface VChatFilesProps {
  files?: VChatFile[];
  /** Ще завантажуються */
  pending?: { key: number; name: string }[];
  /** true — картки з хрестиком (поле), false — кнопки (переписка) */
  removable?: boolean;
}
