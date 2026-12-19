// The markets table iframe reports its own height (on load, on resize, after sorting)
window.addEventListener('message', function (e) {
  if (!e.data) return;
  const mf = document.getElementById('markets-table');
  if (!mf) return;
  if (e.data.type === 'mk-height') mf.style.height = (e.data.h + 10) + 'px';
  if (e.data.type === 'mk-ready') postScroll();
});

// Feed the table our scroll position so it can keep its header row visible.
// Needed when the page is opened from disk (file://), where the frame cannot read us.
let mkTicking = false;
function postScroll() {
  mkTicking = false;
  const mf = document.getElementById('markets-table');
  if (!mf || !mf.contentWindow) return;
  mf.contentWindow.postMessage({type: 'mk-scroll', top: mf.getBoundingClientRect().top,
                                vh: window.innerHeight}, '*');
}
function mkTick() {
  if (mkTicking) return;
  mkTicking = true;
  requestAnimationFrame(postScroll);
}
window.addEventListener('scroll', mkTick, {passive: true});
window.addEventListener('resize', mkTick);
window.addEventListener('load', postScroll);

document.addEventListener('DOMContentLoaded', function () {
  const baseUrl = 'https://tame-cap.s3.us-east-1.amazonaws.com/public/TG_PROD/Dashboard/Plot_Universe_Graphs/';

  // Bonds tab: last scrape time, written by bond_yield_curves (needs http, not file://)
  const bondsUpdated = document.getElementById('bonds-updated');
  if (bondsUpdated) {
    fetch('graphs/bond_yield_curves/last_update.html', {cache: 'no-cache'})
      .then(r => r.ok ? r.text() : '')
      .then(t => {
        const [label, iso] = t.trim().split('\n');
        bondsUpdated.textContent = (label || '').trim();
        // green tick / orange / red warning by age vs the twice-daily bond scrape
        const h = (Date.now() - Date.parse(iso)) / 36e5;
        if (isNaN(h)) return;
        const flag = document.createElement('span');
        flag.className = 'fresh ' + (h <= 15 ? 'ok' : h <= 30 ? 'warn' : 'late');
        flag.textContent = h <= 15 ? '✓' : '⚠︎';
        flag.title = 'Updated ' + h.toFixed(1) + ' h ago (green <= 15 h, orange <= 30 h)';
        bondsUpdated.prepend(flag);
      })
      .catch(() => {});
  }

  // Helper to switch active class
  function setActive(buttons, activeBtn) {
    buttons.forEach(b => b.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  // Crypto rainbow chart buttons
  const cryptoBtns = Array.from(document.querySelectorAll('.crypto-tab-btn'));
  const cryptoImg = document.getElementById('crypto-chart');
    // Replace "MTD" and "Previous M" labels with current/previous month in short-month + 2-digit year format (e.g. Feb26)
    if (cryptoBtns.length) {
        const now = new Date();
        const monthAbbr = new Intl.DateTimeFormat('en', { month: 'short' }).format(now);
        const yy = now.getFullYear().toString().slice(-2);
        const mtdLabel = `${monthAbbr}${yy}`;
        const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const prevAbbr = new Intl.DateTimeFormat('en', { month: 'short' }).format(prev);
        const prevLabel = `${prevAbbr}${prev.getFullYear().toString().slice(-2)}`;
        const mtdBtn = cryptoBtns.find(b => b.dataset.period === 'mtd');
        const prevBtn = cryptoBtns.find(b => b.dataset.period === 'previous');
        if (mtdBtn) mtdBtn.textContent = mtdLabel;
        if (prevBtn) prevBtn.textContent = prevLabel;
        // Previous quarter label, e.g. Q3 2026
        const q = Math.floor(now.getMonth() / 3);
        const prevQ = q === 0 ? 4 : q;
        const prevQYear = q === 0 ? now.getFullYear() - 1 : now.getFullYear();
        const prevQBtn = cryptoBtns.find(b => b.dataset.period === 'prevq');
        if (prevQBtn) prevQBtn.textContent = `Q${prevQ} ${prevQYear}`;
    }



  // Price action buttons
  const priceBtns = Array.from(document.querySelectorAll('.price_action-tab-btn'));
  const priceImg = document.getElementById('price-action-chart');
  if (priceBtns.length && priceImg) {
    priceBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        setActive(priceBtns, btn);
        const period = btn.dataset.period.toUpperCase();
        // pattern: price_action_<SYMBOL>_2024 (keep existing pattern)
        priceImg.src = baseUrl + `price_action_${period}_2024`;
      });
    });
  }
});
// Tab switching
function showTab(tabName) {
    const contents = document.querySelectorAll('.tab-content');
    contents.forEach(content => content.classList.remove('active'));
    
    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => tab.classList.remove('active'));
    
    document.getElementById(tabName).classList.add('active');
    event.target.classList.add('active');

    // Markets table iframe loads while hidden (height 0) - resize once visible
    if (tabName === 'markets') {
        const mf = document.getElementById('markets-table');
        if (mf && mf.contentWindow && mf.contentWindow.document.body) {
            mf.style.height = (mf.contentWindow.document.body.scrollHeight + 20) + 'px';
        }
    }

    // Plotly charts must not render inside a hidden iframe (labels get dropped,
    // sizing breaks). Charts use data-src and only load once their tab is shown.
    document.querySelectorAll('#' + tabName + ' iframe[data-src]').forEach(function (f) {
        if (!f.src) f.src = f.dataset.src;
    });

    // Already-loaded charts: fire a resize inside the iframe so they refit
    document.querySelectorAll('#' + tabName + ' iframe').forEach(function (f) {
        try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {}
    });
}

