import { getMarketData, getCoinHistory } from './api.js';
import {
    formatMoney,
    showToast,
    createSparklineSVG,
    renderTickerTape,
    renderKPIs,
    renderPriceChart
} from './ui.js';

const POLL_SECONDS = 30;

const state = {
    coins: [],
    currency: 'usd',
    selectedCoinId: 'bitcoin',
    selectedCoinName: 'Bitcoin (BTC)',
    chartDays: '7',
    activeTab: 'all',
    sortKey: 'market_cap_rank',
    sortAsc: true,
    watchlist: JSON.parse(localStorage.getItem('nexus_watchlist') || '["bitcoin","ethereum","solana"]'),
    alerts: JSON.parse(localStorage.getItem('nexus_alerts') || '[]'),
    countdown: POLL_SECONDS
};

// ==========================================
// DATA SYNC & CHART LOADING
// ==========================================
async function syncMarketData(isAutoRefresh = false) {
    const refreshBtn = document.getElementById('refreshBtn');
    const errBanner = document.getElementById('errorBanner');
    const apiKey = document.getElementById('apiKeyInput').value;

    try {
        refreshBtn.disabled = true;
        const data = await getMarketData(state.currency, apiKey);
        state.coins = data;
        errBanner.style.display = 'none';

        renderTickerTape(data, state.currency);
        renderKPIs(data, state.currency);
        populateToolDropdowns(data);
        updateConverter();
        evaluatePriceAlerts(data);
        renderMarketTable(isAutoRefresh);

        document.getElementById('lastUpdated').textContent = `Last synced: ${new Date().toLocaleTimeString()}`;
        state.countdown = POLL_SECONDS;
    } catch (err) {
        errBanner.textContent = `⚠️ ${err.message}`;
        errBanner.style.display = 'block';
    } finally {
        refreshBtn.disabled = false;
    }
}

async function loadSelectedChart() {
    const apiKey = document.getElementById('apiKeyInput').value;
    const timeframeLabel = state.chartDays === '1' ? '24H' : `${state.chartDays}D`;
    document.getElementById('chartTitle').textContent = `${state.selectedCoinName} — ${timeframeLabel} Trajectory`;

    try {
        const prices = await getCoinHistory(state.selectedCoinId, state.currency, state.chartDays, apiKey);
        renderPriceChart(prices, state.currency, state.chartDays);
    } catch (err) {
        console.warn(err.message);
    }
}

function selectCoin(coinId, label) {
    state.selectedCoinId = coinId;
    state.selectedCoinName = label;
    renderMarketTable(false);
    loadSelectedChart();
}

// ==========================================
// SIDEBAR WIDGETS (CONVERTER & ALERTS)
// ==========================================
function populateToolDropdowns(coins) {
    const convSel = document.getElementById('convCoinSelect');
    const alertSel = document.getElementById('alertCoinSelect');
    if (convSel.options.length > 0) return;

    const optionsHTML = coins
        .map(c => `<option value="${c.id}">${c.symbol.toUpperCase()} - ${c.name}</option>`)
        .join('');

    convSel.innerHTML = optionsHTML;
    alertSel.innerHTML = optionsHTML;
}

function updateConverter() {
    const amount = parseFloat(document.getElementById('convAmount').value) || 0;
    const coinId = document.getElementById('convCoinSelect').value;
    const coin = state.coins.find(c => c.id === coinId);
    if (!coin) return;

    const total = amount * coin.current_price;
    document.getElementById('convResult').textContent = `= ${formatMoney(total, state.currency)}`;
}

function renderAlertsList() {
    const list = document.getElementById('alertList');
    if (!state.alerts.length) {
        list.innerHTML = `<small class="subtitle">No active price alerts set.</small>`;
        return;
    }

    list.innerHTML = state.alerts.map((a, idx) => `
        <div class="alert-item">
            <span><strong>${a.symbol.toUpperCase()}</strong> reaches <strong>${formatMoney(a.target, state.currency)}</strong></span>
            <button class="remove-alert-btn" data-remove-idx="${idx}">✕</button>
        </div>
    `).join('');
}

