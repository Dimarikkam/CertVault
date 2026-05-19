"use client";

import { useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Certificate as PkijsCertificate } from "pkijs";
import { fromBER } from "asn1js";
import type { Certificate } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

function parseCert(buffer: ArrayBuffer): { cert: PkijsCertificate; certRawString: string } | null {
  const pemHeader = "-----BEGIN CERTIFICATE-----";
  const pemFooter = "-----END CERTIFICATE-----";
  const pemString = new TextDecoder().decode(buffer).trim();
  let certRawString = "";
  let bufferForParsing: ArrayBuffer = buffer;

  if (pemString.startsWith(pemHeader)) {
    const base64 = pemString
      .substring(pemHeader.length, pemString.lastIndexOf(pemFooter))
      .replace(/\s/g, "");
    certRawString = base64;
    const binaryString = window.atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
    bufferForParsing = bytes.buffer;
  } else {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
    certRawString = window.btoa(binary);
  }

  const asn1 = fromBER(bufferForParsing);
  if (asn1.offset === -1) return null;
  const certificate = new PkijsCertificate({ schema: asn1.result });
  return { cert: certificate, certRawString };
}

interface ReplaceCertificateDialogProps {
  cert: Certificate | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function ReplaceCertificateDialog({
  cert,
  open,
  onOpenChange,
  onSuccess,
}: ReplaceCertificateDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !cert) return;

    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseCert(buffer);
      if (!parsed) {
        toast({
          variant: "destructive",
          title: "Ошибка",
          description: "Неверный формат сертификата. Ожидается X.509 PEM или DER.",
        });
        setLoading(false);
        return;
      }

      const subjectCommonName = parsed.cert.subject.typesAndValues.find(
        (tv) => tv.type === "2.5.4.3"
      )?.value.valueBlock.value;
      const issuerCommonName = parsed.cert.issuer.typesAndValues.find(
        (tv) => tv.type === "2.5.4.3"
      )?.value.valueBlock.value;
      const issuerName =
        parsed.cert.issuer.typesAndValues.find((tv) => tv.type === "2.5.4.10")?.value.valueBlock
          .value || issuerCommonName || "Unknown Issuer";

      const certificateName =
        subjectCommonName ||
        `Сертификат от ${issuerCommonName || "неизвестного издателя"}`;

      const title = parsed.cert.subject.typesAndValues.find(
        (tv) => tv.type === "2.5.4.12"
      )?.value.valueBlock.value as string | undefined;

      const organization = parsed.cert.subject.typesAndValues.find(
        (tv) => tv.type === "2.5.4.10"
      )?.value.valueBlock.value as string | undefined;

      const res = await fetch(`/api/certificates/${cert.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificateData: parsed.certRawString,
          certificateName,
          issuer: issuerName,
          validFrom: parsed.cert.notBefore.value,
          validTo: parsed.cert.notAfter.value,
          title: title ?? null,
          organization: organization ?? null,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || "Не удалось обновить сертификат.");
      }

      const opRes = await fetch("/api/operations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "local-user-123",
          timestamp: new Date(),
          user: "Администратор",
          operation: "Заменён файл сертификата",
          certificateId: cert.id,
          details: `Сертификат "${certificateName}" обновлён новым файлом.`,
        }),
      });

      if (!opRes.ok) {
        // Non-fatal
      }

      toast({
        title: "Сертификат заменён",
        description: `Файл сертификата "${cert.certificateName}" успешно обновлён.`,
      });
      onSuccess();
      onOpenChange(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error(err);
      toast({
        variant: "destructive",
        title: "Ошибка",
        description: err instanceof Error ? err.message : "Не удалось заменить сертификат.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Заменить файл сертификата</DialogTitle>
          <DialogDescription>
            Выберите новый файл сертификата (.crt, .pem, .der) для сертификата &quot;
            {cert?.certificateName}&quot;.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <Input
            ref={fileInputRef}
            type="file"
            accept=".pem,.crt,.cer,.der"
            onChange={handleFileChange}
            disabled={loading}
          />
          {loading && <p className="mt-2 text-sm text-muted-foreground">Обработка...</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Отмена
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
