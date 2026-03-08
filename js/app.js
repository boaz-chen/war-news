// Main app initialization
const App = {
    REFRESH_INTERVAL: 5 * 60 * 1000,
    countdown: 300,

    init() {
        AlertMap.init();
        NewsManager.init();
        TelegramManager.init();

        this.bindEvents();
        this.startRefreshTimer();
        this.startTickerClock();
        this.updateLastUpdate();
    },

    bindEvents() {
        document.getElementById('refreshBtn')?.addEventListener('click', () => {
            this.manualRefresh();
        });
    },

    async manualRefresh() {
        const btn = document.getElementById('refreshBtn');
        if (btn) btn.classList.add('spinning');

        await NewsManager.fetchAll();
        this.updateLastUpdate();
        this.updateStats();
        this.resetTimer();

        if (btn) setTimeout(() => btn.classList.remove('spinning'), 600);
    },

    startRefreshTimer() {
        this.countdown = 300;
        this.updateTimerDisplay();

        setInterval(() => {
            this.countdown--;
            this.updateTimerDisplay();
            if (this.countdown <= 0) {
                this.manualRefresh();
            }
        }, 1000);
    },

    resetTimer() {
        this.countdown = 300;
    },

    updateTimerDisplay() {
        const el = document.getElementById('refreshTimer');
        if (el) {
            const min = Math.floor(this.countdown / 60);
            const sec = this.countdown % 60;
            el.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
        }
    },

    startTickerClock() {
        const el = document.getElementById('tickerTime');
        if (!el) return;
        const update = () => {
            el.textContent = new Date().toLocaleTimeString('he-IL', {
                hour: '2-digit', minute: '2-digit', second: '2-digit'
            });
        };
        update();
        setInterval(update, 1000);
    },

    updateStats() {
        const total = NewsManager.allArticles.length;

        // Update ticker with latest headline
        if (total > 0) {
            const headlines = NewsManager.allArticles.slice(0, 5).map(a => `${a.sourceName}: ${a.title}`);
            const tickerEl = document.getElementById('tickerText');
            if (tickerEl) tickerEl.textContent = headlines.join('  ◆  ');
        }
    },

    updateLastUpdate() {
        const el = document.getElementById('lastUpdate');
        if (el) {
            el.textContent = new Date().toLocaleTimeString('he-IL', {
                hour: '2-digit', minute: '2-digit', second: '2-digit'
            });
        }
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
