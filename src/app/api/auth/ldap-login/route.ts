import { NextResponse } from 'next/server';
import ldap from 'ldapjs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

function getLdapConfig() {
  const url = process.env.LDAP_URL;
  const baseDN = process.env.LDAP_BASE_DN;
  const domain = process.env.LDAP_DOMAIN;
  const bindDN = process.env.LDAP_BIND_DN;
  const bindPassword = process.env.LDAP_BIND_PASSWORD;
  const userFilter = process.env.LDAP_USER_FILTER || '(userPrincipalName={username})';
  const usernameAttribute = process.env.LDAP_USERNAME_ATTRIBUTE || 'userPrincipalName';
  return { url, baseDN, domain, bindDN, bindPassword, userFilter, usernameAttribute };
}

function buildUsername(username: string, domain?: string): string {
  const trimmed = username.trim();
  if (trimmed.includes('@')) return trimmed;
  if (domain) return `${trimmed}@${domain}`;
  return trimmed;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = body as { username?: string; password?: string };

    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: 'Укажите логин и пароль' },
        { status: 400 }
      );
    }

    const config = getLdapConfig();
    const ldapDisabled = process.env.LDAP_DISABLED === 'true';
    if (ldapDisabled || !config.url || !config.baseDN) {
      if (username.trim() === 'admin' && password === 'admin') {
        return NextResponse.json({
          success: true,
          user: 'admin',
          displayName: 'admin',
        });
      }
      return NextResponse.json(
        {
          success: false,
          message:
            ldapDisabled
              ? 'LDAP отключён. Для локальной проверки используйте admin/admin.'
              : 'LDAP не настроен. Задайте LDAP_URL и LDAP_BASE_DN в .env.local',
        },
        { status: ldapDisabled ? 401 : 503 }
      );
    }

    const loginName = buildUsername(username, config.domain);

    const timeoutMs = 15000;
    const result = await Promise.race([
      new Promise<NextResponse>((resolve) => {
      const client = ldap.createClient({
        url: config.url!,
        reconnect: false,
        timeout: 10000,
      });

      const cleanup = () => {
        try {
          client.unbind();
        } catch {
          /* ignore */
        }
      };

      client.on('error', (err: unknown) => {
        cleanup();
        console.error('LDAP_ERROR:', err instanceof Error ? err.message : String(err));
        resolve(
          NextResponse.json(
            { success: false, message: 'Ошибка подключения к серверу LDAP' },
            { status: 502 }
          )
        );
      });

      const doUserBind = (userDN: string) => {
        client.bind(userDN, password, (bindErr: unknown) => {
          cleanup();
          if (bindErr) {
            resolve(
              NextResponse.json(
                { success: false, message: 'Неверный логин или пароль' },
                { status: 401 }
              )
            );
          } else {
            resolve(
              NextResponse.json({
                success: true,
                user: loginName.split('@')[0],
                displayName: loginName,
              })
            );
          }
        });
      };

      if (config.bindDN && config.bindPassword) {
        client.bind(config.bindDN, config.bindPassword, (bindErr: unknown) => {
          if (bindErr) {
            cleanup();
            resolve(
              NextResponse.json(
                { success: false, message: 'Ошибка подключения к LDAP (служебная учётная запись)' },
                { status: 502 }
              )
            );
            return;
          }

          const filterStr = config.userFilter.replace(
            '{username}',
            loginName.replace(/[\\*()]/g, '\\$&')
          );
          const opts: ldap.SearchOptions = {
            filter: filterStr,
            scope: 'sub',
            attributes: ['dn', config.usernameAttribute],
          };

          client.search(config.baseDN!, opts, (searchErr: unknown, res: unknown) => {
            if (searchErr) {
              cleanup();
              resolve(
                NextResponse.json(
                  { success: false, message: 'Ошибка поиска пользователя в LDAP' },
                  { status: 502 }
                )
              );
              return;
            }

            let foundUserDN: string | null = null;
            const searchRes = res as { on(event: string, handler: (...args: unknown[]) => void): void };
            searchRes.on('searchEntry', (...args: unknown[]) => {
              const entry = args[0] as { objectName?: { toString(): string }; dn?: { toString(): string } };
              if (!foundUserDN) {
                foundUserDN = entry?.objectName?.toString() || entry?.dn?.toString() || '';
              }
            });
            searchRes.on('error', () => {
              if (!foundUserDN) {
                cleanup();
                resolve(
                  NextResponse.json(
                    { success: false, message: 'Неверный логин или пароль' },
                    { status: 401 }
                  )
                );
              }
            });
            searchRes.on('end', () => {
              client.unbind(() => {
                if (foundUserDN) {
                  const userClient = ldap.createClient({
                    url: config.url!,
                    reconnect: false,
                    timeout: 10000,
                  });
                  userClient.on('error', () => {
                    try { userClient.unbind(); } catch { /* ignore */ }
                  });
                  userClient.bind(foundUserDN, password, (bindErr: unknown) => {
                    try { userClient.unbind(); } catch { /* ignore */ }
                    if (bindErr) {
                      resolve(
                        NextResponse.json(
                          { success: false, message: 'Неверный логин или пароль' },
                          { status: 401 }
                        )
                      );
                    } else {
                      resolve(
                        NextResponse.json({
                          success: true,
                          user: loginName.split('@')[0],
                          displayName: loginName,
                        })
                      );
                    }
                  });
                } else {
                  resolve(
                    NextResponse.json(
                      { success: false, message: 'Неверный логин или пароль' },
                      { status: 401 }
                    )
                  );
                }
              });
            });
          });
        });
      } else {
        const bindIdentity =
          loginName.includes('@') || config.usernameAttribute === 'userPrincipalName'
            ? loginName
            : `${config.usernameAttribute}=${loginName},${config.baseDN}`;
        doUserBind(bindIdentity);
      }
    }),
      new Promise<NextResponse>((_, reject) =>
        setTimeout(
          () => reject(new Error('LDAP timeout')),
          timeoutMs
        )
      ),
    ]).catch((err) => {
      console.error('LDAP_LOGIN_ERROR:', err?.message || err);
      return NextResponse.json(
        { success: false, message: err?.message === 'LDAP timeout' ? 'Сервер LDAP не отвечает. Проверьте доступность dc.local.adm.' : 'Ошибка подключения к LDAP' },
        { status: 502 }
      );
    });
    return result;
  } catch (error) {
    console.error('LDAP_LOGIN_ERROR:', error);
    return NextResponse.json(
      { success: false, message: 'Внутренняя ошибка аутентификации' },
      { status: 500 }
    );
  }
}