function evaluatePriceAlerts(coins) {
    let triggered = false;
    state.alerts = state.alerts.filter(alert => {
        const coin = coins.find(c => c.id === alert.coinId);
        if (!coin) return true;

        const hit = alert.direction === 'above'
            ? coin.current_price >= alert.target
            : coin.current_price <= alert.target;

        if (hit) {
            showToast(`🔔 <strong>Price Alert!</strong> ${coin.name} hit <strong>${formatMoney(coin.current_price, state.currency)}</strong>`);
            triggered = true;
            return false;
        }
        return true;
    });

    if (triggered) {
        localStorage.setItem('nexus_alerts', JSON.stringify(state.alerts));
        renderAlertsList();
    }
}

// ==========================================
// TABLE RENDERING & FILTERING
// ==========================================
function toggleWatchlist(coinId) {
    if (state.watchlist.includes(coinId)) {
        state.watchlist = state.watchlist.filter(id => id !== coinId);
    } else {
        state.watchlist.push(coinId);
    }
    localStorage.setItem('nexus_watchlist', JSON.stringify(state.watchlist));
    renderMarketTable(false);
}

function renderMarketTable(flash = false) {
    document.getElementById('watchCount').textContent = state.watchlist.length;
    const query = document.getElementById('searchInput').value.toLowerCase().trim();

    let list = [...state.coins];

    if (state.activeTab === 'watchlist') {
        list = list.filter(c => state.watchlist.includes(c.id));
    } else if (state.activeTab === 'gainers') {
        list = list
            .filter(c => (c.price_change_percentage_24h || 0) > 0)
            .sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
    } else if (state.activeTab === 'losers') {
        list = list
            .filter(c => (c.price_change_percentage_24h || 0) < 0)
            .sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);
    }

    if (query) {
        list = list.filter(c => c.name.toLowerCase().includes(query) || c.symbol.toLowerCase().includes(query));
    }

    if (state.activeTab === 'all' || state.activeTab === 'watchlist') {
        list.sort((a, b) => {
            const valA = a[state.sortKey];
            const valB = b[state.sortKey];
            if (typeof valA === 'string') {
                return state.sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
            }
            return state.sortAsc ? valA - valB : valB - valA;
        });
    }

    const tbody = document.getElementById('cryptoTableBody');
    if (!list.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="loading-cell">No cryptocurrencies found in this view.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(coin => {
        const chg = coin.price_change_percentage_24h || 0;
        const isPos = chg >= 0;
        const isStarred = state.watchlist.includes(coin.id);
        const sparkPrices = coin.sparkline_in_7d?.price || [];
        const is7dPos = sparkPrices.length > 1 ? sparkPrices[sparkPrices.length - 1] >= sparkPrices[0] : isPos;
        const label = `${coin.name} (${coin.symbol.toUpperCase()})`;

        return `
            <tr class="${coin.id === state.selectedCoinId ? 'active-row' : ''} ${flash ? 'updated-flash' : ''}"
                data-coin-id="${coin.id}" data-coin-label="${label}">
                <td>
                    <button class="star-btn ${isStarred ? 'starred' : ''}" data-star-id="${coin.id}">★</button>
                </td>
                <td>${coin.market_cap_rank}</td>
                <td>
                    <div class="coin-cell">
                        <img src="${coin.image}" alt="${coin.name}" loading="lazy">
                        <div>
                            <strong>${coin.name}</strong>
                            <div class="coin-symbol">${coin.symbol.toUpperCase()}</div>
                        </div>
                    </div>
                </td>
                <td><strong>${formatMoney(coin.current_price, state.currency)}</strong></td>
                <td class="${isPos ? 'positive' : 'negative'}">${isPos ? '▲' : '▼'} ${Math.abs(chg).toFixed(2)}%</td>
                <td>${createSparklineSVG(sparkPrices, is7dPos)}</td>
                <td>${formatMoney(coin.market_cap, state.currency)}</td>
                <td>${formatMoney(coin.total_volume, state.currency)}</td>
            </tr>
        `;
    }).join('');
}

