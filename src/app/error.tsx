'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application error:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <CardTitle>Произошла ошибка</CardTitle>
          <CardDescription>
            Страница не загрузилась. Попробуйте обновить страницу или вернуться на главную.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error.message && (
            <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
              {error.message}
            </p>
          )}
          <div className="flex gap-2 justify-center">
            <Button onClick={() => reset()}>Попробовать снова</Button>
            <Button variant="outline" onClick={() => (window.location.href = '/')}>
              На главную
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
