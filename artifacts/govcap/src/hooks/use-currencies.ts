import { useQuery } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export interface MasterCurrency {
  id: number;
  code: string;
  label: string;
  description: string | null;
  isActive: boolean;
}

const FALLBACK_CURRENCIES: MasterCurrency[] = [
  { id: 0, code: "INR", label: "Indian Rupee (INR)", description: null, isActive: true },
  { id: 0, code: "USD", label: "US Dollar (USD)", description: null, isActive: true },
  { id: 0, code: "EUR", label: "Euro (EUR)", description: null, isActive: true },
];

export function useCurrencies() {
  const { data, isLoading } = useQuery<MasterCurrency[]>({
    queryKey: ["master-data", "currency"],
    queryFn: async () => {
      const res = await fetch(`${BASE}/api/master-data?category=currency`);
      if (!res.ok) return FALLBACK_CURRENCIES;
      const items: MasterCurrency[] = await res.json();
      return items.length > 0 ? items.filter(c => c.isActive) : FALLBACK_CURRENCIES;
    },
    staleTime: 5 * 60 * 1000,
  });
  return { currencies: data ?? FALLBACK_CURRENCIES, isLoading };
}
