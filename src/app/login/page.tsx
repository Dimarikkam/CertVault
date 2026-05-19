'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Lock, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      toast({
        variant: 'destructive',
        title: 'Ошибка',
        description: 'Введите логин и пароль.',
      });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/ldap-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        localStorage.setItem('isAuthenticated', 'true');
        localStorage.setItem('userDisplayName', data.displayName || data.user || username);
        toast({
          title: 'Вход выполнен',
          description: `Добро пожаловать, ${data.user || username}!`,
        });
        router.push('/');
      } else {
        const msg = data.message || 'Неверный логин или пароль.';
        toast({
          variant: 'destructive',
          title: 'Ошибка входа',
          description: msg,
        });
      }
    } catch {
      toast({
        variant: 'destructive',
        title: 'Ошибка входа',
        description: 'Не удалось подключиться к серверу.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      handleLogin();
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4" style={{ minHeight: '100vh', backgroundColor: '#E6EDFF' }}>
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Lock className="h-8 w-8" />
            </div>
          <CardTitle>Вход в CertVault</CardTitle>
          <CardDescription>Вход через LDAP по домену. Используйте логин домена (например, user или user@domain.ru)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Логин (домен)</Label>
              <Input
                id="username"
                type="text"
                placeholder="user или user@domain.ru"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={handleKeyDown}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Пароль</Label>
              <Input
                id="password"
                type="password"
                placeholder="Пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                required
              />
            </div>
          </div>
          <Button onClick={handleLogin} className="mt-6 w-full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Проверка...
              </>
            ) : (
              'Войти'
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
