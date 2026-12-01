import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface Account {
  id: string;
  name: string;
  owner_name?: string;
  iban?: string;
  currency?: string;
  balance: number;
  overdraft_limit?: number;
}

export function useAccountData(accountId?: string) {
  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        // Načítanie účtu (ak nie je špecifikované ID, vezme prvý dostupný)
        let query = supabase.from('accounts').select('*');
        if (accountId) {
          query = query.eq('id', accountId);
        }
        const { data: accData, error: accError } = await query.limit(1).maybeSingle();

        if (accError) throw accError;

        if (accData) {
          setAccount(accData);

          // Načítanie transakcií pre daný účet
          const { data: txnData, error: txnError } = await supabase
            .from('transactions')
            .select('*')
            .eq('account_id', accData.id)
            .order('date', { ascending: false });

          if (!txnError) {
            setTransactions(txnData || []);
          }
        }
      } catch (err: any) {
        console.error('Chyba pri načítaní dát účtu:', err);
        setError(err.message || 'Neznáma chyba');
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [accountId]);

  const currentBalance = account?.balance ?? 0;
  const overdraftLimit = account?.overdraft_limit ?? 0;
  const availableBalance = currentBalance + overdraftLimit;

  return {
    account,
    transactions,
    loading,
    error,
    currentBalance,
    overdraftLimit,
    availableBalance,
  };
}
