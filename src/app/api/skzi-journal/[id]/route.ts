import { NextResponse } from 'next/server';

export async function PATCH() {
  return NextResponse.json(
    {
      message:
        'Изменение записей журнала отключено: данные берутся из регистраций. Отредактируйте регистрацию или снимите устройство с учёта в разделе журнала лицевых счетов.',
    },
    { status: 405 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      message:
        'Удаление из этого журнала недоступно: строка соответствует регистрации устройства. Управляйте записями в журнале лицевых счетов.',
    },
    { status: 405 }
  );
}
