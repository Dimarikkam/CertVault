import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Operation } from "@/lib/types";
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

export default function OperationsLogTable({ operations }: { operations: Operation[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[200px]">Время</TableHead>
          <TableHead>Пользователь</TableHead>
          <TableHead>Операция</TableHead>
          <TableHead>ID Сертификата</TableHead>
          <TableHead>Детали</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {operations.map((op) => (
          <TableRow key={op.id}>
            <TableCell>{format(op.timestamp, 'dd.MM.yyyy, HH:mm:ss', { locale: ru })}</TableCell>
            <TableCell>{op.user}</TableCell>
            <TableCell className="font-medium">{op.operation}</TableCell>
            <TableCell>{op.certificateId}</TableCell>
            <TableCell className="text-muted-foreground">{op.details}</TableCell>
          </TableRow>
        ))}
        {operations.length === 0 && (
           <TableRow>
            <TableCell colSpan={5} className="h-24 text-center">
              Нет данных для отображения.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
