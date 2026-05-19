import {
  Document,
  Packer,
  Paragraph,
  Table as DocxTable,
  TableRow,
  TableCell,
  TextRun,
  WidthType,
  BorderStyle,
  AlignmentType,
  LineRuleType,
  VerticalAlignTable,
  PageOrientation,
} from "docx";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { downloadBlob } from "@/lib/download-blob";

export type SkziConclusionInput = {
  fullName: string;
  jobTitle: string;
  deviceNames: string;
  /** Дата документа (по умолчанию — сегодня): строка «дата подготовки» и год в п. 2 */
  preparationDate?: Date;
  responsiblePosition?: string;
  responsibleFullName?: string;
};

const DEFAULT_RESPONSIBLE_POSITION =
  "Главный специалист по защите информации отдела информационных систем и сетей";
const DEFAULT_RESPONSIBLE_NAME = "Тимко Евгений Юрьевич";

const FONT = "Times New Roman";
/** 12 pt — весь текст, включая подставляемые должность и Ф.И.О. */
const SZ_BODY = 24;
const thinBorder = { style: BorderStyle.SINGLE, size: 1 };
const tableBorders = {
  top: thinBorder,
  bottom: thinBorder,
  left: thinBorder,
  right: thinBorder,
  insideHorizontal: thinBorder,
  insideVertical: thinBorder,
};

const cellPad = { top: 100, bottom: 100, left: 150, right: 150 };

/** Отступы между логическими блоками (как в обновлённом образце). */
const SEC = {
  afterTitleLine: 100,
  afterSubtitle: 280,
  beforeDate: 200,
  afterDate: 200,
  afterLeadTraining: 120,
  afterItem1: 80,
  beforeConclusionHeading: 320,
  beforeSignIntro: 280,
  /** Перед «Ответственный…» (после таблицы подписи + пустая строка) */
  beforeFooterIntro: 240,
} as const;

/** Одинарный интервал между строками; без отступов между абзацами (как в образце). */
const DOC_PARA_SPACING = {
  line: 240,
  lineRule: LineRuleType.AUTO,
  before: 0,
  after: 0,
} as const;

function mergeSpacing(
  extra?: { before?: number; after?: number; line?: number; lineRule?: (typeof LineRuleType)[keyof typeof LineRuleType] }
) {
  if (!extra) return { ...DOC_PARA_SPACING };
  return { ...DOC_PARA_SPACING, ...extra };
}

/** Одна пустая строка после абзаца (устойчиво в Word; не схлопывается с соседями). */
function oneBlankLine(): Paragraph {
  return new Paragraph({
    spacing: mergeSpacing(),
    contextualSpacing: false,
    children: [tr("\u00a0")],
  });
}

function tr(
  text: string,
  opts?: { bold?: boolean; italics?: boolean; caps?: boolean; size?: number }
): TextRun {
  let t = text;
  if (opts?.caps) t = t.toUpperCase();
  return new TextRun({
    text: t,
    font: FONT,
    size: opts?.size ?? SZ_BODY,
    bold: opts?.bold,
    italics: opts?.italics,
  });
}

function p(
  parts: TextRun[] | string,
  opts?: {
    spacing?: {
      before?: number;
      after?: number;
      line?: number;
      lineRule?: (typeof LineRuleType)[keyof typeof LineRuleType];
    };
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    indent?: { left?: number };
    contextualSpacing?: boolean;
  }
): Paragraph {
  const children = typeof parts === "string" ? [tr(parts)] : parts;
  return new Paragraph({
    spacing: mergeSpacing(opts?.spacing),
    alignment: opts?.alignment,
    indent: opts?.indent,
    contextualSpacing: opts?.contextualSpacing ?? true,
    children,
  });
}

/** Подставляемые должность и Ф.И.О. — всегда 12 pt (SZ_BODY). */
function pUser(
  text: string,
  opts?: {
    spacing?: {
      before?: number;
      after?: number;
      line?: number;
      lineRule?: (typeof LineRuleType)[keyof typeof LineRuleType];
    };
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    contextualSpacing?: boolean;
  }
): Paragraph {
  return new Paragraph({
    spacing: mergeSpacing(opts?.spacing),
    alignment: opts?.alignment,
    contextualSpacing: opts?.contextualSpacing ?? true,
    children: [tr(text, { size: SZ_BODY })],
  });
}

function pTableHeader(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: mergeSpacing(),
    contextualSpacing: true,
    children: [tr(text, { bold: true, size: SZ_BODY })],
  });
}

function cellBlock(
  paragraphs: Paragraph[],
  widthPct?: number,
  extras?: {
    verticalAlign?: (typeof VerticalAlignTable)[keyof typeof VerticalAlignTable];
    margins?: typeof cellPad;
  }
): TableCell {
  return new TableCell({
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    margins: extras?.margins ?? cellPad,
    verticalAlign: extras?.verticalAlign,
    children: paragraphs,
  });
}

