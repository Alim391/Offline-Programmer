#!/usr/bin/env python3
"""Builds content/catalog.js from docs/python-roadmap.txt.

Each numbered section (or sub-section like 7.3) of the roadmap becomes one lesson.
Sections with many topics are split into parts of at most MAX_TOPICS topics.
Sections are distributed between courses by COURSE_OF below.

Run:  python3 tools/build_catalog.py
"""
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "docs" / "python-roadmap.txt"
OUT = ROOT / "content" / "catalog.js"
MAX_TOPICS = 14

# id, title, icon, color, description
COURSES = [
    ("basics", "Основы программирования", "01", "#9be564", "С чего начинается программирование: алгоритмы, переменные, условия, циклы и логика."),
    ("python", "Python с нуля до Junior", "Py", "#3fd68a", "Обязательная программа: от полного новичка до уверенного владения основами Python. 20 блоков, от print() до итогового проекта."),
    ("formats", "Форматы данных", "{ }", "#ffcc80", "JSON, CSV, XML, YAML, TOML и другие форматы: чтение, запись и обработка в Python."),
    ("regex", "Регулярные выражения", ".*", "#f48fb1", "Поиск и обработка текста по шаблонам: модуль re и синтаксис регулярных выражений."),
    ("python-pro", "Продвинутый Python", "Py+", "#2ec4a6", "Продолжение после курса для новичков: объекты и память, декораторы, генераторы, продвинутое ООП, типизация, асинхронность, потоки, внутреннее устройство и стандартная библиотека."),
    ("algorithms", "Алгоритмы и структуры данных", "Σ", "#ffb86b", "Сложность алгоритмов, поиск, сортировка, структуры данных, графы и алгоритмические подходы."),
    ("testing", "Тестирование", "✓", "#7ee8a1", "unittest, pytest, моки, покрытие и другие виды тестирования."),
    ("git", "Git и GitHub", "⎇", "#f78166", "Контроль версий: коммиты, ветки, слияния, GitHub, pull request и совместная работа."),
    ("databases", "Базы данных и SQL", "DB", "#5fd3e8", "Основы баз данных, язык SQL, SQLite, ORM и NoSQL."),
    ("mysql", "MySQL", "My", "#5fa8d3", "Самая распространённая открытая реляционная СУБД и работа с ней из Python."),
    ("postgresql", "PostgreSQL", "Pg", "#8fa8ff", "Мощная открытая СУБД: SQL, JSONB, индексы и работа из Python."),
    ("html", "HTML", "</>", "#ff8a5b", "Полный курс HTML с нуля до продвинутого уровня: текст, медиа, таблицы, формы, семантика, SEO, доступность, безопасность и готовый сайт в конце."),
    ("javascript", "JavaScript", "JS", "#f7d64a", "Язык браузера: интерактивные сайты, веб-приложения и сервер на Node.js."),
    ("cpp", "C++", "C++", "#6fa8ff", "Полный курс C++ с нуля до профессионала: основы, память и указатели, классы, STL, шаблоны, move-семантика, многопоточность и современный C++23."),
    ("csharp", "C#", "C#", "#b388ff", "Полный курс C# и .NET с нуля до профессионала: основы, ООП, коллекции, LINQ, асинхронность, ASP.NET Core, Entity Framework и архитектура."),
    ("go", "Go", "Go", "#5ce1e6", "Полный курс Go с нуля до профессионала: основы, срезы и словари, интерфейсы, горутины и каналы, REST API, базы данных и производительность."),
    ("web", "Сети и основы Web", "🌐", "#6ec6ff", "Как устроены сети и интернет: TCP/IP, HTTP, сокеты и HTTP-библиотеки Python."),
    ("flask", "Flask", "Fl", "#e6e6e6", "Лёгкий веб-фреймворк Python: маршруты, шаблоны, формы и расширения."),
    ("django", "Django и DRF", "Dj", "#44b78b", "Полноценный веб-фреймворк Django и Django REST Framework."),
    ("fastapi", "FastAPI", "⚡", "#2ec4b6", "Современный быстрый фреймворк Python для создания API."),
    ("api", "REST API и интеграции", "API", "#ffd166", "Проектирование REST API, GraphQL, WebSockets и интеграция с внешними сервисами."),
    ("security", "Безопасность", "🔐", "#ff6b6b", "Основы информационной безопасности, криптография и защита веб-приложений."),
    ("architecture", "Архитектура и System Design", "▦", "#b39ddb", "Архитектура приложений, паттерны проектирования, system design, кэширование и очереди."),
    ("devops", "DevOps и развёртывание", "∞", "#4dd0e1", "Linux, серверы, логирование, мониторинг, CI/CD, развёртывание и облака."),
    ("docker", "Docker", "🐳", "#4db8ff", "Полный курс Docker с нуля до профессионала: контейнеры, Dockerfile, Compose, сети, безопасность, CI/CD, Kubernetes и готовый проект на сервере."),
    ("data", "Анализ данных", "📊", "#80cbc4", "NumPy, Pandas, визуализация данных и статистика."),
    ("ai", "Машинное обучение и ИИ", "AI", "#ff9ecd", "Машинное обучение, scikit-learn, deep learning, AI-фреймворки и LLM."),
    ("automation", "Автоматизация на Python", "⚙", "#a5d6a7", "Автоматизация файлов, браузера, задач, отчётов, почты и Excel."),
]

