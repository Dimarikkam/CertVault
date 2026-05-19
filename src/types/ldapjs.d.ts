declare module "ldapjs" {
  export interface SearchOptions {
    filter: string;
    scope: string;
    attributes?: string[];
  }
  export interface Client {
    bind(dn: string, password: string, callback: (err: Error | null) => void): void;
    unbind(callback?: (err?: Error) => void): void;
    search(base: string, options: SearchOptions, callback: (err: Error | null, res?: unknown) => void): void;
    on(event: string, handler: (err?: Error) => void): void;
  }
  export function createClient(options: { url: string; reconnect?: boolean; timeout?: number }): Client;
}
