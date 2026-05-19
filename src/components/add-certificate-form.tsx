"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon } from "lucide-react"
import { format } from "date-fns"
import { ru } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { Certificate as PkijsCertificate } from 'pkijs';
import { fromBER } from 'asn1js';
import { useState } from "react"
const MAX_PRIVATE_KEYS = 6;

const formSchema = z.object({
  certificate: z.custom<FileList>()
    .refine((files) => files && files.length === 1, "Загрузите один файл сертификата."),
  privateKeys: z.custom<FileList>()
    .refine((files) => !files || files.length <= MAX_PRIVATE_KEYS, 
      { message: `Можно загрузить не более ${MAX_PRIVATE_KEYS} файлов закрытых ключей.` })
    .optional(),
  validTo: z.date().optional(),
});

interface AddCertificateFormProps {
  onCertificateAdd: (data: { 
    parsedCert: PkijsCertificate; 
    certificateData: string; 
    privateKeys?: Array<{ fileName: string; content: string }>;
  }) => void;
}


export default function AddCertificateForm({ onCertificateAdd }: AddCertificateFormProps) {
    const { toast } = useToast()
    const [parsedCerts, setParsedCerts] = useState<PkijsCertificate[]>([]);
    const [certFilesData, setCertFilesData] = useState<string[]>([]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {},
  })

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (parsedCerts.length === 0 || certFilesData.length === 0 || parsedCerts.length !== certFilesData.length) {
        toast({
            variant: "destructive",
            title: "Ошибка",
            description: "Сертификаты не были обработаны. Пожалуйста, выберите файлы еще раз.",
        });
        return;
    }

    const privateKeysData: Array<{ fileName: string; content: string }> = [];
    if (values.privateKeys && values.privateKeys.length > 0) {
      for (let i = 0; i < values.privateKeys.length; i++) {
        const file = values.privateKeys[i];
        const content = await file.text();
        privateKeysData.push({ fileName: file.name, content });
      }
    }

    await onCertificateAdd({
      parsedCert: parsedCerts[0],
      certificateData: certFilesData[0],
      privateKeys: privateKeysData.length > 0 ? privateKeysData : undefined,
    });

    form.reset();
    setParsedCerts([]);
    setCertFilesData([]);
    form.setValue('validTo', undefined);
    form.setValue('privateKeys', undefined);
  }

  const parseSingleCert = (buffer: ArrayBuffer): { cert: PkijsCertificate; certRawString: string } | null => {
    const pemHeader = "-----BEGIN CERTIFICATE-----";
    const pemFooter = "-----END CERTIFICATE-----";
    const pemString = new TextDecoder().decode(buffer).trim();
    let certRawString = "";
    let bufferForParsing: ArrayBuffer = buffer;

    if (pemString.startsWith(pemHeader)) {
      const base64 = pemString.substring(pemHeader.length, pemString.lastIndexOf(pemFooter)).replace(/\s/g, '');
      certRawString = base64;
      const binaryString = window.atob(base64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
      bufferForParsing = bytes.buffer;
    } else {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
      certRawString = window.btoa(binary);
    }

    const asn1 = fromBER(bufferForParsing);
    if (asn1.offset === -1) return null;
    const certificate = new PkijsCertificate({ schema: asn1.result });
    return { cert: certificate, certRawString };
  };

  const handleCertificateFileChange = async (e: React.ChangeEvent<HTMLInputElement>, field: any) => {
    const files = e.target.files;
    field.onChange(files);

    if (!files || files.length === 0) {
      form.setValue('validTo', undefined);
      setParsedCerts([]);
      setCertFilesData([]);
      return;
    }

    const certs: PkijsCertificate[] = [];
    const data: string[] = [];
    let earliestExpiry: Date | null = null;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const buffer = await file.arrayBuffer();
      const parsed = parseSingleCert(buffer);
      if (!parsed) {
        toast({
          variant: "destructive",
          title: "Ошибка парсинга",
          description: `Файл "${file.name}": неверный формат. Ожидается X.509 PEM или DER.`,
        });
        form.setValue('validTo', undefined);
        setParsedCerts([]);
        setCertFilesData([]);
        return;
      }
      certs.push(parsed.cert);
      data.push(parsed.certRawString);
      const expiry = parsed.cert.notAfter.value;
      if (!earliestExpiry || expiry.getTime() < earliestExpiry.getTime()) earliestExpiry = expiry;
    }

    setParsedCerts(certs);
    setCertFilesData(data);
    if (earliestExpiry) form.setValue('validTo', earliestExpiry, { shouldValidate: true });
  };

  return (
    <Card>
        <CardHeader>
            <CardTitle>Добавить новый сертификат</CardTitle>
            <CardDescription>Заполните форму, чтобы загрузить и добавить сертификат для отслеживания.</CardDescription>
        </CardHeader>
        <CardContent>
            <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <FormField
                  control={form.control}
                  name="certificate"
                  render={({ field }) => (
                      <FormItem>
                          <FormLabel>Файл сертификата</FormLabel>
                          <FormControl>
                              <Input 
                                  type="file"
                                  accept=".pem,.crt,.cer,.der"
                                  ref={field.ref}
                                  name={field.name}
                                  onBlur={field.onBlur}
                                  onChange={(e) => handleCertificateFileChange(e, field)}
                              />
                          </FormControl>
                          <FormDescription>
                            Загрузите файл сертификата (например, .crt, .pem, .der). Название будет сгенерировано автоматически.
                          </FormDescription>
                          <FormMessage />
                      </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="validTo"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Срок действия</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant={"outline"}
                              className={cn(
                                "w-full pl-3 text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                              disabled
                            >
                              {field.value ? (
                                format(field.value, "PPP", { locale: ru })
                              ) : (
                                <span>Определяется автоматически...</span>
                              )}
                              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            disabled
                          />
                        </PopoverContent>
                      </Popover>
                      <FormDescription>
                        Срок действия определяется автоматически из файла сертификата.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="privateKeys"
                  render={({ field: { onChange, onBlur, name, ref } }) => (
                    <FormItem>
                      <FormLabel>Файлы закрытого ключа (необязательно)</FormLabel>
                      <FormControl>
                        <Input 
                          type="file"
                          accept=".pem,.key"
                          multiple
                          ref={ref}
                          name={name}
                          onBlur={onBlur}
                          onChange={(e) => onChange(e.target.files)}
                        />
                      </FormControl>
                      <FormDescription>
                        Можно загрузить до {MAX_PRIVATE_KEYS} файлов закрытых ключей (например, .pem, .key). Ключи будут привязаны к сертификату и сохранены на сервере.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button type="submit">Добавить сертификат</Button>
            </form>
            </Form>
        </CardContent>
    </Card>
  )
}
