// Theme management
const ThemeManager = {
    STORAGE_KEY: 'war-news-theme',
    themes: ['dark-red', 'dark-blue', 'light'],

    init() {
        const saved = localStorage.getItem(this.STORAGE_KEY);
        if (saved && this.themes.includes(saved)) {
            this.apply(saved);
        }
        this.bindEvents();
    },

    apply(theme) {
        document.body.setAttribute('data-theme', theme);
        localStorage.setItem(this.STORAGE_KEY, theme);

        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === theme);
        });

        // Update map tiles if map is initialized
        if (typeof AlertMap !== 'undefined' && AlertMap.map) {
            AlertMap.updateTileTheme(theme);
        }
    },

    bindEvents() {
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => this.apply(btn.dataset.theme));
        });
    }
};
