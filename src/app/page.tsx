'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarInset,
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  FileText,
  Shield,
  FileClock,
  Settings,
  LogOut,
  ChevronDown,
  Bell,
  Search,
  Lock,
  PlusCircle,
  Download,
  UserPlus,
  ClipboardList,
  BookOpen,
  HardDrive,
  Cpu,
} from 'lucide-react';
import CertVaultDashboard from '@/components/dashboard';
import ReplaceCertificateDialog from '@/components/replace-certificate-dialog';
import { placeholderImages } from '@/lib/placeholder-images';
import { Input } from '@/components/ui/input';
import LoadingAnimation from '@/components/loading-animation';
import { useToast } from '@/hooks/use-toast';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Certificate, Operation, CertificateStatus } from '@/lib/types';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Certificate as PkijsCertificate } from 'pkijs';
import { fromBER } from 'asn1js';

const fetcher = async (url: string) => {
    const res = await fetch(url);
    if (!res.ok) {
        const errorInfo = await res.json().catch(() => ({ message: res.statusText }));
        const error = new Error(errorInfo.message || 'Произошла ошибка при загрузке данных.');
        console.error(errorInfo.message);
        throw error;
    }
    return res.json();
};


const statusDisplay: {
  [key in Certificate['status']]: {
    text: string;
    variant: 'default' | 'destructive' | 'secondary' | 'warning';
  };
} = {
  Valid: { text: 'Действителен', variant: 'secondary' },
  'Expiring Soon': { text: 'Скоро истекает', variant: 'warning' },
  Expired: { text: 'Истек', variant: 'destructive' },
};

function getSerialNumberFromCertData(certificateData: string): string | null {
  try {
    const base64 = certificateData.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const asn1 = fromBER(bytes.buffer);
    if (asn1.offset === -1) return null;
    const cert = new PkijsCertificate({ schema: asn1.result });
    const sn = cert.serialNumber;
    if (!sn?.valueBlock?.valueHex) return null;
    const hex = sn.valueBlock.valueHex;
    const arr = hex instanceof ArrayBuffer ? new Uint8Array(hex) : hex;
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  } catch {
    return null;
  }
}

const mockUser = {
  uid: 'local-user-123',
  isAnonymous: false,
  displayName: 'Администратор',
  email: 'admin@certvault.com',
};


