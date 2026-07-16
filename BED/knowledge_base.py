import chromadb
from chromadb.utils import embedding_functions
import os
import json


class KnowledgeBase:
    def __init__(self):
        persist_dir = os.path.join(os.path.dirname(__file__), 'chroma_db')

        # 关闭遥测 + 使用更稳定的配置
        os.environ["CHROMA_TELEMETRY"] = "False"
        os.environ["TOKENIZERS_PARALLELISM"] = "false"

        # 使用 chromadb 默认嵌入（轻量，无需下载模型）
        self.embedding_fn = embedding_functions.DefaultEmbeddingFunction()
        print("[OK] 使用 chromadb 默认嵌入")

        self.client = chromadb.PersistentClient(
            path=persist_dir,
            settings=chromadb.config.Settings(
                anonymized_telemetry=False,
                allow_reset=True
            )
        )

        self.collection = self.client.get_or_create_collection(
            name="metadata_kb",
            embedding_function=self.embedding_fn
        )
        print("[OK] 知识库初始化完成")

    def load_metadata(self):
        """加载表结构和业务术语"""

        # ====== 1. 表结构描述（你的8张表） ======
        table_descs = [
            {"id": "t1",
             "text": "departments表: 院系字典，字段包括dept_id(院系ID), dept_name(院系名称), dept_code(院系代码)"},
            {"id": "t2",
             "text": "majors表: 专业字典，字段包括major_id(专业ID), major_name(专业名称), dept_id(所属院系ID), degree_type(学位类型), duration(学制年数)"},
            {"id": "t3",
             "text": "admissions表: 招生录取数据，字段包括year(年份), major_id(专业ID), planned_count(计划招生数), actual_count(实际录取数), max_score(最高录取分), min_score(最低录取分), avg_score(平均录取分), admission_rate(录取率)"},
            {"id": "t4",
             "text": "enrollment_stats表: 在校生统计，字段包括year(统计年份), major_id(专业ID), grade(年级), student_count(学生人数), male_count(男生人数), female_count(女生人数)"},
            {"id": "t5",
             "text": "employment表: 就业总况，字段包括year(毕业年份), major_id(专业ID), graduates(毕业生总数), employed(就业人数), further_study(深造人数), employment_rate(就业率), further_study_rate(深造率)"},
            {"id": "t6",
             "text": "salary_stats表: 薪资统计，字段包括year(毕业年份), major_id(专业ID), avg_salary(平均月薪), median_salary(中位月薪), max_salary(最高月薪)"},
            {"id": "t7",
             "text": "industry_distribution表: 行业分布，字段包括year(毕业年份), major_id(专业ID), industry(行业名称), percentage(占比)"},
            {"id": "t8",
             "text": "job_locations表: 就业地域分布，字段包括year(毕业年份), major_id(专业ID), province(省份), percentage(占比)"},
        ]

        # ====== 2. 业务术语 ======
        terms = [
            {"id": "term1", "text": "录取线 = admissions表的avg_score字段"},
            {"id": "term2", "text": "计划招生 = admissions表的planned_count字段"},
            {"id": "term3", "text": "实际录取 = admissions表的actual_count字段"},
            {"id": "term4", "text": "录取率 = admission_rate = actual_count / planned_count"},
            {"id": "term5", "text": "就业率 = employment_rate = (employed + further_study) / graduates * 100%"},
            {"id": "term6", "text": "深造率 = further_study_rate = further_study / graduates * 100%"},
            {"id": "term7", "text": "平均月薪 = salary_stats表的avg_salary字段"},
            {"id": "term8", "text": "高薪 = avg_salary > 10000"},
            {"id": "term9", "text": "热门专业 = admissions中actual_count最大的前5个专业"},
            {"id": "term10", "text": "就业率高的专业 = employment_rate > 90%"},
            {"id": "term11", "text": "院系代码: CS=计算机, EE=电子, EM=经管, LA=人文, SC=理学, LW=法学"},
            {"id": "term12", "text": "行业分布: industry_distribution表的percentage字段表示该行业占比"},
            {"id": "term13", "text": "省份分布: job_locations表的percentage字段表示该省份占比"},
        ]

        all_docs = table_descs + terms

        # 清空旧数据
        try:
            self.collection.delete(ids=[doc["id"] for doc in all_docs])
        except:
            pass

        # 添加数据
        self.collection.add(
            ids=[doc["id"] for doc in all_docs],
            documents=[doc["text"] for doc in all_docs]
        )
        print(f"[OK] 知识库加载完成，共{len(all_docs)}条记录")

    def query(self, question, top_k=3):
        results = self.collection.query(
            query_texts=[question],
            n_results=top_k
        )
        return results['documents'][0] if results['documents'] else []


if __name__ == '__main__':
    print("[START] 开始构建知识库...")
    kb = KnowledgeBase()
    kb.load_metadata()
    print("\n[TEST] 测试检索：")
    for q in ["计算机专业就业率", "2024年哪些专业录取分数高", "哪个院系平均工资最高"]:
        results = kb.query(q)
        print(f"\n问题: {q}")
        for r in results[:2]:
            print(f"  - {r}")
    print("\n[OK] 知识库测试完成！")