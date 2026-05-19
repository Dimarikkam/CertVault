"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Loader2 } from "lucide-react";
import type { Certificate, Operation } from "@/lib/types";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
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
  HeadingLevel,
} from "docx";

type MediaJournalEntry = {
  id: string;
  arm: string;
  serialNumber: string;
  modelCapacity: string;
  userName: string;
  sealNumber: string;
  recordDate: string;
  inventoryNumber?: string;
  positionDepartment?: string;
  room?: string;
  createdAt: string;
};

interface ReportsViewProps {
  certificates: Certificate[];
  operations: Operation[];
}

export default function ReportsView({ certificates, operations }: ReportsViewProps) {
    const { toast } = useToast();

    const downloadCSV = (csvContent: string, fileName: string) => {
        const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' }); // Add BOM for Excel
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleDownloadExpiryReport = () => {
        if (certificates.length === 0) {
            toast({
                variant: 'destructive',
                title: 'Нет данных',
                description: 'Нет сертификатов для создания отчета.',
            });
            return;
        }
        
        const ninetyDaysFromNow = new Date();
        ninetyDaysFromNow.setDate(ninetyDaysFromNow.getDate() + 90);

        const relevantCerts = certificates.filter(cert => {
            const expiryDate = cert.validTo;
            return expiryDate < ninetyDaysFromNow;
        });

        if (relevantCerts.length === 0) {
            toast({
                title: 'Нет данных для отчета',
                description: 'Нет истекающих (в ближайшие 90 дней) или истекших сертификатов.',
            });
            return;
        }
        
        toast({
            title: "Генерация отчета",
            description: "Ваш отчет об истечении срока действия создается и скоро будет загружен.",
        });

        const headers = ['Имя сертификата', 'Издатель', 'Истекает', 'Статус'];
        
        const csvRows = [
            headers.join(','),
            ...relevantCerts.map(cert => [
                `"${cert.certificateName.replace(/"/g, '""')}"`,
                `"${cert.issuer.replace(/"/g, '""')}"`,
                `"${format(cert.validTo, 'yyyy-MM-dd HH:mm:ss')}"`,
                `"${cert.status}"`
            ].join(','))
        ];

        downloadCSV(csvRows.join('\n'), 'expiry-report.csv');
    };

    const handleDownloadAuditLog = () => {
        if (operations.length === 0) {
            toast({
                variant: 'destructive',
                title: 'Нет данных',
                description: 'Нет операций для создания журнала.',
            });
            return;
        }

        toast({
            title: "Генерация отчета",
            description: "Ваш отчет аудита создается и скоро будет загружен.",
        });

        const headers = ['Время', 'Пользователь', 'Операция', 'ID Сертификата', 'Детали'];
        
        const csvRows = [
            headers.join(','),
            ...operations.map(op => [
                `"${format(op.timestamp, 'yyyy-MM-dd HH:mm:ss')}"`,
                `"${op.user}"`,
                `"${op.operation}"`,
                `"${op.certificateId}"`,
                `"${op.details.replace(/"/g, '""')}"`
            ].join(','))
        ];

        downloadCSV(csvRows.join('\n'), 'audit-log.csv');
    };

    const [mediaJournalDownloading, setMediaJournalDownloading] = useState(false);
    const handleDownloadMediaJournalWord = async () => {
        setMediaJournalDownloading(true);
        try {
            const res = await fetch("/api/media-journal");
            if (!res.ok) throw new Error("Ошибка загрузки данных");
            const list: MediaJournalEntry[] = await res.json();
            if (list.length === 0) {
                toast({
                    variant: "destructive",
                    title: "Нет данных",
                    description: "Нет записей в журнале учета носителей для выгрузки.",
                });
                return;
            }
            toast({
                title: "Генерация отчета",
                description: "Журнал учета носителей формируется в формате Word…",
            });
            const headerCells = [
                "№",
                "Серийный номер",
                "Тип (модели) ёмкость",
                "Пользователь",
                "Должность / отдел",
                "Дата установки",
                "ARM №",
                "Инв. номер",
                "Адрес",
                "Пломбы",
            ].map((text) =>
                new TableCell({
                    children: [
                        new Paragraph({
                            children: [new TextRun({ text, bold: true })],
                        }),
                    ],
                })
            );
            const rows = [
                new TableRow({ children: headerCells }),
                ...list.map((row, index) =>
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph(String(index + 1))] }),
                            new TableCell({ children: [new Paragraph(row.serialNumber ?? "")] }),
                            new TableCell({ children: [new Paragraph(row.modelCapacity ?? "")] }),
                            new TableCell({ children: [new Paragraph(row.userName ?? "")] }),
                            new TableCell({ children: [new Paragraph(row.positionDepartment ?? "—")] }),
                            new TableCell({
                                children: [
                                    new Paragraph(
                                        row.recordDate
                                            ? format(new Date(row.recordDate), "dd.MM.yyyy", { locale: ru })
                                            : "—"
                                    ),
                                ],
                            }),
                            new TableCell({ children: [new Paragraph(row.arm ?? "")] }),
                            new TableCell({ children: [new Paragraph(row.inventoryNumber ?? "—")] }),
                            new TableCell({ children: [new Paragraph(row.room ?? "—")] }),
                            new TableCell({ children: [new Paragraph(row.sealNumber ?? "")] }),
                        ],
                    })
                ),
            ];
            const doc = new Document({
                sections: [
                    {
                        properties: {},
                        children: [
                            new Paragraph({
                                text: "Журнал учета носителей",
                                heading: HeadingLevel.TITLE,
                                spacing: { after: 200 },
                            }),
                            new DocxTable({
                                width: { size: 100, type: WidthType.PERCENTAGE },
                                borders: {
                                    top: { style: BorderStyle.SINGLE, size: 1 },
                                    bottom: { style: BorderStyle.SINGLE, size: 1 },
                                    left: { style: BorderStyle.SINGLE, size: 1 },
                                    right: { style: BorderStyle.SINGLE, size: 1 },
                                },
                                rows,
                            }),
                        ],
                    },
                ],
            });
            const blob = await Packer.toBlob(doc);
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `journal-media-${format(new Date(), "yyyy-MM-dd")}.docx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            toast({
                title: "Файл загружен",
                description: "Журнал учета носителей сохранен в формате Word.",
            });
        } catch (e) {
            toast({
                variant: "destructive",
                title: "Ошибка",
                description: e instanceof Error ? e.message : "Не удалось сформировать отчет.",
            });
        } finally {
            setMediaJournalDownloading(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Отчетность по сертификатам</CardTitle>
                <CardDescription>Создавайте и загружайте отчеты о ваших сертификатах.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
                <div className="rounded-lg border p-4">
                    <h3 className="font-semibold mb-2">Отчет об истечении срока действия</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                    Этот отчет содержит список всех сертификатов, срок действия которых истекает в ближайшие 90 дней, а также уже истекших.
                    </p>
                    <Button onClick={handleDownloadExpiryReport}>
                        <Download className="mr-2 h-4 w-4" />
                        Скачать отчет (.csv)
                    </Button>
                </div>
                <div className="rounded-lg border p-4">
                    <h3 className="font-semibold mb-2">Полный аудит-журнал</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                    Этот отчет содержит полный журнал всех операций, выполненных в CertVault.
                    </p>
                    <Button onClick={handleDownloadAuditLog}>
                        <Download className="mr-2 h-4 w-4" />
                        Скачать журнал (.csv)
                    </Button>
                </div>
                <div className="rounded-lg border p-4">
                    <h3 className="font-semibold mb-2">Журнал учета носителей</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                    Выгрузка журнала учета носителей (ARM, серийные номера, пользователи, даты установки и др.) в формате Word.
                    </p>
                    <Button onClick={handleDownloadMediaJournalWord} disabled={mediaJournalDownloading}>
                        {mediaJournalDownloading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <Download className="mr-2 h-4 w-4" />
                        )}
                        Скачать журнал (.docx)
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
