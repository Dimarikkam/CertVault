"use client";

import { useState, useCallback } from "react";
import CertificatesTable from "@/components/certificates-table";
import OperationsLogTable from "@/components/operations-log-table";
import ReportsView from "@/components/reports-view";
import AddCertificateForm from "@/components/add-certificate-form";
import AddUserForm from "@/components/add-user-form";
import DeleteUserForm from "@/components/delete-user-form";
import AddSkziDeviceForm from "@/components/add-skzi-device-form";
import DeleteSkziDeviceForm from "@/components/delete-skzi-device-form";
import RegistrationForm from "@/components/registration-form";
import RegistrationsJournalView from "@/components/registrations-journal-view";
import MediaJournalView from "@/components/media-journal-view";
import SkziJournalView from "@/components/skzi-journal-view";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Shield, ShieldAlert, ShieldX, Activity, AlertTriangle, Download, Loader2 } from "lucide-react";
import type { Certificate, Operation, CertificateStatus } from "@/lib/types";
import { format, formatDistanceToNow } from "date-fns";
import { ru } from "date-fns/locale";
import { Certificate as PkijsCertificate } from "pkijs";
import { Skeleton } from "./ui/skeleton";
import { useToast } from "@/hooks/use-toast";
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

interface CertVaultDashboardProps {
  activeTab: string;
  certificates: Certificate[] | null;
  searchQuery?: string;
  operations: Operation[] | null;
  isLoading: boolean;
  error: Error | null;
  onCertificateAdd: (data: { 
    parsedCert: PkijsCertificate; 
    certificateData: string; 
    privateKeys?: Array<{ fileName: string; content: string }>;
  }) => void;
  onViewCertificate: (cert: Certificate) => void;
  onReplaceRequest: (cert: Certificate) => void;
  onDeleteRequest: (cert: Certificate) => void;
  setActiveTab: (tab: string) => void;
}

