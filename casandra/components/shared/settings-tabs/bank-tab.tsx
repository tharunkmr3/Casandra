"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

interface BankTabProps {
  isOpen: boolean;
}

const inputClassName = "h-9 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";
const labelClassName = "text-xs text-muted-foreground mb-1.5 block";

export function BankTab({ isOpen }: BankTabProps) {
  const bankAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialBankMount = useRef(true);

  const [accountHolderName, setAccountHolderName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [routingNumber, setRoutingNumber] = useState("");
  const [bankError, setBankError] = useState<string | null>(null);
  const [isLoadingBank, setIsLoadingBank] = useState(true);

  // Load existing bank details
  useEffect(() => {
    async function loadBankDetails() {
      try {
        const response = await api.getBankDetails();
        if (response.success && response.data) {
          setAccountHolderName(response.data.account_holder_name || "");
          setBankName(response.data.bank_name || "");
        }
      } catch {
        // Silently fail - just show empty form
      } finally {
        setIsLoadingBank(false);
      }
    }
    if (isOpen) {
      loadBankDetails();
    }
  }, [isOpen]);

  // Auto-save bank details
  const autoSaveBankDetails = useCallback(async () => {
    if (!accountHolderName || !bankName || !accountNumber || !routingNumber) {
      return;
    }

    try {
      setBankError(null);
      await api.saveBankDetails({
        account_holder_name: accountHolderName,
        bank_name: bankName,
        account_number: accountNumber,
        routing_number: routingNumber,
      });
    } catch {
      // Silent fail for auto-save
    }
  }, [accountHolderName, bankName, accountNumber, routingNumber]);

  // Debounced auto-save for bank details
  useEffect(() => {
    if (isLoadingBank) return;

    if (isInitialBankMount.current) {
      isInitialBankMount.current = false;
      return;
    }

    if (bankAutoSaveTimeoutRef.current) {
      clearTimeout(bankAutoSaveTimeoutRef.current);
    }

    bankAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveBankDetails();
    }, 1000);

    return () => {
      if (bankAutoSaveTimeoutRef.current) {
        clearTimeout(bankAutoSaveTimeoutRef.current);
      }
    };
  }, [accountHolderName, bankName, accountNumber, routingNumber, isLoadingBank, autoSaveBankDetails]);

  return (
    <div className="space-y-5">
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">Bank Account</h3>
        <p className="text-xs text-muted-foreground">
          Add your bank details to receive reward payments.
        </p>
      </div>

      <div>
        <label className={labelClassName}>Account holder name</label>
        <Input
          value={accountHolderName}
          onChange={(e) => setAccountHolderName(e.target.value)}
          placeholder="Enter account holder name"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Bank name</label>
        <Input
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          placeholder="Enter bank name"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Account number</label>
        <Input
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value)}
          placeholder="Enter account number"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Routing number</label>
        <Input
          value={routingNumber}
          onChange={(e) => setRoutingNumber(e.target.value)}
          placeholder="Enter routing number"
          className={inputClassName}
        />
      </div>

      {bankError && (
        <p className="text-xs text-destructive">{bankError}</p>
      )}
    </div>
  );
}
