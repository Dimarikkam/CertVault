"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { ChevronDown, PlusCircle, Trash2 } from "lucide-react";

type AppUser = {
  id: string;
  firstName: string;
  lastName: string;
  patronymic?: string | null;
  jobTitle?: string | null;
};
type SkziDevice = { id: string; deviceName: string };

type DeviceRow = { deviceId: string; serialNumber: string; inventoryNumber: string };

const emptyRow = (): DeviceRow => ({
  deviceId: "",
  serialNumber: "",
  inventoryNumber: "",
});

function formatUserName(u: AppUser) {
  return [u.lastName, u.firstName, u.patronymic].filter(Boolean).join(" ");
}

export default function RegistrationForm() {
  const { toast } = useToast();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [devices, setDevices] = useState<SkziDevice[]>([]);
  const [userId, setUserId] = useState("");
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const userPickerRef = useRef<HTMLDivElement>(null);
  const [userPopoverWidth, setUserPopoverWidth] = useState<number | undefined>();
  const [rows, setRows] = useState<DeviceRow[]>([emptyRow()]);

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase().replace(/\s+/g, " ");
    if (!q) return users;
    return users.filter((u) => {
      const last = (u.lastName || "").toLowerCase();
      const full = formatUserName(u).toLowerCase();
      return last.includes(q) || full.includes(q);
    });
  }, [users, userSearchQuery]);

  useLayoutEffect(() => {
    if (userPickerOpen && userPickerRef.current) {
      setUserPopoverWidth(Math.round(userPickerRef.current.getBoundingClientRect().width));
    }
  }, [userPickerOpen]);

  const selectedUser = users.find((u) => u.id === userId);

  useEffect(() => {
    Promise.all([
      fetch("/api/app-users").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/skzi-devices").then((r) => (r.ok ? r.json() : [])),
    ]).then(([u, d]) => {
      setUsers(Array.isArray(u) ? u : []);
      setDevices(Array.isArray(d) ? d : []);
    });
  }, []);

  function addRow() {
    setRows((prev) => [...prev, emptyRow()]);
  }

  function removeRow(index: number) {
    setRows((prev) => (prev.length <= 1 ? [emptyRow()] : prev.filter((_, i) => i !== index)));
  }

  function updateRow(index: number, field: keyof DeviceRow, value: string) {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId.trim()) {
      toast({ variant: "destructive", title: "Ошибка", description: "Выберите пользователя." });
      return;
    }
    const valid = rows.filter(
      (r) => r.deviceId.trim() && r.serialNumber.trim()
    );
    if (valid.length === 0) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: "Добавьте хотя бы одно устройство с серийным номером.",
      });
      return;
    }
    const created: string[] = [];
    const uid = userId.trim();
    try {
      for (const row of valid) {
        const res = await fetch("/api/registrations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: uid,
            deviceId: row.deviceId.trim(),
            serialNumber: row.serialNumber.trim(),
            inventoryNumber: row.inventoryNumber?.trim() ?? '',
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || "Ошибка при регистрации.");
        }
        const data = await res.json();
        created.push(data.accountNumber);
      }
      const accountNum = created[0];
      toast({
        title: "Регистрация выполнена",
        description:
          created.length === 1
            ? `Лицевой счёт ${accountNum}: зарегистрировано 1 устройство.`
            : `Лицевой счёт ${accountNum}: зарегистрировано устройств: ${created.length}.`,
      });
      setUserId("");
      setRows([emptyRow()]);
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось зарегистрировать.",
      });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Регистрация</CardTitle>
        <CardDescription>
          Выберите пользователя и одно или несколько устройств СКЗИ. На одного пользователя оформляется один лицевой счёт; все выбранные устройства привязываются к нему.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-6 max-w-2xl">
          <div className="space-y-2">
            <label className="text-sm font-medium">Пользователь</label>
            <div ref={userPickerRef} className="w-full">
              <Popover
                open={userPickerOpen}
                onOpenChange={(open) => {
                  setUserPickerOpen(open);
                  if (!open) setUserSearchQuery("");
                }}
              >
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={userPickerOpen}
                    aria-controls="user-search-listbox"
                    className={cn(
                      "h-10 w-full justify-between border-input bg-background px-3 py-2 font-normal hover:bg-background hover:text-foreground",
                      !selectedUser && "text-muted-foreground"
                    )}
                  >
                    <span className="truncate text-left">
                      {selectedUser ? formatUserName(selectedUser) : "Выберите пользователя из базы"}
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  id="user-search-listbox"
                  align="start"
                  className="p-0"
                  style={userPopoverWidth ? { width: userPopoverWidth } : undefined}
                >
                  <div className="border-b p-2">
                    <Input
                      id="user-search-input"
                      placeholder="Поиск по фамилии или ФИО…"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="h-9"
                      autoComplete="off"
                      onKeyDown={(e) => e.stopPropagation()}
                    />
                  </div>
                  <ScrollArea className="h-[min(280px,40vh)]">
                    <div className="p-1" role="listbox">
                      {filteredUsers.length === 0 ? (
                        <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                          По запросу ничего не найдено
                        </p>
                      ) : (
                        filteredUsers.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            role="option"
                            aria-selected={u.id === userId}
                            className={cn(
                              "flex w-full rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground",
                              u.id === userId && "bg-accent"
                            )}
                            onClick={() => {
                              setUserId(u.id);
                              setUserPickerOpen(false);
                              setUserSearchQuery("");
                            }}
                          >
                            {formatUserName(u)}
                          </button>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Устройства СКЗИ</span>
              <Button type="button" variant="outline" size="sm" onClick={addRow}>
                <PlusCircle className="h-4 w-4 mr-1" />
                Добавить устройство
              </Button>
            </div>
            {rows.map((row, index) => (
              <div
                key={index}
                className="flex flex-wrap items-end gap-3 rounded-lg border p-3 bg-muted/30"
              >
                <div className="flex-1 min-w-[180px] space-y-1">
                  <label className="text-xs text-muted-foreground">Устройство</label>
                  <Select
                    value={row.deviceId}
                    onValueChange={(v) => updateRow(index, "deviceId", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Выберите устройство" />
                    </SelectTrigger>
                    <SelectContent>
                      {devices.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.deviceName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1 min-w-[120px] space-y-1">
                  <label className="text-xs text-muted-foreground">Серийный номер</label>
                  <Input
                    placeholder="Серийный номер"
                    value={row.serialNumber}
                    onChange={(e) => updateRow(index, "serialNumber", e.target.value)}
                  />
                </div>
                <div className="flex-1 min-w-[120px] space-y-1">
                  <label className="text-xs text-muted-foreground">Инвентарный номер</label>
                  <Input
                    placeholder="Инв. номер"
                    value={row.inventoryNumber}
                    onChange={(e) => updateRow(index, "inventoryNumber", e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive hover:text-destructive shrink-0"
                  onClick={() => removeRow(index)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Удалить строку</span>
                </Button>
              </div>
            ))}
          </div>

          <Button type="submit">Зарегистрировать</Button>
        </form>
      </CardContent>
    </Card>
  );
}
