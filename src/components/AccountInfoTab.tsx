import React, { useState } from "react";
import { useAccountData } from "@/hooks/useAccountData";
import { FormatAmount } from "@/components/FormatAmount";
import { Copy, Check, ShieldCheck, AlertCircle } from "lucide-react";

interface AccountInfoTabProps {
  accountId?: string;
}

export function AccountInfoTab({ accountId }: AccountInfoTabProps) {
  const { account, currentBalance, overdraftLimit, availableBalance, loading, error } =
    useAccountData(accountId);
  const [copied, setCopied] = useState(false);

  const iban = account?.iban || "SK42 0900 0000 0052 0479 5274";

  const copyIban = () => {
    void navigator.clipboard.writeText(iban);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8 text-gray-500">
        Načítavam informácie o účte...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-2">
        <AlertCircle size={20} />
        <span>Nepodarilo sa načítať dáta účtu: {error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 pb-24 bg-gray-50 min-h-screen">
      <div className="bg-white p-5 rounded-2xl shadow-sm space-y-4">
        {/* Typ účtu */}
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">Typ účtu</div>
          <div className="font-semibold text-lg text-gray-900 mt-0.5">
            {account?.name || "SPACE účet"}
          </div>
        </div>

        {/* Názov účtu / Majiteľ */}
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">Názov účtu</div>
          <div className="font-medium text-gray-800 mt-0.5">{account?.owner_name || "Klient"}</div>
        </div>

        {/* IBAN s možnosťou kopírovania */}
        <div>
          <div className="text-xs text-gray-400 uppercase tracking-wider font-medium">IBAN</div>
          <div className="font-mono text-sm text-gray-800 flex justify-between items-center bg-gray-50 p-3 rounded-xl border border-gray-100 mt-1">
            <span className="tracking-wide">{iban}</span>
            <button
              type="button"
              onClick={copyIban}
              className="text-blue-600 hover:text-blue-800 p-1.5 rounded-lg hover:bg-blue-50 transition-colors"
              title="Kopírovať IBAN"
            >
              {copied ? <Check size={18} className="text-green-600" /> : <Copy size={18} />}
            </button>
          </div>
        </div>

        {/* Finančné zostatky (reálne z DB) */}
        <div className="border-t border-gray-100 pt-4 space-y-3.5">
          <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500 uppercase font-medium">Aktuálny zostatok</span>
            <span
              className={`font-bold text-base ${currentBalance < 0 ? "text-red-600" : "text-gray-900"}`}
            >
              <FormatAmount amount={currentBalance} currency={account?.currency || "EUR"} />
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500 uppercase font-medium">Disponibilný zostatok</span>
            <span
              className={`font-bold text-lg ${availableBalance < 0 ? "text-red-600" : "text-gray-900"}`}
            >
              <FormatAmount amount={availableBalance} currency={account?.currency || "EUR"} />
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500 uppercase font-medium">Vlastné zdroje</span>
            <span className="font-semibold text-gray-900">
              <FormatAmount amount={currentBalance} currency={account?.currency || "EUR"} />
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-xs text-gray-500 uppercase font-medium">
              Limit povoleného prečerpania
            </span>
            <span className="font-semibold text-gray-900">
              <FormatAmount amount={overdraftLimit} currency={account?.currency || "EUR"} />
            </span>
          </div>
        </div>
      </div>

      {/* Bezpečnostný info box */}
      <div className="bg-blue-50/60 border border-blue-100 p-4 rounded-2xl flex items-start gap-3 text-blue-900 text-sm">
        <ShieldCheck size={20} className="text-blue-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block mb-0.5">Údaje sú chránené</span>
          Všetky finančné transakcie a zostatky sú synchronizované priamo s vaším zabezpečeným
          úložiskom v cloude.
        </div>
      </div>
    </div>
  );
}
