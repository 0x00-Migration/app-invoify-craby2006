import currencies from "@/public/assets/data/currencies.json";

const options = Object.entries(currencies).map(([code, info]) => ({
    code,
    name: (info as { currency: string }).currency,
}));

export default function useCurrencies() {
    return {
        currencies: options,
        currenciesLoading: false,
        currenciesError: false,
        retryFetchCurrencies: () => {},
    };
}