// Crypto period switching

// Crypto tabs
document.querySelectorAll('.crypto-tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const period = this.dataset.period;
        showCryptoPeriod(period, this);
    });
});

function showCryptoPeriod(period, btn) {
    const urls = {
        'today': 'today_performance_rainbow',
        'yesterday': 'yesterday_performance_rainbow',
        'mtd': 'mtd_performance_rainbow',
        'previous': 'prev_m_performance_rainbow',
        'ytd': 'ytd_performance_rainbow',
        '2025': 'year_2025_performance_rainbow',
        '2024': 'year_2024_performance_rainbow'
    };
    const SEB = 'https://tame-cap.s3.amazonaws.com/public/SEB/Dashboard/Plot_Universe_Graphs/';
    const full = {
        'qtd': SEB + 'qtd_performance_rainbow',
        'prevq': SEB + 'prev_q_performance_rainbow'
    };
    document.getElementById('crypto-chart').src = full[period] ||
        'https://tame-cap.s3.us-east-1.amazonaws.com/public/TG_PROD/Dashboard/Plot_Universe_Graphs/' + urls[period];
    
    document.querySelectorAll('.crypto-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

// ETF cumulative flow switching (BTC + ETH / BTC / ETH)
document.querySelectorAll('.etf-flow-tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const charts = {
            combined: 'btc_eth_cumulative_inflows',
            btc: 'btc_cumulative_inflows',
            eth: 'eth_cumulative_inflows'
        };
        const labels = {
            combined: 'Bitcoin and Ethereum ETF cumulative net flows',
            btc: 'Bitcoin ETF cumulative net flows',
            eth: 'Ethereum ETF cumulative net flows'
        };
        const chart = document.getElementById('etf-flow-chart');
        chart.src = 'https://tame-cap.s3.amazonaws.com/public/TG_PROD/Dashboard/Plot_Universe_Graphs/' + charts[this.dataset.flow];
        chart.alt = labels[this.dataset.flow];

        document.querySelectorAll('.etf-flow-tab-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});

// Coins chart switching (treemap / weights)
document.querySelectorAll('.structure-tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const charts = {treemap: 'treemap_ytd', weights: 'CCI_weights'};
        const labels = {
            treemap: 'Cryptocurrency market treemap, year to date',
            weights: 'Crypto index weights'
        };
        const chart = document.getElementById('treemap-chart');
        chart.src = 'https://tame-cap.s3.amazonaws.com/public/TG_PROD/Dashboard/Plot_Universe_Graphs/' + charts[this.dataset.structure];
        chart.alt = labels[this.dataset.structure];

        document.querySelectorAll('.structure-tab-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});

// Bond maturity switching
// Bond maturity switching (radio buttons)
document.querySelectorAll('input[name="maturity"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const maturity = this.value;
        document.getElementById('bond-chart').src =
            `graphs/bond_yield_curves/yield_curves_${maturity}.html`;
    });
});
// Ranked yields maturity switching
document.querySelectorAll('input[name="ranked-maturity"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const maturity = this.value;
        document.getElementById('ranked-chart').src =
            `graphs/bond_yield_curves/yields_${maturity}_ranked.html`;
    });
});

