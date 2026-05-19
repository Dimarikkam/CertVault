"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { FilterX } from "lucide-react";

type SkziJournalEntry = {
  id: string;
  name: string;
  serialNumbers: string;
  userName: string;
  accountNumber: string;
  recordDate: string;
  receipt: string;
  createdAt: string;
};

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Ошибка загрузки");
  return res.json();
};

const ALL_DEVICES = "__all__";

export default function SkziJournalView() {
  const { data: list, error, isLoading } = useSWR<SkziJournalEntry[]>(
    "/api/skzi-journal",
    fetcher,
    { revalidateOnFocus: true }
  );
  const entries = list ?? [];
  const [deviceFilter, setDeviceFilter] = useState<string>(ALL_DEVICES);
  const [searchQuery, setSearchQuery] = useState("");

  const deviceOptions = useMemo(() => {
    const names = new Set<string>();
    for (const e of entries) {
      const n = (e.name || "").trim();
      if (n && n !== "—") names.add(n);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "ru"));
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/\s+/g, " ");
    return entries.filter((row) => {
      if (deviceFilter !== ALL_DEVICES && row.name !== deviceFilter) return false;
      if (q) {
        const fio = (row.userName || "").toLowerCase();
        const serial = (row.serialNumbers || "").toLowerCase();
        if (!fio.includes(q) && !serial.includes(q)) return false;
      }
      return true;
    });
  }, [entries, deviceFilter, searchQuery]);

  const hasActiveFilters = deviceFilter !== ALL_DEVICES || searchQuery.trim() !== "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Журнал учета</CardTitle>
        <CardDescription>
          Полный перечень по всем регистрациям: одна строка — одно устройство СКЗИ у пользователя с указанным
          лицевым счётом. Таблица формируется автоматически; добавление и изменение — через раздел «Регистрация».
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive">
            Не удалось загрузить данные. Проверьте подключение к базе.
          </p>
        )}
        {!isLoading && !error && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
              <div className="space-y-1.5 min-w-[200px] flex-1 sm:max-w-xs">
                <label className="text-sm font-medium" htmlFor="skzi-journal-device">
                  Устройство
                </label>
                <Select value={deviceFilter} onValueChange={setDeviceFilter}>
                  <SelectTrigger id="skzi-journal-device" className="w-full">
                    <SelectValue placeholder="Все устройства" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_DEVICES}>Все устройства</SelectItem>
                    {deviceOptions.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 min-w-[200px] flex-1 sm:max-w-xs">
                <label className="text-sm font-medium" htmlFor="skzi-journal-search">
                  Поиск по Ф.И.О. или серийному номеру
                </label>
                <Input
                  id="skzi-journal-search"
                  placeholder="Фамилия, ФИО или фрагмент серийного / инв. номера…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoComplete="off"
                />
              </div>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setDeviceFilter(ALL_DEVICES);
                    setSearchQuery("");
                  }}
                >
                  <FilterX className="h-4 w-4 mr-1.5" />
                  Сбросить
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[60px]">№ п/п</TableHead>
                      <TableHead>Наименование СКЗИ</TableHead>
                      <TableHead>Серийные номера СКЗИ</TableHead>
                      <TableHead>Ф.И.О. пользователя СКЗИ</TableHead>
                      <TableHead className="font-mono">Лицевой счёт</TableHead>
                      <TableHead>Дата и расписка в получении</TableHead>
                      <TableHead className="text-right w-[100px]">Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEntries.map((row, index) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-muted-foreground">{index + 1}</TableCell>
                        <TableCell>{row.name}</TableCell>
                        <TableCell>{row.serialNumbers}</TableCell>
                        <TableCell>{row.userName}</TableCell>
                        <TableCell className="font-mono">{row.accountNumber}</TableCell>
                        <TableCell>
                          <span className="text-muted-foreground">
                            {row.recordDate
                              ? format(new Date(row.recordDate), "dd.MM.yyyy", { locale: ru })
                              : "—"}
                          </span>
                          {row.receipt && (
                            <>
                              <span className="mx-1">—</span>
                              <span>{row.receipt}</span>
                            </>
                          )}
                        </TableCell>
                        <TableCell className="text-right w-[100px]">—</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {entries.length === 0 && (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    Нет зарегистрированных устройств СКЗИ. Добавьте регистрацию в разделе «Регистрация».
                  </div>
                )}
                {entries.length > 0 && filteredEntries.length === 0 && (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    По выбранным фильтрам записей нет. Измените устройство или строку поиска (Ф.И.О., серийный номер).
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
