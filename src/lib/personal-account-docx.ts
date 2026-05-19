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
  PageOrientation,
} from "docx";
import { downloadBlob } from "@/lib/download-blob";

export type PersonalAccountDocxRow = {
  deviceName: string;
  serialNumber: string;
  inventoryNumber: string;
};

export type PersonalAccountDocxInput = {
  fullName: string;
  jobTitle: string;
  /** Используется только в имени файла при скачивании */
  accountNumber: string;
  rows: PersonalAccountDocxRow[];
};

const RESPONSIBLE_EXECUTOR = "Тимко Евгений Юрьевич";

const FONT = "Times New Roman";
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

/** Плотнее, как в бланке с большой таблицей */
const cellPad = { top: 80, bottom: 80, left: 100, right: 100 };

const DOC_PARA_SPACING = {
  line: 240,
  lineRule: LineRuleType.AUTO,
  before: 0,
  after: 0,
} as const;

/** Отступ абзаца справа для должности и Ф.И.О. (как в бланке) */
const INDENT_RIGHT_JOB_AND_NAME = "16cm" as const;

function mergeSpacing(extra?: { before?: number; after?: number }) {
  if (!extra) return { ...DOC_PARA_SPACING };
  return { ...DOC_PARA_SPACING, ...extra };
}

function tr(text: string, opts?: { bold?: boolean; size?: number }) {
  return new TextRun({
    text,
    font: FONT,
    size: opts?.size ?? SZ_BODY,
    bold: opts?.bold,
  });
}

/** Пустая строка в Word (неразрывный пробел + без contextualSpacing, иначе зазор схлопывается) */
function spacerParagraph(): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.START,
    contextualSpacing: false,
    spacing: mergeSpacing({ before: 0, after: 0 }),
    children: [tr("\u00A0", { size: SZ_BODY })],
  });
}

/** Заголовки столбцов: по центру, жирный (переносы в ячейке — автоматически) */
function headerPara(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: mergeSpacing(),
    contextualSpacing: true,
    children: [tr(text, { bold: true })],
  });
}

function dataPara(text: string, align: (typeof AlignmentType)[keyof typeof AlignmentType]): Paragraph {
  return new Paragraph({
    alignment: align,
    spacing: mergeSpacing(),
    contextualSpacing: true,
    children: [tr(text || "", { size: SZ_BODY })],
  });
}

function cell(paragraphs: Paragraph[], widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    margins: cellPad,
    children: paragraphs,
  });
}

const COL_HEADERS: string[] = [
  "№ п/п",
  "Наименование СКЗИ, эксплуатационной и технической документации к ним, ключевых документов",
  "Регистрационные номера СКЗИ, эксплуатационной и технической документации к ним, номера серий ключевых документов",
  "Номера экземпляров (криптографические номера) ключевых документов",
  "Номер и дата сопроводительного документа при получении",
  "Номер и дата сопроводительного документа при передаче",
  "Ответственный исполнитель",
  "Примечание",
];

/** Доли ширины столбцов (сумма 100) */
const COL_W = [5, 22, 18, 12, 12, 12, 11, 8];

export async function buildPersonalAccountDocxBlob(input: PersonalAccountDocxInput): Promise<Blob> {
  const fullName = input.fullName.trim() || "—";
  const jobTitle = input.jobTitle.trim() || "—";
  const dataRows = input.rows.length
    ? input.rows
    : [{ deviceName: "—", serialNumber: "—", inventoryNumber: "—" }];

  const headerRow = new TableRow({
    children: COL_HEADERS.map((h, i) => cell([headerPara(h)], COL_W[i])),
  });

  const bodyRows = dataRows.map((r, i) => {
    const n = `${i + 1}.`;
    const name = (r.deviceName || "—").trim();
    const reg = (r.serialNumber || "—").trim();
    const cryptoNum = (r.inventoryNumber || "").trim();
    return new TableRow({
      children: [
        cell([dataPara(n, AlignmentType.CENTER)], COL_W[0]),
        cell([dataPara(name, AlignmentType.LEFT)], COL_W[1]),
        cell([dataPara(reg, AlignmentType.CENTER)], COL_W[2]),
        cell([dataPara(cryptoNum, AlignmentType.CENTER)], COL_W[3]),
        cell([dataPara("", AlignmentType.CENTER)], COL_W[4]),
        cell([dataPara("", AlignmentType.CENTER)], COL_W[5]),
        cell([dataPara(RESPONSIBLE_EXECUTOR, AlignmentType.LEFT)], COL_W[6]),
        cell([dataPara("", AlignmentType.LEFT)], COL_W[7]),
      ],
    });
  });

  const mainTable = new DocxTable({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableBorders,
    rows: [headerRow, ...bodyRows],
  });

  const children: (Paragraph | DocxTable)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: mergeSpacing({ after: 280 }),
      contextualSpacing: true,
      children: [tr("Лицевой счет пользователя СКЗИ", { bold: true, size: SZ_BODY })],
    }),
    new Paragraph({
      alignment: AlignmentType.START,
      spacing: mergeSpacing({ after: 0 }),
      contextualSpacing: false,
      indent: { left: 0, right: INDENT_RIGHT_JOB_AND_NAME },
      children: [tr(jobTitle, { size: SZ_BODY })],
    }),
    spacerParagraph(),
    new Paragraph({
      alignment: AlignmentType.START,
      spacing: mergeSpacing({ after: 0 }),
      contextualSpacing: false,
      indent: { left: 0, right: INDENT_RIGHT_JOB_AND_NAME },
      children: [tr(fullName, { size: SZ_BODY })],
    }),
    spacerParagraph(),
    mainTable,
  ];

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: SZ_BODY },
          paragraph: {
            spacing: { ...DOC_PARA_SPACING },
            contextualSpacing: true,
            alignment: AlignmentType.LEFT,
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
              orientation: PageOrientation.LANDSCAPE,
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

export function downloadPersonalAccountDocx(blob: Blob, fileBaseName: string) {
  downloadBlob(blob, `${fileBaseName}.docx`);
}