// Rolldown spread switching
document.querySelectorAll('input[name="rolldown-spread"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const spread = this.value;
        document.getElementById('rolldown-chart').src =
            `graphs/bond_yield_curves/spread_${spread}.html`;
    });
});

// Historical yields: series tab (10y / 2y / 3m rate, slope 10Y-2Y) x region or individual country
let historySel = 'g5';      // last region or country picked
let historySeries = '10y';
function updateHistoryChart() {
    let filename;
    if (historySeries === 'slope') {
        filename = `slope_${historySel}_10y2y.html`;
    } else if (historySel === 'eu-spread') {
        filename = historySeries === '10y' ? 'history_EU_spread_vs_germany.html'
                                           : `history_EU_spread_vs_germany_${historySeries}.html`;
    } else {
        filename = `history_${historySel}_${historySeries}.html`;
    }
    document.getElementById('history-chart').src = `graphs/bond_yield_curves/${filename}`;
}
function selectHistory(value) {
    historySel = value;
    document.querySelectorAll('input[name="history-region"], input[name="history-country"]')
        .forEach(r => { r.checked = r.value === value; });
}
document.querySelectorAll('input[name="history-region"], input[name="history-country"]').forEach(radio => {
    radio.addEventListener('change', function() {
        selectHistory(this.value);
        updateHistoryChart();
    });
});
document.querySelectorAll('.subtab[data-series]').forEach(tab => {
    tab.addEventListener('click', function() {
        document.querySelectorAll('.subtab[data-series]').forEach(t => t.classList.remove('active'));
        this.classList.add('active');
        historySeries = this.dataset.series;
        // No EU spread chart for the slope: hide the option, fall back to EU
        const slope = historySeries === 'slope';
        document.getElementById('history-eu-spread').style.display = slope ? 'none' : 'flex';
        if (slope && historySel === 'eu-spread') selectHistory('eu');
        updateHistoryChart();
    });
});

// Price action button switching (BTC/ETH)
document.querySelectorAll('.price_action-tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const asset = this.dataset.period.toUpperCase();
        document.getElementById('price-action-chart').src =
            `https://tame-cap.s3.us-east-1.amazonaws.com/public/TG_PROD/Dashboard/Plot_Universe_Graphs/price_action_${asset}_2024`;

        document.querySelectorAll('.price_action-tab-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});

// Open a tab straight from a link such as index.html#tab-bonds (used by the board pages' banner);
// the 'tab-' prefix keeps the browser from also jumping to the element with the same id
document.addEventListener('DOMContentLoaded', function () {
  const h = location.hash.slice(1);
  if (h.indexOf('tab-') !== 0) return;
  const call = "showTab('" + h.slice(4) + "')";
  const tab = Array.from(document.querySelectorAll('.tab')).find(t => (t.getAttribute('onclick') || '').includes(call));
  if (tab) tab.click();
});

// Bitcoin drawdown / volatility switching (charts built by markets_dashboard crypto/btc_charts.py)
document.querySelectorAll('.btc-risk-tab-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const charts = {drawdown: 'bitcoin_drawdown.png', volatility: 'bitcoin_roll_volatility.png'};
        const labels = {drawdown: 'Bitcoin drawdown cycles since all-time high', volatility: 'Bitcoin 20-day realized volatility'};
        const chart = document.getElementById('btc-risk-chart');
        chart.src = 'graphs/crypto/' + charts[this.dataset.chart];
        chart.alt = labels[this.dataset.chart];
        document.querySelectorAll('.btc-risk-tab-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});

// European sectors: yearly relative-performance bar chart (built by markets_dashboard equities/sectors.py)
document.querySelectorAll('.sector-year-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const p = this.dataset.period;
        const chart = document.getElementById('sector-year-chart');
        chart.src = 'graphs/equities/europe_sectors_bar_' + p + '.png';
        chart.alt = 'STOXX Europe 600 supersectors relative to the STOXX Europe 600, ' + (p === 'ytd' ? 'year to date' : p);
        document.querySelectorAll('.sector-year-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
    });
});
