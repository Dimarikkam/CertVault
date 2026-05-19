"use client";

import { useState, useMemo } from "react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { Pencil, PlusCircle, Search, Trash2, X, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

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

const fetcher = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Ошибка загрузки");
  return res.json();
};

const emptyForm = () => ({
  arm: "",
  serialNumber: "",
  modelCapacity: "",
  userName: "",
  sealNumber: "",
  recordDate: new Date().toISOString().slice(0, 10),
  inventoryNumber: "",
  positionDepartment: "",
  room: "",
});

function matchSearch(row: MediaJournalEntry, q: string): boolean {
  if (!q.trim()) return true;
  const s = q.trim().toLowerCase();
  const fields = [
    row.serialNumber ?? "",
    row.modelCapacity ?? "",
    row.userName ?? "",
    row.positionDepartment ?? "",
    row.arm ?? "",
    row.inventoryNumber ?? "",
    row.room ?? "",
    row.sealNumber ?? "",
    row.recordDate ?? "",
  ].map((v) => String(v).toLowerCase());
  return fields.some((f) => f.includes(s));
}

export default function MediaJournalView() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [sortColumn, setSortColumn] = useState<"modelCapacity" | "positionDepartment" | "arm" | "room" | "recordDate" | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const { data: list, error, isLoading, mutate } = useSWR<MediaJournalEntry[]>(
    "/api/media-journal",
    fetcher,
    { revalidateOnFocus: true }
  );
  const entries = useMemo(() => {
    const arr = list ?? [];
    const filtered = search.trim() ? arr.filter((r) => matchSearch(r, search)) : arr;
    if (!sortColumn) return filtered;
    return [...filtered].sort((a, b) => {
      if (sortColumn === "recordDate") {
        const dA = a.recordDate ? new Date(a.recordDate).getTime() : 0;
        const dB = b.recordDate ? new Date(b.recordDate).getTime() : 0;
        const cmp = dA - dB;
        return sortDirection === "asc" ? cmp : -cmp;
      }
      const getVal = (row: MediaJournalEntry) => {
        const v = row[sortColumn];
        return (v ?? "").toString().toLowerCase();
      };
      const cmp = getVal(a).localeCompare(getVal(b));
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [list, search, sortColumn, sortDirection]);

  const handleSortClick = (column: "modelCapacity" | "positionDepartment" | "arm" | "room" | "recordDate") => {
    if (sortColumn === column) {
      if (sortDirection === "asc") setSortDirection("desc");
      else {
        setSortColumn(null);
        setSortDirection("asc");
      }
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  function openDialog() {
    setEditingId(null);
    setForm(emptyForm());
    setDialogOpen(true);
  }

  function openEditDialog(row: MediaJournalEntry) {
    setEditingId(row.id);
    setForm({
      arm: row.arm ?? "",
      serialNumber: row.serialNumber ?? "",
      modelCapacity: row.modelCapacity ?? "",
      userName: row.userName ?? "",
      sealNumber: row.sealNumber ?? "",
      recordDate: row.recordDate ? row.recordDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
      inventoryNumber: row.inventoryNumber ?? "",
      positionDepartment: row.positionDepartment ?? "",
      room: row.room ?? "",
    });
    setDialogOpen(true);
  }

  function updateField(field: keyof ReturnType<typeof emptyForm>, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleDelete(id: string) {
    if (!confirm("Удалить эту запись из журнала?")) return;
    try {
      const res = await fetch(`/api/media-journal/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Ошибка удаления");
      }
      toast({ title: "Запись удалена" });
      mutate();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось удалить запись.",
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      arm: form.arm,
      serialNumber: form.serialNumber,
      modelCapacity: form.modelCapacity,
      userName: form.userName,
      sealNumber: form.sealNumber,
      recordDate: form.recordDate,
      inventoryNumber: form.inventoryNumber,
      positionDepartment: form.positionDepartment,
      room: form.room,
    };
    try {
      if (editingId) {
        const res = await fetch(`/api/media-journal/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || "Ошибка при сохранении.");
        }
        toast({ title: "Запись изменена", description: "Данные обновлены в журнале." });
      } else {
        const res = await fetch("/api/media-journal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || "Ошибка при добавлении.");
        }
        toast({ title: "Запись добавлена", description: "Журнал учета носителей обновлён." });
      }
      setDialogOpen(false);
      mutate();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось сохранить запись.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Журнал учета носителей</CardTitle>
        <CardDescription>
          Учёт носителей информации (токены, ключевые носители и т.п.). Данные сохраняются в базу.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isLoading && !error && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Поиск по таблице..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-9"
              />
              {search && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-1/2 -translate-y-1/2 h-8 w-8"
                  onClick={() => setSearch("")}
                  aria-label="Очистить поиск"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            <Button onClick={openDialog} variant="default" size="sm">
              <PlusCircle className="h-4 w-4 mr-2" />
              Добавить запись
            </Button>
            {search && (
              <span className="text-sm text-muted-foreground">
                Найдено: {entries.length}
              </span>
            )}
          </div>
        )}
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
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">№</TableHead>
                  <TableHead>Серийный номер</TableHead>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-7 text-xs font-normal"
                      onClick={() => handleSortClick("modelCapacity")}
                    >
                      Тип (модели) ёмкость
                      {sortColumn !== "modelCapacity" && <ArrowUpDown className="ml-1 h-4 w-4 opacity-60" />}
                      {sortColumn === "modelCapacity" && sortDirection === "asc" && <ArrowUp className="ml-1 h-4 w-4" />}
                      {sortColumn === "modelCapacity" && sortDirection === "desc" && <ArrowDown className="ml-1 h-4 w-4" />}
                    </Button>
                  </TableHead>
                  <TableHead>Пользователь</TableHead>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-7 text-xs font-normal"
                      onClick={() => handleSortClick("positionDepartment")}
                    >
                      Должность / отдел
                      {sortColumn !== "positionDepartment" && <ArrowUpDown className="ml-1 h-4 w-4 opacity-60" />}
                      {sortColumn === "positionDepartment" && sortDirection === "asc" && <ArrowUp className="ml-1 h-4 w-4" />}
                      {sortColumn === "positionDepartment" && sortDirection === "desc" && <ArrowDown className="ml-1 h-4 w-4" />}
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-7 text-xs font-normal"
                      onClick={() => handleSortClick("recordDate")}
                    >
                      Дата установки
                      {sortColumn !== "recordDate" && <ArrowUpDown className="ml-1 h-4 w-4 opacity-60" />}
                      {sortColumn === "recordDate" && sortDirection === "asc" && <ArrowUp className="ml-1 h-4 w-4" />}
                      {sortColumn === "recordDate" && sortDirection === "desc" && <ArrowDown className="ml-1 h-4 w-4" />}
                    </Button>
                  </TableHead>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-7 text-xs font-normal"
                      onClick={() => handleSortClick("arm")}
                    >
                      ARM №
                      {sortColumn !== "arm" && <ArrowUpDown className="ml-1 h-4 w-4 opacity-60" />}
                      {sortColumn === "arm" && sortDirection === "asc" && <ArrowUp className="ml-1 h-4 w-4" />}
                      {sortColumn === "arm" && sortDirection === "desc" && <ArrowDown className="ml-1 h-4 w-4" />}
                    </Button>
                  </TableHead>
                  <TableHead>Инвентарный номер</TableHead>
                  <TableHead>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2 h-7 text-xs font-normal"
                      onClick={() => handleSortClick("room")}
                    >
                      Адрес
                      {sortColumn !== "room" && <ArrowUpDown className="ml-1 h-4 w-4 opacity-60" />}
                      {sortColumn === "room" && sortDirection === "asc" && <ArrowUp className="ml-1 h-4 w-4" />}
                      {sortColumn === "room" && sortDirection === "desc" && <ArrowDown className="ml-1 h-4 w-4" />}
                    </Button>
                  </TableHead>
                  <TableHead>Пломбы</TableHead>
                  <TableHead className="text-right w-[100px]">Действия</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((row, index) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-muted-foreground">{index + 1}</TableCell>
                    <TableCell>{row.serialNumber}</TableCell>
                    <TableCell>{row.modelCapacity}</TableCell>
                    <TableCell>{row.userName}</TableCell>
                    <TableCell>{row.positionDepartment ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {row.recordDate
                        ? format(new Date(row.recordDate), "dd.MM.yyyy", { locale: ru })
                        : "—"}
                    </TableCell>
                    <TableCell>{row.arm}</TableCell>
                    <TableCell>{row.inventoryNumber ?? "—"}</TableCell>
                    <TableCell>{row.room ?? "—"}</TableCell>
                    <TableCell>{row.sealNumber}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(row)}
                          aria-label="Изменить"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive focus-visible:ring-destructive"
                          onClick={() => handleDelete(row.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Удалить</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {entries.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                {search.trim()
                  ? "По запросу ничего не найдено. Измените поиск или очистите поле."
                  : "Нет записей. Нажмите «Добавить запись», чтобы внести данные."}
              </div>
            )}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Изменить запись" : "Добавить запись в журнал носителей"}
            </DialogTitle>
            <DialogDescription>
              {editingId
                ? "Измените поля и нажмите «Сохранить» — изменения будут записаны в базу."
                : "Заполните поля и нажмите «Сохранить» — запись будет сохранена в базу данных."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="media-serial">Серийный номер</Label>
              <Input
                id="media-serial"
                value={form.serialNumber}
                onChange={(e) => updateField("serialNumber", e.target.value)}
                placeholder="Серийный номер"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-model">Тип (модели) ёмкость</Label>
              <Input
                id="media-model"
                value={form.modelCapacity}
                onChange={(e) => updateField("modelCapacity", e.target.value)}
                placeholder="Тип модели или ёмкость"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-user">Пользователь</Label>
              <Input
                id="media-user"
                value={form.userName}
                onChange={(e) => updateField("userName", e.target.value)}
                placeholder="ФИО пользователя"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-position">Должность / отдел</Label>
              <Input
                id="media-position"
                value={form.positionDepartment}
                onChange={(e) => updateField("positionDepartment", e.target.value)}
                placeholder="Должность или отдел"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-date">Дата установки</Label>
              <Input
                id="media-date"
                type="date"
                value={form.recordDate}
                onChange={(e) => updateField("recordDate", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-arm">ARM №</Label>
              <Input
                id="media-arm"
                value={form.arm}
                onChange={(e) => updateField("arm", e.target.value)}
                placeholder="ARM №"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-inventory">Инвентарный номер</Label>
              <Input
                id="media-inventory"
                value={form.inventoryNumber}
                onChange={(e) => updateField("inventoryNumber", e.target.value)}
                placeholder="Инвентарный номер"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-room">Адрес</Label>
              <Input
                id="media-room"
                value={form.room}
                onChange={(e) => updateField("room", e.target.value)}
                placeholder="Адрес"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="media-seal">Пломбы</Label>
              <Input
                id="media-seal"
                value={form.sealNumber}
                onChange={(e) => updateField("sealNumber", e.target.value)}
                placeholder="Номер пломбы"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Отмена
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Сохранение…" : "Сохранить"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
