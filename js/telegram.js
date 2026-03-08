// Telegram channel widget integration
const TelegramManager = {
    channels: [
        { id: 'widget-abuali', channel: 'aaborahma', posts: 5 },
        { id: 'widget-idf', channel: 'idabormy', posts: 5 },
        { id: 'widget-tzav8', channel: 'tzabormy', posts: 5 },
    ],

    init() {
        this.channels.forEach(ch => this.embedChannel(ch));
    },

    embedChannel({ id, channel, posts }) {
        const container = document.getElementById(id);
        if (!container) return;

        // Use Telegram's t.me embed via iframes for latest posts
        // Each post gets its own embed widget
        this.fetchLatestPostIds(channel, posts).then(postIds => {
            if (postIds.length === 0) {
                container.innerHTML = `
                    <div style="padding:1.5rem;text-align:center;">
                        <p style="color:var(--text-muted);font-size:0.85rem;">
                            📱 צפה בערוץ ישירות
                        </p>
                        <a href="https://t.me/${channel}" target="_blank"
                           style="color:var(--accent);text-decoration:none;font-weight:600;">
                            פתח ב-Telegram ↗
                        </a>
                    </div>
                `;
                return;
            }

            postIds.forEach(postId => {
                const wrapper = document.createElement('div');
                wrapper.style.marginBottom = '0.5rem';

                const script = document.createElement('script');
                script.async = true;
                script.src = 'https://telegram.org/js/telegram-widget.js?22';
                script.setAttribute('data-telegram-post', `${channel}/${postId}`);
                script.setAttribute('data-width', '100%');
                script.setAttribute('data-userpic', 'false');
                script.setAttribute('data-color', 'D79921');

                wrapper.appendChild(script);
                container.appendChild(wrapper);
            });
        });
    },

    async fetchLatestPostIds(channel, count) {
        // Try to discover latest post IDs by probing t.me
        // Telegram post embeds use sequential IDs, so we probe recent ones
        try {
            // Probe a high number to find the latest post, then work backwards
            // We'll try a range approach - start from a reasonable recent ID
            const probeResp = await fetch(`https://t.me/${channel}?embed=1&mode=tme`, {
                mode: 'no-cors'
            }).catch(() => null);

            // Since we can't reliably get the latest ID via CORS,
            // we'll use a fallback: embed the channel preview link instead
            return this.fallbackEmbed(channel, count);
        } catch {
            return this.fallbackEmbed(channel, count);
        }
    },

    fallbackEmbed(channel, count) {
        // Return empty to trigger the direct link fallback
        // Telegram widgets require known post IDs which we can't discover client-side
        return [];
    }
};
