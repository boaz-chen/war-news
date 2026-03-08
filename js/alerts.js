// Real-time alert system with Leaflet.js map
const AlertMap = {
    map: null,
    alertMarkers: [],
    pollInterval: 5000, // 5 seconds
    pollTimer: null,
    isConnected: false,

    // Known city coordinates (major Israeli cities + Iran targets)
    cityCoords: {
        // Israel - North
        'חיפה': [32.794, 34.989], 'עכו': [32.928, 35.084], 'נהריה': [33.005, 35.093],
        'צפת': [32.965, 35.496], 'טבריה': [32.796, 35.530], 'כרמיאל': [32.919, 35.300],
        'קריית שמונה': [33.208, 35.573], 'מעלות': [33.017, 35.273],
        'עפולה': [32.607, 35.289], 'נצרת': [32.699, 35.303],
        // Israel - Center
        'תל אביב': [32.085, 34.781], 'רמת גן': [32.082, 34.812],
        'פתח תקווה': [32.087, 34.886], 'ראשון לציון': [31.971, 34.789],
        'חולון': [32.016, 34.779], 'בני ברק': [32.083, 34.834],
        'נתניה': [32.333, 34.858], 'הרצליה': [32.166, 34.846],
        'רעננה': [32.184, 34.871], 'כפר סבא': [32.175, 34.907],
        'הוד השרון': [32.154, 34.888], 'רמת השרון': [32.146, 34.839],
        'גבעתיים': [32.072, 34.810], 'בת ים': [32.017, 34.751],
        // Israel - Jerusalem
        'ירושלים': [31.769, 35.216], 'בית שמש': [31.747, 34.988],
        'מעלה אדומים': [31.773, 35.296], 'מודיעין': [31.897, 35.010],
        // Israel - South
        'באר שבע': [31.252, 34.791], 'אשדוד': [31.801, 34.649],
        'אשקלון': [31.668, 34.574], 'שדרות': [31.525, 34.596],
        'נתיבות': [31.421, 34.588], 'אופקים': [31.316, 34.619],
        'קריית גת': [31.610, 34.764], 'דימונה': [31.069, 35.033],
        'אילת': [29.558, 34.948], 'ערד': [31.258, 35.213],
        // Gaza envelope
        'עוטף עזה': [31.45, 34.45], 'ניר עם': [31.477, 34.433],
        'כיסופים': [31.377, 34.398], 'נחל עוז': [31.487, 34.457],
        // Israel - Golan
        'קצרין': [32.993, 35.690], 'רמת הגולן': [33.10, 35.75],
        // Iran - major cities
        'טהרן': [35.689, 51.389], 'אספהאן': [32.652, 51.676],
        'שיראז': [29.591, 52.583], 'טבריז': [38.080, 46.291],
        'בושהר': [28.968, 50.838], 'נתנז': [33.512, 51.871],
    },

    // Dark map tiles for war room aesthetic
    tileLayers: {
        dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
        light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    },

    init() {
        this.createMap();
        this.addStaticMarkers();
        this.startPolling();
    },

    createMap() {
        this.map = L.map('tacticalMap', {
            center: [32.0, 45.0],
            zoom: 5,
            zoomControl: false,
            attributionControl: false,
        });

        L.control.zoom({ position: 'topright' }).addTo(this.map);

        this.tileLayer = L.tileLayer(this.tileLayers.dark, {
            maxZoom: 18,
            opacity: 0.85,
        }).addTo(this.map);

        // Add a subtle attribution
        L.control.attribution({ prefix: false, position: 'bottomleft' })
            .addAttribution('© OpenStreetMap © CARTO')
            .addTo(this.map);
    },

    updateTileTheme(theme) {
        const url = theme === 'light' ? this.tileLayers.light : this.tileLayers.dark;
        this.tileLayer.setUrl(url);
    },

    addStaticMarkers() {
        // Israel marker
        const israelIcon = L.divIcon({
            className: 'country-marker',
            html: '<div class="country-label israel-label">🇮🇱 ISRAEL</div>',
            iconSize: [80, 24],
        });
        L.marker([31.5, 34.8], { icon: israelIcon }).addTo(this.map);

        // Iran marker
        const iranIcon = L.divIcon({
            className: 'country-marker',
            html: '<div class="country-label iran-label">🇮🇷 IRAN</div>',
            iconSize: [80, 24],
        });
        L.marker([33.5, 52.0], { icon: iranIcon }).addTo(this.map);
    },

    async startPolling() {
        await this.fetchAlerts();
        this.pollTimer = setInterval(() => this.fetchAlerts(), this.pollInterval);
    },

    async fetchAlerts() {
        try {
            // Pikud HaOref official endpoint
            const resp = await fetch('https://www.oref.org.il/WarningMessages/alert/alerts.json', {
                headers: {
                    'X-Requested-With': 'XMLHttpRequest',
                    'Referer': 'https://www.oref.org.il/',
                },
                cache: 'no-store',
            });

            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

            const text = await resp.text();
            if (!text || text.trim() === '') {
                // Empty = no active alerts
                this.setStatus('online', 'NO ACTIVE ALERTS');
                this.clearAlerts();
                return;
            }

            const data = JSON.parse(text);
            this.isConnected = true;

            if (data && data.data && data.data.length > 0) {
                this.processAlerts(data.data);
            } else if (Array.isArray(data) && data.length > 0) {
                this.processAlerts(data);
            } else {
                this.setStatus('online', 'NO ACTIVE ALERTS');
                this.clearAlerts();
            }
        } catch (err) {
            // CORS or geo-restriction — expected from outside Israel
            if (!this.isConnected) {
                this.setStatus('warning', 'ISRAELI IP REQUIRED');
            }
            console.debug('Alert fetch:', err.message);
        }
    },

    processAlerts(alerts) {
        this.clearAlerts();

        const cities = [];
        alerts.forEach(alert => {
            const cityList = alert.data || alert.cities || [];
            const title = alert.title || alert.alertType || 'התרעה';
            (Array.isArray(cityList) ? cityList : [cityList]).forEach(city => {
                if (city && this.cityCoords[city]) {
                    cities.push({ name: city, coords: this.cityCoords[city], type: title });
                }
            });
        });

        if (cities.length > 0) {
            this.setStatus('offline', `🔴 ${cities.length} ALERTS ACTIVE`);
            document.getElementById('activeAlertCount').textContent = `${cities.length} ACTIVE`;

            cities.forEach(city => this.addAlertMarker(city));

            // Zoom to alerts
            if (cities.length === 1) {
                this.map.flyTo(cities[0].coords, 10, { duration: 1.5 });
            } else {
                const bounds = L.latLngBounds(cities.map(c => c.coords));
                this.map.flyToBounds(bounds, { padding: [30, 30], duration: 1.5 });
            }

            // Update ticker
            const tickerEl = document.getElementById('tickerText');
            if (tickerEl) {
                const alertText = cities.map(c => `🔴 ${c.type}: ${c.name}`).join('  ◆  ');
                tickerEl.textContent = alertText;
            }

            // Flash the alert ticker
            document.querySelector('.alert-ticker')?.classList.add('alert-active');
        }
    },

    addAlertMarker(city) {
        // Pulsing red circle
        const pulseIcon = L.divIcon({
            className: 'alert-marker-container',
            html: `
                <div class="alert-pulse-ring"></div>
                <div class="alert-pulse-ring ring-2"></div>
                <div class="alert-pulse-dot"></div>
                <div class="alert-label">${city.name}</div>
            `,
            iconSize: [120, 120],
            iconAnchor: [60, 60],
        });

        const marker = L.marker(city.coords, { icon: pulseIcon }).addTo(this.map);
        this.alertMarkers.push(marker);
    },

    clearAlerts() {
        this.alertMarkers.forEach(m => this.map.removeLayer(m));
        this.alertMarkers = [];
        document.getElementById('activeAlertCount').textContent = '0 ACTIVE';
        document.querySelector('.alert-ticker')?.classList.remove('alert-active');
    },

    setStatus(status, text) {
        const dot = document.getElementById('alertStatusDot');
        const label = document.getElementById('alertStatusText');
        if (dot) {
            dot.className = `status-dot ${status}`;
        }
        if (label) label.textContent = text;
    },

    // Fly to a location when user clicks a news item
    focusMarker: null,
    flyToLocation(coords, cityName) {
        // Remove previous focus marker
        if (this.focusMarker) {
            this.map.removeLayer(this.focusMarker);
        }

        // Add a temporary highlight marker
        const focusIcon = L.divIcon({
            className: 'alert-marker-container',
            html: `
                <div class="focus-pulse-ring"></div>
                <div class="focus-dot"></div>
                <div class="focus-label">${cityName}</div>
            `,
            iconSize: [100, 100],
            iconAnchor: [50, 50],
        });

        this.focusMarker = L.marker(coords, { icon: focusIcon }).addTo(this.map);
        this.map.flyTo(coords, 10, { duration: 1.2 });

        // Remove after 8 seconds
        setTimeout(() => {
            if (this.focusMarker) {
                this.map.removeLayer(this.focusMarker);
                this.focusMarker = null;
            }
        }, 8000);

        // Scroll map into view
        document.getElementById('tacticalMap')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
};
