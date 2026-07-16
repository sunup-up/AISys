/**
 * Text2SQL 引擎 — 自然语言→SQL，封装为 FC 工具供 Agent 调用
 * @module CampusText2SQL
 */
(function (global) {
    'use strict';

    const mockData = () => global.CampusMockData;
    const analysis = () => global.CampusAnalysisEngine;

    /** FC 工具定义（OpenAI Function Calling 兼容格式） */
    const FC_TOOLS = [
        {
            type: 'function',
            function: {
                name: 'text2sql_query',
                description: '将自然语言问题转换为 SQL 并执行查询，返回数据、图表类型和解读。适用于招生、就业、薪资、行业、地域等校园数据分析。',
                parameters: {
                    type: 'object',
                    properties: {
                        query: { type: 'string', description: '用户的自然语言查询，如"2024年各专业就业率排名"' },
                        session_id: { type: 'string', description: '会话 ID，可选' }
                    },
                    required: ['query']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'compare_analysis',
                description: '按年份、学院/院系、省份等维度进行对比分析',
                parameters: {
                    type: 'object',
                    properties: {
                        dimension: {
                            type: 'string',
                            enum: ['year', 'dept', 'province'],
                            description: '对比维度：year=年份, dept=院系, province=省份'
                        },
                        filters: { type: 'object', description: '可选过滤条件，如 { year: 2024, dept: "计算机学院" }' }
                    },
                    required: ['dimension']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'detect_anomalies',
                description: '对查询结果数据进行异常值和趋势突变检测',
                parameters: {
                    type: 'object',
                    properties: {
                        data: { type: 'array', description: '待检测的数据数组' },
                        z_threshold: { type: 'number', description: 'Z-score 阈值，默认 1.8' }
                    },
                    required: ['data']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'execute_sql_template',
                description: '执行预置 SQL 模板（5个常用查询）',
                parameters: {
                    type: 'object',
                    properties: {
                        template_id: {
                            type: 'string',
                            enum: [
                                'tpl_employment_rates',
                                'tpl_admission_trend',
                                'tpl_salary_comparison',
                                'tpl_industry_pie',
                                'tpl_location_heatmap'
                            ],
                            description: '模板 ID'
                        }
                    },
                    required: ['template_id']
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'generate_report',
                description: '自动查询多维度数据，生成完整分析报告（含图表+文字解读）',
                parameters: {
                    type: 'object',
                    properties: {
                        year: { type: 'number', description: '报告年份，默认当前年' },
                        dimensions: {
                            type: 'array',
                            items: { type: 'string' },
                            description: '分析维度：employment, admission, salary, location, join'
                        }
                    }
                }
            }
        },
        {
            type: 'function',
            function: {
                name: 'upload_csv',
                description: '上传 CSV 文件导入数据库',
                parameters: {
                    type: 'object',
                    properties: {
                        table_name: { type: 'string', description: '目标表名' },
                        file_content: { type: 'string', description: 'CSV 文本内容' }
                    },
                    required: ['table_name', 'file_content']
                }
            }
        }
    ];

    const Text2SQLEngine = {
        FC_TOOLS,

        /** 获取所有 FC 工具 schema */
        getToolDefinitions() {
            return FC_TOOLS;
        },

        /** 匹配预置模板或特殊意图 */
        matchTemplate(query) {
            const q = (query || '').toLowerCase();
            const md = mockData();
            if (!md) return null;

            // 自动报告
            if (/报告|分析报告|完整分析|全面分析|自动生成报告|综合报告/.test(q)) {
                return { type: 'report' };
            }

            // 多表 JOIN（优先于普通模板）
            if (/联合|join|跨表|关联查询|招生.*就业|就业.*招生/.test(q)) {
                return { type: 'template', template: md.JOIN_TEMPLATE };
            }

            // 对比分析（年份优先于院系）
            if (/对比|比较|vs|versus/.test(q)) {
                if (/省|地域|地图|province/.test(q)) return { type: 'compare', dimension: 'province' };
                if (/20\d{2}|年度|年份|同比|环比/.test(q)) return { type: 'compare', dimension: 'year' };
                if (/院|系|专业|dept/.test(q)) return { type: 'compare', dimension: 'dept' };
                return { type: 'compare', dimension: 'year' };
            }

            // 异常检测
            if (/异常|离群|突变|outlier|anomaly/.test(q)) {
                return { type: 'anomaly' };
            }

            // 模板匹配
            let best = null;
            let bestScore = 0;
            md.ALL_TEMPLATES.forEach(tpl => {
                let score = 0;
                tpl.keywords.forEach(kw => {
                    if (q.includes(kw.toLowerCase())) score += kw.length;
                });
                if (score > bestScore) {
                    bestScore = score;
                    best = tpl;
                }
            });
            if (best && bestScore >= 2) return { type: 'template', template: best };
            return null;
        },

        /** 自然语言 → SQL（Mock 规则引擎） */
        text2sql(query) {
            const match = this.matchTemplate(query);
            const eng = analysis();

            if (match && match.type === 'report') {
                const report = eng.generateReport();
                return {
                    sql: '-- 多维度自动报告：employment + admissions + salary + job_locations JOIN',
                    data: [],
                    report,
                    chart: { type: 'report', title: report.title },
                    intent: 'report'
                };
            }

            if (match && match.type === 'compare') {
                const cmp = eng.compareAnalysis({ dimension: match.dimension });
                return {
                    sql: `-- 对比分析: ${match.dimension}\n-- 后端可替换为真实 SQL`,
                    data: cmp.data,
                    chart: cmp.chart,
                    chartModule: cmp.chartModule,
                    compareResult: cmp,
                    templateId: 'compare_' + match.dimension,
                    intent: 'compare'
                };
            }

            if (match && match.type === 'template') {
                const tpl = match.template;
                const chart = eng.recommendChart(tpl.data, tpl.sql);
                return {
                    sql: tpl.sql,
                    data: tpl.data,
                    chart: { type: tpl.chartType, title: tpl.name, ...chart },
                    chartModule: eng.dataToChartModule(tpl.data, { type: tpl.chartType, title: tpl.name }, query),
                    templateId: tpl.id,
                    moduleId: tpl.moduleId,
                    templateIndex: tpl.index,
                    intent: 'template',
                    isJoin: !!tpl.isJoin || (tpl.sql.split('JOIN').length > 2)
                };
            }

            if (match && match.type === 'anomaly') {
                const tpl = mockData().SQL_TEMPLATES[1]; // 默认用招生趋势做异常演示
                const anomalies = eng.detectAnomalies(tpl.data);
                return {
                    sql: tpl.sql + '\n-- + 异常检测分析',
                    data: tpl.data,
                    chart: { type: 'line', title: '招生趋势（含异常检测）' },
                    anomalies,
                    templateId: tpl.id,
                    moduleId: tpl.moduleId,
                    templateIndex: tpl.index,
                    intent: 'anomaly'
                };
            }

            return {
                sql: '-- 未识别查询意图，请尝试：就业率、招生趋势、薪资对比、行业分布、地域分布',
                data: [],
                chart: null,
                intent: 'unknown'
            };
        },

        /** FC 工具统一执行入口 — Agent / 后端可调用 */
        async executeTool(toolName, args) {
            const eng = analysis();
            switch (toolName) {
                case 'text2sql_query':
                    return this.processQuery(args.query, args.session_id);
                case 'compare_analysis':
                    return eng.compareAnalysis({ dimension: args.dimension, filters: args.filters });
                case 'detect_anomalies':
                    return eng.detectAnomalies(args.data, { zThreshold: args.z_threshold });
                case 'execute_sql_template': {
                    const tpl = mockData().ALL_TEMPLATES.find(t => t.id === args.template_id);
                    if (!tpl) return { error: '模板不存在' };
                    return {
                        sql: tpl.sql,
                        data: tpl.data,
                        chart: eng.recommendChart(tpl.data, tpl.sql),
                        moduleId: tpl.moduleId,
                        templateIndex: tpl.index
                    };
                }
                case 'generate_report':
                    return eng.generateReport(args);
                case 'upload_csv':
                    return global.CampusDataService.uploadCsv(args.file_content, args.table_name);
                default:
                    return { error: `未知工具: ${toolName}` };
            }
        },

        /** 完整查询流水线：Text2SQL → 异常检测 → LLM解读 */
        async processQuery(query, sessionId) {
            const eng = analysis();
            const t2s = this.text2sql(query);
            let anomalies = t2s.anomalies || null;

            if (!anomalies && t2s.data && t2s.data.length >= 3 && /异常|检测/.test(query)) {
                anomalies = eng.detectAnomalies(t2s.data);
            } else if (!anomalies && t2s.data && t2s.data.length >= 3) {
                anomalies = eng.detectAnomalies(t2s.data);
            }

            const interpretation = eng.interpretResults({
                query,
                data: t2s.data,
                sql: t2s.sql,
                anomalies,
                compareResult: t2s.compareResult
            });

            let answer = '';
            if (t2s.intent === 'report' && t2s.report) {
                answer = `📄 **${t2s.report.title}** 已生成\n\n`
                    + `共 ${t2s.report.sections.length} 个章节，包含 ${t2s.report.charts.length} 张图表。\n\n`
                    + `**执行摘要**：${t2s.report.sections[0].content.slice(0, 120)}...\n\n`
                    + `👉 点击「查看完整报告」或在左侧导航进入「分析报告」页浏览。`;
            } else if (t2s.intent === 'unknown') {
                answer = '🔍 我理解您想查询数据，但请更具体一些。\n\n您可以尝试:\n' +
                    '• "2024年各专业就业率排名"\n' +
                    '• "招生就业联合分析"\n' +
                    '• "生成2024校园数据综合分析报告"\n' +
                    '• "对比2023和2024年各院系就业率"\n' +
                    '• "计算机专业就业地域分布"\n\n' +
                    '💡 也可点击下方的快捷指令。';
            } else if (t2s.isJoin) {
                answer = `🔗 **多表 JOIN 查询结果**\n\n` + eng.formatDataPreview(t2s.data) + '\n\n' + interpretation
                    + '\n\n📌 关联表：`admissions` ⋈ `employment` ⋈ `salary_stats` ⋈ `majors` ⋈ `departments`';
            } else if (t2s.compareResult) {
                answer = t2s.compareResult.interpretation + '\n\n' + eng.formatDataPreview(t2s.data);
            } else {
                const title = t2s.chart ? `📊 **${t2s.chart.title}**` : '📊 **查询结果**';
                answer = title + '\n\n' + eng.formatDataPreview(t2s.data) + '\n\n' + interpretation;
            }

            return {
                answer,
                sql: t2s.sql,
                data: t2s.data,
                chart: t2s.chart,
                chartModule: t2s.chartModule,
                report: t2s.report || null,
                moduleId: t2s.moduleId,
                templateId: t2s.templateId,
                templateIndex: t2s.templateIndex,
                anomalies,
                interpretation,
                session_id: sessionId,
                intent: t2s.intent,
                isJoin: t2s.isJoin || false
            };
        }
    };

    global.CampusText2SQL = Text2SQLEngine;
    global.CampusDataTools = {
        definitions: FC_TOOLS,
        execute: (name, args) => Text2SQLEngine.executeTool(name, args),
        text2sql: (q) => Text2SQLEngine.processQuery(q),
        getTemplates: () => (mockData() || {}).SQL_TEMPLATES
    };
})(typeof window !== 'undefined' ? window : global);
