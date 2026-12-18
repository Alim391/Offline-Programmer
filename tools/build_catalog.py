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
    ("python", "Python", "Py", "#3fd68a", "Язык Python с полного нуля: print и input, типы данных, условия, циклы, коллекции, функции, исключения и файлы."),
    ("stdlib", "Стандартная библиотека Python", "lib", "#7fd1b9", "Готовые модули Python: pathlib, os, shutil, datetime, math, random, collections, itertools, logging и другие."),
    ("formats", "Форматы данных", "{ }", "#ffcc80", "JSON, CSV, XML, YAML, TOML и другие форматы: чтение, запись и обработка в Python."),
    ("regex", "Регулярные выражения", ".*", "#f48fb1", "Поиск и обработка текста по шаблонам: модуль re и синтаксис регулярных выражений."),
    ("py-tools", "Инструменты Python-разработчика", "🛠", "#90caf9", "Виртуальные окружения, pip, Poetry и uv, качество кода, линтеры, форматтеры и документация."),
    ("oop", "ООП в Python", "{}", "#c792ea", "Объектно-ориентированное программирование: классы, наследование, полиморфизм, dunder-методы, dataclasses."),
    ("python-pro", "Продвинутый Python", "Py+", "#2ec4a6", "Типизация, асинхронность, многопоточность, внутреннее устройство и оптимизация Python."),
    ("algorithms", "Алгоритмы и структуры данных", "Σ", "#ffb86b", "Сложность алгоритмов, поиск, сортировка, структуры данных, графы и алгоритмические подходы."),
    ("testing", "Тестирование", "✓", "#7ee8a1", "unittest, pytest, моки, покрытие и другие виды тестирования."),
    ("git", "Git и GitHub", "⎇", "#f78166", "Контроль версий: коммиты, ветки, слияния, GitHub, pull request и совместная работа."),
    ("databases", "Базы данных и SQL", "DB", "#5fd3e8", "Основы баз данных, язык SQL, SQLite, ORM и NoSQL."),
    ("mysql", "MySQL", "My", "#5fa8d3", "Самая распространённая открытая реляционная СУБД и работа с ней из Python."),
    ("postgresql", "PostgreSQL", "Pg", "#8fa8ff", "Мощная открытая СУБД: SQL, JSONB, индексы и работа из Python."),
    ("html", "HTML", "</>", "#ff8a5b", "Язык разметки веб-страниц: структура, текст, ссылки, формы и семантика."),
    ("javascript", "JavaScript", "JS", "#f7d64a", "Язык браузера: интерактивные сайты, веб-приложения и сервер на Node.js."),
    ("web", "Сети и основы Web", "🌐", "#6ec6ff", "Как устроены сети и интернет: TCP/IP, HTTP, сокеты и HTTP-библиотеки Python."),
    ("flask", "Flask", "Fl", "#e6e6e6", "Лёгкий веб-фреймворк Python: маршруты, шаблоны, формы и расширения."),
    ("django", "Django и DRF", "Dj", "#44b78b", "Полноценный веб-фреймворк Django и Django REST Framework."),
    ("fastapi", "FastAPI", "⚡", "#2ec4b6", "Современный быстрый фреймворк Python для создания API."),
    ("api", "REST API и интеграции", "API", "#ffd166", "Проектирование REST API, GraphQL, WebSockets и интеграция с внешними сервисами."),
    ("security", "Безопасность", "🔐", "#ff6b6b", "Основы информационной безопасности, криптография и защита веб-приложений."),
    ("architecture", "Архитектура и System Design", "▦", "#b39ddb", "Архитектура приложений, паттерны проектирования, system design, кэширование и очереди."),
    ("devops", "DevOps и развёртывание", "∞", "#4dd0e1", "Linux, серверы, логирование, мониторинг, CI/CD, развёртывание и облака."),
    ("docker", "Docker", "🐳", "#4db8ff", "Контейнеры: упаковка и запуск приложений одинаково на любом компьютере."),
    ("data", "Анализ данных", "📊", "#80cbc4", "NumPy, Pandas, визуализация данных и статистика."),
    ("ai", "Машинное обучение и ИИ", "AI", "#ff9ecd", "Машинное обучение, scikit-learn, deep learning, AI-фреймворки и LLM."),
    ("automation", "Автоматизация на Python", "⚙", "#a5d6a7", "Автоматизация файлов, браузера, задач, отчётов, почты и Excel."),
]

