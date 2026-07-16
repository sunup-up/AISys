import sqlite3
import os


def get_db_path():
    db_name = os.getenv("DB_PATH", "admission.db")
    return os.path.join(os.path.dirname(__file__), db_name)


def verify_database():
    """验证数据库完整性"""
    db_path = get_db_path()

    if not os.path.exists(db_path):
        print(f"[ERROR] 找不到数据库文件: {db_path}")
        print("请将你的数据库文件复制到项目根目录，并命名为 admission.db")
        return False

    try:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()

        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        tables = [row[0] for row in cursor.fetchall()]

        print("=" * 60)
        print(f"[OK] 数据库连接成功！")
        print(f"[DB] 共 {len(tables)} 张表")
        print("=" * 60)

        total_rows = 0
        for table in tables:
            cursor.execute(f"SELECT COUNT(*) FROM {table}")
            count = cursor.fetchone()[0]
            total_rows += count

            cursor.execute(f"PRAGMA table_info({table})")
            columns = [row[1] for row in cursor.fetchall()]

            print(f"\n[TABLE] {table} ({len(columns)}个字段)")
            print(f"   |- 记录数: {count}")
            print(f"   +- 字段: {', '.join(columns[:5])}{'...' if len(columns) > 5 else ''}")

        print("\n" + "=" * 60)
        print(f"[TOTAL] 总计: {total_rows} 条记录")
        print("=" * 60)

        conn.close()
        return True

    except Exception as e:
        print(f"[ERROR] 数据库验证失败: {e}")
        return False


def check_table_structure():
    """检查是否匹配预期的8张表"""
    expected_tables = [
        'departments', 'majors',
        'admissions', 'enrollment_stats',
        'employment', 'salary_stats', 'industry_distribution', 'job_locations'
    ]

    db_path = get_db_path()
    if not os.path.exists(db_path):
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    actual_tables = [row[0] for row in cursor.fetchall()]
    conn.close()

    print("\n[CHECK] 表结构检查:")
    for expected in expected_tables:
        status = "[OK]" if expected in actual_tables else "[MISS] 缺失"
        print(f"   {status} {expected}")


if __name__ == '__main__':
    if verify_database():
        check_table_structure()
