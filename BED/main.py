from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from text2sql_engine import Text2SQLEngine
import re
import io
import base64
import pandas as pd

app = FastAPI(title="AI数据分析助手 - 招生就业双业务线")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

engine = Text2SQLEngine()


# ============================================================
# 请求模型
# ============================================================
class QuestionRequest(BaseModel):
    question: str


# ============================================================
# 接口1：自然语言提问（核心接口）
# ============================================================
@app.post("/api/ask")
async def ask(request: QuestionRequest):
    try:
        result = engine.answer(request.question)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口2：健康检查
# ============================================================
@app.get("/api/health")
async def health():
    tables = []
    if engine.conn:
        cursor = engine.conn.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = [row[0] for row in cursor.fetchall()]
    return {
        "status": "ok",
        "message": "AI数据分析助手运行正常",
        "tables": tables,
        "template_count": len(engine.templates)
    }


# ============================================================
# 接口3：查看所有SQL模板
# ============================================================
@app.get("/api/templates")
async def get_templates():
    """查看所有模板"""
    return {"templates": engine.templates}


# ============================================================
# 接口4：对比分析
# ============================================================
@app.post("/api/analysis/compare")
async def analysis_compare(request: QuestionRequest):
    """
    对比分析接口
    前端调用场景：用户选择多个专业/院系进行对比
    支持：就业率对比、薪资对比、招生对比
    """
    try:
        question = request.question

        # 提取对比实体（专业/院系名称）
        entities = _extract_entities(question)

        if not entities or len(entities) < 2:
            return {
                "status": "error",
                "message": "请至少选择2个对比对象",
                "data": []
            }

        results = []
        for entity in entities:
            # 判断查询类型
            if "就业率" in question:
                sql = f"""
                    SELECT 
                        d.dept_name AS 院系,
                        m.major_name AS 专业,
                        e.employment_rate AS 就业率,
                        e.graduates AS 毕业生人数
                    FROM employment e
                    JOIN majors m ON e.major_id = m.major_id
                    JOIN departments d ON m.dept_id = d.dept_id
                    WHERE e.year = 2024 
                    AND m.major_name LIKE '%{entity}%'
                """
            elif "薪资" in question or "工资" in question:
                sql = f"""
                    SELECT 
                        d.dept_name AS 院系,
                        m.major_name AS 专业,
                        ROUND(AVG(s.avg_salary), 0) AS 平均月薪,
                        ROUND(AVG(s.median_salary), 0) AS 中位月薪
                    FROM salary_stats s
                    JOIN majors m ON s.major_id = m.major_id
                    JOIN departments d ON m.dept_id = d.dept_id
                    WHERE s.year = 2024 
                    AND m.major_name LIKE '%{entity}%'
                    GROUP BY m.major_name
                """
            elif "招生" in question:
                sql = f"""
                    SELECT 
                        m.major_name AS 专业,
                        a.year AS 年份,
                        a.actual_count AS 实际录取,
                        a.avg_score AS 平均分
                    FROM admissions a
                    JOIN majors m ON a.major_id = m.major_id
                    WHERE m.major_name LIKE '%{entity}%'
                    ORDER BY a.year
                """
            else:
                # 默认对比就业率
                sql = f"""
                    SELECT 
                        m.major_name AS 专业,
                        e.employment_rate AS 就业率
                    FROM employment e
                    JOIN majors m ON e.major_id = m.major_id
                    WHERE e.year = 2024 
                    AND m.major_name LIKE '%{entity}%'
                """

            data = engine.execute_sql(sql)
            if data["success"] and data["data"]:
                results.extend(data["data"])

        # 确定图表类型
        chart_type = "bar"
        chart_title = "对比分析"
        if "趋势" in question or "变化" in question:
            chart_type = "line"
            chart_title = "趋势对比"

        # 确定对比维度
        x_field = "专业"
        y_field = "就业率"
        if "薪资" in question or "工资" in question:
            y_field = "平均月薪"
        elif "招生" in question:
            y_field = "实际录取"

        return {
            "status": "success",
            "data": results,
            "chart": {
                "type": chart_type,
                "title": chart_title,
                "x_field": x_field,
                "y_field": y_field
            },
            "message": f"成功对比 {len(entities)} 项"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口5：异常检测
# ============================================================
@app.post("/api/analysis/anomaly")
async def analysis_anomaly(request: QuestionRequest):
    """
    异常检测接口
    前端调用场景：检测就业率异常偏低或异常偏高的专业
    支持：就业率异常、薪资异常
    """
    try:
        question = request.question
        threshold = _extract_threshold(question)

        if threshold is None:
            threshold = 80  # 默认低于80%视为异常

        # 判断检测类型
        if "薪资" in question or "工资" in question:
            # 薪资异常检测（薪资低于平均水平）
            sql = f"""
                SELECT 
                    d.dept_name AS 院系,
                    m.major_name AS 专业,
                    s.avg_salary AS 平均月薪,
                    s.median_salary AS 中位月薪,
                    ROUND(s.avg_salary - avg_tbl.avg_salary, 0) AS 偏差
                FROM salary_stats s
                JOIN majors m ON s.major_id = m.major_id
                JOIN departments d ON m.dept_id = d.dept_id
                JOIN (SELECT AVG(avg_salary) AS avg_salary FROM salary_stats WHERE year = 2024) avg_tbl
                WHERE s.year = 2024
                AND s.avg_salary < avg_tbl.avg_salary * 0.85
                ORDER BY s.avg_salary ASC
                LIMIT 20
            """
            anomaly_type = "薪资偏低"
            value_field = "平均月薪"
        else:
            # 就业率异常检测（默认）
            sql = f"""
                SELECT 
                    d.dept_name AS 院系,
                    m.major_name AS 专业,
                    e.employment_rate AS 就业率,
                    ROUND(e.employment_rate - avg_tbl.avg_rate, 1) AS 偏差
                FROM employment e
                JOIN majors m ON e.major_id = m.major_id
                JOIN departments d ON m.dept_id = d.dept_id
                JOIN (SELECT AVG(employment_rate) AS avg_rate FROM employment WHERE year = 2024) avg_tbl
                WHERE e.year = 2024
                AND e.employment_rate < {threshold}
                ORDER BY e.employment_rate ASC
                LIMIT 20
            """
            anomaly_type = "就业率偏低"
            value_field = "就业率"

        data = engine.execute_sql(sql)

        if not data["success"]:
            return {
                "status": "error",
                "message": data.get("error", "查询失败"),
                "data": []
            }

        # 标记异常类型和建议
        for row in data["data"]:
            row["anomaly_type"] = anomaly_type
            row["suggestion"] = f"建议关注该专业的{anomaly_type}情况，分析原因并制定改进措施"

        return {
            "status": "success",
            "data": data["data"],
            "summary": {
                "total": data["row_count"],
                "threshold": threshold,
                "type": anomaly_type,
                "value_field": value_field
            },
            "message": f"发现 {data['row_count']} 个异常项"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口6：报表生成
# ============================================================
@app.post("/api/report/generate")
async def report_generate(request: QuestionRequest):
    """
    报表生成接口
    前端调用场景：生成专业/院系的综合报表
    包含：就业数据、薪资数据、招生数据、总结指标
    """
    try:
        question = request.question
        major_name = _extract_major_name(question)

        if not major_name:
            return {
                "status": "error",
                "message": "请指定专业名称，例如：生成计算机科学与技术专业报表"
            }

        # 1. 查询就业数据
        emp_sql = f"""
            SELECT 
                year AS 年份,
                employment_rate AS 就业率,
                further_study_rate AS 深造率,
                employed AS 就业人数,
                further_study AS 深造人数,
                graduates AS 毕业生人数
            FROM employment
            WHERE major_id IN (SELECT major_id FROM majors WHERE major_name LIKE '%{major_name}%')
            ORDER BY year ASC
        """
        emp_data = engine.execute_sql(emp_sql)

        # 2. 查询薪资数据
        sal_sql = f"""
            SELECT 
                year AS 年份,
                avg_salary AS 平均月薪,
                median_salary AS 中位月薪,
                max_salary AS 最高月薪
            FROM salary_stats
            WHERE major_id IN (SELECT major_id FROM majors WHERE major_name LIKE '%{major_name}%')
            ORDER BY year ASC
        """
        sal_data = engine.execute_sql(sal_sql)

        # 3. 查询招生数据
        adm_sql = f"""
            SELECT 
                year AS 年份,
                planned_count AS 计划招生,
                actual_count AS 实际录取,
                avg_score AS 平均录取分
            FROM admissions
            WHERE major_id IN (SELECT major_id FROM majors WHERE major_name LIKE '%{major_name}%')
            ORDER BY year ASC
        """
        adm_data = engine.execute_sql(adm_sql)

        # 4. 计算总结指标
        summary = {}

        if emp_data["success"] and emp_data["data"]:
            rates = [float(row.get("就业率", 0)) for row in emp_data["data"] if row.get("就业率")]
            if rates:
                summary["avg_employment_rate"] = round(sum(rates) / len(rates), 1)
                summary["max_employment_rate"] = max(rates)
                summary["min_employment_rate"] = min(rates)
                summary["latest_employment_rate"] = emp_data["data"][-1].get("就业率", 0)

        if sal_data["success"] and sal_data["data"]:
            salaries = [float(row.get("平均月薪", 0)) for row in sal_data["data"] if row.get("平均月薪")]
            if salaries:
                summary["avg_salary"] = round(sum(salaries) / len(salaries), 0)
                summary["max_salary"] = max(salaries)
                summary["min_salary"] = min(salaries)
                summary["latest_salary"] = sal_data["data"][-1].get("平均月薪", 0)

        if adm_data["success"] and adm_data["data"]:
            scores = [float(row.get("平均录取分", 0)) for row in adm_data["data"] if row.get("平均录取分")]
            if scores:
                summary["avg_admission_score"] = round(sum(scores) / len(scores), 1)
                summary["latest_admission_score"] = adm_data["data"][-1].get("平均录取分", 0)

        return {
            "status": "success",
            "report": {
                "name": f"{major_name}综合报表",
                "generated_at": "2024-07-09",
                "summary": summary,
                "employment": emp_data["data"] if emp_data["success"] else [],
                "salary": sal_data["data"] if sal_data["success"] else [],
                "admission": adm_data["data"] if adm_data["success"] else [],
                "data_quality": {
                    "employment_years": len(emp_data["data"]) if emp_data["success"] else 0,
                    "salary_years": len(sal_data["data"]) if sal_data["success"] else 0,
                    "admission_years": len(adm_data["data"]) if adm_data["success"] else 0
                }
            },
            "message": f"{major_name} 报表生成成功"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口7：图表推荐
# ============================================================
@app.post("/api/chart/recommend")
async def chart_recommend(request: QuestionRequest):
    """
    图表推荐接口
    前端调用场景：根据数据自动推荐最佳图表类型
    支持：柱状图、折线图、饼图、散点图、热力图
    """
    try:
        question = request.question

        # 复用 /api/ask 的逻辑获取数据和图表配置
        result = engine.answer(question)

        if "error" in result:
            return {
                "status": "error",
                "message": result.get("error"),
                "recommendation": None
            }

        data = result.get("data", {})
        chart = result.get("chart", {})

        # 图表推荐理由
        chart_reasons = {
            "bar": "适合对比不同类别的数值大小",
            "line": "适合展示数据随时间的变化趋势",
            "pie": "适合展示各部分占总体的比例构成",
            "scatter": "适合展示两个变量之间的相关关系",
            "heatmap": "适合展示数据分布的密度和热度",
            "radar": "适合展示多个维度的综合对比",
            "funnel": "适合展示数据逐层转化的过程"
        }

        # 备选图表类型
        chart_alternatives = {
            "bar": ["pie", "line"],
            "line": ["bar", "area"],
            "pie": ["bar", "donut"],
            "scatter": ["bubble", "heatmap"],
            "heatmap": ["scatter", "density"]
        }

        if chart:
            chart["reason"] = chart_reasons.get(chart.get("type", ""), "")
            chart["alternative_types"] = chart_alternatives.get(chart.get("type", ""), [])

        return {
            "status": "success",
            "data": data,
            "recommendation": chart,
            "all_chart_types": ["bar", "line", "pie", "scatter", "heatmap", "radar"],
            "message": "图表推荐完成"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口8：数据上传
# ============================================================
@app.post("/api/data/upload")
async def data_upload(request: dict):
    """
    数据上传接口
    前端调用场景：用户上传 CSV 文件进行自定义分析
    支持：CSV解析、数据预览、字段识别、推荐分析
    """
    try:
        file_data = request.get("file_data")
        file_name = request.get("file_name", "uploaded.csv")

        if not file_data:
            return {
                "status": "error",
                "message": "未上传文件数据，请选择CSV文件"
            }

        # 尝试解码 CSV 数据
        try:
            # 尝试 Base64 解码
            decoded = base64.b64decode(file_data).decode('utf-8')
            df = pd.read_csv(io.StringIO(decoded))
        except:
            # 如果不是 Base64，直接作为 CSV 字符串处理
            df = pd.read_csv(io.StringIO(file_data))

        # 数据概览
        summary = {
            "rows": len(df),
            "columns": len(df.columns),
            "column_names": df.columns.tolist(),
            "missing_values": df.isnull().sum().to_dict(),
            "numeric_columns": df.select_dtypes(include=['number']).columns.tolist(),
            "categorical_columns": df.select_dtypes(include=['object']).columns.tolist(),
            "date_columns": df.select_dtypes(include=['datetime64']).columns.tolist()
        }

        # 生成推荐分析
        recommendations = []
        if summary["numeric_columns"]:
            for col in summary["numeric_columns"][:3]:
                recommendations.append({
                    "type": "summary",
                    "description": f"统计 {col} 的平均值、最大值、最小值",
                    "action": f"统计 {col} 的分布"
                })

        if len(summary["categorical_columns"]) >= 2:
            recommendations.append({
                "type": "relation",
                "description": f"分析 {summary['categorical_columns'][0]} 与 {summary['categorical_columns'][1]} 的关系",
                "action": f"交叉分析 {summary['categorical_columns'][0]} 和 {summary['categorical_columns'][1]}"
            })

        return {
            "status": "success",
            "summary": summary,
            "preview": df.head(10).to_dict(orient='records'),
            "recommendations": recommendations[:5],
            "message": f"成功上传 {file_name}，共 {len(df)} 条数据，{len(df.columns)} 个字段"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口9：联表查询
# ============================================================
@app.post("/api/sql/join")
async def sql_join(request: dict):
    """
    SQL联表查询接口
    前端调用场景：用户需要自定义联表查询
    支持：多表JOIN、条件筛选、字段选择、结果限制
    """
    try:
        # 解析请求参数
        main_table = request.get("main_table", "employment")
        join_tables = request.get("join_tables", ["majors", "departments"])
        conditions = request.get("conditions", [])
        fields = request.get("fields", ["*"])
        limit = request.get("limit", 100)

        # 定义JOIN关系
        join_mapping = {
            "majors": "ON employment.major_id = majors.major_id",
            "departments": "ON majors.dept_id = departments.dept_id",
            "admissions": "ON admissions.major_id = majors.major_id",
            "salary_stats": "ON salary_stats.major_id = majors.major_id AND salary_stats.year = employment.year",
            "industry_distribution": "ON industry_distribution.major_id = majors.major_id",
            "job_locations": "ON job_locations.major_id = majors.major_id",
            "enrollment_stats": "ON enrollment_stats.major_id = majors.major_id"
        }

        # 构建JOIN子句
        join_clauses = []
        for table in join_tables:
            if table in join_mapping:
                join_clauses.append(f"LEFT JOIN {table} {join_mapping[table]}")
            else:
                return {
                    "status": "error",
                    "message": f"未知表: {table}，可选表: {list(join_mapping.keys())}"
                }

        # 构建WHERE子句
        where_clause = ""
        if conditions:
            where_clause = "WHERE " + " AND ".join(conditions)

        # 构建完整SQL
        field_str = ", ".join(fields) if fields != ["*"] else "*"
        sql = f"""
            SELECT {field_str}
            FROM {main_table}
            {' '.join(join_clauses)}
            {where_clause}
            LIMIT {limit}
        """

        # 执行查询
        data = engine.execute_sql(sql)

        if not data["success"]:
            return {
                "status": "error",
                "message": data.get("error", "查询失败"),
                "data": [],
                "sql": sql
            }

        # 获取实际JOIN的表信息
        joined_tables = [main_table] + join_tables

        return {
            "status": "success",
            "data": data["data"],
            "sql": sql,
            "summary": {
                "row_count": data["row_count"],
                "main_table": main_table,
                "join_tables": joined_tables,
                "condition_count": len(conditions)
            },
            "message": f"联表查询成功，返回 {data['row_count']} 条记录"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 接口10：仪表盘数据
# ============================================================
@app.get("/api/dashboard")
async def get_dashboard(year: int = 2024):
    """仪表盘数据接口：返回KPI和图表数据"""
    try:
        ye = str(year)

        # 总录取人数
        total_admit = engine.conn.execute(
            "SELECT SUM(CAST(actual_count AS INTEGER)) FROM admissions WHERE year=?", (ye,)
        ).fetchone()[0] or 0

        # 平均就业率
        avg_emp = engine.conn.execute(
            "SELECT ROUND(AVG(CAST(employment_rate AS REAL)),1) FROM employment WHERE year=?", (ye,)
        ).fetchone()[0] or 0

        # 平均月薪
        avg_sal = engine.conn.execute(
            "SELECT ROUND(AVG(CAST(avg_salary AS REAL)),0) FROM salary_stats WHERE year=?", (ye,)
        ).fetchone()[0] or 0

        # 毕业生总数
        total_grad = engine.conn.execute(
            "SELECT SUM(CAST(graduates AS INTEGER)) FROM employment WHERE year=?", (ye,)
        ).fetchone()[0] or 0

        kpis = [
            {"label": "总录取人数", "value": str(total_admit), "unit": "人",
             "icon": "fa-user-graduate", "color": "#2563eb", "trend": f"({ye})"},
            {"label": "平均就业率", "value": f"{avg_emp}%", "unit": "",
             "icon": "fa-briefcase", "color": "#16a34a", "trend": f"({ye})"},
            {"label": "平均月薪", "value": f"¥{int(avg_sal):,}", "unit": "",
             "icon": "fa-money-bill-wave", "color": "#d97706", "trend": f"({ye})"},
            {"label": "毕业生总数", "value": str(total_grad), "unit": "人",
             "icon": "fa-users", "color": "#7c3aed", "trend": f"({ye})"},
        ]

        # 就业率排名
        emp_rows = engine.conn.execute(f"""
            SELECT m.major_name, e.employment_rate FROM employment e
            JOIN majors m ON e.major_id=m.major_id
            WHERE e.year={ye} ORDER BY CAST(e.employment_rate AS REAL) DESC
        """).fetchall()
        emp_chart = {
            "chartType": "bar", "title": f"各专业就业率排名 ({ye})",
            "data": {
                "categories": [r[0] for r in emp_rows],
                "series": [{"name": "就业率", "data": [float(r[1]) for r in emp_rows]}]
            }
        } if emp_rows else None

        # 招生趋势
        adm_rows = engine.conn.execute(f"""
            SELECT a.year, SUM(CAST(a.actual_count AS INTEGER))
            FROM admissions a GROUP BY a.year ORDER BY a.year
        """).fetchall()
        adm_chart = {
            "chartType": "line", "title": "招生趋势 (2021-2025)",
            "data": {
                "categories": [str(r[0]) for r in adm_rows],
                "series": [{"name": "实际录取", "data": [int(r[1]) for r in adm_rows]}]
            }
        }

        # 薪资对比
        sal_rows = engine.conn.execute(f"""
            SELECT d.dept_name, ROUND(AVG(CAST(s.avg_salary AS REAL)),0)
            FROM salary_stats s JOIN majors m ON s.major_id=m.major_id
            JOIN departments d ON m.dept_id=d.dept_id
            WHERE s.year={ye} GROUP BY d.dept_name ORDER BY 2 DESC
        """).fetchall()
        sal_chart = {
            "chartType": "bar", "title": f"各院系平均薪资 ({ye})",
            "data": {
                "categories": [r[0] for r in sal_rows],
                "series": [{"name": "平均月薪", "data": [float(r[1]) for r in sal_rows]}]
            }
        }

        # 行业分布
        ind_rows = engine.conn.execute(f"""
            SELECT i.industry, ROUND(AVG(CAST(i.percentage AS REAL)),1)
            FROM industry_distribution i WHERE i.year={ye}
            GROUP BY i.industry ORDER BY 2 DESC LIMIT 8
        """).fetchall()
        ind_chart = {
            "chartType": "pie", "title": f"毕业生行业分布 ({ye})",
            "data": {
                "categories": [r[0] for r in ind_rows],
                "series": [{"name": "占比", "data": [float(r[1]) for r in ind_rows]}]
            }
        }

        # 地域分布（地图格式）
        loc_rows = engine.conn.execute(f"""
            SELECT jl.province, ROUND(AVG(CAST(jl.percentage AS REAL)),1)
            FROM job_locations jl WHERE jl.year={ye}
            GROUP BY jl.province ORDER BY 2 DESC
        """).fetchall()
        loc_chart = {
            "chartType": "map", "title": f"毕业生就业地域分布 ({ye})",
            "data": {
                "mapData": [{"name": r[0], "value": float(r[1])} for r in loc_rows],
                "categories": [r[0] for r in loc_rows],
                "series": [{"name": "占比", "data": [float(r[1]) for r in loc_rows]}]
            }
        }

        return {"status": "success", "kpis": kpis, "modules": {
            "employment_rates": emp_chart,
            "admission_trend": adm_chart,
            "salary_comparison": sal_chart,
            "industry_pie": ind_chart,
            "location_heatmap": loc_chart,
        }}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# 辅助函数（内部使用）
# ============================================================

def _extract_entities(question: str) -> list:
    """从问题中提取对比实体（专业/院系名称）"""
    known_entities = [
        '计算机', '软件', '人工智能', '数据科学',
        '电子信息', '通信', '金融', '会计',
        '工商管理', '经济学', '法学', '汉语言文学',
        '计算机科学与技术', '软件工程', '电子信息工程',
        '通信工程', '金融学', '会计学'
    ]
    found = []
    for entity in known_entities:
        if entity in question:
            found.append(entity)
    # 去重
    seen = set()
    result = []
    for f in found:
        if f not in seen:
            seen.add(f)
            result.append(f)
    return result[:5]  # 最多5个


def _extract_threshold(question: str) -> int:
    """从问题中提取数值阈值"""
    # 匹配数字+% 格式，如 "80%"、"低于85%"
    match = re.search(r'(\d+)%', question)
    if match:
        return int(match.group(1))
    # 匹配 "低于" 或 "小于" 后的数字
    match = re.search(r'(?:低于|小于)[\s]*(\d+)', question)
    if match:
        return int(match.group(1))
    return None


def _extract_major_name(question: str) -> str:
    """从问题中提取专业名称"""
    known_majors = [
        '计算机科学与技术', '软件工程', '人工智能', '数据科学与大数据技术',
        '电子信息工程', '通信工程', '微电子科学与工程', '金融学', '会计学',
        '工商管理', '经济学', '法学', '知识产权', '汉语言文学',
        '新闻传播学', '英语', '数学与应用数学', '应用物理学', '统计学'
    ]
    for major in known_majors:
        if major in question:
            return major
    # 简称匹配
    alias = {
        '计算机': '计算机科学与技术', '软件': '软件工程', '人工': '人工智能',
        '数据': '数据科学与大数据技术', '电子': '电子信息工程',
        '通信': '通信工程', '微电子': '微电子科学与工程', '金融': '金融学',
        '会计': '会计学', '工商': '工商管理', '经济': '经济学',
        '法学': '法学', '知识': '知识产权', '汉语言': '汉语言文学',
        '新闻': '新闻传播学', '英语': '英语', '数学': '数学与应用数学',
        '应用物理': '应用物理学', '统计': '统计学',
    }
    for short, full in alias.items():
        if short in question:
            return full
    return None


# ============================================================
# 启动服务
# ============================================================
if __name__ == '__main__':
    import uvicorn

    print("=" * 50)
    print("[START] AI数据分析助手启动中...")
    print("[INFO] 业务线: 招生 + 就业")
    print("[INFO] 数据库: admission.db")
    print("[INFO] 接口数量: 9个 (原有3个 + 新增6个)")
    print("=" * 50)
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)