RANGES = [
    ("basics", [(1, 1)]),
    ("python", [(2, 46), (50, 51), (64, 68)]),
    ("stdlib", [(47, 49), (52, 52)]),
    ("formats", [(80, 84)]),
    ("regex", [(78, 79)]),
    ("py-tools", [(128, 132)]),
    ("oop", [(53, 63)]),
    ("python-pro", [(97, 105), (146, 152)]),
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
    ("docker", [(142, 142)]),
    ("data", [(153, 156)]),
    ("ai", [(157, 161)]),
    ("automation", [(162, 999)]),
]

# Lessons written before the roadmap arrived; they stay first in their course.
PRELUDE = {
    "html": [("html-1", "Что такое HTML. Структура документа"), ("html-2", "Текст, заголовки, списки и ссылки"),
             ("html-3", "Изображения, аудио и видео"), ("html-4", "Таблицы"), ("html-5", "Формы и поля ввода"),
             ("html-6", "Семантическая разметка"), ("html-7", "Метатеги и SEO-основы"), ("html-8", "Доступность (a11y)"),
             ("html-9", "HTML + CSS: подключение стилей"), ("html-10", "Итоговый проект: личная страница")],
    "javascript": [("js-1", "Введение в JavaScript. Переменные"), ("js-2", "Типы данных и операторы"), ("js-3", "Условия и циклы"),
                   ("js-4", "Функции и стрелочные функции"), ("js-5", "Массивы и их методы"), ("js-6", "Объекты"),
                   ("js-7", "DOM: работа со страницей"), ("js-8", "События"), ("js-9", "Асинхронность: Promise и async/await"),
                   ("js-10", "fetch и работа с API"), ("js-11", "Модули ES"), ("js-12", "Классы"), ("js-13", "Node.js: основы")],
    "fastapi": [("fa-1", "Что такое API и FastAPI. Первое приложение"), ("fa-2", "Параметры пути и запроса")],
    "docker": [("dk-1", "Что такое Docker и контейнеры"), ("dk-2", "Образы и контейнеры: основные команды")],
    "mysql": [("my-1", "Базы данных и SQL. Первые таблицы"), ("my-2", "SELECT: выборка и фильтрация")],
    "python": [("py-0-1", "Что такое Python. Первая программа: print()"),
               ("py-0-2", "Ввод данных: input(), int() и float()"),
               ("py-0-3", "Красивый вывод: sep, end и f-строки")],
    "postgresql": [("pg-1", "Знакомство с PostgreSQL и psql"), ("pg-2", "Типы данных PostgreSQL")],
}


# Courses on the home screen, from easiest to hardest.
COURSE_ORDER = ["basics", "html", "python", "javascript", "git", "databases", "mysql", "postgresql", "oop",
                "stdlib", "formats", "regex", "py-tools", "algorithms", "testing", "web", "flask", "fastapi", "django", "api", "python-pro", "docker",
                "devops", "security", "architecture", "data", "ai", "automation"]

# Lesson order inside a course, from easiest to hardest (roadmap section numbers).
# Sections not listed keep their roadmap order after the listed ones.
SECTION_ORDER = {
    "python": ["2", "3", "4", "5.1", "5.2", "6", "11", "7.1", "17", "18", "19", "20", "27", "28", "29",
               "7.2", "7.3", "7.4", "7.5", "7.6", "7.7", "7.8", "7.9", "7.10",
               "12.1", "12.2", "12.3", "21", "22", "13", "14", "16.1", "16.2", "16.3", "30", "24",
               "31", "32", "33", "34", "35", "12.4", "37", "38", "39", "40", "41", "42",
               "43", "44", "45", "46", "50", "51", "26", "25", "15", "16.4", "36",
               "64", "65", "66", "67", "68",
               "5.3", "5.4", "5.5", "23", "8", "9", "10"],
    "stdlib": ["47", "48", "49", "52"],
    "web": ["106", "107", "110", "108", "109"],
    "architecture": ["133", "134", "135", "137", "138", "139", "136"],
    "devops": ["140", "141", "124", "125", "143", "144", "145"],
}


def course_of(num: str) -> str:
    major = int(num.split(".")[0])
    for cid, ranges in RANGES:
        if any(a <= major <= b for a, b in ranges):
            return cid
    raise ValueError(num)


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
    for s in parse():
        cid = course_of(s["num"])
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
        pre = [{"id": i, "title": t, "level": "beginner", "topics": []} for i, t in PRELUDE.get(cid, [])]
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
