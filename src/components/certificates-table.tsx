"use client";

import { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, FileUp, Trash2, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import type { Certificate } from "@/lib/types";
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';

interface CertificatesTableProps {
  certificates: Certificate[];
  onViewCertificate: (cert: Certificate) => void;
  onReplaceRequest: (cert: Certificate) => void;
  onDeleteRequest: (cert: Certificate) => void;
}


const statusDisplay: { [key in Certificate['status']]: { text: string, variant: "default" | "destructive" | "secondary" | "warning" | "success" } } = {
    'Valid': { text: 'Действителен', variant: 'success' },
    'Expiring Soon': { text: 'Скоро истекает', variant: 'warning' },
    'Expired': { text: 'Истек', variant: 'destructive' },
};


export default function CertificatesTable({ 
  certificates,
  onViewCertificate,
  onReplaceRequest,
  onDeleteRequest,
}: CertificatesTableProps) {
  const [sortColumn, setSortColumn] = useState<'name' | 'title' | 'organization' | 'validTo' | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const sortedCertificates = useMemo(() => {
    if (!sortColumn) return certificates;
    return [...certificates].sort((a, b) => {
      let cmp: number;
      if (sortColumn === 'name') {
        const na = (a.certificateName ?? '').toLowerCase();
        const nb = (b.certificateName ?? '').toLowerCase();
        cmp = na.localeCompare(nb);
      } else if (sortColumn === 'title') {
        const ta = (a.title ?? '').toLowerCase();
        const tb = (b.title ?? '').toLowerCase();
        cmp = ta.localeCompare(tb);
      } else if (sortColumn === 'organization') {
        const oa = (a.organization ?? '').toLowerCase();
        const ob = (b.organization ?? '').toLowerCase();
        cmp = oa.localeCompare(ob);
      } else {
        const da = a.validTo ? new Date(a.validTo).getTime() : 0;
        const db = b.validTo ? new Date(b.validTo).getTime() : 0;
        cmp = da - db;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [certificates, sortColumn, sortDirection]);

  const handleSortClick = (column: 'name' | 'title' | 'organization' | 'validTo') => {
    if (sortColumn === column) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortColumn(null);
        setSortDirection('asc');
      }
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[250px]">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 data-[state=open]:bg-accent"
              onClick={() => handleSortClick('name')}
            >
              Имя
              {sortColumn !== 'name' && <ArrowUpDown className="ml-1 h-4 w-4" />}
              {sortColumn === 'name' && sortDirection === 'asc' && <ArrowUp className="ml-1 h-4 w-4" />}
              {sortColumn === 'name' && sortDirection === 'desc' && <ArrowDown className="ml-1 h-4 w-4" />}
            </Button>
          </TableHead>
          <TableHead>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 data-[state=open]:bg-accent"
              onClick={() => handleSortClick('title')}
            >
              Должность
              {sortColumn !== 'title' && <ArrowUpDown className="ml-1 h-4 w-4" />}
              {sortColumn === 'title' && sortDirection === 'asc' && <ArrowUp className="ml-1 h-4 w-4" />}
              {sortColumn === 'title' && sortDirection === 'desc' && <ArrowDown className="ml-1 h-4 w-4" />}
            </Button>
          </TableHead>
          <TableHead>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 data-[state=open]:bg-accent"
              onClick={() => handleSortClick('organization')}
            >
              Управление
              {sortColumn !== 'organization' && <ArrowUpDown className="ml-1 h-4 w-4" />}
              {sortColumn === 'organization' && sortDirection === 'asc' && <ArrowUp className="ml-1 h-4 w-4" />}
              {sortColumn === 'organization' && sortDirection === 'desc' && <ArrowDown className="ml-1 h-4 w-4" />}
            </Button>
          </TableHead>
          <TableHead>
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 h-8 data-[state=open]:bg-accent"
              onClick={() => handleSortClick('validTo')}
            >
              Истекает
              {sortColumn !== 'validTo' && <ArrowUpDown className="ml-1 h-4 w-4" />}
              {sortColumn === 'validTo' && sortDirection === 'asc' && <ArrowUp className="ml-1 h-4 w-4" />}
              {sortColumn === 'validTo' && sortDirection === 'desc' && <ArrowDown className="ml-1 h-4 w-4" />}
            </Button>
          </TableHead>
          <TableHead>Статус</TableHead>
          <TableHead className="text-right">Действия</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sortedCertificates.map((cert) => (
          <TableRow key={cert.id} className="transition-colors hover:bg-accent/20">
            <TableCell className="font-medium">{cert.certificateName}</TableCell>
            <TableCell className="text-muted-foreground">{cert.title ?? '—'}</TableCell>
            <TableCell className="text-muted-foreground">{cert.organization ?? '—'}</TableCell>
            <TableCell>
                {cert.validTo && format(cert.validTo, 'dd MMM yyyy', { locale: ru })}
                {cert.validTo && <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(cert.validTo, { locale: ru, addSuffix: true })}
                </p>}
            </TableCell>
            <TableCell>
                <Badge variant={statusDisplay[cert.status].variant}>
                    {statusDisplay[cert.status].text}
                </Badge>
            </TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-1">
                <Button variant="ghost" size="icon" onClick={() => onViewCertificate(cert)}>
                  <Eye className="h-4 w-4" />
                  <span className="sr-only">Просмотр</span>
                </Button>
                <Button variant="ghost" size="icon" onClick={() => onReplaceRequest(cert)}>
                  <FileUp className="h-4 w-4" />
                  <span className="sr-only">Заменить файл</span>
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="text-destructive hover:text-destructive focus-visible:ring-destructive" 
                  onClick={() => onDeleteRequest(cert)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Удалить</span>
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
        {sortedCertificates.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="h-24 text-center">
              Нет данных для отображения. Добавьте свой первый сертификат.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
