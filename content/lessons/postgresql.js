registerCourse({
  id: "postgresql",
  title: "PostgreSQL",
  icon: "Pg",
  color: "#8fa8ff",
  description: "Мощная открытая СУБД: строгий SQL, JSON, расширения и надёжность.",
  roadmap: [
    "Знакомство с PostgreSQL и psql",
    "Типы данных PostgreSQL",
    "Выборка: SELECT, WHERE, ORDER BY",
    "Изменение данных и RETURNING",
    "Ограничения и связи",
    "JOIN и агрегаты",
    "Оконные функции",
    "CTE: WITH и рекурсивные запросы",
    "JSONB",
    "Индексы и EXPLAIN",
    "Транзакции и изоляция",
    "Роли, права и резервное копирование"
  ],
  lessons: [
    {
      id: "pg-1",
      title: "Знакомство с PostgreSQL и psql",
      level: "beginner",
      body: `
## Что такое PostgreSQL
PostgreSQL (часто «Postgres») — открытая объектно-реляционная СУБД с более чем 35-летней историей. Её ценят за надёжность, строгое соблюдение стандарта SQL и богатые возможности: JSON, массивы, полнотекстовый поиск, расширения (например, PostGIS для карт).

Чем отличается от MySQL на практике:
- более строгая проверка данных и типов;
- больше встроенных типов (\`JSONB\`, \`UUID\`, массивы, диапазоны);
- мощные оконные функции и CTE;
- \`RETURNING\` возвращает данные прямо из INSERT/UPDATE/DELETE.

## Подключение через psql
\`psql\` — консольный клиент PostgreSQL.
\`\`\`bash
psql -U postgres            # войти пользователем postgres
psql -U postgres -d school  # сразу в базу school
\`\`\`

## Мета-команды psql
Команды, начинающиеся с обратного слэша, — это команды самого psql, а не SQL:
\`\`\`text
\\l          список баз данных
\\c school   подключиться к базе school
\\dt         список таблиц
\\d students структура таблицы
\\q          выход
\`\`\`

## Создаём базу и таблицу
\`\`\`sql
CREATE DATABASE school;
\\c school

CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    age INTEGER CHECK (age > 0),
    email TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT now()
);
\`\`\`
- \`SERIAL\` — автоувеличивающееся целое (современная альтернатива — \`GENERATED ALWAYS AS IDENTITY\`);
- \`TEXT\` — строка любой длины;
- \`CHECK\` — проверка условия при записи;
- \`TIMESTAMPTZ\` — дата и время с часовым поясом.

## Вставка с RETURNING
\`\`\`sql
INSERT INTO students (name, age, email)
VALUES ('Айгерим', 21, 'aigerim@example.com')
RETURNING id, created_at;
\`\`\`
Запрос сразу возвращает id новой строки — не нужен отдельный SELECT.
> В PostgreSQL строки пишутся в одинарных кавычках, а двойные кавычки — для имён таблиц и столбцов.
`,
      tasks: [
        { q: "Какой мета-командой psql посмотреть список таблиц и как выйти из psql?", solution: `\\dt\n\\q`, method: "Мета-команды начинаются с \\ и выполняются клиентом psql, а не сервером." },
        { q: "Создайте таблицу courses: id SERIAL PK, title TEXT обязательный, price NUMERIC не меньше 0.", solution: `CREATE TABLE courses (\n    id SERIAL PRIMARY KEY,\n    title TEXT NOT NULL,\n    price NUMERIC CHECK (price >= 0)\n);`, method: "CHECK запрещает вставку отрицательной цены; NUMERIC хранит точные дробные значения." },
        { q: "Добавьте курс «Python» за 0 и сразу получите его id.", solution: `INSERT INTO courses (title, price)\nVALUES ('Python', 0)\nRETURNING id;`, method: "RETURNING возвращает указанные столбцы вставленной строки." }
      ],
      quiz: [
        { q: "Как называется консольный клиент PostgreSQL?", o: ["mysql", "psql", "pgcli-only", "sqlcmd"], a: 1 },
        { q: "Какая мета-команда показывает таблицы?", o: ["\\l", "\\dt", "\\q", "SHOW TABLES"], a: 1 },
        { q: "Как выйти из psql?", o: ["exit()", "\\q", "QUIT;", "Ctrl+S"], a: 1 },
        { q: "Какой тип хранит строку любой длины?", o: ["VARCHAR(10)", "TEXT", "CHAR", "STRING"], a: 1 },
        { q: "Что делает SERIAL?", o: ["Шифрует", "Автоувеличивающееся целое", "Хранит дату", "Хранит JSON"], a: 1 },
        { q: "Что делает CHECK (age > 0)?", o: ["Сортирует", "Запрещает неподходящие значения", "Создаёт индекс", "Удаляет строки"], a: 1 },
        { q: "Что делает RETURNING?", o: ["Отменяет запрос", "Возвращает данные изменённых строк", "Повторяет запрос", "Возвращает ошибку"], a: 1 },
        { q: "Какие кавычки для строковых значений?", o: ["Двойные", "Одинарные", "Обратные", "Любые"], a: 1 },
        { q: "Как подключиться к базе school в psql?", o: ["USE school;", "\\c school", "OPEN school", "\\use school"], a: 1 },
        { q: "Какой тип хранит дату и время с часовым поясом?", o: ["DATE", "TIME", "TIMESTAMPTZ", "INTERVAL"], a: 2 }
      ]
    },
    {
      id: "pg-2",
      title: "Типы данных PostgreSQL",
      level: "beginner",
      body: `
## Числа
- \`SMALLINT\`, \`INTEGER\`, \`BIGINT\` — целые разного размера;
- \`NUMERIC(p, s)\` — точные дробные числа, для денег (\`NUMERIC(10, 2)\`);
- \`REAL\`, \`DOUBLE PRECISION\` — приближённые числа с плавающей точкой.
> Никогда не храните деньги во float: 0.1 + 0.2 там не равно 0.3. Используйте NUMERIC.

## Строки
- \`TEXT\` — любая длина (самый частый выбор);
- \`VARCHAR(n)\` — с ограничением длины;
- \`CHAR(n)\` — фиксированная длина, дополняется пробелами (используется редко).

## Логический тип
\`BOOLEAN\` — \`true\`, \`false\` или \`NULL\`.

## Дата и время
\`\`\`sql
SELECT now();                              -- текущие дата и время
SELECT CURRENT_DATE;                       -- сегодняшняя дата
SELECT now() + INTERVAL '7 days';          -- через неделю
SELECT age(DATE '2000-05-15');             -- возраст от даты
\`\`\`
Типы: \`DATE\`, \`TIME\`, \`TIMESTAMP\`, \`TIMESTAMPTZ\`, \`INTERVAL\`.

## UUID
Уникальные идентификаторы, удобные для распределённых систем:
\`\`\`sql
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INTEGER
);
\`\`\`

## Массивы
\`\`\`sql
CREATE TABLE posts (id SERIAL PRIMARY KEY, tags TEXT[]);
INSERT INTO posts (tags) VALUES (ARRAY['python', 'sql']);
SELECT * FROM posts WHERE 'python' = ANY(tags);
\`\`\`

## JSONB
\`JSONB\` хранит JSON в бинарном виде и позволяет искать внутри него:
\`\`\`sql
CREATE TABLE users (id SERIAL PRIMARY KEY, info JSONB);
INSERT INTO users (info) VALUES ('{"city": "Алматы", "langs": ["kk", "ru"]}');

SELECT info->>'city' AS city FROM users;             -- значение как текст
SELECT * FROM users WHERE info @> '{"city": "Алматы"}';  -- содержит
\`\`\`
- \`->\` возвращает JSON, \`->>\` — текст;
- \`@>\` — «содержит».

## Приведение типов
\`\`\`sql
SELECT '42'::INTEGER + 1;     -- 43
SELECT CAST('2025-01-01' AS DATE);
\`\`\`
`,
      tasks: [
        { q: "Создайте таблицу products с ценой в денежном формате (до 10 цифр, 2 после запятой).", solution: `CREATE TABLE products (\n    id SERIAL PRIMARY KEY,\n    name TEXT NOT NULL,\n    price NUMERIC(10, 2) NOT NULL\n);`, method: "NUMERIC(10, 2) хранит точное значение с двумя знаками после запятой — без ошибок округления." },
        { q: "Выведите дату, которая будет через 30 дней от сегодняшней.", solution: `SELECT CURRENT_DATE + INTERVAL '30 days';`, method: "К дате можно прибавлять интервалы INTERVAL." },
        { q: "Из таблицы users с полем info JSONB выведите только поле name как текст.", solution: `SELECT info->>'name' AS name FROM users;`, method: "Оператор ->> извлекает значение ключа и возвращает его как TEXT." },
        { q: "Преобразуйте строку '3.5' в число и умножьте на 2.", solution: `SELECT '3.5'::NUMERIC * 2;`, method: "Оператор :: — краткая запись CAST в PostgreSQL." }
      ],
      quiz: [
        { q: "Какой тип лучше для хранения денег?", o: ["REAL", "DOUBLE PRECISION", "NUMERIC", "TEXT"], a: 2 },
        { q: "Какой тип хранит JSON с возможностью поиска внутри?", o: ["TEXT", "JSONB", "XML", "BLOB"], a: 1 },
        { q: "Что возвращает оператор ->>?", o: ["JSON", "Текст", "Число", "Массив"], a: 1 },
        { q: "Что означает @> для JSONB?", o: ["Равно", "Содержит", "Больше", "Удалить"], a: 1 },
        { q: "Как объявить массив строк?", o: ["ARRAY TEXT", "TEXT[]", "LIST<TEXT>", "TEXT ARRAY()"], a: 1 },
        { q: "Какая функция генерирует UUID?", o: ["uuid()", "gen_random_uuid()", "new_uuid()", "random_id()"], a: 1 },
        { q: "Что вернёт SELECT '42'::INTEGER + 1?", o: ["\"421\"", "43", "Ошибка", "42"], a: 1 },
        { q: "Какой тип для промежутка времени?", o: ["PERIOD", "INTERVAL", "DURATION", "RANGE_TIME"], a: 1 },
        { q: "Какие значения может принимать BOOLEAN?", o: ["Только 0 и 1", "true, false и NULL", "\"yes\" и \"no\"", "Любые строки"], a: 1 },
        { q: "Какая функция возвращает текущие дату и время?", o: ["today()", "now()", "date()", "current()"], a: 1 }
      ]
    }
  ]
});
