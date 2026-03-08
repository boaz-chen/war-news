// News fetching via rss2json.com
const NewsManager = {
    RSS2JSON_BASE: 'https://api.rss2json.com/v1/api.json?rss_url=',

    feeds: [
        { id: 'ynet', name: 'Ynet', url: 'https://www.ynet.co.il/Integration/StoryRss2.xml' },
        { id: 'walla', name: 'Walla', url: 'https://rss.walla.co.il/feed/1' },
        { id: 'maariv', name: 'מעריב', url: 'https://www.maariv.co.il/Rss/RssFeedsMivzakChadashot' },
        { id: 'israelhayom', name: 'ישראל היום', url: 'https://www.israelhayom.co.il/rss.xml' },
    ],

    // Security/defense keywords for filtering
    securityKeywords: [
        // Military & IDF
        'צבא', 'צה"ל', 'צהל', 'חייל', 'חיילים', 'מילואים', 'צבאי', 'צבאית',
        'לוחם', 'לוחמים', 'קצין', 'מפקד', 'חיל האוויר', 'חיל הים', 'שריון',
        'דובר צה', 'מטכ"ל', 'רמטכ"ל', 'אלוף', 'תא"ל', 'סא"ל',
        // Security & defense
        'ביטחון', 'ביטחוני', 'מלחמה', 'לחימה', 'קרב', 'מבצע', 'פעולה צבאית',
        'התגוננות', 'הגנה', 'שב"כ', 'שבכ', 'מוסד', 'מודיעין', 'ריגול',
        // Weapons & systems
        'טיל', 'טילים', 'רקטה', 'רקטות', 'מל"ט', 'כטב"ם', 'כטבם', 'מזל"ט',
        'כיפת ברזל', 'חץ', 'קלע דוד', 'נשק', 'תחמושת', 'חומרי נפץ',
        'ירי', 'הפגזה', 'הפצצה', 'תקיפה', 'הפצצת', 'ירוט', 'יירוט',
        // Terror & violence
        'טרור', 'פיגוע', 'מחבל', 'מחבלים', 'חוליה', 'דקירה', 'ירי', 'אירוע ירי',
        'חטיפה', 'חטופים', 'שבויים', 'בן ערובה', 'עצור ביטחוני',
        // Organizations
        'חמאס', 'חיזבאללה', 'חיזבללה', 'דאעש', 'ג\'יהאד', "ג'יהאד", 'פתח',
        'חות\'י', "חות'י", 'חותי', 'משמרות המהפכה', 'פלסטיני',
        // Countries & regions
        'איראן', 'אירני', 'עזה', 'רצועת עזה', 'לבנון', 'סוריה', 'תימן',
        'עיראק', 'יהודה ושומרון', 'גדה', 'שטחים', 'גולן', 'גבול',
        // Home Front
        'פיקוד העורף', 'עורף', 'אזעקה', 'אזעקות', 'התרעה', 'מרחב מוגן',
        'מקלט', 'עוטף', 'עוטף עזה', 'מנהרה', 'מנהרות',
        // Diplomacy & geopolitics
        'גרעין', 'גרעיני', 'העשרה', 'אורניום', 'סנקציות', 'הסכם', 'נורמליזציה',
        'או"ם', 'מועצת הביטחון', 'נאט"ו',
        // Events
        'פצוע', 'פצועים', 'הרוג', 'הרוגים', 'נפגע', 'נפגעים', 'חלל', 'חללים',
        'פינוי', 'חילוץ', 'סיוע', 'הומניטרי',
        // General conflict
        'עימות', 'הסלמה', 'הפסקת אש', 'עסקה', 'שחרור', 'מו"מ',
        'כוח', 'כוחות', 'סיור', 'פשיטה', 'מעצר', 'מעצרים',
        'חשוד', 'חשודים', 'נשק', 'משטרה צבאית',
    ],

    allArticles: [],
    activeFilter: 'all',

    async init() {
        this.bindEvents();
        await this.fetchAll();
    },

    bindEvents() {
        document.getElementById('sourceTabs')?.addEventListener('click', (e) => {
            const tab = e.target.closest('.source-tab');
            if (!tab) return;
            document.querySelectorAll('.source-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            this.activeFilter = tab.dataset.source;
            this.render();
        });

        document.getElementById('retryBtn')?.addEventListener('click', () => this.fetchAll());
    },

    isSecurityRelated(article) {
        const text = (article.title + ' ' + article.description).toLowerCase();
        return this.securityKeywords.some(kw => text.includes(kw.toLowerCase()));
    },

    // Find a location mentioned in the article that exists in our coordinate map
    findLocation(article) {
        if (!AlertMap || !AlertMap.cityCoords) return null;
        const text = article.title + ' ' + (article.description || '');
        for (const city of Object.keys(AlertMap.cityCoords)) {
            if (text.includes(city)) {
                return { name: city, coords: AlertMap.cityCoords[city] };
            }
        }
        return null;
    },

    async fetchFeed(feed) {
        try {
            const url = this.RSS2JSON_BASE + encodeURIComponent(feed.url);
            const resp = await fetch(url);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const data = await resp.json();

            if (data.status !== 'ok' || !data.items) return [];

            return data.items.map(item => ({
                source: feed.id,
                sourceName: feed.name,
                title: this.cleanText(item.title),
                description: this.cleanText(item.description || item.content || ''),
                link: item.link,
                pubDate: new Date(item.pubDate),
            }));
        } catch (err) {
            console.warn(`Failed to fetch ${feed.name}:`, err);
            return [];
        }
    },

    async fetchAll() {
        this.showLoading(true);
        this.showError(false);

        const results = await Promise.allSettled(
            this.feeds.map(feed => this.fetchFeed(feed))
        );

        const allRaw = results
            .filter(r => r.status === 'fulfilled')
            .flatMap(r => r.value)
            .sort((a, b) => b.pubDate - a.pubDate);

        // Filter to security-related items only
        this.allArticles = allRaw.filter(a => this.isSecurityRelated(a));

        this.showLoading(false);

        if (this.allArticles.length === 0) {
            this.showError(true);
        } else {
            this.render();
        }

        if (typeof App !== 'undefined' && App.updateStats) {
            App.updateStats();
        }
    },

    render() {
        const container = document.getElementById('newsContainer');
        if (!container) return;

        container.querySelectorAll('.news-card').forEach(el => el.remove());

        const articles = this.activeFilter === 'all'
            ? this.allArticles
            : this.allArticles.filter(a => a.source === this.activeFilter);

        if (articles.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'news-card';
            empty.innerHTML = '<p style="text-align:center;color:var(--text-muted)">אין חדשות ביטחון להצגה עבור מקור זה</p>';
            container.appendChild(empty);
            return;
        }

        articles.slice(0, 50).forEach(article => {
            const card = document.createElement('div');
            card.className = 'news-card';

            const location = this.findLocation(article);
            if (location) card.classList.add('news-card-locatable');

            card.innerHTML = `
                <div class="news-card-meta">
                    <span class="news-source">${article.sourceName}</span>
                    <span class="news-time">${this.timeAgo(article.pubDate)}</span>
                    ${location ? `<span class="news-location">📍 ${location.name}</span>` : ''}
                </div>
                <h3>${article.title}</h3>
                ${article.description ? `<p>${article.description}</p>` : ''}
            `;

            if (location) {
                card.addEventListener('click', () => {
                    AlertMap.flyToLocation(location.coords, location.name);
                });
            }

            container.appendChild(card);
        });
    },

    showLoading(show) {
        const el = document.getElementById('newsLoading');
        if (el) el.style.display = show ? 'flex' : 'none';
    },

    showError(show) {
        const el = document.getElementById('newsError');
        if (el) el.style.display = show ? 'block' : 'none';
    },

    cleanText(text) {
        if (!text) return '';
        const cleaned = text.replace(/<img[^>]*>/gi, '').replace(/<div[^>]*>.*?<\/div>/gi, '');
        const div = document.createElement('div');
        div.innerHTML = cleaned;
        return div.textContent.trim();
    },

    timeAgo(date) {
        const now = new Date();
        const diff = Math.floor((now - date) / 1000);

        if (diff < 60) return 'עכשיו';
        if (diff < 3600) return `לפני ${Math.floor(diff / 60)} דקות`;
        if (diff < 86400) return `לפני ${Math.floor(diff / 3600)} שעות`;
        return date.toLocaleDateString('he-IL', { day: 'numeric', month: 'short' });
    }
};
