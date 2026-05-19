"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  deviceName: z.string().min(1, "Укажите наименование устройства СКЗИ."),
});

type FormValues = z.infer<typeof formSchema>;

export default function AddSkziDeviceForm() {
  const { toast } = useToast();
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { deviceName: "" },
  });

  async function onSubmit(values: FormValues) {
    try {
      const res = await fetch("/api/skzi-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceName: values.deviceName.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Ошибка при добавлении устройства.");
      }
      toast({
        title: "Устройство добавлено",
        description: values.deviceName.trim(),
      });
      form.reset();
    } catch (e) {
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: e instanceof Error ? e.message : "Не удалось добавить устройство.",
      });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Добавить устройство СКЗИ</CardTitle>
        <CardDescription>
          Введите наименование устройства СКЗИ для добавления в базу данных.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 max-w-md">
            <FormField
              control={form.control}
              name="deviceName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Устройство СКЗИ</FormLabel>
                  <FormControl>
                    <Input placeholder="Например, Рутокен ЭЦП 2.0" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit">Добавить устройство</Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

