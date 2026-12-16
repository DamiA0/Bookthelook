import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Customer } from '../../shared/types';
import { accountApi } from './api';

// Who is signed in, shared by every page. `undefined` means "still checking".
type Ctx = { customer: Customer | null | undefined; setCustomer: (c: Customer | null) => void; refresh: () => void };
const AccountContext = createContext<Ctx>({ customer: undefined, setCustomer: () => {}, refresh: () => {} });

export function AccountProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const refresh = useCallback(() => { accountApi.me().then((r) => setCustomer(r.customer)).catch(() => setCustomer(null)); }, []);
  useEffect(refresh, [refresh]);
  return <AccountContext.Provider value={{ customer, setCustomer, refresh }}>{children}</AccountContext.Provider>;
}

export const useAccount = () => useContext(AccountContext);

/** Only allows returning to a page on this site after signing in (never an outside address). */
export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/account');
