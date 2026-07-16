/**
 * 统一数据服务层 — Mock / 后端自动切换，供页面调用
 * @module CampusDataService
 */
(function (global) {
    'use strict';

    const cfg = () => global.CampusAPIConfig;
    const t2s = () => global.CampusText2SQL;
    const analysis = () => global.CampusAnalysisEngine;
    const mock = () => global.CampusMockData;

    let _backendAvailable = null;

    async function fetchJSON(url, options, timeout) {
        const ms = timeout || cfg().timeout;
        const resp = await fetch(url, {
            ...options,
            signal: AbortSignal.timeout(ms)
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return resp.json();
    }

    const DataService = {
        /** 检测后端是否可用 */
        async checkHealth() {
            if (cfg().forceBackend) {
                try {
                    await fetchJSON(cfg().getURL('health'), { method: 'GET' }, cfg().healthTimeout);
                    _backendAvailable = true;
                } catch {
                    _backendAvailable = false;
                }
                return _backendAvailable;
            }
            try {
                await fetchJSON(cfg().getURL('health'), { method: 'GET' }, cfg().healthTimeout);
                _backendAvailable = true;
            } catch {
                _backendAvailable = false;
            }
            return _backendAvailable;
        },

        isBackendMode() {
            return _backendAvailable === true;
        },

        /** Agent 查询 — POST /api/ask（后端用的接口名） */
        async agentQuery(query, sessionId) {
            if (_backendAvailable) {
                try {
                    const result = await fetchJSON(cfg().getURL('agentQuery'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                        body: JSON.stringify({ question: query })
                    });
                    // 统一后端返回格式到前端期待格式
                    let chartModule = null;
                    if (result.chart && result.chart.type !== 'none' && result.data?.data?.length) {
                        const rows = result.data.data;
                        const cols = result.data.columns || [];
                        const firstRow = rows[0] || {};

                        // 找x轴列：优先用"专业"列（比院系更细粒度），其次后端建议
                        let xF = cols.find(c => c === '专业' || c === 'major_name') || result.chart.x_field || cols[0] || '';

                        // 找y轴列：自动找个有数字的列（不要文字列）
                        let yF = result.chart.y_field || (cols.length > 1 ? cols[1] : cols[0]) || '';
                        if (yF && firstRow[yF] !== undefined && isNaN(Number(firstRow[yF]))) {
                            // y轴是文字列，自动找第一个数字列（跳过x轴列）
                            for (const col of cols) {
                                if (col !== xF && firstRow[col] !== undefined && !isNaN(Number(firstRow[col]))) {
                                    yF = col;
                                    break;
                                }
                            }
                        }
                        // 如果x轴选了数字列但第一列是文字，自动拿第一列当x轴
                        if (xF && firstRow[xF] !== undefined && !isNaN(Number(firstRow[xF]))) {
                            for (const col of cols) {
                                if (col !== yF && firstRow[col] !== undefined && isNaN(Number(firstRow[col]))) {
                                    xF = col;
                                    break;
                                }
                            }
                        }

                        chartModule = {
                            chartType: (result.chart.type === 'pie' && cols.length <= 3) ? 'pie' : 'bar',
                            title: result.chart.title || '数据图表',
                            showInPanel: true,
                            data: {
                                categories: rows.map(r => String(r[xF] ?? '')),
                                series: [{ name: yF, data: rows.map(r => Number(r[yF]) || 0) }]
                            }
                        };
                    }
                    return {
                        answer: result.interpretation || result.answer || '',
                        sql: result.sql || '',
                        data: result.data?.data || result.data || [],
                        chartModule: chartModule,
                        interpretation: result.interpretation || '',
                        _source: 'backend'
                    };
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            await DataService._mockDelay();
            const result = await t2s().processQuery(query, sessionId);
            return { ...result, _source: 'mock' };
        },

        /** Text2SQL — POST /api/text2sql */
        async text2sql(query) {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('text2sql'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ query })
                    });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return t2s().text2sql(query);
        },

        /** 执行 SQL — POST /api/sql/execute */
        async executeSql(sql) {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('executeSql'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ sql })
                    });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            const tpl = mock().ALL_TEMPLATES.find(t => t.sql.trim() === sql.trim());
            if (tpl) return { data: tpl.data, sql };
            return { data: [], sql, error: 'Mock 模式下仅支持预置模板 SQL' };
        },

        /** 获取 SQL 模板列表 — GET /api/sql/templates */
        async getSqlTemplates() {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('sqlTemplates'), { method: 'GET' });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return mock().SQL_TEMPLATES.map(t => ({
                id: t.id,
                name: t.name,
                sql: t.sql,
                chartType: t.chartType
            }));
        },

        /** LLM 解读 — POST /api/llm/interpret */
        async interpret(payload) {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('interpret'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return { text: analysis().interpretResults(payload) };
        },

        /** 对比分析 — POST /api/analysis/compare */
        async compare(params) {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('compare'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(params)
                    });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return analysis().compareAnalysis(params);
        },

        /** 异常检测 — POST /api/analysis/anomaly */
        async detectAnomalies(data, options) {
            if (_backendAvailable) {
                try {
                    return await fetchJSON(cfg().getURL('anomaly'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ data, ...options })
                    });
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return analysis().detectAnomalies(data, options);
        },

        /** cached dashboard data */
        _dashCache: null,

        /** get chart modules - uses real backend data when available */
        getModules(year, deptFilter) {
            if (DataService._dashCache && DataService._dashCache.year === String(year)) {
                return DataService._dashCache.chartModules || [];
            }
            return mock().buildModulesForYear(year, deptFilter);
        },

        /** get KPI cards - uses real backend data when available */
        getDashboardKpis(year) {
            if (DataService._dashCache && DataService._dashCache.year === String(year)) {
                return DataService._dashCache.kpis || [];
            }
            if (year) return mock().getKpisForYear(Number(year));
            return mock().DASHBOARD_KPIS;
        },

        /** fetch real dashboard data from backend */
        async fetchDashboardData(year) {
            if (_backendAvailable) {
                try {
                    const result = await fetchJSON(
                        cfg().baseURL + '/api/dashboard?year=' + (year || 2024),
                        { method: 'GET' }, cfg().timeout
                    );
                    if (result.status === 'success') {
                        const kpis = result.kpis.map(k => ({
                            icon: k.icon, label: k.label,
                            value: k.value, trend: k.trend || '', color: k.color || '#2563eb'
                        }));
                        const chartModules = [];
                        if (result.modules) {
                            const icons = {
                                employment_rates: 'fa-chart-bar', admission_trend: 'fa-chart-line',
                                salary_comparison: 'fa-money-bill-wave', industry_pie: 'fa-chart-pie',
                                location_heatmap: 'fa-map-marked-alt',
                            };
                            const names = {
                                employment_rates: '就业率', admission_trend: '招生趋势',
                                salary_comparison: '薪资对比', industry_pie: '行业分布',
                                location_heatmap: '地域分布',
                            };
                            for (const [id, mod] of Object.entries(result.modules)) {
                                if (mod) {
                                    chartModules.push({
                                        id, icon: icons[id] || 'fa-chart-simple',
                                        name: names[id] || id,
                                        title: mod.title || names[id] || id,
                                        chartType: mod.chartType || 'bar',
                                        data: mod.data || { categories: [], series: [] },
                                        desc: ''
                                    });
                                }
                            }
                        }
                        DataService._dashCache = { year: String(year), kpis, chartModules };
                        return DataService._dashCache;
                    }
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            return null;
        },

        /** 生成分析报告 — POST /api/report/generate */
        async generateReport(params) {
            if (_backendAvailable) {
                try {
                    const question = params?.question || (params?.major || '计算机科学与技术');
                    const result = await fetchJSON(cfg().getURL('generateReport'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                        body: JSON.stringify({ question })
                    });
                    // 转换后端返回格式为前端需要的格式
                    if (result.status === 'success' && result.report) {
                        const r = result.report;
                        const sections = [];
                        sections.push({
                            id: 'summary',
                            title: '一、综合摘要',
                            type: 'text',
                            content: `${r.name}：就业率${r.summary.latest_employment_rate || 'N/A'}%，平均月薪${r.summary.avg_salary || 'N/A'}元，覆盖${r.data_quality.employment_years}年就业数据、${r.data_quality.admission_years}年招生数据。`
                        });
                        if (r.employment && r.employment.length) {
                            sections.push({
                                id: 'employment',
                                title: '二、就业数据',
                                type: 'text',
                                content: '就业率变化：' + r.employment.map(e => `${e['年份']}年 ${e['就业率']}%`).join(' → ')
                            });
                        }
                        if (r.salary && r.salary.length) {
                            sections.push({
                                id: 'salary',
                                title: '三、薪资数据',
                                type: 'text',
                                content: '平均月薪：' + r.salary.map(s => `${s['年份']}年 ${s['平均月薪']}元`).join(' → ')
                            });
                        }
                        if (r.admission && r.admission.length) {
                            sections.push({
                                id: 'admission',
                                title: '四、招生数据',
                                type: 'text',
                                content: '实际录取：' + r.admission.map(a => `${a['年份']}年 ${a['实际录取']}人`).join(' → ')
                            });
                        }
                        const report = {
                            title: r.name,
                            generatedAt: r.generated_at || new Date().toLocaleDateString('zh-CN'),
                            sections
                        };
                        return report;
                    }
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            await DataService._mockDelay();
            return analysis().generateReport(params);
        },

        /** CSV 上传 — POST /api/data/upload */
        async uploadCsv(fileOrContent, tableName) {
            if (_backendAvailable && fileOrContent instanceof File) {
                try {
                    const fd = new FormData();
                    fd.append('file', fileOrContent);
                    fd.append('table_name', tableName || 'uploaded_data');
                    const resp = await fetch(cfg().getURL('uploadCsv'), {
                        method: 'POST',
                        body: fd,
                        signal: AbortSignal.timeout(cfg().timeout)
                    });
                    if (!resp.ok) throw new Error('上传失败');
                    return resp.json();
                } catch (e) {
                    if (cfg().forceBackend) throw e;
                }
            }
            const text = typeof fileOrContent === 'string'
                ? fileOrContent
                : await fileOrContent.text();
            const parsed = DataService._parseCsv(text);
            const name = tableName || 'uploaded_' + Date.now();
            const record = { name, rows: parsed.rows, headers: parsed.headers, importedAt: new Date().toISOString(), rowCount: parsed.rows.length };
            DataService._saveUploadedTable(record);
            await new Promise(r => setTimeout(r, 800));
            return { success: true, table: name, rowCount: parsed.rows.length, preview: parsed.rows.slice(0, 5), _source: 'mock' };
        },

        getUploadedTables() {
            try {
                return JSON.parse(localStorage.getItem('campus_uploaded_tables') || '[]');
            } catch { return []; }
        },

        _saveUploadedTable(record) {
            const tables = DataService.getUploadedTables();
            tables.unshift(record);
            localStorage.setItem('campus_uploaded_tables', JSON.stringify(tables.slice(0, 20)));
        },

        _parseCsv(text) {
            const lines = text.trim().split(/\r?\n/).filter(l => l.trim());
            if (!lines.length) return { headers: [], rows: [] };
            const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
            const rows = lines.slice(1).map(line => {
                const vals = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
                const row = {};
                headers.forEach((h, i) => {
                    const v = vals[i] || '';
                    row[h] = isNaN(v) || v === '' ? v : Number(v);
                });
                return row;
            });
            return { headers, rows };
        },

        saveReport(report) {
            try {
                sessionStorage.setItem('campus_last_report', JSON.stringify(report));
                localStorage.setItem('campus_latest_report', JSON.stringify(report));
            } catch (e) { console.warn(e); }
        },

        getLastReport() {
            try {
                const raw = sessionStorage.getItem('campus_last_report') || localStorage.getItem('campus_latest_report');
                return raw ? JSON.parse(raw) : null;
            } catch { return null; }
        },

        /** 保存最近一次查询结果（跨页图表跳转） */
        saveQueryResult(result) {
            try {
                sessionStorage.setItem('campus_last_query', JSON.stringify({
                    timestamp: Date.now(),
                    ...result
                }));
            } catch (e) {
                console.warn('sessionStorage 写入失败', e);
            }
        },

        getLastQueryResult() {
            try {
                const raw = sessionStorage.getItem('campus_last_query');
                return raw ? JSON.parse(raw) : null;
            } catch {
                return null;
            }
        },

        _mockDelay() {
            return new Promise(r => setTimeout(r, 600 + Math.random() * 400));
        }
    };

    global.CampusDataService = DataService;
})(typeof window !== 'undefined' ? window : global);
