addLessons("security", [
 {
  "id": "se-3-5",
  "body": "## Чужая строка управляет сервером\nSQL, HTML и команды — не единственные места, где чужие данные становятся управлением. В этом уроке посетитель выбирает **файл**, **адрес** или **объект**, с которым работает сервер. Во всех трёх случаях спасает один подход: не искать плохое, а разрешать известное хорошее.\n\n## Path Traversal: выход из папки\nСайт отдаёт документы по имени из адреса. Имя приклеивают к папке, и кажется, что наружу не выйти:\n```python\nfrom pathlib import Path\n\nBASE = Path(\"/srv/files\")\n\ndef path_bad(name):\n    return BASE / name            # опасно\n\nprint(path_bad(\"report.pdf\"))         # /srv/files/report.pdf\nprint(path_bad(\"../../etc/passwd\"))   # /srv/files/../../etc/passwd\nprint(path_bad(\"/etc/passwd\"))        # /etc/passwd\n```\nДве точки означают «папка выше». Второй путь приводит к `/etc/passwd`. Третий ещё хуже: если справа **абсолютный** путь, левая часть отбрасывается целиком. Так ведёт себя и `os.path.join`.\n\nЭту ошибку называют **Path Traversal** или **Directory Traversal** — «обход каталогов», это два имени одного и того же. Читая файлы, через неё достают настройки с паролями и исходный код. Записывая — подменяют программу.\n\n### Почему не помогает удалить две точки\n```python\nname = \"....//....//etc/passwd\"\nprint(name.replace(\"../\", \"\"))      # ../../etc/passwd\n```\nВырезали кусок, а остаток сложился в то же самое. Ещё бывают `%2e%2e%2f` (точки и черта, закодированные для адреса), обратная косая черта в Windows, символические ссылки.\n\n### Правильная проверка\nСначала вычислить **настоящий** путь, потом проверить, что он внутри папки:\n```python\nimport tempfile\nfrom pathlib import Path\n\ndef safe_path(base, name):\n    base = Path(base).resolve()\n    path = (base / name).resolve()          # убирает .. и раскрывает ссылки\n    if not path.is_relative_to(base):\n        raise PermissionError(\"путь вне папки\")\n    return path\n\nwith tempfile.TemporaryDirectory() as folder:\n    Path(folder, \"a.txt\").write_text(\"привет\", encoding=\"utf-8\")\n    print(safe_path(folder, \"a.txt\").read_text(encoding=\"utf-8\"))      # привет\n    for name in [\"../secret.txt\", \"/etc/passwd\"]:\n        try:\n            safe_path(folder, name)\n        except PermissionError as error:\n            print(error)      # путь вне папки\n```\nСравнивать пути как строки через `startswith` нельзя: `/srv/files-old` тоже начинается с `/srv/files`. Метод `is_relative_to` сравнивает целые части пути.\n\nВо Flask берите `send_from_directory(папка, имя)`: проверка уже внутри. А лучше всего вообще не принимать имя: в адресе стоит номер документа, а имя файла и владелец лежат в базе.\n\n### Архивы\nВнутри архива у файлов тоже есть имена, и имя `../../app.py` при распаковке перезапишет вашу программу. Это называют **Zip Slip**. `zipfile.extractall` в Python убирает из имён две точки сам, а для `tarfile` укажите `filter=\"data\"`: до Python 3.14 безопасный режим не включён по умолчанию. И проверяйте размер до распаковки: архив в несколько килобайт может развернуться в гигабайты.\n\n## Загрузка файлов\nФорма загрузки принимает от незнакомца имя, тип и содержимое. Верить нельзя ничему:\n- **имя** — может содержать путь, быть пустым или совпасть с чужим;\n- **Content-Type** — его написал клиент, там может быть что угодно;\n- **содержимое** — под именем `cat.jpg` может лежать страница со скриптом.\n\nПравила защиты:\n- разрешённые расширения — коротким списком;\n- имя на диске придумывает сервер, исходное хранят в базе только для показа;\n- размер ограничен до чтения: во Flask `app.config[\"MAX_CONTENT_LENGTH\"]`, у Nginx `client_max_body_size`;\n- первые байты файла совпадают с обещанным типом;\n- папка загрузок лежит вне кода и вне папки статики, и из неё ничего не запускается.\n\n```python\nimport secrets\nfrom pathlib import PurePath\n\nSIGNATURES = {\".png\": b\"\\x89PNG\\r\\n\\x1a\\n\", \".jpg\": b\"\\xff\\xd8\\xff\", \".pdf\": b\"%PDF-\"}\n\ndef accept(filename, data):\n    ext = PurePath(filename).suffix.lower()\n    if ext not in SIGNATURES:\n        return \"тип запрещён\"\n    if not data.startswith(SIGNATURES[ext]):\n        return \"содержимое не соответствует имени\"\n    return secrets.token_hex(8) + ext\n\nprint(accept(\"кот.PHP\", b\"<?php\"))                 # тип запрещён\nprint(accept(\"кот.jpg\", b\"<script>\"))              # содержимое не соответствует имени\nprint(accept(\"../../кот.jpg\", b\"\\xff\\xd8\\xff\")[-4:])   # .jpg\n```\nФункция `suffix` берёт только последнее расширение, поэтому `photo.jpg.php` будет отклонён, а путь из имени просто не используется.\n\nПервые байты — не доказательство: после них можно дописать что угодно. Картинки надёжнее открыть библиотекой Pillow и сохранить заново. Формат SVG — это XML, и внутри может быть скрипт, поэтому его либо запрещают, либо отдают только на скачивание.\n\nЧужие файлы отдают так, чтобы браузер их не исполнял:\n```text\nContent-Type: application/octet-stream\nContent-Disposition: attachment; filename=\"file.pdf\"\nX-Content-Type-Options: nosniff\n```\n`attachment` означает «скачать, а не показать». Крупные сайты держат загрузки на отдельном домене: даже если скрипт выполнится, cookie основного сайта ему недоступны.\n\nГотовая функция `secure_filename` из Werkzeug чистит имя, но русские буквы выбрасывает целиком:\n```python\nfrom werkzeug.utils import secure_filename\n\nprint(secure_filename(\"../../etc/passwd\"))      # etc_passwd\nprint(secure_filename(\"Отчёт.pdf\"))             # pdf\n```\nДва разных отчёта получат одно имя `pdf`. Ещё одна причина придумывать имя самим.\n\n## SSRF: сервер идёт по чужому адресу\n**SSRF** (Server-Side Request Forgery, подделка запроса со стороны сервера) возникает, когда сервер скачивает то, на что указал посетитель: картинку по ссылке, вебхук, предпросмотр страницы.\n\nСервер стоит **внутри** вашей сети, и ему доступно то, что закрыто снаружи: база, админка на `127.0.0.1`, соседние контейнеры. В облаках особенно важен адрес `169.254.169.254`: там служба метаданных выдаёт временные ключи от облака.\n```python\ndef preview_bad(url, fetch):\n    return fetch(url)                    # опасно: адрес выбрал посетитель\n\nfake_network = {\"http://127.0.0.1:8080/admin\": \"список пользователей\"}\nprint(preview_bad(\"http://127.0.0.1:8080/admin\", fake_network.get))      # список пользователей\n```\n\n### Защита\nЕсли адресатов мало, держите **список разрешённых узлов**, и на этом всё. Если нужно ходить по любым сайтам, проверяют IP-адрес, а не имя: за красивым именем может стоять внутренний адрес.\n```python\nimport ipaddress\n\ndef is_public(text):\n    ip = ipaddress.ip_address(text)\n    ip = getattr(ip, \"ipv4_mapped\", None) or ip      # ::ffff:127.0.0.1 -> 127.0.0.1\n    return ip.is_global and not ip.is_multicast\n\nfor text in [\"8.8.8.8\", \"127.0.0.1\", \"10.0.0.5\", \"169.254.169.254\", \"::1\", \"::ffff:127.0.0.1\"]:\n    print(text, is_public(text))\n# 8.8.8.8 True\n# 127.0.0.1 False\n# 10.0.0.5 False\n# 169.254.169.254 False\n# ::1 False\n# ::ffff:127.0.0.1 False\n```\nМодуль `ipaddress` знает все служебные диапазоны. Не пишите проверку по началу строки: адрес `127.0.0.1` можно записать как `2130706433` или `127.1`, и система его поймёт.\n\nПолная последовательность:\n- разобрать адрес, разрешить только `https` (или ещё `http`) и обычные порты;\n- получить **все** IP узла через `socket.getaddrinfo` и проверить каждый;\n- соединяться именно с проверенным IP. Если спросить DNS второй раз, ответ может оказаться другим, этот приём называют DNS rebinding;\n- отключить автоматические перенаправления (`allow_redirects=False` в `requests`) или проверять каждый новый адрес заново;\n- задать таймаут и предел размера, не показывать посетителю сырой ответ и текст ошибки.\n\nКод легко ошибается, поэтому второй рубеж ставят в сети: фаервол запрещает серверу приложений ходить во внутренние адреса, которые ему не нужны.\n\n## Insecure Deserialization: опасное восстановление объектов\nСериализация превращает объект в байты, десериализация возвращает его. JSON хранит только данные. А `pickle` хранит **указания**, как построить объект, и в них можно вписать вызов любой функции:\n```python\nimport pickle\n\nclass Surprise:\n    def __reduce__(self):                  # «чтобы восстановить меня, вызови print»\n        return (print, (\"код выполнился\",))\n\ndata = pickle.dumps(Surprise())\npickle.loads(data)      # код выполнился\n```\nВместо безобидного `print` может стоять что угодно. Класс `Surprise` читающей программе не нужен: достаточно самих байтов. Проверить результат после `loads` поздно, код уже отработал.\n\nПравило простое: `pickle.loads` — только для данных, которые создала ваша программа и никто не мог изменить. Cookie, загруженный файл, тело запроса, сообщение из очереди, открытой другим, — не такие данные.\n\nРодственники `pickle`:\n- `yaml.load(text, Loader=yaml.UnsafeLoader)` тоже создаёт объекты, берите `yaml.safe_load`;\n- `shelve`, `joblib.load`, старые файлы моделей `.pkl` и `.pt` внутри используют pickle. Не открывайте модели из неизвестных мест, для весов есть формат safetensors;\n- `eval` вместо разбора данных. Для простых значений есть `ast.literal_eval`, для обмена — JSON.\n\n```python\nimport yaml\n\nprint(yaml.safe_load(\"имя: Анна\\nвозраст: 30\"))      # {'имя': 'Анна', 'возраст': 30}\ntry:\n    yaml.safe_load(\"!!python/object/apply:os.getcwd []\")\nexcept yaml.YAMLError as error:\n    print(type(error).__name__)      # ConstructorError\n```\n\n### Чем заменить\nБерите JSON и **проверяйте содержимое**: типы, границы, лишние поля. Удобнее всего Pydantic, он знаком вам по FastAPI. Если данные уходят к клиенту и возвращаются, подпишите их HMAC и проверьте подпись **до** разбора. Но и с подписью pickle не нужен: утечёт ключ — и вместо чужих данных выполнится чужой код.\n\n## Как проверить\n- Поищите в коде `open(`, `/ name`, `os.path.join`, `extractall`, `requests.get`, `urlopen`, `pickle`, `yaml.load`, `eval(`. У каждого найденного места спросите: откуда пришла эта строка?\n- Напишите тесты с именами `../x`, `/etc/passwd`, пустой строкой, с адресами `http://127.0.0.1` и `http://169.254.169.254` и убедитесь в отказе.\n\n> Запускайте программу под пользователем, который читает только свои файлы. Тогда даже найденная дыра покажет немного.\n\n## Типичные ошибки\n- Проверка имени есть, но до декодирования `%2e` или до раскрытия ссылки.\n- `startswith` для путей и адресов.\n- Доверие к заголовку `Content-Type` загруженного файла.\n- Проверили первый адрес, а ответ перенаправил на внутренний.\n- «Pickle лежит в нашей базе, значит, безопасен» — пока никто не записал в базу своё.\n\n## Итоги\n- Путь: сначала `resolve`, потом `is_relative_to`; ещё лучше номер вместо имени.\n- Загрузка: список расширений, своё имя, предел размера, отдельная папка, `nosniff`.\n- SSRF: список узлов или проверка каждого IP через `ipaddress`, контроль перенаправлений, фаервол.\n- `pickle`, `UnsafeLoader` и `eval` не применяют к чужим данным.\n- JSON плюс проверка полей — обычная безопасная замена.",
  "tasks": [
   {
    "q": "Сайт отдаёт файлы из одной папки. Решите, какой путь можно открыть. Настоящие файлы не нужны: работаем только с текстом пути.\n\nВходные данные:\nПервая строка — папка, абсолютный путь в стиле Linux без «..», например /srv/files. Вторая — число запросов n (от 1 до 30). Дальше n строк с именем файла от посетителя.\n\nВыходные данные:\nn строк: упрощённый полный путь, если он лежит внутри папки, иначе «запрет». Сама папка тоже запрещена. Упростить путь (убрать «.» и «..») помогает posixpath.normpath, а сравнить — PurePosixPath.",
    "lang": "python",
    "starter": "",
    "solution": "import posixpath\nfrom pathlib import PurePosixPath\n\nbase = PurePosixPath(input().strip())\nfor _ in range(int(input())):\n    path = PurePosixPath(posixpath.normpath(base / input()))\n    if path != base and path.is_relative_to(base):\n        print(path)\n    else:\n        print(\"запрет\")",
    "method": "Порядок важен: сначала упростить, потом сравнивать. Две точки внутри пути не всегда зло: docs/../a.txt остаётся в папке. Строковое сравнение пропустило бы соседнюю папку /srv/files-old. С настоящими файлами вместо normpath нужен resolve, потому что он раскрывает и ссылки.",
    "tests": [
     {
      "input": "/srv/files\n4\ndocs/../a.txt\n../files-old/b.txt\n/etc/passwd\n../../etc/passwd",
      "expected": "/srv/files/a.txt\nзапрет\nзапрет\nзапрет"
     },
     {
      "input": "/srv/files\n2\n.\n./2026/report.pdf",
      "expected": "запрет\n/srv/files/2026/report.pdf"
     },
     {
      "input": "/data\n1\n..data/x",
      "expected": "/data/..data/x"
     }
    ]
   },
   {
    "q": "Перед запросом к чужому адресу сервер проверяет IP. Назовите причину отказа.\n\nВходные данные:\nПервая строка — число адресов n (от 1 до 30). Дальше n строк: адрес IPv4 или IPv6 либо любой другой текст.\n\nВыходные данные:\nn строк, первый подходящий вариант: «не адрес» (текст не разбирается как IP), «свой компьютер» (loopback), «служебный» (link-local, например метаданные облака), «внутренняя сеть» (любой другой адрес, который не is_global), «можно».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\n\ndef verdict(text):\n    try:\n        ip = ipaddress.ip_address(text)\n    except ValueError:\n        return \"не адрес\"\n    if ip.is_loopback:\n        return \"свой компьютер\"\n    if ip.is_link_local:\n        return \"служебный\"\n    if not ip.is_global:\n        return \"внутренняя сеть\"\n    return \"можно\"\n\nfor _ in range(int(input())):\n    print(verdict(input().strip()))",
    "method": "Порядок проверок — от частного к общему: 127.0.0.1 и 169.254.169.254 тоже не глобальные и попали бы в общую группу. Запись 127.1 модуль не принимает, хотя операционная система её понимает, поэтому «не адрес» тоже означает отказ.",
    "tests": [
     {
      "input": "5\n127.0.0.1\n169.254.169.254\n10.1.2.3\n8.8.8.8\n127.1",
      "expected": "свой компьютер\nслужебный\nвнутренняя сеть\nможно\nне адрес"
     },
     {
      "input": "3\n::1\nfd00::5\n2001:4860:4860::8888",
      "expected": "свой компьютер\nвнутренняя сеть\nможно"
     },
     {
      "input": "2\nfe80::1\n192.168.0.10",
      "expected": "служебный\nвнутренняя сеть"
     }
    ]
   },
   {
    "q": "В коде нашли три опасных вызова:\n1) yaml.load(text, Loader=yaml.UnsafeLoader)\n2) pickle.loads(request.data)\n3) eval(text), где text — запись вроде [1, 2, 'a']\nЧем заменить каждый? Для второго данные теперь приходят в JSON.\n\nЧто нужно написать:\nТри строки — вызовы функций на замену, с именем модуля и тем же аргументом (text, request.data, text).",
    "lang": "text",
    "starter": "",
    "solution": "yaml.safe_load(text)\njson.loads(request.data)\nast.literal_eval(text)",
    "method": "Все три замены умеют строить только простые данные: числа, строки, списки, словари. Вызвать функцию из них нельзя. Но безопасный разбор не означает верные данные: типы и границы всё равно проверяют.",
    "tests": [
     {
      "check": "lines.length === 3 && /^(1[.)]\\s*)?yaml\\.(safe_load\\(\\s*text\\s*\\)|load\\(\\s*text\\s*,\\s*(Loader\\s*=\\s*)?yaml\\.C?SafeLoader\\s*\\))$/.test(lines[0])",
      "label": "YAML читается безопасно"
     },
     {
      "check": "lines.length === 3 && /^(2[.)]\\s*)?json\\.loads\\(\\s*request\\.data\\s*\\)$/.test(lines[1])",
      "label": "Вместо pickle — json.loads"
     },
     {
      "check": "lines.length === 3 && /^(3[.)]\\s*)?ast\\.literal_eval\\(\\s*text\\s*\\)$/.test(lines[2])",
      "label": "Вместо eval — literal_eval"
     }
    ]
   },
   {
    "q": "Посетители загружают файлы. Проверьте имя и придумайте безопасное имя для диска.\n\nВходные данные:\nПервая строка — разрешённые расширения через пробел, строчными буквами и без точки. Вторая — число файлов n (от 1 до 30). Дальше n строк с именами (имя может содержать пробелы и косые черты).\n\nВыходные данные:\nn строк. Расширение — то, что стоит после последней точки в имени; регистр не важен. Если точки нет или расширение не разрешено — «запрещён». Иначе новое имя: file, номер принятого файла из четырёх цифр (0001, 0002…), точка и расширение строчными буквами.",
    "lang": "python",
    "starter": "",
    "solution": "allowed = set(input().split())\nnumber = 0\nfor _ in range(int(input())):\n    _, dot, ext = input().strip().rpartition(\".\")\n    ext = ext.lower()\n    if dot and ext in allowed:\n        number += 1\n        print(f\"file{number:04d}.{ext}\")\n    else:\n        print(\"запрещён\")",
    "method": "От исходного имени остаётся только проверенное расширение, поэтому ни путь, ни пробелы, ни два файла с одним именем не страшны. Считать надо последнее расширение: photo.jpg.php — это php. В настоящем сервисе вместо номера берут случайное имя, чтобы соседние файлы не угадывались.",
    "tests": [
     {
      "input": "jpg png\n4\n../../кот.JPG\nphoto.jpg.php\nmy photo.png\nREADME",
      "expected": "file0001.jpg\nзапрещён\nfile0002.png\nзапрещён"
     },
     {
      "input": "pdf\n2\n.pdf\nотчёт.pdf",
      "expected": "file0001.pdf\nfile0002.pdf"
     },
     {
      "input": "txt\n1\na.html",
      "expected": "запрещён"
     }
    ]
   },
   {
    "q": "Проверьте, что содержимое файла соответствует расширению. Тип узнаём по первым байтам.\n\nВходные данные:\nПервая строка — число файлов n (от 1 до 30). Дальше n строк: имя файла без пробелов и начало файла в шестнадцатеричном виде (чётное число цифр).\nСигнатуры: png — 89504e470d0a1a0a; jpg и jpeg — ffd8ff; pdf — 255044462d; gif — 474946383761 или 474946383961.\n\nВыходные данные:\nn строк: «верно», если начало подходит к расширению; «внутри другой тип: T», если подходит к другому типу (T — png, jpg, pdf или gif); «неизвестное содержимое», если не подходит ни к чему. Регистр расширения не важен.",
    "lang": "python",
    "starter": "",
    "solution": "SIGNATURES = {\n    \"png\": [\"89504e470d0a1a0a\"],\n    \"jpg\": [\"ffd8ff\"],\n    \"pdf\": [\"255044462d\"],\n    \"gif\": [\"474946383761\", \"474946383961\"],\n}\n\ndef real_type(data):\n    for kind, starts in SIGNATURES.items():\n        if any(data.startswith(bytes.fromhex(s)) for s in starts):\n            return kind\n    return None\n\nfor _ in range(int(input())):\n    name, text = input().split()\n    ext = name.rpartition(\".\")[2].lower()\n    if ext == \"jpeg\":\n        ext = \"jpg\"\n    kind = real_type(bytes.fromhex(text))\n    if kind is None:\n        print(\"неизвестное содержимое\")\n    elif kind == ext:\n        print(\"верно\")\n    else:\n        print(\"внутри другой тип:\", kind)",
    "method": "Тип определяют по байтам, а расширение лишь сравнивают с ним. У одного типа бывает несколько сигнатур и несколько расширений. Проверка первых байтов отсеивает ошибки и грубую подделку, но не гарантирует, что дальше нет сюрпризов.",
    "tests": [
     {
      "input": "3\ncat.JPEG ffd8ffe000104a46\ndoc.pdf 89504e470d0a1a0a0000\npage.png 3c68746d6c3e",
      "expected": "верно\nвнутри другой тип: png\nнеизвестное содержимое"
     },
     {
      "input": "2\na.gif 4749463839610100\na.gif 4749463838610100",
      "expected": "верно\nнеизвестное содержимое"
     },
     {
      "input": "1\nscript.php 255044462d312e37",
      "expected": "внутри другой тип: pdf"
     }
    ]
   },
   {
    "q": "Проверьте архив до распаковки: имена файлов и их размер.\n\nВходные данные:\nПервая строка — предел размера после распаковки и наибольшая степень сжатия (целые числа). Вторая — число файлов n (от 1 до 50). Дальше n строк: размер в архиве, размер после распаковки (целые от 0) и имя файла.\n\nВыходные данные:\nОдна строка. Файлы проверяют по порядку, и первая найденная беда останавливает проверку: «опасное имя: имя», если имя начинается с «/» или среди его частей между «/» есть «..»; «подозрительное сжатие: имя», если размер после распаковки больше размера в архиве, умноженного на степень. Если таких файлов нет, но сумма размеров после распаковки больше предела — «слишком много данных: S». Иначе «можно распаковать: S», где S — сумма.",
    "lang": "python",
    "starter": "",
    "solution": "limit, ratio = map(int, input().split())\ntotal = 0\nproblem = None\n\nfor _ in range(int(input())):\n    packed, size, name = input().split(maxsplit=2)\n    packed, size = int(packed), int(size)\n    if problem:\n        continue\n    if name.startswith(\"/\") or \"..\" in name.split(\"/\"):\n        problem = f\"опасное имя: {name}\"\n    elif size > packed * ratio:\n        problem = f\"подозрительное сжатие: {name}\"\n    total += size\n\nif problem:\n    print(problem)\nelif total > limit:\n    print(\"слишком много данных:\", total)\nelse:\n    print(\"можно распаковать:\", total)",
    "method": "Две точки ищут как отдельную часть пути: имя «отчёт..txt» безобидно. Размеры берут из оглавления архива, а оно может врать, поэтому в настоящем коде при распаковке считают и реально записанные байты.",
    "tests": [
     {
      "input": "1000 100\n3\n10 200 docs/a.txt\n20 300 отчёт..txt\n5 100 b.txt",
      "expected": "можно распаковать: 600"
     },
     {
      "input": "1000 100\n2\n10 200 docs/../../app.py\n1 900 bomb.txt",
      "expected": "опасное имя: docs/../../app.py"
     },
     {
      "input": "1000 100\n3\n10 900 a.txt\n10 900 b.txt\n1 50 c.txt",
      "expected": "слишком много данных: 1850"
     }
    ]
   },
   {
    "q": "Напишите защиту от SSRF. DNS заменяет таблица из входных данных.\n\nВходные данные:\nПервая строка — число записей DNS k (от 0 до 20). Дальше k строк: имя узла и один или несколько его IP через пробел. Затем число адресов n (от 1 до 20) и n строк с URL.\n\nВыходные данные:\nn строк, первая подходящая причина: «схема» — схема не https; «порт» — порт указан и не равен 443; «узел не найден» — узел не является IP-адресом и его нет в таблице; «внутренний адрес» — хотя бы один IP узла не is_global; «можно».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\nfrom urllib.parse import urlsplit\n\ndns = {}\nfor _ in range(int(input())):\n    name, *ips = input().split()\n    dns[name.lower()] = ips\n\ndef addresses(host):\n    try:\n        return [ipaddress.ip_address(host)]\n    except ValueError:\n        return [ipaddress.ip_address(text) for text in dns.get(host, [])]\n\ndef verdict(url):\n    parts = urlsplit(url)\n    if parts.scheme != \"https\":\n        return \"схема\"\n    if parts.port not in (None, 443):\n        return \"порт\"\n    ips = addresses(parts.hostname or \"\")\n    if not ips:\n        return \"узел не найден\"\n    if not all(ip.is_global for ip in ips):\n        return \"внутренний адрес\"\n    return \"можно\"\n\nfor _ in range(int(input())):\n    print(verdict(input().strip()))",
    "method": "Проверяются все адреса узла: если хотя бы один внутренний, соединение может пойти именно к нему. Имя само по себе ни о чём не говорит: files.example указывает внутрь сети. В настоящем коде соединяться нужно с уже проверенным IP, а перенаправление проверять заново той же функцией.",
    "tests": [
     {
      "input": "3\nsite.example 8.8.8.8\nfiles.example 10.0.0.7\nmixed.example 1.1.1.1 127.0.0.1\n4\nhttps://site.example/a.png\nhttps://files.example/a.png\nhttps://mixed.example:443/\nhttp://site.example/",
      "expected": "можно\nвнутренний адрес\nвнутренний адрес\nсхема"
     },
     {
      "input": "0\n3\nhttps://169.254.169.254/latest/\nhttps://unknown.example/\nhttps://8.8.8.8:8080/",
      "expected": "внутренний адрес\nузел не найден\nпорт"
     },
     {
      "input": "1\nSite.Example 9.9.9.9\n2\nhttps://SITE.example/\nfile:///etc/passwd",
      "expected": "можно\nсхема"
     }
    ]
   },
   {
    "q": "Корзину раньше хранили в cookie через pickle. Теперь это JSON, но его содержимое тоже надо проверить.\n\nВходные данные:\nОдна строка — текст cookie.\n\nВыходные данные:\nЕсли всё верно — «товаров: K», где K — сумма количеств. Иначе одна строка «отказ: » и первая подходящая причина: «не JSON»; «нужен список», если это не список; «слишком много позиций», если их больше 3; «позиция N», если позиция номер N (с единицы) неверна. Верная позиция — объект ровно с двумя ключами id и count, оба значения целые (true и false не годятся), id от 1, count от 1 до 99.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef is_int(value, low, high=None):\n    return type(value) is int and value >= low and (high is None or value <= high)\n\ndef check(text):\n    try:\n        cart = json.loads(text)\n    except ValueError:\n        return \"отказ: не JSON\"\n    if not isinstance(cart, list):\n        return \"отказ: нужен список\"\n    if len(cart) > 3:\n        return \"отказ: слишком много позиций\"\n    total = 0\n    for number, item in enumerate(cart, 1):\n        if not isinstance(item, dict) or set(item) != {\"id\", \"count\"} \\\n                or not is_int(item[\"id\"], 1) or not is_int(item[\"count\"], 1, 99):\n            return f\"отказ: позиция {number}\"\n        total += item[\"count\"]\n    return f\"товаров: {total}\"\n\nprint(check(input()))",
    "method": "JSON не выполняет код, но данные остаются чужими: отрицательное количество превратило бы покупку в возврат денег. В Python True считается целым числом, поэтому тип сравнивают точно. На практике то же делает модель Pydantic, здесь полезно увидеть проверки своими глазами.",
    "tests": [
     {
      "input": "[{\"id\": 5, \"count\": 2}, {\"id\": 7, \"count\": 1}]",
      "expected": "товаров: 3"
     },
     {
      "input": "[{\"id\": 5, \"count\": 2}, {\"id\": 7, \"count\": -1}]",
      "expected": "отказ: позиция 2"
     },
     {
      "input": "{\"id\": 5, \"count\": 2}",
      "expected": "отказ: нужен список"
     }
    ]
   },
   {
    "q": "Сервер отдаёт загруженные посетителями файлы. Подберите заголовки, чтобы чужой файл не выполнился как страница.\n\nВходные данные:\nПервая строка — число файлов n (от 1 до 20). Дальше n строк — имя файла на диске: латинские буквы, цифры, дефис и расширение.\n\nВыходные данные:\nДля каждого файла одна строка из двух частей через точку с запятой и пробел: тип и способ показа. Расширения png, jpg и pdf (регистр не важен) показывают в браузере: image/png; inline, image/jpeg; inline, application/pdf; inline. Всё остальное, включая svg и html, только скачивают: application/octet-stream; attachment. Последней строкой всего вывода напечатайте X-Content-Type-Options: nosniff.",
    "lang": "javascript",
    "starter": "",
    "solution": "const types = new Map([\n  [\"png\", \"image/png\"],\n  [\"jpg\", \"image/jpeg\"],\n  [\"pdf\", \"application/pdf\"],\n]);\nconst n = Number(prompt());\nfor (let i = 0; i < n; i++) {\n  const ext = prompt().split(\".\").pop().toLowerCase();\n  const type = types.get(ext);\n  console.log(type ? `${type}; inline` : \"application/octet-stream; attachment\");\n}\nconsole.log(\"X-Content-Type-Options: nosniff\");",
    "method": "Список показываемых типов короткий, остальное скачивается. SVG похож на картинку, но это XML, в котором может быть скрипт. Заголовок nosniff не даёт браузеру передумать и показать файл как HTML. Map вместо обычного объекта избавляет от ловушки: у объекта есть унаследованные имена вроде constructor.",
    "tests": [
     {
      "input": "3\na1.png\nb2.SVG\nc3.JPG",
      "expected": "image/png; inline\napplication/octet-stream; attachment\nimage/jpeg; inline\nX-Content-Type-Options: nosniff"
     },
     {
      "input": "1\npage.html",
      "expected": "application/octet-stream; attachment\nX-Content-Type-Options: nosniff"
     },
     {
      "input": "2\ndoc.pdf\nx.constructor",
      "expected": "application/pdf; inline\napplication/octet-stream; attachment\nX-Content-Type-Options: nosniff"
     }
    ]
   },
   {
    "q": "Внутри папки загрузок могут лежать символические ссылки. Раскройте их так, как это делает resolve, и проверьте, не ведёт ли путь наружу.\n\nВходные данные:\nПервая строка — папка (абсолютный путь без «..», ссылок в нём нет). Вторая — число ссылок k (от 0 до 20). Дальше k строк: полный путь ссылки и абсолютный путь, куда она ведёт. Затем число запросов n (от 1 до 20) и n строк — относительный путь от папки.\n\nВыходные данные:\nn строк. Путь проходят часть за частью: «..» поднимает на папку выше (выше «/» не поднимается), «.» и пустая часть ничего не меняют, обычное имя добавляется, и если получилась ссылка, она заменяется своей целью. Цель тоже может содержать ссылки и раскрывается так же. Если раскрыто больше 10 ссылок, выведите «цикл». Если итог лежит в папке (или это она сама), выведите его, иначе «запрет».",
    "lang": "python",
    "starter": "",
    "solution": "from pathlib import PurePosixPath\n\nbase = PurePosixPath(input().strip())\nlinks = dict(input().split() for _ in range(int(input())))\n\ndef resolve(name):\n    todo = name.split(\"/\")[::-1]\n    path = base\n    opened = 0\n    while todo:\n        part = todo.pop()\n        if part in (\"\", \".\"):\n            continue\n        if part == \"..\":\n            path = path.parent\n            continue\n        path = path / part\n        if str(path) in links:\n            opened += 1\n            if opened > 10:\n                return None\n            todo.extend(links[str(path)].split(\"/\")[::-1])\n            path = PurePosixPath(\"/\")\n    return path\n\nfor _ in range(int(input())):\n    path = resolve(input().strip())\n    if path is None:\n        print(\"цикл\")\n    elif path.is_relative_to(base):\n        print(path)\n    else:\n        print(\"запрет\")",
    "method": "Список todo хранит ещё не пройденные части, следующая — в конце. Встретив ссылку, мы начинаем от корня и ставим части её цели в очередь перед остатком пути. Важно, что «..» применяется после раскрытия ссылки: link/.. ведёт к родителю цели, а не к папке загрузок. Поэтому упрощать путь как текст недостаточно. Предел раскрытий спасает от ссылок по кругу.",
    "tests": [
     {
      "input": "/srv/up\n2\n/srv/up/all /srv/up/2026\n/srv/up/out /etc\n4\nall/a.txt\nout/passwd\nall/../b.txt\nout/../srv/up/c.txt",
      "expected": "/srv/up/2026/a.txt\nзапрет\n/srv/up/b.txt\n/srv/up/c.txt"
     },
     {
      "input": "/srv/up\n2\n/srv/up/x /srv/up/y\n/srv/up/y /srv/up/x\n2\nx/1.txt\nz/../w.txt",
      "expected": "цикл\n/srv/up/w.txt"
     },
     {
      "input": "/srv/up\n1\n/srv/up/old /srv/up-old\n2\nold/a.txt\n../../../..",
      "expected": "запрет\nзапрет"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чему равен Path(\"/srv/files\") / \"/etc/passwd\"?",
    "o": [
     "/srv/files/etc/passwd",
     "/srv/files/passwd",
     "/etc/passwd",
     "Возникнет ошибка PermissionError"
    ],
    "a": 2,
    "e": "Абсолютная правая часть отбрасывает левую, так же работает os.path.join."
   },
   {
    "q": "Как правильно проверить, что путь остался внутри папки?",
    "o": [
     "Вычислить resolve и вызвать is_relative_to",
     "Удалить из имени все вхождения «../»",
     "Проверить, что строка начинается с имени папки",
     "Проверить, что в имени есть расширение"
    ],
    "a": 0,
    "e": "Сначала нужен настоящий путь без двух точек и ссылок, затем сравнение по частям."
   },
   {
    "q": "Почему startswith(\"/srv/files\") плохо проверяет путь?",
    "o": [
     "Он не работает с русскими именами",
     "Он пропустит соседнюю папку /srv/files-old",
     "Он изменяет исходную строку",
     "Он требует прав администратора"
    ],
    "a": 1,
    "e": "Сравнение строк не знает, где кончается часть пути, а is_relative_to знает."
   },
   {
    "q": "Каким данным о загруженном файле можно верить?",
    "o": [
     "Заголовку Content-Type от браузера",
     "Расширению в имени файла",
     "Никаким, всё проверяет сервер",
     "Имени, если оно без пробелов"
    ],
    "a": 2,
    "e": "Имя, тип и содержимое выбирает отправитель, поэтому сервер проверяет их сам."
   },
   {
    "q": "Почему SVG опасно показывать как обычную картинку?",
    "o": [
     "Он занимает слишком много места",
     "Его не понимают современные браузеры",
     "Это XML, в нём может быть скрипт",
     "Он всегда содержит личные данные"
    ],
    "a": 2,
    "e": "SVG с чужим скриптом, открытый на вашем домене, — это XSS."
   },
   {
    "q": "Что такое SSRF?",
    "o": [
     "Браузер жертвы шлёт форму на чужой сайт",
     "Чужой скрипт выполняется на вашей странице",
     "Сервер делает запрос по адресу, который выбрал посетитель",
     "База данных выполняет чужую команду"
    ],
    "a": 2,
    "e": "Сервер стоит внутри сети, и его руками можно достать то, что закрыто снаружи."
   },
   {
    "q": "Чем важен адрес 169.254.169.254?",
    "o": [
     "Это адрес общедоступного сервера DNS",
     "Там облако выдаёт серверу данные и временные ключи",
     "Это адрес самого компьютера, как 127.0.0.1",
     "Там хранятся сертификаты всех сайтов"
    ],
    "a": 1,
    "e": "Служба метаданных доступна только изнутри, поэтому SSRF к ней особенно опасен."
   },
   {
    "q": "Почему после проверки адреса опасны автоматические перенаправления?",
    "o": [
     "Они замедляют загрузку страницы",
     "Ответ может увести запрос на внутренний адрес",
     "Они отключают шифрование TLS",
     "Они меняют метод запроса на DELETE"
    ],
    "a": 1,
    "e": "Проверили один адрес, а запрос ушёл на другой. Каждый переход проверяют заново."
   },
   {
    "q": "Почему нельзя вызывать pickle.loads для чужих данных?",
    "o": [
     "Данные читаются слишком медленно",
     "Формат не поддерживает русские буквы",
     "Результат всегда оказывается строкой",
     "При чтении может выполниться любая функция"
    ],
    "a": 3,
    "e": "В байтах pickle записаны указания, что вызвать, и срабатывают они ещё до проверки результата."
   },
   {
    "q": "Чем безопасно прочитать YAML из чужого файла?",
    "o": [
     "yaml.load с UnsafeLoader",
     "yaml.safe_load и проверкой полей",
     "eval с пустым словарём имён",
     "pickle.loads после проверки размера"
    ],
    "a": 1,
    "e": "safe_load строит только простые данные, а их типы и границы вы проверяете сами."
   }
  ]
 },
 {
  "id": "se-4-1",
  "body": "## Зачем нужны инструменты\nВ прошлых уроках вы находили опасные места глазами. В проекте из сотен файлов это долго, а человек устаёт и пропускает. Часть работы умеют программы:\n- **статический анализ безопасности** (Static Security Analysis, SAST) читает ваш код, не запуская его, и ищет опасные приёмы;\n- **проверка зависимостей** (Dependency Scanning, SCA) сравнивает версии чужих библиотек со списком известных уязвимостей;\n- **поиск секретов** ищет в коде и истории Git пароли и ключи.\n\nИнструменты не заменяют голову. Они находят `shell=True`, но не догадаются, что Анна видит заказы Ивана: контроль доступа проверяют тестами и просмотром кода.\n\nДва слова, которые понадобятся:\n- **ложное срабатывание** — инструмент ругается, а беды нет;\n- **пропуск** — беда есть, а инструмент молчит. «Ничего не найдено» не значит «безопасно».\n\n## Static Security Analysis: как это устроено\nАнализатор превращает текст программы в дерево (AST), с которым вы встречались в модуле `ast`, и ищет в нём узлы нужного вида. Сделаем маленький анализатор сами:\n```python\nimport ast\n\ncode = '''\nimport pickle\ndata = pickle.loads(body)\ntext = \"eval(x)\"      # это строка, а не вызов\nprint(eval(text))\n'''\nfor node in ast.walk(ast.parse(code)):\n    if isinstance(node, ast.Call):\n        name = ast.unparse(node.func)          # узел обратно в текст\n        if name in (\"eval\", \"exec\", \"pickle.loads\"):\n            print(node.lineno, name)\n# 3 pickle.loads\n# 5 eval\n```\n`ast.walk` обходит все узлы, `ast.Call` — это вызов, у него есть `func` (что вызывают), `args` (аргументы по порядку) и `keywords` (именованные, у каждого поля `arg` и `value`). Поиск обычным `grep` нашёл бы ещё и строку `\"eval(x)\"`, а дерево понимает разницу.\n\n## Bandit\n**Bandit** — анализатор именно для Python, с готовыми правилами. Ставят его в окружение разработки:\n```bash\npip install bandit\nbandit -r src\n```\nПроверим файл, где собрано несколько ошибок:\n```python\nimport hashlib\nimport subprocess\n\nPASSWORD = \"qwerty123\"\n\ndef find(db, name):\n    return db.execute(f\"SELECT * FROM users WHERE name = '{name}'\")\n\ndef ping(host):\n    return subprocess.run(f\"ping -c 1 {host}\", shell=True)\n\ndef check(user):\n    assert user.is_admin\n    return hashlib.md5(user.name.encode()).hexdigest()\n```\nОдна из находок выглядит так:\n```text\n>> Issue: [B602:subprocess_popen_with_shell_equals_true] subprocess call with shell=True identified, security issue.\n   Severity: High   Confidence: High\n   CWE: CWE-78 (https://cwe.mitre.org/data/definitions/78.html)\n```\nВсего их шесть. Вот что означает каждая:\n- `B602`, High — команда через оболочку;\n- `B324`, High — слабый хеш MD5;\n- `B608`, Medium — запрос SQL склеен из строк;\n- `B105`, Low — пароль в коде;\n- `B101`, Low — `assert` для проверки прав: с ключом `python -O` все `assert` исчезают;\n- `B404`, Low — сам импорт `subprocess`, просто напоминание.\n\nУ находки две оценки: **Severity** — насколько опасно, **Confidence** — насколько инструмент уверен. CWE — номер в общем каталоге видов ошибок, по нему удобно искать объяснение.\n\nПолезные ключи:\n- `-r папка` — проверить папку со всем содержимым;\n- `-l`, `-ll`, `-lll` — показать от Low, от Medium, только High; то же самое словами: `--severity-level medium`;\n- `-i`, `-ii`, `-iii` — то же для уверенности;\n- `-f json -o report.json` — отчёт для программы;\n- `-x tests` — пропустить папку, `-s B404` — пропустить правило.\n\nЕсли находки есть, bandit завершается с кодом 1, и CI останавливается. Настройки удобно держать в `pyproject.toml`:\n```text\n[tool.bandit]\nexclude_dirs = [\"tests\"]\nskips = [\"B404\"]\n```\nЭтот файл нужно указать явно: `bandit -r . -c pyproject.toml`.\n\n### Если находка ложная\nОтключайте одно правило на одной строке и пишите причину:\n```python\nimport subprocess\n\n# Команда постоянная, чужих данных в ней нет.\nresult = subprocess.run(\"echo a b | wc -w\", shell=True, capture_output=True, text=True)  # nosec B602\nprint(result.stdout.strip())      # 2\n```\nПросто `# nosec` без номера скроет на этой строке **все** будущие находки. А выключить правило для всего проекта, чтобы стало тихо, — верный способ пропустить настоящую беду.\n\n## Semgrep\n**Semgrep** работает со многими языками, и правила для него пишут почти как обычный код. Правило — это YAML:\n```yaml\nrules:\n  - id: no-shell-true\n    languages: [python]\n    severity: ERROR\n    message: Не запускайте команды через shell=True\n    pattern: subprocess.run(..., shell=True, ...)\n```\nТри точки означают «любые аргументы». Имя в верхнем регистре с долларом, например `$DB.execute(...)`, — любое выражение. Если годится один из нескольких образцов, вместо `pattern` пишут `pattern-either` со списком.\n```bash\nsemgrep scan --config rules.yaml src\nsemgrep scan --config p/python --error src\n```\nПервая команда берёт ваши правила, вторая — готовый набор `p/python` из интернета. Ключ `--error` велит вернуть код 1, если что-то нашлось: без него `semgrep scan` сообщит о находках, но вернёт 0, и CI останется зелёным.\n\nСвои правила — главная сила semgrep. Нашли ошибку при разборе кода — опишите её образцом, и она не вернётся.\n\n## Dependency Scanning: чужой код\nВ типичном проекте вашего кода меньше, чем чужого: десяток библиотек тянет за собой ещё полсотни. Уязвимости в них находят постоянно. Каждой дают номер: **CVE** — общий для всех программ, `PYSEC` — для пакетов Python, `GHSA` — в базе GitHub.\n\nЧтобы проверка имела смысл, версии должны быть **закреплены**: `requests==2.32.4`, а не просто `requests`. Иначе сегодня проверили одно, а на сервер завтра встанет другое.\n\n### pip-audit\nИнструмент от сообщества, которое ведёт каталог пакетов Python. Ему нужен интернет.\n```bash\npip install pip-audit\npip-audit -r requirements.txt\n```\nДля файла с одной строкой `jinja2==3.1.5` ответ такой (повторы убраны):\n```text\nName   Version ID              Fix Versions\n------ ------- --------------- ------------\njinja2 3.1.5   PYSEC-2026-1471 3.1.6\n```\nГлавный столбец — последний: в какой версии исправлено. Если уязвимости есть, код завершения 1. Без `-r` проверяется текущее окружение. Ключ `--ignore-vuln НОМЕР` пропускает одну уязвимость, а `--fix` сам поднимает версии; после него обязательно запустите тесты.\n\n### Safety\n**Safety** решает ту же задачу со своей базой уязвимостей компании Safety. Современная команда — `safety scan`, она требует бесплатной регистрации (`safety auth login`). В старых статьях встречается `safety check`: она объявлена устаревшей. Двух инструментов сразу обычно не нужно: для начала хватит `pip-audit`.\n\n### Что делать с находкой\n- Есть исправленная версия — обновиться и запустить тесты. Это почти всегда быстрее, чем рассуждать.\n- Исправления нет — проверить, вызываете ли вы уязвимую часть, найти обход или замену библиотеки.\n- Отложить можно только с записью: номер, причина, срок, ответственный. Исключение без срока живёт вечно.\n\n### Не только уязвимости\nБывают пакеты, созданные ради вреда. Имя отличается на одну букву (`reqeusts`) — это **typosquatting**. Перед `pip install` сверьте имя с официальной документацией, посмотрите на возраст пакета и число выпусков. Файл с хешами защитит от подмены:\n```text\njinja2==3.1.6 --hash=sha256:85ece4451f492d0c13c5dd7c13a64681a86afae63a5f347908daf103ce6d2f67\n```\n`pip install --require-hashes -r requirements.txt` откажется ставить файл с другим хешем. Составлять такие списки руками не нужно, это делает `pip-compile --generate-hashes` из набора pip-tools.\n\n## SBOM: список состава\n**SBOM** (Software Bill of Materials) — перечень всех частей программы с версиями, как состав на упаковке. Когда выходит новость об опасной библиотеке, вопрос «где она у нас?» решается поиском по файлам, а не недельным расследованием.\n\nЕсть два общих формата: **CycloneDX** и **SPDX**. Первый умеет делать `pip-audit`:\n```bash\npip-audit -r requirements.txt -f cyclonedx-json -o sbom.json\n```\nВнутри обычный JSON, нас интересует список `components`:\n```python\nimport json\n\nsbom = json.loads('''{\"bomFormat\": \"CycloneDX\", \"components\": [\n  {\"type\": \"library\", \"name\": \"Jinja2\", \"version\": \"3.1.2\"},\n  {\"type\": \"library\", \"name\": \"MarkupSafe\", \"version\": \"3.0.4\"}]}''')\nfor part in sbom[\"components\"]:\n    print(part[\"name\"].lower(), part[\"version\"])\n# jinja2 3.1.2\n# markupsafe 3.0.4\n```\nВерсии нельзя сравнивать как строки: `\"3.1.10\" < \"3.1.9\"` — истина, потому что сравниваются знаки. Превращайте их в числа:\n```python\ndef numbers(version):\n    return tuple(int(part) for part in version.split(\".\"))\n\nprint(\"3.1.10\" < \"3.1.9\")                       # True\nprint(numbers(\"3.1.10\") < numbers(\"3.1.9\"))     # False\n```\nДля настоящих версий вида `3.1.0rc1` есть класс `Version` из библиотеки `packaging`.\n\nДля образов Docker состав включает и системные пакеты. Его строят при сборке (`docker buildx build --sbom=true`) или отдельными программами, например Syft.\n\n## Всё вместе в CI\nПроверка, о которой надо помнить, не работает. Поэтому её запускает CI на каждый запрос на слияние:\n```yaml\nname: security\non:\n  pull_request:\n  schedule:\n    - cron: \"0 6 * * 1\"\npermissions:\n  contents: read\njobs:\n  scan:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - run: pip install bandit pip-audit\n      - run: bandit -r src -ll\n      - run: pip-audit -r requirements.txt\n```\nЗачем `schedule`: код мог не меняться месяц, а уязвимость в библиотеке нашли вчера. Строка cron означает «каждый понедельник в 6:00 по UTC». `permissions` оставляет заданию только чтение. О новых версиях напомнит Dependabot или Renovate: они сами открывают запросы на обновление.\n\n### Как начать в старом проекте\nПервый запуск покажет сотни находок, и их захочется выключить. Делайте иначе: сначала останавливайте сборку только на High, остальное чините понемногу. Bandit умеет сравнивать с прошлым отчётом (`-b старый.json`) и показывать только новое.\n\n> Договоритесь о правиле: новая находка либо исправлена, либо объяснена в том же запросе на слияние.\n\n## Типичные ошибки\n- Инструмент запускают, но его код завершения ни на что не влияет (`|| true`).\n- Проверяют `requirements.txt` без закреплённых версий.\n- Ставят `# nosec` без номера и причины.\n- Обновляют библиотеки раз в год: прыжок через десять версий ломает всё сразу.\n- Считают зелёную проверку доказательством безопасности.\n\n## Итоги\n- SAST читает ваш код, проверка зависимостей — версии чужого.\n- Bandit: `-r` для папки, `-ll` от Medium, код 1 при находках, `# nosec B602` с причиной.\n- Semgrep: правила похожи на код, в CI нужен `--error`.\n- `pip-audit` показывает номер уязвимости и исправленную версию; `safety scan` — похожий инструмент с регистрацией.\n- SBOM отвечает на вопрос «где у нас эта библиотека».\n- Проверки живут в CI: на каждое изменение и по расписанию.",
  "tasks": [
   {
    "q": "Запустите bandit для папки src со всеми вложенными файлами. Покажите только находки важности Medium и выше, а отчёт в формате JSON сохраните в файл report.json.\n\nЧто нужно написать:\nОдну команду. Порядок ключей любой, подходят короткие и длинные ключи.",
    "lang": "bash",
    "starter": "",
    "solution": "bandit -r src -ll -f json -o report.json",
    "method": "Ключ -r нужен, чтобы зайти в папку, без него bandit пропустит каталог. Две буквы l — это Medium и High вместе. Код завершения останется 1, если находки есть, поэтому команда годится и для CI.",
    "tests": [
     {
      "check": "cmds.length === 1 && /^(python3? -m )?bandit /.test(cmds[0].text) && /\\s(-r|--recursive|-rl{2}|-l{2}r)(\\s|$)/.test(cmds[0].text) && /\\s(\\.\\/)?src\\/?(\\s|$)/.test(cmds[0].text)",
      "label": "Проверяется папка src с вложенными файлами"
     },
     {
      "check": "cmds.length === 1 && /\\s(-ll|-l -l|-rll|-llr|--level --level|--severity-level[ =]medium)(\\s|$)/.test(cmds[0].text)",
      "label": "Важность от Medium"
     },
     {
      "check": "cmds.length === 1 && /\\s(-f\\s*|--format[ =])json(\\s|$)/.test(cmds[0].text) && /\\s(-o\\s*|--output[ =])(\\.\\/)?report\\.json(\\s|$)/.test(cmds[0].text)",
      "label": "Отчёт JSON в report.json"
     }
    ]
   },
   {
    "q": "Напишите решение для CI по отчёту bandit.\n\nВходные данные:\nПервая строка — порог: LOW, MEDIUM или HIGH. Вторая — отчёт в одну строку JSON: объект с ключом results, где лежит список находок. У каждой есть test_id, filename, line_number и issue_severity (LOW, MEDIUM или HIGH).\n\nВыходные данные:\nНаходки с важностью не ниже порога, по одной в строке: «ВАЖНОСТЬ файл:строка правило». Сначала более важные, при равной важности — по имени файла, затем по номеру строки. Последняя строка — «код 1», если такие находки есть, иначе «код 0».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nORDER = {\"LOW\": 1, \"MEDIUM\": 2, \"HIGH\": 3}\nlimit = ORDER[input().strip()]\nresults = json.loads(input())[\"results\"]\n\nfound = [r for r in results if ORDER[r[\"issue_severity\"]] >= limit]\nfound.sort(key=lambda r: (-ORDER[r[\"issue_severity\"]], r[\"filename\"], r[\"line_number\"]))\nfor r in found:\n    print(f\"{r['issue_severity']} {r['filename']}:{r['line_number']} {r['test_id']}\")\nprint(\"код\", 1 if found else 0)",
    "method": "Важность — слова, и по алфавиту они встали бы неправильно: HIGH, LOW, MEDIUM. Словарь превращает их в числа, которые можно и сравнивать, и сортировать. Минус перед числом ставит самые важные находки первыми.",
    "tests": [
     {
      "input": "MEDIUM\n{\"results\": [{\"test_id\": \"B101\", \"filename\": \"a.py\", \"line_number\": 3, \"issue_severity\": \"LOW\"}, {\"test_id\": \"B608\", \"filename\": \"db.py\", \"line_number\": 20, \"issue_severity\": \"MEDIUM\"}, {\"test_id\": \"B602\", \"filename\": \"run.py\", \"line_number\": 9, \"issue_severity\": \"HIGH\"}]}",
      "expected": "HIGH run.py:9 B602\nMEDIUM db.py:20 B608\nкод 1"
     },
     {
      "input": "HIGH\n{\"results\": [{\"test_id\": \"B101\", \"filename\": \"a.py\", \"line_number\": 3, \"issue_severity\": \"LOW\"}]}",
      "expected": "код 0"
     },
     {
      "input": "LOW\n{\"results\": [{\"test_id\": \"B105\", \"filename\": \"b.py\", \"line_number\": 12, \"issue_severity\": \"LOW\"}, {\"test_id\": \"B101\", \"filename\": \"b.py\", \"line_number\": 7, \"issue_severity\": \"LOW\"}, {\"test_id\": \"B404\", \"filename\": \"a.py\", \"line_number\": 30, \"issue_severity\": \"LOW\"}]}",
      "expected": "LOW a.py:30 B404\nLOW b.py:7 B101\nLOW b.py:12 B105\nкод 1"
     }
    ]
   },
   {
    "q": "Напишите маленький анализатор: он находит опасные вызовы в коде Python через модуль ast.\n\nВходные данные:\nТекст программы на Python без ошибок (от 1 до 100 строк), до конца ввода.\n\nВыходные данные:\nПо строке на находку: номер строки, пробел и имя вызова. Опасны вызовы eval, exec, pickle.load, pickle.loads и os.system. Ещё опасен любой вызов с именованным аргументом shell=True: для него напишите имя вызова и « shell=True». Сортировка по номеру строки; на одной строке не больше одной находки. Если находок нет — «чисто».",
    "lang": "python",
    "starter": "",
    "solution": "import ast\nimport sys\n\nDANGER = {\"eval\", \"exec\", \"pickle.load\", \"pickle.loads\", \"os.system\"}\nfound = []\nfor node in ast.walk(ast.parse(sys.stdin.read())):\n    if not isinstance(node, ast.Call):\n        continue\n    name = ast.unparse(node.func)\n    shell = any(k.arg == \"shell\" and isinstance(k.value, ast.Constant) and k.value.value is True\n                for k in node.keywords)\n    if shell:\n        found.append((node.lineno, name + \" shell=True\"))\n    elif name in DANGER:\n        found.append((node.lineno, name))\n\nfor line, name in sorted(found):\n    print(line, name)\nif not found:\n    print(\"чисто\")",
    "method": "Дерево отличает вызов eval(x) от слова eval в строке или комментарии. Обход walk идёт не по порядку строк, поэтому в конце нужна сортировка. Слабое место тоже видно: запись from pickle import loads спрячет вызов от нашего анализатора, настоящие инструменты учитывают импорт.",
    "tests": [
     {
      "input": "import pickle, subprocess\n# eval(x) в комментарии\ndef run(cmd):\n    return subprocess.run(cmd, shell=True)\ndata = pickle.loads(run(\"x\").stdout)",
      "expected": "4 subprocess.run shell=True\n5 pickle.loads"
     },
     {
      "input": "text = \"os.system('ls')\"\nprint(text)\nsubprocess.run([\"ls\"], shell=False)",
      "expected": "чисто"
     },
     {
      "input": "if True:\n    print(eval(\"1 + 1\"))\nexec(\"x = 1\")",
      "expected": "2 eval\n3 exec"
     }
    ]
   },
   {
    "q": "Проверьте файл requirements.txt: можно ли доверять результату проверки зависимостей.\n\nВходные данные:\nСтроки файла до конца ввода (от 1 до 100). Бывают пустые строки, комментарии (начинаются с #, возможно после пробелов) и требования: имя пакета, затем ничего, либо == с версией, либо другое условие (>=, <=, ~=, <, >, !=). После версии через пробел может стоять --hash=…\n\nВыходные данные:\nДля каждого плохого требования строка: «имя: нет версии», «имя: версия не закреплена» (условие не ==, или в версии есть звёздочка). Порядок как в файле. Последняя строка — «закреплено X из Y», где Y — число всех требований.",
    "lang": "python",
    "starter": "",
    "solution": "import re\nimport sys\n\ntotal = good = 0\nfor line in sys.stdin:\n    line = line.strip()\n    if not line or line.startswith(\"#\"):\n        continue\n    total += 1\n    name, rule = re.match(r\"([\\w.-]+)\\s*(\\S*)\", line).groups()\n    if not rule:\n        print(f\"{name}: нет версии\")\n    elif not rule.startswith(\"==\") or \"*\" in rule:\n        print(f\"{name}: версия не закреплена\")\n    else:\n        good += 1\nprint(f\"закреплено {good} из {total}\")",
    "method": "Закреплённой считается только точная версия: >=2.0 и ==2.* сегодня и завтра могут дать разные файлы. Без этого отчёт pip-audit описывает не то, что окажется на сервере. Полный список с зависимостями зависимостей даёт pip-compile.",
    "tests": [
     {
      "input": "# сайт\nflask==3.1.3\nrequests\njinja2>=3.1\n\npydantic==2.*",
      "expected": "requests: нет версии\njinja2: версия не закреплена\npydantic: версия не закреплена\nзакреплено 1 из 4"
     },
     {
      "input": "jinja2==3.1.6 --hash=sha256:85ece445\n  # конец",
      "expected": "закреплено 1 из 1"
     },
     {
      "input": "a-b~=1.4\nc.d",
      "expected": "a-b: версия не закреплена\nc.d: нет версии\nзакреплено 0 из 2"
     }
    ]
   },
   {
    "q": "Напишите свой pip-audit: сравните установленные версии с базой уязвимостей.\n\nВходные данные:\nПервая строка — число пакетов n (от 1 до 50). Дальше n строк вида имя==версия. Затем число уязвимостей m (от 0 до 50) и m строк: номер, имя пакета и версия, в которой исправлено (или «-», если исправления нет). Версии — числа через точку, частей может быть разное количество. Регистр имён не важен.\n\nВыходные данные:\nДля каждой подходящей уязвимости, в порядке базы: «имя версия номер -> исправлено» (имя и версия — как в первом списке). Если исправления нет, вместо версии «нет исправления». Уязвимы версии меньше исправленной; без исправления — все. Если ничего не найдено — «уязвимостей не найдено».",
    "lang": "python",
    "starter": "",
    "solution": "def numbers(version):\n    parts = [int(p) for p in version.split(\".\")]\n    while parts and parts[-1] == 0:\n        parts.pop()\n    return parts\n\npackages = {}\nfor _ in range(int(input())):\n    name, version = input().strip().split(\"==\")\n    packages[name.lower()] = (name, version)\n\nfound = False\nfor _ in range(int(input())):\n    code, name, fixed = input().split()\n    if name.lower() not in packages:\n        continue\n    shown, version = packages[name.lower()]\n    if fixed == \"-\" or numbers(version) < numbers(fixed):\n        found = True\n        print(f\"{shown} {version} {code} -> {'нет исправления' if fixed == '-' else fixed}\")\nif not found:\n    print(\"уязвимостей не найдено\")",
    "method": "Версии сравнивают по числам, а не по знакам: 3.1.10 новее, чем 3.1.9. Нули в конце отбрасываются, иначе 2.0 оказалась бы меньше 2.0.0, хотя это одно и то же. Имена приводят к одному регистру: Jinja2 и jinja2 — один пакет.",
    "tests": [
     {
      "input": "3\nJinja2==3.1.5\nrequests==2.32.10\noldlib==1.0\n3\nDEMO-1 jinja2 3.1.6\nDEMO-2 requests 2.32.9\nDEMO-3 oldlib -",
      "expected": "Jinja2 3.1.5 DEMO-1 -> 3.1.6\noldlib 1.0 DEMO-3 -> нет исправления"
     },
     {
      "input": "1\nflask==2.0\n2\nDEMO-4 flask 2.0.0\nDEMO-5 django 5.0",
      "expected": "уязвимостей не найдено"
     },
     {
      "input": "1\npillow==9.5\n1\nDEMO-6 Pillow 10.0.1",
      "expected": "pillow 9.5 DEMO-6 -> 10.0.1"
     }
    ]
   },
   {
    "q": "Опишите проверку безопасности для GitHub Actions. Она запускается на каждый pull_request и каждый понедельник по расписанию. Права — только чтение содержимого. Задание scan работает на ubuntu-latest: берёт код, ставит bandit и pip-audit, проверяет папку src и файл requirements.txt. Находка любого инструмента должна остановить сборку.\n\nЧто нужно написать:\nФайл .github/workflows/security.yml целиком. Расписание — понедельник, 6:00 UTC.",
    "lang": "yaml",
    "starter": "",
    "solution": "name: security\non:\n  pull_request:\n  schedule:\n    - cron: \"0 6 * * 1\"\npermissions:\n  contents: read\njobs:\n  scan:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with:\n          python-version: \"3.12\"\n      - run: pip install bandit pip-audit\n      - run: bandit -r src -ll\n      - run: pip-audit -r requirements.txt",
    "method": "Звёздочку и пробелы cron берут в кавычки, иначе YAML поймёт строку по-своему. Обе команды возвращают код 1 при находках, и шаг сам становится красным: не прячьте это за continue-on-error или || true. Расписание нужно, потому что база уязвимостей меняется и без ваших изменений в коде.",
    "tests": [
     {
      "check": "y.on && typeof y.on === \"object\" && \"pull_request\" in y.on && Array.isArray(y.on.schedule) && y.on.schedule.some(s => /^0?0 0?6 \\* \\* (1|mon)$/i.test(String(s.cron).trim()))",
      "label": "Запуск на pull_request и по понедельникам в 6:00"
     },
     {
      "check": "[y.permissions, (y.jobs.scan || {}).permissions].some(p => p && p.contents === \"read\" && Object.values(p).every(v => v !== \"write\")) && y.permissions !== \"write-all\" && y.jobs.scan[\"runs-on\"] === \"ubuntu-latest\" && y.jobs.scan.steps.some(s => /^actions\\/checkout@/.test(s.uses || \"\")) && /pip3? install[^\\n]*bandit/.test(y.jobs.scan.steps.map(s => s.run || \"\").join(\"\\n\")) && /pip3? install[^\\n]*pip-audit/.test(y.jobs.scan.steps.map(s => s.run || \"\").join(\"\\n\"))",
      "label": "Только чтение, есть код и установка инструментов"
     },
     {
      "check": "(t => /(^|\\n|&&\\s*|-m )bandit\\s[^\\n]*(-\\w*r\\w*|--recursive)\\b/.test(t) && /bandit\\s[^\\n]*\\bsrc\\b/.test(t) && /(^|\\n|&&\\s*|-m )pip[-_]audit\\s[^\\n]*(-r|--requirement)[ =]?\\s*(\\.\\/)?requirements\\.txt/.test(t) && !/\\|\\|/.test(t) && !/--exit-zero/.test(t))(y.jobs.scan.steps.map(s => s.run || \"\").join(\"\\n\")) && !y.jobs.scan[\"continue-on-error\"] && y.jobs.scan.steps.every(s => !s[\"continue-on-error\"])",
      "label": "Обе проверки запускаются и могут остановить сборку"
     }
    ]
   },
   {
    "q": "Команда договорилась не читать чужие данные через pickle. Опишите это правилом Semgrep с идентификатором no-pickle: оно должно находить вызовы pickle.load и pickle.loads с любыми аргументами в коде Python. Важность — ERROR, сообщение — любое понятное.\n\nЧто нужно написать:\nФайл правил целиком, с ключом rules. Для двух образцов используйте pattern-either.",
    "lang": "yaml",
    "starter": "",
    "solution": "rules:\n  - id: no-pickle\n    languages: [python]\n    severity: ERROR\n    message: Не читайте чужие данные через pickle, используйте JSON\n    pattern-either:\n      - pattern: pickle.loads(...)\n      - pattern: pickle.load(...)",
    "method": "Три точки означают любые аргументы, сколько бы их ни было. pattern-either — это «или»: достаточно одного совпадения. Хорошее сообщение говорит не только «нельзя», но и чем заменить.",
    "tests": [
     {
      "check": "Array.isArray(y.rules) && y.rules.length === 1 && y.rules[0].id === \"no-pickle\" && Array.isArray(y.rules[0].languages) && y.rules[0].languages.some(l => /^(python|py|python3)$/.test(l))",
      "label": "Правило no-pickle для Python"
     },
     {
      "check": "y.rules[0].severity === \"ERROR\" && typeof y.rules[0].message === \"string\" && y.rules[0].message.trim().length >= 10",
      "label": "Важность ERROR и понятное сообщение"
     },
     {
      "check": "[\"pickle.load(...)\", \"pickle.loads(...)\"].every(p => (y.rules[0][\"pattern-either\"] || []).some(x => String(x.pattern || \"\").replace(/\\s/g, \"\") === p))",
      "label": "Оба вызова с любыми аргументами"
     }
    ]
   },
   {
    "q": "Вышла новость об уязвимой библиотеке. По спискам состава (SBOM) найдите, какие приложения затронуты.\n\nВходные данные:\nПервая строка — имя библиотеки и версия, в которой беда исправлена. Вторая — число приложений n (от 1 до 30). Дальше n строк: имя приложения, пробел и его SBOM — объект JSON со списком components (у каждой части есть name и version; самого списка может не быть). Версии — ровно три числа через точку, регистр имён не важен.\n\nВыходные данные:\nСтроки «приложение версия» для приложений, где версия библиотеки меньше исправленной, по алфавиту. Последняя строка — «обновить: K», где K — число таких приложений.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndef numbers(version):\n    return tuple(int(part) for part in version.split(\".\"))\n\nlibrary, fixed = input().split()\naffected = []\nfor _ in range(int(input())):\n    app, text = input().split(\" \", 1)\n    for part in json.loads(text).get(\"components\", []):\n        if part[\"name\"].lower() == library.lower() and numbers(part[\"version\"]) < numbers(fixed):\n            affected.append((app, part[\"version\"]))\n\nfor app, version in sorted(affected):\n    print(app, version)\nprint(\"обновить:\", len(affected))",
    "method": "Делить строку нужно только по первому пробелу: внутри JSON пробелы тоже есть. Без SBOM ответ пришлось бы собирать опросом команд, а библиотека часто приходит как зависимость зависимости, и о ней никто не помнит.",
    "tests": [
     {
      "input": "jinja2 3.1.6\n3\nshop {\"components\": [{\"name\": \"Jinja2\", \"version\": \"3.1.2\"}, {\"name\": \"flask\", \"version\": \"3.1.3\"}]}\nblog {\"components\": [{\"name\": \"jinja2\", \"version\": \"3.1.10\"}]}\napi {\"components\": [{\"name\": \"jinja2\", \"version\": \"3.0.9\"}]}",
      "expected": "api 3.0.9\nshop 3.1.2\nобновить: 2"
     },
     {
      "input": "log4x 2.17.1\n2\nmail {\"components\": []}\nsite {\"bomFormat\": \"CycloneDX\"}",
      "expected": "обновить: 0"
     },
     {
      "input": "urllib3 2.5.0\n1\nbot {\"components\": [{\"name\": \"urllib3\", \"version\": \"1.26.18\"}]}",
      "expected": "bot 1.26.18\nобновить: 1"
     }
    ]
   },
   {
    "q": "Исключения из проверки должны иметь срок. Напишите правило допуска.\n\nВходные данные:\nПервая строка — сегодняшняя дата ГГГГ-ММ-ДД. Вторая — число исключений k (от 0 до 30). Дальше k строк: номер уязвимости, дата, до которой исключение действует (включительно), и причина (слова до конца строки, может отсутствовать). Затем число найденных уязвимостей n (от 0 до 30) и n строк с номерами.\n\nВыходные данные:\nДля каждой найденной уязвимости строка «номер: решение»: «исправить» (исключения нет), «нет причины» (исключение без причины), «срок истёк» или «отложено до дата». Проверяйте в этом порядке. Затем строка «лишние исключения: » и номера исключений, которым не нашлось уязвимости, через запятую и пробел в порядке списка, либо «нет». Последняя строка — «сборка остановлена», если есть хоть одно решение, кроме «отложено», иначе «сборка разрешена».",
    "lang": "python",
    "starter": "",
    "solution": "today = input().strip()\nexceptions = {}\nfor _ in range(int(input())):\n    code, until, *reason = input().split()\n    exceptions[code] = (until, reason)\nfound = [input().strip() for _ in range(int(input()))]\n\nblocked = False\nfor code in found:\n    until, reason = exceptions.get(code, (None, None))\n    if until is None:\n        decision = \"исправить\"\n    elif not reason:\n        decision = \"нет причины\"\n    elif until < today:\n        decision = \"срок истёк\"\n    else:\n        decision = \"отложено до \" + until\n    blocked = blocked or not decision.startswith(\"отложено\")\n    print(f\"{code}: {decision}\")\n\nextra = [code for code in exceptions if code not in found]\nprint(\"лишние исключения:\", \", \".join(extra) or \"нет\")\nprint(\"сборка остановлена\" if blocked else \"сборка разрешена\")",
    "method": "Даты в виде ГГГГ-ММ-ДД правильно сравниваются как строки, потому что старшие части стоят слева. Срок превращает исключение из вечной дыры в напоминание. Лишние исключения удаляют: библиотеку уже обновили, а запись может скрыть новую беду.",
    "tests": [
     {
      "input": "2027-01-15\n3\nDEMO-1 2027-02-01 функция не используется\nDEMO-2 2027-01-14 ждём выпуск\nDEMO-9 2027-03-01 тест\n3\nDEMO-1\nDEMO-2\nDEMO-3",
      "expected": "DEMO-1: отложено до 2027-02-01\nDEMO-2: срок истёк\nDEMO-3: исправить\nлишние исключения: DEMO-9\nсборка остановлена"
     },
     {
      "input": "2027-01-15\n1\nDEMO-1 2027-01-15 ждём выпуск\n1\nDEMO-1",
      "expected": "DEMO-1: отложено до 2027-01-15\nлишние исключения: нет\nсборка разрешена"
     },
     {
      "input": "2027-01-15\n1\nDEMO-5 2027-05-05\n1\nDEMO-5",
      "expected": "DEMO-5: нет причины\nлишние исключения: нет\nсборка остановлена"
     }
    ]
   },
   {
    "q": "Найдите в коде запросы SQL, собранные из строк. Это упрощённая версия правила B608.\n\nВходные данные:\nТекст программы на Python без ошибок (от 1 до 100 строк), до конца ввода.\n\nВыходные данные:\nДля каждого вызова метода с именем execute (любой объект слева от точки), у которого первый аргумент опасен, — строка «номер строки: причина», по возрастанию номеров, не больше одного вызова на строке. Причины: «f-строка» (f-строка хотя бы с одной подстановкой в фигурных скобках), «сложение» (выражение с оператором +), «format» (вызов метода format у чего угодно). Если находок нет — «чисто».\nПодсказка: f-строка — это ast.JoinedStr со списком values, подстановка в ней — ast.FormattedValue; сложение — ast.BinOp, у которого op — ast.Add.",
    "lang": "python",
    "starter": "",
    "solution": "import ast\nimport sys\n\ndef reason(arg):\n    if isinstance(arg, ast.JoinedStr) and any(isinstance(v, ast.FormattedValue) for v in arg.values):\n        return \"f-строка\"\n    if isinstance(arg, ast.BinOp) and isinstance(arg.op, ast.Add):\n        return \"сложение\"\n    if isinstance(arg, ast.Call) and isinstance(arg.func, ast.Attribute) and arg.func.attr == \"format\":\n        return \"format\"\n    return None\n\nfound = []\nfor node in ast.walk(ast.parse(sys.stdin.read())):\n    if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) \\\n            and node.func.attr == \"execute\" and node.args:\n        why = reason(node.args[0])\n        if why:\n            found.append((node.lineno, why))\n\nfor line, why in sorted(found):\n    print(f\"{line}: {why}\")\nif not found:\n    print(\"чисто\")",
    "method": "Анализатор смотрит на вид первого аргумента, а не на текст запроса. Отсюда и его слепые пятна: если запрос собрали строкой выше и передали переменной, эта проверка промолчит, а на сложение двух постоянных строк зря пожалуется. Более сильные инструменты следят за путём данных от ввода до запроса.",
    "tests": [
     {
      "input": "def find(db, name):\n    return db.execute(f\"SELECT * FROM users WHERE name = '{name}'\")\ndef good(db, name):\n    return db.execute(\"SELECT * FROM users WHERE name = ?\", (name,))",
      "expected": "2: f-строка"
     },
     {
      "input": "cur.execute(\"DELETE FROM t WHERE id = \" + str(i))\ncur.execute(f\"SELECT 1\")\nself.db.cursor().execute(\"SELECT {}\".format(column))",
      "expected": "1: сложение\n3: format"
     },
     {
      "input": "sql = \"SELECT \" + column\ncur.execute(sql)",
      "expected": "чисто"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что делает статический анализ безопасности?",
    "o": [
     "Запускает сайт и отправляет ему опасные запросы",
     "Читает код, не запуская его, и ищет опасные приёмы",
     "Проверяет скорость работы программы под нагрузкой",
     "Шифрует исходный код перед отправкой на сервер"
    ],
    "a": 1,
    "e": "SAST работает с текстом программы, поэтому его легко поставить в CI до запуска."
   },
   {
    "q": "Инструмент ничего не нашёл. Что это значит?",
    "o": [
     "Программа полностью безопасна",
     "Известные ему приёмы не встретились",
     "Инструмент настроен неверно",
     "В программе нет зависимостей"
    ],
    "a": 1,
    "e": "Ошибок логики, например доступа к чужим заказам, анализатор не видит."
   },
   {
    "q": "Какие находки покажет bandit -r src -ll?",
    "o": [
     "Только Low",
     "Medium и High",
     "Только High",
     "Все, кроме High"
    ],
    "a": 1,
    "e": "-l означает от Low, -ll от Medium, -lll только High."
   },
   {
    "q": "Почему bandit ругается на assert user.is_admin?",
    "o": [
     "С ключом -O все assert исчезают",
     "assert работает только внутри тестов",
     "assert записывает имя пользователя в журнал",
     "assert сравнивает значения слишком медленно"
    ],
    "a": 0,
    "e": "Проверка прав пропадёт молча, поэтому пишут обычный if и отказ."
   },
   {
    "q": "Как правильно отключить ложную находку?",
    "o": [
     "# nosec на строке без номера правила",
     "Удалить правило для всего проекта",
     "Добавить || true к команде в CI",
     "# nosec B602 на строке и причина в комментарии"
    ],
    "a": 3,
    "e": "Исключение должно быть узким и объяснённым, иначе оно скроет будущие ошибки."
   },
   {
    "q": "Зачем semgrep scan в CI нужен ключ --error?",
    "o": [
     "Чтобы находки давали ненулевой код завершения",
     "Чтобы показывать только правила ERROR",
     "Чтобы скачать правила из интернета",
     "Чтобы исправлять найденные ошибки самому"
    ],
    "a": 0,
    "e": "Без ключа команда сообщит о находках, но вернёт 0, и сборка останется зелёной."
   },
   {
    "q": "Что показывает pip-audit?",
    "o": [
     "Опасные места в вашем собственном коде",
     "Пароли, которые попали в историю Git",
     "Известные уязвимости в версиях библиотек",
     "Библиотеки, которые давно не обновлялись"
    ],
    "a": 2,
    "e": "Он сверяет версии пакетов с базой и подсказывает, где исправлено."
   },
   {
    "q": "Почему проверку зависимостей запускают и по расписанию?",
    "o": [
     "Ночью интернет работает быстрее",
     "Уязвимость могут найти, даже если код не менялся",
     "Иначе GitHub удалит отчёты",
     "Библиотеки обновляются сами каждую неделю"
    ],
    "a": 1,
    "e": "База уязвимостей растёт каждый день, а ваш код может месяц стоять на месте."
   },
   {
    "q": "Что такое SBOM?",
    "o": [
     "Список людей, которые имеют доступ к серверу",
     "Журнал всех входов пользователей",
     "Перечень всех частей программы с их версиями",
     "Отчёт о скорости каждой библиотеки"
    ],
    "a": 2,
    "e": "По нему за минуту находят, где используется уязвимая библиотека."
   },
   {
    "q": "Почему \"3.1.10\" < \"3.1.9\" в Python даёт True?",
    "o": [
     "Строки сравниваются по знакам, а «1» меньше «9»",
     "Версия 3.1.10 вышла раньше, чем 3.1.9",
     "Python отбрасывает последний ноль",
     "Точка в строке считается дробным числом"
    ],
    "a": 0,
    "e": "Версии переводят в кортежи чисел или берут Version из packaging."
   }
  ]
 },
 {
  "id": "se-4-2",
  "body": "## Сервер — тоже часть приложения\nКод без ошибок не спасёт, если база открыта всему интернету, а пароль администратора — `admin`. Новый сервер начинают проверять автоматические программы уже через несколько минут после запуска: они перебирают адреса подряд и не знают, что вы маленький проект.\n\nПравило урока — **меньше поверхности**: меньше открытых портов, лишних программ, прав и мест, где лежат секреты.\n\nКоманды ниже — для Ubuntu и Debian. Пробуйте их на своём сервере или в виртуальной машине.\n\n## Обновления\nБольшинство взломов серверов использует уязвимости, для которых исправление уже вышло, но его не поставили.\n```bash\nsudo apt update\nsudo apt upgrade\nsudo apt install unattended-upgrades\nsudo dpkg-reconfigure -plow unattended-upgrades\n```\n`apt update` обновляет список пакетов, `apt upgrade` ставит новые версии. Пакет `unattended-upgrades` сам ставит исправления безопасности каждый день, последняя команда его включает.\n\nОбновление ядра начинает работать только после перезагрузки. На Ubuntu о ней напоминает файл `/var/run/reboot-required`. Не забудьте и об остальном:\n- **образы Docker** система не обновляет: пересобирайте их регулярно с ключом `--pull`;\n- библиотеки Python проверяет `pip-audit` из прошлого урока;\n- у каждой версии Ubuntu, Python, PostgreSQL есть день, после которого исправления не выходят. Запишите эти даты в календарь.\n\nУдаляйте лишнее: программа, которой нет, не может быть уязвимой.\n\n## Фаервол\nСначала узнайте, что вообще открыто:\n```bash\nsudo ss -tlnp\n```\nКлючи: `t` — TCP, `l` — только ожидающие соединений, `n` — числа вместо имён, `p` — какая программа. Смотрите на адрес:\n- `127.0.0.1:5432` — доступно только внутри сервера;\n- `0.0.0.0:5432` или `[::]:5432` — доступно всем, кого пропустит фаервол.\n\n**Фаервол** решает, какие соединения пропускать. На Ubuntu им управляют через `ufw`:\n```bash\nsudo ufw default deny incoming\nsudo ufw default allow outgoing\nsudo ufw limit 22/tcp\nsudo ufw allow 80,443/tcp\nsudo ufw enable\nsudo ufw status verbose\n```\nВходящее по умолчанию запрещено, открыты только сайт и SSH. Слово `limit` вместо `allow` пропускает соединения, но отказывает адресу, который начал шесть и больше соединений за 30 секунд.\n\nПорядок важен: сначала разрешить SSH, потом `enable`. Иначе вы закроете дверь, через которую вошли.\n\nПравила проверяются сверху вниз, и срабатывает **первое подходящее**. Если сначала стоит «разрешить всем 22», запрет ниже уже не подействует.\n\n### Docker обходит ufw\nОпубликованный порт контейнера (`-p 5432:5432`) Docker открывает собственными правилами, и запрет в `ufw` на него не действует. Поэтому:\n- базе порт не публикуют совсем, контейнеры видят друг друга по внутренней сети;\n- служебное публикуют только для самого сервера: `127.0.0.1:8000:8000`;\n- у облака есть свой внешний фаервол (группы безопасности) — включите и его, он стоит до сервера.\n\nПроверяйте снаружи, с другого компьютера: `nc -vz адрес 5432` не должна соединиться.\n\n## SSH\nSSH — вход с полными правами, поэтому его берегут сильнее всего.\n\n### Ключ вместо пароля\n```bash\nssh-keygen -t ed25519 -C \"anna-laptop\"\nssh-copy-id deploy@203.0.113.10\nssh deploy@203.0.113.10\n```\nПервая команда создаёт пару Ed25519 (вы знаете её из урока о подписях): закрытый ключ остаётся у вас и защищён фразой, открытый копируется на сервер. Подобрать ключ невозможно, перебор паролей теряет смысл.\n\n### Настройки сервера\nСвой файл кладут в папку `/etc/ssh/sshd_config.d/`, например `00-hardening.conf`:\n```text\nPermitRootLogin no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowUsers deploy\n```\n- `PermitRootLogin no` — администратором напрямую не входят, работают через `sudo`;\n- `PasswordAuthentication no` и `KbdInteractiveAuthentication no` — пароль не спрашивают никаким способом. Второе забывают, а по умолчанию оно включено;\n- `AllowUsers` — войти могут только перечисленные.\n\nЛовушка: у `sshd` действует **первое** встреченное значение, а не последнее. Файлы читаются по алфавиту, поэтому наш начинается с `00`: иначе его опередит чужой `50-cloud-init.conf`, где хостинг часто пишет `PasswordAuthentication yes`.\n```bash\nsudo sshd -t\nsudo sshd -T | grep -i passwordauthentication\nsudo systemctl reload ssh\n```\n`sshd -t` проверяет ошибки в файлах, `sshd -T` печатает настройки, которые получились в итоге. Не закрывайте текущее окно, пока не войдёте во втором: если ошиблись, исправить можно будет из первого.\n\nСмена порта 22 убирает шум в журналах, но не защищает. Полезнее `fail2ban`, который временно закрывает доступ адресам с множеством ошибок, или VPN, за которым SSH вообще не виден снаружи. Ключ уволившегося сотрудника удаляют из `~/.ssh/authorized_keys` в тот же день.\n\n## Права в контейнере\nКонтейнер использует ядро сервера, поэтому его права урезают. Вы знакомы с этими строками по курсу Docker, соберём минимум:\n```yaml\nservices:\n  api:\n    image: registry.example/shop:1.4.2\n    user: \"1000:1000\"\n    read_only: true\n    tmpfs: [/tmp]\n    cap_drop: [ALL]\n    security_opt: [\"no-new-privileges:true\"]\n    pids_limit: 200\n    mem_limit: 512m\n    ports: [\"127.0.0.1:8000:8000\"]\n```\nЧто это даёт, если программу всё же взломали:\n- не root и `cap_drop: [ALL]` — нельзя менять сеть, монтировать диски, читать чужие файлы;\n- `no-new-privileges` — нельзя поднять права через программы вроде `sudo`;\n- `read_only` — некуда записать свою программу, кроме временной `/tmp`;\n- пределы памяти и процессов — один контейнер не остановит весь сервер.\n\nНикогда не давайте приложению `privileged: true` и файл `/var/run/docker.sock`: это полный доступ к серверу.\n\nТот же принцип — для базы: приложение входит пользователем, который может читать и менять строки, но не удалять таблицы.\n\n## Секреты в CI\nCI знает пароль от реестра образов и ключ от сервера. Кто управляет CI, управляет всем.\n\nПравила:\n- секреты лежат в хранилище CI, а не в файле и не в Git;\n- у каждого секрета узкие права: ключ для выкладки не должен уметь удалять базу;\n- у задания `permissions: contents: read`, остальное — только там, где нужно;\n- чужие действия закрепляют полным номером коммита, а не тегом: тег можно передвинуть;\n- вместо вечного ключа от облака берут временный через OIDC: облако проверяет, какой репозиторий просит доступ, и выдаёт права на несколько минут.\n\nGitHub заменяет секреты в журнале на `***`, но только точную строку. Стоит вывести её в Base64 или по частям, и замена не сработает.\n\n### Внедрение через название запроса\nЗаголовок запроса на слияние пишет посторонний человек. Посмотрите, куда он попадает:\n```yaml\n- run: echo \"Проверяем ${{ github.event.pull_request.title }}\"\n```\nGitHub подставит текст **до** запуска оболочки. Название с кавычкой и командой станет частью скрипта — это знакомая инъекция команд. Исправление — передать значение переменной окружения:\n```yaml\n- env:\n    TITLE: ${{ github.event.pull_request.title }}\n  run: echo \"Проверяем $TITLE\"\n```\nТеперь оболочка получает данные, а не код. Кавычки вокруг `$TITLE` обязательны. Особенно осторожны будьте с событием `pull_request_target`: оно даёт секреты заданию, которое запустил посторонний, поэтому его код там запускать нельзя.\n\n### Поиск секретов\nПрограмма `gitleaks` ищет ключи в файлах и во всей истории Git: `gitleaks git .`. Принцип виден на маленьком примере:\n```python\nimport re\n\nRULES = {\n    \"закрытый ключ\": r\"-----BEGIN [A-Z ]*PRIVATE KEY-----\",\n    \"пароль в коде\": r\"(?i)password\\s*=\\s*[\\\"'][^\\\"']{6,}[\\\"']\",\n}\n\ndef scan(text):\n    for number, line in enumerate(text.splitlines(), 1):\n        for name, pattern in RULES.items():\n            if re.search(pattern, line):\n                yield number, name\n\ncode = 'DEBUG = False\\nDB_PASSWORD = \"qwerty123\"\\nPASSWORD = os.environ[\"PASSWORD\"]'\nprint(list(scan(code)))      # [(2, 'пароль в коде')]\n```\nЕсли секрет попал в Git, порядок такой: сначала **заменить его** у поставщика, потом чистить историю. Удаление строки новым коммитом не помогает: она осталась в старых, а копии могли уже скачать.\n\n## Резервные копии\nКопия спасает от поломки диска, ошибочного `DELETE` и программы-вымогателя, которая зашифровала данные. Правило **3-2-1**: три экземпляра данных, на двух разных носителях, один — в другом месте.\n\nДва вопроса задают размер усилий:\n- сколько данных можно потерять? Копия раз в сутки — значит, до суток (это называют **RPO**);\n- сколько времени можно восстанавливаться? (**RTO**)\n\nЧего требует безопасность:\n- копии шифруют до отправки: в них все ваши данные разом;\n- сервер может **добавить** копию, но не удалить старые. Иначе взломщик сотрёт и их. У облачных хранилищ это делает блокировка объектов;\n- хранят несколько поколений: порчу данных иногда замечают через месяц;\n- ключ от шифра лежит отдельно от сервера.\n\nИ главное: **копия, которую не пробовали восстановить, — это надежда, а не копия**. Проверим на SQLite, где копию делает метод `backup`:\n```python\nimport sqlite3\n\ndef make_backup(path, copy_path):\n    with sqlite3.connect(path) as source, sqlite3.connect(copy_path) as copy:\n        source.backup(copy)\n\ndef check_backup(copy_path, minimum):\n    db = sqlite3.connect(copy_path)\n    state = db.execute(\"PRAGMA integrity_check\").fetchone()[0]\n    count = db.execute(\"SELECT count(*) FROM orders\").fetchone()[0]\n    db.close()\n    return state == \"ok\" and count >= minimum\n\ndb = sqlite3.connect(\"shop.db\")\ndb.execute(\"CREATE TABLE orders (id INTEGER)\")\ndb.executemany(\"INSERT INTO orders VALUES (?)\", [(1,), (2,), (3,)])\ndb.commit()\ndb.close()\nmake_backup(\"shop.db\", \"copy.db\")\nprint(check_backup(\"copy.db\", 3), check_backup(\"copy.db\", 100))      # True False\n```\nПроверяется не только целость файла, но и смысл: сколько там строк. Пустая копия тоже «целая». Для PostgreSQL то же самое делают через `pg_dump` и восстановление в отдельную базу.\n\n> Поставьте в календарь: раз в квартал восстановить сервис из копии на чистом сервере и записать, сколько это заняло.\n\n## Типичные ошибки\n- Включили `ufw`, а порт базы опубликовал Docker.\n- Изменили `sshd_config` и не проверили `sshd -T`: действует другой файл.\n- Копии лежат на том же диске или доступны тем же ключом.\n- Секрет удалили из кода, но не заменили.\n- Временное `chmod 777` и `privileged: true` остались навсегда.\n\n## Итоги\n- Исправления безопасности ставятся сами, перезагрузка и образы — под вашим контролем.\n- Снаружи открыты только нужные порты; порты контейнеров привязаны к `127.0.0.1`.\n- SSH: ключи, без паролей и root, итог проверен через `sshd -T`.\n- Контейнер: не root, без capabilities, файлы только для чтения.\n- В CI чужой текст передают через `env`, права минимальные, утёкший секрет меняют.\n- Копии: 3-2-1, шифрование, защита от удаления и пробное восстановление.",
  "tasks": [
   {
    "q": "Настройте фаервол нового веб-сервера через ufw. Входящее по умолчанию запрещено. Открыты порты 80 и 443 для TCP. SSH на стандартном порту открыт с ограничением частоты (limit). В конце фаервол включается.\n\nЧто нужно написать:\nКоманды, каждую на своей строке. sudo можно писать или нет. Порты можно указать числом или именем службы. Ничего лишнего не открывайте.",
    "lang": "bash",
    "starter": "",
    "solution": "sudo ufw default deny incoming\nsudo ufw limit 22/tcp\nsudo ufw allow 80/tcp\nsudo ufw allow 443/tcp\nsudo ufw enable",
    "method": "Сначала правила, потом включение: если включить раньше, чем разрешён SSH, новое подключение к серверу станет невозможным. Запрет по умолчанию закрывает всё, о чём вы забыли, и даже то, что появится завтра.",
    "tests": [
     {
      "check": "cmds.some(c => c.name === \"ufw\" && /^default deny( incoming)?$/.test(c.pos.join(\" \"))) && !cmds.some(c => c.name === \"ufw\" && /^default allow( incoming)?$/.test(c.pos.join(\" \")))",
      "label": "Входящее по умолчанию запрещено"
     },
     {
      "check": "(i => i >= 0 && cmds.findIndex(c => c.name === \"ufw\" && /^(--force )?enable$/.test(c.pos.join(\" \"))) > i)(cmds.findIndex(c => c.name === \"ufw\" && /^limit (in )?(22|22\\/tcp|ssh|ssh\\/tcp|openssh)$/i.test(c.pos.join(\" \"))))",
      "label": "SSH с ограничением открыт до включения"
     },
     {
      "check": "(a => a.length > 0 && a.every(r => /^(80|443|80,443|443,80|http|https|nginx full|nginx https|nginx http|apache full)(\\/tcp)?$/i.test(r)) && /80|http(?!s)|full/i.test(a.join(\" \").replace(/https/gi, \"\")) && /443|https|full/i.test(a.join(\" \")))(cmds.filter(c => c.name === \"ufw\" && c.pos[0] === \"allow\").map(c => c.pos.slice(1).filter(x => x !== \"in\").join(\" \")))",
      "label": "Открыты только 80 и 443"
     }
    ]
   },
   {
    "q": "Запретите на сервере вход по SSH с паролем (обоими способами) и вход администратором root. Войти должен только пользователь deploy.\n\nЧто нужно написать:\nЧетыре строки файла /etc/ssh/sshd_config.d/00-hardening.conf в любом порядке: имя настройки, пробел, значение.",
    "lang": "text",
    "starter": "",
    "solution": "PermitRootLogin no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nAllowUsers deploy",
    "method": "Если забыть KbdInteractiveAuthentication, сервер всё равно спросит пароль, просто другим способом. Имя файла начинается с 00, чтобы эти строки прочитались первыми: у sshd действует первое встреченное значение. Перед перезагрузкой службы проверьте вход по ключу во втором окне.",
    "tests": [
     {
      "check": "lines.some(l => /^permitrootlogin\\s+no$/i.test(l)) && !lines.some(l => /^permitrootlogin\\s+(?!no$)/i.test(l))",
      "label": "Вход root закрыт"
     },
     {
      "check": "lines.some(l => /^passwordauthentication\\s+no$/i.test(l)) && lines.some(l => /^(kbdinteractiveauthentication|challengeresponseauthentication)\\s+no$/i.test(l)) && !lines.some(l => /authentication\\s+yes$/i.test(l))",
      "label": "Пароль не спрашивают обоими способами"
     },
     {
      "check": "lines.some(l => /^allowusers\\s+deploy$/i.test(l)) && lines.filter(l => /^allowusers/i.test(l)).length === 1",
      "label": "Разрешён только deploy"
     }
    ]
   },
   {
    "q": "Проверьте, какие программы на сервере доступны снаружи. Данные взяты из вывода ss.\n\nВходные данные:\nПервая строка — порты, которым можно быть открытыми, через пробел. Вторая — число строк n (от 1 до 50). Дальше n строк: адрес с портом и имя программы через пробел. Адрес — 127.0.0.1:8000, 0.0.0.0:22, 192.168.0.5:80 или в квадратных скобках для IPv6: [::1]:25, [::]:443.\n\nВыходные данные:\nДля каждого порта, который слушает не только свой компьютер (адрес не loopback) и которого нет в списке, строка «порт программа». По возрастанию порта, без повторов. Если таких нет — «лишнего нет».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\n\nallowed = {int(p) for p in input().split()}\nextra = set()\nfor _ in range(int(input())):\n    place, program = input().split()\n    address, _, port = place.rpartition(\":\")\n    ip = ipaddress.ip_address(address.strip(\"[]\"))\n    if not ip.is_loopback and int(port) not in allowed:\n        extra.add((int(port), program))\n\nfor port, program in sorted(extra):\n    print(port, program)\nif not extra:\n    print(\"лишнего нет\")",
    "method": "Порт отделяют по последнему двоеточию: в адресе IPv6 двоеточий много. Одна программа часто слушает и 0.0.0.0, и [::], поэтому повторы убирает множество. Адрес локальной сети тоже считается открытым: до него дойдёт сосед.",
    "tests": [
     {
      "input": "22 80 443\n6\n0.0.0.0:22 sshd\n[::]:443 nginx\n127.0.0.1:8000 gunicorn\n0.0.0.0:5432 docker-proxy\n[::]:5432 docker-proxy\n192.168.0.5:6379 redis",
      "expected": "5432 docker-proxy\n6379 redis"
     },
     {
      "input": "443\n2\n[::1]:25 master\n0.0.0.0:443 nginx",
      "expected": "лишнего нет"
     },
     {
      "input": "443\n2\n[::]:9100 exporter\n0.0.0.0:22 sshd",
      "expected": "22 sshd\n9100 exporter"
     }
    ]
   },
   {
    "q": "Урежьте права контейнера api. Требования: работает не от root; все capabilities убраны; права нельзя поднять (no-new-privileges); файловая система только для чтения, а папка /tmp — временная в памяти; порт 8000 контейнера доступен на порту 8000, но только с самого сервера.\n\nЧто нужно написать:\nФайл compose.yaml целиком. Образ оставьте прежним. privileged не нужен.",
    "lang": "yaml",
    "starter": "services:\n  api:\n    image: registry.example/shop:1.4.2\n    privileged: true\n    ports:\n      - \"8000:8000\"",
    "solution": "services:\n  api:\n    image: registry.example/shop:1.4.2\n    user: \"1000:1000\"\n    read_only: true\n    tmpfs:\n      - /tmp\n    cap_drop:\n      - ALL\n    security_opt:\n      - no-new-privileges:true\n    ports:\n      - \"127.0.0.1:8000:8000\"",
    "method": "Адрес 127.0.0.1 перед портом важен: без него Docker откроет порт всему интернету в обход ufw. Папку /tmp выносят в память, потому что многим программам нужно куда-то писать временные файлы, а всё остальное закрыто.",
    "tests": [
     {
      "check": "svc(\"api\").ok && svc(\"api\").image === \"registry.example/shop:1.4.2\" && !svc(\"api\").raw.privileged && svc(\"api\").raw.user !== undefined && !/^(0|root)(:|$)/.test(String(svc(\"api\").raw.user)) && (svc(\"api\").raw.cap_drop || []).some(x => /^all$/i.test(x)) && !(svc(\"api\").raw.cap_add || []).length",
      "label": "Не root, без privileged и без capabilities"
     },
     {
      "check": "svc(\"api\").raw.read_only === true && [].concat(svc(\"api\").raw.tmpfs || []).some(x => /^\\/tmp\\/?(:|$)/.test(String(x))) && (svc(\"api\").raw.security_opt || []).some(x => /^no-new-privileges([:=]true)?$/.test(String(x).trim()))",
      "label": "Только чтение, /tmp в памяти, права не поднять"
     },
     {
      "check": "svc(\"api\").ports.length === 1 && svc(\"api\").ports.every(p => typeof p === \"object\" ? p.host_ip === \"127.0.0.1\" && String(p.published) === \"8000\" && Number(p.target) === 8000 : /^(127\\.0\\.0\\.1|localhost):8000:8000(\\/tcp)?$/.test(String(p)))",
      "label": "Порт доступен только с сервера"
     }
    ]
   },
   {
    "q": "Настройки sshd лежат в нескольких файлах. Определите, что действует на самом деле.\n\nВходные данные:\nСтроки всех файлов подряд, в том порядке, в котором их читает sshd, до конца ввода (от 0 до 100). Бывают пустые строки и комментарии с #. Остальные: имя настройки, пробелы, значение. Регистр имён не важен.\n\nВыходные данные:\nТри строки в порядке PermitRootLogin, PasswordAuthentication, KbdInteractiveAuthentication: имя, пробел, действующее значение (строчными буквами) и слово «верно», если оно равно no, иначе «исправить». Действует первое встреченное значение. Если настройки нет, действуют значения по умолчанию: prohibit-password, yes, yes.",
    "lang": "python",
    "starter": "",
    "solution": "import sys\n\ndefaults = {\n    \"PermitRootLogin\": \"prohibit-password\",\n    \"PasswordAuthentication\": \"yes\",\n    \"KbdInteractiveAuthentication\": \"yes\",\n}\nactive = {}\nfor line in sys.stdin:\n    words = line.split()\n    if len(words) >= 2 and not words[0].startswith(\"#\"):\n        active.setdefault(words[0].lower(), words[1].lower())\n\nfor name, default in defaults.items():\n    value = active.get(name.lower(), default)\n    print(name, value, \"верно\" if value == \"no\" else \"исправить\")",
    "method": "Метод setdefault записывает значение, только если ключа ещё нет, — ровно правило sshd «побеждает первый». В большинстве других программ побеждает последний, отсюда и частая ошибка. На настоящем сервере тот же ответ даст sshd -T.",
    "tests": [
     {
      "input": "# 50-cloud-init.conf\nPasswordAuthentication yes\n# 60-my.conf\nPermitRootLogin no\nPasswordAuthentication no",
      "expected": "PermitRootLogin no верно\nPasswordAuthentication yes исправить\nKbdInteractiveAuthentication yes исправить"
     },
     {
      "input": "permitrootlogin   No\npasswordauthentication no\n#KbdInteractiveAuthentication yes\nkbdinteractiveauthentication no\nPasswordAuthentication yes",
      "expected": "PermitRootLogin no верно\nPasswordAuthentication no верно\nKbdInteractiveAuthentication no верно"
     },
     {
      "input": "",
      "expected": "PermitRootLogin prohibit-password исправить\nPasswordAuthentication yes исправить\nKbdInteractiveAuthentication yes исправить"
     }
    ]
   },
   {
    "q": "В этом задании CI посторонний человек может выполнить свою команду через название запроса на слияние. Исправьте: передайте название через переменную окружения TITLE, а в команде используйте её в двойных кавычках. Права задания ограничьте чтением содержимого.\n\nЧто нужно написать:\nИсправленный файл целиком. Запуск на pull_request, задание hello на ubuntu-latest, один шаг с командой echo.",
    "lang": "yaml",
    "starter": "name: hello\non:\n  pull_request:\njobs:\n  hello:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"Проверяем ${{ github.event.pull_request.title }}\"",
    "solution": "name: hello\non:\n  pull_request:\npermissions:\n  contents: read\njobs:\n  hello:\n    runs-on: ubuntu-latest\n    steps:\n      - env:\n          TITLE: ${{ github.event.pull_request.title }}\n        run: echo \"Проверяем $TITLE\"",
    "method": "Подстановка с фигурными скобками срабатывает до запуска оболочки и вклеивает текст прямо в скрипт. Переменная окружения передаётся отдельно, и оболочка уже не разбирает её как команду. Кавычки нужны, чтобы пробелы и звёздочки в названии остались текстом.",
    "tests": [
     {
      "check": "y.jobs.hello.steps.length > 0 && y.jobs.hello.steps.every(s => !/\\$\\{\\{/.test(s.run || \"\")) && \"pull_request\" in y.on && !(\"pull_request_target\" in y.on)",
      "label": "В команде нет подстановки GitHub"
     },
     {
      "check": "y.jobs.hello.steps.some(s => [s.env, y.jobs.hello.env, y.env].some(e => e && /^\\$\\{\\{\\s*github\\.event\\.pull_request\\.title\\s*\\}\\}$/.test(String(e.TITLE || \"\").trim())) && /echo\\s[^\\n]*\"[^\"\\n]*(\\$TITLE\\b|\\$\\{TITLE\\})[^\"\\n]*\"/.test(s.run || \"\"))",
      "label": "Название передаётся переменной TITLE и стоит в кавычках"
     },
     {
      "check": "[y.permissions, y.jobs.hello.permissions].some(p => p && (p === \"read-all\" || (p.contents === \"read\" && Object.values(p).every(v => v !== \"write\")))) && y.permissions !== \"write-all\" && y.jobs.hello.permissions !== \"write-all\"",
      "label": "Права только на чтение"
     }
    ]
   },
   {
    "q": "Напишите поиск секретов перед отправкой кода. Ключи вымышленного магазина выглядят так: shopkey_ и ровно 16 символов 0–9 или a–f.\n\nВходные данные:\nСтроки файла до конца ввода (от 1 до 200).\n\nВыходные данные:\nДля каждой находки строка «номер строки: вид: показ», по порядку строк; на строке проверяйте виды в указанном порядке и берите первый подходящий.\n1) «ключ магазина»: показ — shopkey_, первые 4 символа ключа и ***. Если символов больше или меньше 16, это не ключ.\n2) «закрытый ключ»: строка содержит -----BEGIN, затем любые заглавные буквы и пробелы, затем PRIVATE KEY-----; показ — ***.\n3) «пароль»: имя, в котором есть password или secret (регистр не важен), знак =, затем значение в кавычках \" или ' длиной от 6 символов; показ — ***. Вокруг = могут быть пробелы.\nЕсли находок нет — «секретов нет».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nimport sys\n\nKEY = re.compile(r\"\\bshopkey_([0-9a-f]{16})(?![0-9A-Za-z_])\")\nPRIVATE = re.compile(r\"-----BEGIN[A-Z ]*PRIVATE KEY-----\")\nPASSWORD = re.compile(r\"(?i)(password|secret)\\w*\\s*=\\s*([\\\"'])(.{6,}?)\\2\")\n\nfound = 0\nfor number, line in enumerate(sys.stdin, 1):\n    if match := KEY.search(line):\n        result = f\"ключ магазина: shopkey_{match[1][:4]}***\"\n    elif PRIVATE.search(line):\n        result = \"закрытый ключ: ***\"\n    elif PASSWORD.search(line):\n        result = \"пароль: ***\"\n    else:\n        continue\n    found += 1\n    print(f\"{number}: {result}\")\nif not found:\n    print(\"секретов нет\")",
    "method": "Отчёт показывает только начало ключа: полный секрет в журнале CI — это новая утечка. Просмотр вперёд после шестнадцатого символа отсекает более длинные строки. Чтение из окружения не попадает в находки, потому что после знака = там нет кавычки.",
    "tests": [
     {
      "input": "API = \"shopkey_0123456789abcdef\"\nDB_PASSWORD = os.environ[\"DB_PASSWORD\"]\nclient_secret='qwerty123'\ntext = \"shopkey_0123456789abcdef00\"",
      "expected": "1: ключ магазина: shopkey_0123***\n3: пароль: ***"
     },
     {
      "input": "# ключ сервера\n-----BEGIN OPENSSH PRIVATE KEY-----\n-----END OPENSSH PRIVATE KEY-----",
      "expected": "2: закрытый ключ: ***"
     },
     {
      "input": "password = input(\"пароль: \")\nSECRET = \"abc\"",
      "expected": "секретов нет"
     }
    ]
   },
   {
    "q": "Решите, какие резервные копии можно удалить.\n\nВходные данные:\nПервая строка — целое число k (от 1 до 30). Вторая — даты копий в виде ГГГГ-ММ-ДД через пробел, без повторов, в любом порядке (от 1 до 200).\n\nВыходные данные:\nПервая строка — «оставить: N». Вторая — «удалить: » и даты по возрастанию через пробел, либо «удалить: нет». Оставляют k самых новых копий, а ещё самую новую копию каждого месяца.",
    "lang": "python",
    "starter": "",
    "solution": "k = int(input())\ndates = sorted(input().split())\n\nlast_of_month = {}\nfor date in dates:\n    last_of_month[date[:7]] = date\nkeep = set(dates[-k:]) | set(last_of_month.values())\nextra = [date for date in dates if date not in keep]\nprint(\"оставить:\", len(keep))\nprint(\"удалить:\", \" \".join(extra) or \"нет\")",
    "method": "Даты в таком виде сортируются как обычные строки, а первые семь знаков — это месяц. При обходе по возрастанию последняя запись словаря сама оказывается самой новой в месяце. Месячные копии нужны потому, что порчу данных порой замечают поздно, когда все ежедневные копии уже испорчены.",
    "tests": [
     {
      "input": "2\n2027-01-03 2026-12-30 2026-12-31 2027-01-01 2027-01-02 2026-11-15",
      "expected": "оставить: 4\nудалить: 2026-12-30 2027-01-01"
     },
     {
      "input": "5\n2027-01-01 2027-01-02",
      "expected": "оставить: 2\nудалить: нет"
     },
     {
      "input": "1\n2026-10-01 2026-10-02 2026-10-03 2026-10-04",
      "expected": "оставить: 1\nудалить: 2026-10-01 2026-10-02 2026-10-03"
     }
    ]
   },
   {
    "q": "Сыграйте роль фаервола: правила проверяются сверху вниз, срабатывает первое подходящее.\n\nВходные данные:\nПервая строка — решение по умолчанию: allow или deny. Вторая — число правил k (от 0 до 30). Дальше k строк: действие (allow или deny), порт или any, источник — адрес, сеть вида 10.0.0.0/8 или any. Затем число соединений n (от 1 до 30) и n строк: адрес источника и порт.\n\nВыходные данные:\nn строк: действие и номер сработавшего правила через пробел, например «allow 2». Если ни одно не подошло — решение и слово «default». Последняя строка — «не сработали: » и номера правил, которые ни разу не сработали, через пробел, либо «нет».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\n\ndefault = input().strip()\nrules = []\nfor _ in range(int(input())):\n    action, port, source = input().split()\n    network = None if source == \"any\" else ipaddress.ip_network(source)\n    rules.append((action, port, network))\n\nused = set()\nfor _ in range(int(input())):\n    address, port = input().split()\n    ip = ipaddress.ip_address(address)\n    for number, (action, rule_port, network) in enumerate(rules, 1):\n        if rule_port in (\"any\", port) and (network is None or ip in network):\n            print(action, number)\n            used.add(number)\n            break\n    else:\n        print(default, \"default\")\n\nidle = [str(i) for i in range(1, len(rules) + 1) if i not in used]\nprint(\"не сработали:\", \" \".join(idle) or \"нет\")",
    "method": "Ветка else у цикла for выполняется, только если не было break, то есть ни одно правило не подошло. ip_network принимает и одиночный адрес, это сеть из одного узла. Последняя строка помогает найти бесполезные правила: в первом примере запрет для 203.0.113.9 стоит ниже общего разрешения и никогда не сработает.",
    "tests": [
     {
      "input": "deny\n4\nallow 22 any\ndeny 22 203.0.113.9\nallow 443 any\nallow 5432 10.0.0.0/8\n4\n203.0.113.9 22\n10.1.2.3 5432\n192.0.2.1 5432\n192.0.2.1 443",
      "expected": "allow 1\nallow 4\ndeny default\nallow 3\nне сработали: 2"
     },
     {
      "input": "allow\n0\n1\n192.0.2.1 80",
      "expected": "allow default\nне сработали: нет"
     },
     {
      "input": "deny\n2\ndeny any 198.51.100.0/24\nallow 80 any\n3\n198.51.100.77 80\n198.51.101.1 80\n198.51.101.1 81",
      "expected": "deny 1\nallow 2\ndeny default\nне сработали: нет"
     }
    ]
   },
   {
    "q": "Сервер испорчен. Выберите копию, из которой можно восстановиться. Полная копия (full) самостоятельна, а добавочная (inc) хранит изменения после другой копии и без неё бесполезна.\n\nВходные данные:\nПервая строка — время порчи, минуты от начала суток (целое). Вторая — число копий n (от 1 до 50). Дальше n строк: номер, вид (full или inc), номер предыдущей копии (для full стоит «-»), время создания в минутах и состояние (ok или bad). Предыдущая копия может отсутствовать в списке. Времена различны, циклов нет.\n\nВыходные данные:\nИщется самая поздняя копия, сделанная раньше порчи, у которой она сама и вся цепочка до полной копии есть в списке и в состоянии ok. Первая строка — номера цепочки по порядку восстановления, через пробел, начиная с полной. Вторая — «потеряно минут: M», от времени копии до порчи. Если подходящей нет — одна строка «восстановить нечего».",
    "lang": "python",
    "starter": "",
    "solution": "broken_at = int(input())\ncopies = {}\nfor _ in range(int(input())):\n    number, kind, base, time, state = input().split()\n    copies[number] = (kind, base, int(time), state)\n\ndef chain(number):\n    result = []\n    while True:\n        if number not in copies:\n            return None\n        kind, base, _, state = copies[number]\n        if state != \"ok\":\n            return None\n        result.append(number)\n        if kind == \"full\":\n            return result[::-1]\n        number = base\n\ngood = [(copies[n][2], n) for n in copies if copies[n][2] < broken_at and chain(n)]\nif good:\n    time, number = max(good)\n    print(\" \".join(chain(number)))\n    print(\"потеряно минут:\", broken_at - time)\nelse:\n    print(\"восстановить нечего\")",
    "method": "Одна испорченная копия в середине цепочки делает бесполезными все следующие, хотя сами они целы. Поэтому полные копии делают регулярно, а цепочки держат короткими. Копии, сделанные после порчи, не годятся: в них уже испорченные данные.",
    "tests": [
     {
      "input": "600\n5\n1 full - 60 ok\n2 inc 1 180 ok\n3 inc 2 300 bad\n4 inc 3 420 ok\n5 inc 2 720 ok",
      "expected": "1 2\nпотеряно минут: 420"
     },
     {
      "input": "1000\n3\na full - 100 ok\nb inc a 400 ok\nc full - 900 ok",
      "expected": "c\nпотеряно минут: 100"
     },
     {
      "input": "500\n2\nx inc w 200 ok\ny full - 500 ok",
      "expected": "восстановить нечего"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему SSH разрешают до команды ufw enable?",
    "o": [
     "Иначе ufw удалит ключи SSH с сервера",
     "Иначе новые подключения к серверу будут закрыты",
     "Команда enable сбрасывает все правила",
     "Без SSH фаервол не запускается"
    ],
    "a": 1,
    "e": "Запрет входящего начнёт действовать сразу, и вы можете остаться снаружи."
   },
   {
    "q": "База в контейнере запущена с -p 5432:5432, а ufw запрещает всё лишнее. Доступна ли база снаружи?",
    "o": [
     "Нет, ufw проверяет все соединения первым",
     "Нет, Docker спросит разрешения у ufw",
     "Да, Docker открывает порт своими правилами",
     "Да, но только при отключённом SSH"
    ],
    "a": 2,
    "e": "Поэтому порт базы не публикуют или привязывают к 127.0.0.1."
   },
   {
    "q": "Что означает адрес 127.0.0.1:8000 в выводе ss?",
    "o": [
     "Программа доступна всему интернету",
     "Программа доступна только соседям по сети",
     "Программа остановлена и ждёт запуска",
     "Программа доступна только с самого сервера"
    ],
    "a": 3,
    "e": "Это адрес самого компьютера. Всем открыты 0.0.0.0 и [::]."
   },
   {
    "q": "В двух файлах sshd указаны разные значения одной настройки. Какое действует?",
    "o": [
     "Последнее прочитанное",
     "Первое прочитанное",
     "Более строгое",
     "Ни одно, sshd не запустится"
    ],
    "a": 1,
    "e": "Поэтому свой файл называют 00-hardening.conf и проверяют итог командой sshd -T."
   },
   {
    "q": "Чем ключ SSH лучше пароля?",
    "o": [
     "Его не нужно хранить на своём компьютере",
     "Он меняется сам каждые 30 дней",
     "Его невозможно подобрать перебором",
     "Он работает без установки SSH"
    ],
    "a": 2,
    "e": "Закрытый ключ слишком велик для перебора и не передаётся на сервер."
   },
   {
    "q": "Что даёт read_only: true у контейнера?",
    "o": [
     "Контейнер не сможет выходить в сеть",
     "Образ нельзя будет скачать из реестра",
     "Взломщику некуда записать свою программу",
     "Журналы контейнера станут зашифрованными"
    ],
    "a": 2,
    "e": "Файловая система закрыта для записи, временные файлы кладут в tmpfs."
   },
   {
    "q": "Почему опасна подстановка названия запроса прямо в run?",
    "o": [
     "Название может оказаться слишком длинным",
     "Текст вклеивается в скрипт и может стать командой",
     "GitHub не показывает такие команды в журнале",
     "Подстановка работает только для секретов"
    ],
    "a": 1,
    "e": "Это инъекция команд. Значение передают через env и берут в кавычки."
   },
   {
    "q": "Ключ попал в Git. Что делают первым?",
    "o": [
     "Удаляют строку новым коммитом",
     "Делают репозиторий закрытым",
     "Отзывают ключ и выпускают новый",
     "Переименовывают файл с ключом"
    ],
    "a": 2,
    "e": "Копию уже могли скачать. Историю чистят потом, когда ключ бесполезен."
   },
   {
    "q": "Что такое правило 3-2-1?",
    "o": [
     "Три сервера, две базы, один администратор",
     "Три дня хранения, две проверки, один пароль",
     "Три пароля, два ключа, один фаервол",
     "Три экземпляра, два носителя, один в другом месте"
    ],
    "a": 3,
    "e": "Так данные переживут и поломку диска, и пожар в одном помещении."
   },
   {
    "q": "Когда можно быть уверенным в резервной копии?",
    "o": [
     "Когда файл копии создан без ошибок",
     "Когда из неё пробовали восстановить работу",
     "Когда копия зашифрована и отправлена в облако",
     "Когда её размер больше, чем вчера"
    ],
    "a": 1,
    "e": "Пустая или неполная копия тоже создаётся без ошибок, это видно только при восстановлении."
   }
  ]
 },
 {
  "id": "se-4-3",
  "body": "## Защита не бывает полной\nВсе прошлые уроки снижали вероятность беды. Этот — о том, что делать, когда она случилась. Без подготовки взлом замечают через месяцы, и то по письму клиента. С подготовкой — за минуты, и ущерб остаётся маленьким.\n\nТри вопроса урока: как **заметить**, что **делать** и как **не повторить**.\n\n**Инцидент** — событие, которое нарушило или могло нарушить безопасность: чужой вход, утечка, остановка сервиса. Странная запись в журнале — ещё не инцидент, а повод проверить.\n\n## Журнал безопасности\nОбычный журнал нужен, чтобы чинить программу. Журнал безопасности отвечает на другой вопрос: **кто, что, когда и откуда сделал**.\n\nЗаписывайте:\n- входы: удачные и нет, выходы, смену пароля и второго фактора;\n- отказы в доступе (коды 401 и 403) и срабатывания ограничения частоты;\n- действия администратора: смена ролей, выгрузка данных, удаление;\n- изменения настроек и выпуск новых версий.\n\nНикогда не записывайте пароли, токены, cookie, коды из SMS и полные номера карт. Журналы читает много людей, они уходят в сторонние сервисы, и секрет в журнале — уже утечка.\n\n### Одна запись — один объект JSON\nТакие записи легко искать и считать:\n```python\nimport json\nimport logging\n\nclass JsonFormatter(logging.Formatter):\n    def format(self, record):\n        data = {\"level\": record.levelname, \"event\": record.getMessage()}\n        data |= getattr(record, \"data\", {})\n        return json.dumps(data, ensure_ascii=False)\n\nhandler = logging.StreamHandler(open(\"security.log\", \"w\", encoding=\"utf-8\"))\nhandler.setFormatter(JsonFormatter())\nlog = logging.getLogger(\"security\")\nlog.addHandler(handler)\n\nlog.warning(\"login_failed\", extra={\"data\": {\"user\": \"anna\", \"ip\": \"203.0.113.5\"}})\nprint(open(\"security.log\", encoding=\"utf-8\").read().strip())\n# {\"level\": \"WARNING\", \"event\": \"login_failed\", \"user\": \"anna\", \"ip\": \"203.0.113.5\"}\n```\nВ настоящую запись добавьте время в UTC и номер запроса (request id): он связывает строки разных сервисов об одном действии.\n\n### Подделка журнала\nЕсли чужой текст попадает в обычную строку журнала как есть, перевод строки внутри него создаст фальшивую запись:\n```python\nimport json\n\nname = \"anna\\nINFO login ok user=admin\"\nprint(f\"WARNING login failed user={name}\")\n# WARNING login failed user=anna\n# INFO login ok user=admin\nprint(json.dumps({\"event\": \"login_failed\", \"user\": name}))\n# {\"event\": \"login_failed\", \"user\": \"anna\\nINFO login ok user=admin\"}\n```\nJSON записал перевод строки двумя знаками `\\n`, и запись осталась одной строкой.\n\n### Сохранность\nВзломщик первым делом чистит журналы. Поэтому записи сразу отправляют на **другую** машину, куда сервер может добавлять, но не может там удалять. Дополнительно строки связывают цепочкой хешей: каждая запись хранит хеш вместе с предыдущим, и правка в середине ломает всё, что ниже.\n```python\nimport hashlib\n\ndef chain(lines):\n    previous = \"\"\n    for line in lines:\n        previous = hashlib.sha256((previous + line).encode()).hexdigest()\n        yield previous[:8]\n\nprint(list(chain([\"вход anna\", \"выход anna\"])))\nprint(list(chain([\"вход ivan\", \"выход anna\"])))\n# ['7541b3c7', '71e4b5cb']\n# ['4d49bb76', '4c984676']\n```\nИзменили первую строку — изменились оба хеша.\n\nСрок хранения выбирайте заранее: слишком короткий не даст расследовать старый взлом, слишком длинный — это лишние личные данные. Часто держат от трёх месяцев до года.\n\n## Признаки атаки\nЖурнал, который никто не читает, бесполезен. Нужны правила, которые будят человека. Сигналы, с которых начинают:\n- много неудачных входов, а затем **удачный** с того же адреса;\n- вход в один аккаунт из двух далёких стран за час;\n- всплеск ответов 403 и 404: кто-то перебирает номера и адреса;\n- один аккаунт скачивает намного больше обычного;\n- новый администратор, которого никто не создавал;\n- сервер соединяется с незнакомыми адресами, неожиданная нагрузка на процессор;\n- вход с логином-ловушкой, которого у вас нет и который вы нарочно оставили на видном месте.\n\nСамый ценный из них — первый. Опишем его кодом:\n```python\nfrom collections import defaultdict\n\ndef takeover(events, limit=5, window=600):\n    failures = defaultdict(list)\n    for time, ip, user, ok in events:\n        recent = [t for t in failures[ip, user] if time - t <= window]\n        if ok and len(recent) >= limit:\n            yield f\"{user} с {ip}: {len(recent)} ошибок, затем вход\"\n        failures[ip, user] = [] if ok else recent + [time]\n\nevents = [(t, \"203.0.113.5\", \"anna\", False) for t in range(0, 60, 10)]\nevents += [(70, \"203.0.113.5\", \"anna\", True), (80, \"192.0.2.7\", \"ivan\", True)]\nprint(list(takeover(events)))      # ['anna с 203.0.113.5: 6 ошибок, затем вход']\n```\n\n### Не слишком много тревог\nЕсли сигнал приходит сто раз в день, на сто первый его не посмотрят. Каждая тревога должна требовать действия. Остальное собирайте в сводку. И проверяйте сами правила: раз в месяц устройте безобидное событие и посмотрите, придёт ли сообщение.\n\n## План реагирования\nПлан пишут спокойно и заранее, потому что ночью во время взлома думать трудно. В нём одна-две страницы: кто главный, телефоны, где ключи, как отключить сервис, кому сообщить. Держите копию **вне** своей системы: она может быть недоступна.\n\nШаги почти всегда одни:\n- **Обнаружить и оценить.** Что известно, что затронуто, насколько это срочно. Назначьте одного руководителя и начните записывать все действия со временем.\n- **Сохранить следы.** Скопировать журналы, сделать снимок диска. Не переустанавливать и по возможности не выключать сервер: в памяти остаются важные данные.\n- **Сдержать.** Остановить распространение: закрыть сессии, заблокировать аккаунт, отключить сервер от сети, отозвать ключ.\n- **Устранить причину.** Закрыть дыру, найти оставленные чужие ключи, пользователей и задания по расписанию.\n- **Восстановить.** Поднять систему из проверенной копии, сделанной до взлома, сменить **все** секреты, которые сервер знал, усилить наблюдение.\n- **Извлечь уроки.** Об этом следующий раздел.\n\nЧастая ошибка — сразу всё стереть и поднять заново. Причина осталась неизвестной, и через день взлом повторится.\n\nМеры сдерживания готовьте заранее в виде кнопок. Умеете ли вы за пять минут закрыть все сессии, отозвать ключ, включить режим «только чтение»?\n\n### Кому сообщить\nЕсли утекли личные данные, закон обычно требует сообщить об этом надзорному органу в короткий срок. В Европейском союзе это 72 часа с момента, когда о нарушении узнали. Сроки вашей страны узнайте у юриста **до** происшествия.\n\nЛюдям пишут прямо: что случилось, какие данные затронуты, что вы сделали и что сделать им. Не пишите «мы серьёзно относимся к безопасности» вместо фактов и не утверждайте того, чего ещё не проверили.\n\n## Разбор инцидента\nЧерез несколько дней команда собирается и пишет **разбор** (postmortem). Главное правило — **без поиска виноватых**. Если человека накажут за честный рассказ, в следующий раз он промолчит. Вопрос не «кто нажал», а «почему система позволила».\n\nВ разборе есть:\n- краткое описание: что произошло и на кого повлияло;\n- **хронология** в UTC: когда началось, когда заметили, когда остановили;\n- причины. Спрашивайте «почему?» несколько раз подряд: утёк ключ — почему он лежал в коде — почему проверка его не нашла — почему её нет в CI;\n- что помогло и что мешало;\n- действия: у каждого один ответственный и срок. «Быть внимательнее» — не действие, «добавить поиск секретов в CI до пятницы, Анна» — действие.\n\nПолезно считать две длительности: **от начала до обнаружения** и **от обнаружения до остановки**. Первая показывает качество наблюдения, вторая — готовность плана.\n```python\nfrom datetime import datetime\n\nstart = datetime.fromisoformat(\"2027-03-01T22:10:00+00:00\")\nnoticed = datetime.fromisoformat(\"2027-03-02T09:40:00+03:00\")\nprint(noticed - start)      # 8:30:00\n```\nВремя с разными поясами вычитается верно, если пояс указан. Записи из разных систем перед сборкой хронологии переводят в UTC методом `astimezone`.\n\n## Ответственное раскрытие\nДыру в вашем сайте может найти посторонний добросовестный человек. Ему должно быть легко сообщить. Для этого по адресу `/.well-known/security.txt` кладут маленький файл:\n```text\nContact: mailto:security@shop.example\nExpires: 2027-12-31T23:59:59Z\nPreferred-Languages: ru, en\nPolicy: https://shop.example/security-policy\n```\nПоля `Contact` и `Expires` обязательны, срок советуют ставить не дальше года. В правилах (`Policy`) пишут, что разрешено проверять, чего делать нельзя и что вы не будете преследовать тех, кто правила соблюдает.\n\nКогда сообщение пришло: ответьте в первые дни, поблагодарите, проверьте, назовите срок, сообщите об исправлении. Не угрожайте: иначе следующую находку опубликуют без предупреждения.\n\nЕсли дыру нашли **вы** в чужой системе:\n- не проверяйте без разрешения: даже «просто посмотреть» может быть нарушением закона. Работайте в рамках объявленной программы;\n- остановитесь, как только убедились: не скачивайте чужие данные;\n- сообщите только владельцу, по его каналу, с понятными шагами;\n- дайте время на исправление. Обычно говорят о 90 днях;\n- не просите денег за молчание: это вымогательство.\n\n> Опасность оценивают по шкале CVSS от 0 до 10: от 9,0 — критическая, от 7,0 — высокая, от 4,0 — средняя, ниже — низкая.\n\n## Типичные ошибки\n- Журнал есть, но в нём нет адреса или имени, и найти виновника нельзя.\n- В журнал попал заголовок `Authorization`.\n- Время на серверах расходится: хронологию не собрать. Включите синхронизацию времени.\n- Сменили один пароль, хотя сервер знал десять.\n- Разбор закончился словами «будем аккуратнее».\n\n## Итоги\n- Журнал безопасности: кто, что, когда, откуда; без секретов, в JSON, с копией на другой машине.\n- Тревог мало, и каждая требует действия.\n- Порядок: оценить, сохранить следы, сдержать, устранить, восстановить, разобрать.\n- Разбор ищет причину в системе, а не виноватого; у каждого действия есть срок и ответственный.\n- `security.txt` и вежливый ответ помогают узнать о дыре раньше злоумышленника.",
  "tasks": [
   {
    "q": "Перед записью в журнал скройте секретные поля.\n\nВходные данные:\nОдна строка — событие в виде объекта JSON. Значения — строки, числа или вложенные объекты с такими же правилами.\n\nВыходные данные:\nОдна строка JSON (русские буквы остаются буквами, порядок ключей прежний). Значение поля заменяется на \"***\", если в его имени без учёта регистра есть password, token, secret, cookie или authorization. Это верно и для вложенных объектов.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nWORDS = (\"password\", \"token\", \"secret\", \"cookie\", \"authorization\")\n\ndef clean(value):\n    if not isinstance(value, dict):\n        return value\n    return {k: \"***\" if any(w in k.lower() for w in WORDS) else clean(v) for k, v in value.items()}\n\nprint(json.dumps(clean(json.loads(input())), ensure_ascii=False))",
    "method": "Проверяется часть имени, а не точное совпадение: так под правило попадут и new_password, и X-Auth-Token. Рекурсия нужна, потому что секрет часто прячется глубже, например в заголовках запроса. Лишняя звёздочка в журнале безвредна, а пропущенный токен — нет.",
    "tests": [
     {
      "input": "{\"event\": \"вход\", \"user\": \"anna\", \"password\": \"qwerty\"}",
      "expected": "{\"event\": \"вход\", \"user\": \"anna\", \"password\": \"***\"}"
     },
     {
      "input": "{\"path\": \"/api\", \"headers\": {\"Authorization\": \"Bearer abc\", \"Host\": \"shop.example\"}, \"status\": 200}",
      "expected": "{\"path\": \"/api\", \"headers\": {\"Authorization\": \"***\", \"Host\": \"shop.example\"}, \"status\": 200}"
     },
     {
      "input": "{\"reset\": {\"New_Password\": \"x1\", \"ResetToken\": {\"value\": \"y2\"}}, \"ip\": \"192.0.2.1\"}",
      "expected": "{\"reset\": {\"New_Password\": \"***\", \"ResetToken\": \"***\"}, \"ip\": \"192.0.2.1\"}"
     }
    ]
   },
   {
    "q": "Напишите файл security.txt для сайта. Связь — почта security@shop.example. Файл действует до конца 2027 года (31 декабря, 23:59:59 UTC). Удобные языки — русский и английский.\n\nЧто нужно написать:\nТри строки вида «Поле: значение» в любом порядке: Contact, Expires, Preferred-Languages.",
    "lang": "text",
    "starter": "",
    "solution": "Contact: mailto:security@shop.example\nExpires: 2027-12-31T23:59:59Z\nPreferred-Languages: ru, en",
    "method": "Contact — это адрес целиком, поэтому перед почтой пишут mailto. Срок нужен, чтобы старому файлу не верили: вдруг почту уже никто не читает. Буква Z в конце времени означает UTC. Файл кладут по адресу /.well-known/security.txt.",
    "tests": [
     {
      "check": "lines.some(l => /^contact\\s*:\\s*mailto:security@shop\\.example$/i.test(l))",
      "label": "Почта для связи с mailto"
     },
     {
      "check": "lines.filter(l => /^expires\\s*:/i.test(l)).length === 1 && lines.some(l => /^expires\\s*:\\s*2027-12-31t23:59:59(\\.0+)?(z|\\+00:00)$/i.test(l))",
      "label": "Срок действия в правильном виде"
     },
     {
      "check": "lines.some(l => /^preferred-languages\\s*:\\s*(ru\\s*,\\s*en|en\\s*,\\s*ru)$/i.test(l))",
      "label": "Языки: русский и английский"
     }
    ]
   },
   {
    "q": "Клиент прислал жалобу: его данные видны посторонним, в журнале — чужой вход с его именем. Расставьте шаги реагирования по порядку.\n\nЧто нужно написать:\nШесть слов, каждое на своей строке: восстановить, оценить, сдержать, разобрать, сохранить, устранить. Слова означают: сохранить — следы (журналы и снимок диска), сдержать — остановить распространение, устранить — причину, разобрать — провести разбор с командой.",
    "lang": "text",
    "starter": "",
    "solution": "оценить\nсохранить\nсдержать\nустранить\nвосстановить\nразобрать",
    "method": "Сначала понять, что происходит, и сохранить следы, пока их не стёрли ваши же действия. Потом остановить ущерб, найти и закрыть причину. Восстанавливать раньше, чем закрыта дыра, бесполезно: войдут снова. Если данные уходят прямо сейчас, сдерживание и сохранение следов делают два человека одновременно.",
    "tests": [
     {
      "check": "lines.length === 6 && lines.slice(0, 2).map(l => l.toLowerCase().replace(/[^а-яё]/g, \"\")).join(\" \") === \"оценить сохранить\"",
      "label": "Сначала оценка и сохранение следов"
     },
     {
      "check": "lines.length === 6 && lines.slice(2, 4).map(l => l.toLowerCase().replace(/[^а-яё]/g, \"\")).join(\" \") === \"сдержать устранить\"",
      "label": "Затем сдержать и устранить причину"
     },
     {
      "check": "lines.length === 6 && lines.slice(4).map(l => l.toLowerCase().replace(/[^а-яё]/g, \"\")).join(\" \") === \"восстановить разобрать\"",
      "label": "В конце восстановление и разбор"
     }
    ]
   },
   {
    "q": "Найдите сотрудников, которые выгрузили подозрительно много.\n\nТаблицы:\nevents(id, user, action, rows_count, day) — действие (view или export), сколько строк данных оно вернуло и день в виде ГГГГ-ММ-ДД.\n\nВыходные данные:\nСтолбцы: day, user и сумма rows_count за этот день. Учитываются только действия export. Нужны пары «день и сотрудник», у которых сумма больше 1000. Сортировка: сумма по убыванию, затем day и user по возрастанию.",
    "lang": "sql",
    "starter": "",
    "solution": "SELECT day, user, SUM(rows_count) AS total\nFROM events\nWHERE action = 'export'\nGROUP BY day, user\nHAVING SUM(rows_count) > 1000\nORDER BY total DESC, day, user;",
    "method": "Много маленьких выгрузок не менее подозрительны, чем одна большая, поэтому считают сумму за день, а не отдельные события. WHERE отбирает строки до подсчёта, HAVING — группы после него. Порог подбирают по обычной работе: для бухгалтера и стажёра он разный.",
    "tests": [
     {
      "setup": "CREATE TABLE events (id INTEGER, user TEXT, action TEXT, rows_count INTEGER, day TEXT);\nINSERT INTO events VALUES (1, 'anna', 'export', 600, '2027-03-01'), (2, 'anna', 'export', 500, '2027-03-01'), (3, 'ivan', 'view', 9000, '2027-03-01'), (4, 'ivan', 'export', 5000, '2027-03-02'), (5, 'anna', 'export', 900, '2027-03-02');",
      "expected": "2027-03-02|ivan|5000\n2027-03-01|anna|1100"
     },
     {
      "setup": "CREATE TABLE events (id INTEGER, user TEXT, action TEXT, rows_count INTEGER, day TEXT);\nINSERT INTO events VALUES (1, 'oleg', 'export', 1000, '2027-03-01'), (2, 'vera', 'export', 1001, '2027-03-01');",
      "expected": "2027-03-01|vera|1001"
     },
     {
      "setup": "CREATE TABLE events (id INTEGER, user TEXT, action TEXT, rows_count INTEGER, day TEXT);\nINSERT INTO events VALUES (1, 'b', 'export', 2000, '2027-03-05'), (2, 'a', 'export', 2000, '2027-03-05'), (3, 'c', 'export', 2000, '2027-03-04');",
      "expected": "2027-03-04|c|2000\n2027-03-05|a|2000\n2027-03-05|b|2000"
     }
    ]
   },
   {
    "q": "Соберите хронологию инцидента из записей разных систем, у которых разные часовые пояса.\n\nВходные данные:\nПервая строка — число записей n (от 1 до 50). Дальше n строк: время в виде 2027-03-01T22:10:00+03:00 (пояс указан всегда), пробел и описание до конца строки.\n\nВыходные данные:\nn строк по возрастанию времени: «ГГГГ-ММ-ДД ЧЧ:ММ:СС описание», время в UTC. При одинаковом времени сохраняется порядок ввода. Последняя строка — «длительность: M мин», целое число полных минут от первого события до последнего.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime, timezone\n\nevents = []\nfor _ in range(int(input())):\n    stamp, text = input().split(\" \", 1)\n    events.append((datetime.fromisoformat(stamp).astimezone(timezone.utc), text))\n\nevents.sort(key=lambda event: event[0])\nfor moment, text in events:\n    print(moment.strftime(\"%Y-%m-%d %H:%M:%S\"), text)\nminutes = (events[-1][0] - events[0][0]).total_seconds() // 60\nprint(f\"длительность: {int(minutes)} мин\")",
    "method": "Если сортировать сами строки, событие с поясом +03:00 встанет не на своё место. Сначала всё переводят в UTC, потом сравнивают. Ключ сортировки — только время: sorted и sort в Python сохраняют порядок равных элементов, поэтому записи одной секунды не перемешаются.",
    "tests": [
     {
      "input": "3\n2027-03-02T01:10:00+03:00 чужой вход\n2027-03-01T21:50:30+00:00 перебор паролей\n2027-03-02T09:40:00+03:00 жалоба клиента",
      "expected": "2027-03-01 21:50:30 перебор паролей\n2027-03-01 22:10:00 чужой вход\n2027-03-02 06:40:00 жалоба клиента\nдлительность: 529 мин"
     },
     {
      "input": "1\n2027-01-01T00:30:00+05:00 ключ отозван",
      "expected": "2026-12-31 19:30:00 ключ отозван\nдлительность: 0 мин"
     },
     {
      "input": "3\n2027-05-01T12:00:00+02:00 второй шаг\n2027-05-01T10:00:00+00:00 третий шаг\n2027-05-01T04:59:00-05:00 первый шаг",
      "expected": "2027-05-01 09:59:00 первый шаг\n2027-05-01 10:00:00 второй шаг\n2027-05-01 10:00:00 третий шаг\nдлительность: 1 мин"
     }
    ]
   },
   {
    "q": "Напишите правило тревоги «перебор удался».\n\nВходные данные:\nПервая строка — порог limit и окно window в секундах (целые от 1). Вторая — число событий n (от 1 до 200). Дальше n строк: время в секундах (не убывает), IP-адрес, имя и результат (ok или fail).\n\nВыходные данные:\nТревога поднимается, когда человек вошёл удачно, а до этого с того же адреса в тот же аккаунт было не меньше limit ошибок, случившихся не раньше чем за window секунд до входа. Строка тревоги: «время имя адрес: ошибок K». Удачный вход обнуляет ошибки этой пары. Если тревог нет — «тихо».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\nlimit, window = map(int, input().split())\nfailures = defaultdict(list)\nalerts = 0\nfor _ in range(int(input())):\n    time, ip, user, result = input().split()\n    time = int(time)\n    key = ip, user\n    if result == \"fail\":\n        failures[key].append(time)\n        continue\n    recent = [t for t in failures.pop(key, []) if time - t <= window]\n    if len(recent) >= limit:\n        alerts += 1\n        print(f\"{time} {user} {ip}: ошибок {len(recent)}\")\nif not alerts:\n    print(\"тихо\")",
    "method": "Сами ошибки случаются каждый день, а вот ошибки с удачным входом в конце — повод проверить человека и закрыть его сессии. Ключ — пара из адреса и имени. Окно отсекает вчерашние опечатки. Метод pop сразу и достаёт, и обнуляет список.",
    "tests": [
     {
      "input": "3 60\n6\n0 203.0.113.5 anna fail\n10 203.0.113.5 anna fail\n20 203.0.113.5 anna fail\n25 192.0.2.7 anna ok\n30 203.0.113.5 anna ok\n40 203.0.113.5 anna ok",
      "expected": "30 anna 203.0.113.5: ошибок 3"
     },
     {
      "input": "2 10\n3\n0 192.0.2.1 ivan fail\n5 192.0.2.1 ivan fail\n11 192.0.2.1 ivan ok",
      "expected": "тихо"
     },
     {
      "input": "2 10\n6\n0 192.0.2.1 ivan fail\n1 192.0.2.1 oleg fail\n5 192.0.2.1 ivan fail\n9 192.0.2.1 oleg fail\n10 192.0.2.1 ivan ok\n11 192.0.2.1 oleg ok",
      "expected": "10 ivan 192.0.2.1: ошибок 2\n11 oleg 192.0.2.1: ошибок 2"
     }
    ]
   },
   {
    "q": "Разберите сообщения о найденных уязвимостях: назначьте срок исправления.\n\nВходные данные:\nПервая строка — число сообщений n (от 1 до 50). Дальше n строк: дата сообщения ГГГГ-ММ-ДД, оценка CVSS (от 0.0 до 10.0) и место — одно слово, например /login. Сообщения идут по возрастанию даты.\n\nВыходные данные:\nn строк. Если о том же месте уже сообщали раньше — «место: повтор». Иначе «место: опасность, исправить до ДАТА». Опасность и срок в днях от даты сообщения: от 9.0 — критическая, 2; от 7.0 — высокая, 7; от 4.0 — средняя, 30; ниже — низкая, 90.",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date, timedelta\n\nLEVELS = [(9.0, \"критическая\", 2), (7.0, \"высокая\", 7), (4.0, \"средняя\", 30), (0.0, \"низкая\", 90)]\nseen = set()\nfor _ in range(int(input())):\n    day, score, place = input().split()\n    if place in seen:\n        print(f\"{place}: повтор\")\n        continue\n    seen.add(place)\n    for border, name, days in LEVELS:\n        if float(score) >= border:\n            until = date.fromisoformat(day) + timedelta(days=days)\n            print(f\"{place}: {name}, исправить до {until}\")\n            break",
    "method": "Таблица границ записана от большей к меньшей, поэтому первое совпадение и есть ответ. Сроки обещают заранее в правилах раскрытия, чтобы автор сообщения знал, чего ждать. Повтор тоже не выбрасывают молча: человеку отвечают, что о проблеме уже знают.",
    "tests": [
     {
      "input": "4\n2027-02-27 9.8 /login\n2027-02-28 7.0 /orders\n2027-03-01 5.3 /login\n2027-03-01 3.9 /about",
      "expected": "/login: критическая, исправить до 2027-03-01\n/orders: высокая, исправить до 2027-03-07\n/login: повтор\n/about: низкая, исправить до 2027-05-30"
     },
     {
      "input": "1\n2027-12-15 4.0 /upload",
      "expected": "/upload: средняя, исправить до 2028-01-14"
     },
     {
      "input": "2\n2028-02-27 9.0 /a\n2028-02-28 8.9 /b",
      "expected": "/a: критическая, исправить до 2028-02-29\n/b: высокая, исправить до 2028-03-06"
     }
    ]
   },
   {
    "q": "Проверьте, не меняли ли журнал. Каждая запись хранит хеш, связанный с предыдущей.\n\nВходные данные:\nПервая строка — число записей n (от 1 до 100). Дальше n строк: 8 знаков хеша, пробел и текст записи. Полный хеш записи — SHA-256 в шестнадцатеричном виде от строки «полный хеш предыдущей записи + текст» в UTF-8; у первой записи предыдущий хеш — пустая строка. В журнал попадают первые 8 знаков.\n\nВыходные данные:\n«журнал цел», если все хеши верны. Иначе «первая подмена: строка N» — номер первой записи (с 1), у которой хеш не сошёлся.",
    "lang": "python",
    "starter": "",
    "solution": "import hashlib\n\ndef check():\n    previous = \"\"\n    for number in range(1, int(input()) + 1):\n        saved, text = input().split(\" \", 1)\n        previous = hashlib.sha256((previous + text).encode()).hexdigest()\n        if previous[:8] != saved:\n            return f\"первая подмена: строка {number}\"\n    return \"журнал цел\"\n\nprint(check())",
    "method": "После изменённой строки не сходятся и все следующие, поэтому доверять можно только записям выше найденной. Удаление строки из середины тоже видно. Но тот, кто может переписать весь файл, пересчитает и хеши, поэтому последний хеш регулярно отправляют на другую машину или подписывают ключом.",
    "tests": [
     {
      "input": "3\n7541b3c7 вход anna\n88455575 роль ivan admin\nbe8f0ae0 выход anna",
      "expected": "журнал цел"
     },
     {
      "input": "3\n7541b3c7 вход anna\n88455575 роль ivan reader\nbe8f0ae0 выход anna",
      "expected": "первая подмена: строка 2"
     },
     {
      "input": "2\n7541b3c7 вход anna\nbe8f0ae0 выход anna",
      "expected": "первая подмена: строка 2"
     }
    ]
   },
   {
    "q": "Подведите итоги инцидентов за квартал.\n\nВходные данные:\nПервая строка — число инцидентов n (от 1 до 50). Дальше n строк JSON с ключами name, started, noticed, stopped (время вида 2027-03-01T10:00:00+00:00) и actions — список действий после разбора. У действия есть text и могут быть owner и due.\n\nВыходные данные:\nДля каждого инцидента строка «имя: заметили через A мин, остановили через B мин» (целые числа; A — от started до noticed, B — от noticed до stopped). Затем «в среднем: A мин, B мин» — средние, округлённые вниз. Затем для каждого действия, у которого нет owner или due (или они пустые), строка «доработать: текст». Если таких действий нет — «все действия назначены».",
    "lang": "javascript",
    "starter": "",
    "solution": "const n = Number(prompt());\nconst minutes = (from, to) => (Date.parse(to) - Date.parse(from)) / 60000;\nlet sumNoticed = 0;\nlet sumStopped = 0;\nconst unfinished = [];\nfor (let i = 0; i < n; i++) {\n  const item = JSON.parse(prompt());\n  const noticed = minutes(item.started, item.noticed);\n  const stopped = minutes(item.noticed, item.stopped);\n  sumNoticed += noticed;\n  sumStopped += stopped;\n  console.log(`${item.name}: заметили через ${noticed} мин, остановили через ${stopped} мин`);\n  for (const action of item.actions) {\n    if (!action.owner || !action.due) unfinished.push(action.text);\n  }\n}\nconsole.log(`в среднем: ${Math.floor(sumNoticed / n)} мин, ${Math.floor(sumStopped / n)} мин`);\nif (unfinished.length === 0) console.log(\"все действия назначены\");\nfor (const text of unfinished) console.log(\"доработать: \" + text);",
    "method": "Date.parse учитывает часовой пояс, поэтому разность верна даже для записей из разных систем. Две длительности ведут к разным решениям: большая первая — мало сигналов, большая вторая — нет готовых мер. Действие без владельца и срока почти никогда не делают.",
    "tests": [
     {
      "input": "2\n{\"name\": \"утечка ключа\", \"started\": \"2027-03-01T10:00:00+00:00\", \"noticed\": \"2027-03-01T14:00:00+00:00\", \"stopped\": \"2027-03-01T14:25:00+00:00\", \"actions\": [{\"text\": \"поиск секретов в CI\", \"owner\": \"Анна\", \"due\": \"2027-03-05\"}, {\"text\": \"быть внимательнее\"}]}\n{\"name\": \"перебор\", \"started\": \"2027-03-10T12:00:00+03:00\", \"noticed\": \"2027-03-10T09:05:00+00:00\", \"stopped\": \"2027-03-10T09:15:00+00:00\", \"actions\": []}",
      "expected": "утечка ключа: заметили через 240 мин, остановили через 25 мин\nперебор: заметили через 5 мин, остановили через 10 мин\nв среднем: 122 мин, 17 мин\nдоработать: быть внимательнее"
     },
     {
      "input": "1\n{\"name\": \"сбой\", \"started\": \"2027-01-01T00:00:00+00:00\", \"noticed\": \"2027-01-01T00:00:00+00:00\", \"stopped\": \"2027-01-01T01:00:00+00:00\", \"actions\": []}",
      "expected": "сбой: заметили через 0 мин, остановили через 60 мин\nв среднем: 0 мин, 60 мин\nвсе действия назначены"
     },
     {
      "input": "1\n{\"name\": \"XSS\", \"started\": \"2027-02-01T00:00:00+00:00\", \"noticed\": \"2027-02-02T00:00:00+00:00\", \"stopped\": \"2027-02-02T00:30:00+00:00\", \"actions\": [{\"text\": \"тест\", \"owner\": \"Иван\", \"due\": \"\"}, {\"text\": \"CSP\", \"owner\": \"Вера\", \"due\": \"2027-02-10\"}]}",
      "expected": "XSS: заметили через 1440 мин, остановили через 30 мин\nв среднем: 1440 мин, 30 мин\nдоработать: тест"
     }
    ]
   },
   {
    "q": "Определите размах взлома: какие аккаунты и адреса использовал злоумышленник.\n\nВходные данные:\nПервая строка — известный адрес злоумышленника. Вторая — обычные адреса сотрудников через пробел (им доверяют; строка может быть пустой). Третья — число удачных входов n (от 1 до 200). Дальше n строк: имя и адрес.\n\nВыходные данные:\nПравила: аккаунт захвачен, если в него входили с адреса злоумышленника. Любой адрес, с которого входили в захваченный аккаунт и которому не доверяют, тоже считается адресом злоумышленника. Правила применяются снова и снова, пока появляется что-то новое. Первая строка — «аккаунты: » и имена по алфавиту через пробел или «нет». Вторая — «адреса: » и адреса злоумышленника, отсортированные как строки, через пробел. Порядок входов во времени не учитывайте.",
    "lang": "python",
    "starter": "",
    "solution": "bad_ips = {input().strip()}\ntrusted = set(input().split())\nlogins = [input().split() for _ in range(int(input()))]\n\naccounts = set()\nwhile True:\n    new_accounts = {user for user, ip in logins if ip in bad_ips} - accounts\n    accounts |= new_accounts\n    new_ips = {ip for user, ip in logins if user in accounts and ip not in trusted} - bad_ips\n    bad_ips |= new_ips\n    if not new_accounts and not new_ips:\n        break\n\nprint(\"аккаунты:\", \" \".join(sorted(accounts)) or \"нет\")\nprint(\"адреса:\", \" \".join(sorted(bad_ips)))",
    "method": "Каждая находка открывает следующую: адрес ведёт к аккаунту, аккаунт — к новому адресу. Цикл заканчивается, когда за проход ничего не добавилось. Без списка доверенных адресов офис попал бы в подозреваемые, а за ним и все сотрудники. Результат — список тех, чьи сессии закрыть и чьи пароли сменить.",
    "tests": [
     {
      "input": "203.0.113.5\n192.0.2.1 192.0.2.2\n6\nanna 192.0.2.1\nanna 203.0.113.5\nanna 198.51.100.9\nivan 192.0.2.1\nvera 198.51.100.9\noleg 192.0.2.2",
      "expected": "аккаунты: anna vera\nадреса: 198.51.100.9 203.0.113.5"
     },
     {
      "input": "203.0.113.5\n\n2\nanna 192.0.2.1\nivan 192.0.2.2",
      "expected": "аккаунты: нет\nадреса: 203.0.113.5"
     },
     {
      "input": "203.0.113.5\n192.0.2.1\n5\nd 198.51.100.3\nc 198.51.100.3\nc 198.51.100.2\nb 198.51.100.2\nb 203.0.113.5",
      "expected": "аккаунты: b c d\nадреса: 198.51.100.2 198.51.100.3 203.0.113.5"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что должно быть в каждой записи журнала безопасности?",
    "o": [
     "Кто, что, когда и откуда сделал",
     "Имя, пароль и время входа",
     "Только текст ошибки и номер строки кода",
     "Полное содержимое запроса и ответа"
    ],
    "a": 0,
    "e": "Этого хватает для расследования, а секретам и лишним данным в журнале не место."
   },
   {
    "q": "Чем опасен перевод строки в имени пользователя, которое пишут в обычный журнал?",
    "o": [
     "Он создаёт поддельную запись в журнале",
     "Он останавливает программу с ошибкой",
     "Он стирает предыдущие строки журнала",
     "Он меняет пароль этого пользователя"
    ],
    "a": 0,
    "e": "Вторая часть имени выглядит как отдельное событие. Запись в JSON такого не допускает."
   },
   {
    "q": "Почему журналы отправляют на другую машину?",
    "o": [
     "Там они занимают меньше места",
     "Там их проще переводить на другой язык",
     "Так быстрее работает сам сайт",
     "Взломщик сервера не сможет их стереть"
    ],
    "a": 3,
    "e": "Следы чистят в первую очередь, поэтому копия должна быть недоступна взломанному серверу."
   },
   {
    "q": "Какой сигнал говорит, что перебор паролей удался?",
    "o": [
     "Одна ошибка входа у нового сотрудника",
     "Много ошибок входа с разных адресов",
     "Много ошибок и удачный вход с того же адреса",
     "Несколько удачных входов подряд"
    ],
    "a": 2,
    "e": "Ошибки — это попытка, а вход после них — вероятный захват аккаунта."
   },
   {
    "q": "Чем плохи сотни тревог в день?",
    "o": [
     "Они слишком быстро заполняют диск",
     "Их перестают читать и пропускают важную",
     "Они раскрывают пароли пользователей",
     "Они останавливают работу фаервола"
    ],
    "a": 1,
    "e": "Каждая тревога должна требовать действия, остальное собирают в сводку."
   },
   {
    "q": "Почему нельзя сразу стереть взломанный сервер и поднять новый?",
    "o": [
     "Пропадут следы, и причина останется неизвестной",
     "Новый сервер не получит тот же адрес",
     "Закон запрещает удалять любые файлы",
     "Резервная копия при этом удалится сама"
    ],
    "a": 0,
    "e": "Сначала сохраняют журналы и снимок диска, иначе взлом повторится тем же путём."
   },
   {
    "q": "Что относится к сдерживанию?",
    "o": [
     "Закрыть сессии и отозвать утёкший ключ",
     "Написать разбор и назначить действия",
     "Обновить библиотеку с уязвимостью",
     "Поднять базу из резервной копии"
    ],
    "a": 0,
    "e": "Сдерживание останавливает ущерб прямо сейчас, причину устраняют следующим шагом."
   },
   {
    "q": "Какой вывод разбора инцидента хороший?",
    "o": [
     "Добавить поиск секретов в CI, Анна, до пятницы",
     "Анна виновата, сделать ей замечание",
     "Всем быть внимательнее при работе",
     "Такое больше никогда не повторится"
    ],
    "a": 0,
    "e": "У хорошего действия есть понятный результат, ответственный и срок."
   },
   {
    "q": "Какие поля обязательны в security.txt?",
    "o": [
     "Policy и Hiring",
     "Name и Password",
     "Encryption и Languages",
     "Contact и Expires"
    ],
    "a": 3,
    "e": "Нужны способ связи и срок, до которого файлу можно верить."
   },
   {
    "q": "Вы случайно заметили дыру на чужом сайте. Что правильно?",
    "o": [
     "Остановиться и сообщить владельцу по его каналу",
     "Скачать часть данных как доказательство",
     "Сразу написать о ней в социальных сетях",
     "Потребовать плату за молчание"
    ],
    "a": 0,
    "e": "Владельцу дают время на исправление, а чужие данные не трогают."
   }
  ]
 }
]);
