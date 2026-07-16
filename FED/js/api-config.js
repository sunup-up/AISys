/**
 * 后端 API 配置 — 后续后端缝合时只需修改此处
 * @module CampusAPIConfig
 */
(function (global) {
    'use strict';

    const CampusAPIConfig = {
        /** 是否强制走真实后端（false 时后端不可达则自动降级 mock） */
        forceBackend: false,

        /** API 根路径，部署时可改为 '/api/v1' 等 */
        baseURL: 'http://localhost:8001',

        endpoints: {
            health: '/api/health',
            agentQuery: '/api/ask',
            text2sql: '/api/text2sql',
            executeSql: '/api/sql/execute',
            sqlTemplates: '/api/templates',
            interpret: '/api/llm/interpret',
            compare: '/api/analysis/compare',
            anomaly: '/api/analysis/anomaly',
            chartRecommend: '/api/chart/recommend',
            generateReport: '/api/report/generate',
            uploadCsv: '/api/data/upload',
            joinQuery: '/api/sql/join'
        },

        /** 请求超时 (ms) */
        timeout: 30000,

        /** 健康检查超时 (ms) */
        healthTimeout: 3000,

        getURL(key) {
            return this.baseURL + (this.endpoints[key] || key);
        }
    };

    global.CampusAPIConfig = CampusAPIConfig;
})(typeof window !== 'undefined' ? window : global);
