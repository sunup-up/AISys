/**
 * 后端 API 契约 — 前端预留接口
 *
 * GET  /api/agent/health
 * POST /api/agent/query          { query, session_id }
 * POST /api/text2sql             { query }
 * POST /api/sql/execute          { sql }
 * POST /api/sql/join             { tables[], conditions }
 * GET  /api/sql/templates
 * POST /api/llm/interpret        { query, data, sql }
 * POST /api/analysis/compare     { dimension, filters }
 * POST /api/analysis/anomaly     { data, z_threshold }
 * POST /api/report/generate      { year, dimensions[] }
 * POST /api/data/upload          FormData: file, table_name
 *
 * FC 工具: window.CampusDataTools
 *   text2sql_query | compare_analysis | detect_anomalies
 *   execute_sql_template | generate_report | upload_csv
 */
