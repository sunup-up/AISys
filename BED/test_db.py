import sqlite3
import os

db_path = 'admission.db'

if not os.path.exists(db_path):
    print(f"[ERROR] 找不到数据库文件: {db_path}")
    exit(1)

conn = sqlite3.connect(db_path)

# 测试查询
cursor = conn.execute("""
    SELECT name FROM sqlite_master
    WHERE type='table'
    ORDER BY name
""")
tables = cursor.fetchall()

print("=" * 50)
print("[DB] 数据库中的表:")
print("=" * 50)
for table in tables:
    count = conn.execute(f"SELECT COUNT(*) FROM {table[0]}").fetchone()[0]
    print(f"  [TABLE] {table[0]} ({count} 条记录)")

# 测试查询一张表
if tables:
    test_table = tables[0][0]
    cursor = conn.execute(f"SELECT * FROM {test_table} LIMIT 3")
    print(f"\n[DATA] {test_table} 前3条数据:")
    for row in cursor.fetchall():
        print(f"  {row}")

conn.close()
