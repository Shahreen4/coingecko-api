# ⚡ NexusCrypto Terminal — Live CoinGecko Dashboard

A real-time, modular cryptocurrency market analytics dashboard powered by the **CoinGecko Public/Demo REST API**, built with semantic HTML5, modern CSS3, and ES6 JavaScript modules.

## 🚀 Features

- **Live Auto-Polling Stream:** Synchronizes market prices, 24h changes, volumes, and market caps every 30 seconds with a visual progress bar and row-flash highlights.
- **Scrolling Market Ticker:** Live marquee stream of top cryptocurrencies that pauses on hover and opens charts on click.
- **Interactive Historical Charts:** Powered by Chart.js with dynamic 24H, 7D, 30D, and 90D timeframes.
- **Inline 7-Day Sparklines:** Lightweight SVG trendlines rendered inside every row without extra API calls.
- **Persistent Watchlist & Smart Tabs:** Star (`★`) favorite assets (saved in `localStorage`) and switch between **All Markets**, **Watchlist**, **Top Gainers**, and **Top Losers**.
- **Live Crypto Converter & Price Alerts:** Convert crypto to multiple fiat currencies (`USD`, `EUR`, `GBP`, `PKR`, `INR`, `AED`) and set target price alerts with toast notifications and Web Audio chimes.

## 📁 Project Architecture

```text
nexus-crypto-dashboard/
├── index.html          # Semantic HTML layout
├── css/
│   └── style.css       # Responsive dark terminal UI & animations
├── js/
│   ├── api.js          # CoinGecko API service & HTTP 429 rate-limit handling
│   ├── ui.js           # DOM rendering, SVG sparklines, Chart.js & Web Audio
│   └── app.js          # Application state, polling timer & event delegation
└── README.md           # Documentation