/**
 * 校园数据分析助手 — 主应用逻辑
 */
(function () {
    'use strict';

    const DS = () => window.CampusDataService;
    const AE = () => window.CampusAnalysisEngine;

    let sessionId = 'session_' + Date.now();
    let isProcessing = false;
    let currentTheme = 'light';
    let chartInstances = {};
    let chinaMapReady = false;
    let lastResult = null;
    let currentReport = null;
    let dashSelectedIds = new Set();
    let dashGeneratedIds = [];
    let dashYear = '2024';
    let dashDept = 'all';
    let nebulaRaf = null;

    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ── 视图切换 ──────────────────────────────────────────
    function switchView(viewId) {
        $$('.view').forEach(v => v.classList.remove('active'));
        $$('.nav-item').forEach(n => n.classList.remove('active'));
        const view = document.getElementById('view-' + viewId);
        const nav = document.querySelector(`[data-view="${viewId}"]`);
        if (view) view.classList.add('active');
        if (nav) nav.classList.add('active');

        if (viewId === 'dashboard') renderDashboard();
        else stopNebulaOrbit();
        if (viewId === 'report') renderReportPage();
        if (viewId === 'upload') renderUploadHistory();
    }

    // ── 主题 ──────────────────────────────────────────────
    function setTheme(t) {
        currentTheme = t;
        document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : '');
        const lbl = $('#themeLabel');
        if (lbl) lbl.textContent = t === 'dark' ? '暗色' : '亮色';
        refreshAllCharts();
    }

    function refreshAllCharts() {
        if (lastResult && lastResult.chartModule && $('#insightPanel')?.classList.contains('open')) {
            renderInsightChart(lastResult.chartModule);
        }
        if ($('#view-dashboard')?.classList.contains('active') && dashGeneratedIds.length) {
            renderDashboardCharts();
        }
        if ($('#view-report')?.classList.contains('active') && currentReport) {
            renderReportPage();
        }
    }

    // ── 连接状态 ──────────────────────────────────────────
    async function initConnection() {
        const ok = await DS().checkHealth();
        const dot = $('#statusDot');
        const txt = $('#statusText');
        if (dot) dot.className = ok ? 'status-dot online' : 'status-dot offline';
        if (txt) txt.textContent = ok ? '后端已连接' : 'Mock 模式';
    }

    // ── 聊天 ──────────────────────────────────────────────
    function addWelcome() {
        appendMessage('agent', {
            html: `<div class="welcome-card">
                <h3>👋 你好，我是校园数据分析助手</h3>
                <p>您可以用日常语言向我提问，我会帮您查询数据、绘制图表，并用易懂的方式解读分析结果。</p>
                <div class="welcome-features">
                    <span><i class="fas fa-link"></i> 多表联合分析</span>
                    <span><i class="fas fa-file-alt"></i> 自动生成报告</span>
                    <span><i class="fas fa-upload"></i> 导入 CSV 数据</span>
                    <span><i class="fas fa-th-large"></i> 自定义仪表盘</span>
                </div>
            </div>`
        });
    }

    function appendMessage(role, payload) {
        const box = $('#chatMessages');
        if (!box) return;
        const div = document.createElement('div');
        div.className = 'msg ' + role;
        const time = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        const avatar = role === 'user'
            ? '<div class="msg-avatar user"><i class="fas fa-user"></i></div>'
            : '<div class="msg-avatar agent"><i class="fas fa-robot"></i></div>';

        let body = payload.html || formatText(payload.text || '');

        if (payload.sql) {
            body += `<div class="sql-block"><div class="sql-label"><i class="fas fa-database"></i> SQL</div><pre>${esc(payload.sql)}</pre></div>`;
        }
        if (payload.data && payload.data.length && !payload.html) {
            body += `<div class="data-table-wrap">${buildTable(payload.data.slice(0, 50))}</div>`;
        }
        if (payload.actions) {
            body += `<div class="msg-actions">${payload.actions}</div>`;
        }

        div.innerHTML = avatar + `<div class="msg-body"><div class="msg-content">${body}</div><div class="msg-time">${time}</div></div>`;
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
        return div;
    }

    function appendLoading() {
        const id = 'ld-' + Date.now();
        const box = $('#chatMessages');
        const div = document.createElement('div');
        div.id = id;
        div.className = 'msg agent';
        div.innerHTML = `<div class="msg-avatar agent"><i class="fas fa-robot"></i></div>
            <div class="msg-body"><div class="msg-content typing"><span></span><span></span><span></span></div></div>`;
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
        return id;
    }

    function removeLoading(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    function formatText(text) {
        return esc(text)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
    }

    function esc(s) {
        const d = document.createElement('div');
        d.textContent = s || '';
        return d.innerHTML;
    }

    function buildTable(rows) {
        if (!rows.length) return '';
        const headers = Object.keys(rows[0]);
        let h = '<table class="data-table"><thead><tr>' + headers.map(h => `<th>${esc(h)}</th>`).join('') + '</tr></thead><tbody>';
        rows.forEach(r => {
            h += '<tr>' + headers.map(k => `<td>${esc(String(r[k] ?? ''))}</td>`).join('') + '</tr>';
        });
        return h + '</tbody></table>';
    }

    async function sendQuery(query) {
        if (isProcessing || !query.trim()) return;
        isProcessing = true;
        $('#sendBtn').disabled = true;

        appendMessage('user', { text: query });
        const ld = appendLoading();

        try {
            const result = await DS().agentQuery(query, sessionId);
            removeLoading(ld);
            lastResult = result;
            DS().saveQueryResult(result);

            let actions = '';
            if (result.chartModule || result.chart) {
                actions += `<button class="action-btn" onclick="CampusApp.showInsight()"><i class="fas fa-chart-bar"></i> 查看图表</button>`;
            }
            if (result.report) {
                currentReport = result.report;
                DS().saveReport(result.report);
                actions += `<button class="action-btn primary" onclick="CampusApp.openReport()"><i class="fas fa-file-alt"></i> 查看完整报告</button>`;
            }
            if (result.intent === 'report') {
                actions += `<button class="action-btn" onclick="CampusApp.switchView('dashboard')"><i class="fas fa-th-large"></i> 打开仪表盘</button>`;
            }

            appendMessage('agent', {
                text: result.answer,
                sql: result.sql,
                data: result.data,
                actions
            });

            if (result.chartModule) {
                $('#insightPanel').classList.add('open');
                setTimeout(() => renderInsightChart(result.chartModule), 350);
            }
        } catch (e) {
            removeLoading(ld);
            appendMessage('agent', { text: '❌ 查询失败: ' + e.message });
        }

        isProcessing = false;
        $('#sendBtn').disabled = false;
        $('#chatInput').value = '';
        $('#chatInput').focus();
    }

    // ── 右侧洞察面板图表 ──────────────────────────────────
    function showInsight() {
        $('#insightPanel').classList.add('open');
        if (lastResult && lastResult.chartModule) {
            setTimeout(() => renderInsightChart(lastResult.chartModule), 350);
        }
    }

    function renderInsightChart(mod) {
        const el = $('#insightChart');
        if (!el || !mod) return;
        $('#insightTitle').textContent = mod.title || '数据洞察';
        $('#insightDesc').textContent = mod.desc || lastResult?.interpretation?.slice(0, 100) || '';
        ChartHelper.render(el, mod, currentTheme, chinaMapReady, () => loadChinaMap().then(() => renderInsightChart(mod)));
        // 面板展开后二次resize保证占满
        setTimeout(() => {
            try { echarts.getInstanceByDom(el)?.resize(); } catch(e) {}
        }, 400);
    }

    // ── Dashboard ─────────────────────────────────────────
    const NEBULA_NAMES = {
        employment_rates: '就业率',
        admission_trend: '招生趋势',
        salary_comparison: '薪资对比',
        industry_pie: '行业分布',
        location_heatmap: '地域分布',
        high_performers: '高绩效',
        admission_employment_join: '联合分析'
    };

    function sanitizeMapValue(v) {
        if (v == null || v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }

    function chartBodyClass(chartType) {
        const map = { map: 'map-chart', scatter: 'scatter-chart', line: 'line-chart', bar: 'bar-chart', pie: 'pie-chart' };
        return map[chartType] || 'bar-chart';
    }

    function stopNebulaOrbit() {
        if (nebulaRaf) {
            cancelAnimationFrame(nebulaRaf);
            nebulaRaf = null;
        }
    }

    function startNebulaOrbit() {
        stopNebulaOrbit();
        const stage = $('#nebulaCanvas')?.querySelector('.nebula-stage');
        if (!stage) return;
        const arms = stage.querySelectorAll('.nebula-arm');
        if (!arms.length) return;
        const t0 = performance.now();

        function frame(now) {
            const elapsed = (now - t0) / 1000;
            const w = stage.offsetWidth;
            const h = stage.offsetHeight;
            const cx = w / 2;
            const cy = h / 2;
            arms.forEach(arm => {
                const base = parseFloat(arm.dataset.baseAngle);
                const speed = parseFloat(arm.dataset.speed);
                const radius = parseFloat(arm.dataset.radius);
                const deg = base + speed * elapsed;
                const rad = (deg - 90) * Math.PI / 180;
                arm.style.left = (cx + radius * Math.cos(rad)) + 'px';
                arm.style.top = (cy + radius * Math.sin(rad)) + 'px';
            });
            nebulaRaf = requestAnimationFrame(frame);
        }
        nebulaRaf = requestAnimationFrame(frame);
    }

    function renderNebulaSelector() {
        stopNebulaOrbit();
        const canvas = $('#nebulaCanvas');
        if (!canvas) return;
        const modules = DS().getModules(dashYear, dashDept);

        canvas.innerHTML = `
            <div class="nebula-stage">
                <div class="nebula-glow"></div>
                <div class="nebula-orbit nebula-orbit-1"></div>
                <div class="nebula-orbit nebula-orbit-2"></div>
                <div class="nebula-core"><i class="fas fa-database"></i>${dashYear}年<br>数据</div>
            </div>`;

        const stage = canvas.querySelector('.nebula-stage');

        modules.forEach((m, i) => {
            const isInner = i < 4;
            const idx = isInner ? i : i - 4;
            const count = isInner ? 4 : 3;
            const radius = isInner ? 130 : 180;
            const baseAngle = (360 / count) * idx;
            const speed = isInner ? 360 / 32 : -360 / 48;

            const arm = document.createElement('div');
            arm.className = 'nebula-arm';
            arm.dataset.baseAngle = String(baseAngle);
            arm.dataset.speed = String(speed);
            arm.dataset.radius = String(radius);

            const selected = dashSelectedIds.has(m.id);
            arm.innerHTML = `
                <div class="nebula-node${selected ? ' selected' : ''}" data-id="${m.id}">
                    <i class="fas ${m.icon}"></i>
                    ${NEBULA_NAMES[m.id] || m.name}
                </div>`;

            const node = arm.querySelector('.nebula-node');
            node.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleNebulaNode(m.id, node);
            });
            stage.appendChild(arm);
        });
        updateNebulaCount();
        startNebulaOrbit();
    }

    function toggleNebulaNode(id, nodeEl) {
        if (dashSelectedIds.has(id)) dashSelectedIds.delete(id);
        else dashSelectedIds.add(id);

        if (nodeEl) {
            const on = dashSelectedIds.has(id);
            nodeEl.classList.toggle('selected', on);
            nodeEl.classList.remove('pop');
            void nodeEl.offsetWidth;
            nodeEl.classList.add('pop');
        }
        updateNebulaCount();
    }

    function updateAllNebulaNodes() {
        $$('.nebula-node').forEach(node => {
            node.classList.toggle('selected', dashSelectedIds.has(node.dataset.id));
        });
        updateNebulaCount();
    }

    function updateNebulaCount() {
        const el = $('#nebulaSelectedCount');
        const total = DS().getModules(dashYear, dashDept).length;
        if (el) el.textContent = `已选 ${dashSelectedIds.size} / ${total}`;
    }

    function renderDashboardKpis() {
        const kpis = DS().getDashboardKpis(dashYear);
        const kpiEl = $('#dashboardKpis');
        if (!kpiEl) return;
        kpiEl.innerHTML = kpis.map(k => `
            <div class="kpi-card">
                <div class="kpi-icon" style="background:${k.color}20;color:${k.color}"><i class="fas ${k.icon}"></i></div>
                <div class="kpi-info">
                    <div class="kpi-value">${k.value}</div>
                    <div class="kpi-label">${k.label}</div>
                    <div class="kpi-trend">${k.trend}</div>
                </div>
            </div>`).join('');
    }

    function renderDashboard() {
        dashYear = $('#dashYear')?.value || dashYear;
        dashDept = $('#dashDept')?.value || dashDept;
        // 异步加载后端数据（有缓存则直接使用）
        DS().fetchDashboardData(dashYear).then(() => {
            renderDashboardKpis();
            renderNebulaSelector();
            if (dashGeneratedIds.length) generateDashboardCharts(false);
        });
        // 先用已有数据渲染（缓存或mock）
        renderDashboardKpis();
        renderNebulaSelector();
        if (dashGeneratedIds.length) generateDashboardCharts(false);
    }

    function generateDashboardCharts(scrollTo) {
        if (!dashSelectedIds.size) {
            const empty = $('#dashboardEmpty');
            const grid = $('#dashboardGrid');
            if (empty) { empty.style.display = 'block'; empty.querySelector('p').textContent = '请先在星云图中选择至少一个图表类型'; }
            if (grid) grid.style.display = 'none';
            return;
        }

        dashGeneratedIds = [...dashSelectedIds];
        const modules = DS().getModules(dashYear, dashDept).filter(m => dashGeneratedIds.includes(m.id));
        const grid = $('#dashboardGrid');
        const empty = $('#dashboardEmpty');
        if (!grid) return;

        if (empty) empty.style.display = 'none';
        grid.style.display = 'grid';
        grid.innerHTML = modules.map((m, i) => {
            const cls = chartBodyClass(m.chartType);
            const wide = m.chartType === 'map' || m.chartType === 'scatter';
            return `
            <div class="dash-chart-card${wide ? ' wide' : ''}">
                <div class="dash-chart-title">
                    <span><i class="fas ${m.icon}"></i> ${m.title}</span>
                </div>
                <div class="dash-chart-desc" style="padding:0 18px 8px;font-size:0.72rem;color:var(--text2);">${m.desc || ''}</div>
                <div class="dash-chart-body ${cls}" id="dashChart${i}"></div>
                ${m.chartType === 'map' ? `<div class="map-detail-panel" id="mapDetail${i}"><h4><i class="fas fa-map-marker-alt"></i> 点击地图省份查看详情</h4><p style="font-size:0.75rem;color:var(--text2);">请在上方地图中点击任意省份，此处将展示该地区的就业占比与排名信息</p></div>` : ''}
            </div>`;
        }).join('');

        setTimeout(() => renderDashboardCharts(modules), 80);
        if (scrollTo !== false) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function renderDashboardCharts(modules) {
        const mods = modules || DS().getModules(dashYear, dashDept).filter(m => dashGeneratedIds.includes(m.id));
        mods.forEach((m, i) => {
            const el = document.getElementById('dashChart' + i);
            if (el) {
                const detailEl = document.getElementById('mapDetail' + i);
                ChartHelper.render(el, m, currentTheme, chinaMapReady, () => loadChinaMap().then(() => renderDashboardCharts(mods)), detailEl);
            }
        });
    }

    // ── 报告页 ────────────────────────────────────────────
    function openReport() {
        switchView('report');
    }

    async function generateReportFromUI() {
        const btn = $('#genReportBtn');
        if (btn) { btn.disabled = true; btn.textContent = '生成中...'; }
        const report = await DS().generateReport({});
        currentReport = report;
        DS().saveReport(report);
        renderReportPage();
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-magic"></i> 重新生成'; }
        switchView('report');
    }

    function renderReportPage() {
        const report = currentReport || DS().getLastReport();
        const container = $('#reportContent');
        if (!container) return;

        if (!report) {
            container.innerHTML = `<div class="empty-state">
                <i class="fas fa-file-alt"></i>
                <p>暂无报告，在对话中说「生成综合分析报告」或点击下方按钮</p>
                <button class="action-btn primary" id="genReportBtn" onclick="CampusApp.generateReportFromUI()">
                    <i class="fas fa-magic"></i> 生成报告
                </button>
            </div>`;
            return;
        }

        currentReport = report;
        let html = `<div class="report-header">
            <h2>${esc(report.title)}</h2>
            <span class="report-meta">生成于 ${esc(report.generatedAt)}</span>
            ${report.anomalies ? `<div class="report-anomaly"><i class="fas fa-exclamation-triangle"></i> ${esc(report.anomalies)}</div>` : ''}
        </div>`;

        report.sections.forEach((sec, i) => {
            html += `<div class="report-section">`;
            html += `<h3>${esc(sec.title)}</h3>`;
            if (sec.type === 'text') {
                html += `<div class="report-text">${formatText(sec.content)}</div>`;
            } else if (sec.type === 'chart' && sec.module) {
                const cls = chartBodyClass(sec.module.chartType);
                html += `<p class="report-insight">${esc(sec.insight)}</p>`;
                html += `<div class="report-chart ${cls}" id="reportChart${i}"></div>`;
            }
            html += `</div>`;
        });

        container.innerHTML = html;

        report.sections.forEach((sec, i) => {
            if (sec.type === 'chart' && sec.module) {
                const el = document.getElementById('reportChart' + i);
                if (el) setTimeout(() => ChartHelper.render(el, sec.module, currentTheme, chinaMapReady, () => loadChinaMap().then(() => renderReportPage())), 50);
            }
        });
    }

    // ── CSV 上传 ──────────────────────────────────────────
    async function handleFileUpload(file) {
        if (!file) return;
        const status = $('#uploadStatus');
        if (status) status.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 正在导入...';

        try {
            const tableName = file.name.replace(/\.csv$/i, '').replace(/\W/g, '_');
            const result = await DS().uploadCsv(file, tableName);
            if (status) {
                status.innerHTML = `<span class="success"><i class="fas fa-check-circle"></i> 成功导入 <strong>${result.rowCount}</strong> 行到表 <code>${esc(result.table)}</code></span>`;
            }
            appendMessage('agent', {
                text: `✅ CSV 文件「${file.name}」已导入，共 ${result.rowCount} 行数据。\n\n可在后续查询中引用表 \`${result.table}\`。`,
                data: result.preview
            });
            switchView('chat');
            renderUploadHistory();
        } catch (e) {
            if (status) status.innerHTML = `<span class="error"><i class="fas fa-times-circle"></i> ${esc(e.message)}</span>`;
        }
    }

    function renderUploadHistory() {
        const tables = DS().getUploadedTables();
        const el = $('#uploadHistory');
        if (!el) return;
        if (!tables.length) {
            el.innerHTML = '<p class="muted">暂无已导入数据</p>';
            return;
        }
        el.innerHTML = tables.map(t => `
            <div class="upload-item">
                <div class="upload-item-head"><i class="fas fa-table"></i> <strong>${esc(t.name)}</strong></div>
                <div class="upload-item-meta">${t.rowCount} 行 · ${new Date(t.importedAt).toLocaleString('zh-CN')}</div>
                ${buildTable(t.rows.slice(0, 3))}
            </div>`).join('');
    }

    // ── 中国地图 ──────────────────────────────────────────
    async function loadChinaMap() {
        if (chinaMapReady) return true;
        try {
            const resp = await fetch('https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json');
            const geo = await resp.json();
            echarts.registerMap('china', geo);
            chinaMapReady = true;
            return true;
        } catch { return false; }
    }

    // ── 图表渲染助手 ──────────────────────────────────────
    const ChartHelper = {
        getGrid(mod) {
            const type = mod.chartType;
            const catLen = mod.data?.categories?.length || 0;
            if (type === 'scatter') {
                return { left: 68, right: 40, bottom: 62, top: 40, containLabel: true };
            }
            if (type === 'line' || type === 'bar') {
                const hasLegend = (mod.data?.series?.length || 0) > 1;
                let bottom = 58;
                if (catLen > 12) bottom = 130;
                else if (catLen > 8) bottom = 110;
                else if (catLen > 6) bottom = 90;
                else if (hasLegend) bottom = 72;
                return {
                    left: 58, right: 32, top: 36,
                    bottom: bottom,
                    containLabel: true
                };
            }
            return { left: 50, right: 24, bottom: 50, top: 30, containLabel: true };
        },

        axisStyle(textColor, dark) {
            return {
                axisLabel: { color: textColor, fontSize: 11 },
                axisLine: { lineStyle: { color: dark ? '#404040' : '#cbd5e1' } },
                splitLine: { lineStyle: { color: dark ? '#262626' : '#f1f5f9' } },
                nameTextStyle: { color: textColor, fontSize: 12, padding: [0, 0, 6, 0] }
            };
        },

        normalizeMapData(mapData) {
            const md = window.CampusMockData;
            return (mapData || []).map(d => {
                const raw = d.rawName || d.name;
                const geoName = md?.toGeoProvince ? md.toGeoProvince(raw) : d.name;
                return { ...d, name: geoName, value: sanitizeMapValue(d.value ?? d.rawValue) };
            });
        },

        formatMapValue(val) {
            const n = sanitizeMapValue(val);
            return n === null ? null : n;
        },

        showMapDetail(detailEl, mod, geoName, value) {
            if (!detailEl) return;
            const md = window.CampusMockData;
            const shortName = md?.fromGeoProvince ? md.fromGeoProvince(geoName) : geoName;
            const detail = (mod.data.mapDetail || []).find(d => d.geoName === geoName || d.province === shortName);
            const rawPct = detail ? detail.percentage : ChartHelper.formatMapValue(value);
            const pct = rawPct === null ? null : rawPct;
            const rank = detail ? detail.rank : null;
            const total = (mod.data.mapDetail || []).length || 20;
            const hasData = pct !== null;

            detailEl.classList.add('show');
            detailEl.innerHTML = `
                <h4><i class="fas fa-map-marker-alt"></i> ${shortName} · 就业地域详情</h4>
                <div class="detail-row"><span>就业占比</span><strong>${hasData ? pct + '%' : '暂无数据'}</strong></div>
                <div class="detail-row"><span>全国排名</span><strong>${rank != null ? '第 ' + rank + ' / ' + total : '—'}</strong></div>
                <div class="detail-row"><span>数据年份</span><strong>${dashYear} 年</strong></div>
                <div class="detail-row"><span>所属专业</span><strong>计算机科学与技术</strong></div>
                <p style="font-size:0.72rem;color:var(--text2);margin-top:10px;line-height:1.6;">
                    ${hasData
                        ? `该省份吸纳了约 ${pct}% 的毕业生，${rank <= 3 ? '属于主要就业目的地。' : rank <= 10 ? '属于次要就业流向区域。' : '属于补充性就业区域。'}`
                        : '该省份暂无就业数据记录，地图上未着色区域表示无统计数据。'}
                </p>`;
        },

        render(el, mod, theme, mapReady, onMapLoad, detailEl) {
            if (!el || !mod || typeof echarts === 'undefined') return;
            const key = el.id;
            if (chartInstances[key]) {
                chartInstances[key].off('click');
                chartInstances[key].dispose();
            }

            const chart = echarts.init(el, theme === 'dark' ? 'dark' : undefined);
            chartInstances[key] = chart;
            const dark = theme === 'dark';
            const textColor = dark ? '#a3a3a3' : '#475569';
            const accentColor = dark ? '#3b82f6' : '#2563eb';

            if (mod.chartType === 'map') {
                if (!mapReady) {
                    chart.setOption({ title: { text: '正在加载地图数据...', left: 'center', top: 'center', textStyle: { color: textColor, fontSize: 13 } } });
                    onMapLoad && onMapLoad();
                    return;
                }
                const mapData = ChartHelper.normalizeMapData(mod.data.mapData || []);
                const validValues = mapData.map(d => d.value).filter(v => v !== null);
                const maxVal = validValues.length ? Math.max(...validValues) : 20;
                chart.setOption({
                    tooltip: {
                        trigger: 'item',
                        formatter: (p) => {
                            const md = window.CampusMockData;
                            const short = md?.fromGeoProvince ? md.fromGeoProvince(p.name) : p.name;
                            const val = ChartHelper.formatMapValue(p.value ?? p.data?.value);
                            return val !== null
                                ? `<strong>${short}</strong><br/>就业占比：<b style="color:${accentColor}">${val}%</b><br/><span style="font-size:11px;color:#94a3b8">点击查看详情</span>`
                                : `<strong>${short}</strong><br/>暂无数据`;
                        }
                    },
                    visualMap: {
                        min: 0, max: maxVal, left: 10, bottom: 10,
                        text: ['高', '低'], textStyle: { color: textColor },
                        inRange: { color: dark ? ['#1a1a2e', '#2563eb', '#60a5fa'] : ['#eff6ff', '#93c5fd', '#1d4ed8'] },
                        outOfRange: { color: dark ? '#1a1a1a' : '#f1f5f9' },
                        calculable: true
                    },
                    series: [{
                        type: 'map', map: 'china', roam: true, data: mapData,
                        emphasis: { label: { show: true, color: '#fff' }, itemStyle: { areaColor: accentColor } },
                        select: { itemStyle: { areaColor: accentColor } },
                        label: { show: false },
                        itemStyle: { areaColor: dark ? '#1a1a1a' : '#f8fafc', borderColor: dark ? '#333' : '#cbd5e1' }
                    }]
                });
                chart.on('click', (params) => {
                    if (params.componentType === 'series') {
                        ChartHelper.showMapDetail(detailEl, mod, params.name, params.value);
                    }
                });
            } else if (mod.chartType === 'pie') {
                const cats = mod.data.categories;
                const vals = mod.data.series[0].data;
                chart.setOption({
                    tooltip: { trigger: 'item', formatter: '{b}: {c}% ({d}%)' },
                    color: [accentColor, '#60a5fa', '#93c5fd', '#bfdbfe', '#1d4ed8', '#1e3a8a'],
                    series: [{
                        type: 'pie', radius: ['38%', '66%'], center: ['50%', '52%'],
                        data: cats.map((c, i) => ({ name: c, value: vals[i] })),
                        label: { color: textColor, fontSize: 11 },
                        labelLayout: { hideOverlap: true }
                    }]
                });
            } else if (mod.chartType === 'scatter') {
                const ax = ChartHelper.axisStyle(textColor, dark);
                chart.setOption({
                    tooltip: {
                        trigger: 'item',
                        formatter: (p) => `就业率: ${p.value[0]}%<br/>月薪: ¥${p.value[1].toLocaleString()}`
                    },
                    grid: ChartHelper.getGrid(mod),
                    xAxis: {
                        ...ax,
                        type: 'value',
                        name: '就业率 (%)',
                        nameLocation: 'middle',
                        nameGap: 30,
                        min: 75, max: 100,
                        scale: true
                    },
                    yAxis: {
                        ...ax,
                        type: 'value',
                        name: '月薪 (元)',
                        nameLocation: 'middle',
                        nameGap: 52,
                        axisLabel: {
                            ...ax.axisLabel,
                            formatter: (v) => v >= 1000 ? (v / 1000) + 'k' : v
                        }
                    },
                    series: [{
                        type: 'scatter',
                        data: mod.data.series[0].data,
                        symbolSize: 18,
                        itemStyle: { color: accentColor },
                        emphasis: { scale: 1.4 }
                    }]
                });
            } else {
                const isLine = mod.chartType === 'line';
                const ax = ChartHelper.axisStyle(textColor, dark);
                chart.setOption({
                    tooltip: { trigger: 'axis' },
                    legend: {
                        data: mod.data.series.map(s => s.name),
                        bottom: 4, textStyle: { color: textColor, fontSize: 11 },
                        type: 'scroll'
                    },
                    grid: ChartHelper.getGrid(mod),
                    xAxis: {
                        ...ax,
                        type: 'category',
                        data: mod.data.categories,
                        axisLabel: {
                            ...ax.axisLabel,
                            rotate: mod.data.categories.length > 12 ? 60 : mod.data.categories.length > 6 ? 40 : 0,
                            fontSize: mod.data.categories.length > 10 ? 9 : 11,
                            interval: 0
                        }
                    },
                    yAxis: { ...ax, type: 'value' },
                    color: [accentColor, '#60a5fa', '#93c5fd'],
                    series: mod.data.series.map(s => ({
                        name: s.name, type: isLine ? 'line' : 'bar', data: s.data, smooth: isLine, barMaxWidth: 44,
                        itemStyle: isLine ? undefined : { borderRadius: [4, 4, 0, 0] },
                        areaStyle: isLine ? { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(37,99,235,0.25)' }, { offset: 1, color: 'rgba(37,99,235,0)' }] } } : undefined
                    }))
                });
            }
            setTimeout(() => chart.resize(), 50);
        }
    };

    // ── 初始化 ────────────────────────────────────────────
    function bindEvents() {
        $('#sendBtn')?.addEventListener('click', () => sendQuery($('#chatInput').value.trim()));
        $('#chatInput')?.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendQuery($('#chatInput').value.trim()); }
        });

        $$('.nav-item').forEach(n => n.addEventListener('click', () => switchView(n.dataset.view)));
        $$('.quick-chip').forEach(c => c.addEventListener('click', () => {
            const q = c.dataset.query;
            if (q && q.includes('生成') && q.includes('报告')) {
                // 自动报告走专用接口
                generateReportFromUI();
            } else {
                sendQuery(q);
            }
        }));

        $('#themeToggle')?.addEventListener('click', () => setTheme(currentTheme === 'light' ? 'dark' : 'light'));
        $('#closeInsight')?.addEventListener('click', () => $('#insightPanel').classList.remove('open'));
        $('#genReportBtn')?.addEventListener('click', generateReportFromUI);

        $('#dashGenBtn')?.addEventListener('click', () => generateDashboardCharts());
        $('#dashYear')?.addEventListener('change', () => {
            dashYear = $('#dashYear').value;
            DS()._dashCache = null; // 清除缓存
            DS().fetchDashboardData(dashYear).then(() => {
                renderDashboardKpis();
                renderNebulaSelector();
                if (dashGeneratedIds.length) generateDashboardCharts(false);
            });
            renderDashboardKpis();
            renderNebulaSelector();
            if (dashGeneratedIds.length) generateDashboardCharts(false);
        });
        $('#dashDept')?.addEventListener('change', () => {
            dashDept = $('#dashDept').value;
            renderNebulaSelector();
            if (dashGeneratedIds.length) generateDashboardCharts(false);
        });
        $('#nebulaSelectAll')?.addEventListener('click', () => {
            DS().getModules(dashYear, dashDept).forEach(m => dashSelectedIds.add(m.id));
            updateAllNebulaNodes();
        });
        $('#nebulaClearAll')?.addEventListener('click', () => {
            dashSelectedIds.clear();
            updateAllNebulaNodes();
        });

        const dropzone = $('#dropzone');
        const fileInput = $('#csvFileInput');
        dropzone?.addEventListener('click', () => fileInput?.click());
        fileInput?.addEventListener('change', e => handleFileUpload(e.target.files[0]));
        dropzone?.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('dragover'); });
        dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
        dropzone?.addEventListener('drop', e => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
            if (e.dataTransfer.files[0]) handleFileUpload(e.dataTransfer.files[0]);
        });

        window.addEventListener('resize', () => {
            Object.values(chartInstances).forEach(c => c.resize());
        });

        const params = new URLSearchParams(location.search);
        if (params.get('query')) setTimeout(() => sendQuery(params.get('query')), 500);
    }

    async function init() {
        setTheme('light');
        switchView('chat');
        addWelcome();
        bindEvents();
        await initConnection();
        loadChinaMap();
        setTimeout(() => $('#chatInput')?.focus(), 300);
    }

    window.CampusApp = {
        switchView, sendQuery, showInsight, openReport, generateReportFromUI
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
