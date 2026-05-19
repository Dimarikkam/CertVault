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

type SkziDevice = { id: string; deviceName: string };

const fetcher = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : []));

export default function DeleteSkziDeviceForm() {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const { data: devicesData, mutate } = useSWR<SkziDevice[]>("/api/skzi-devices", fetcher, { revalidateOnFocus: true });
  const devices = Array.isArray(devicesData) ? devicesData : [];
  const selectedDevice = devices.find((d) => d.id === selectedId);

  async function handleDelete() {
    if (!selectedId.trim()) {
      toast({ variant: "destructive", title: "Ошибка", description: "Выберите устройство." });
      return;
    }
    const name = selectedDevice?.deviceName ?? selectedId;
    if (!confirm(`Удалить устройство СКЗИ «${name}» из системы? Записи регистраций по этому устройству также будут удалены.`)) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/skzi-devices/${selectedId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Ошибка удаления");
      }
      toast({ title: "Устройство удалено", description: name });
      setSelectedId("");
      mutate();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось удалить устройство.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Удалить устройство СКЗИ</CardTitle>
        <CardDescription>
          Выберите устройство СКЗИ для удаления из базы. Записи регистраций по этому устройству также будут удалены.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-end gap-3 max-w-md">
          <div className="flex-1 min-w-[200px] space-y-2">
            <Select value={selectedId} onValueChange={setSelectedId}>
              <SelectTrigger>
                <SelectValue placeholder="Выберите устройство СКЗИ" />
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
        {devices.length === 0 && (
          <p className="text-sm text-muted-foreground mt-2">В базе нет устройств СКЗИ.</p>
        )}
      </CardContent>
    </Card>
  );
}