export default function Home() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userDisplayName, setUserDisplayName] = useState('Администратор');
  const [showLoader, setShowLoader] = useState(true);
  const userAvatar = placeholderImages.find((img) => img.id === 'user-avatar');
  const [activeTab, setActiveTab] = useState('certificates');
  const { toast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [isCertificatesGroupOpen, setIsCertificatesGroupOpen] = useState(true);
  const [isJournalGroupOpen, setIsJournalGroupOpen] = useState(true);
  const [isSettingsGroupOpen, setIsSettingsGroupOpen] = useState(true);
  const [certToView, setCertToView] = useState<Certificate | null>(null);
  const [certToDelete, setCertToDelete] = useState<Certificate | null>(null);
  const [deleteConfirmChecked, setDeleteConfirmChecked] = useState(false);
  const [certToReplace, setCertToReplace] = useState<Certificate | null>(null);
  const [notifiedCertIds, setNotifiedCertIds] = useState<Set<string>>(new Set());

  // --- Auth Check (only after mount to avoid hydration issues and missing localStorage) ---
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    try {
      const authStatus = typeof window !== 'undefined' ? localStorage.getItem('isAuthenticated') : null;
      if (authStatus !== 'true') {
        router.replace('/login');
      } else {
        setIsAuthenticated(true);
        const name = localStorage.getItem('userDisplayName');
        if (name) setUserDisplayName(name);
      }
    } catch {
      router.replace('/login');
    }
  }, [mounted, router]);

  // Скрыть экран загрузки не позже чем через 3.5 с (на случай если animationend не сработает)
  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => setShowLoader(false), 3500);
    return () => clearTimeout(t);
  }, [isAuthenticated]);

  // --- Data Fetching with SWR ---
  const { data: rawCertificates, error: certificatesError, mutate: mutateCertificates } = useSWR<any[]>(isAuthenticated ? '/api/certificates' : null, fetcher);
  const { data: rawOperations, error: operationsError, mutate: mutateOperations } = useSWR<any[]>(isAuthenticated ? '/api/operations' : null, fetcher);

  const certificates = useMemo(() => {
    return rawCertificates?.map(cert => ({
        ...cert,
        validFrom: new Date(cert.validFrom),
        validTo: new Date(cert.validTo),
    })) as Certificate[] | undefined;
  }, [rawCertificates]);

  const operations = useMemo(() => {
    return rawOperations?.map(op => ({
        ...op,
        timestamp: new Date(op.timestamp),
    })) as Operation[] | undefined;
  }, [rawOperations]);
  // --- End Data Fetching ---

  const expiringCertsCount = certificates?.filter(c => c.status === 'Expiring Soon' || c.status === 'Expired').length ?? 0;

  useEffect(() => {
    if (certificates) {
      const newNotifiedIds = new Set(notifiedCertIds);
      let newNotifications = false;
  
      certificates.forEach(cert => {
        if ((cert.status === 'Expiring Soon' || cert.status === 'Expired') && !notifiedCertIds.has(cert.id)) {
          toast({
            variant: cert.status === 'Expired' ? 'destructive' : 'default',
            title: `Внимание: Сертификат ${cert.status === 'Expired' ? 'истек' : 'скоро истекает'}`,
            description: `Сертификат "${cert.certificateName}" ${cert.status === 'Expired' ? 'истек' : 'истекает'} ${formatDistanceToNow(new Date(cert.validTo), { locale: ru, addSuffix: true })}.`,
          });
          newNotifiedIds.add(cert.id);
          newNotifications = true;
        }
      });
  
      if (newNotifications) {
        setNotifiedCertIds(newNotifiedIds);
      }
    }
  }, [certificates, toast, notifiedCertIds]);


  const handleAddCertificate = useCallback(
    async (data: {
      parsedCert: PkijsCertificate;
      certificateData: string;
      privateKeys?: Array<{ fileName: string; content: string }>;
    }) => {

      const { parsedCert, certificateData, privateKeys } = data;

      const subjectCommonName = parsedCert.subject.typesAndValues.find(
        (tv) => tv.type === '2.5.4.3'
      )?.value.valueBlock.value; 
      const issuerCommonName = parsedCert.issuer.typesAndValues.find(
        (tv) => tv.type === '2.5.4.3'
      )?.value.valueBlock.value; 

      const certificateName =
        subjectCommonName ||
        `Сертификат от ${
          issuerCommonName || 'неизвестного издателя'
        }`;

      const issuerName =
        parsedCert.issuer.typesAndValues.find(
          (tv) => tv.type === '2.5.4.10'
        )?.value.valueBlock.value || 
        issuerCommonName ||
        'Unknown Issuer';

      const title = parsedCert.subject.typesAndValues.find(
        (tv) => tv.type === '2.5.4.12'
      )?.value.valueBlock.value as string | undefined;

      const organization = parsedCert.subject.typesAndValues.find(
        (tv) => tv.type === '2.5.4.10'
      )?.value.valueBlock.value as string | undefined;

      const validToDate = parsedCert.notAfter.value;

      const apiPayload = {
        userId: mockUser.uid,
        certificateName: certificateName,
        issuer: issuerName,
        validFrom: parsedCert.notBefore.value,
        validTo: validToDate,
        type: 'TLS', 
        certificateData: certificateData,
        title: title ?? null,
        organization: organization ?? null,
      };
      
      try {
        const certResponse = await fetch('/api/certificates', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(apiPayload)
        });

        if (!certResponse.ok) {
            const errorBody = await certResponse.json().catch(() => null);
            const msg = errorBody?.message || 'Failed to add certificate.';
            if (certResponse.status === 409) {
              toast({
                variant: 'destructive',
                title: 'Дубликат',
                description: msg,
              });
              return;
            }
            throw new Error(msg);
        }

        const addedCert: Certificate = await certResponse.json();

        if (privateKeys && privateKeys.length > 0) {
          const keysResponse = await fetch(`/api/certificates/${addedCert.id}/private-keys`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ keys: privateKeys }),
          });
          if (!keysResponse.ok) {
            const errorBody = await keysResponse.json().catch(() => null);
            throw new Error(errorBody?.message || 'Не удалось сохранить закрытые ключи.');
          }
        }

        const operationPayload = {
            userId: mockUser.uid,
            timestamp: new Date(),
            user: userDisplayName || 'Анонимный пользователь',
            operation: 'Добавлен сертификат',
            certificateId: addedCert.id,
            details: `Сертификат "${addedCert.certificateName}" добавлен.`,
        };
        
        const opResponse = await fetch('/api/operations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(operationPayload)
        });

        if (!opResponse.ok) {
            const errorBody = await opResponse.json().catch(() => null);
            throw new Error(errorBody?.message || 'Failed to log operation.');
        }

        mutateCertificates();
        mutateOperations();

        toast({
            title: 'Сертификат добавлен',
            description: `Сертификат "${addedCert.certificateName}" был успешно добавлен.`,
        });
        setActiveTab('certificates');

      } catch (error) {
        console.error(error);
        const errorMessage = error instanceof Error ? error.message : 'Не удалось добавить сертификат.';
        toast({
            variant: "destructive",
            title: 'Ошибка',
            description: errorMessage
        });
      }
    },
    [toast, mutateCertificates, mutateOperations, setActiveTab, userDisplayName]
  );

  const handleLogout = useCallback(() => {
    localStorage.removeItem('isAuthenticated');
    toast({
      title: 'Выход',
      description: 'Вы успешно вышли из системы.',
    });
    router.replace('/login');
  }, [toast, router]);

  const handleNotifications = useCallback(() => {
    if (certificatesError) {
      toast({
        variant: "destructive",
        title: 'Ошибка загрузки данных',
        description: certificatesError.message,
      });
      return;
    }
    if (expiringCertsCount === 0) {
      toast({
        title: 'Уведомления',
        description: 'Новых уведомлений нет. Все сертификаты в порядке.',
      });
    } else {
      const expiringSoon = certificates?.filter(c => c.status === 'Expiring Soon').length ?? 0;
      const expired = certificates?.filter(c => c.status === 'Expired').length ?? 0;
      toast({
        title: 'Сводка по сертификатам',
        description: `Истекает скоро: ${expiringSoon}, Истекло: ${expired}. Проверьте список для деталей.`,
        variant: expired > 0 ? 'destructive' : 'default'
      });
    }
  }, [toast, certificates, expiringCertsCount, certificatesError]);

  const handleSupport = useCallback(() => {
    toast({
      title: 'Поддержка',
      description: 'Запрос в поддержку отправлен.',
    });
  }, [toast]);

  const handleViewCertificate = useCallback((cert: Certificate) => {
    setCertToView(cert);
  }, []);

  const handleDeleteRequest = useCallback((cert: Certificate) => {
    setCertToDelete(cert);
  }, []);

  const handleCloseDialogs = useCallback(() => {
    setCertToView(null);
    setCertToDelete(null);
    setDeleteConfirmChecked(false);
    setCertToReplace(null);
  }, []);

  const handleReplaceRequest = useCallback((cert: Certificate) => {
    setCertToReplace(cert);
  }, []);

  const handleDownloadPrivateKeys = useCallback(async (cert: Certificate) => {
    try {
      const res = await fetch(`/api/certificates/${cert.id}/private-keys`);
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || 'Не удалось загрузить ключи');
      }
      const keys = await res.json();
      if (keys.length === 0) {
        toast({
          title: 'Нет ключей',
          description: 'Для этого сертификата нет сохранённых закрытых ключей.',
        });
        return;
      }
      for (const k of keys) {
        const blob = new Blob([k.keyData], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = k.fileName || 'private-key.pem';
        a.click();
        URL.revokeObjectURL(url);
      }
      toast({
        title: 'Ключи скачаны',
        description: `Скачано файлов: ${keys.length}.`,
      });
    } catch (e) {
      console.error(e);
      toast({
        variant: 'destructive',
        title: 'Ошибка',
        description: e instanceof Error ? e.message : 'Не удалось скачать ключи',
      });
    }
  }, [toast]);

  const handleConfirmDelete = useCallback(async () => {
    if (!certToDelete) return;

    try {
        const operationPayload = {
            userId: mockUser.uid,
            timestamp: new Date(),
            user: userDisplayName || 'Анонимный пользователь',
            operation: 'Удален сертификат',
            certificateId: certToDelete.id,
            details: `Сертификат "${certToDelete.certificateName}" (ID: ${certToDelete.id}) удален.`,
        };

        const opResponse = await fetch('/api/operations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(operationPayload)
        });

        if (!opResponse.ok) {
            const errorBody = await opResponse.json().catch(() => null);
            throw new Error(errorBody?.message || 'Failed to log operation.');
        }

        const certResponse = await fetch(`/api/certificates/${certToDelete.id}`, {
            method: 'DELETE',
        });

        if (!certResponse.ok) {
            const errorBody = await certResponse.json().catch(() => null);
            throw new Error(errorBody?.message || 'Failed to delete certificate.');
        }

        mutateCertificates();
        mutateOperations();

        toast({
            title: 'Сертификат удален',
            description: `Сертификат был успешно удален.`,
        });

        handleCloseDialogs();
    } catch(error) {
        console.error(error);
        const errorMessage = error instanceof Error ? error.message : 'Не удалось удалить сертификат.';
        toast({
            variant: "destructive",
            title: 'Ошибка',
            description: errorMessage,
        });
    }
  }, [certToDelete, toast, handleCloseDialogs, mutateCertificates, mutateOperations, userDisplayName]);

  // If not authenticated, the user will be redirected by the useEffect.
  // We can show a loader while this happens.
  if (!isAuthenticated) {
    // onAnimationEnd is not really needed here since it's just a placeholder until redirect.
    return <LoadingAnimation onAnimationEnd={() => {}} />;
  }

  return (
    <>
      {showLoader && (
        <LoadingAnimation onAnimationEnd={() => setShowLoader(false)} />
      )}
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Lock className="h-6 w-6" />
              </div>
              <div className="flex flex-col group-data-[collapsible=icon]:hidden">
                <h2 className="font-headline text-lg font-bold text-sidebar-foreground">
                  CertVault
                </h2>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent className="p-2">
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center justify-between">
                <span>Учет сертификатов</span>
                <button
                  type="button"
                  onClick={() => setIsCertificatesGroupOpen((prev) => !prev)}
                  className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-md hover:bg-sidebar-accent text-sidebar-foreground/70 focus:outline-none focus:ring-2 focus:ring-sidebar-ring"
                >
                  <ChevronDown
                    className={
                      isCertificatesGroupOpen
                        ? 'h-4 w-4 transition-transform'
                        : 'h-4 w-4 transition-transform -rotate-90'
                    }
                  />
                </button>
              </SidebarGroupLabel>
              {isCertificatesGroupOpen && (
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem key="certificates">
                      <SidebarMenuButton
                        isActive={activeTab === 'certificates'}
                        onClick={() => setActiveTab('certificates')}
                        tooltip="Сертификаты"
                      >
                        <Shield />
                        <span>Сертификаты</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="add-certificate">
                      <SidebarMenuButton
                        isActive={activeTab === 'add-certificate'}
                        onClick={() => setActiveTab('add-certificate')}
                        tooltip="Добавить сертификат"
                      >
                        <PlusCircle />
                        <span>Добавить сертификат</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="operations">
                      <SidebarMenuButton
                        isActive={activeTab === 'operations'}
                        onClick={() => setActiveTab('operations')}
                        tooltip="Журнал операций"
                      >
                        <FileClock />
                        <span>Журнал операций</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              )}
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center justify-between">
                <span>Журнал учета</span>
                <button
                  type="button"
                  onClick={() => setIsJournalGroupOpen((prev) => !prev)}
                  className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-md hover:bg-sidebar-accent text-sidebar-foreground/70 focus:outline-none focus:ring-2 focus:ring-sidebar-ring"
                >
                  <ChevronDown
                    className={
                      isJournalGroupOpen
                        ? 'h-4 w-4 transition-transform'
                        : 'h-4 w-4 transition-transform -rotate-90'
                    }
                  />
                </button>
              </SidebarGroupLabel>
              {isJournalGroupOpen && (
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem key="account-journal">
                      <SidebarMenuButton
                        isActive={activeTab === 'account-journal'}
                        onClick={() => setActiveTab('account-journal')}
                        tooltip="Лицевой счет"
                      >
                        <BookOpen />
                        <span>Лицевой счет</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="carriers-journal">
                      <SidebarMenuButton
                        isActive={activeTab === 'carriers-journal'}
                        onClick={() => setActiveTab('carriers-journal')}
                        tooltip="Журнал учета носителей"
                      >
                        <HardDrive />
                        <span>Журнал учета носителей</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="skzi-journal">
                      <SidebarMenuButton
                        isActive={activeTab === 'skzi-journal'}
                        onClick={() => setActiveTab('skzi-journal')}
                        tooltip="Журнал учета (все устройства СКЗИ по регистрациям)"
                      >
                        <Cpu />
                        <span>Журнал учета</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              )}
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center justify-between">
                <span>Настройки</span>
                <button
                  type="button"
                  onClick={() => setIsSettingsGroupOpen((prev) => !prev)}
                  className="ml-2 inline-flex h-5 w-5 items-center justify-center rounded-md hover:bg-sidebar-accent text-sidebar-foreground/70 focus:outline-none focus:ring-2 focus:ring-sidebar-ring"
                >
                  <ChevronDown
                    className={
                      isSettingsGroupOpen
                        ? 'h-4 w-4 transition-transform'
                        : 'h-4 w-4 transition-transform -rotate-90'
                    }
                  />
                </button>
              </SidebarGroupLabel>
              {isSettingsGroupOpen && (
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem key="settings">
                      <SidebarMenuButton
                        isActive={activeTab === 'settings'}
                        onClick={() => setActiveTab('settings')}
                        tooltip="Настройки"
                      >
                        <Settings />
                        <span>Настройки</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="add-user">
                      <SidebarMenuButton
                        isActive={activeTab === 'add-user'}
                        onClick={() => setActiveTab('add-user')}
                        tooltip="Пользователи"
                      >
                        <UserPlus />
                        <span>Пользователи</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="registration">
                      <SidebarMenuButton
                        isActive={activeTab === 'registration'}
                        onClick={() => setActiveTab('registration')}
                        tooltip="Регистрация"
                      >
                        <ClipboardList />
                        <span>Регистрация</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                    <SidebarMenuItem key="reports">
                      <SidebarMenuButton
                        isActive={activeTab === 'reports'}
                        onClick={() => setActiveTab('reports')}
                        tooltip="Отчетность"
                      >
                        <FileText />
                        <span>Отчетность</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              )}
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t border-sidebar-border p-2">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage
                  src={userAvatar?.imageUrl}
                  alt="User Avatar"
                  data-ai-hint={userAvatar?.imageHint}
                />
                <AvatarFallback>А</AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
                <p className="truncate font-semibold text-sidebar-foreground">
                  {userDisplayName}
                </p>
                <p className="truncate text-sm text-sidebar-foreground/70">
                  {userDisplayName}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto text-sidebar-foreground/70 hover:text-sidebar-foreground group-data-[collapsible=icon]:hidden"
                onClick={handleLogout}
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <header className="flex h-14 items-center justify-between gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Поиск сертификатов..."
                className="w-full rounded-lg bg-background pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={handleNotifications}
                >
                  <Bell className="h-5 w-5" />
                  <span className="sr-only">Уведомления</span>
                </Button>
                {expiringCertsCount > 0 && (
                  <div className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground">
                    {expiringCertsCount}
                  </div>
                )}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center gap-2">
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={userAvatar?.imageUrl}
                        alt="User Avatar"
                        data-ai-hint={userAvatar?.imageHint}
                      />
                      <AvatarFallback>А</AvatarFallback>
                    </Avatar>
                    <span className="hidden md:inline">
                      {userDisplayName}
                    </span>
                    <ChevronDown className="h-4 w-4 hidden md:inline" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Мой аккаунт</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setActiveTab('settings')}>
                    Настройки
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSupport}>
                    Поддержка
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                    onClick={handleLogout}
                  >
                    Выйти
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-4 md:p-6">
            <CertVaultDashboard
              activeTab={activeTab}
              certificates={certificatesError ? [] : certificates || null}
              searchQuery={searchQuery}
              operations={operationsError ? [] : operations || null}
              isLoading={isAuthenticated && !certificates && !certificatesError}
              error={certificatesError}
              onCertificateAdd={handleAddCertificate}
              onViewCertificate={handleViewCertificate}
              onReplaceRequest={handleReplaceRequest}
              onDeleteRequest={handleDeleteRequest}
              setActiveTab={setActiveTab}
            />
          </main>
        </SidebarInset>
      </SidebarProvider>

      <ReplaceCertificateDialog
        cert={certToReplace}
        open={!!certToReplace}
        onOpenChange={(open) => !open && setCertToReplace(null)}
        onSuccess={() => { mutateCertificates(); mutateOperations(); }}
      />

      <AlertDialog
        open={!!certToDelete}
        onOpenChange={(open) => !open && handleCloseDialogs()}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Вы уверены?</AlertDialogTitle>
            <AlertDialogDescription>
              Это действие необратимо. Сертификат {'"'}
              <span className="font-medium">{certToDelete?.certificateName}</span>
              {'"'} будет удален навсегда.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex items-center space-x-2">
            <Checkbox
              id="delete-confirm"
              checked={deleteConfirmChecked}
              onCheckedChange={(checked) => setDeleteConfirmChecked(checked === true)}
            />
            <Label
              htmlFor="delete-confirm"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
            >
              Я подтверждаю удаление
            </Label>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCloseDialogs}>
              Отмена
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={!deleteConfirmChecked}
              className={buttonVariants({ variant: 'destructive' })}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={!!certToView}
        onOpenChange={(open) => !open && handleCloseDialogs()}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Сведения о сертификате</DialogTitle>
          </DialogHeader>
          {certToView && (
            <div className="grid gap-4 py-4 text-sm">
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">Серийный номер</span>
                <span className="col-span-1 font-mono text-xs break-all">
                  {getSerialNumberFromCertData(certToView.certificateData) ?? '—'}
                </span>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">Имя</span>
                <span className="col-span-1">{certToView.certificateName}</span>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">
                  Издатель
                </span>
                <span className="col-span-1">{certToView.issuer}</span>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">Тип</span>
                <span className="col-span-1">{certToView.type}</span>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">
                  Статус
                </span>
                <Badge
                  variant={statusDisplay[certToView.status].variant}
                  className="w-fit"
                >
                  {statusDisplay[certToView.status].text}
                </Badge>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">
                  Действителен с
                </span>
                <span className="col-span-1">
                  {format(certToView.validFrom, 'dd MMMM yyyy, HH:mm:ss', {
                    locale: ru,
                  })}
                </span>
              </div>
              <div className="grid grid-cols-[120px_1fr] items-center gap-4">
                <span className="font-medium text-muted-foreground">
                  Действителен до
                </span>
                <span className="col-span-1">
                  {format(certToView.validTo, 'dd MMMM yyyy, HH:mm:ss', {
                    locale: ru,
                  })}
                </span>
              </div>
            </div>
          )}
          <DialogFooter className="sm:justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => certToView && handleDownloadPrivateKeys(certToView)}
            >
              <Download className="h-4 w-4 mr-2" />
              Скачать закрытые ключи
            </Button>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                Закрыть
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