function parseDeviceList(deviceNames: string): string[] {
  const raw = deviceNames.trim();
  if (!raw || raw === "________________") return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Текст СКЗИ в п. 1 и в заключении (без точки в конце — точка задаётся в шаблоне фразы). */
function devicesInlinePhrase(devices: string[]): string {
  if (devices.length === 0) return "_________________________________";
  const cleaned = devices.map((raw) => raw.replace(/[;.]\s*$/, "").trim()).filter(Boolean);
  if (cleaned.length === 0) return "_________________________________";
  if (cleaned.length === 1) return cleaned[0];
  return cleaned.join("; ");
}

export async function buildSkziConclusionDocxBlob(input: SkziConclusionInput): Promise<Blob> {
  const fullName = input.fullName.trim() || "—";
  const jobTitle = input.jobTitle.trim() || "—";
  const devices = parseDeviceList(input.deviceNames);
  const d = input.preparationDate ?? new Date();
  const prepYear = format(d, "yyyy");
  const day = format(d, "dd", { locale: ru });
  const monthName = format(d, "LLLL", { locale: ru });
  const dateLine = `Дата проведения подготовки «${day}» ${monthName} ${prepYear} г.`;
  const respPos = (input.responsiblePosition ?? DEFAULT_RESPONSIBLE_POSITION).trim();
  const respName = (input.responsibleFullName ?? DEFAULT_RESPONSIBLE_NAME).trim();

  const usersTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        children: [
          cellBlock([pTableHeader("Должность")], 50),
          cellBlock([pTableHeader("Фамилия Имя Отчество")], 50),
        ],
      }),
      new TableRow({
        children: [
          cellBlock([pUser(jobTitle)], 50),
          cellBlock([pUser(fullName)], 50),
        ],
      }),
    ],
  });

  const statusLabel = (text: string) =>
    p([tr(text, { bold: true, italics: true, caps: true })]);

  const statusTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        children: [
          cellBlock([p("1")], 6),
          cellBlock(
            [p("С Инструкцией по обращению со средствами криптографической защиты информации")],
            59
          ),
          cellBlock([statusLabel("ОЗНАКОМЛЕНЫ")], 35),
        ],
      }),
      new TableRow({
        children: [
          cellBlock([p("2")], 6),
          cellBlock([p("Ранее подготовку по данному СКЗИ")], 59),
          cellBlock([statusLabel("НЕ ПРОХОДИЛИ")], 35),
        ],
      }),
      new TableRow({
        children: [
          cellBlock([p("3")], 6),
          cellBlock([p("Пройденный материал")], 59),
          cellBlock([statusLabel("УСВОИЛИ")], 35),
        ],
      }),
    ],
  });

  const signTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        children: [
          cellBlock([pTableHeader("Должность")], 40),
          cellBlock([pTableHeader("Фамилия Имя Отчество")], 40),
          cellBlock([pTableHeader("Подпись")], 20),
        ],
      }),
      new TableRow({
        children: [
          cellBlock([pUser(jobTitle)], 40),
          cellBlock([pUser(fullName)], 40),
          cellBlock([p("")], 20),
        ],
      }),
    ],
  });

  /** Нижняя таблица: шапка Должность | Ф.И.О. | Подпись; данные 12 pt; колонка подписи пустая. */
  const footerTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [
      new TableRow({
        children: [
          cellBlock([pTableHeader("Должность")], 40),
          cellBlock([pTableHeader("Фамилия Имя Отчество")], 40),
          cellBlock([pTableHeader("Подпись")], 20),
        ],
      }),
      new TableRow({
        children: [
          cellBlock([pUser(respPos)], 40, { verticalAlign: VerticalAlignTable.TOP }),
          cellBlock([pUser(respName)], 40, { verticalAlign: VerticalAlignTable.TOP }),
          cellBlock([p("")], 20, { verticalAlign: VerticalAlignTable.TOP }),
        ],
      }),
    ],
  });

  const devPhrase = devicesInlinePhrase(devices);
  const item1Text = `1. эксплуатационной и технической документации к - ${devPhrase}.`;
  const item2Text = `2. инструкции по обращению со средствами криптографической защиты информации, утверждённой приказом от «__» ________ ${prepYear} г. № ____.`;
  const conclusionBody = `Допустить пользователей СКЗИ к самостоятельной работе с - ${devPhrase}.`;

  const children: (Paragraph | DocxTable)[] = [
    p([tr("ЗАКЛЮЧЕНИЕ", { bold: true })], {
      alignment: AlignmentType.CENTER,
      spacing: mergeSpacing({ after: SEC.afterTitleLine }),
    }),
    p(
      [
        tr("о подготовке и допуске к самостоятельной работе ", { bold: true }),
        tr("со средствами криптографической защиты", { bold: true }),
      ],
      {
        alignment: AlignmentType.CENTER,
        spacing: mergeSpacing({ after: SEC.afterSubtitle }),
      }
    ),
    p("Пользователи средств криптографической защиты информации (далее – СКЗИ):", {
      spacing: mergeSpacing(),
    }),
    oneBlankLine(),
    usersTable,
    p(dateLine, {
      spacing: mergeSpacing({ before: SEC.beforeDate, after: SEC.afterDate }),
    }),
    p("Подготовка проводилась в соответствии с требованиями:", {
      spacing: mergeSpacing({ after: SEC.afterLeadTraining }),
    }),
    p(item1Text, {
      indent: { left: 284 },
      spacing: mergeSpacing({ after: SEC.afterItem1 }),
    }),
    p(item2Text, {
      indent: { left: 284 },
      spacing: mergeSpacing(),
    }),
    oneBlankLine(),
    statusTable,
    p([tr("Заключение:", { bold: true })], {
      spacing: mergeSpacing({ before: SEC.beforeConclusionHeading }),
    }),
    p(conclusionBody, {
      spacing: mergeSpacing(),
    }),
    oneBlankLine(),
    p("С заключением ознакомлен (а):", {
      spacing: mergeSpacing({ before: SEC.beforeSignIntro }),
    }),
    signTable,
    oneBlankLine(),
    p("Ответственный за обеспечение безопасности персональных данных:", {
      spacing: mergeSpacing({ before: SEC.beforeFooterIntro }),
    }),
    footerTable,
  ];

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: FONT,
            size: SZ_BODY,
          },
          paragraph: {
            spacing: { ...DOC_PARA_SPACING },
            contextualSpacing: true,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: 1134,
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export function downloadSkziConclusionDocx(blob: Blob, fileBaseName: string) {
  downloadBlob(blob, `${fileBaseName}.docx`);
}
