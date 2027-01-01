addLessons("ai", [
 {
  "id": "ai-2-5",
  "body": "## Что такое Scikit-learn\nВы уже писали k-means, деревья и регрессию своими руками и знаете, что внутри. В работе эти алгоритмы берут готовыми из библиотеки **Scikit-learn**: она быстрая, проверенная и, главное, **единообразная**. Выучив один порядок действий, вы сможете пользоваться десятками моделей.\n\nУстановка: `pip install scikit-learn`. В коде имя другое — `sklearn`. Внутри приложения библиотеки нет, поэтому примеры теории запускайте на своём компьютере. В задачах мы напишем главные её части сами: так станет понятно, что она делает за нас.\n\n## Estimators: всё начинается с fit\n**Estimator** (оценщик) — любой объект, который умеет учиться на данных методом `fit`. Модели, масштабирование, k-means — всё это estimators. Правила одни для всех:\n- настройки передают при создании: `KNeighborsClassifier(n_neighbors=5)`. Это **гиперпараметры**, их выбираете вы;\n- `fit(X, y)` учит объект и возвращает его же. X — таблица «объекты на признаки», y — ответы;\n- найденное при обучении хранится в атрибутах с подчёркиванием на конце: `coef_`, `mean_`, `inertia_`;\n- `predict(X)` даёт ответы, `score(X, y)` — качество: долю верных ответов для классификации, R² для регрессии.\n\n```python\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.neighbors import KNeighborsClassifier\n\nX, y = load_breast_cancer(return_X_y=True)\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=0.25, random_state=0, stratify=y)\nmodel = KNeighborsClassifier(n_neighbors=5)\nmodel.fit(X_train, y_train)\nprint(X_train.shape)                          # (426, 30)\nprint(model.predict(X_test[:3]))              # [0 0 0]\nprint(f\"{model.score(X_test, y_test):.3f}\")   # 0.916\n```\nЭто учебный набор: 30 измерений опухоли и ответ, доброкачественная она или нет. `stratify=y` сохраняет в обеих частях одинаковую долю классов, `random_state` делает разбиение повторяемым.\n\n> X всегда двумерный. Для одного признака нужна форма (n, 1): `x.reshape(-1, 1)`, иначе будет ошибка «Expected 2D array».\n\n## Transformers в Scikit-learn\n**Transformer** здесь — объект, который преобразует признаки. К нейросетям-трансформерам из будущих уроков он отношения не имеет, совпало только слово. Вместо `predict` у него метод `transform`:\n- `fit(X)` — запомнить нужные числа, например средние;\n- `transform(X)` — применить их;\n- `fit_transform(X)` — то и другое сразу.\n\n```python\nimport numpy as np\nfrom sklearn.preprocessing import StandardScaler\n\ntrain = np.array([[1.0], [3.0]])\ntest = np.array([[5.0]])\nscaler = StandardScaler().fit(train)\nprint(scaler.mean_, scaler.scale_)     # [2.] [1.]\nprint(scaler.transform(test))          # [[3.]]\n```\nТестовое число 5 пересчитано по среднему и отклонению **обучающих** данных. Вызвать на тесте `fit_transform` — ошибка: правила изменятся, а информация о тесте утечёт в подготовку.\n\n## Preprocessing: набор инструментов\n- `StandardScaler` — среднее 0, отклонение 1; `MinMaxScaler` — отрезок от 0 до 1;\n- `SimpleImputer(strategy=\"median\")` — заполнить пропуски; ещё есть `\"mean\"` и `\"most_frequent\"`;\n- `OneHotEncoder(handle_unknown=\"ignore\")` — категории в столбцы из нулей и единиц. Незнакомая категория даст одни нули вместо ошибки.\n\nЧисла и категории готовят по-разному. Распределить столбцы помогает **ColumnTransformer**. Каждая его часть — тройка «имя, преобразование, список столбцов»:\n```python\nimport numpy as np\nimport pandas as pd\nfrom sklearn.compose import ColumnTransformer\nfrom sklearn.impute import SimpleImputer\nfrom sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import OneHotEncoder, StandardScaler\n\ndf = pd.DataFrame({\"город\": [\"Казань\", \"Омск\", \"Казань\", \"Тула\"],\n                   \"площадь\": [40, 60, np.nan, 50]})\nnumbers = make_pipeline(SimpleImputer(strategy=\"median\"), StandardScaler())\nprepare = ColumnTransformer([\n    (\"num\", numbers, [\"площадь\"]),\n    (\"cat\", OneHotEncoder(handle_unknown=\"ignore\", sparse_output=False), [\"город\"]),\n])\nprint(prepare.fit_transform(df).round(2))\n# [[-1.41  1.    0.    0.  ]\n#  [ 1.41  0.    1.    0.  ]\n#  [ 0.    1.    0.    0.  ]\n#  [ 0.    0.    0.    1.  ]]\nnew = pd.DataFrame({\"город\": [\"Пермь\"], \"площадь\": [70]})\nprint(prepare.transform(new).round(2))      # [[2.83 0.   0.   0.  ]]\n```\nПропуск заполнен медианой 50, города идут по алфавиту. Перми в обучении не было, поэтому её три столбца нулевые. Столбцы, которые вы не перечислили, по умолчанию отбрасываются; `remainder=\"passthrough\"` оставит их.\n\n## Pipelines\n**Pipeline** (конвейер) склеивает подготовку и модель в один estimator. При `fit` каждый шаг вызывает `fit_transform` и передаёт результат дальше, последний шаг — только `fit`. При `predict` шаги делают `transform`, а модель отвечает.\n```python\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.neighbors import KNeighborsClassifier\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler\n\nX, y = load_breast_cancer(return_X_y=True)\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=0.25, random_state=0, stratify=y)\npipe = Pipeline([\n    (\"scale\", StandardScaler()),\n    (\"model\", KNeighborsClassifier()),\n])\npipe.fit(X_train, y_train)\nprint(f\"{pipe.score(X_test, y_test):.3f}\")     # 0.951\n```\nМасштабирование подняло качество с 0.916 до 0.951: соседи считаются по расстояниям. Но конвейер нужен не только ради краткости:\n- нельзя забыть шаг или случайно обучить `scaler` на тесте;\n- при кросс-валидации подготовка заново обучается в каждом разбиении, и утечки нет;\n- сохраняется и переносится один объект.\n\nКороткая запись `make_pipeline(StandardScaler(), KNeighborsClassifier())` сама придумывает имена шагов: имя класса маленькими буквами. Внутренний шаг доступен как `pipe.named_steps[\"model\"]`.\n\n## Model Selection: сравниваем модели\nСравнивать модели по тесту нельзя: выбрав лучшую из многих, вы подгоните выбор под тест. Для сравнения служит кросс-валидация на обучающей части, её делает `cross_val_score`:\n```python\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.dummy import DummyClassifier\nfrom sklearn.linear_model import LogisticRegression\nfrom sklearn.model_selection import cross_val_score, train_test_split\nfrom sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\n\nX, y = load_breast_cancer(return_X_y=True)\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=0.25, random_state=0, stratify=y)\nmodels = {\n    \"самый частый класс\": DummyClassifier(),\n    \"логистическая\": make_pipeline(StandardScaler(), LogisticRegression()),\n}\nfor name, model in models.items():\n    s = cross_val_score(model, X_train, y_train, cv=5)\n    print(f\"{name}: {s.mean():.3f} ± {s.std():.3f}\")\n# самый частый класс: 0.627 ± 0.005\n# логистическая: 0.974 ± 0.015\n```\n`DummyClassifier` — простейшая точка отсчёта: он всегда называет самый частый класс. Если ваша модель едва лучше, пользы от неё нет. Число после ± — разброс между частями. Когда разница двух моделей меньше разброса, берите ту, что проще.\n\nМеру качества меняет параметр `scoring`: `\"f1\"`, `\"roc_auc\"`, `\"recall\"`. Для ошибок пишут с минусом, `\"neg_mean_absolute_error\"`, чтобы правило «больше — лучше» работало всегда. Для данных во времени вместо числа в `cv` передают `TimeSeriesSplit()`: он проверяет только на будущем.\n\n## Hyperparameter Tuning: подбор настроек\nСколько брать соседей? Какой глубины дерево? Формулы нет, варианты пробуют и сравнивают кросс-валидацией. Это и есть **подбор гиперпараметров**.\n\n### GridSearchCV\nПоиск по сетке проверяет **все** сочетания из списка. К настройке шага внутри конвейера обращаются через имя шага и **два подчёркивания**: `model__n_neighbors`.\n```python\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.model_selection import GridSearchCV, train_test_split\nfrom sklearn.neighbors import KNeighborsClassifier\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler\n\nX, y = load_breast_cancer(return_X_y=True)\nX_train, X_test, y_train, y_test = train_test_split(\n    X, y, test_size=0.25, random_state=0, stratify=y)\npipe = Pipeline([(\"scale\", StandardScaler()), (\"model\", KNeighborsClassifier())])\ngrid = {\"model__n_neighbors\": [1, 5, 9, 15],\n        \"model__weights\": [\"uniform\", \"distance\"]}\nsearch = GridSearchCV(pipe, grid, cv=5)\nsearch.fit(X_train, y_train)\nprint(search.best_params_)\n# {'model__n_neighbors': 9, 'model__weights': 'uniform'}\nprint(f\"{search.best_score_:.3f}\")                # 0.963\nprint(f\"{search.score(X_test, y_test):.3f}\")      # 0.951\n```\nПосчитаем работу: 4 · 2 = 8 сочетаний, каждое на 5 частях — 40 обучений. И ещё одно: лучший вариант в конце учится на всей обучающей части, поэтому `search` сразу готов к `predict`. Подробности по всем сочетаниям лежат в `search.cv_results_`, из него удобно сделать DataFrame. Параметр `n_jobs=-1` займёт все ядра процессора.\n\nСетка растёт умножением: пять настроек по пять значений — уже 3125 сочетаний.\n\n### RandomizedSearchCV\nСлучайный поиск берёт `n_iter` **случайных** сочетаний. Времени уходит столько, сколько вы назначили, а значения можно брать не из списка, а из распределения:\n```python\nfrom scipy.stats import loguniform\nfrom sklearn.datasets import load_breast_cancer\nfrom sklearn.linear_model import LogisticRegression\nfrom sklearn.model_selection import RandomizedSearchCV\nfrom sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\n\nX, y = load_breast_cancer(return_X_y=True)\npipe = make_pipeline(StandardScaler(), LogisticRegression())\nspace = {\"logisticregression__alpha\": loguniform(1e-3, 1e2)}\nsearch = RandomizedSearchCV(pipe, space, n_iter=10, cv=5, random_state=0)\nsearch.fit(X, y)\nprint(len(search.cv_results_[\"params\"]))       # 10\n```\n`loguniform` выбирает числа равномерно **по порядкам**: от 0.001 до 0.01 попадает столько же, сколько от 1 до 10. Так ищут силу регуляризации и скорость обучения.\n\n`alpha` у логистической регрессии — сила регуляризации. Этот параметр появился в версии 1.10. В старых версиях и учебниках вместо него `C`, обратная величина: C = 1 / alpha. Сейчас `C` считается устаревшим.\n\nСовет: мало настроек — сетка, много — случайный поиск, а затем маленькая сетка вокруг найденного. Если лучшее значение оказалось на краю сетки, расширьте её.\n\n## Model Persistence: сохранить модель\nОбучать модель при каждом запуске незачем. Её сохраняют в файл библиотекой `joblib`, она ставится вместе со Scikit-learn:\n```python\nimport joblib\nfrom sklearn.linear_model import LinearRegression\n\nmodel = LinearRegression().fit([[1], [2], [3]], [10, 20, 30])\njoblib.dump(model, \"model.joblib\")\nagain = joblib.load(\"model.joblib\")\nprint(again.predict([[4]]).round(2))          # [40.]\n```\nТри правила:\n- **Безопасность.** Внутри `joblib` работает `pickle`, который при загрузке может выполнить чужой код. Открывайте только свои файлы. Более безопасный формат даёт библиотека `skops`.\n- **Версии.** Загружайте модель той же версией Scikit-learn, которой сохраняли. Иначе будет предупреждение, а ответы могут измениться.\n- **Паспорт.** Рядом запишите версию, дату, список признаков по порядку и качество на тесте. Сохраняйте весь конвейер, а не одну модель.\n\n## Итоги\n- Estimator учится через `fit`, модель отвечает через `predict`, преобразование работает через `transform`.\n- `fit` подготовки — только на обучающих данных; Pipeline следит за этим сам.\n- ColumnTransformer готовит числа и категории по отдельности.\n- Модели сравнивают кросс-валидацией, тест берегут для последней проверки.\n- GridSearchCV перебирает всё, RandomizedSearchCV — заданное число случайных вариантов; настройки шага пишут как `шаг__параметр`.\n- Сохраняют конвейер целиком, вместе с версией библиотеки, и не открывают чужие файлы моделей.",
  "tasks": [
   {
    "q": "Напишите свой класс StandardScaler с методами fit и transform. Метод fit запоминает среднее и стандартное отклонение (делите на n, как np.std). Если отклонение равно нулю, вместо него берут 1. Метод transform вычитает среднее и делит на отклонение.\n\nВходные данные:\nПервая строка — обучающие целые числа через пробел (от 1 до 100 чисел, от -1000 до 1000).\nВторая строка — тестовые целые числа через пробел, в тех же границах.\n\nВыходные данные:\nПервая строка — «Среднее: 2.00, отклонение: 1.00».\nВторая строка — преобразованные тестовые числа через пробел. Всюду два знака после точки.",
    "lang": "python",
    "starter": "import numpy as np\n\nclass StandardScaler:\n    def fit(self, x):\n        # запомните self.mean_ и self.scale_\n        return self\n\n    def transform(self, x):\n        return x",
    "solution": "import numpy as np\n\nclass StandardScaler:\n    def fit(self, x):\n        self.mean_ = x.mean()\n        self.scale_ = x.std() or 1.0\n        return self\n\n    def transform(self, x):\n        return (x - self.mean_) / self.scale_\n\ntrain = np.array(input().split(), dtype=float)\ntest = np.array(input().split(), dtype=float)\nscaler = StandardScaler().fit(train)\nprint(f\"Среднее: {scaler.mean_:.2f}, отклонение: {scaler.scale_:.2f}\")\nprint(\" \".join(f\"{v:.2f}\" for v in scaler.transform(test)))",
    "method": "Метод fit возвращает self, поэтому вызов можно писать цепочкой. Тест пересчитывается по числам обучения. Замена нуля на единицу спасает от деления на ноль, когда признак постоянный.",
    "tests": [
     {
      "input": "1 3\n5 2",
      "expected": "Среднее: 2.00, отклонение: 1.00\n3.00 0.00"
     },
     {
      "input": "7 7 7\n7 9",
      "expected": "Среднее: 7.00, отклонение: 1.00\n0.00 2.00"
     },
     {
      "input": "-4 4 -4 4\n-10 1",
      "expected": "Среднее: 0.00, отклонение: 4.00\n-2.50 0.25"
     }
    ]
   },
   {
    "q": "Повторите работу SimpleImputer с медианой. По обучающей таблице найдите медиану каждого столбца без учёта пропусков и заполните ею пропуски в новой таблице.\n\nВходные данные:\nПервая строка — целые m (столбцов, от 1 до 10), a и b (строк в обучающей и новой таблицах, от 1 до 50).\nДалее a строк обучающей таблицы и b строк новой. В каждой m значений через пробел: целое число от -1000 до 1000 или знак «?» — пропуск. В каждом столбце обучающей таблицы есть хотя бы одно число.\n\nВыходные данные:\nПервая строка — медианы столбцов через пробел.\nДалее b строк новой таблицы с заполненными пропусками. Все числа с одним знаком после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\ndef read(rows):\n    return np.array([[np.nan if v == \"?\" else float(v) for v in input().split()]\n                     for _ in range(rows)])\n\nm, a, b = map(int, input().split())\ntrain, new = read(a), read(b)\nmedians = np.nanmedian(train, axis=0)\nfilled = np.where(np.isnan(new), medians, new)\nprint(\" \".join(f\"{v:.1f}\" for v in medians))\nfor row in filled:\n    print(\" \".join(f\"{v:.1f}\" for v in row))",
    "method": "Функция np.nanmedian считает медиану, не замечая nan. В np.where строка медиан растягивается на все строки таблицы. Медианы новой таблицы не считаем: правила берутся только из обучения.",
    "tests": [
     {
      "input": "2 3 2\n1 10\n3 ?\n? 20\n? ?\n5 7",
      "expected": "2.0 15.0\n2.0 15.0\n5.0 7.0"
     },
     {
      "input": "1 3 3\n1\n100\n4\n?\n0\n?",
      "expected": "4.0\n4.0\n0.0\n4.0"
     },
     {
      "input": "3 1 1\n-5 0 8\n? 1 ?",
      "expected": "-5.0 0.0 8.0\n-5.0 1.0 8.0"
     }
    ]
   },
   {
    "q": "Сделайте OneHotEncoder для одного столбца. Категории обучающих данных расположите по алфавиту. Каждое новое значение превратите в строку из нулей и единиц. Поведение с незнакомой категорией задаёт режим: ignore — все нули, error — сообщение об ошибке.\n\nВходные данные:\nПервая строка — режим: ignore или error.\nВторая строка — обучающие категории, слова через пробел (от 1 до 50).\nТретья строка — новые значения, слова через пробел (от 1 до 50).\n\nВыходные данные:\nПервая строка — разные категории по алфавиту через пробел.\nДалее строка из нулей и единиц через пробел для каждого нового значения. В режиме error на первом незнакомом значении напечатайте «Неизвестная категория: Пермь» и остановитесь.",
    "lang": "python",
    "starter": "",
    "solution": "mode = input()\ncats = sorted(set(input().split()))\nprint(*cats)\nfor value in input().split():\n    if mode == \"error\" and value not in cats:\n        print(\"Неизвестная категория:\", value)\n        break\n    print(*[int(value == c) for c in cats])",
    "method": "Число столбцов определяет обучение, поэтому новая категория не добавляет столбец: модель его не ждёт. Режим error полезен, когда незнакомое значение означает сбой в данных, а ignore — когда новые города или товары обычное дело.",
    "tests": [
     {
      "input": "ignore\nОмск Казань Тула Казань\nКазань Пермь Тула",
      "expected": "Казань Омск Тула\n1 0 0\n0 0 0\n0 0 1"
     },
     {
      "input": "error\nОмск Казань\nОмск Пермь Казань",
      "expected": "Казань Омск\n0 1\nНеизвестная категория: Пермь"
     },
     {
      "input": "error\nда нет да\nнет да",
      "expected": "да нет\n0 1\n1 0"
     }
    ]
   },
   {
    "q": "Соберите мини-конвейер. Шаги выполняются по порядку, каждый обучается на обучающих числах, уже преобразованных предыдущими шагами, и затем применяется к новым. Виды шагов: center — вычесть среднее; minmax — вычесть минимум и разделить на размах (максимум минус минимум); maxabs — разделить на наибольший модуль.\n\nВходные данные:\nПервая строка — от 1 до 5 названий шагов через пробел.\nВторая строка — обучающие целые числа через пробел (от 2 до 100 чисел, от -1000 до 1000, не все одинаковые).\nТретья строка — новые целые числа через пробел, в тех же границах.\n\nВыходные данные:\nДля каждого шага строка с его именем, двоеточием и новыми числами после этого шага: «center: 3.00 -1.00». Два знака после точки, ноль пишите без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nclass Step:\n    def __init__(self, kind):\n        self.kind = kind\n\n    def fit(self, x):\n        self.shift, self.scale = 0.0, 1.0\n        if self.kind == \"center\":\n            self.shift = x.mean()\n        elif self.kind == \"minmax\":\n            self.shift, self.scale = x.min(), x.max() - x.min()\n        else:\n            self.scale = np.abs(x).max()\n        return self\n\n    def transform(self, x):\n        return (x - self.shift) / self.scale\n\nnames = input().split()\ntrain = np.array(input().split(), dtype=float)\nnew = np.array(input().split(), dtype=float)\nfor name in names:\n    step = Step(name).fit(train)\n    train, new = step.transform(train), step.transform(new)\n    print(f\"{name}:\", \" \".join(f\"{round(float(v), 2) + 0.0:.2f}\" for v in new))",
    "method": "Ключевой момент — обучающие числа тоже проходят через каждый шаг, иначе следующий шаг обучился бы на непреобразованных данных. Новые числа могут выйти за пределы от 0 до 1, это нормально.",
    "tests": [
     {
      "input": "center maxabs\n1 2 6\n6 2 9",
      "expected": "center: 3.00 -1.00 6.00\nmaxabs: 1.00 -0.33 2.00"
     },
     {
      "input": "minmax\n10 20\n10 15 30",
      "expected": "minmax: 0.00 0.50 2.00"
     },
     {
      "input": "maxabs minmax center\n-4 0 4\n4 2",
      "expected": "maxabs: 1.00 0.50\nminmax: 1.00 0.75\ncenter: 0.50 0.25"
     }
    ]
   },
   {
    "q": "Подсчитайте работу GridSearchCV. Выпишите все сочетания сетки и общее число обучений: каждое сочетание учится cv раз, и ещё один раз лучшая модель учится на всех обучающих данных.\n\nВходные данные:\nПервая строка — целые cv (от 2 до 20) и p (число параметров, от 1 до 4) через пробел.\nДалее p строк вида «depth=2,4,8»: имя параметра и его значения через запятую, без пробелов.\n\nВыходные данные:\nСочетания по одному в строке: «depth=2 leaf=1». Параметры стоят в порядке ввода, быстрее всего меняется последний параметр.\nПоследняя строка — «Обучений: 21».",
    "lang": "python",
    "starter": "",
    "solution": "from itertools import product\n\ncv, p = map(int, input().split())\nnames, values = [], []\nfor _ in range(p):\n    name, text = input().split(\"=\")\n    names.append(name)\n    values.append(text.split(\",\"))\ncombos = list(product(*values))\nfor combo in combos:\n    print(*[f\"{n}={v}\" for n, v in zip(names, combo)])\nprint(\"Обучений:\", len(combos) * cv + 1)",
    "method": "Функция product перебирает все сочетания, последний список меняется быстрее. Число обучений — произведение длин списков на cv плюс финальное обучение. Прикиньте его до запуска: иногда это минуты, иногда сутки.",
    "tests": [
     {
      "input": "5 2\ndepth=2,4\nleaf=1,5",
      "expected": "depth=2 leaf=1\ndepth=2 leaf=5\ndepth=4 leaf=1\ndepth=4 leaf=5\nОбучений: 21"
     },
     {
      "input": "3 1\nk=1,3,5",
      "expected": "k=1\nk=3\nk=5\nОбучений: 10"
     },
     {
      "input": "10 3\na=1\nb=x,y\nc=0",
      "expected": "a=1 b=x c=0\na=1 b=y c=0\nОбучений: 21"
     }
    ]
   },
   {
    "q": "Подберите число соседей так, как это делает GridSearchCV. Объект с индексом i (с нуля) попадает в часть i % cv. По очереди каждая часть служит проверкой, остальные — обучением. Ответ для числа — самый частый класс среди k ближайших обучающих чисел; качество части — доля верных ответов.\n\nВходные данные:\nПервая строка — целое cv (от 2 до 10) и через пробел проверяемые k (от 1 до 10 разных нечётных чисел).\nВторая строка — n целых чисел: признак (от cv до 100 чисел, от -1000 до 1000).\nТретья строка — n классов: 0 или 1. Обучающих объектов всегда не меньше k, одинаковых расстояний на границе выбора соседей нет.\n\nВыходные данные:\nДля каждого k строка «k=1: 0.667» — среднее качество по частям, три знака.\nПоследняя строка — «Лучшее k: 3». При равенстве берите k, которое стоит раньше.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\ncv, *ks = map(int, input().split())\nx = np.array(input().split(), dtype=int)\ny = np.array(input().split(), dtype=int)\nfold = np.arange(len(x)) % cv\n\ndef quality(k):\n    scores = []\n    for f in range(cv):\n        tx, ty = x[fold != f], y[fold != f]\n        ok = 0\n        for value, real in zip(x[fold == f], y[fold == f]):\n            near = np.argsort(np.abs(tx - value), kind=\"stable\")[:k]\n            ok += int(ty[near].sum() * 2 > k) == real\n        scores.append(ok / (fold == f).sum())\n    return float(np.mean(scores))\n\nresult = [round(quality(k), 9) for k in ks]\nfor k, r in zip(ks, result):\n    print(f\"k={k}: {r:.3f}\")\nprint(\"Лучшее k:\", ks[result.index(max(result))])",
    "method": "Для классов 0 и 1 голосование сводится к сумме: единиц больше половины — ответ 1. Среднее берём по частям, как в cross_val_score. Округление до девяти знаков нужно, чтобы равные результаты не различались из-за крошечных погрешностей.",
    "tests": [
     {
      "input": "3 1 3\n1 2 4 20 23 24 27 35 40\n0 0 0 1 0 1 1 1 1",
      "expected": "k=1: 0.667\nk=3: 0.889\nЛучшее k: 3"
     },
     {
      "input": "2 1 3\n0 1 3 7 12 20 33 50\n0 1 0 0 1 1 0 1",
      "expected": "k=1: 0.250\nk=3: 0.250\nЛучшее k: 1"
     },
     {
      "input": "4 3 1\n5 1 9 2\n1 0 1 0",
      "expected": "k=3: 0.000\nk=1: 0.750\nЛучшее k: 1"
     }
    ]
   },
   {
    "q": "Разберите таблицу, похожую на cv_results_. Для каждой модели посчитайте среднее и стандартное отклонение оценок (делите на число частей, ddof=0). Затем выберите модель по осторожному правилу: среди моделей, чьё среднее не меньше лучшего среднего минус отклонение лучшей модели, возьмите самую простую, то есть ту, что стоит в таблице раньше.\n\nВходные данные:\nТаблица CSV. Заголовок: «модель,часть1,часть2,…» (от 2 до 10 частей). Далее от 1 до 20 строк, от простой модели к сложной; оценки от 0 до 1. Лучшее среднее у одной модели.\n\nВыходные данные:\nДля каждой модели строка «лес: 0.900 ± 0.050», три знака после точки.\nЗатем строки «Лучшая: лес» и «Выбор: дерево».",
    "lang": "python",
    "starter": "import sys\nimport pandas as pd\n\ndf = pd.read_csv(sys.stdin, index_col=\"модель\")",
    "solution": "import sys\nimport pandas as pd\n\ndf = pd.read_csv(sys.stdin, index_col=\"модель\")\nmean = df.mean(axis=1)\nstd = df.std(axis=1, ddof=0)\nfor name in df.index:\n    print(f\"{name}: {mean[name]:.3f} ± {std[name]:.3f}\")\nbest = mean.idxmax()\nborder = mean[best] - std[best]\nprint(\"Лучшая:\", best)\nprint(\"Выбор:\", mean[mean >= border].index[0])",
    "method": "В pandas std по умолчанию делит на n − 1, поэтому указываем ddof=0, как у NumPy. Если простая модель отстаёт меньше чем на разброс, разница может быть случайной, а простую модель легче объяснить и поддерживать.",
    "tests": [
     {
      "input": "модель,ч1,ч2\nпрямая,0.70,0.70\nдерево,0.88,0.86\nлес,0.95,0.85",
      "expected": "прямая: 0.700 ± 0.000\nдерево: 0.870 ± 0.010\nлес: 0.900 ± 0.050\nЛучшая: лес\nВыбор: дерево"
     },
     {
      "input": "модель,ч1,ч2,ч3,ч4\nA,0.5,0.5,0.7,0.7\nB,0.9,0.9,0.8,0.8",
      "expected": "A: 0.600 ± 0.100\nB: 0.850 ± 0.050\nЛучшая: B\nВыбор: B"
     },
     {
      "input": "модель,ч1,ч2\nk1,0.9,0.7\nk5,0.6,0.5",
      "expected": "k1: 0.800 ± 0.100\nk5: 0.550 ± 0.050\nЛучшая: k1\nВыбор: k1"
     }
    ]
   },
   {
    "q": "Допишите программу на Scikit-learn. Имена классов уже импортированы, данные X_train и y_train готовы.\n\nЧто нужно написать:\nКонвейер pipe через класс Pipeline из двух шагов: шаг с именем scale — StandardScaler, шаг с именем model — KNeighborsClassifier.\nСетку grid: для числа соседей n_neighbors шага model проверить значения 3, 5 и 7.\nПоиск search — GridSearchCV для pipe и grid с пятью частями, затем обучение поиска на X_train и y_train.",
    "lang": "text",
    "starter": "pipe = \ngrid = \nsearch =",
    "solution": "pipe = Pipeline([\n    (\"scale\", StandardScaler()),\n    (\"model\", KNeighborsClassifier()),\n])\ngrid = {\"model__n_neighbors\": [3, 5, 7]}\nsearch = GridSearchCV(pipe, grid, cv=5)\nsearch.fit(X_train, y_train)",
    "method": "Имя параметра в сетке строится как имя шага, два подчёркивания и имя настройки. Масштабирование внутри конвейера обучается заново для каждого разбиения, поэтому проверочная часть не подсматривается.",
    "tests": [
     {
      "check": "/pipe=Pipeline\\((steps=)?[\\[(][\\[(][\"']scale[\"'],StandardScaler\\(\\)[\\])],[\\[(][\"']model[\"'],KNeighborsClassifier\\([^()]*\\)[\\])],?[\\])],?\\)/.test(lines.map((l) => l.replace(/#.*/, \"\")).join(\"\").replace(/\\s/g, \"\"))",
      "label": "Конвейер из двух шагов с нужными именами"
     },
     {
      "check": "/grid=(\\{[\"']model__n_neighbors[\"']:([\\[(]3,5,7,?[\\])]|(list\\()?range\\(3,8,2\\)\\)?),?\\}|dict\\(model__n_neighbors=[\\[(]3,5,7,?[\\])]\\))/.test(lines.map((l) => l.replace(/#.*/, \"\")).join(\"\").replace(/\\s/g, \"\"))",
      "label": "Сетка по числу соседей"
     },
     {
      "check": "((s) => /search=GridSearchCV\\((estimator=)?pipe,(param_grid=)?grid,([^()]*,)?cv=5[,)]/.test(s) && /(search|cv=5,?\\)|cv=5,[^()]*\\))\\.fit\\((X=)?X_train,(y=)?y_train,?\\)/.test(s))(lines.map((l) => l.replace(/#.*/, \"\")).join(\"\").replace(/\\s/g, \"\"))",
      "label": "Поиск с пятью частями обучен"
     }
    ]
   },
   {
    "q": "Проведите случайный поиск силы регуляризации. Случайное число u от 0 до 1 превращается в значение по логарифмической шкале: alpha = low · (high / low) ** u. Для каждой попытки уже известна оценка качества.\n\nВходные данные:\nПервая строка — дробные low и high (0 < low < high).\nВторая строка — от 1 до 50 дробных чисел u от 0 до 1 через пробел.\nТретья строка — столько же оценок качества, дробные числа от 0 до 1.\n\nВыходные данные:\nДля каждой попытки строка «1: alpha=0.0100, качество 0.90». У alpha четыре знака после точки, у качества два.\nПоследняя строка — «Лучшая: alpha=0.0100» (при равенстве — более ранняя).",
    "lang": "python",
    "starter": "",
    "solution": "low, high = map(float, input().split())\nus = list(map(float, input().split()))\nscores = list(map(float, input().split()))\nalphas = [low * (high / low) ** u for u in us]\nfor i, (a, s) in enumerate(zip(alphas, scores), 1):\n    print(f\"{i}: alpha={a:.4f}, качество {s:.2f}\")\nbest = scores.index(max(scores))\nprint(f\"Лучшая: alpha={alphas[best]:.4f}\")",
    "method": "При u = 0 получаем low, при u = 1 — high, а u = 0.5 попадает в середину по порядкам, а не по величине. Равномерный выбор от 0.001 до 100 почти никогда не дал бы чисел меньше единицы.",
    "tests": [
     {
      "input": "0.001 10\n0 0.5 1 0.25\n0.80 0.95 0.70 0.90",
      "expected": "1: alpha=0.0010, качество 0.80\n2: alpha=0.1000, качество 0.95\n3: alpha=10.0000, качество 0.70\n4: alpha=0.0100, качество 0.90\nЛучшая: alpha=0.1000"
     },
     {
      "input": "1 100\n0.5 0\n0.6 0.6",
      "expected": "1: alpha=10.0000, качество 0.60\n2: alpha=1.0000, качество 0.60\nЛучшая: alpha=10.0000"
     },
     {
      "input": "2 8\n1\n0.5",
      "expected": "1: alpha=8.0000, качество 0.50\nЛучшая: alpha=8.0000"
     }
    ]
   },
   {
    "q": "Загрузите сохранённый конвейер из JSON и проверьте его паспорт. Сначала сравните версии, затем наличие признаков. Если всё в порядке, сделайте прогноз: каждый признак стандартизируйте (вычесть mean, разделить на scale), умножьте на вес, сложите и прибавьте bias.\n\nВходные данные:\nПервая строка — версия библиотеки на сервере, например 1.10.0.\nВторая строка — JSON модели с ключами version (строка), features (список имён), mean, scale, weights (списки чисел той же длины, scale не ноль) и bias (число).\nТретья строка — JSON объекта: словарь «признак: число». Порядок ключей любой, могут быть лишние ключи.\n\nВыходные данные:\nЕсли версия отличается, первая строка — «Внимание: модель сохранена версией 1.9.0», и работа продолжается.\nЕсли признаков не хватает — «Нет признаков: a, b» (в порядке модели) и больше ничего.\nИначе «Прогноз: 2.50», два знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nversion = input()\nmodel = json.loads(input())\nrow = json.loads(input())\nif model[\"version\"] != version:\n    print(\"Внимание: модель сохранена версией\", model[\"version\"])\nmissing = [f for f in model[\"features\"] if f not in row]\nif missing:\n    print(\"Нет признаков:\", \", \".join(missing))\nelse:\n    total = model[\"bias\"]\n    for f, m, s, w in zip(model[\"features\"], model[\"mean\"], model[\"scale\"], model[\"weights\"]):\n        total += (row[f] - m) / s * w\n    print(f\"Прогноз: {total:.2f}\")",
    "method": "Порядок признаков задаёт модель, а не объект: если сложить значения в порядке словаря, вес возраста достанется доходу. Средние и отклонения хранятся вместе с весами, поэтому сохраняют весь конвейер.",
    "tests": [
     {
      "input": "1.10.0\n{\"version\": \"1.10.0\", \"features\": [\"age\", \"income\"], \"mean\": [30, 100], \"scale\": [10, 50], \"weights\": [2, 1], \"bias\": 0.5}\n{\"income\": 50, \"age\": 45, \"city\": 3}",
      "expected": "Прогноз: 2.50"
     },
     {
      "input": "1.10.0\n{\"version\": \"1.9.0\", \"features\": [\"x\"], \"mean\": [0], \"scale\": [1], \"weights\": [3], \"bias\": 1}\n{\"x\": 2}",
      "expected": "Внимание: модель сохранена версией 1.9.0\nПрогноз: 7.00"
     },
     {
      "input": "1.10.0\n{\"version\": \"1.8.2\", \"features\": [\"a\", \"b\", \"c\"], \"mean\": [0, 0, 0], \"scale\": [1, 1, 1], \"weights\": [1, 1, 1], \"bias\": 0}\n{\"b\": 1}",
      "expected": "Внимание: модель сохранена версией 1.8.2\nНет признаков: a, c"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что общего у всех estimators в Scikit-learn?",
    "o": [
     "Они всегда рисуют график",
     "Они работают только с числом классов два",
     "Они обучаются методом fit",
     "Они сохраняются на диск автоматически"
    ],
    "a": 2,
    "e": "Метод fit есть и у моделей, и у преобразований, и у кластеризации."
   },
   {
    "q": "Что означает подчёркивание в конце имени, например mean_?",
    "o": [
     "Значение найдено во время обучения",
     "Атрибут устарел и скоро исчезнет",
     "Значение обязательно задаёт пользователь",
     "Атрибут доступен только внутри класса"
    ],
    "a": 0,
    "e": "Гиперпараметры пишут без подчёркивания, а результаты обучения — с ним."
   },
   {
    "q": "Как правильно масштабировать тестовые данные?",
    "o": [
     "scaler.fit_transform(X_test) с новым обучением",
     "scaler.transform(X_test) после fit на обучающих",
     "scaler.fit(X_test) перед обучением модели",
     "scaler.predict(X_test) после обучения модели"
    ],
    "a": 1,
    "e": "Средние и отклонения берутся из обучающей части, иначе информация о тесте утечёт."
   },
   {
    "q": "Зачем объединять подготовку и модель в Pipeline?",
    "o": [
     "Чтобы модель могла обходиться без обучающих данных",
     "Чтобы увеличить число признаков в два раза",
     "Чтобы подготовка обучалась внутри каждого разбиения",
     "Чтобы тестовая часть участвовала в обучении"
    ],
    "a": 2,
    "e": "Конвейер заново обучает все шаги на обучающих частях, и проверочная часть остаётся честной."
   },
   {
    "q": "Как в сетке указать max_depth для шага с именем tree?",
    "o": [
     "tree.max_depth",
     "tree_max_depth",
     "tree__max_depth",
     "max_depth[tree]"
    ],
    "a": 2,
    "e": "Имя шага и имя настройки соединяют два подчёркивания."
   },
   {
    "q": "В сетке 3 значения одного параметра и 4 другого, cv=5. Сколько обучений сделает GridSearchCV с настройками по умолчанию?",
    "o": [
     "12",
     "35",
     "61",
     "60"
    ],
    "a": 2,
    "e": "3 · 4 · 5 = 60, и ещё одно финальное обучение лучшего варианта на всей обучающей части."
   },
   {
    "q": "Чем удобен RandomizedSearchCV, когда настроек много?",
    "o": [
     "Он всегда находит лучшее сочетание",
     "Число попыток задаёте вы сами",
     "Он не использует кросс-валидацию",
     "Он выбирает настройки по тестовой части"
    ],
    "a": 1,
    "e": "Параметр n_iter ограничивает работу, а сетка росла бы умножением."
   },
   {
    "q": "Что показывает DummyClassifier?",
    "o": [
     "Самую точную модель из всех доступных",
     "Качество простейшего прогноза для сравнения",
     "Ошибки в коде конвейера перед запуском",
     "Число пропусков в обучающей таблице"
    ],
    "a": 1,
    "e": "Если обученная модель едва обгоняет прогноз «самый частый класс», пользы от неё мало."
   },
   {
    "q": "Почему нельзя загружать чужой файл model.joblib?",
    "o": [
     "Файл откроется только на компьютере автора",
     "Модель после загрузки забудет все веса",
     "Формат joblib хранит только текст",
     "При загрузке может выполниться вредоносный код"
    ],
    "a": 3,
    "e": "Внутри joblib работает pickle, а он способен выполнить произвольный код."
   },
   {
    "q": "Две модели дали 0.912 ± 0.020 и 0.915 ± 0.022. Что разумно выбрать?",
    "o": [
     "Вторую: её среднее точно лучше",
     "Более простую: разница меньше разброса",
     "Ни одну: обе хуже случайного ответа",
     "Ту, что дольше обучалась"
    ],
    "a": 1,
    "e": "Разница 0.003 намного меньше разброса между частями, она может быть случайной."
   }
  ]
 },
 {
  "id": "ai-3-1",
  "body": "## Из чего состоит нейронная сеть\n**Нейронная сеть** (neural network) — модель из множества простых одинаковых деталей, **нейронов**. Название взяли у мозга, но сходство отдалённое. На деле сеть — это формула с большим числом настраиваемых коэффициентов.\n\nОдин нейрон делает три действия:\n- умножает каждый вход на свой **вес** и складывает;\n- прибавляет **смещение** (bias);\n- пропускает сумму z через **функцию активации**.\n\n```python\nimport numpy as np\n\nx = np.array([2.0, 3.0])          # входы\nw = np.array([0.5, -1.0])         # веса\nb = 1.0                           # смещение\nz = x @ w + b\nprint(z)                          # -1.0\nprint(f\"{1 / (1 + np.exp(-z)):.3f}\")     # 0.269\n```\nУзнали? Нейрон с сигмоидой — это логистическая регрессия. Новое начинается, когда нейронов много и выходы одних становятся входами других.\n\n## Perceptrons: самый первый нейрон\n**Перцептрон** придумал Фрэнк Розенблатт в 1950-х. Активация у него — ступенька: 1, если z > 0, иначе 0. Правило обучения: ответ верный — ничего не менять; неверный — сдвинуть веса в сторону ошибки:\n```text\nошибка = y − ответ         (1, 0 или −1)\nw = w + ошибка · x\nb = b + ошибка\n```\nНаучим его логическому «И»:\n```python\nimport numpy as np\n\nX = np.array([[0, 0], [0, 1], [1, 0], [1, 1]])\ny = np.array([0, 0, 0, 1])\nw, b = np.zeros(2), 0.0\nfor epoch in range(1, 101):\n    errors = 0\n    for xi, target in zip(X, y):\n        err = target - int(xi @ w + b > 0)\n        if err != 0:\n            w, b, errors = w + err * xi, b + err, errors + 1\n    if errors == 0:\n        break\nprint(epoch, w, b)          # 6 [2. 1.] -2.0\n```\n**Эпоха** — один проход по всем обучающим данным. На шестой эпохе ошибок не стало.\n\nНо перцептрон проводит одну прямую границу. Для «исключающего ИЛИ» (XOR: единица, когда входы **разные**) такой прямой нет: точки одного класса стоят по диагонали. Сколько ни учи, ошибки останутся. Выход — несколько слоёв.\n\n## Сеть из слоёв\nНейроны собирают в **слои**. Каждый нейрон слоя получает все выходы предыдущего, поэтому такой слой называют **полносвязным**. Слои между входом и выходом — **скрытые**. Сеть, где их много, называют глубокой, отсюда Deep Learning.\n\nСлой удобно считать матрицей. Если у слоя n входов и m нейронов, веса образуют таблицу n на m, а все нейроны считаются одним умножением: `X @ W + b`. Строки X — объекты, поэтому пачка объектов обрабатывается сразу. Путь от входа к ответу называют **прямым проходом** (forward).\n\nЧисло параметров слоя: n · m весов и m смещений. Сеть 784 → 128 → 10 содержит 784·128 + 128 + 128·10 + 10 = 101 770 чисел, и все их нужно подобрать.\n\n## Activation Functions: функции активации\nЗачем они? Без активации два слоя — это `(X @ W1) @ W2`, то есть `X @ (W1 @ W2)`: снова одна матрица, одна прямая граница. Нелинейная функция между слоями позволяет **изгибать** границу.\n- **Сигмоида** 1 / (1 + e^(−z)) — от 0 до 1. Хороша на выходе, когда классов два.\n- **tanh** — похожа на неё, но от −1 до 1, с центром в нуле.\n- **ReLU** — max(0, z). Быстрая и простая, обычный выбор для скрытых слоёв.\n- **Leaky ReLU** — как ReLU, но слева маленький наклон вместо нуля. **GELU** — сглаженный вариант, популярный в языковых моделях.\n\n```python\nimport numpy as np\n\nz = np.array([-2.0, 0.0, 2.0])\nprint((1 / (1 + np.exp(-z))).round(2))     # [0.12 0.5  0.88]\nprint(np.tanh(z).round(2))                 # [-0.96  0.    0.96]\nprint(np.maximum(0, z))                    # [0. 0. 2.]\n```\nУ сигмоиды и tanh есть беда: при больших |z| они почти плоские, производная близка к нулю. В глубокой сети такие множители перемножаются, и до первых слоёв доходит почти ноль. Это **затухание градиента**. У ReLU производная справа равна 1, поэтому она его смягчает. Зато нейрон, который всегда получает отрицательный z, выдаёт ноль и перестаёт учиться — его называют «мёртвым».\n\n### Softmax и ошибка для нескольких классов\nКогда классов больше двух, последний слой выдаёт по числу на класс — **логиты**. **Softmax** превращает их в вероятности: e в степени логита делят на сумму всех таких степеней. Ошибка — **перекрёстная энтропия**: минус логарифм вероятности правильного класса.\n```python\nimport numpy as np\n\nlogits = np.array([2.0, 1.0, 0.1])\ne = np.exp(logits - logits.max())\np = e / e.sum()\nprint(p.round(3))                    # [0.659 0.242 0.099]\nprint(f\"{-np.log(p[0]):.3f}\")        # 0.417\nprint(f\"{-np.log(p[2]):.3f}\")        # 2.317\n```\nВычитание максимума не меняет ответ, но защищает от переполнения: e в степени 1000 в `float` не помещается. Чем меньше вероятность правильного класса, тем больше ошибка. Для чисел (регрессии) активацию на выходе не ставят, а ошибку берут квадратичную.\n\n> Начальная ошибка при k классах должна быть около ln(k): сеть пока гадает. Для 10 классов это 2.3. Если число совсем другое, ищите ошибку в коде.\n\n## Backpropagation: обратное распространение ошибки\nГрадиентный спуск требует знать для каждого веса, как от него зависит ошибка. **Backpropagation** находит все эти производные за один проход от конца сети к началу.\n\nВ основе лежит **правило цепочки**: если a влияет на b, а b влияет на c, то производная c по a — **произведение** производных по пути. Подача воды зависит от крана, уровень — от подачи: влияние крана на уровень — два множителя.\n\nПосчитаем для цепочки z = w · x, h = ReLU(z), p = v · h, ошибка L = (p − y)²:\n```python\nx, y, w, v = 2.0, 1.0, 1.0, 3.0\nz = w * x                       # вперёд\nh = max(0.0, z)\np = v * h\nL = (p - y) ** 2\ndp = 2 * (p - y)                # назад: dL/dp\ndv = dp * h                     # dL/dv\ndh = dp * v                     # dL/dh\ndz = dh * (1 if z > 0 else 0)   # через ReLU\ndw = dz * x                     # dL/dw\nprint(L, dp, dv, dw)            # 25.0 10.0 20.0 60.0\n```\nДвигаясь назад, каждое звено берёт уже готовую производную справа и умножает на свою. Поэтому значения прямого прохода (h, x) нужно **запомнить**: они пригодятся на пути назад.\n\n### Проверка градиента\nВ формулах легко ошибиться. Проверка простая: чуть сдвинуть вес в обе стороны и посмотреть, как изменилась ошибка. Это **численная производная**:\n```python\ndef loss(w):\n    return (3.0 * max(0.0, w * 2.0) - 1.0) ** 2\n\neps = 1e-4\nprint(round((loss(1 + eps) - loss(1 - eps)) / (2 * eps), 3))     # 60.0\n```\nСовпало с 60. Учить так сеть нельзя: для каждого веса пришлось бы считать её дважды. Но для проверки способ отличный.\n\n### Вся сеть целиком\nТеперь XOR решится. Скрытый слой — 4 нейрона с tanh, выход — сигмоида. У пары «сигмоида и перекрёстная энтропия» производная по z очень простая: p − y. У tanh производная 1 − h².\n```python\nimport numpy as np\n\nX = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)\ny = np.array([[0], [1], [1], [0]], dtype=float)\nrng = np.random.default_rng(1)\nW1, b1 = rng.normal(0, 1, (2, 4)), np.zeros(4)\nW2, b2 = rng.normal(0, 1, (4, 1)), np.zeros(1)\nlr = 0.5\nfor step in range(2001):\n    H = np.tanh(X @ W1 + b1)                  # вперёд\n    P = 1 / (1 + np.exp(-(H @ W2 + b2)))\n    if step % 1000 == 0:\n        loss = -(y * np.log(P) + (1 - y) * np.log(1 - P)).mean()\n        print(step, f\"{loss:.3f}\")\n    d2 = (P - y) / len(X)                     # назад\n    d1 = (d2 @ W2.T) * (1 - H ** 2)\n    W2 -= lr * H.T @ d2                       # шаг обучения\n    b2 -= lr * d2.sum(axis=0)\n    W1 -= lr * X.T @ d1\n    b1 -= lr * d1.sum(axis=0)\nprint(P.ravel().round(1))\n# 0 0.671\n# 1000 0.005\n# 2000 0.002\n# [0. 1. 1. 0.]\n```\n`d2` и `d1` — производные ошибки по z каждого слоя. Форма градиента всегда совпадает с формой весов, это удобная проверка.\n\nНачальные веса **случайные**. Если сделать их одинаковыми, все нейроны слоя получат одинаковые градиенты и навсегда останутся копиями друг друга. Попробуйте зерно 0 вместо 1: сеть застрянет на ошибке около 0.35. Поэтому удачное начало важно, а обучение запускают не один раз.\n\n## Optimizers: как делать шаг\n**Оптимизатор** решает, как по градиенту изменить веса.\n\nСколько данных брать на шаг? Все — точно, но медленно. Обычно берут **мини-пачку** (mini-batch) из 32–256 случайных объектов: градиент немного шумный, зато шагов много. Такой спуск называют **SGD**, стохастическим.\n\n- **SGD**: w = w − lr · g.\n- **Momentum**, импульс: копит скорость v = 0.9 · v + g и шагает по ней. Как тяжёлый шар: меньше дрожит и быстрее катится в постоянном направлении.\n- **RMSProp**: делит шаг на корень из среднего квадрата недавних градиентов, и у каждого веса появляется свой размер шага.\n- **Adam**: импульс и RMSProp вместе, плюс поправка на первые шаги. **AdamW** — Adam с правильно отделённым уменьшением весов (weight decay). Это хороший выбор для начала.\n\nСравним на вытянутой «долине» с разной крутизной по двум осям:\n```python\nimport numpy as np\n\nk = np.array([1.0, 25.0])                     # крутизна по осям\ndef train(name, lr):\n    p, v, m = np.array([10.0, 1.0]), np.zeros(2), np.zeros(2)\n    for t in range(1, 51):\n        g = k * p                             # градиент\n        if name == \"sgd\":\n            p = p - lr * g\n        elif name == \"momentum\":\n            v = 0.9 * v + g\n            p = p - lr * v\n        else:                                 # adam\n            m = 0.9 * m + 0.1 * g\n            v = 0.999 * v + 0.001 * g * g\n            p = p - lr * (m / (1 - 0.9 ** t)) / (np.sqrt(v / (1 - 0.999 ** t)) + 1e-8)\n    return (k * p * p).sum() / 2\n\nfor name, lr in ((\"sgd\", 0.03), (\"momentum\", 0.03), (\"adam\", 0.5), (\"sgd\", 0.09)):\n    print(name, lr, f\"{train(name, lr):.3g}\")\n# sgd 0.03 2.38\n# momentum 0.03 0.0897\n# adam 0.5 0.109\n# sgd 0.09 6.14e+10\n```\nПоследняя строка — слишком большая скорость: ошибка не падает, а взрывается. Скорость обучения — самая важная настройка. Для Adam часто начинают с 0.001.\n\n## Чтобы сеть не запомнила ответы\nПараметров много, и сеть легко переобучается. Помогают:\n- **ранняя остановка** — прекратить, когда ошибка на проверочной части перестала падать;\n- **dropout** — на обучении случайно обнулять часть нейронов, чтобы сеть не полагалась на один;\n- **уменьшение весов** — та же L2-регуляризация;\n- больше данных.\n\nИ не забывайте масштабировать входы: при числах вроде 50 000 сигмоида сразу «упрётся» в край. Для небольшой таблицы сначала попробуйте бустинг: он часто не хуже сети и проще.\n\n## Итоги\n- Нейрон: взвешенная сумма, смещение, активация. Слой — умножение на матрицу.\n- Один перцептрон проводит прямую границу; слои с нелинейной активацией решают и XOR.\n- В скрытых слоях ставят ReLU, на выходе — сигмоиду, softmax или ничего.\n- Backpropagation идёт от ошибки к входу и перемножает производные по правилу цепочки.\n- Веса начинают со случайных чисел; градиент проверяют численно.\n- SGD, momentum, Adam по-разному делают шаг; скорость обучения подбирают первой.",
  "tasks": [
   {
    "q": "Посчитайте четыре функции активации для каждого числа z: ступеньку (1, если z > 0, иначе 0), сигмоиду, tanh и ReLU.\n\nВходные данные:\nОдна строка — от 1 до 50 целых чисел z через пробел (от -100 до 100).\n\nВыходные данные:\nДля каждого z строка вида «2: 1 0.881 0.964 2.000»: само число, двоеточие, затем ступенька целым числом и остальные функции с тремя знаками после точки в указанном порядке.",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\nfor z in map(int, input().split()):\n    step = int(z > 0)\n    sigmoid = 1 / (1 + math.exp(-z))\n    print(f\"{z}: {step} {sigmoid:.3f} {math.tanh(z):.3f} {max(0, z):.3f}\")",
    "method": "Обратите внимание на края: у сигмоиды и tanh при z = 100 значение уже не отличить от единицы. Там функция почти плоская, и сигнал для обучения исчезает. ReLU справа не насыщается.",
    "tests": [
     {
      "input": "2 -2",
      "expected": "2: 1 0.881 0.964 2.000\n-2: 0 0.119 -0.964 0.000"
     },
     {
      "input": "0",
      "expected": "0: 0 0.500 0.000 0.000"
     },
     {
      "input": "100 1 -100",
      "expected": "100: 1 1.000 1.000 100.000\n1: 1 0.731 0.762 1.000\n-100: 0 0.000 -1.000 0.000"
     }
    ]
   },
   {
    "q": "Узнайте, какую логическую функцию считает перцептрон с двумя входами. Он отвечает 1, если w1 · x1 + w2 · x2 + b > 0, иначе 0.\n\nВходные данные:\nОдна строка — дробные числа w1, w2 и b через пробел (от -100 до 100).\n\nВыходные данные:\nПервая строка — ответы для входов 0 0, 0 1, 1 0, 1 1 в этом порядке через пробел.\nВторая строка — имя функции: «И» (0 0 0 1), «ИЛИ» (0 1 1 1), «И-НЕ» (1 1 1 0) или «другая».",
    "lang": "python",
    "starter": "",
    "solution": "w1, w2, b = map(float, input().split())\nout = [int(w1 * x1 + w2 * x2 + b > 0) for x1 in (0, 1) for x2 in (0, 1)]\nprint(*out)\nnames = {(0, 0, 0, 1): \"И\", (0, 1, 1, 1): \"ИЛИ\", (1, 1, 1, 0): \"И-НЕ\"}\nprint(names.get(tuple(out), \"другая\"))",
    "method": "Веса задают наклон прямой, а смещение сдвигает её. Меняя только b, можно превратить «ИЛИ» в «И». Набор 0 1 1 0, то есть XOR, не получится ни при каких числах.",
    "tests": [
     {
      "input": "1 1 -1.5",
      "expected": "0 0 0 1\nИ"
     },
     {
      "input": "-1 -1 1.5",
      "expected": "1 1 1 0\nИ-НЕ"
     },
     {
      "input": "1 -1 -0.5",
      "expected": "0 0 1 0\nдругая"
     }
    ]
   },
   {
    "q": "Обучите перцептрон. Начните с нулевых весов и смещения. В каждой эпохе проходите объекты по порядку: ответ равен 1, если z > 0, иначе 0. При ошибке прибавьте к весам (y − ответ) · x, а к смещению (y − ответ). Остановитесь после эпохи без ошибок. Если за 100 эпох такой не было, классы не разделились.\n\nВходные данные:\nПервая строка — целое n (от 1 до 50).\nДалее n строк: целые x1, x2 (от -100 до 100) и класс y (0 или 1).\n\nВыходные данные:\nЕсли обучение удалось: «Эпоха: 6» — номер первой эпохи без ошибок, и вторая строка «Веса: 2 1, смещение: -2».\nЕсли нет — «Не разделяется».",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ndata = [tuple(map(int, input().split())) for _ in range(n)]\nw1 = w2 = b = 0\nfor epoch in range(1, 101):\n    errors = 0\n    for x1, x2, y in data:\n        err = y - int(w1 * x1 + w2 * x2 + b > 0)\n        if err:\n            w1, w2, b = w1 + err * x1, w2 + err * x2, b + err\n            errors += 1\n    if errors == 0:\n        print(\"Эпоха:\", epoch)\n        print(f\"Веса: {w1} {w2}, смещение: {b}\")\n        break\nelse:\n    print(\"Не разделяется\")",
    "method": "Блок else у цикла for выполняется, только если не было break. Веса меняются сразу после каждого объекта, а не в конце эпохи. Второй пример — XOR: одной прямой эти точки не разделить.",
    "tests": [
     {
      "input": "4\n0 0 0\n0 1 0\n1 0 0\n1 1 1",
      "expected": "Эпоха: 6\nВеса: 2 1, смещение: -2"
     },
     {
      "input": "4\n0 0 0\n0 1 1\n1 0 1\n1 1 0",
      "expected": "Не разделяется"
     },
     {
      "input": "2\n1 0 1\n-1 0 0",
      "expected": "Эпоха: 2\nВеса: 1 0, смещение: 1"
     }
    ]
   },
   {
    "q": "Посчитайте число параметров полносвязной сети. У слоя с n входами и m нейронами n · m весов и m смещений.\n\nВходные данные:\nОдна строка — от 2 до 20 целых чисел через пробел (от 1 до 100000): размер входа, затем число нейронов в каждом слое.\n\nВыходные данные:\nДля каждого слоя строка «Слой 1: 784x128, параметров 100480».\nПоследняя строка — «Всего: 101770».",
    "lang": "python",
    "starter": "",
    "solution": "sizes = list(map(int, input().split()))\ntotal = 0\nfor i, (n, m) in enumerate(zip(sizes, sizes[1:]), 1):\n    count = n * m + m\n    total += count\n    print(f\"Слой {i}: {n}x{m}, параметров {count}\")\nprint(\"Всего:\", total)",
    "method": "Пары соседних размеров даёт zip(sizes, sizes[1:]). Слоёв на один меньше, чем чисел: вход ничего не вычисляет. Чаще всего почти все параметры сидят в первом слое.",
    "tests": [
     {
      "input": "784 128 10",
      "expected": "Слой 1: 784x128, параметров 100480\nСлой 2: 128x10, параметров 1290\nВсего: 101770"
     },
     {
      "input": "2 1",
      "expected": "Слой 1: 2x1, параметров 3\nВсего: 3"
     },
     {
      "input": "4 3 3 1",
      "expected": "Слой 1: 4x3, параметров 15\nСлой 2: 3x3, параметров 12\nСлой 3: 3x1, параметров 4\nВсего: 31"
     }
    ]
   },
   {
    "q": "Превратите логиты в вероятности функцией softmax и посчитайте перекрёстную энтропию. Логиты бывают большими, поэтому сначала вычтите из них максимум.\n\nВходные данные:\nПервая строка — от 2 до 50 дробных чисел через пробел: логиты (от -10000 до 10000).\nВторая строка — номер правильного класса, с 1. Его логит меньше максимального не больше чем на 100.\n\nВыходные данные:\nПервая строка — вероятности через пробел.\nВторая строка — «Ошибка: 0.4076». Всюду четыре знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nlogits = np.array(input().split(), dtype=float)\nright = int(input()) - 1\nz = logits - logits.max()\np = np.exp(z) / np.exp(z).sum()\nprint(\" \".join(f\"{v:.4f}\" for v in p))\nloss = np.log(np.exp(z).sum()) - z[right]\nprint(f\"Ошибка: {abs(loss):.4f}\")",
    "method": "После вычитания максимума наибольшая степень равна e⁰ = 1, и переполнения нет. Логарифм отношения расписан как разность логарифмов: так ошибка не превращается в бесконечность, даже если вероятность округлилась до нуля. Функция abs убирает минус у нуля.",
    "tests": [
     {
      "input": "1 2 3\n3",
      "expected": "0.0900 0.2447 0.6652\nОшибка: 0.4076"
     },
     {
      "input": "5000 5000\n1",
      "expected": "0.5000 0.5000\nОшибка: 0.6931"
     },
     {
      "input": "0 50\n1",
      "expected": "0.0000 1.0000\nОшибка: 50.0000"
     }
    ]
   },
   {
    "q": "Сделайте прямой проход сети с одним скрытым слоем. Скрытый слой: z = x @ W1 + b1, затем ReLU. Выход: h @ W2 + b2 без активации. Ответ — класс с наибольшим выходом.\n\nВходные данные:\nПервая строка — целые n, m, k (от 1 до 10): число входов, скрытых нейронов и классов.\nВторая строка — n дробных чисел: вход x.\nДалее n строк по m чисел — W1, строка из m чисел — b1, затем m строк по k чисел — W2, строка из k чисел — b2. Числа от -100 до 100.\n\nВыходные данные:\nТри строки: «Скрытый: 1.00 0.00» (после ReLU), «Выход: 2.00 0.00», два знака после точки, и «Класс: 1», номер с 1 (при равенстве — первый).",
    "lang": "python",
    "starter": "import numpy as np\n\ndef read(rows):\n    return np.array([input().split() for _ in range(rows)], dtype=float)\n\nn, m, k = map(int, input().split())\nx = read(1)",
    "solution": "import numpy as np\n\ndef read(rows):\n    return np.array([input().split() for _ in range(rows)], dtype=float)\n\ndef show(name, row):\n    print(f\"{name}:\", \" \".join(f\"{v:.2f}\" for v in row))\n\nn, m, k = map(int, input().split())\nx = read(1)\nW1, b1 = read(n), read(1)\nW2, b2 = read(m), read(1)\nh = np.maximum(0, x @ W1 + b1)\nout = h @ W2 + b2\nshow(\"Скрытый\", h[0])\nshow(\"Выход\", out[0])\nprint(\"Класс:\", int(out[0].argmax()) + 1)",
    "method": "Формы складываются в цепочку: (1, n) @ (n, m) даёт (1, m), затем (1, m) @ (m, k) даёт (1, k). Softmax для выбора класса не нужен: он не меняет порядок чисел.",
    "tests": [
     {
      "input": "2 2 2\n1 2\n1 -1\n0 2\n0 -4\n2 -1\n5 5\n0 1",
      "expected": "Скрытый: 1.00 0.00\nВыход: 2.00 0.00\nКласс: 1"
     },
     {
      "input": "1 3 2\n2\n1 -1 0.5\n0 0 0\n1 0\n9 9\n0 3\n0 0",
      "expected": "Скрытый: 2.00 0.00 1.00\nВыход: 2.00 3.00\nКласс: 2"
     },
     {
      "input": "2 1 3\n0 0\n1\n1\n-1\n4 4 4\n-3 -1 -2",
      "expected": "Скрытый: 0.00\nВыход: -3.00 -1.00 -2.00\nКласс: 2"
     }
    ]
   },
   {
    "q": "Выполните один шаг обучения нейрона с сигмоидой. Вероятность p = сигмоида(w · x + b). Производная перекрёстной энтропии по z равна p − y, по весу — (p − y) · x, по смещению — (p − y). Шаг: параметр минус lr, умноженное на производную.\n\nВходные данные:\nПервая строка — входы x, от 1 до 10 дробных чисел.\nВторая строка — веса w, столько же чисел.\nТретья строка — b, правильный ответ y (0 или 1) и скорость lr через пробел.\n\nВыходные данные:\nЧетыре строки с четырьмя знаками после точки: «Было: 0.5000» — вероятность до шага, «Веса: 0.2500 0.5000», «Смещение: 0.2500», «Стало: 0.8176» — вероятность после шага.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\ndef predict(x, w, b):\n    return 1 / (1 + np.exp(-(x @ w + b)))\n\nx = np.array(input().split(), dtype=float)\nw = np.array(input().split(), dtype=float)\nb, y, lr = map(float, input().split())\np = predict(x, w, b)\nw = w - lr * (p - y) * x\nb = b - lr * (p - y)\nprint(f\"Было: {p:.4f}\")\nprint(\"Веса:\", \" \".join(f\"{v:.4f}\" for v in w))\nprint(f\"Смещение: {b:.4f}\")\nprint(f\"Стало: {predict(x, w, b):.4f}\")",
    "method": "Оба обновления используют одну и ту же старую вероятность p: пересчитывать её между весами и смещением нельзя. После шага вероятность сдвинулась к правильному ответу.",
    "tests": [
     {
      "input": "1 2\n0 0\n0 1 0.5",
      "expected": "Было: 0.5000\nВеса: 0.2500 0.5000\nСмещение: 0.2500\nСтало: 0.8176"
     },
     {
      "input": "3\n0\n0 0 0.1",
      "expected": "Было: 0.5000\nВеса: -0.1500\nСмещение: -0.0500\nСтало: 0.3775"
     },
     {
      "input": "1 -1\n2 2\n0 1 1",
      "expected": "Было: 0.5000\nВеса: 2.5000 1.5000\nСмещение: 0.5000\nСтало: 0.8176"
     }
    ]
   },
   {
    "q": "Найдите все градиенты маленькой сети обратным проходом. Вход один, скрытых нейронов несколько: z = w · x + b, h = ReLU(z). Ответ p — сумма v · h по нейронам плюс c. Ошибка L = (p − y)². Производную ReLU при z ≤ 0 считайте равной 0.\n\nВходные данные:\nПервая строка — дробные x, y, c через пробел.\nВторая строка — число нейронов (от 1 до 20).\nДалее для каждого нейрона строка с числами w, b, v. Все числа от -100 до 100.\n\nВыходные данные:\nПервая строка — «L = 25.00».\nДля каждого нейрона строка с производными L по w, b и v: «60.00 30.00 20.00».\nПоследняя строка — производная по c: «c: 10.00». Два знака после точки, ноль без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "def show(v):\n    return f\"{v + 0.0:.2f}\"\n\nx, y, c = map(float, input().split())\nneurons = [tuple(map(float, input().split())) for _ in range(int(input()))]\nhidden = [max(0.0, w * x + b) for w, b, v in neurons]\np = sum(v * h for (w, b, v), h in zip(neurons, hidden)) + c\ndp = 2 * (p - y)\nprint(f\"L = {(p - y) ** 2:.2f}\")\nfor (w, b, v), h in zip(neurons, hidden):\n    dz = dp * v if h > 0 else 0.0\n    print(show(dz * x), show(dz), show(dp * h))\nprint(\"c:\", show(dp))",
    "method": "Сначала полный прямой проход, затем назад: dp общая для всех нейронов. Неактивный нейрон (h = 0) не получает градиента ни по одному из своих чисел. Прибавка 0.0 превращает минус ноль в обычный ноль.",
    "tests": [
     {
      "input": "2 1 0\n2\n1 0 3\n-1 0 5",
      "expected": "L = 25.00\n60.00 30.00 20.00\n0.00 0.00 0.00\nc: 10.00"
     },
     {
      "input": "1 0 -1\n2\n0.5 0.5 2\n2 -1 -1",
      "expected": "L = 0.00\n0.00 0.00 0.00\n0.00 0.00 0.00\nc: 0.00"
     },
     {
      "input": "-1 4 0\n2\n-2 1 1\n-1 0 0.5",
      "expected": "L = 0.25\n1.00 -1.00 -3.00\n0.50 -0.50 -1.00\nc: -1.00"
     }
    ]
   },
   {
    "q": "Проверьте чужие формулы градиента. Модель p = w · x + b, ошибка — средний квадрат (p − y). Посчитайте численные производные по w и b: (L(w + e) − L(w − e)) / (2 · e), e = 0.0001. Сравните с присланными числами: расхождение больше 0.01 означает ошибку.\n\nВходные данные:\nПервая строка — целые x через пробел (от 1 до 50 чисел, от -100 до 100), вторая — столько же целых y.\nТретья строка — целые w и b (от -100 до 100).\nЧетвёртая строка — присланные производные по w и по b, дробные числа.\n\nВыходные данные:\nДве строки: «w: -10.000 верно» и «b: -6.000 ошибка»: численная производная с тремя знаками после точки (ноль без минуса) и вывод.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nx = np.array(input().split(), dtype=float)\ny = np.array(input().split(), dtype=float)\nw, b = map(float, input().split())\ngiven = list(map(float, input().split()))\n\ndef loss(w, b):\n    return float(((w * x + b - y) ** 2).mean())\n\ne = 1e-4\nnumeric = [(loss(w + e, b) - loss(w - e, b)) / (2 * e),\n           (loss(w, b + e) - loss(w, b - e)) / (2 * e)]\nfor name, n, g in zip(\"wb\", numeric, given):\n    verdict = \"верно\" if abs(n - g) <= 0.01 else \"ошибка\"\n    print(f\"{name}: {round(n, 3) + 0.0:.3f} {verdict}\")",
    "method": "Сдвигаем по одному параметру, остальные не трогаем. Сдвиг в обе стороны точнее, чем в одну. В третьем примере автор формулы забыл множитель 2 — частая ошибка при квадрате.",
    "tests": [
     {
      "input": "1 2\n2 4\n0 0\n-10 -12",
      "expected": "w: -10.000 верно\nb: -6.000 ошибка"
     },
     {
      "input": "1 2\n1 2\n1 0\n0 0",
      "expected": "w: 0.000 верно\nb: 0.000 верно"
     },
     {
      "input": "3\n0\n1 1\n12 8",
      "expected": "w: 24.000 ошибка\nb: 8.000 верно"
     }
    ]
   },
   {
    "q": "Сравните оптимизаторы на простой функции L = (p − t)², её производная g = 2 · (p − t).\nsgd: p = p − lr · g.\nmomentum: v = 0.9 · v + g, p = p − lr · v.\nadam на шаге i (с 1): m = 0.9 · m + 0.1 · g; s = 0.999 · s + 0.001 · g²; M = m / (1 − 0.9 ** i); S = s / (1 − 0.999 ** i); p = p − lr · M / (корень из S + 1e-8).\nСначала v, m и s равны нулю.\n\nВходные данные:\nПервая строка — имя: sgd, momentum или adam.\nВторая строка — начальное p, цель t, скорость lr (дробные числа) и число шагов (целое от 1 до 50).\n\nВыходные данные:\nЗначение p после каждого шага, по одному в строке, четыре знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "name = input()\np, t, lr, steps = input().split()\np, t, lr = float(p), float(t), float(lr)\nv = m = s = 0.0\nfor i in range(1, int(steps) + 1):\n    g = 2 * (p - t)\n    if name == \"sgd\":\n        p -= lr * g\n    elif name == \"momentum\":\n        v = 0.9 * v + g\n        p -= lr * v\n    else:\n        m = 0.9 * m + 0.1 * g\n        s = 0.999 * s + 0.001 * g * g\n        p -= lr * (m / (1 - 0.9 ** i)) / ((s / (1 - 0.999 ** i)) ** 0.5 + 1e-8)\n    print(f\"{p:.4f}\")",
    "method": "SGD замедляется у цели, импульс разгоняется и может её проскочить. Первый шаг Adam всегда почти равен lr, какой бы большой ни была производная: она делится на саму себя.",
    "tests": [
     {
      "input": "sgd\n0 5 0.1 3",
      "expected": "1.0000\n1.8000\n2.4400"
     },
     {
      "input": "momentum\n0 5 0.1 3",
      "expected": "1.0000\n2.7000\n4.6900"
     },
     {
      "input": "adam\n0 5 0.5 2",
      "expected": "0.5000\n0.9979"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что вычисляет один нейрон?",
    "o": [
     "Среднее арифметическое всех своих входов",
     "Активацию от взвешенной суммы со смещением",
     "Расстояние от входа до ближайшего центра",
     "Самое частое значение среди входов"
    ],
    "a": 1,
    "e": "Входы умножаются на веса, складываются, прибавляется смещение, и сумма проходит через активацию."
   },
   {
    "q": "Почему один перцептрон не может выучить XOR?",
    "o": [
     "В данных слишком мало объектов",
     "Классы нельзя разделить одной прямой",
     "Ступенька возвращает только целые числа",
     "У XOR больше двух входов"
    ],
    "a": 1,
    "e": "Точки одного класса стоят по диагонали, любая прямая ошибётся хотя бы раз."
   },
   {
    "q": "Что будет с многослойной сетью без функций активации?",
    "o": [
     "Она станет обучаться вдвое точнее",
     "Она сведётся к одному линейному слою",
     "Её веса всегда останутся нулевыми",
     "Она сможет решить только задачу XOR"
    ],
    "a": 1,
    "e": "Произведение матриц — снова одна матрица, поэтому глубина ничего не даст."
   },
   {
    "q": "Сколько параметров у полносвязного слоя с 10 входами и 5 нейронами?",
    "o": [
     "55",
     "50",
     "15",
     "60"
    ],
    "a": 0,
    "e": "10 · 5 = 50 весов и 5 смещений."
   },
   {
    "q": "Какой выход подходит для выбора одного класса из десяти?",
    "o": [
     "Одна ступенька",
     "ReLU с одним нейроном",
     "Один tanh без смещения",
     "Softmax из десяти чисел"
    ],
    "a": 3,
    "e": "Softmax превращает десять логитов в вероятности с суммой 1."
   },
   {
    "q": "В каком порядке backpropagation считает производные?",
    "o": [
     "От ошибки назад, к первому слою",
     "От первого слоя вперёд, к ошибке",
     "В случайном порядке для каждой пачки",
     "Только для последнего слоя сети"
    ],
    "a": 0,
    "e": "Каждое звено берёт готовую производную справа и умножает на свою."
   },
   {
    "q": "Почему начальные веса не делают одинаковыми?",
    "o": [
     "Сеть займёт в памяти намного больше места",
     "Функция softmax перестанет складываться в 1",
     "Нейроны слоя останутся копиями друг друга",
     "Одинаковые веса запрещены в NumPy"
    ],
    "a": 2,
    "e": "Одинаковые веса получают одинаковые градиенты и меняются одинаково."
   },
   {
    "q": "Что такое затухание градиента?",
    "o": [
     "Ошибка на обучении быстро падает до нуля",
     "До первых слоёв доходит почти нулевая производная",
     "Скорость обучения уменьшается по расписанию",
     "Веса последнего слоя становятся огромными"
    ],
    "a": 1,
    "e": "Маленькие производные перемножаются по слоям, и начало сети почти не учится."
   },
   {
    "q": "Ошибка на каждом шаге растёт и становится огромной. Что проверить первым?",
    "o": [
     "Не мало ли нейронов в слое",
     "Не слишком ли много классов",
     "Не велика ли скорость обучения",
     "Не включена ли ранняя остановка"
    ],
    "a": 2,
    "e": "При слишком большом шаге спуск перепрыгивает минимум всё дальше."
   },
   {
    "q": "Чем Adam отличается от обычного SGD?",
    "o": [
     "Копит импульс и подбирает шаг для каждого веса",
     "Не использует градиенты и скорость обучения",
     "Работает только с сетями из одного слоя",
     "Обучается сразу на всех данных без пачек"
    ],
    "a": 0,
    "e": "Adam соединяет идею импульса с делением на средний размер недавних градиентов."
   }
  ]
 },
 {
  "id": "ai-3-2",
  "body": "## Картинка — это массив\nДля программы картинка — таблица чисел. Чёрно-белая имеет форму (высота, ширина), каждое число — яркость от 0 до 255. У цветной три таких слоя: красный, зелёный и синий. Их называют **каналами**.\n\nПеред обучением яркость делят на 255, чтобы числа стали от 0 до 1. Часто ещё вычитают среднее и делят на отклонение, посчитанные по обучающим картинкам.\n```python\nimport numpy as np\n\ngray = np.array([[0, 51], [102, 255]])\nprint(gray / 255)\n# [[0.  0.2]\n#  [0.4 1. ]]\ncolor = np.zeros((32, 48, 3))\nprint(color.shape, color.size)       # (32, 48, 3) 4608\n```\n> Порядок осей бывает разным: «высота, ширина, каналы» у картинок в NumPy и TensorFlow, «каналы, высота, ширина» в PyTorch. Ошибка с порядком — самая частая в начале.\n\n## CNN: зачем нужна особая сеть\nМожно вытянуть картинку в строку и подать в полносвязную сеть. Но есть две проблемы:\n- **Слишком много весов.** Картинка 224 на 224 с тремя каналами — 150 528 чисел. Слой из 1000 нейронов потребует больше 150 миллионов весов.\n- **Место важнее смысла.** Сеть, выучившая кота слева, не узнает его справа: там другие входы и другие веса.\n\n**Свёрточная сеть** (Convolutional Neural Network, CNN) решает обе. Она смотрит на картинку через маленькое окошко и двигает его повсюду с **одними и теми же** весами. Найденный признак узнаётся в любом месте, а весов нужно совсем немного.\n\n## Свёртка\nОкошко с весами называют **ядром** или **фильтром** (kernel, filter). Ядро прикладывают к участку картинки, числа перемножают по местам и складывают. Получается одно число. Затем ядро сдвигают и повторяют. Таблица результатов — **карта признаков**: большие числа там, где участок похож на рисунок ядра.\n\nВозьмём картинку: слева темно, справа светло. Ядро «минус слева, плюс справа» найдёт вертикальную границу:\n```python\nimport numpy as np\n\ndef conv(img, kernel):\n    k = len(kernel)\n    h, w = img.shape[0] - k + 1, img.shape[1] - k + 1\n    out = np.zeros((h, w))\n    for i in range(h):\n        for j in range(w):\n            out[i, j] = (img[i:i + k, j:j + k] * kernel).sum()\n    return out\n\nimg = np.array([[0, 0, 0, 9, 9, 9]] * 4)\nkernel = np.array([[-1, 0, 1],\n                   [-1, 0, 1],\n                   [-1, 0, 1]])\nprint(conv(img, kernel))\n# [[ 0. 27. 27.  0.]\n#  [ 0. 27. 27.  0.]]\n```\nНа ровных участках плюсы и минусы сократились, на границе вышло 27. Раньше такие ядра придумывали люди. В CNN числа ядра — это **веса**, их находит обучение.\n\nСтрого говоря, в математике при свёртке ядро ещё переворачивают. Библиотеки нейросетей этого не делают: веса всё равно подбираются.\n\n### Отступ и шаг\nБез дополнительных мер картинка после свёртки уменьшается, а крайние пиксели участвуют реже. **Отступ** (padding) p добавляет вокруг p рядов нулей. **Шаг** (stride) s говорит, на сколько клеток сдвигать ядро: шаг 2 уменьшает карту примерно вдвое. Размер выхода:\n```text\nвыход = (вход + 2·p − k) // s + 1\n```\nОтступ делает функция `np.pad`:\n```python\nimport numpy as np\n\nprint(np.pad(np.array([[5, 7]]), 1))\n# [[0 0 0 0]\n#  [0 5 7 0]\n#  [0 0 0 0]]\nfor p, s in ((0, 1), (1, 1), (1, 2)):\n    print((28 + 2 * p - 3) // s + 1)\n# 26\n# 28\n# 14\n```\nЯдро 3 с отступом 1 и шагом 1 сохраняет размер, поэтому такое сочетание встречается чаще всего.\n\n### Много каналов и много фильтров\nЕсли у входа C каналов, у ядра тоже C слоёв: каждый умножается на свой канал, и всё складывается в **одно** число. Один фильтр даёт одну карту. Чтобы искать много признаков, берут много фильтров: F фильтров — F карт, то есть F каналов на выходе.\n\nПараметров в слое: (k · k · C + 1) · F, единица — смещение фильтра. Для 32 фильтров 3 на 3 и цветной картинки — (27 + 1) · 32 = 896. Размер картинки в формулу не входит!\n\nПосле свёртки, как обычно, ставят ReLU.\n\n## Пулинг\n**Пулинг** (pooling) уменьшает карту: делит её на квадраты и от каждого оставляет одно число. **Max pooling** берёт максимум: «признак где-то здесь есть». **Average pooling** берёт среднее. Весов у пулинга нет.\n```python\nimport numpy as np\n\nm = np.array([[1, 3, 2, 4],\n              [5, 6, 1, 0],\n              [7, 2, 9, 8],\n              [0, 1, 3, 5]])\nblocks = m.reshape(2, 2, 2, 2)\nprint(blocks.max(axis=(1, 3)))\n# [[6 4]\n#  [7 9]]\nprint(blocks.mean(axis=(1, 3)))\n# [[3.75 1.75]\n#  [2.5  6.25]]\n```\nФорма (2, 2, 2, 2) читается так: два ряда блоков, две строки в блоке, два столбца блоков, два столбца в блоке. Максимум берём по осям внутри блока.\n\nЧто это даёт: меньше вычислений, небольшой сдвиг картинки почти не меняет ответ, и следующие ядра видят больший участок. **Глобальный пулинг** оставляет одно число от всей карты, им часто заканчивают сеть.\n\n## Как устроена вся сеть\nОбычная схема: несколько раз «свёртка, ReLU, пулинг», затем полносвязный слой и softmax. Высота и ширина уменьшаются, число каналов растёт:\n```text\nвход            28x28x1\nсвёртка 8, 3x3  28x28x8     80 параметров\nпулинг 2        14x14x8     0\nсвёртка 16, 3x3 14x14x16    1168\nпулинг 2        7x7x16      0\nвытянуть        784         0\nполносвязный    10          7850\n```\nУчасток исходной картинки, который влияет на одно число карты, — **поле зрения** (receptive field). У первой свёртки 3 на 3 оно равно 3, у второй подряд — уже 5, после пулинга растёт ещё быстрее. Поэтому первые слои видят края и пятна, средние — узоры и детали, последние — целые предметы.\n\nИзвестные шаги в истории: LeNet читала рукописные цифры, AlexNet в 2012 году победила на огромном наборе ImageNet, ResNet в 2015 добавила **обходные связи**: выход блока складывается с его входом. По такой «дорожке» градиент проходит без затухания, и стало можно учить сети из сотни слоёв.\n\nКроме вопроса «что на картинке?» есть **обнаружение** (где предметы, в рамках) и **сегментация** (класс каждого пикселя). Их тоже решают свёрточные сети, а сейчас и трансформеры для изображений (ViT).\n\n## Аугментация\nРазмечать картинки дорого. **Аугментация** создаёт новые варианты из имеющихся: кот, отражённый в зеркале, остаётся котом. Сеть видит больше разных примеров и хуже запоминает конкретные файлы.\n```python\nimport numpy as np\n\nimg = np.array([[1, 2, 3],\n                [4, 5, 6]])\nprint(img[:, ::-1].tolist())      # [[3, 2, 1], [6, 5, 4]]\nprint(img[::-1].tolist())         # [[4, 5, 6], [1, 2, 3]]\nprint(np.rot90(img).tolist())     # [[3, 6], [2, 5], [1, 4]]\nbright = np.clip(img * 50 + 30, 0, 255)\nprint(bright[1].tolist())         # [230, 255, 255]\n```\nЭто зеркало, переворот, поворот на 90 градусов против часовой стрелки и яркость. `np.clip` не даёт числам выйти за границы. Ещё делают сдвиги, случайные вырезки, небольшие повороты, шум.\n\nПравила:\n- преобразование не должно менять ответ: повёрнутая на 180 градусов «6» — это «9», а зеркальный дорожный знак означает другое;\n- берите то, что встретится в жизни;\n- применяйте только к **обучающим** картинкам, каждый раз случайно. Проверочные не трогайте;\n- сначала разделите данные, потом делайте копии. Иначе отражение обучающей картинки попадёт в тест, и это утечка.\n\n## Transfer Learning: перенос обучения\nЧтобы выучить хорошие фильтры, нужны сотни тысяч картинок. А у вас их триста. Выход — взять сеть, **уже обученную** на большом наборе вроде ImageNet (больше миллиона фотографий, 1000 классов). Края, текстуры и формы одинаково полезны и для котов, и для деталей станка.\n\nПорядок действий:\n- взять готовую сеть, её основную часть называют **backbone**;\n- убрать последний слой: он отвечал за чужие 1000 классов;\n- поставить свой последний слой («голову») на нужное число классов;\n- **заморозить** старые веса, то есть не менять их, и обучить только голову.\n\nЕсли картинок побольше, вторым этапом размораживают последние слои и продолжают с очень маленькой скоростью обучения. Это **дообучение** (fine-tuning). С большой скоростью хорошие веса быстро испортятся.\n\nПокажем идею в миниатюре. «Готовые» фильтры ищут вертикальные и горизонтальные полоски, мы их не меняем. Картинки — одна линия в случайном месте. Учим только голову:\n```python\nimport numpy as np\n\ndef features(img, kernels):\n    res = []\n    for k in kernels:\n        maps = [(img[i:i + 3, j:j + 3] * k).sum() for i in range(6) for j in range(6)]\n        res.append(max(0, max(maps)))          # глобальный максимум\n    return res\n\nv = np.array([[-1, 2, -1]] * 3) / 6            # замороженные фильтры\nrng = np.random.default_rng(0)\nX, y = [], []\nfor n in range(40):\n    img, place = np.zeros((8, 8)), rng.integers(1, 7)\n    if n % 2:\n        img[:, place] = 1                      # вертикальная линия, класс 1\n    else:\n        img[place, :] = 1                      # горизонтальная, класс 0\n    X.append(features(img, [v, v.T]))\n    y.append(n % 2)\nX, y = np.array(X), np.array(y)\nw, b = np.zeros(2), 0.0\nfor step in range(200):                        # учим голову на 10 картинках\n    p = 1 / (1 + np.exp(-(X[:10] @ w + b)))\n    w -= X[:10].T @ (p - y[:10]) / 10\n    b -= (p - y[:10]).mean()\nprint(((X[10:] @ w + b > 0) == y[10:]).mean())     # 1.0\n```\nДесяти картинок хватило, чтобы верно узнать остальные тридцать, где бы ни стояла линия: признаки уже готовы, осталось подобрать три числа.\n\nНе забудьте: новые картинки готовят **точно так же**, как готовили их для исходной сети: тот же размер, порядок каналов, среднее и отклонение.\n\n## Типичные ошибки\n- Забыли разделить яркость на 255 или сделали это дважды.\n- Перепутали порядок осей: высоту с каналами.\n- Сделали аугментацию до разбиения на части.\n- Кадры одного видео попали и в обучение, и в тест: они почти одинаковы, и качество завышено.\n- Учат большую сеть с нуля на сотне фотографий вместо переноса обучения.\n\n## Итоги\n- Картинка — массив яркостей с каналами; яркость приводят к небольшим числам.\n- Свёртка двигает маленькое ядро с общими весами и строит карту признаков; размер выхода — (n + 2p − k) // s + 1.\n- Пулинг уменьшает карту и не имеет весов.\n- С глубиной растут поле зрения и число каналов: от краёв к предметам.\n- Аугментация меняет обучающие картинки, не меняя ответа.\n- Перенос обучения: готовая основа заморожена, новая голова обучается на ваших данных.",
  "tasks": [
   {
    "q": "Подготовьте чёрно-белую картинку для сети: разделите каждую яркость на 255, вычтите среднее и разделите на отклонение.\n\nВходные данные:\nПервая строка — дробные числа mean и std через пробел (std больше 0).\nВторая строка — целые h и w (от 1 до 50).\nДалее h строк по w целых чисел от 0 до 255.\n\nВыходные данные:\nh строк по w чисел через пробел, два знака после точки, ноль без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nmean, std = map(float, input().split())\nh, w = map(int, input().split())\nimg = np.array([input().split() for _ in range(h)], dtype=float)\nout = (img / 255 - mean) / std\nfor row in out:\n    print(\" \".join(f\"{round(float(v), 2) + 0.0:.2f}\" for v in row))",
    "method": "Вся подготовка — одна строка с массивом. Числа mean и std берут из обучения или из описания готовой сети и для новых картинок не пересчитывают.",
    "tests": [
     {
      "input": "0.5 0.5\n2 2\n0 255\n255 0",
      "expected": "-1.00 1.00\n1.00 -1.00"
     },
     {
      "input": "0 1\n1 3\n51 102 255",
      "expected": "0.20 0.40 1.00"
     },
     {
      "input": "0.2 0.1\n2 1\n51\n102",
      "expected": "0.00\n2.00"
     }
    ]
   },
   {
    "q": "Выполните свёртку без отступа с шагом 1: прикладывайте ядро ко всем местам картинки, где оно помещается целиком, перемножайте числа по местам и складывайте.\n\nВходные данные:\nПервая строка — целые h, w, k: размер картинки (от 1 до 30) и сторона квадратного ядра (не больше h и w).\nДалее h строк картинки и k строк ядра, целые числа от -255 до 255.\n\nВыходные данные:\nКарта признаков: h − k + 1 строк по w − k + 1 целых чисел через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nh, w, k = map(int, input().split())\nimg = np.array([input().split() for _ in range(h)], dtype=int)\nkernel = np.array([input().split() for _ in range(k)], dtype=int)\nfor i in range(h - k + 1):\n    print(*[int((img[i:i + k, j:j + k] * kernel).sum()) for j in range(w - k + 1)])",
    "method": "Срез img[i:i+k, j:j+k] вырезает участок под ядром. В первом примере ядро нашло вертикальную границу, в третьем — повысило резкость одного пикселя.",
    "tests": [
     {
      "input": "3 4 2\n0 0 9 9\n0 0 9 9\n0 0 9 9\n-1 1\n-1 1",
      "expected": "0 18 0\n0 18 0"
     },
     {
      "input": "2 2 1\n1 2\n3 4\n3",
      "expected": "3 6\n9 12"
     },
     {
      "input": "3 3 3\n1 2 3\n4 5 6\n7 8 9\n0 -1 0\n-1 5 -1\n0 -1 0",
      "expected": "5"
     }
    ]
   },
   {
    "q": "Выполните пулинг. Картинку делят на квадраты n на n без наложения и от каждого берут максимум или среднее. Строки и столбцы, которых не хватило на целый квадрат, отбрасывают.\n\nВходные данные:\nПервая строка — слово max или avg и целое n (от 1 до 10) через пробел.\nВторая строка — целые h и w (от n до 50).\nДалее h строк по w целых чисел (от -1000 до 1000).\n\nВыходные данные:\nУменьшенная таблица, числа через пробел, два знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nkind, n = input().split()\nn = int(n)\nh, w = map(int, input().split())\nimg = np.array([input().split() for _ in range(h)], dtype=float)\nrows, cols = h // n, w // n\nblocks = img[:rows * n, :cols * n].reshape(rows, n, cols, n)\nout = blocks.max(axis=(1, 3)) if kind == \"max\" else blocks.mean(axis=(1, 3))\nfor row in out:\n    print(\" \".join(f\"{v:.2f}\" for v in row))",
    "method": "Сначала срезом отбрасываем лишний край, затем reshape превращает таблицу в сетку квадратов. Можно решить и двумя циклами со срезом img[i*n:(i+1)*n, j*n:(j+1)*n].",
    "tests": [
     {
      "input": "max 2\n4 4\n1 3 2 4\n5 6 1 0\n7 2 9 8\n0 1 3 5",
      "expected": "6.00 4.00\n7.00 9.00"
     },
     {
      "input": "avg 2\n2 2\n1 2\n3 7",
      "expected": "3.25"
     },
     {
      "input": "avg 3\n3 4\n1 2 3 4\n5 6 7 8\n9 10 11 12",
      "expected": "6.00"
     }
    ]
   },
   {
    "q": "Выполните свёртку с отступом p (вокруг картинки добавляют p рядов нулей) и шагом s. Размер выхода по каждой стороне: (n + 2p − k) // s + 1.\n\nВходные данные:\nПервая строка — целые h, w, k, p, s: размеры картинки (от 1 до 30), сторона ядра, отступ (от 0 до 5) и шаг (от 1 до 5). Ядро помещается в картинку с отступом.\nДалее h строк картинки и k строк ядра, целые числа от -255 до 255.\n\nВыходные данные:\nПервая строка — размер карты в виде «2x2».\nДалее сама карта, целые числа через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nh, w, k, p, s = map(int, input().split())\nimg = np.array([input().split() for _ in range(h)], dtype=int)\nkernel = np.array([input().split() for _ in range(k)], dtype=int)\nimg = np.pad(img, p)\nH, W = (h + 2 * p - k) // s + 1, (w + 2 * p - k) // s + 1\nprint(f\"{H}x{W}\")\nfor i in range(H):\n    print(*[int((img[i * s:i * s + k, j * s:j * s + k] * kernel).sum()) for j in range(W)])",
    "method": "Номер клетки выхода умножаем на шаг — получаем верхний левый угол окна. Отступ добавляем один раз до циклов. В первом примере в углах видно влияние нулей: сумма 4 вместо 9.",
    "tests": [
     {
      "input": "3 3 3 1 2\n1 1 1\n1 1 1\n1 1 1\n1 1 1\n1 1 1\n1 1 1",
      "expected": "2x2\n4 4\n4 4"
     },
     {
      "input": "1 1 3 1 1\n5\n1 2 3\n4 5 6\n7 8 9",
      "expected": "1x1\n25"
     },
     {
      "input": "4 4 2 0 2\n1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 15 16\n1 0\n0 1",
      "expected": "2x2\n7 11\n23 27"
     }
    ]
   },
   {
    "q": "Примените к картинке цепочку аугментаций по порядку.\nflip_h — зеркало: левая и правая стороны меняются местами.\nflip_v — переворот: верх и низ меняются местами.\nrot90 — поворот на 90 градусов против часовой стрелки.\nright n — сдвиг вправо на n столбцов: освободившиеся места заполняют нули, вышедшее за край пропадает.\n\nВходные данные:\nПервая строка — целые h, w (от 1 до 30) и q (число команд, от 1 до 20).\nДалее h строк картинки по w целых чисел от 0 до 255, затем q строк с командами. Для right число n от 1 до ширины картинки в этот момент.\n\nВыходные данные:\nПолучившаяся картинка, числа через пробел.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nh, w, q = map(int, input().split())\nimg = np.array([input().split() for _ in range(h)], dtype=int)\nfor _ in range(q):\n    command = input().split()\n    if command[0] == \"flip_h\":\n        img = img[:, ::-1]\n    elif command[0] == \"flip_v\":\n        img = img[::-1]\n    elif command[0] == \"rot90\":\n        img = np.rot90(img)\n    else:\n        n = int(command[1])\n        new = np.zeros_like(img)\n        new[:, n:] = img[:, :img.shape[1] - n]\n        img = new\nfor row in img:\n    print(*row)",
    "method": "После поворота высота и ширина меняются местами, поэтому ширину для сдвига берём из img.shape, а не из первой строки ввода. Порядок команд важен: сдвиг и зеркало в другом порядке дадут другую картинку.",
    "tests": [
     {
      "input": "2 3 1\n1 2 3\n4 5 6\nflip_h",
      "expected": "3 2 1\n6 5 4"
     },
     {
      "input": "2 3 2\n1 2 3\n4 5 6\nrot90\nflip_v",
      "expected": "1 4\n2 5\n3 6"
     },
     {
      "input": "2 3 2\n1 2 3\n4 5 6\nright 1\nflip_h",
      "expected": "2 1 0\n5 4 0"
     }
    ]
   },
   {
    "q": "Посчитайте поле зрения после каждого слоя: сколько пикселей входа по одной стороне влияет на одно число карты. В начале поле r = 1 и общий шаг j = 1. Слой с ядром k и шагом s меняет их так: r = r + (k − 1) · j, затем j = j · s.\n\nВходные данные:\nПервая строка — число слоёв от 1 до 50.\nДалее строки: имя слоя (без пробелов) и целые k и s (от 1 до 20).\n\nВыходные данные:\nДля каждого слоя строка «conv1: 3».",
    "lang": "python",
    "starter": "",
    "solution": "r = j = 1\nfor _ in range(int(input())):\n    name, k, s = input().split()\n    r += (int(k) - 1) * j\n    j *= int(s)\n    print(f\"{name}: {r}\")",
    "method": "Общий шаг j показывает, на сколько пикселей входа сдвигает одна клетка текущей карты. После пулинга с шагом 2 каждая следующая свёртка расширяет поле вдвое быстрее.",
    "tests": [
     {
      "input": "2\nconv1 3 1\nconv2 3 1",
      "expected": "conv1: 3\nconv2: 5"
     },
     {
      "input": "3\nconv1 3 1\npool1 2 2\nconv2 3 1",
      "expected": "conv1: 3\npool1: 4\nconv2: 8"
     },
     {
      "input": "3\na 7 2\nb 3 2\nc 3 1",
      "expected": "a: 7\nb: 11\nc: 19"
     }
    ]
   },
   {
    "q": "Проследите размеры и число параметров в свёрточной сети. Виды слоёв:\nconv F k p — F фильтров k на k с отступом p и шагом 1;\npool n — пулинг n на n без наложения, остаток отбрасывается;\nflatten — вытянуть в строку;\ndense m — полносвязный слой из m нейронов.\nУ каждого фильтра и нейрона есть смещение.\n\nВходные данные:\nПервая строка — высота, ширина и число каналов входа (целые от 1 до 1000).\nВторая строка — число слоёв от 1 до 20. Далее описания слоёв. Слои conv и pool стоят до flatten, dense — после него.\n\nВыходные данные:\nДля каждого слоя строка «conv: 28x28x8, параметров 80», после flatten размер — одно число: «dense: 10, параметров 15690».\nПоследняя строка — «Всего: 15770».",
    "lang": "python",
    "starter": "",
    "solution": "h, w, c = map(int, input().split())\ntotal = 0\nfor _ in range(int(input())):\n    name, *nums = input().split()\n    nums = list(map(int, nums))\n    count = 0\n    if name == \"conv\":\n        f, k, p = nums\n        count = (k * k * c + 1) * f\n        h, w, c = h + 2 * p - k + 1, w + 2 * p - k + 1, f\n    elif name == \"pool\":\n        h, w = h // nums[0], w // nums[0]\n    elif name == \"flatten\":\n        size = h * w * c\n    else:\n        count = (size + 1) * nums[0]\n        size = nums[0]\n    total += count\n    shape = f\"{h}x{w}x{c}\" if name in (\"conv\", \"pool\") else size\n    print(f\"{name}: {shape}, параметров {count}\")\nprint(\"Всего:\", total)",
    "method": "Параметры считаем до замены числа каналов: ядро охватывает все каналы входа. В первом примере почти все параметры сидят в последнем полносвязном слое, поэтому в современных сетях вместо flatten часто ставят глобальный пулинг.",
    "tests": [
     {
      "input": "28 28 1\n4\nconv 8 3 1\npool 2\nflatten\ndense 10",
      "expected": "conv: 28x28x8, параметров 80\npool: 14x14x8, параметров 0\nflatten: 1568, параметров 0\ndense: 10, параметров 15690\nВсего: 15770"
     },
     {
      "input": "5 7 3\n1\nconv 2 3 0",
      "expected": "conv: 3x5x2, параметров 56\nВсего: 56"
     },
     {
      "input": "32 32 3\n5\nconv 16 5 2\npool 4\nconv 4 1 0\nflatten\ndense 2",
      "expected": "conv: 32x32x16, параметров 1216\npool: 8x8x16, параметров 0\nconv: 8x8x4, параметров 68\nflatten: 256, параметров 0\ndense: 2, параметров 514\nВсего: 1798"
     }
    ]
   },
   {
    "q": "Посчитайте одну карту признаков для картинки с несколькими каналами. У фильтра свой слой весов для каждого канала. Суммы по всем каналам складывают, прибавляют смещение и применяют ReLU. Отступа нет, шаг 1.\n\nВходные данные:\nПервая строка — целые c, h, w, k и b: число каналов (от 1 до 10), размеры (от 1 до 20), сторона ядра и смещение.\nДалее c блоков по h строк — каналы картинки, затем c блоков по k строк — слои фильтра. Целые числа от -255 до 255.\n\nВыходные данные:\nОдна карта: h − k + 1 строк по w − k + 1 целых чисел через пробел.",
    "lang": "python",
    "starter": "import numpy as np\n\ndef read(c, rows):\n    return np.array([[input().split() for _ in range(rows)] for _ in range(c)], dtype=int)\n\nc, h, w, k, b = map(int, input().split())",
    "solution": "import numpy as np\n\ndef read(c, rows):\n    return np.array([[input().split() for _ in range(rows)] for _ in range(c)], dtype=int)\n\nc, h, w, k, b = map(int, input().split())\nimg = read(c, h)\nkernel = read(c, k)\nfor i in range(h - k + 1):\n    row = []\n    for j in range(w - k + 1):\n        z = int((img[:, i:i + k, j:j + k] * kernel).sum()) + b\n        row.append(max(0, z))\n    print(*row)",
    "method": "Форма массива здесь (каналы, высота, ширина), как в PyTorch. Срез берёт окно сразу во всех каналах, и sum складывает всё в одно число. Поэтому сколько бы ни было каналов, один фильтр даёт одну карту.",
    "tests": [
     {
      "input": "2 2 3 2 -1\n1 2 0\n0 1 1\n1 1 1\n2 0 3\n1 0\n0 1\n0 1\n-1 0",
      "expected": "0 3"
     },
     {
      "input": "1 2 2 1 -5\n1 2\n3 4\n2",
      "expected": "0 0\n1 3"
     },
     {
      "input": "3 1 1 1 0\n10\n20\n5\n1\n1\n-1",
      "expected": "25"
     }
    ]
   },
   {
    "q": "Подготовьте перенос обучения: заморозьте все слои готовой сети, кроме последних k, и посчитайте, какая доля параметров будет обучаться.\n\nВходные данные:\nПервая строка — целые n (число слоёв, от 1 до 200) и k (от 0 до n).\nДалее n строк: имя слоя и число его параметров (целое от 0 до 1000000000). Хотя бы у одного слоя параметры есть.\n\nВыходные данные:\nДля каждого слоя строка «conv1: заморожен» или «head: обучается».\nПоследняя строка — «Обучается: 1000 из 5000 (20.0%)», один знак после точки.",
    "lang": "python",
    "starter": "",
    "solution": "n, k = map(int, input().split())\ntotal = active = 0\nfor i in range(n):\n    name, count = input().split()\n    count = int(count)\n    total += count\n    if i >= n - k:\n        active += count\n        print(f\"{name}: обучается\")\n    else:\n        print(f\"{name}: заморожен\")\nprint(f\"Обучается: {active} из {total} ({active / total:.1%})\")",
    "method": "Последние k слоёв имеют номера от n − k. Срез layers[-k:] при k = 0 вернул бы весь список, поэтому сравнение номеров надёжнее. Чем меньше своих данных, тем меньше слоёв размораживают.",
    "tests": [
     {
      "input": "3 1\nconv1 1000\nconv2 3000\nhead 1000",
      "expected": "conv1: заморожен\nconv2: заморожен\nhead: обучается\nОбучается: 1000 из 5000 (20.0%)"
     },
     {
      "input": "2 0\na 10\nb 20",
      "expected": "a: заморожен\nb: заморожен\nОбучается: 0 из 30 (0.0%)"
     },
     {
      "input": "4 2\nconv 80\npool 0\nmid 400\nout 20",
      "expected": "conv: заморожен\npool: заморожен\nmid: обучается\nout: обучается\nОбучается: 420 из 500 (84.0%)"
     }
    ]
   },
   {
    "q": "Постройте классификатор на готовых признаках, когда примеров очень мало. Замороженный слой превращает вход x в признаки ReLU(x @ W). Для каждого класса посчитайте центр — среднее признаков его примеров. Новый объект отнесите к классу с ближайшим центром.\n\nВходные данные:\nПервая строка — целые d, m, n, q: размер входа, число признаков (оба от 1 до 10), число обучающих и новых объектов (от 1 до 50).\nДалее d строк по m чисел — матрица W. Затем n строк: d чисел и имя класса (одно слово). Затем q строк по d чисел — новые объекты. Числа целые, от -100 до 100.\n\nВыходные данные:\nДля каждого класса по алфавиту строка «кот: 2.00 0.00» — центр с двумя знаками после точки.\nДалее q строк с именами классов. При равных расстояниях берите класс, который раньше по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nd, m, n, q = map(int, input().split())\nW = np.array([input().split() for _ in range(d)], dtype=float)\n\ndef features(values):\n    return np.maximum(0, np.array(values, dtype=float) @ W)\n\ngroups = {}\nfor _ in range(n):\n    *values, name = input().split()\n    groups.setdefault(name, []).append(features(values))\nnames = sorted(groups)\ncenters = np.array([np.mean(groups[c], axis=0) for c in names])\nfor name, center in zip(names, centers):\n    print(f\"{name}:\", \" \".join(f\"{v:.2f}\" for v in center))\nfor _ in range(q):\n    f = features(input().split())\n    print(names[((centers - f) ** 2).sum(axis=1).argmin()])",
    "method": "Матрица W не меняется — это и есть замороженная основа. Новый объект обязательно проходит через те же признаки. Такой способ работает даже с одним-двумя примерами на класс, если готовые признаки удачны.",
    "tests": [
     {
      "input": "2 2 4 2\n1 0\n0 1\n1 0 кот\n3 0 кот\n0 2 пёс\n0 4 пёс\n2 1\n-5 3",
      "expected": "кот: 2.00 0.00\nпёс: 0.00 3.00\nкот\nпёс"
     },
     {
      "input": "2 1 2 2\n1\n-1\n3 1 a\n1 3 b\n5 0\n0 9",
      "expected": "a: 2.00\nb: 0.00\na\nb"
     },
     {
      "input": "1 2 3 2\n1 -1\n2 плюс\n4 плюс\n-3 минус\n-1\n1",
      "expected": "минус: 0.00 3.00\nплюс: 3.00 0.00\nминус\nплюс"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему свёрточному слою нужно мало весов?",
    "o": [
     "Он обрабатывает только центр картинки",
     "Одно маленькое ядро используется во всех местах",
     "Веса заменяются случайными числами",
     "Он хранит веса в файле картинки"
    ],
    "a": 1,
    "e": "Веса ядра общие для всей картинки, её размер на их число не влияет."
   },
   {
    "q": "Вход 32 на 32, ядро 5, отступа нет, шаг 1. Какого размера карта?",
    "o": [
     "32 на 32",
     "27 на 27",
     "28 на 28",
     "30 на 30"
    ],
    "a": 2,
    "e": "(32 + 0 − 5) // 1 + 1 = 28."
   },
   {
    "q": "Какой отступ сохраняет размер при ядре 3 и шаге 1?",
    "o": [
     "0",
     "2",
     "3",
     "1"
    ],
    "a": 3,
    "e": "(n + 2 · 1 − 3) + 1 = n."
   },
   {
    "q": "Сколько параметров у слоя из 10 фильтров 3 на 3 для цветной картинки с тремя каналами?",
    "o": [
     "90",
     "280",
     "100",
     "270"
    ],
    "a": 1,
    "e": "(3 · 3 · 3 + 1) · 10 = 280: у каждого фильтра 27 весов и одно смещение."
   },
   {
    "q": "Что делает max pooling?",
    "o": [
     "Оставляет от каждого квадрата сумму всех чисел",
     "Увеличивает картинку в несколько раз",
     "Оставляет от каждого квадрата наибольшее число",
     "Добавляет вокруг картинки ряды нулей"
    ],
    "a": 2,
    "e": "Карта уменьшается, а сильный отклик признака сохраняется."
   },
   {
    "q": "Что обычно находят первые свёрточные слои?",
    "o": [
     "Целые лица и автомобили",
     "Названия классов",
     "Края, пятна и простые узоры",
     "Ошибки разметки"
    ],
    "a": 2,
    "e": "Поле зрения первых слоёв мало, предметы целиком видят только глубокие слои."
   },
   {
    "q": "К каким картинкам применяют случайную аугментацию?",
    "o": [
     "Только к тестовым",
     "Только к обучающим",
     "Ко всем до разбиения на части",
     "К проверочным и тестовым"
    ],
    "a": 1,
    "e": "Проверка должна идти на настоящих картинках, а копии до разбиения создают утечку."
   },
   {
    "q": "Какая аугментация опасна при распознавании рукописных цифр?",
    "o": [
     "Небольшое изменение яркости",
     "Сдвиг на один-два пикселя",
     "Поворот на 180 градусов",
     "Слабый случайный шум"
    ],
    "a": 2,
    "e": "Перевёрнутая шестёрка выглядит как девятка, и ответ станет неверным."
   },
   {
    "q": "Что делают при переносе обучения, когда своих картинок мало?",
    "o": [
     "Обучают всю большую сеть с нуля на своих картинках",
     "Удаляют первые слои и оставляют только старый последний",
     "Заменяют все веса основы случайными числами",
     "Замораживают готовую основу и учат новый последний слой"
    ],
    "a": 3,
    "e": "Готовые признаки уже хороши, а несколько тысяч весов головы можно подобрать и на малых данных."
   },
   {
    "q": "Зачем в ResNet нужны обходные связи?",
    "o": [
     "Чтобы уменьшить число классов на выходе",
     "Чтобы градиент доходил до первых слоёв",
     "Чтобы хранить картинки в сжатом виде",
     "Чтобы отказаться от функции активации"
    ],
    "a": 1,
    "e": "Выход блока складывается со входом, и по этой дорожке сигнал проходит без затухания."
   }
  ]
 },
 {
  "id": "ai-3-3",
  "body": "## Данные, в которых важен порядок\n«Собака укусила человека» и «человека укусила собака» — слова те же, а смысл держится на их месте и формах. Текст, звук, курс валют, показания датчика — всё это **последовательности**. От таблиц они отличаются двумя вещами: порядок важен, а длина у каждого примера своя.\n\nОбычная сеть ждёт вход постоянного размера и не знает, что раньше, а что позже. В этом уроке — сети, созданные для последовательностей: от простой RNN до механизма внимания, на котором построены современные языковые модели.\n\n## Embeddings: слова становятся векторами\nСеть работает с числами. Сначала строят **словарь**: каждому слову — номер. Обычно два номера занимают служебные слова: `<pad>` — заполнитель, которым короткие тексты дополняют до общей длины, и `<unk>` — незнакомое слово.\n\nПодавать сам номер нельзя: слово 20 не «вдвое больше» слова 10. Можно взять one-hot: ноль всюду и единица на месте слова. Но в словаре десятки тысяч слов, векторы огромны, и все слова одинаково далеки друг от друга.\n\n**Эмбеддинг** (embedding) — короткий вектор из дробных чисел для каждого слова. Векторы лежат в таблице: строка — слово. Найти эмбеддинг — значит взять строку по номеру:\n```python\nimport numpy as np\n\nvocab = {\"<pad>\": 0, \"<unk>\": 1, \"кот\": 2, \"пёс\": 3, \"стол\": 4}\nE = np.array([[0.0, 0.0], [0.1, 0.1], [0.9, 0.8], [0.8, 0.9], [-0.7, 0.6]])\nids = [vocab.get(w, 1) for w in \"кот любит пёс\".split()]\nprint(ids)                    # [2, 1, 3]\nprint(E[ids].tolist())        # [[0.9, 0.8], [0.1, 0.1], [0.8, 0.9]]\n```\nЧисла таблицы — обычные веса сети: сначала случайные, потом их подправляет обучение. Слова, которые встречаются в похожих окружениях, получают похожие векторы. Похожесть измеряют **косинусом** угла: скалярное произведение делят на длины. Единица — направления совпали, ноль — ничего общего, −1 — противоположны.\n```python\nimport numpy as np\n\ndef cos(a, b):\n    return a @ b / (np.linalg.norm(a) * np.linalg.norm(b))\n\ncat, dog, table = np.array([0.9, 0.8]), np.array([0.8, 0.9]), np.array([-0.7, 0.6])\nprint(f\"{cos(cat, dog):.2f} {cos(cat, table):.2f}\")      # 0.99 -0.14\n```\nВекторы можно выучить вместе со своей сетью или взять готовые, например word2vec. Превращать в эмбеддинги можно не только слова, но и товары, фильмы, пользователей.\n\n## RNN: сеть с памятью\n**Рекуррентная сеть** (Recurrent Neural Network, RNN) читает последовательность по одному элементу и хранит **скрытое состояние** h — краткое содержание прочитанного. На каждом шаге новое состояние собирается из текущего входа и прошлого состояния:\n```text\nh_новое = tanh(x @ W + h @ U + b)\n```\nВеса W, U, b **одни и те же** на всех шагах, поэтому длина может быть любой.\n```python\nimport numpy as np\n\nW = np.array([[1.0, 0.0], [0.0, 1.0]])\nU = np.array([[0.5, 0.0], [0.0, 0.5]])\ndef run(steps):\n    h = np.zeros(2)\n    for x in steps:\n        h = np.tanh(np.array(x) @ W + h @ U)\n    return h.round(2)\n\nprint(run([[1, 0], [0, 1]]))      # [0.36 0.76]\nprint(run([[0, 1], [1, 0]]))      # [0.76 0.36]\n```\nВходы одинаковые, порядок разный — и итоговое состояние разное. То, что было недавно, видно сильнее.\n\nКак используют состояния:\n- **много к одному** — берут последнее h: тональность отзыва;\n- **много ко многим** — ответ на каждом шаге: часть речи каждого слова;\n- **последовательность в последовательность** — одна сеть читает фразу, вторая пишет перевод.\n\n### Почему RNN забывает\nПри обучении сеть «разворачивают» по шагам и применяют backpropagation. Градиент от последнего шага к первому проходит через десятки умножений на похожее число:\n```python\nfor factor in (0.9, 1.1):\n    print(factor, f\"{factor ** 10:.3g} {factor ** 100:.3g}\")\n# 0.9 0.349 2.66e-05\n# 1.1 2.59 1.38e+04\n```\nМеньше единицы — градиент **затухает**, и сеть не учится связям через 100 слов. Больше — **взрывается**. Со взрывом справляется **обрезка градиента**: если длина вектора градиентов больше порога, его уменьшают до порога, сохраняя направление. От затухания помогает другое устройство ячейки.\n\n## LSTM: память с воротами\n**LSTM** (Long Short-Term Memory) добавляет вторую дорожку — **память** c. Она идёт вдоль всей последовательности, и на ней почти нет умножений. Чем её наполнить, решают **ворота** — числа от 0 (закрыто) до 1 (открыто), их выдаёт сигмоида:\n- **ворота забывания** f: какую часть старой памяти оставить;\n- **ворота входа** i: сколько нового записать;\n- **ворота выхода** o: что показать наружу.\n\n```text\nf, i, o = сигмоида(x @ W + h @ U + b)     у каждых ворот свои W, U, b\ng = tanh(x @ Wg + h @ Ug + bg)            новое содержание\nc = f · c + i · g\nh = o · tanh(c)\n```\nГлавное — строка с c: там **сложение**. Если f близко к 1, память и градиент проходят сквозь сотни шагов почти без изменений. Проверим на одной ячейке: первый вход нужно помнить 50 шагов.\n```python\nimport math\n\ndef sigmoid(z):\n    return 1 / (1 + math.exp(-z))\n\nxs = [1.0] + [0.0] * 50\nh = 0.0\nfor x in xs:\n    h = math.tanh(x + 0.9 * h)                # обычная RNN\nprint(f\"{h:.4f}\")                             # 0.0024\n\nc = 0.0\nfor x in xs:\n    f, i = sigmoid(8), sigmoid(20 * x - 10)   # помнить; писать, только если x = 1\n    c = f * c + i * math.tanh(x)\nprint(f\"{c:.4f}\")                             # 0.7489\n```\nRNN почти забыла единицу, LSTM хранит её. Веса ворот мы поставили руками, а в жизни их находит обучение.\n\n## GRU: проще и почти так же хорошо\n**GRU** (Gated Recurrent Unit) обходится без отдельной памяти, и ворот у неё двое:\n- **обновления** z: насколько заменить старое состояние новым;\n- **сброса** r: сколько прошлого учесть в новом содержании.\n\n```text\nz, r = сигмоида(x @ W + h @ U + b)        свои веса у z и у r\nn = tanh(x @ Wn + (r · h) @ Un + bn)\nh = (1 − z) · h + z · n\n```\nВ некоторых книгах и в PyTorch z и 1 − z стоят наоборот: смысл тот же, ворота просто выучат обратное значение.\n\nСколько весов? Для входа n и состояния m простая RNN содержит m · (n + m + 1) чисел. У GRU таких наборов три, у LSTM — четыре. Поэтому GRU легче и быстрее, а по качеству они обычно близки. В библиотеках смещений бывает чуть больше, и число немного отличается.\n\n**Двунаправленная** сеть читает последовательность слева направо и справа налево и склеивает состояния. Она полезна, когда весь текст известен сразу, и невозможна для предсказания будущего.\n\n## Attention Mechanism: механизм внимания\nВ переводчике из двух RNN вся фраза сжималась в один вектор. Длинная фраза туда не помещалась. Идея **внимания**: не сжимать, а хранить состояния всех слов и на каждом шаге **смотреть на нужные**.\n\nЭто похоже на поиск в библиотеке:\n- **запрос** (query, q) — что мы ищем;\n- **ключ** (key, k) — надпись на корешке каждой книги;\n- **значение** (value, v) — содержание книги.\n\nЗапрос сравнивают со всеми ключами скалярным произведением, оценки превращают в веса через softmax, а ответ — среднее значений с этими весами:\n```text\nвеса = softmax(q @ K.T / √d)\nответ = веса @ V\n```\nd — длина ключа. Деление на корень из d не даёт оценкам стать огромными: иначе softmax отдаст почти всё одному слову и градиент исчезнет.\n```python\nimport numpy as np\n\ndef softmax(s):\n    e = np.exp(s - s.max(axis=-1, keepdims=True))\n    return e / e.sum(axis=-1, keepdims=True)\n\ndef attention(Q, K, V, mask=None):\n    s = Q @ K.T / np.sqrt(K.shape[-1])\n    if mask is not None:\n        s = np.where(mask, s, -np.inf)      # закрытые места\n    w = softmax(s)\n    return w @ V, w\n\nK = np.array([[4.0, 0, 0, 0], [0, 4.0, 0, 0], [0, 0, 0, 0]])\nV = np.array([[10.0], [20.0], [99.0]])\nq = np.array([[2.0, 0, 0, 0]])\nout, w = attention(q, K, V, mask=np.array([True, True, False]))\nprint(w.round(2))         # [[0.98 0.02 0.  ]]\nprint(out.round(2))       # [[10.18]]\n```\nЗапрос похож на первый ключ, он и получил вес 0.98. Третье место — заполнитель `<pad>`: **маска** ставит ему оценку «минус бесконечность», и вес становится нулём. Без маски сеть смотрела бы в пустоту.\n\nКогда запросы приходят из одной последовательности, а ключи и значения из другой — это **перекрёстное внимание**. Если всё берётся из одной — **самовнимание** (self-attention): каждое слово смотрит на остальные слова той же фразы. Так «он» находит, к кому относится.\n\nЧем внимание лучше рекуррентной сети:\n- любое слово связано с любым напрямую, расстояние не важно;\n- все слова считаются одновременно, одной матрицей, а RNN вынуждена идти шаг за шагом;\n- веса можно посмотреть глазами. Но осторожно: большой вес ещё не доказывает причину ответа.\n\nПлата: оценок n · n, для длинного текста это много. И само по себе внимание **не видит порядка** слов, его добавляют отдельно. Сеть, которая состоит из одного внимания без рекуррентности, называется трансформером. Ей посвящён урок о языковых моделях.\n\n## Практика: временные ряды\nЧисловой ряд превращают в обучающие примеры **скользящим окном**: k прошлых значений — вход, следующее — ответ.\n```python\nseries = [10, 12, 11, 13, 15]\nk = 3\nfor i in range(len(series) - k):\n    print(series[i:i + k], \"->\", series[i + k])\n# [10, 12, 11] -> 13\n# [12, 11, 13] -> 15\n```\nРазбивайте на части по времени: проверка — только последние окна. И всегда сравнивайте с простым прогнозом «завтра будет как сегодня»: обогнать его труднее, чем кажется.\n\nЧто выбрать сейчас? Для текста — готовый трансформер. RNN, LSTM и GRU живут там, где данные идут потоком, а памяти мало: датчики, звук, небольшие ряды.\n\n## Итоги\n- Эмбеддинг — выученный вектор слова; похожесть измеряет косинус.\n- RNN читает по шагам и хранит состояние; на длинных текстах градиент затухает или взрывается.\n- LSTM хранит память с тремя воротами, GRU проще и обходится двумя.\n- Внимание: softmax от «запрос на ключи», делённого на √d, и среднее значений с этими весами.\n- Маска закрывает заполнители. Порядок слов внимание само не учитывает.",
  "tasks": [
   {
    "q": "Подготовьте текст для сети. Постройте словарь по обучающему тексту: номера 0 и 1 заняты служебными <pad> и <unk>, остальные слова получают номера с 2 — сначала самые частые, при равной частоте по алфавиту. Затем закодируйте новый текст до длины L: лишние слова справа отбросьте, недостающие места заполните нулями.\n\nВходные данные:\nПервая строка — целое L (от 1 до 50).\nВторая строка — обучающий текст, третья — новый текст: слова строчными буквами через пробел, от 1 до 200 слов.\n\nВыходные данные:\nПервая строка — словарь в порядке номеров: «кот=2 ест=3 спит=4».\nВторая строка — L номеров через пробел. Незнакомое слово — 1.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nL = int(input())\ncounts = Counter(input().split())\nwords = sorted(counts, key=lambda w: (-counts[w], w))\nvocab = {w: i for i, w in enumerate(words, 2)}\nids = [vocab.get(w, 1) for w in input().split()][:L]\nids += [0] * (L - len(ids))\nprint(*[f\"{w}={i}\" for w, i in vocab.items()])\nprint(*ids)",
    "method": "Ключ сортировки — пара: минус частота и само слово. Словарь строим только по обучающему тексту, иначе проверка станет нечестной. Если список уже полный, [0] * 0 ничего не добавит.",
    "tests": [
     {
      "input": "4\nкот спит кот ест\nкот не спит",
      "expected": "кот=2 ест=3 спит=4\n2 1 4 0"
     },
     {
      "input": "2\na b a b c\nc b a",
      "expected": "a=2 b=3 c=4\n4 3"
     },
     {
      "input": "3\nда\nнет да",
      "expected": "да=2\n1 2 0"
     }
    ]
   },
   {
    "q": "Найдите слова, похожие на заданное: посчитайте косинус между его вектором и векторами остальных слов.\n\nВходные данные:\nПервая строка — целое n (от 2 до 100).\nДалее n строк: слово и его вектор, от 2 до 20 целых чисел (от -100 до 100), не все нули. Длина векторов одинакова.\nПоследняя строка — слово из списка.\n\nВыходные данные:\nОстальные слова от самых похожих к самым далёким: «пёс 0.800», три знака после точки, ноль без минуса. При равенстве косинусов сохраняйте порядок ввода.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nvectors = {}\nfor _ in range(int(input())):\n    word, *nums = input().split()\n    vectors[word] = np.array(nums, dtype=float)\nword = input()\nq = vectors.pop(word)\nscores = []\nfor name, v in vectors.items():\n    c = v @ q / (np.linalg.norm(v) * np.linalg.norm(q))\n    scores.append((round(float(c), 9), name))\nscores.sort(key=lambda p: -p[0])\nfor c, name in scores:\n    print(f\"{name} {c + 0.0:.3f}\")",
    "method": "Косинус не зависит от длины векторов, только от направления: в третьем примере векторы (1, 1, 1) и (2, 2, 2) дают единицу. Сортировка в Python устойчива, поэтому равные сохраняют порядок.",
    "tests": [
     {
      "input": "3\nкот 1 0\nстол 0 5\nпёс 4 3\nкот",
      "expected": "пёс 0.800\nстол 0.000"
     },
     {
      "input": "3\na 3 4\nc -3 -4\nb 4 3\na",
      "expected": "b 0.960\nc -1.000"
     },
     {
      "input": "3\nx 1 1 1\ny 2 2 2\nz 1 0 0\nx",
      "expected": "y 1.000\nz 0.577"
     }
    ]
   },
   {
    "q": "Запустите самую маленькую рекуррентную сеть: вход и состояние — по одному числу. На каждом шаге h = tanh(w · x + u · h + b), в начале h = 0.\n\nВходные данные:\nПервая строка — дробные w, u, b через пробел (от -10 до 10).\nВторая строка — от 1 до 50 дробных чисел x через пробел (от -100 до 100).\n\nВыходные данные:\nСостояние h после каждого шага, по одному в строке, четыре знака после точки, ноль без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\nw, u, b = map(float, input().split())\nh = 0.0\nfor x in map(float, input().split()):\n    h = math.tanh(w * x + u * h + b)\n    print(f\"{round(h, 4) + 0.0:.4f}\")",
    "method": "Одна переменная h и есть вся память сети. В первом примере на втором шаге вход равен нулю, но состояние не пропало, а только уменьшилось: сеть помнит прошлое.",
    "tests": [
     {
      "input": "1 0.5 0\n2 0",
      "expected": "0.9640\n0.4479"
     },
     {
      "input": "1 0 0\n0 1 -1",
      "expected": "0.0000\n0.7616\n-0.7616"
     },
     {
      "input": "0 1 1\n5 5",
      "expected": "0.7616\n0.9427"
     }
    ]
   },
   {
    "q": "Защитите обучение от взрыва градиента. Посчитайте длину вектора градиентов (корень из суммы квадратов). Если она больше порога, умножьте все числа на порог / длина. Иначе ничего не меняйте.\n\nВходные данные:\nПервая строка — порог, дробное число больше 0.\nВторая строка — от 1 до 100 дробных чисел через пробел: градиенты (от -1000000 до 1000000).\n\nВыходные данные:\nПервая строка — «Длина: 5.00».\nВторая строка — градиенты после обрезки через пробел. Всюду два знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nlimit = float(input())\ng = np.array(input().split(), dtype=float)\nnorm = np.linalg.norm(g)\nif norm > limit:\n    g = g * (limit / norm)\nprint(f\"Длина: {norm:.2f}\")\nprint(\" \".join(f\"{v:.2f}\" for v in g))",
    "method": "Общий множитель сохраняет направление шага, меняется только его размер. Если обрезать каждое число по отдельности, направление исказится.",
    "tests": [
     {
      "input": "1\n3 4",
      "expected": "Длина: 5.00\n0.60 0.80"
     },
     {
      "input": "1\n0.3 -0.4",
      "expected": "Длина: 0.50\n0.30 -0.40"
     },
     {
      "input": "5\n-6 8 0",
      "expected": "Длина: 10.00\n-3.00 4.00 0.00"
     }
    ]
   },
   {
    "q": "Сравните размеры рекуррентных сетей. Сеть состоит из таблицы эмбеддингов (V слов по n чисел), рекуррентного слоя с состоянием m и полносвязного выхода на k классов (со смещениями). Один набор весов рекуррентного слоя — m · (n + m + 1) чисел: у RNN один набор, у GRU три, у LSTM четыре.\n\nВходные данные:\nОдна строка — целые V, n, m, k через пробел (от 1 до 100000).\n\nВыходные данные:\nПять строк: «Эмбеддинги: 100000», «RNN: 10560», «GRU: 31680», «LSTM: 42240», «Выход: 130».",
    "lang": "python",
    "starter": "",
    "solution": "V, n, m, k = map(int, input().split())\nunit = m * (n + m + 1)\nprint(\"Эмбеддинги:\", V * n)\nfor name, count in ((\"RNN\", 1), (\"GRU\", 3), (\"LSTM\", 4)):\n    print(f\"{name}:\", unit * count)\nprint(\"Выход:\", (m + 1) * k)",
    "method": "В первом примере таблица эмбеддингов больше самой сети: так бывает почти всегда, когда словарь велик. Длина текста в формулы не входит, веса общие для всех шагов.",
    "tests": [
     {
      "input": "1000 100 64 2",
      "expected": "Эмбеддинги: 100000\nRNN: 10560\nGRU: 31680\nLSTM: 42240\nВыход: 130"
     },
     {
      "input": "10 1 1 2",
      "expected": "Эмбеддинги: 10\nRNN: 3\nGRU: 9\nLSTM: 12\nВыход: 4"
     },
     {
      "input": "5 2 3 1",
      "expected": "Эмбеддинги: 10\nRNN: 18\nGRU: 54\nLSTM: 72\nВыход: 4"
     }
    ]
   },
   {
    "q": "Превратите временной ряд в примеры скользящим окном: k значений подряд — вход, следующее — ответ. Последние t примеров отложите для проверки. Затем оцените на проверке простейший прогноз «ответ равен последнему значению окна».\n\nВходные данные:\nПервая строка — целые k и t (от 1 до 50) через пробел.\nВторая строка — ряд, целые числа через пробел (от -1000 до 1000). Чисел не меньше k + t.\n\nВыходные данные:\nПо строке на пример в порядке времени: «обучение: 1 2 3 -> 4» или «проверка: 3 4 5 -> 6».\nПоследняя строка — «Ошибка: 1.00»: средний модуль ошибки простого прогноза на проверке, два знака.",
    "lang": "python",
    "starter": "",
    "solution": "k, t = map(int, input().split())\ns = list(map(int, input().split()))\nn = len(s) - k\nerrors = []\nfor i in range(n):\n    window, target = s[i:i + k], s[i + k]\n    part = \"обучение\"\n    if i >= n - t:\n        part = \"проверка\"\n        errors.append(abs(target - window[-1]))\n    print(f\"{part}:\", *window, \"->\", target)\nprint(f\"Ошибка: {sum(errors) / len(errors):.2f}\")",
    "method": "Окон на k меньше, чем чисел. Проверочные примеры берём с конца: перемешивать ряд нельзя, иначе модель подсмотрит будущее. Полученная ошибка — планка, которую должна побить настоящая сеть.",
    "tests": [
     {
      "input": "3 1\n1 2 3 4 5 6",
      "expected": "обучение: 1 2 3 -> 4\nобучение: 2 3 4 -> 5\nпроверка: 3 4 5 -> 6\nОшибка: 1.00"
     },
     {
      "input": "1 2\n5 7 4 4",
      "expected": "обучение: 5 -> 7\nпроверка: 7 -> 4\nпроверка: 4 -> 4\nОшибка: 1.50"
     },
     {
      "input": "2 2\n0 10 0 10",
      "expected": "проверка: 0 10 -> 0\nпроверка: 10 0 -> 10\nОшибка: 10.00"
     }
    ]
   },
   {
    "q": "Проведите последовательность через ячейку LSTM, где все величины — обычные числа. Для f, i и o: сигмоида(w · x + u · h + b), для g: tanh(w · x + u · h + b), у каждой свои w, u, b. Затем c = f · c + i · g и h = o · tanh(c).\n\nВходные данные:\nЧетыре строки по три дробных числа w, u, b (от -100 до 100): для f, i, o и g в этом порядке.\nПятая строка — начальные h и c (от -100 до 100).\nШестая строка — от 1 до 50 чисел x через пробел (от -100 до 100). Модуль w · x + u · h + b никогда не больше 500.\n\nВыходные данные:\nПосле каждого шага строка «c=2.0000 h=0.4820», четыре знака после точки, ноль без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\ndef sigmoid(z):\n    return 1 / (1 + math.exp(-z))\n\ndef show(v):\n    return f\"{round(v, 4) + 0.0:.4f}\"\n\ngates = [tuple(map(float, input().split())) for _ in range(4)]\nh, c = map(float, input().split())\nfor x in map(float, input().split()):\n    zf, zi, zo, zg = [w * x + u * h + b for w, u, b in gates]\n    c = sigmoid(zf) * c + sigmoid(zi) * math.tanh(zg)\n    h = sigmoid(zo) * math.tanh(c)\n    print(f\"c={show(c)} h={show(h)}\")",
    "method": "Все четыре суммы считаем до обновления: им нужно старое h. В третьем примере ворота забывания открыты, входа и выхода закрыты: память хранит 3, а наружу ничего не показывает.",
    "tests": [
     {
      "input": "0 0 0\n0 0 0\n0 0 0\n0 0 0\n0 4\n1 1",
      "expected": "c=2.0000 h=0.4820\nc=1.0000 h=0.3808"
     },
     {
      "input": "0 0 100\n0 0 100\n0 0 100\n1 0 0\n0 0\n1 0 -1",
      "expected": "c=0.7616 h=0.6420\nc=0.7616 h=0.6420\nc=0.0000 h=0.0000"
     },
     {
      "input": "0 0 100\n0 0 -100\n0 0 -100\n1 0 0\n0 3\n5",
      "expected": "c=3.0000 h=0.0000"
     }
    ]
   },
   {
    "q": "Напишите ячейку GRU для чисел. z = сигмоида(w · x + u · h + b), r — так же со своими весами, n = tanh(w · x + u · (r · h) + b) с третьим набором. Новое состояние h = (1 − z) · h + z · n.\n\nВходные данные:\nТри строки по три дробных числа w, u, b (от -100 до 100): для z, r и n.\nЧетвёртая строка — начальное h (от -1 до 1).\nПятая строка — от 1 до 50 чисел x через пробел (от -1 до 1).\n\nВыходные данные:\nСостояние после каждого шага, по одному в строке, четыре знака после точки, ноль без минуса.",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\ndef sigmoid(z):\n    return 1 / (1 + math.exp(-z))\n\n(wz, uz, bz), (wr, ur, br), (wn, un, bn) = [tuple(map(float, input().split())) for _ in range(3)]\nh = float(input())\nfor x in map(float, input().split()):\n    z = sigmoid(wz * x + uz * h + bz)\n    r = sigmoid(wr * x + ur * h + br)\n    n = math.tanh(wn * x + un * (r * h) + bn)\n    h = (1 - z) * h + z * n\n    print(f\"{round(h, 4) + 0.0:.4f}\")",
    "method": "Новое состояние — смесь старого и нового с долями 1 − z и z. В первом примере ворота открыты наполовину, новое содержание равно нулю, и память каждый раз уменьшается вдвое. Во втором z близко к нулю: состояние просто сохраняется.",
    "tests": [
     {
      "input": "0 0 0\n0 0 0\n0 0 0\n1\n1 1 1",
      "expected": "0.5000\n0.2500\n0.1250"
     },
     {
      "input": "0 0 -100\n0 0 0\n1 1 1\n0.3\n1 -1",
      "expected": "0.3000\n0.3000"
     },
     {
      "input": "0 0 100\n0 0 100\n1 1 0\n0\n1 0",
      "expected": "0.7616\n0.6420"
     }
    ]
   },
   {
    "q": "Посчитайте внимание одного запроса. Оценка места — скалярное произведение запроса и ключа, делённое на корень из длины ключа d. Веса — softmax по открытым местам, у закрытых маской вес 0. Ответ — сумма значений, умноженных на веса.\n\nВходные данные:\nПервая строка — целые d (от 1 до 64) и n (от 1 до 50) через пробел.\nВторая строка — запрос, d дробных чисел.\nДалее n строк: d чисел ключа, одно число — значение, и маска: 1 — место открыто, 0 — закрыто. Хотя бы одно место открыто.\n\nВыходные данные:\nПервая строка — веса через пробел. Вторая — «Ответ: 15.0000». Всюду четыре знака после точки.",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nd, n = map(int, input().split())\nq = np.array(input().split(), dtype=float)\nrows = np.array([input().split() for _ in range(n)], dtype=float)\nK, V, opened = rows[:, :d], rows[:, d], rows[:, d + 1] == 1\ns = np.where(opened, K @ q / np.sqrt(d), -np.inf)\nw = np.exp(s - s.max())\nw = w / w.sum()\nprint(\" \".join(f\"{v:.4f}\" for v in w))\nprint(f\"Ответ: {w @ V:.4f}\")",
    "method": "Экспонента от минус бесконечности равна нулю, поэтому закрытое место не получает веса и не портит сумму. Просто обнулить оценку было бы ошибкой: e в степени 0 — это единица.",
    "tests": [
     {
      "input": "1 3\n0\n5 10 1\n7 20 1\n9 99 0",
      "expected": "0.5000 0.5000 0.0000\nОтвет: 15.0000"
     },
     {
      "input": "4 2\n2 0 0 0\n1 0 0 0 1 1\n0 1 0 0 0 1",
      "expected": "0.7311 0.2689\nОтвет: 0.7311"
     },
     {
      "input": "2 2\n1 1\n50 50 3 0\n0 0 7 1",
      "expected": "0.0000 1.0000\nОтвет: 7.0000"
     }
    ]
   },
   {
    "q": "Покажите самовнимание: на какие слова фразы смотрит каждое слово. Пусть запросы, ключи и значения — сами векторы слов. Оценки — X @ X.T / √d, веса — softmax каждой строки.\n\nВходные данные:\nПервая строка — число слов n (от 1 до 20).\nДалее n строк: слово и его вектор из d целых чисел (d от 1 до 16, числа от -20 до 20). Слова не повторяются.\n\nВыходные данные:\nДля каждого слова строка «кот: 0.12 0.02 0.87 -> он»: веса всех слов по порядку с двумя знаками и слово с наибольшим весом (при равенстве — первое).",
    "lang": "python",
    "starter": "",
    "solution": "import numpy as np\n\nwords, rows = [], []\nfor _ in range(int(input())):\n    word, *nums = input().split()\n    words.append(word)\n    rows.append(nums)\nX = np.array(rows, dtype=float)\ns = X @ X.T / np.sqrt(X.shape[1])\nw = np.exp(s - s.max(axis=1, keepdims=True))\nw = w / w.sum(axis=1, keepdims=True)\nfor word, line, score in zip(words, w, s):\n    print(f\"{word}:\", \" \".join(f\"{v:.2f}\" for v in line), \"->\", words[score.argmax()])",
    "method": "Строка матрицы — взгляд одного слова на все. keepdims=True сохраняет столбец, чтобы деление шло по строкам. В настоящей сети векторы сначала умножают на три разные матрицы весов: для запросов, ключей и значений.",
    "tests": [
     {
      "input": "3\nкот 2 0 0 0\nспит 0 2 0 0\nон 4 0 0 0",
      "expected": "кот: 0.12 0.02 0.87 -> он\nспит: 0.11 0.79 0.11 -> спит\nон: 0.02 0.00 0.98 -> он"
     },
     {
      "input": "2\nкот 2 0 0 0\nспит 0 2 0 0",
      "expected": "кот: 0.88 0.12 -> кот\nспит: 0.12 0.88 -> спит"
     },
     {
      "input": "1\nда 1",
      "expected": "да: 1.00 -> да"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему в сеть не подают просто номер слова?",
    "o": [
     "Величина номера ничего не говорит о смысле",
     "Сеть не умеет работать с целыми числами",
     "Номера слов меняются на каждом шаге",
     "Номеров в словаре не хватит на все слова"
    ],
    "a": 0,
    "e": "Слово 20 не вдвое больше слова 10, поэтому номер заменяют вектором."
   },
   {
    "q": "Что такое таблица эмбеддингов?",
    "o": [
     "Обучаемая матрица: строка — вектор слова",
     "Список всех предложений обучающего текста",
     "Частоты слов, посчитанные до обучения",
     "Готовый перевод слов на другой язык"
    ],
    "a": 0,
    "e": "Эмбеддинг берут по номеру строки, а числа таблицы подправляет обучение."
   },
   {
    "q": "Что хранит скрытое состояние RNN?",
    "o": [
     "Полную копию всех прошлых входов",
     "Правильные ответы для проверки",
     "Номера всех слов словаря",
     "Краткое содержание уже прочитанной части"
    ],
    "a": 3,
    "e": "Состояние обновляется на каждом шаге из входа и прошлого состояния."
   },
   {
    "q": "Почему простая RNN плохо помнит далёкое начало текста?",
    "o": [
     "У неё разные веса на каждом шаге чтения",
     "Она читает текст только с конца к началу",
     "Градиент проходит много умножений и затухает",
     "Словарь не вмещает первые слова текста"
    ],
    "a": 2,
    "e": "Произведение многих чисел меньше единицы быстро становится почти нулём."
   },
   {
    "q": "Для чего нужны ворота забывания в LSTM?",
    "o": [
     "Удаляют из словаря редкие слова",
     "Решают, какую часть старой памяти оставить",
     "Случайно отключают нейроны при обучении",
     "Уменьшают скорость обучения со временем"
    ],
    "a": 1,
    "e": "Значение около 1 сохраняет память, около 0 — стирает."
   },
   {
    "q": "Чем GRU отличается от LSTM?",
    "o": [
     "У неё двое ворот и нет отдельной памяти",
     "У неё больше весов при том же состоянии",
     "Она не использует прошлое состояние",
     "Она работает только с картинками"
    ],
    "a": 0,
    "e": "У GRU три набора весов против четырёх у LSTM, поэтому она легче."
   },
   {
    "q": "Что делает обрезка градиента?",
    "o": [
     "Уменьшает слишком длинный вектор, сохраняя направление",
     "Удаляет последние слои сети при переобучении",
     "Отбрасывает короткие тексты из обучения",
     "Заменяет отрицательные градиенты нулями"
    ],
    "a": 0,
    "e": "Она защищает от взрыва градиента, но не от затухания."
   },
   {
    "q": "Что получится, если сложить веса внимания одного запроса?",
    "o": [
     "Единица",
     "Ноль",
     "Число слов",
     "Длина ключа"
    ],
    "a": 0,
    "e": "Веса выдаёт softmax, поэтому их сумма всегда равна 1."
   },
   {
    "q": "Зачем закрывать заполнители маской?",
    "o": [
     "Чтобы увеличить длину каждого текста",
     "Чтобы выучить вектор редкого слова",
     "Чтобы слова шли в обратном порядке",
     "Чтобы внимание не уходило на пустые места"
    ],
    "a": 3,
    "e": "Оценка «минус бесконечность» даёт вес 0, и пустые места не влияют на ответ."
   },
   {
    "q": "Чего само внимание не учитывает без дополнительных средств?",
    "o": [
     "Порядка слов",
     "Похожести запроса и ключа",
     "Значений открытых мест",
     "Слов в начале фразы"
    ],
    "a": 0,
    "e": "Если переставить слова, веса просто переставятся вместе с ними."
   }
  ]
 }
]);