// ==========================================
// EVENT LISTENERS (DELEGATED & DIRECT)
// ==========================================
function setupEventListeners() {
    // Table Row Clicks & Star Watchlist Clicks
    document.getElementById('cryptoTableBody').addEventListener('click', (e) => {
        const starBtn = e.target.closest('.star-btn');
        if (starBtn) {
            e.stopPropagation();
            toggleWatchlist(starBtn.dataset.starId);
            return;
        }
        const row = e.target.closest('tr[data-coin-id]');
        if (row) {
            selectCoin(row.dataset.coinId, row.dataset.coinLabel);
        }
    });

    // Ticker Tape Clicks
    document.getElementById('tickerTape').addEventListener('click', (e) => {
        const item = e.target.closest('.ticker-item[data-coin-id]');
        if (item) {
            selectCoin(item.dataset.coinId, item.dataset.coinLabel);
        }
    });

    // Table Column Header Sorting
    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const key = th.dataset.sort;
            if (state.sortKey === key) {
                state.sortAsc = !state.sortAsc;
            } else {
                state.sortKey = key;
                state.sortAsc = key === 'market_cap_rank' || key === 'name';
            }
            renderMarketTable(false);
        });
    });

    // Filter Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.activeTab = btn.dataset.tab;
            renderMarketTable(false);
        });
    });

    // Search & Converter
    document.getElementById('searchInput').addEventListener('input', () => renderMarketTable(false));
    document.getElementById('convAmount').addEventListener('input', updateConverter);
    document.getElementById('convCoinSelect').addEventListener('change', updateConverter);

    // Currency & Chart Timeframe
    document.getElementById('currencySelect').addEventListener('change', (e) => {
        state.currency = e.target.value;
        syncMarketData(false);
        loadSelectedChart();
    });

    document.getElementById('daysSelect').addEventListener('change', (e) => {
        state.chartDays = e.target.value;
        loadSelectedChart();
    });

    // Manual Refresh
    document.getElementById('refreshBtn').addEventListener('click', () => syncMarketData(true));

    // Add & Remove Price Alerts
    document.getElementById('addAlertBtn').addEventListener('click', () => {
        const coinId = document.getElementById('alertCoinSelect').value;
        const target = parseFloat(document.getElementById('alertTargetInput').value);
        const coin = state.coins.find(c => c.id === coinId);
        if (!coin || isNaN(target) || target <= 0) return;

        state.alerts.push({
            coinId,
            symbol: coin.symbol,
            target,
            direction: target >= coin.current_price ? 'above' : 'below'
        });
        localStorage.setItem('nexus_alerts', JSON.stringify(state.alerts));
        document.getElementById('alertTargetInput').value = '';
        renderAlertsList();
    });

    document.getElementById('alertList').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-remove-idx]');
        if (btn) {
            state.alerts.splice(Number(btn.dataset.removeIdx), 1);
            localStorage.setItem('nexus_alerts', JSON.stringify(state.alerts));
            renderAlertsList();
        }
    });
}

// ==========================================
// INITIALIZE APPLICATION
// ==========================================
function init() {
    setupEventListeners();
    renderAlertsList();
    syncMarketData(false);
    loadSelectedChart();

    setInterval(() => {
        state.countdown--;
        if (state.countdown <= 0) {
            state.countdown = POLL_SECONDS;
            syncMarketData(true);
        }
        document.getElementById('countdownText').textContent = `Auto-sync in ${state.countdown}s`;
        document.getElementById('syncProgress').style.width = `${(state.countdown / POLL_SECONDS) * 100}%`;
    }, 1000);
}

init();