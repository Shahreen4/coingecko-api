const currencySymbols = {
    usd: '$',
    eur: '€',
    gbp: '£',
    pkr: 'Rs ',
    inr: '₹',
    aed: 'AED '
};

let chartInstance = null;

export function formatMoney(num, currency = 'usd') {
    if (num === null || num === undefined) return 'N/A';
    const sym = currencySymbols[currency] || '$';
    if (num >= 1e12) return `${sym}${(num / 1e12).toFixed(2)}T`;
    if (num >= 1e9) return `${sym}${(num / 1e9).toFixed(2)}B`;
    if (num >= 1e6) return `${sym}${(num / 1e6).toFixed(2)}M`;
    if (num < 1) return `${sym}${num.toFixed(4)}`;
    return `${sym}${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function playAlertChime() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
        // Ignore audio autoplay blocks
    }
}

export function showToast(htmlMessage) {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = htmlMessage;
    container.appendChild(toast);
    playAlertChime();
    setTimeout(() => toast.remove(), 6000);
}

export function createSparklineSVG(prices, isPositive) {
    if (!prices || prices.length < 2) return '';
    const width = 100;
    const height = 30;
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = max - min || 1;

    const points = prices.map((val, idx) => {
        const x = (idx / (prices.length - 1)) * width;
        const y = height - ((val - min) / range) * (height - 4) - 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');

    const color = isPositive ? '#10b981' : '#ef4444';
    return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <polyline fill="none" stroke="${color}" stroke-width="1.8" points="${points}" />
    </svg>`;
}

export function renderTickerTape(coins, currency) {
    const top12 = coins.slice(0, 12);
    const itemsHTML = top12.map(c => {
        const chg = c.price_change_percentage_24h || 0;
        const cls = chg >= 0 ? 'positive' : 'negative';
        return `<span class="ticker-item" data-coin-id="${c.id}" data-coin-label="${c.name} (${c.symbol.toUpperCase()})">
            <strong>${c.symbol.toUpperCase()}</strong> ${formatMoney(c.current_price, currency)}
            <span class="${cls}">(${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%)</span>
        </span>`;
    }).join('');

    document.getElementById('tickerTape').innerHTML = itemsHTML + itemsHTML;
}

export function renderKPIs(coins, currency) {
    if (!coins.length) return;

    const totalMcap = coins.reduce((sum, c) => sum + (c.market_cap || 0), 0);
    const totalVol = coins.reduce((sum, c) => sum + (c.total_volume || 0), 0);
    const topGainer = [...coins].sort((a, b) => (b.price_change_percentage_24h || 0) - (a.price_change_percentage_24h || 0))[0];

    const greenCount = coins.filter(c => (c.price_change_percentage_24h || 0) > 0).length;
    const score = Math.round((greenCount / coins.length) * 100);

    let label = 'Neutral';
    if (score >= 70) label = 'Extreme Greed';
    else if (score >= 55) label = 'Bullish';
    else if (score <= 30) label = 'Extreme Fear';
    else if (score <= 45) label = 'Bearish';

    document.getElementById('kpiMarketCap').textContent = formatMoney(totalMcap, currency);
    document.getElementById('kpiVolume').textContent = formatMoney(totalVol, currency);
    document.getElementById('kpiGainer').textContent = `${topGainer.symbol.toUpperCase()} (+${topGainer.price_change_percentage_24h?.toFixed(2)}%)`;
    document.getElementById('kpiSentiment').textContent = `${score}/100 (${label})`;
    document.getElementById('sentimentNeedle').style.left = `${score}%`;
}

export function renderPriceChart(prices, currency, chartDays) {
    const ctx = document.getElementById('priceChart').getContext('2d');
    const labels = prices.map(p => {
        const d = new Date(p[0]);
        return chartDays === '1'
            ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    });

    const values = prices.map(p => p[1]);
    const isUp = values[values.length - 1] >= values[0];
    const color = isUp ? '#10b981' : '#ef4444';

    if (chartInstance) {
        chartInstance.destroy();
    }

    const gradient = ctx.createLinearGradient(0, 0, 0, 290);
    gradient.addColorStop(0, isUp ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)');
    gradient.addColorStop(1, 'rgba(9, 13, 22, 0.0)');

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data: values,
                borderColor: color,
                backgroundColor: gradient,
                borderWidth: 2.2,
                pointRadius: 0,
                pointHoverRadius: 5,
                fill: true,
                tension: 0.25
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: c => `Price: ${formatMoney(c.parsed.y, currency)}`
                    }
                }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: '#9ca3af', maxTicksLimit: 8 } },
                y: { grid: { color: '#1f2937' }, ticks: { color: '#9ca3af', callback: v => formatMoney(v, currency) } }
            }
        }
    });
}