/**
 * 前端 Mock 数据 — 与 sql_templates.sql / SQLite 校园库结构对齐
 * @module CampusMockData
 */
(function (global) {
    'use strict';

    /** 5 个预置 SQL 模板（对应 sql_templates.sql） */
    const SQL_TEMPLATES = [
        {
            id: 'tpl_employment_rates',
            index: 0,
            name: '各专业就业率排名',
            icon: 'fa-briefcase',
            chartType: 'bar',
            moduleId: 'employment_rates',
            keywords: ['就业率', '就业排名', '哪个专业就业'],
            sql: `SELECT d.dept_name AS 院系, m.major_name AS 专业, e.employment_rate AS 就业率,
       e.graduates AS 毕业生人数, e.employed AS 就业人数, e.further_study AS 深造人数
FROM employment e
JOIN majors m ON e.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE e.year = 2024
ORDER BY e.employment_rate DESC;`,
            data: [
                { 院系: '计算机学院', 专业: '计算机科学', 就业率: 96.2, 毕业生人数: 152, 就业人数: 146, 深造人数: 6 },
                { 院系: '电子学院', 专业: '电子信息', 就业率: 94.8, 毕业生人数: 138, 就业人数: 131, 深造人数: 7 },
                { 院系: '自动化学院', 专业: '自动化', 就业率: 93.1, 毕业生人数: 120, 就业人数: 112, 深造人数: 8 },
                { 院系: '机械学院', 专业: '机械工程', 就业率: 91.5, 毕业生人数: 145, 就业人数: 133, 深造人数: 12 },
                { 院系: '经管学院', 专业: '经管', 就业率: 89.7, 毕业生人数: 180, 就业人数: 161, 深造人数: 19 },
                { 院系: '建筑学院', 专业: '建筑学', 就业率: 87.2, 毕业生人数: 95, 就业人数: 83, 深造人数: 12 },
                { 院系: '人文学院', 专业: '人文社科', 就业率: 84.6, 毕业生人数: 110, 就业人数: 93, 深造人数: 17 },
                { 院系: '理学院', 专业: '理学', 就业率: 82.3, 毕业生人数: 88, 就业人数: 72, 深造人数: 16 }
            ]
        },
        {
            id: 'tpl_admission_trend',
            index: 1,
            name: '招生人数趋势',
            icon: 'fa-chart-line',
            chartType: 'line',
            moduleId: 'admission_trend',
            keywords: ['招生', '录取', '趋势', '近5年', '近五年'],
            sql: `SELECT a.year AS 年份, a.planned_count AS 计划招生, a.actual_count AS 实际录取, a.avg_score AS 平均录取分
FROM admissions a
JOIN majors m ON a.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术'
ORDER BY a.year;`,
            data: [
                { 年份: 2021, 计划招生: 100, 实际录取: 98, 平均录取分: 612 },
                { 年份: 2022, 计划招生: 110, 实际录取: 115, 平均录取分: 618 },
                { 年份: 2023, 计划招生: 120, 实际录取: 128, 平均录取分: 625 },
                { 年份: 2024, 计划招生: 130, 实际录取: 138, 平均录取分: 631 },
                { 年份: 2025, 计划招生: 140, 实际录取: 152, 平均录取分: 638 }
            ]
        },
        {
            id: 'tpl_salary_comparison',
            index: 2,
            name: '各院系薪资对比',
            icon: 'fa-coins',
            chartType: 'bar',
            moduleId: 'salary_comparison',
            keywords: ['薪资', '月薪', '工资', '薪酬'],
            sql: `SELECT d.dept_name AS 院系, ROUND(AVG(s.avg_salary), 0) AS 平均月薪,
       ROUND(AVG(s.median_salary), 0) AS 中位月薪, ROUND(MAX(s.max_salary), 0) AS 最高月薪
FROM salary_stats s
JOIN majors m ON s.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE s.year = 2024
GROUP BY d.dept_name
ORDER BY 平均月薪 DESC;`,
            data: [
                { 院系: '人工智能', 平均月薪: 15800, 中位月薪: 14500, 最高月薪: 28000 },
                { 院系: '计算机', 平均月薪: 14200, 中位月薪: 13000, 最高月薪: 25000 },
                { 院系: '电子', 平均月薪: 12800, 中位月薪: 11800, 最高月薪: 22000 },
                { 院系: '自动化', 平均月薪: 11600, 中位月薪: 10800, 最高月薪: 20000 },
                { 院系: '通信', 平均月薪: 10800, 中位月薪: 10000, 最高月薪: 18500 },
                { 院系: '机械', 平均月薪: 9800, 中位月薪: 9200, 最高月薪: 16000 },
                { 院系: '经管', 平均月薪: 8600, 中位月薪: 8000, 最高月薪: 15000 },
                { 院系: '建筑', 平均月薪: 7800, 中位月薪: 7200, 最高月薪: 14000 }
            ]
        },
        {
            id: 'tpl_industry_pie',
            index: 3,
            name: '行业分布',
            icon: 'fa-chart-pie',
            chartType: 'pie',
            moduleId: 'industry_pie',
            keywords: ['行业', '去向', '分布'],
            sql: `SELECT id.industry AS 行业, id.percentage AS 占比
FROM industry_distribution id
JOIN majors m ON id.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术' AND id.year = 2024
ORDER BY id.percentage DESC;`,
            data: [
                { 行业: '互联网/IT', 占比: 32 },
                { 行业: '金融科技', 占比: 18 },
                { 行业: '人工智能', 占比: 15 },
                { 行业: '游戏开发', 占比: 12 },
                { 行业: '云计算', 占比: 10 },
                { 行业: '其他', 占比: 13 }
            ]
        },
        {
            id: 'tpl_location_heatmap',
            index: 4,
            name: '就业地域分布',
            icon: 'fa-map',
            chartType: 'map',
            moduleId: 'location_heatmap',
            keywords: ['地域', '省份', '热力', '地图', '分布'],
            sql: `SELECT jl.province AS 省份, jl.percentage AS 占比
FROM job_locations jl
JOIN majors m ON jl.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术' AND jl.year = 2024
ORDER BY jl.percentage DESC LIMIT 10;`,
            data: [
                { 省份: '北京', 占比: 18.5 }, { 省份: '广东', 占比: 16.2 }, { 省份: '上海', 占比: 14.8 },
                { 省份: '浙江', 占比: 10.3 }, { 省份: '江苏', 占比: 9.7 }, { 省份: '四川', 占比: 7.2 },
                { 省份: '湖北', 占比: 6.1 }, { 省份: '陕西', 占比: 4.8 }, { 省份: '山东', 占比: 4.2 },
                { 省份: '福建', 占比: 3.6 }, { 省份: '湖南', 占比: 2.8 }, { 省份: '河南', 占比: 1.8 },
                { 省份: '安徽', 占比: 1.2 }, { 省份: '辽宁', 占比: 1.0 }, { 省份: '河北', 占比: 0.8 },
                { 省份: '重庆', 占比: 0.7 }, { 省份: '天津', 占比: 0.6 }, { 省份: '云南', 占比: 0.4 },
                { 省份: '贵州', 占比: 0.3 }, { 省份: '甘肃', 占比: 0.2 }
            ]
        }
    ];

    /** 多表 JOIN 联合分析模板 */
    const JOIN_TEMPLATE = {
        id: 'tpl_admission_employment_join',
        index: 6,
        name: '招生就业联合分析',
        icon: 'fa-link',
        chartType: 'bar',
        moduleId: 'admission_employment_join',
        isJoin: true,
        joinTables: ['admissions', 'employment', 'majors', 'departments'],
        keywords: ['联合', 'join', '招生就业', '招生和就业', '跨表', '关联分析', '联合分析'],
        sql: `SELECT d.dept_name AS 院系, m.major_name AS 专业,
       a.actual_count AS 实际录取, e.employment_rate AS 就业率,
       e.employed AS 就业人数, s.avg_salary AS 平均月薪,
       ROUND(e.employment_rate * a.actual_count / 100, 0) AS 有效就业规模
FROM admissions a
JOIN employment e ON a.major_id = e.major_id AND a.year = e.year
JOIN salary_stats s ON e.major_id = s.major_id AND e.year = s.year
JOIN majors m ON a.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE a.year = 2024
ORDER BY 有效就业规模 DESC;`,
        data: [
            { 院系: '计算机学院', 专业: '计算机科学', 实际录取: 138, 就业率: 96.2, 就业人数: 146, 平均月薪: 14200, 有效就业规模: 133 },
            { 院系: '电子学院', 专业: '电子信息', 实际录取: 125, 就业率: 94.8, 就业人数: 131, 平均月薪: 12800, 有效就业规模: 118 },
            { 院系: '自动化学院', 专业: '自动化', 实际录取: 118, 就业率: 93.1, 就业人数: 112, 平均月薪: 11600, 有效就业规模: 110 },
            { 院系: '机械学院', 专业: '机械工程', 实际录取: 132, 就业率: 91.5, 就业人数: 133, 平均月薪: 9800, 有效就业规模: 121 },
            { 院系: '经管学院', 专业: '经管', 实际录取: 165, 就业率: 89.7, 就业人数: 161, 平均月薪: 8600, 有效就业规模: 148 },
            { 院系: '建筑学院', 专业: '建筑学', 实际录取: 88, 就业率: 87.2, 就业人数: 83, 平均月薪: 7800, 有效就业规模: 77 }
        ]
    };

    /** 附加模板：高绩效专业 */
    const EXTRA_TEMPLATE = {
        id: 'tpl_high_performers',
        index: 5,
        name: '高绩效专业',
        icon: 'fa-trophy',
        chartType: 'scatter',
        moduleId: 'high_performers',
        keywords: ['高绩效', '85%', '8000'],
        sql: `SELECT d.dept_name AS 院系, m.major_name AS 专业, e.employment_rate AS 就业率, s.avg_salary AS 平均月薪
FROM employment e
JOIN salary_stats s ON e.major_id = s.major_id AND e.year = s.year
JOIN majors m ON e.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE e.year = 2024 AND e.employment_rate > 85 AND s.avg_salary > 8000
ORDER BY s.avg_salary DESC;`,
        data: [
            { 院系: '计算机学院', 专业: '计算机科学', 就业率: 96.2, 平均月薪: 14200 },
            { 院系: '电子学院', 专业: '电子信息', 就业率: 94.8, 平均月薪: 12800 },
            { 院系: '自动化学院', 专业: '自动化', 就业率: 93.1, 平均月薪: 11600 },
            { 院系: '机械学院', 专业: '机械工程', 就业率: 91.5, 平均月薪: 9800 },
            { 院系: '经管学院', 专业: '经管', 就业率: 89.7, 平均月薪: 8600 }
        ]
    };

    /** 年份系数 — Mock 模式下按年份微调数据 */
    const YEAR_FACTORS = {
        2021: { empRate: -3.5, salary: -12, admission: -18, trend: 0 },
        2022: { empRate: -2.2, salary: -8, admission: -10, trend: 1 },
        2023: { empRate: -1.0, salary: -4, admission: -5, trend: 2 },
        2024: { empRate: 0, salary: 0, admission: 0, trend: 3 },
        2025: { empRate: 0.8, salary: 3, admission: 5, trend: 4 }
    };

    /** 省份名称 → GeoJSON 标准名 */
    const PROVINCE_GEO_MAP = {
        '北京': '北京市', '天津': '天津市', '上海': '上海市', '重庆': '重庆市',
        '河北': '河北省', '山西': '山西省', '辽宁': '辽宁省', '吉林': '吉林省',
        '黑龙江': '黑龙江省', '江苏': '江苏省', '浙江': '浙江省', '安徽': '安徽省',
        '福建': '福建省', '江西': '江西省', '山东': '山东省', '河南': '河南省',
        '湖北': '湖北省', '湖南': '湖南省', '广东': '广东省', '海南': '海南省',
        '四川': '四川省', '贵州': '贵州省', '云南': '云南省', '陕西': '陕西省',
        '甘肃': '甘肃省', '青海': '青海省', '台湾': '台湾省',
        '内蒙古': '内蒙古自治区', '广西': '广西壮族自治区', '西藏': '西藏自治区',
        '宁夏': '宁夏回族自治区', '新疆': '新疆维吾尔自治区', '香港': '香港特别行政区', '澳门': '澳门特别行政区'
    };

    function toGeoProvince(shortName) {
        return PROVINCE_GEO_MAP[shortName] || shortName;
    }

    function fromGeoProvince(geoName) {
        for (const [k, v] of Object.entries(PROVINCE_GEO_MAP)) {
            if (v === geoName) return k;
        }
        return geoName.replace(/(省|市|自治区|特别行政区|壮族|回族|维吾尔)/g, '');
    }

    /** 按年份获取 KPI */
    function getKpisForYear(year) {
        const f = YEAR_FACTORS[year] || YEAR_FACTORS[2024];
        const baseRate = 91.2 + f.empRate;
        const baseSalary = 11350 + f.salary * 50;
        const baseAdmission = 12480 + f.admission * 120;
        return [
            { label: '平均就业率', value: baseRate.toFixed(1) + '%', trend: (f.empRate >= 0 ? '+' : '') + (f.empRate + 2.1).toFixed(1) + '%', icon: 'fa-briefcase', color: '#16a34a' },
            { label: '总招生人数', value: Math.round(baseAdmission).toLocaleString(), trend: (f.admission >= 0 ? '+' : '') + (f.admission + 7.8).toFixed(1) + '%', icon: 'fa-user-graduate', color: '#2563eb' },
            { label: '平均月薪', value: '¥' + Math.round(baseSalary).toLocaleString(), trend: (f.salary >= 0 ? '+' : '') + (f.salary + 5.3).toFixed(1) + '%', icon: 'fa-coins', color: '#f59e0b' },
            { label: '覆盖专业', value: '48', trend: '稳定', icon: 'fa-book', color: '#8b5cf6' }
        ];
    }

    /** 按年份调整模块数据 */
    function buildModulesForYear(year, deptFilter) {
        const modules = buildModules();
        const f = YEAR_FACTORS[year] || YEAR_FACTORS[2024];
        const yr = Number(year);

        modules.forEach(mod => {
            mod.title = mod.title.replace(/\(\d{4}\)|\(\d{4}-\d{4}\)/g, '').trim();
            if (mod.id === 'admission_trend') {
                mod.title = `计算机专业 · 招生趋势 (${yr - 4}-${yr})`;
            } else if (mod.id === 'location_heatmap' || mod.id === 'industry_pie') {
                mod.title = mod.title.replace(/2024/g, String(yr)) + ` (${yr})`;
            } else {
                mod.title = mod.title.replace(/2024/g, String(yr)) + (mod.title.includes(String(yr)) ? '' : ` (${yr})`);
            }

            if (mod.chartType === 'bar' && mod.data.series) {
                mod.data.series.forEach(s => {
                    if (/就业率/.test(s.name)) {
                        s.data = s.data.map(v => +(v + f.empRate).toFixed(1));
                    } else if (/月薪|薪资/.test(s.name)) {
                        s.data = s.data.map(v => Math.round(v * (1 + f.salary / 100)));
                    } else if (/录取|招生/.test(s.name)) {
                        s.data = s.data.map(v => Math.round(v * (1 + f.admission / 100)));
                    }
                });
            }
            if (mod.chartType === 'line' && mod.data.series) {
                const startYear = yr - 4;
                mod.data.categories = [0, 1, 2, 3, 4].map(i => String(startYear + i));
                mod.data.series.forEach(s => {
                    s.data = s.data.map((v, i) => {
                        const offset = (i - f.trend) * 0.03;
                        return Math.round(v * (1 + f.admission / 100 + offset));
                    });
                });
            }
            if (mod.chartType === 'scatter' && mod.data.series) {
                mod.data.series[0].data = mod.data.series[0].data.map(([emp, sal]) => [
                    +(emp + f.empRate).toFixed(1),
                    Math.round(sal * (1 + f.salary / 100))
                ]);
            }
            if (mod.chartType === 'map' && mod.data.mapData) {
                mod.data.mapData = mod.data.mapData.map(d => {
                    const raw = d.rawName || (window.CampusMockData?.fromGeoProvince?.(d.name) ?? d.name);
                    const baseVal = d.rawValue ?? d.value;
                    const num = baseVal == null || baseVal === '' ? null : Number(baseVal);
                    const adjusted = num === null || !Number.isFinite(num) ? null : +(num * (1 + f.empRate / 200)).toFixed(1);
                    return {
                        name: toGeoProvince(raw),
                        value: adjusted,
                        rawName: raw,
                        rawValue: baseVal
                    };
                });
                mod.data.mapDetail = SQL_TEMPLATES[4].data.map(r => {
                    const pct = +(r.占比 * (1 + f.empRate / 200)).toFixed(1);
                    return {
                        province: r.省份,
                        geoName: toGeoProvince(r.省份),
                        percentage: Number.isFinite(pct) ? pct : null,
                        rank: 0
                    };
                });
                mod.data.mapDetail.sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0));
                mod.data.mapDetail.forEach((d, i) => { d.rank = i + 1; });
            }
            if (mod.chartType === 'pie' && mod.data.series) {
                mod.data.series[0].data = mod.data.series[0].data.map((v, i) => +(v * (1 + (i % 3) * 0.005)).toFixed(1));
            }
        });

        if (deptFilter && deptFilter !== 'all') {
            return modules.map(mod => {
                if (mod.data.categories && mod.chartType !== 'map' && mod.chartType !== 'line') {
                    const idx = mod.data.categories.findIndex(c => c.includes(deptFilter));
                    if (idx >= 0) {
                        const m = JSON.parse(JSON.stringify(mod));
                        m.data.categories = [m.data.categories[idx]];
                        m.data.series.forEach(s => { s.data = [s.data[idx]]; });
                        m.title += ` · ${deptFilter}`;
                        return m;
                    }
                }
                return mod;
            });
        }
        return modules;
    }

    /** Dashboard KPI 概览（默认 2024） */
    const DASHBOARD_KPIS = getKpisForYear(2024);

    /** 对比分析 Mock 数据 */
    const COMPARE_DATA = {
        year: {
            title: '2023 vs 2024 各院系就业率对比',
            categories: ['计算机', '电子', '自动化', '机械', '经管', '建筑'],
            series: [
                { name: '2023', data: [94.1, 92.5, 91.2, 89.8, 87.3, 85.1] },
                { name: '2024', data: [96.2, 94.8, 93.1, 91.5, 89.7, 87.2] }
            ],
            chartType: 'bar'
        },
        dept: {
            title: '2024 各院系平均月薪对比',
            categories: ['人工智能', '计算机', '电子', '自动化', '通信', '机械', '经管', '建筑'],
            series: [{ name: '平均月薪 (元)', data: [15800, 14200, 12800, 11600, 10800, 9800, 8600, 7800] }],
            chartType: 'bar'
        },
        province: {
            title: '2024 计算机专业就业省份分布',
            mapData: SQL_TEMPLATES[4].data.map(r => ({ name: r.省份, value: r.占比 })),
            chartType: 'map'
        }
    };

    /** 行星模块可视化配置（与 index.html UI 对齐） */
    function buildModules() {
        const tplToModule = (tpl, extra) => {
            const mod = {
                id: tpl.moduleId,
                name: tpl.name.replace(/排名|趋势|对比|分布/g, '').slice(0, 6) || tpl.name,
                sub: tpl.name,
                icon: tpl.icon,
                color: ['green', 'blue', 'teal', 'orange', 'purple', 'indigo'][tpl.index] || 'blue',
                chartType: tpl.chartType,
                title: tpl.name + ' (2024)',
                desc: '',
                tableRef: tpl.id,
                sqlTemplate: tpl.id,
                templateId: tpl.id
            };
            if (tpl.chartType === 'map') {
                mod.data = {
                    mapData: tpl.data.map(r => ({
                        name: toGeoProvince(r.省份),
                        value: r.占比 ?? null,
                        rawName: r.省份
                    })),
                    mapDetail: tpl.data.map((r, i) => ({
                        province: r.省份,
                        geoName: toGeoProvince(r.省份),
                        percentage: r.占比 ?? null,
                        rank: i + 1
                    }))
                };
            } else if (tpl.chartType === 'scatter') {
                mod.data = {
                    categories: tpl.data.map(r => r.专业),
                    series: [{ name: '就业率 vs 薪资', data: tpl.data.map(r => [r.就业率, r.平均月薪]) }]
                };
            } else if (tpl.chartType === 'pie') {
                mod.data = {
                    categories: tpl.data.map(r => r.行业),
                    series: [{ name: '占比 (%)', data: tpl.data.map(r => r.占比) }]
                };
            } else if (tpl.chartType === 'line') {
                mod.data = {
                    categories: tpl.data.map(r => String(r.年份)),
                    series: [
                        { name: '计划招生', data: tpl.data.map(r => r.计划招生) },
                        { name: '实际录取', data: tpl.data.map(r => r.实际录取) }
                    ]
                };
            } else if (tpl.isJoin && tpl.data[0]['实际录取'] !== undefined) {
                mod.data = {
                    categories: tpl.data.map(r => r.专业),
                    series: [
                        { name: '实际录取', data: tpl.data.map(r => r.实际录取) },
                        { name: '就业率 (%)', data: tpl.data.map(r => r.就业率) }
                    ]
                };
                mod.chartType = 'bar';
            } else {
                const labelKey = tpl.data[0]['专业'] ? '专业' : (tpl.data[0]['院系'] ? '院系' : Object.keys(tpl.data[0])[0]);
                const valueKey = tpl.data[0]['就业率'] !== undefined ? '就业率' : (tpl.data[0]['平均月薪'] !== undefined ? '平均月薪' : Object.keys(tpl.data[0])[1]);
                mod.data = {
                    categories: tpl.data.map(r => r[labelKey]),
                    series: [{ name: valueKey, data: tpl.data.map(r => r[valueKey]) }]
                };
            }
            if (extra) Object.assign(mod, extra);
            return mod;
        };

        const modules = SQL_TEMPLATES.map(t => tplToModule(t));
        modules.push(tplToModule(EXTRA_TEMPLATE, {
            name: '高绩效专业',
            sub: '就业率>85% 薪资>8000',
            title: '高绩效专业 · 就业率 vs 薪资 (2024)',
            desc: '计算机、电子、自动化就业率和薪资双高'
        }));
        modules.push(tplToModule(JOIN_TEMPLATE, {
            name: '联合分析',
            sub: '招生+就业 JOIN',
            title: '2024 招生就业联合分析',
            desc: '跨表关联揭示招生规模与就业质量的关系，计算机、经管有效就业规模领先'
        }));
        modules[0].desc = '计算机、电子信息、自动化位列前三';
        modules[1].desc = '近五年招生人数稳步增长，年均复合增长率 7.8%';
        modules[1].title = '计算机专业 · 招生趋势 (2021-2025)';
        modules[2].desc = '人工智能、计算机、电子专业薪资领先';
        modules[2].title = '2024 各院系平均月薪 (元)';
        modules[3].desc = '互联网/IT 占比最高，金融科技与 AI 增长迅速';
        modules[3].title = '计算机专业 · 行业分布 (2024)';
        modules[4].desc = '主要流向北上广深及长三角、珠三角地区';
        modules[4].title = '计算机专业 · 就业地域分布 (2024)';
        return modules;
    }

    global.CampusMockData = {
        SQL_TEMPLATES,
        EXTRA_TEMPLATE,
        JOIN_TEMPLATE,
        ALL_TEMPLATES: [...SQL_TEMPLATES, EXTRA_TEMPLATE, JOIN_TEMPLATE],
        COMPARE_DATA,
        DASHBOARD_KPIS,
        YEAR_FACTORS,
        PROVINCE_GEO_MAP,
        toGeoProvince,
        fromGeoProvince,
        getKpisForYear,
        buildModulesForYear,
        buildModules
    };
})(typeof window !== 'undefined' ? window : global);
