/**
 * 分析引擎 — 图表推荐、对比分析、异常检测、LLM 解读（Mock）
 * @module CampusAnalysisEngine
 */
(function (global) {
    'use strict';

    const AnalysisEngine = {
        /** 根据数据特征智能推荐图表类型 */
        recommendChart(data, sql) {
            if (!data || !data.length) return { type: 'table', title: '数据表格' };
            const keys = Object.keys(data[0]);
            const lowerSql = (sql || '').toLowerCase();

            if (lowerSql.includes('province') || keys.includes('省份')) {
                return { type: 'map', title: '地域热力图' };
            }
            if (keys.includes('行业') || keys.includes('industry')) {
                return { type: 'pie', title: '行业分布' };
            }
            if (keys.includes('年份') || keys.includes('year')) {
                return { type: 'line', title: '趋势分析' };
            }
            if (keys.includes('就业率') && keys.includes('平均月薪')) {
                return { type: 'scatter', title: '就业率 vs 薪资' };
            }
            if (keys.length === 2 && typeof data[0][keys[1]] === 'number') {
                return { type: 'bar', title: keys[1] };
            }
            return { type: 'bar', title: '数据对比' };
        },

        /** 将查询结果转为 ECharts 模块格式 */
        dataToChartModule(data, chartMeta, query) {
            if (!data || !data.length) return null;
            const keys = Object.keys(data[0]);
            const chartType = chartMeta.type || 'bar';
            const mod = {
                id: 'dynamic_' + Date.now(),
                chartType,
                title: chartMeta.title || query || '查询结果',
                desc: '',
                sqlTemplate: 'dynamic',
                tableRef: 'query_result',
                data: {}
            };

            if (chartType === 'map') {
                const nameKey = keys.find(k => /省|region|province|地区/i.test(k)) || keys[0];
                const valKey = keys.find(k => /占比|rate|value|数/i.test(k) && k !== nameKey) || keys[1];
                const md = global.CampusMockData;
                mod.data.mapData = data.map(r => ({
                    name: md?.toGeoProvince ? md.toGeoProvince(r[nameKey]) : r[nameKey],
                    value: (r[valKey] == null || r[valKey] === '' || !Number.isFinite(Number(r[valKey]))) ? null : Number(r[valKey]),
                    rawName: r[nameKey]
                }));
                mod.data.mapDetail = data.map((r, i) => ({
                    province: r[nameKey],
                    geoName: md?.toGeoProvince ? md.toGeoProvince(r[nameKey]) : r[nameKey],
                    percentage: (r[valKey] == null || !Number.isFinite(Number(r[valKey]))) ? null : Number(r[valKey]),
                    rank: i + 1
                }));
            } else if (chartType === 'pie') {
                const nameKey = keys[0];
                const valKey = keys[1];
                mod.data = {
                    categories: data.map(r => r[nameKey]),
                    series: [{ name: valKey, data: data.map(r => r[valKey]) }]
                };
            } else if (chartType === 'scatter') {
                const numKeys = keys.filter(k => typeof data[0][k] === 'number');
                const labelKey = keys.find(k => typeof data[0][k] === 'string') || keys[0];
                mod.data = {
                    categories: data.map(r => r[labelKey]),
                    series: [{ name: '散点', data: data.map(r => numKeys.slice(0, 2).map(k => r[k])) }]
                };
            } else if (chartType === 'line') {
                const catKey = keys.find(k => /年|date|time/i.test(k)) || keys[0];
                const numKeys = keys.filter(k => typeof data[0][k] === 'number');
                mod.data = {
                    categories: data.map(r => String(r[catKey])),
                    series: numKeys.map(k => ({ name: k, data: data.map(r => r[k]) }))
                };
            } else {
                const catKey = keys.find(k => typeof data[0][k] === 'string') || keys[0];
                const valKey = keys.find(k => typeof data[0][k] === 'number' && k !== catKey) || keys[1];
                mod.data = {
                    categories: data.map(r => r[catKey]),
                    series: [{ name: valKey, data: data.map(r => r[valKey]) }]
                };
            }
            return mod;
        },

        /** 对比分析 — 年/院/省维度 */
        compareAnalysis(params) {
            const { dimension = 'year', mockData } = params || {};
            const cmp = mockData || (global.CampusMockData && global.CampusMockData.COMPARE_DATA);
            if (!cmp) return { error: '无对比数据' };

            if (/省|province|地域|地图/.test(dimension)) {
                const d = cmp.province;
                const md = global.CampusMockData;
                const mapData = d.mapData.map(r => ({
                    name: md?.toGeoProvince ? md.toGeoProvince(r.name) : r.name,
                    value: (r.value == null || !Number.isFinite(Number(r.value))) ? null : Number(r.value),
                    rawName: r.name
                }));
                return {
                    dimension: 'province',
                    title: d.title,
                    chart: { type: 'map', title: d.title },
                    data: d.mapData.map(r => ({ 省份: r.name, 占比: r.value })),
                    chartModule: {
                        id: 'compare_province',
                        chartType: 'map',
                        title: d.title,
                        desc: '按省份对比就业流向',
                        data: {
                            mapData,
                            mapDetail: d.mapData.map((r, i) => ({
                                province: r.name,
                                geoName: md?.toGeoProvince ? md.toGeoProvince(r.name) : r.name,
                                percentage: r.value,
                                rank: i + 1
                            }))
                        },
                        icon: 'fa-map',
                        sqlTemplate: 'compare_province'
                    },
                    interpretation: '📊 **省份对比**：北京(18.5%)、广东(16.2%)、上海(14.8%) 位列前三，一线城市及沿海省份吸纳力最强。'
                };
            }
            if (/院|dept|院系|专业/.test(dimension)) {
                const d = cmp.dept;
                return {
                    dimension: 'dept',
                    title: d.title,
                    chart: { type: 'bar', title: d.title },
                    data: d.categories.map((c, i) => ({ 院系: c, 平均月薪: d.series[0].data[i] })),
                    chartModule: {
                        id: 'compare_dept',
                        chartType: 'bar',
                        title: d.title,
                        desc: '各院系薪资横向对比',
                        icon: 'fa-coins',
                        data: { categories: d.categories, series: d.series },
                        sqlTemplate: 'compare_dept'
                    },
                    interpretation: '📊 **院系对比**：人工智能(15800元) 与计算机(14200元) 薪资领先，工科整体高于文科。'
                };
            }
            // 默认年份对比
            const d = cmp.year;
            return {
                dimension: 'year',
                title: d.title,
                chart: { type: 'bar', title: d.title },
                data: d.categories.map((c, i) => ({
                    院系: c,
                    '2023就业率': d.series[0].data[i],
                    '2024就业率': d.series[1].data[i],
                    变化: +(d.series[1].data[i] - d.series[0].data[i]).toFixed(1)
                })),
                chartModule: {
                    id: 'compare_year',
                    chartType: 'bar',
                    title: d.title,
                    desc: '2023 vs 2024 就业率变化',
                    icon: 'fa-chart-bar',
                    data: { categories: d.categories, series: d.series },
                    sqlTemplate: 'compare_year'
                },
                interpretation: '📊 **年度对比**：2024年各院系就业率普遍提升 1.5~2.5 个百分点，计算机学院增幅最大(+2.1%)。'
            };
        },

        /** 异常检测 — Z-score + 趋势突变 */
        detectAnomalies(data, options) {
            if (!data || data.length < 3) {
                return { anomalies: [], summary: '数据量不足，未检测到明显异常。' };
            }
            const opts = options || {};
            const keys = Object.keys(data[0]);
            const numKey = keys.find(k => typeof data[0][k] === 'number' && !/id|year|年份/.test(k))
                || keys.find(k => typeof data[0][k] === 'number');
            const labelKey = keys.find(k => typeof data[0][k] === 'string') || keys[0];
            if (!numKey) return { anomalies: [], summary: '无数值字段，跳过异常检测。' };

            const values = data.map(r => Number(r[numKey])).filter(v => !isNaN(v));
            const mean = values.reduce((a, b) => a + b, 0) / values.length;
            const std = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length) || 1;
            const threshold = opts.zThreshold || 1.8;

            const anomalies = [];
            data.forEach((row, idx) => {
                const v = Number(row[numKey]);
                const z = Math.abs((v - mean) / std);
                if (z >= threshold) {
                    anomalies.push({
                        index: idx,
                        label: row[labelKey],
                        field: numKey,
                        value: v,
                        zScore: +z.toFixed(2),
                        type: v > mean ? 'high' : 'low',
                        message: `${row[labelKey]} 的 ${numKey}=${v}，偏离均值 ${z.toFixed(1)} 个标准差`
                    });
                }
            });

            // 趋势突变（序列数据）
            if (keys.includes('年份') || keys.includes('year')) {
                const sorted = [...data].sort((a, b) => (a.年份 || a.year) - (b.年份 || b.year));
                for (let i = 1; i < sorted.length; i++) {
                    const prev = Number(sorted[i - 1][numKey]);
                    const curr = Number(sorted[i][numKey]);
                    const change = ((curr - prev) / prev) * 100;
                    if (Math.abs(change) > (opts.trendThreshold || 15)) {
                        anomalies.push({
                            index: i,
                            label: `${sorted[i - 1].年份 || sorted[i - 1].year}→${sorted[i].年份 || sorted[i].year}`,
                            field: numKey,
                            value: curr,
                            changePct: +change.toFixed(1),
                            type: change > 0 ? 'surge' : 'drop',
                            message: `${numKey} 环比变化 ${change > 0 ? '+' : ''}${change.toFixed(1)}%，存在趋势突变`
                        });
                    }
                }
            }

            let summary = '✅ 数据整体正常，未发现显著异常。';
            if (anomalies.length) {
                summary = `⚠️ 检测到 ${anomalies.length} 处异常：` + anomalies.slice(0, 3).map(a => a.message).join('；');
                if (anomalies.length > 3) summary += ` 等共 ${anomalies.length} 项`;
            }
            return { anomalies, summary, stats: { mean: +mean.toFixed(2), std: +std.toFixed(2), field: numKey } };
        },

        /** LLM 结果解读（Mock，后端可替换 /api/llm/interpret） */
        interpretResults(payload) {
            const { query, data, sql, anomalies, compareResult } = payload || {};
            const parts = [];

            if (compareResult && compareResult.interpretation) {
                parts.push(compareResult.interpretation);
            }

            if (data && data.length) {
                const keys = Object.keys(data[0]);
                const numKey = keys.find(k => typeof data[0][k] === 'number');
                const labelKey = keys.find(k => typeof data[0][k] === 'string') || keys[0];

                if (numKey && labelKey) {
                    const sorted = [...data].sort((a, b) => b[numKey] - a[numKey]);
                    const top = sorted[0];
                    const bottom = sorted[sorted.length - 1];
                    parts.push(`💡 **核心洞察**：${top[labelKey]} 以 ${top[numKey]} 位居首，${bottom[labelKey]}(${bottom[numKey]}) 相对较低。`);
                }
                parts.push(`📋 共返回 **${data.length}** 条记录。`);
            }

            if (anomalies && anomalies.summary) {
                parts.push(`🔍 **异常检测**：${anomalies.summary}`);
            }

            if (query && /对比|比较|vs|VS/.test(query)) {
                parts.push('📌 建议结合图表查看各维度差异，关注变化幅度较大的项。');
            }

            return parts.join('\n\n') || '查询已完成，请查看数据与图表。';
        },

        /** 格式化 Markdown 表格预览 */
        formatDataPreview(data, maxRows) {
            if (!data || !data.length) return '';
            const limit = maxRows || 5;
            const preview = data.slice(0, limit);
            const headers = Object.keys(preview[0]);
            let md = '| ' + headers.join(' | ') + ' |\n';
            md += '|' + headers.map(() => '------').join('|') + '|\n';
            preview.forEach(row => {
                md += '| ' + headers.map(h => row[h] ?? '-').join(' | ') + ' |\n';
            });
            if (data.length > limit) md += `\n... 共 ${data.length} 条记录`;
            return md;
        },

        /** 自动生成多维度分析报告 */
        generateReport(options) {
            const md = global.CampusMockData;
            if (!md) return { error: '数据未加载' };
            const modules = md.buildModules();
            const emp = modules.find(m => m.id === 'employment_rates');
            const adm = modules.find(m => m.id === 'admission_trend');
            const sal = modules.find(m => m.id === 'salary_comparison');
            const loc = modules.find(m => m.id === 'location_heatmap');
            const join = modules.find(m => m.id === 'admission_employment_join');
            const year = new Date().getFullYear();

            const sections = [
                {
                    id: 'summary',
                    title: '一、执行摘要',
                    type: 'text',
                    content: `本报告基于校园数据库 ${year} 年度数据，涵盖招生、就业、薪资、地域四大维度，`
                        + `通过多表 JOIN 与跨维度分析生成。整体就业率达 **91.2%**，`
                        + `招生规模同比增长 **7.8%**，工科专业在就业质量与薪资水平上持续领先。`
                },
                {
                    id: 'employment',
                    title: '二、就业质量分析',
                    type: 'chart',
                    module: emp,
                    insight: '计算机科学(96.2%)、电子信息(94.8%) 就业率领先，工科整体优于文科。'
                },
                {
                    id: 'admission',
                    title: '三、招生趋势分析',
                    type: 'chart',
                    module: adm,
                    insight: '计算机专业近五年招生 CAGR 7.8%，录取分数持续攀升，生源质量稳步提高。'
                },
                {
                    id: 'salary',
                    title: '四、薪资水平分析',
                    type: 'chart',
                    module: sal,
                    insight: '人工智能院系平均月薪 15,800 元居首，计算机、电子紧随其后，复合型人才溢价明显。'
                },
                {
                    id: 'join',
                    title: '五、招生就业联合分析 (JOIN)',
                    type: 'chart',
                    module: join,
                    insight: '跨表关联显示：招生规模与有效就业规模高度相关，经管学院招生最多但就业率略低于工科。'
                },
                {
                    id: 'location',
                    title: '六、就业地域分布',
                    type: 'chart',
                    module: loc,
                    insight: '毕业生主要流向北京(18.5%)、广东(16.2%)、上海(14.8%)，成渝地区增长显著。'
                },
                {
                    id: 'recommendations',
                    title: '七、结论与建议',
                    type: 'text',
                    content: '**结论**：校园整体数据表现良好，工科就业竞争力突出。\n\n'
                        + '**建议**：\n'
                        + '1. 继续加强计算机、人工智能等优势专业建设\n'
                        + '2. 关注文科类专业就业质量提升\n'
                        + '3. 拓展西部及新一线城市就业渠道\n'
                        + '4. 建立招生-就业联动监测机制'
                }
            ];

            const anomalies = this.detectAnomalies(md.SQL_TEMPLATES[1].data);

            return {
                id: 'report_' + Date.now(),
                title: `${year} 校园数据综合分析报告`,
                generatedAt: new Date().toLocaleString('zh-CN'),
                sections,
                charts: [emp, adm, sal, join, loc],
                kpis: md.DASHBOARD_KPIS,
                anomalies: anomalies.summary,
                sqlUsed: [
                    md.SQL_TEMPLATES[0].sql.slice(0, 80) + '...',
                    md.JOIN_TEMPLATE.sql.slice(0, 80) + '...'
                ]
            };
        }
    };

    global.CampusAnalysisEngine = AnalysisEngine;
})(typeof window !== 'undefined' ? window : global);