RANGES = [
    ("basics", [(1, 1)]),
    # Python, OOP and advanced-Python roadmap sections are replaced by the user's own plans (PLAN_FILES).
    ("formats", [(80, 84)]),
    ("regex", [(78, 79)]),
    ("algorithms", [(69, 77)]),
    ("testing", [(92, 96)]),
    ("git", [(126, 127)]),
    ("databases", [(85, 87), (90, 91)]),
    ("mysql", [(89, 89)]),
    ("postgresql", [(88, 88)]),
    ("web", [(106, 110)]),
    ("flask", [(111, 111)]),
    ("django", [(112, 112), (114, 114)]),
    ("fastapi", [(113, 113)]),
    ("api", [(115, 119)]),
    ("security", [(120, 123)]),
    ("architecture", [(133, 139)]),
    ("devops", [(124, 125), (140, 141), (143, 145)]),
    ("data", [(153, 156)]),
    ("ai", [(157, 161)]),
    ("automation", [(162, 999)]),
]

# Lessons written before the roadmap arrived; they stay first in their course.
PRELUDE = {
    "javascript": [("js-1", "Введение в JavaScript. Переменные"), ("js-2", "Типы данных и операторы"), ("js-3", "Условия и циклы"),
                   ("js-4", "Функции и стрелочные функции"), ("js-5", "Массивы и их методы"), ("js-6", "Объекты"),
                   ("js-7", "DOM: работа со страницей"), ("js-8", "События"), ("js-9", "Асинхронность: Promise и async/await"),
                   ("js-10", "fetch и работа с API"), ("js-11", "Модули ES"), ("js-12", "Классы"), ("js-13", "Node.js: основы")],
    "fastapi": [("fa-1", "Что такое API и FastAPI. Первое приложение"), ("fa-2", "Параметры пути и запроса")],
    "mysql": [("my-1", "Базы данных и SQL. Первые таблицы"), ("my-2", "SELECT: выборка и фильтрация")],
    "postgresql": [("pg-1", "Знакомство с PostgreSQL и psql"), ("pg-2", "Типы данных PostgreSQL")],
}


# Courses on the home screen, from easiest to hardest.
# Courses whose plan comes from a hand-written plan file (the user's own topic order), not from the roadmap.
# File format: "## id | title" lines, each followed by "- topic" lines.
PLAN_FILES = {"python": ("python-junior-plan.txt", 8), "python-pro": ("python-advanced-plan.txt", 6), "html": ("html-plan.txt", 5), "docker": ("docker-plan.txt", 3)}
# Plans with their own "!level" lines. Lessons without content are shown as "coming soon".
for _c in ("basics", "git", "mysql", "postgresql", "formats", "regex", "algorithms", "testing", "web", "flask", "fastapi", "django", "api",
           "security", "architecture", "devops", "data", "ai", "automation", "cpp", "csharp", "go"):
    PLAN_FILES[_c] = (f"{_c}-plan.txt", 0)


def parse_plan_file(name, beginner_blocks):
    plan, marked = [], None
    for line in (ROOT / "docs" / name).read_text(encoding="utf-8").splitlines():
        if line.startswith("!"):
            marked = line[1:].strip()
        elif line.startswith("## ") and marked:
            lid, title = [x.strip() for x in line[3:].split("|", 1)]
            plan.append({"id": lid, "title": title, "section": lid.split("-", 1)[1], "level": marked, "topics": []})
        elif line.startswith("## "):
            lid, title = [x.strip() for x in line[3:].split("|", 1)]
            m = re.match(r"dk-(\d+)", lid)
            if name.startswith("docker"):  # the two review lessons (docker-142-N) keep the block before them
                block = int(m.group(1)) if m else block
            else:
                block = int(lid.split("-")[1])
            if name.startswith("python-junior"):
                level = "beginner" if block <= beginner_blocks else "intermediate"
            elif name.startswith(("html", "docker")):
                level = "beginner" if block <= beginner_blocks else "intermediate" if block <= (7 if name.startswith("docker") else 10) else "advanced"
            else:
                level = "intermediate" if block <= beginner_blocks else "advanced"
            plan.append({"id": lid, "title": title, "section": lid.split("-", 1)[1], "level": level, "topics": []})
        elif line.startswith("- ") and plan:
            plan[-1]["topics"].append(line[2:].strip())
    return plan