export default function CertVaultDashboard({ 
  activeTab, 
  certificates,
  searchQuery = '',
  operations,
  isLoading,
  error,
  onCertificateAdd,
  onViewCertificate,
  onReplaceRequest,
  onDeleteRequest,
  setActiveTab,
}: CertVaultDashboardProps) {

  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState<"all" | CertificateStatus>("all");
  const [certificatesExporting, setCertificatesExporting] = useState(false);

  const handleExportCertificatesWord = useCallback(async () => {
    const list = certificates ?? [];
    if (list.length === 0) {
      toast({
        variant: "destructive",
        title: "Нет данных",
        description: "Нет сертификатов для выгрузки.",
      });
      return;
    }
    setCertificatesExporting(true);
    try {
      const searchLower = searchQuery.trim().toLowerCase();
      toast({ title: "Генерация отчета", description: "Формирование списка сертификатов в Word…" });
      const filtered = list.filter(cert => {
        if (searchLower) {
          const name = (cert.certificateName ?? '').toLowerCase();
          const title = (cert.title ?? '').toLowerCase();
          const org = (cert.organization ?? '').toLowerCase();
          if (!name.includes(searchLower) && !title.includes(searchLower) && !org.includes(searchLower)) return false;
        }
        if (statusFilter !== 'all' && cert.status !== statusFilter) return false;
        return true;
      });
      const rows = [
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: "Имя", bold: true })] })],
            }),
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: "Должность", bold: true })] })],
            }),
          ],
        }),
        ...filtered.map((cert) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(cert.certificateName ?? "")] }),
              new TableCell({ children: [new Paragraph(cert.title ?? "—")] }),
            ],
          })
        ),
      ];
      const doc = new Document({
        sections: [{
          properties: {},
          children: [
            new Paragraph({
              text: "Сертификаты",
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
        }],
      });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `certificates-${format(new Date(), "yyyy-MM-dd")}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: "Файл загружен", description: "Список сертификатов сохранен в формате Word." });
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось сформировать отчет.",
      });
    } finally {
      setCertificatesExporting(false);
    }
  }, [certificates, searchQuery, statusFilter, toast]);

  const expiringSoonCount = certificates?.filter(c => c.status === 'Expiring Soon').length ?? 0;
  const expiredCount = certificates?.filter(c => c.status === 'Expired').length ?? 0;
  const lastOperation = operations?.[0];

  const searchLower = searchQuery.trim().toLowerCase();
  const filteredCertificates = certificates?.filter(cert => {
    if (searchLower) {
      const name = (cert.certificateName ?? '').toLowerCase();
      const title = (cert.title ?? '').toLowerCase();
      const org = (cert.organization ?? '').toLowerCase();
      const matchesSearch = name.includes(searchLower) || title.includes(searchLower) || org.includes(searchLower);
      if (!matchesSearch) return false;
    }
    if (statusFilter === 'all') return true;
    return cert.status === statusFilter;
  }) ?? [];

  const certificatesView = (
    <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Управление сертификатами</CardTitle>
            <CardDescription>Просмотр, мониторинг и управление вашими цифровыми сертификатами.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCertificatesWord}
                disabled={isLoading || !!error || (certificates?.length ?? 0) === 0}
              >
                {certificatesExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-1" />
                )}
                Word
              </Button>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as any)} disabled={isLoading || !!error}>
                  <SelectTrigger className="w-[180px]">
                      <SelectValue placeholder="Фильтр по статусу" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">Все статусы</SelectItem>
                      <SelectItem value="Valid">Действителен</SelectItem>
                      <SelectItem value="Expiring Soon">Скоро истекает</SelectItem>
                      <SelectItem value="Expired">Истек</SelectItem>
                  </SelectContent>
              </Select>
          </div>
        </CardHeader>
        <CardContent>
            {isLoading && (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            )}
            {error && (
              <div className="flex flex-col items-center justify-center h-60 text-center text-destructive bg-destructive/10 rounded-lg">
                <AlertTriangle className="h-12 w-12 mb-4" />
                <h3 className="text-lg font-semibold">Ошибка загрузки данных</h3>
                <p className="text-sm max-w-md">{error.message}</p>
                <p className="text-xs mt-4 text-muted-foreground">Убедитесь, что сервер запущен и база данных настроена правильно.</p>
              </div>
            )}
            {!isLoading && !error && (
              <CertificatesTable 
                  certificates={filteredCertificates} 
                  onViewCertificate={onViewCertificate}
                  onReplaceRequest={onReplaceRequest}
                  onDeleteRequest={onDeleteRequest}
              />
            )}
        </CardContent>
    </Card>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'certificates':
         return certificatesView;
      case 'add-certificate':
        return <AddCertificateForm onCertificateAdd={onCertificateAdd} />;
      case 'operations':
        return (
           <Card>
              <CardHeader>
                  <CardTitle>Журнал операций</CardTitle>
                  <CardDescription>Подробный аудит всех операций, выполненных с сертификатами.</CardDescription>
              </CardHeader>
              <CardContent>
                  <OperationsLogTable operations={operations || []} />
              </CardContent>
          </Card>
        );
      case 'add-user':
        return (
          <div className="space-y-6">
            <AddUserForm />
            <DeleteUserForm />
            <AddSkziDeviceForm />
            <DeleteSkziDeviceForm />
          </div>
        );
      case 'registration':
        return <RegistrationForm />;
      case 'account-journal':
        return <RegistrationsJournalView />;
      case 'carriers-journal':
        return <MediaJournalView />;
      case 'skzi-journal':
        return <SkziJournalView />;
      case 'reports':
        return <ReportsView certificates={certificates || []} operations={operations || []} />;
      case 'settings':
        return (
          <Card>
              <CardHeader>
                  <CardTitle>Настройки</CardTitle>
                  <CardDescription>Управление настройками приложения.</CardDescription>
              </CardHeader>
              <CardContent>
                  <p>Здесь будут настройки.</p>
              </CardContent>
          </Card>
        );
      default:
         return certificatesView;
    }
  };

  return (
    <div className="flex flex-col gap-6">
       <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Всего сертификатов</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-6 w-1/4" /> : <div className="text-2xl font-bold">{certificates?.length ?? 0}</div> }
            <p className="text-xs text-muted-foreground">Активных и отслеживаемых</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Скоро истекает</CardTitle>
            <ShieldAlert className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-6 w-1/4" /> : <div className="text-2xl font-bold">{expiringSoonCount}</div> }
            <p className="text-xs text-muted-foreground">Истекает в ближайшие 30 дней</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Истекшие</CardTitle>
            <ShieldX className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
             {isLoading ? <Skeleton className="h-6 w-1/4" /> : <div className="text-2xl font-bold">{expiredCount}</div> }
            <p className="text-xs text-muted-foreground">Требуют немедленного внимания</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Последняя операция</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-6 w-3/4" /> :
              <>
                <div className="text-2xl font-bold">
                  {lastOperation
                    ? formatDistanceToNow(lastOperation.timestamp, { locale: ru, addSuffix: true }) 
                    : "Нет данных"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {lastOperation ? lastOperation.operation : "Операций не найдено"}
                </p>
              </>
            }
          </CardContent>
        </Card>
      </div>

      <div className="mt-4">
        {renderContent()}
      </div>
    </div>
  );
}
