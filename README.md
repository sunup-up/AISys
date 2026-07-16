# AI 数据分析助手 - 招生就业双业务线

这是一个面向高校招生与就业数据分析的项目，包含：

- `BED/`：后端服务与数据处理逻辑（FastAPI + Text2SQL 引擎）
- `FED/`：前端静态页面与交互逻辑（HTML + JavaScript + ECharts）
- `data/`：CSV 数据集源文件

## 项目概述

该项目通过自然语言问答形式，将用户的中文问题转换为 SQL 查询，查询校园招生、就业、薪资、行业分布等多表数据，并返回结果与图表信息。

后端核心功能：

- FastAPI 接口服务
- 基于 SQL 模板的 Text2SQL 引擎
- 可选的 LLM 生成 SQL（通过阿里云百炼兼容 OpenAI API）
- 知识库辅助上下文查询
- 对比分析与异常检测接口

前端核心功能：

- 聊天式问答界面
- 数据表展示
- 可视化图表洞察
- 仪表盘与报告页面

## 目录结构

- `BED/`
  - `main.py`：FastAPI 应用入口
  - `text2sql_engine.py`：自然语言转 SQL 核心引擎
  - `knowledge_base.py`：Chroma 知识库管理
  - `db_loader.py`：SQLite 数据库验证工具
  - `sql_templates.json`：SQL 模板列表
  - `admission.db`：SQLite 数据库文件
  - `requirements.txt`：后端依赖
  - `test_db.py`：数据库测试脚本
  - `test_api.http`：接口测试示例

- `FED/`
  - `index.html`：前端主页面
  - `js/`：前端业务与数据服务脚本
  - `5.html`, `555.html`, `agent.html`：备用页面 / 演示

- `data/`
  - 各类 CSV 数据源文件，如 `admissions.csv`, `majors.csv`, `employment.csv` 等

## 环境要求

- Python 3.9+ / 3.10 / 3.11
- 推荐使用虚拟环境

## 后端安装与启动

1. 进入后端目录：

```bash
cd BED
```

2. 安装依赖：

```bash
pip install -r requirements.txt
```

3. 确认数据库文件存在：

- 默认数据库文件为 `BED/admission.db`
- 如果使用自定义路径，可在 `BED/.env` 中设置 `DB_PATH`

4. 启动服务：

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

5. 检查健康接口：

```bash
curl http://127.0.0.1:8000/api/health
```

## 前端使用

前端静态页面位于 `FED/index.html`。

- 直接打开文件：
  - 使用浏览器打开 `FED/index.html`
- 或者通过本地静态服务器打开：

```bash
cd FED
python -m http.server 8080
```

然后访问 `http://127.0.0.1:8080`。

> 前端默认会尝试连接后端健康检查接口。如果后端未启动，会自动切换到 Mock 模式。

## 主要 API

后端提供以下核心接口：

- `POST /api/ask`
  - 请求体：`{ "question": "你的问题" }`
  - 返回：文本回答、SQL、数据结果

- `GET /api/health`
  - 健康检查接口

- `GET /api/templates`
  - 获取 SQL 模板列表

- `POST /api/analysis/compare`
  - 对比分析接口
  - 请求示例：`{ "question": "对比计算机和软件工程就业率" }`

- `POST /api/analysis/anomaly`
  - 异常检测接口
  - 请求示例：`{ "question": "检测就业率异常" }`

## 配置说明

`BED/.env` 包含可选的 LLM 配置：

- `DASHSCOPE_API_KEY`：阿里云百炼兼容 OpenAI API Key
- `API_BASE_URL`：API 地址
- `MODEL_NAME`：模型名称，例如 `qwen-plus`

如果未配置 API Key，系统将自动退回到 SQL 模板匹配方式。

## 数据说明

`admission.db` 为项目默认 SQLite 数据库，包含以下表：

- `departments`
- `majors`
- `admissions`
- `enrollment_stats`
- `employment`
- `salary_stats`
- `industry_distribution`
- `job_locations`

如果需要从 CSV 重新构建数据，可参考 `data/` 中的源文件进行导入。

## 测试与验证

- 使用 `BED/test_db.py` 检查数据库连接与表结构：

```bash
cd BED
python test_db.py
```

- 使用 `BED/test_api.http` 通过 HTTP 客户端测试接口请求。

## 关键功能亮点

- 中文自然语言问答
- 自动生成 SQL 并返回查询结果
- 图表可视化支持
- 对比分析与异常检测
- 支持本地 Mock 模式与后端模式切换