COURSE_ORDER = ["basics", "python", "html", "javascript", "csharp", "go", "cpp", "git", "databases", "mysql", "postgresql", "python-pro",
                "formats", "regex", "algorithms", "testing", "web", "flask", "fastapi", "django", "api", "docker",
                "devops", "security", "architecture", "data", "ai", "automation"]

# Lesson order inside a course, from easiest to hardest (roadmap section numbers).
# Sections not listed keep their roadmap order after the listed ones.
SECTION_ORDER = {
    "web": ["106", "107", "110", "108", "109"],
    "architecture": ["133", "134", "135", "137", "138", "139", "136"],
    "devops": ["140", "141", "124", "125", "143", "144", "145"],
}


def course_of(num: str) -> str:
    major = int(num.split(".")[0])
    for cid, ranges in RANGES:
        if any(a <= major <= b for a, b in ranges):
            return cid
    return None  # section dropped: covered by a course from PLAN_FILES


def level_of(roadmap_level: int) -> str:
    if roadmap_level <= 5:
        return "beginner"
    if roadmap_level <= 15:
        return "intermediate"
    return "advanced"


def parse():
    sections, level = [], 0
    for raw in SRC.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        m = re.match(r"^Уровень (\d+)\.", line)
        if m:
            level = int(m.group(1))
            continue
        m = re.match(r"^(\d+(?:\.\d+)?)\.\s+(.+)$", line)
        if m:
            sections.append({"num": m.group(1), "title": m.group(2).strip(), "level": level, "topics": []})
            continue
        m = re.match(r"^[*-]\s+(.+)$", line)
        if m and sections:
            sections[-1]["topics"].append(m.group(1).strip())
    # A parent section followed by sub-sections (5 -> 5.1, 5.2) has no topics of its own: drop it.
    return [s for s in sections if s["topics"]]


def main():
    lessons = {c[0]: [] for c in COURSES}
    for cid, (fname, lvl) in PLAN_FILES.items():
        lessons[cid] = parse_plan_file(fname, lvl)
    for s in parse():
        cid = course_of(s["num"])
        if cid is None or cid in PLAN_FILES:
            continue
        parts = max(1, math.ceil(len(s["topics"]) / MAX_TOPICS))
        size = math.ceil(len(s["topics"]) / parts)
        for p in range(parts):
            topics = s["topics"][p * size:(p + 1) * size]
            title = s["title"] if parts == 1 else f"{s['title']} — часть {p + 1}"
            lid = f"{cid}-{s['num']}" + ("" if parts == 1 else f"-{p + 1}")
            lessons[cid].append({"id": lid, "title": title, "section": s["num"], "level": level_of(s["level"]), "topics": topics})
    for cid, order in SECTION_ORDER.items():
        rank = {n: i for i, n in enumerate(order)}
        lessons[cid].sort(key=lambda l: rank.get(l["section"], len(rank)))  # stable: keeps parts in order
    # Single lessons that must sit elsewhere than their section: id -> put right after this id.
    MOVE_AFTER = {"python-4-2": "python-33"}
    for cid in lessons:
        for lid, after in MOVE_AFTER.items():
            ids = [l["id"] for l in lessons[cid]]
            if lid in ids and after in ids:
                item = lessons[cid].pop(ids.index(lid))
                lessons[cid].insert([l["id"] for l in lessons[cid]].index(after) + 1, item)
    courses = []
    for cid, title, icon, color, desc in sorted(COURSES, key=lambda c: COURSE_ORDER.index(c[0])):
        pre = [] if cid in PLAN_FILES else [{"id": i, "title": t, "level": "beginner", "topics": []} for i, t in PRELUDE.get(cid, [])]
        courses.append({"id": cid, "title": title, "icon": icon, "color": color, "description": desc, "plan": pre + lessons[cid]})
    js = ("// GENERATED by tools/build_catalog.py from docs/python-roadmap.txt — do not edit by hand.\n"
          "// The full plan of every course. Lesson content lives in content/lessons/*.js.\n"
          "window.CATALOG = " + json.dumps(courses, ensure_ascii=False, indent=1) + ";\n")
    OUT.write_text(js, encoding="utf-8")
    total = sum(len(c["plan"]) for c in courses)
    for c in courses:
        print(f"{c['id']:<13} {len(c['plan']):>3} lessons")
    print("total", total)


if __name__ == "__main__":
    main()
