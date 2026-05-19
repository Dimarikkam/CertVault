"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import { format } from "date-fns";
import { Download, FileText, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  buildSkziConclusionDocxBlob,
  downloadSkziConclusionDocx,
} from "@/lib/skzi-conclusion-docx";
import {
  buildPersonalAccountDocxBlob,
  downloadPersonalAccountDocx,
} from "@/lib/personal-account-docx";

type RegistrationRow = {
  id: string;
  accountNumber: string;
  userName: string;
  userJobTitle?: string | null;
  deviceName: string;
  serialNumber: string;
  inventoryNumber: string;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Ошибка загрузки");
  return res.json();
};

type AccountGroup = {
  key: string;
  userName: string;
  userJobTitle: string | null;
  accountNumber: string;
  devices: RegistrationRow[];
};

export default function RegistrationsJournalView() {
  const { toast } = useToast();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState<{
    key: string;
    kind: "conclusion" | "account";
  } | null>(null);
  const { data: list, error, isLoading } = useSWR<RegistrationRow[]>(
    "/api/registrations",
    fetcher,
    { revalidateOnFocus: true }
  );

  const usersWithAccounts = useMemo((): AccountGroup[] => {
    const arr = list ?? [];
    const byAccount = new Map<string, RegistrationRow[]>();
    for (const r of arr) {
      const key = `${r.accountNumber}|${r.userName}`;
      if (!byAccount.has(key)) byAccount.set(key, []);
      byAccount.get(key)!.push(r);
    }
    return Array.from(byAccount.entries())
      .map(([key, devices]) => ({
        key,
        userName: devices[0].userName,
        userJobTitle: devices[0].userJobTitle ?? null,
        accountNumber: devices[0].accountNumber,
        devices,
      }))
      .sort((a, b) => (a.userName || "").localeCompare(b.userName || "", "ru"));
  }, [list]);

  async function handleDownloadConclusion(group: AccountGroup) {
    setDownloadBusy({ key: group.key, kind: "conclusion" });
    try {
      const jobTitle = group.userJobTitle?.trim() || "—";
      const deviceNameSet = new Set<string>();
      for (const d of group.devices) {
        if (d.deviceName?.trim()) deviceNameSet.add(d.deviceName.trim());
      }
      const deviceNamesStr = Array.from(deviceNameSet).join(", ") || "________________";
      const blob = await buildSkziConclusionDocxBlob({
        fullName: group.userName,
        jobTitle,
        deviceNames: deviceNamesStr,
      });
      const safeAcc = group.accountNumber.replace(/[^\w.-]+/g, "_");
      downloadSkziConclusionDocx(
        blob,
        `zaklyuchenie-skzi-${safeAcc}-${format(new Date(), "yyyy-MM-dd-HHmm")}`
      );
      toast({
        title: "Документ скачан",
        description: "Файл «Заключение» (.docx) сформирован по данным лицевого счёта.",
      });
    } catch (e) {
      console.error("Skzi conclusion docx:", e);
      toast({
        variant: "destructive",
        title: "Ошибка",
        description:
          e instanceof Error ? e.message : "Не удалось сформировать документ «Заключение».",
      });
    } finally {
      setDownloadBusy(null);
    }
  }

  async function handleDownloadPersonalAccount(group: AccountGroup) {
    setDownloadBusy({ key: group.key, kind: "account" });
    try {
      const jobTitle = group.userJobTitle?.trim() || "—";
      const blob = await buildPersonalAccountDocxBlob({
        fullName: group.userName,
        jobTitle,
        accountNumber: group.accountNumber,
        rows: group.devices.map((d) => ({
          deviceName: d.deviceName || "—",
          serialNumber: d.serialNumber || "—",
          inventoryNumber: d.inventoryNumber?.trim() || "—",
        })),
      });
      const safeAcc = group.accountNumber.replace(/[^\w.-]+/g, "_");
      downloadPersonalAccountDocx(
        blob,
        `licevoy-schet-${safeAcc}-${format(new Date(), "yyyy-MM-dd-HHmm")}`
      );
      toast({
        title: "Документ скачан",
        description: "Лицевой счёт пользователя СКЗИ (.docx), альбомная ориентация.",
      });
    } catch (e) {
      console.error("Personal account docx:", e);
      toast({
        variant: "destructive",
        title: "Ошибка",
        description:
          e instanceof Error ? e.message : "Не удалось сформировать лицевой счёт в Word.",
      });
    } finally {
      setDownloadBusy(null);
    }
  }

  const selected = useMemo(() => {
    if (!selectedKey) return null;
    return usersWithAccounts.find((u) => u.key === selectedKey) ?? null;
  }, [selectedKey, usersWithAccounts]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Журнал лицевого счёта</CardTitle>
        <CardDescription>
          Список пользователей с зарегистрированным лицевым счётом. Нажмите на ФИО, чтобы посмотреть устройства.
          «Лицевой счёт» — бланк в альбомной ориентации, таблица из 8 столбцов по образцу; в графе «Ответственный исполнитель» — Тимко Евгений Юрьевич.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive">
            Не удалось загрузить данные. Проверьте подключение к базе.
          </p>
        )}
        {!isLoading && !error && (
          <div className="space-y-4">
            {usersWithAccounts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Нет пользователей с зарегистрированным лицевым счётом.
              </p>
            ) : (
              <ul className="space-y-2">
                {usersWithAccounts.map((group) => (
                  <li
                    key={group.key}
                    className="rounded-lg border bg-card p-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setSelectedKey(group.key)}
                        className="text-left font-medium text-foreground hover:underline focus:outline-none focus:ring-2 focus:ring-ring rounded"
                      >
                        {group.userName}
                      </button>
                      {group.userJobTitle && (
                        <p className="text-sm text-muted-foreground mt-0.5">
                          Должность: {group.userJobTitle}
                        </p>
                      )}
                      <p className="text-sm text-muted-foreground mt-0.5">
                        Лицевой счёт: <span className="font-mono">{group.accountNumber}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0 self-start sm:self-center sm:justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={downloadBusy?.key === group.key}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDownloadConclusion(group);
                        }}
                      >
                        {downloadBusy?.key === group.key && downloadBusy?.kind === "conclusion" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Download className="h-4 w-4" />
                        )}
                        <span className="ml-2">Заключение</span>
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={downloadBusy?.key === group.key}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDownloadPersonalAccount(group);
                        }}
                      >
                        {downloadBusy?.key === group.key && downloadBusy?.kind === "account" ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                        <span className="ml-2">Лицевой счёт</span>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
                      </div>
        )}
      </CardContent>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelectedKey(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">Лицевой счёт</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Пользователь</p>
                <p className="font-medium">{selected.userName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Должность</p>
                <p className="font-medium">{selected.userJobTitle ?? "—"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Лицевой счёт</p>
                <p className="font-mono font-medium">{selected.accountNumber}</p>
              </div>
              <div>
                <p className="text-muted-foreground mb-2">Устройства</p>
                <ul className="space-y-2">
                  {selected.devices.map((d) => (
                    <li key={d.id} className="rounded border bg-muted/30 px-3 py-2">
                      <p className="font-medium">{d.deviceName}</p>
                      <p className="text-muted-foreground text-xs mt-0.5">
                        Серийный номер: {d.serialNumber}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        Инвентарный номер: {d.inventoryNumber}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
