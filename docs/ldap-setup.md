# Настройка входа через LDAP

Вход в CertVault выполняется через LDAP по домену (Active Directory или другой LDAP-сервер).

## Переменные окружения (.env.local)

| Переменная | Обязательно | Описание |
|------------|-------------|----------|
| `LDAP_URL` | Да | URL сервера LDAP, напр. `ldap://dc.company.ru:389` или `ldaps://dc.company.ru:636` |
| `LDAP_BASE_DN` | Да | Базовый DN для поиска, напр. `DC=company,DC=ru` |
| `LDAP_DOMAIN` | Нет | Домен для подстановки (если пользователь вводит только логин). Напр. `company.ru` — тогда `ivanov` превратится в `ivanov@company.ru` |
| `LDAP_BIND_DN` | Нет | DN служебной учётки для поиска пользователей. Если не задан — выполняется прямой bind по логину |
| `LDAP_BIND_PASSWORD` | Нет | Пароль служебной учётки (используется вместе с `LDAP_BIND_DN`) |
| `LDAP_USER_FILTER` | Нет | Фильтр поиска пользователя. По умолчанию `(userPrincipalName={username})` |
| `LDAP_USERNAME_ATTRIBUTE` | Нет | Атрибут имени пользователя. По умолчанию `userPrincipalName` |
| `LDAP_DISABLED` | Нет | Если `true` — LDAP отключён, вход только по admin/admin (для локальной разработки) |

## Пример для Active Directory

```env
LDAP_URL=ldap://dc.company.ru:389
LDAP_BASE_DN=DC=company,DC=ru
LDAP_DOMAIN=company.ru
LDAP_BIND_DN=CN=svc_certvault,OU=ServiceAccounts,DC=company,DC=ru
LDAP_BIND_PASSWORD=secret
LDAP_USER_FILTER=(userPrincipalName={username})
LDAP_USERNAME_ATTRIBUTE=userPrincipalName
```

## Варианты логина

- **С доменом в логине:** `ivanov@company.ru` — используется как есть
- **Без домена:** `ivanov` — при наличии `LDAP_DOMAIN` превращается в `ivanov@company.ru`

## Режимы работы

### 1. Прямой bind (без служебной учётки)
`LDAP_BIND_DN` и `LDAP_BIND_PASSWORD` не заданы. Bind выполняется сразу под введённым пользователем (userPrincipalName или sAMAccountName).

### 2. Служебная учётка
`LDAP_BIND_DN` и `LDAP_BIND_PASSWORD` заданы. Сервер сначала bind’ится под служебной учёткой, ищет пользователя по фильтру, получает DN и проверяет пароль через bind под этим DN.
