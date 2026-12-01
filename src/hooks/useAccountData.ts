import { useMemo } from "react";
import { useBank, balance, type Txn } from "@/lib/bank-store";

export interface Account {
  id: string;
  name: string;
  owner_name?: string;
  iban?: string;
  currency?: string;
  balance: number;
  overdraft_limit?: number;
}

export function useAccountData(_accountId?: string) {
  const bank = useBank();

  const currentBalance = useMemo(() => balance(bank), [bank]);
  const overdraftLimit = 0;
  const availableBalance = currentBalance + overdraftLimit;

  const account: Account | null = useMemo(() => {
    if (bank.loading && !bank.owner && !bank.iban) {
      return null;
    }
    return {
      id: "primary-account",
      name: "SPACE účet",
      owner_name: bank.owner || "Klient",
      iban: bank.iban || "SK42 0900 0000 0052 0479 5274",
      currency: "EUR",
      balance: currentBalance,
      overdraft_limit: overdraftLimit,
    };
  }, [bank.loading, bank.owner, bank.iban, currentBalance]);

  return {
    account,
    transactions: bank.transactions as Txn[],
    loading: bank.loading,
    error: bank.error,
    currentBalance,
    overdraftLimit,
    availableBalance,
  };
}
