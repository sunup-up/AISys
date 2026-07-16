import os
import sqlite3
import json
import re
import openai
from dotenv import load_dotenv
from knowledge_base import KnowledgeBase

load_dotenv()


class Text2SQLEngine:
    def __init__(self):
        # 连接数据库（支持环境变量 DB_PATH 覆盖默认文件名）
        db_name = os.getenv("DB_PATH", "admission.db")
        db_path = os.path.join(os.path.dirname(__file__), db_name)
        if not os.path.exists(db_path):
            print(f"[WARN] 找不到数据库: {db_path}")
            print(f"请将你的数据库文件复制到项目根目录并重命名为 {db_name}")
            self.conn = None
            return

        self.conn = sqlite3.connect(db_path)
        self.conn.row_factory = sqlite3.Row

        # 知识库
        self.kb = KnowledgeBase()
        try:
            self.kb.load_metadata()
        except Exception as e:
            print(f"[WARN] 知识库加载失败: {e}")

        # 阿里云百炼配置（openai 0.28.1 版本）
        api_key = os.getenv("DASHSCOPE_API_KEY")
        base_url = os.getenv("API_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1")
        self.model_name = os.getenv("MODEL_NAME", "qwen-plus")

        if not api_key or api_key == "sk-你的API密钥":
            print("[WARN] 未配置API密钥，将只使用模板匹配")
            self.client = None
        else:
            # openai 0.28.1 版本的初始化方式
            self.client = openai.OpenAI(
                api_key=api_key,
                base_url=base_url
            )
            print(f"[OK] 阿里云百炼已配置: {self.model_name}")

        # 加载模板
        self.templates = self.load_templates()
        print(f"[OK] 加载了 {len(self.templates)} 个SQL模板")

    def load_templates(self):
        """从JSON加载模板"""
        template_file = os.path.join(os.path.dirname(__file__), 'sql_templates.json')
        if os.path.exists(template_file):
            with open(template_file, 'r', encoding='utf-8') as f:
                return json.load(f)
        return []

    def match_template(self, question):
        """匹配模板并填充参数"""
        for template in self.templates:
            for keyword in template["keywords"]:
                if keyword in question:
                    sql = template["sql"]

                    # 提取年份
                    year_match = re.search(r'(20\d{2})', question)
                    year = year_match.group(1) if year_match else "2024"
                    sql = sql.replace("{year}", year)

                    # 提取专业名称 — 先匹配已知专业
                    KNOWN_MAJORS = ['计算机科学与技术', '软件工程', '人工智能', '数据科学与大数据技术',
                                    '电子信息工程', '通信工程', '微电子科学与工程', '金融学', '会计学',
                                    '工商管理', '经济学', '法学', '知识产权', '汉语言文学',
                                    '新闻传播学', '英语', '数学与应用数学', '应用物理学', '统计学']
                    MAJOR_ALIAS = {
                        '计算机': '计算机科学与技术', '软件': '软件工程', '人工': '人工智能',
                        '数据': '数据科学与大数据技术', '电子': '电子信息工程',
                        '通信': '通信工程', '微电子': '微电子科学与工程', '金融': '金融学',
                        '会计': '会计学', '工商': '工商管理', '经济': '经济学',
                        '法学': '法学', '知识': '知识产权', '汉语言': '汉语言文学',
                        '新闻': '新闻传播学', '英语': '英语', '数学': '数学与应用数学',
                        '应用物理': '应用物理学', '统计': '统计学',
                    }
                    major_name = ""
                    for m in KNOWN_MAJORS:
                        if m in question:
                            major_name = m
                            break
                    if not major_name:
                        for alias, full in MAJOR_ALIAS.items():
                            if alias in question:
                                major_name = full
                                break
                    if not major_name:
                        # 没匹配到已知专业，用关键词剔除后的文本
                        major_name = question
                        for kw in template["keywords"]:
                            major_name = major_name.replace(kw, "").strip()
                        if len(major_name) < 1 or len(major_name) > 20:
                            major_name = "计算机科学与技术"

                    sql = sql.replace("{major_name}", major_name)
                    return sql, "template"
        return None, None

    def match_compare(self, question):
        """匹配对比查询（如：对比2023和2024年各院系就业率）"""
        # 识别对比模式："对比A和B" / "比较A和B" / "A和B对比"
        match = re.search(r'(?:对比|比较).*?((?:20\d{2})).*?(?:和|与|vs).*?((?:20\d{2}))', question)
        if not match:
            match = re.search(r'((?:20\d{2})).*?(?:和|与).*?((?:20\d{2})).*?(?:对比|比较)', question)
        if not match:
            return None

        year1, year2 = match.group(1), match.group(2)
        for template in self.templates:
            for keyword in template["keywords"]:
                if keyword in question:
                    base_sql = template["sql"]
                    # 加上年份列到 SELECT
                    base_sql = base_sql.replace("SELECT ", "SELECT e.year AS 年份, ", 1)
                    # 把单年份改成按年份分组
                    if "WHERE" in base_sql.upper() and "{year}" in base_sql:
                        base_sql = base_sql.replace(f"e.year = {{year}}", f"e.year IN ({year1},{year2})")
                        base_sql = base_sql.replace(f"s.year = {{year}}", f"s.year IN ({year1},{year2})")
                        base_sql = base_sql.replace("{year}", year1)

                        # 提取专业名称
                        KNOWN_MAJORS = ['计算机科学与技术', '软件工程', '人工智能', '数据科学与大数据技术',
                                        '电子信息工程', '通信工程', '微电子科学与工程', '金融学', '会计学',
                                        '工商管理', '经济学', '法学', '知识产权', '汉语言文学',
                                        '新闻传播学', '英语', '数学与应用数学', '应用物理学', '统计学']
                        MAJOR_ALIAS = {
                            '计算机': '计算机科学与技术', '软件': '软件工程', '人工': '人工智能',
                            '数据': '数据科学与大数据技术', '电子': '电子信息工程',
                            '通信': '通信工程', '微电子': '微电子科学与工程', '金融': '金融学',
                            '会计': '会计学', '工商': '工商管理', '经济': '经济学',
                            '法学': '法学', '知识': '知识产权', '汉语言': '汉语言文学',
                            '新闻': '新闻传播学', '英语': '英语', '数学': '数学与应用数学',
                            '应用物理': '应用物理学', '统计': '统计学',
                        }
                        major_name = ""
                        for m in KNOWN_MAJORS:
                            if m in question:
                                major_name = m
                                break
                        if not major_name:
                            for alias, full in MAJOR_ALIAS.items():
                                if alias in question:
                                    major_name = full
                                    break
                        if not major_name:
                            major_name = question
                            for kw in template["keywords"]:
                                major_name = major_name.replace(kw, "").strip()
                            if len(major_name) < 1 or len(major_name) > 20:
                                major_name = ""
                        base_sql = base_sql.replace("{major_name}", major_name)
                        return base_sql, "compare"
        return None

    def generate_sql(self, question):
        """生成SQL"""
        # 0. 对比查询
        compare_result = self.match_compare(question)
        if compare_result:
            return compare_result

        # 1. 模板匹配
        template_sql, source = self.match_template(question)
        if template_sql:
            return template_sql, source

        # 2. LLM生成（如果没有API则返回默认）
        if not self.client:
            return "SELECT * FROM departments LIMIT 10", "fallback"

        # 获取上下文
        context = self.kb.query(question)
        context_str = "\n".join(context) if context else "无额外上下文"
        schemas = self.get_table_schemas()

        prompt = f"""
你是一个SQL专家。根据数据库表结构，生成正确的SQLite查询语句。

【数据库表结构】
{schemas}

【业务术语】
{context_str}

【用户问题】
{question}

【要求】
1. 只返回SQL语句，不要解释
2. 使用合适的聚合函数
3. 表名和字段名保持原样

SQL:
"""
        try:
            # openai 0.28.1 版本的调用方式
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1
            )
            sql = response.choices[0].message.content.strip()
            sql = sql.replace("```sql", "").replace("```", "").strip()
            return sql, "llm"
        except Exception as e:
            print(f"[WARN] LLM生成失败: {e}")
            return "SELECT * FROM departments LIMIT 10", "fallback"

    def get_table_schemas(self):
        """获取所有表结构"""
        if not self.conn:
            return "数据库未连接"

        cursor = self.conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )
        tables = [row[0] for row in cursor.fetchall()]

        schemas = []
        for table in tables:
            cursor = self.conn.execute(f"PRAGMA table_info({table})")
            cols = [f"{row[1]}({row[2]})" for row in cursor.fetchall()]
            count = self.conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            schemas.append(f"- {table}({', '.join(cols)}) 共{count}条")

        return "\n".join(schemas)

    def execute_sql(self, sql):
        if not self.conn:
            return {"success": False, "error": "数据库未连接"}
        try:
            cursor = self.conn.execute(sql)
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = [dict(row) for row in cursor.fetchall()]
            return {
                "success": True,
                "columns": columns,
                "data": rows,
                "row_count": len(rows)
            }
        except Exception as e:
            return {"success": False, "error": str(e)}

    def get_chart_config(self, data, question):
        if not data["data"]:
            return {"type": "none", "message": "暂无数据"}

        columns = data["columns"]
        col_str = " ".join(columns).lower()

        if "就业率" in col_str or "占比" in col_str or "percentage" in col_str:
            if len(columns) == 2:
                return {"type": "pie", "title": "分布图", "x_field": columns[0], "y_field": columns[1]}

        if "年份" in col_str or "year" in col_str:
            return {"type": "line", "title": "趋势图", "x_field": columns[0],
                    "y_field": columns[1] if len(columns) >= 2 else columns[0]}

        if len(columns) == 2:
            return {"type": "bar", "title": "对比图", "x_field": columns[0], "y_field": columns[1]}

        return {"type": "bar", "title": "数据图表", "x_field": columns[0],
                "y_field": columns[1] if len(columns) >= 2 else columns[0]}

    def answer(self, question):
        sql, source = self.generate_sql(question)
        data = self.execute_sql(sql)

        if not data["success"]:
            return {"error": data.get("error", "未知错误"), "sql": sql}

        chart = self.get_chart_config(data, question)
        interpretation = self.generate_interpretation(data, question)

        return {
            "question": question,
            "sql": sql,
            "source": source,
            "data": data,
            "chart": chart,
            "interpretation": interpretation
        }

    def generate_interpretation(self, data, question):
        if not data["data"]:
            return "暂无数据"

        if not self.client:
            return f"查询到 {data['row_count']} 条记录"

        sample = data["data"][:3]
        sample_str = "\n".join([str(row) for row in sample])

        prompt = f"""
根据查询结果，一句话总结回答用户问题。

用户问题: {question}
结果样例: {sample_str}
总计: {data['row_count']}条记录

一句话总结:
"""
        try:
            # openai 0.28.1 版本的调用方式
            response = self.client.chat.completions.create(
                model=self.model_name,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3
            )
            return response.choices[0].message.content.strip()
        except:
            return f"查询到 {data['row_count']} 条记录"