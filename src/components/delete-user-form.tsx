"use client";

import { useState } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Trash2 } from "lucide-react";

type AppUser = {
  id: string;
  firstName: string;
  lastName: string;
  patronymic?: string | null;
  jobTitle?: string | null;
};

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function DeleteUserForm() {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const { data: usersData, mutate } = useSWR<AppUser[]>("/api/app-users", fetcher, { revalidateOnFocus: true });
  const users = Array.isArray(usersData) ? usersData : [];

  const userLabel = (u: AppUser) =>
    [u.lastName, u.firstName, u.patronymic].filter(Boolean).join(" ");
  const selectedUser = users.find((u) => u.id === selectedId);

  async function handleDelete() {
    if (!selectedId.trim()) {
      toast({ variant: "destructive", title: "Ошибка", description: "Выберите пользователя." });
      return;
    }
    const name = selectedUser ? userLabel(selectedUser) : selectedId;
    if (!confirm(`Удалить пользователя «${name}» из системы? Связанные записи лицевого счёта также будут удалены.`)) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/app-users/${selectedId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Ошибка удаления");
      }
      toast({ title: "Пользователь удалён", description: name });
      setSelectedId("");
      mutate();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось удалить пользователя.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Удалить пользователя</CardTitle>
        <CardDescription>
          Выберите пользователя для удаления из базы. Записи лицевого счёта по этому пользователю также будут удалены.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end gap-3 max-w-md">
          <div className="flex-1 min-w-[200px] space-y-2">
            <Select value={selectedId} onValueChange={setSelectedId}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите пользователя" />
              </SelectTrigger>
              <SelectContent>
                {users.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {userLabel(u)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={!selectedId || deleting}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            {deleting ? "Удаление…" : "Удалить"}
          </Button>
        </div>
        {users.length === 0 && (
          <p className="text-sm text-muted-foreground mt-2">В базе нет пользователей.</p>
        )}
      </CardContent>
    </Card>
  );
}
