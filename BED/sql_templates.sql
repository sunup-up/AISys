-- ============================================================
-- AI数据分析助手 - 预置SQL模板
-- 5个基础模板 + 1个地域分布模板
-- 数据库: admission.db
-- ============================================================

-- ------------------------------------------------------------
-- 模板①: 某年各专业就业率排名 → 柱状图
-- ------------------------------------------------------------
-- 场景: 用户问 "2024年哪个专业就业率最高"
-- 关联表: employment + majors + departments
SELECT
    d.dept_name AS 院系,
    m.major_name AS 专业,
    e.employment_rate AS 就业率,
    e.graduates AS 毕业生人数,
    e.employed AS 就业人数,
    e.further_study AS 深造人数
FROM employment e
JOIN majors m ON e.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE e.year = 2024
ORDER BY e.employment_rate DESC;

-- ------------------------------------------------------------
-- 模板②: 某专业近年招生人数趋势 → 折线图
-- ------------------------------------------------------------
-- 场景: 用户问 "计算机科学与技术专业近5年招生趋势"
-- 关联表: admissions + majors
SELECT
    a.year AS 年份,
    a.planned_count AS 计划招生,
    a.actual_count AS 实际录取,
    a.avg_score AS 平均录取分
FROM admissions a
JOIN majors m ON a.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术'
ORDER BY a.year;

-- ------------------------------------------------------------
-- 模板③: 各院系平均薪资对比 → 柱状图
-- ------------------------------------------------------------
-- 场景: 用户问 "2024年哪个院系工资最高"
-- 关联表: salary_stats + majors + departments
SELECT
    d.dept_name AS 院系,
    ROUND(AVG(s.avg_salary), 0) AS 平均月薪,
    ROUND(AVG(s.median_salary), 0) AS 中位月薪,
    ROUND(MAX(s.max_salary), 0) AS 最高月薪
FROM salary_stats s
JOIN majors m ON s.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE s.year = 2024
GROUP BY d.dept_name
ORDER BY 平均月薪 DESC;

-- ------------------------------------------------------------
-- 模板④: 某专业毕业生行业分布 → 饼图
-- ------------------------------------------------------------
-- 场景: 用户问 "计算机专业毕业生都去了哪些行业"
-- 关联表: industry_distribution + majors
SELECT
    id.industry AS 行业,
    id.percentage AS 占比
FROM industry_distribution id
JOIN majors m ON id.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术'
  AND id.year = 2024
ORDER BY id.percentage DESC;

-- ------------------------------------------------------------
-- 模板⑤: 某专业毕业生省份分布 → 柱状图（也可做热力图）
-- ------------------------------------------------------------
-- 场景: 用户问 "2024届计算机毕业生主要去了哪些省份"
-- 关联表: job_locations + majors
SELECT
    jl.province AS 省份,
    jl.percentage AS 占比
FROM job_locations jl
JOIN majors m ON jl.major_id = m.major_id
WHERE m.major_name = '计算机科学与技术'
  AND jl.year = 2024
ORDER BY jl.percentage DESC
LIMIT 10;

-- ------------------------------------------------------------
-- 模板⑥ (附加): 高就业率高薪资专业查询 → 明细表
-- ------------------------------------------------------------
-- 场景: 用户问 "哪些专业就业率超过85%且月薪超过8000"
-- 关联表: employment + salary_stats + majors + departments
SELECT
    d.dept_name AS 院系,
    m.major_name AS 专业,
    e.employment_rate AS 就业率,
    s.avg_salary AS 平均月薪
FROM employment e
JOIN salary_stats s ON e.major_id = s.major_id AND e.year = s.year
JOIN majors m ON e.major_id = m.major_id
JOIN departments d ON m.dept_id = d.dept_id
WHERE e.year = 2024
  AND e.employment_rate > 85
  AND s.avg_salary > 8000
ORDER BY s.avg_salary DESC;