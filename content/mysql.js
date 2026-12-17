registerCourse({
  id: "mysql",
  title: "MySQL",
  icon: "My",
  color: "#5fa8d3",
  description: "Самая распространённая открытая реляционная СУБД. Язык запросов SQL.",
  roadmap: [
    "Базы данных и SQL. Первые таблицы",
    "SELECT: выборка и фильтрация",
    "Сортировка, LIMIT и агрегатные функции",
    "INSERT, UPDATE, DELETE",
    "Типы данных и ограничения",
    "Связи и JOIN",
    "GROUP BY и HAVING",
    "Подзапросы",
    "Индексы и производительность",
    "Транзакции",
    "Пользователи и права доступа",
    "Резервное копирование"
  ],
  lessons: [
    {
      id: "my-1",
      title: "Базы данных и SQL. Первые таблицы",
      level: "beginner",
      body: `
## Что такое база данных
База данных (БД) — упорядоченное хранилище информации. **Реляционная** БД хранит данные в **таблицах**: строки — это записи (например, отдельные пользователи), столбцы — поля (имя, email, возраст).

**СУБД** — программа, которая управляет базами данных. MySQL — одна из самых популярных бесплатных СУБД: её используют WordPress, множество сайтов и приложений.

## SQL
SQL (Structured Query Language) — язык запросов к реляционным БД. Команды SQL принято писать заглавными буквами (хотя регистр не важен), а каждую команду завершать точкой с запятой.

## Создание базы и таблицы
\`\`\`sql
CREATE DATABASE school;
USE school;

CREATE TABLE students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    age INT,
    email VARCHAR(255) UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
\`\`\`
Разберём:
- \`INT\` — целое число, \`VARCHAR(100)\` — строка до 100 символов, \`DATETIME\` — дата и время;
- \`PRIMARY KEY\` — **первичный ключ**: уникальный идентификатор каждой строки;
- \`AUTO_INCREMENT\` — MySQL сам увеличивает id для новых записей;
- \`NOT NULL\` — поле обязательно;
- \`UNIQUE\` — значения не могут повторяться;
- \`DEFAULT\` — значение по умолчанию.

## Добавление и просмотр данных
\`\`\`sql
INSERT INTO students (name, age, email)
VALUES ('Алим', 20, 'alim@example.com'),
       ('Мадина', 22, 'madina@example.com');

SELECT * FROM students;
\`\`\`
\`*\` означает «все столбцы».

## Полезные команды
\`\`\`sql
SHOW DATABASES;        -- список баз
SHOW TABLES;           -- таблицы текущей базы
DESCRIBE students;     -- структура таблицы
DROP TABLE students;   -- удалить таблицу (осторожно!)
\`\`\`
> Комментарии в SQL пишутся через -- (два дефиса и пробел) или /* ... */.
`,
      tasks: [
        { q: "Создайте таблицу books с полями: id (автоинкремент, первичный ключ), title (обязательная строка до 200 символов), year (целое).", solution: `CREATE TABLE books (\n    id INT AUTO_INCREMENT PRIMARY KEY,\n    title VARCHAR(200) NOT NULL,\n    year INT\n);`, method: "PRIMARY KEY и AUTO_INCREMENT дают уникальный id, NOT NULL делает title обязательным." },
        { q: "Добавьте в books три книги одной командой INSERT.", solution: `INSERT INTO books (title, year) VALUES\n('Война и мир', 1869),\n('Мастер и Маргарита', 1967),\n('Шахнаме', 1010);`, method: "Один INSERT может содержать несколько наборов значений через запятую; id заполнится автоматически." },
        { q: "Посмотрите структуру таблицы books и все её строки.", solution: `DESCRIBE books;\nSELECT * FROM books;`, method: "DESCRIBE показывает столбцы и их типы, SELECT * — все данные." }
      ],
      quiz: [
        { q: "Как хранятся данные в реляционной БД?", o: ["В файлах JSON", "В таблицах", "В папках", "В переменных"], a: 1 },
        { q: "Что такое СУБД?", o: ["Язык запросов", "Программа для управления БД", "Таблица", "Тип данных"], a: 1 },
        { q: "Что означает SQL?", o: ["Simple Query List", "Structured Query Language", "System Quality Level", "Server Query Logic"], a: 1 },
        { q: "Какая команда создаёт таблицу?", o: ["NEW TABLE", "CREATE TABLE", "MAKE TABLE", "ADD TABLE"], a: 1 },
        { q: "Что делает PRIMARY KEY?", o: ["Шифрует поле", "Уникально идентифицирует строку", "Делает поле необязательным", "Сортирует"], a: 1 },
        { q: "Что делает AUTO_INCREMENT?", o: ["Удаляет старые строки", "Автоматически увеличивает значение", "Создаёт копию", "Проверяет email"], a: 1 },
        { q: "Какой тип подходит для имени?", o: ["INT", "VARCHAR", "DATETIME", "BOOLEAN"], a: 1 },
        { q: "Что означает * в SELECT *?", o: ["Умножение", "Все столбцы", "Все таблицы", "Первую строку"], a: 1 },
        { q: "Как выбрать базу для работы?", o: ["OPEN school;", "USE school;", "SELECT school;", "GO school;"], a: 1 },
        { q: "Как записать однострочный комментарий в SQL?", o: ["// текст", "# только", "-- текст", "<!-- -->"], a: 2 }
      ]
    },
    {
      id: "my-2",
      title: "SELECT: выборка и фильтрация",
      level: "beginner",
      body: `
## Выбор столбцов
\`\`\`sql
SELECT name, age FROM students;
SELECT name AS "Имя", age AS "Возраст" FROM students;  -- псевдонимы
SELECT DISTINCT age FROM students;                    -- без повторов
\`\`\`

## Фильтрация WHERE
\`WHERE\` оставляет только строки, удовлетворяющие условию.
\`\`\`sql
SELECT * FROM students WHERE age >= 18;
SELECT * FROM students WHERE name = 'Алим';
SELECT * FROM students WHERE age <> 20;   -- не равно (также !=)
\`\`\`

## Логические операторы
\`\`\`sql
SELECT * FROM students WHERE age >= 18 AND age <= 25;
SELECT * FROM students WHERE city = 'Душанбе' OR city = 'Ташкент';
SELECT * FROM students WHERE NOT age = 20;
\`\`\`

## BETWEEN, IN, LIKE
\`\`\`sql
-- диапазон, включая границы
SELECT * FROM students WHERE age BETWEEN 18 AND 25;

-- одно из значений списка
SELECT * FROM students WHERE city IN ('Душанбе', 'Ташкент', 'Алматы');

-- поиск по шаблону
SELECT * FROM students WHERE name LIKE 'А%';    -- начинается с А
SELECT * FROM students WHERE email LIKE '%@gmail.com';
SELECT * FROM students WHERE name LIKE '_лим';  -- ровно один любой символ в начале
\`\`\`
- \`%\` — любое количество любых символов;
- \`_\` — ровно один символ.

## Проверка на NULL
\`NULL\` — отсутствие значения. Сравнивать с ним через \`=\` нельзя, используйте \`IS NULL\` / \`IS NOT NULL\`:
\`\`\`sql
SELECT * FROM students WHERE email IS NULL;
\`\`\`
> Порядок написания запроса: SELECT → FROM → WHERE → ORDER BY → LIMIT. Сортировку и LIMIT разберём в следующем уроке.
`,
      tasks: [
        { q: "Выберите имена и возраст студентов старше 21 года.", solution: `SELECT name, age FROM students WHERE age > 21;`, method: "Перечисляем нужные столбцы после SELECT, условие — в WHERE." },
        { q: "Найдите студентов, чей email заканчивается на @mail.ru.", solution: `SELECT * FROM students WHERE email LIKE '%@mail.ru';`, method: "% перед текстом означает «любые символы в начале», значит строка должна заканчиваться на @mail.ru." },
        { q: "Выберите студентов из Душанбе и Алматы в возрасте от 18 до 30 лет.", solution: `SELECT * FROM students\nWHERE city IN ('Душанбе', 'Алматы')\n  AND age BETWEEN 18 AND 30;`, method: "IN заменяет несколько OR, BETWEEN — пару условий >= и <=." },
        { q: "Найдите студентов, у которых не указан email.", solution: `SELECT * FROM students WHERE email IS NULL;`, method: "Сравнение = NULL всегда даёт «неизвестно», поэтому нужен оператор IS NULL." }
      ],
      quiz: [
        { q: "Какое слово фильтрует строки?", o: ["FILTER", "WHERE", "HAVING", "IF"], a: 1 },
        { q: "Что делает DISTINCT?", o: ["Сортирует", "Убирает повторы", "Считает строки", "Удаляет таблицу"], a: 1 },
        { q: "Что означает % в LIKE?", o: ["Один символ", "Любое количество символов", "Цифру", "Процент"], a: 1 },
        { q: "Что означает _ в LIKE?", o: ["Пробел", "Ровно один символ", "Ноль символов", "Подчёркивание всегда"], a: 1 },
        { q: "BETWEEN 18 AND 25 включает 25?", o: ["Да", "Нет", "Только для дат", "Зависит от версии"], a: 0 },
        { q: "Как проверить отсутствие значения?", o: ["= NULL", "IS NULL", "== NULL", "NULL()"], a: 1 },
        { q: "Как задать псевдоним столбца?", o: ["AS", "ALIAS", "NAME", "TO"], a: 0 },
        { q: "Что заменяет несколько условий OR для одного столбца?", o: ["LIKE", "IN", "BETWEEN", "ANY"], a: 1 },
        { q: "Какой оператор означает «не равно»?", o: ["<>", "=!", "><", "NOT=="], a: 0 },
        { q: "Какой порядок частей запроса правильный?", o: ["FROM SELECT WHERE", "SELECT FROM WHERE", "WHERE SELECT FROM", "SELECT WHERE FROM"], a: 1 }
      ]
    }
  ]
});
