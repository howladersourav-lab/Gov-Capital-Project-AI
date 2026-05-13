import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP" | "NGN" | "KES" | "GHS";

interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateToINR: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: "INR", symbol: "₹", label: "Indian Rupee", rateToINR: 1 },
  { code: "USD", symbol: "$", label: "US Dollar", rateToINR: 84.5 },
  { code: "EUR", symbol: "€", label: "Euro", rateToINR: 91.2 },
  { code: "GBP", symbol: "£", label: "British Pound", rateToINR: 107.8 },
  { code: "NGN", symbol: "₦", label: "Nigerian Naira", rateToINR: 0.056 },
  { code: "KES", symbol: "KSh", label: "Kenyan Shilling", rateToINR: 0.65 },
  { code: "GHS", symbol: "₵", label: "Ghanaian Cedi", rateToINR: 5.8 },
];

const CURRENCY_MAP = Object.fromEntries(CURRENCIES.map(c => [c.code, c])) as Record<CurrencyCode, CurrencyInfo>;

interface CurrencyContextValue {
  currency: CurrencyInfo;
  setCurrency: (code: CurrencyCode) => void;
  format: (amountInINR: number, decimals?: number) => string;
  convert: (amountInINR: number) => number;
  fromUSD: (amountUSD: number) => number;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(() => {
    return (localStorage.getItem("govcap_currency") as CurrencyCode) ?? "INR";
  });

  const currency = CURRENCY_MAP[currencyCode];

  const setCurrency = useCallback((code: CurrencyCode) => {
    localStorage.setItem("govcap_currency", code);
    setCurrencyCode(code);
  }, []);

  const convert = useCallback((amountInINR: number) => {
    return amountInINR / currency.rateToINR;
  }, [currency]);

  const fromUSD = useCallback((amountUSD: number) => {
    const inr = amountUSD * CURRENCY_MAP["USD"].rateToINR;
    return inr / currency.rateToINR;
  }, [currency]);

  const format = useCallback((amountInINR: number, decimals = 1) => {
    const val = amountInINR / currency.rateToINR;
    const abs = Math.abs(val);
    let formatted: string;
    if (currency.code === "INR") {
      if (abs >= 1e7) formatted = `${(val / 1e7).toFixed(decimals)} Cr`;
      else if (abs >= 1e5) formatted = `${(val / 1e5).toFixed(decimals)} L`;
      else formatted = val.toLocaleString("en-IN", { maximumFractionDigits: 0 });
    } else {
      if (abs >= 1e9) formatted = `${(val / 1e9).toFixed(decimals)}B`;
      else if (abs >= 1e6) formatted = `${(val / 1e6).toFixed(decimals)}M`;
      else if (abs >= 1e3) formatted = `${(val / 1e3).toFixed(decimals)}K`;
      else formatted = val.toLocaleString(undefined, { maximumFractionDigits: 0 });
    }
    return `${currency.symbol}${formatted}`;
  }, [currency]);

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, format, convert, fromUSD }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be inside CurrencyProvider");
  return ctx;
}
