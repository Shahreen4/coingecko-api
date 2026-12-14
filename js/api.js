const BASE_URL = 'https://api.coingecko.com/api/v3';

function getHeaders(apiKey) {
    const trimmed = apiKey ? apiKey.trim() : '';
    return trimmed ? { 'x-cg-demo-api-key': trimmed } : {};
}

/**
 * Fetches top 30 cryptocurrencies with 7-day sparkline arrays
 */
export async function getMarketData(currency, apiKey) {
    const url = `${BASE_URL}/coins/markets?vs_currency=${currency}&order=market_cap_desc&per_page=30&page=1&sparkline=true&price_change_percentage=24h`;
    const response = await fetch(url, { headers: getHeaders(apiKey) });

    if (response.status === 429) {
        throw new Error('CoinGecko rate limit reached (HTTP 429). Wait 60s or enter a free Demo API key.');
    }
    if (!response.ok) {
        throw new Error(`API Request Failed: HTTP ${response.status}`);
    }

    return await response.json();
}

/**
 * Fetches historical chart price points for a specific cryptocurrency
 */
export async function getCoinHistory(coinId, currency, days, apiKey) {
    const url = `${BASE_URL}/coins/${coinId}/market_chart?vs_currency=${currency}&days=${days}`;
    const response = await fetch(url, { headers: getHeaders(apiKey) });

    if (response.status === 429) {
        throw new Error('Rate limit hit while loading chart. Please wait a moment.');
    }
    if (!response.ok) {
        throw new Error('Failed to load historical chart data.');
    }

    const data = await response.json();
    return data.prices;
}