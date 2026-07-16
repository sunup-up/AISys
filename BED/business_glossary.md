# 业务术语表（Business Glossary）

> 用途：给 LLM 做 Text2SQL 的 Prompt Context / RAG 知识补充
> 数据库：ai_data.db（SQLite）

---

## 一、字典表

### departments — 院系信息

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| dept_id | INTEGER | 院系编号 | 主键，唯一标识一个院系 |
| dept_name | TEXT | 院系名称 | 如：计算机与信息技术学院 |
| dept_code | TEXT | 院系代码 | 缩写代码，如 CS、EE、EM |

**取值列表：**
| dept_id | dept_name | dept_code |
|:---|:---|:---|
| 1 | 计算机与信息技术学院 | CS |
| 2 | 电子工程学院 | EE |
| 3 | 经济管理学院 | EM |
| 4 | 人文学院 | LA |
| 5 | 理学院 | SC |
| 6 | 法学院 | LW |

---

### majors — 专业信息

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| major_id | INTEGER | 专业编号 | 主键，唯一标识一个专业 |
| major_name | TEXT | 专业名称 | 如：计算机科学与技术 |
| dept_id | INTEGER | 所属院系编号 | 外键，关联 departments 表 |
| degree_type | TEXT | 学位类型 | 如：工学学士、理学学士 |
| duration | INTEGER | 学制（年） | 通常为 4 |

---

## 二、招生数据

### admissions — 招生录取数据

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 年份 | 数据所属年份，范围 2021-2025 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| planned_count | INTEGER | 计划招生数 | 该年该专业的招生计划人数 |
| actual_count | INTEGER | 实际录取数 | 实际录取人数 |
| max_score | REAL | 最高录取分 | 该专业该年录取最高分 |
| min_score | REAL | 最低录取分 | 该专业该年录取最低分 |
| avg_score | REAL | 平均录取分 | 该专业该年录取平均分 |
| admission_rate | REAL | 录取率 | 实际录取数 / 计划招生数 |

---

### enrollment_stats — 在校生统计

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 统计年份 | 数据所属年份 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| grade | INTEGER | 年级 | 入学年份，如 2021 级 |
| student_count | INTEGER | 学生人数 | 该年级在该年度的在校人数 |
| male_count | INTEGER | 男生人数 | 该年级男生人数 |
| female_count | INTEGER | 女生人数 | 该年级女生人数 |

---

## 三、就业数据

### employment — 就业总况

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 毕业年份 | 数据所属年份 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| graduates | INTEGER | 毕业生总数 | 该专业该年毕业生总人数 |
| employed | INTEGER | 就业人数 | 直接就业（不含深造）的人数 |
| further_study | INTEGER | 深造人数 | 考研/出国留学人数 |
| employment_rate | REAL | 就业率（%） | （就业人数+深造人数）/毕业生总数×100 |
| further_study_rate | REAL | 深造率（%） | 深造人数/毕业生总数×100 |

---

### salary_stats — 薪资统计

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 毕业年份 | 数据所属年份 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| avg_salary | REAL | 平均月薪（元） | 该专业该年就业毕业生的平均月薪 |
| median_salary | REAL | 中位月薪（元） | 该专业该年就业毕业生的中位月薪 |
| max_salary | REAL | 最高月薪（元） | 该专业该年就业毕业生的最高月薪 |

---

### industry_distribution — 行业分布

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 毕业年份 | 数据所属年份 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| industry | TEXT | 行业名称 | 如：互联网/IT、金融、教育/科研 |
| percentage | REAL | 占比（%） | 该行业就业人数占比 |

**行业取值示例：** 互联网/IT、金融、教育/科研、制造业、通信、政府/公共事业、文化传媒、法律/知识产权、咨询/审计、自主创业、其他

---

### job_locations — 就业地域分布

| 字段名 | 类型 | 中文含义 | 说明 |
|:---|:---|:---|:---|
| year | INTEGER | 毕业年份 | 数据所属年份 |
| major_id | INTEGER | 专业编号 | 外键，关联 majors 表 |
| province | TEXT | 就业省份 | 如：广东省、浙江省、北京市 |
| percentage | REAL | 占比（%） | 前往该省份就业人数占比 |

**省份取值示例：** 广东省、浙江省、江苏省、上海市、北京市、湖北省、四川省、福建省、山东省、湖南省、安徽省、河南省、重庆市、陕西省、天津市

---

## 四、常用查询场景（SQL生成参考）

| 用户提问意图 | 涉及的字段/表 | 适合的图表类型 |
|:---|:---|:---|
| 就业率排名 | employment.employment_rate, majors, departments | 柱状图 |
| 薪资对比 | salary_stats.avg_salary, majors, departments | 柱状图 |
| 招生趋势 | admissions.actual_count / avg_score | 折线图 |
| 行业分布 | industry_distribution.percentage | 饼图 / 环形图 |
| 省份分布 | job_locations.percentage | 柱状图 / 热力图 |
| 高就业率高薪资筛选 | employment.employment_rate > X AND salary_stats.avg_salary > Y | 明细表 |
