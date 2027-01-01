addLessons("devops", [
 {
  "id": "do-2-3",
  "body": "## Что получится в конце урока\nСервер готов, Nginx отвечает по IP-адресу. Осталось дать сайту имя и включить HTTPS. Что такое DNS и TLS, вы знаете из курса о вебе. Здесь мы займёмся практикой: какие записи завести, как проверить и как получить сертификат, который продлевает себя сам.\n\nПорядок важен:\n- зарегистрировать домен и решить, где живёт его зона;\n- создать записи DNS и дождаться, пока их увидят;\n- настроить сайт в Nginx на порту 80;\n- получить сертификат и проверить продление.\n\nЕсли начать с сертификата, ничего не выйдет: центр выдаёт его только для имени, которое уже ведёт на ваш сервер.\n\n## Domain Configuration\nЕсть две роли, и их часто путают:\n- **регистратор** — у него вы оплачиваете имя;\n- **DNS-хостинг** — его серверы хранят зону и отвечают на вопросы о домене.\n\nЭто может быть одна компания или две разные. У регистратора указывают **серверы имён** (записи NS), например `ns1.example.net` и `ns2.example.net`. Они говорят всему миру, где искать зону. Поменяли NS — и записи нужно править уже в новом месте. Частая ошибка: человек меняет запись у регистратора, а домен давно обслуживает другая компания, и ничего не происходит.\n\nПеред переносом зоны к другой компании сначала создайте там **все** записи, в том числе почтовые, и только потом меняйте NS.\n\n> Включите автопродление домена и второй фактор в кабинете регистратора. Потеря домена хуже потери сервера: сервер можно поднять заново.\n\n## DNS Records\nУ каждой записи есть имя, срок хранения (TTL), тип и значение. В кабинете это форма с полями, а в файле зоны — строка:\n```text\n$ORIGIN example.com.\n$TTL 3600\n@       IN  A      203.0.113.5\n@       IN  AAAA   2001:db8::5\nwww     IN  CNAME  example.com.\nmail    IN  A      203.0.113.6\n@       IN  MX     10 mail\n@       IN  TXT    \"v=spf1 mx -all\"\n@       IN  CAA    0 issue \"letsencrypt.org\"\n```\n- `$ORIGIN` — к какому домену относятся короткие имена;\n- `@` — сам домен, `example.com`;\n- `www` — короткое имя, к нему допишется `.example.com`;\n- точка в конце значит «имя полное, ничего не дописывать».\n\nЗабытая точка — классическая ошибка. Строка `www IN CNAME example.com` без неё превращается в имя `example.com.example.com`. Программа проверки зон показывает это наглядно:\n```bash\nnamed-checkzone -D example.com zone.txt\n# www.example.com.   3600 IN CNAME   example.com.example.com.\n```\nВ веб-кабинетах точку обычно ставят за вас, но не везде. После сохранения всегда проверяйте результат.\n\n### A Records\nЗапись **A** связывает имя с адресом IPv4. Для сайта её достаточно. Несколько записей A с одним именем дают простую раздачу: посетители попадают на разные серверы. Но DNS не знает, что один из них упал.\n\n### AAAA Records\nЗапись **AAAA** делает то же для IPv6. Создавайте её, только если IPv6 на сервере **работает**: Nginx слушает его (`listen [::]:80;`), и брандмауэр его пропускает. Иначе часть посетителей пойдёт по неработающему адресу. Центр сертификатов тоже сначала пробует IPv6 — отсюда загадочные ошибки у тех, кто оставил старую запись AAAA.\n\n### CNAME\n**CNAME** — псевдоним. Удобно вести `www` на `example.com`: при переезде меняется одна запись A. Правила:\n- у имени с CNAME не может быть других записей;\n- поэтому CNAME нельзя поставить на сам домен `@`, там уже есть SOA и NS;\n- значение — имя, а не адрес и не ссылка с `https://`.\n\nCNAME не перенаправляет браузер и не меняет адрес в строке. Перенаправление делает веб-сервер.\n\n### MX Records\nЗапись **MX** говорит, куда нести почту для адресов `кто-то@example.com`. У неё есть приоритет, и сначала пробуют **меньшее** число. Значение — имя сервера. Это имя должно иметь запись A или AAAA, вести MX на CNAME нельзя.\n\nНа своём сервере почту поднимают редко: её трудно защитить от спама и самим не попасть в спам. Обычно берут готовую службу, и она даёт значения для MX.\n\n### TXT Records\nВ **TXT** кладут текст для программ. Чаще всего:\n- подтверждение, что домен ваш, — строка от поисковика или почтовой службы;\n- **SPF** — кому разрешено слать почту от имени домена;\n- **DKIM** — открытый ключ для проверки подписи писем, имя вида `mail._domainkey`;\n- **DMARC** — что делать с письмами, которые проверку не прошли, имя `_dmarc`.\n\nРазберём SPF. Письмо пришло с некоторого IP-адреса. Почтовый сервер читает правила слева направо, и первое подошедшее решает:\n```text\nv=spf1 ip4:203.0.113.0/24 mx -all\n```\n- `ip4:…` — адрес или сеть, `mx` — почтовые серверы домена, `include:…` — правила другой компании;\n- `all` подходит всегда, поэтому стоит последним;\n- знак перед правилом — ответ: `+` или ничего — можно, `~` — подозрительно, `-` — запрещено.\n\nНа домен нужна **одна** запись SPF. Если служб две, их правила объединяют в одной строке.\n\nОтдельный тип **CAA** перечисляет центры, которым разрешено выпускать сертификаты для домена.\n\n## Проверка записей\nКоманда `dig` из пакета `bind9-dnsutils` показывает, что на самом деле отвечает DNS:\n```bash\ndig www.example.com\n# ;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 36865\n# ;; ANSWER SECTION:\n# www.example.com.   3600  IN  CNAME  example.com.\n# example.com.       3600  IN  A      203.0.113.5\n\ndig example.com MX +short               # 10 mail.example.com.\ndig example.com NS +short               # кто отвечает за зону\ndig @1.1.1.1 example.com A +short       # спросить конкретный резолвер\ndig @ns1.example.net example.com A      # спросить первоисточник, мимо кеша\n```\nСтатус `NXDOMAIN` значит «такого имени нет совсем». `NOERROR` без ответов — имя есть, но записи этого типа нет.\n\nЕсли первоисточник отдаёт новое значение, а резолвер старое, всё в порядке: ждите, пока кончится TTL. Отрицательный ответ «имени нет» тоже хранится в кеше. Поэтому сначала создайте запись, а потом проверяйте её.\n\n## SSL Certificates\n**Сертификат** подтверждает, что открытый ключ принадлежит вашему домену. На сервере лежат два файла:\n- `fullchain.pem` — ваш сертификат и промежуточный, то есть вся цепочка;\n- `privkey.pem` — закрытый ключ. Его не показывают и не копируют в Git.\n\nЕсли вместо цепочки подключить один свой сертификат, браузер может открыть сайт, а `curl` и программы на Python — нет.\n\nСертификат действует только для имён из списка **SAN**. Имя со звёздочкой `*.example.com` подходит для `shop.example.com`, но не для `example.com` и не для `a.b.example.com`.\n\n## Let's Encrypt\n**Let's Encrypt** — бесплатный центр сертификации. Он общается с программами по протоколу **ACME** и просит доказать, что домен ваш:\n- **HTTP-01** — программа кладёт файл, и центр открывает его по адресу `http://домен/.well-known/acme-challenge/…`. Нужен открытый порт 80;\n- **DNS-01** — программа создаёт запись TXT с именем `_acme-challenge`. Порты не нужны. Это единственный способ получить сертификат со звёздочкой.\n\nСамая известная программа — **certbot**. Если сайт уже описан в Nginx с верным `server_name`, хватит двух команд:\n```bash\nsudo apt install certbot python3-certbot-nginx\nsudo certbot --nginx -d example.com -d www.example.com\n```\nCertbot докажет владение, получит сертификат, положит его в `/etc/letsencrypt/live/example.com/` и сам допишет настройки Nginx.\n\n### Продление\nСрок короткий намеренно: украденный ключ быстро станет бесполезным. Долго это были 90 дней. С 10 февраля 2027 года Let's Encrypt выдаёт сертификаты на 64 дня, а дальше срок уменьшат до 45. Поэтому вручную не продлевают. Вместе с пакетом ставится таймер systemd, который дважды в день запускает `certbot renew`. Команда продлевает только то, что скоро кончится:\n```bash\nsystemctl list-timers certbot.timer     # таймер работает?\nsudo certbot certificates               # имена и сроки\nsudo certbot renew --dry-run            # пробное продление на тестовом сервере\n```\nNginx читает сертификат при запуске и при `reload`. С ключом `--nginx` certbot перезагрузит его сам. В других случаях добавьте `--deploy-hook \"systemctl reload nginx\"`.\n\nПисьма об окончании срока Let's Encrypt больше не присылает, поэтому срок проверяет ваш мониторинг.\n\n> Учитесь на тестовом сервере: ключ --test-cert. У рабочего есть пределы: например, 5 одинаковых сертификатов за 7 дней и 5 неудачных проверок имени за час.\n\n## SSL/TLS\nВот настройка Nginx целиком. Certbot пишет примерно то же самое:\n```text\nserver {\n    listen 80;\n    server_name example.com www.example.com;\n    return 301 https://$host$request_uri;\n}\n\nserver {\n    listen 443 ssl;\n    server_name example.com www.example.com;\n\n    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;\n    ssl_protocols TLSv1.2 TLSv1.3;\n    add_header Strict-Transport-Security \"max-age=31536000\" always;\n\n    location / {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n```\n- первый блок отправляет всех на HTTPS. `$request_uri` сохраняет путь и параметры: `/cart?id=5` останется собой;\n- `ssl_protocols` запрещает старые версии;\n- **HSTS** (`Strict-Transport-Security`) велит браузеру год ходить только по HTTPS. Сначала поставьте час (`max-age=3600`) и убедитесь, что всё работает: отменить заголовок у посетителей нельзя.\n\nHTTP/2 включают словом в строке `listen 443 ssl http2;`, а с версии 1.25.1 — отдельной директивой `http2 on;`.\n\nПроверяем:\n```bash\ncurl -I http://example.com/cart?id=5\n# HTTP/1.1 301 Moved Permanently\n# Location: https://example.com/cart?id=5\n\necho | openssl s_client -connect example.com:443 -servername example.com 2>/dev/null \\\n  | openssl x509 -noout -dates -ext subjectAltName\n# notBefore=Jan  1 07:41:53 2027 GMT\n# notAfter=Jan 31 07:41:53 2027 GMT\n# X509v3 Subject Alternative Name:\n#     DNS:example.com, DNS:www.example.com\n```\nПервая часть команды подключается и печатает сертификат, вторая читает из него срок и имена. Строку со сроком легко разобрать в Python:\n```python\nfrom datetime import datetime\n\nline = \"notAfter=Jan 31 07:41:53 2027 GMT\"\nend = datetime.strptime(line.split(\"=\")[1], \"%b %d %H:%M:%S %Y GMT\")\nnow = datetime(2027, 1, 20, 12, 0, 0)\nprint((end - now).days)            # 10\n```\n\n### Что говорят ошибки\n- `self-signed certificate` — сертификат подписан самим собой, или сервер отдал заглушку;\n- `unable to get local issuer certificate` — чаще всего забыта цепочка: подключён не `fullchain.pem`;\n- `no alternative certificate subject name matches` — имени нет в списке SAN;\n- `certificate has expired` — срок вышел, или продлили, но не перезагрузили Nginx;\n- бесконечные перенаправления — программа не видит `X-Forwarded-Proto` и сама отправляет на HTTPS.\n\n## Типичные ошибки\n- Забыли порт 80 или 443 в брандмауэре сервера **или** в панели облака.\n- Закрыли порт 80 после получения сертификата: проверка HTTP-01 при продлении не пройдёт.\n- Оставили старую запись AAAA.\n- Открыли права на `privkey.pem`, чтобы «заработало».\n- Проверили сайт на своём компьютере с записью в `/etc/hosts` и решили, что DNS настроен.\n\n## Итоги\n- NS решают, где живёт зона, и записи меняют именно там.\n- A и AAAA дают адреса, CNAME — псевдоним, MX — почту, TXT — текст для программ.\n- `dig` показывает правду, а разница между серверами обычно объясняется TTL.\n- `certbot --nginx` получает сертификат, таймер продлевает, `renew --dry-run` проверяет.\n- Порт 80 остаётся открытым: он нужен для перенаправления и продления.",
  "tasks": [
   {
    "q": "Превратите имена из файла зоны в полные.\n\nВходные данные:\nПервая строка — домен зоны без точки в конце, например example.com. Вторая — число имён n (от 1 до 50). Дальше n строк, в каждой одно имя: «@», короткое имя без точки в конце или полное имя с точкой в конце.\n\nВыходные данные:\nn строк — полные имена маленькими буквами, каждое с точкой в конце. «@» — сам домен. К имени без точки в конце дописывается домен, даже если в середине имени точки есть.",
    "lang": "python",
    "starter": "",
    "solution": "origin = input().strip().lower()\nfor _ in range(int(input())):\n    name = input().strip().lower()\n    if name == \"@\":\n        print(origin + \".\")\n    elif name.endswith(\".\"):\n        print(name)\n    else:\n        print(name + \".\" + origin + \".\")",
    "method": "Решает только последняя точка. Имя example.com без неё для файла зоны такое же короткое, как www, поэтому получается example.com.example.com. Именно так выглядит в жизни забытая точка в записи CNAME.",
    "tests": [
     {
      "input": "example.com\n3\n@\nwww\nmail.example.com.",
      "expected": "example.com.\nwww.example.com.\nmail.example.com."
     },
     {
      "input": "example.com\n2\nexample.com\n_dmarc",
      "expected": "example.com.example.com.\n_dmarc.example.com."
     },
     {
      "input": "Shop.ru\n1\nAPI.dev",
      "expected": "api.dev.shop.ru."
     }
    ]
   },
   {
    "q": "Составьте записи DNS для нового сайта.\n\nЧто нужно написать:\nПять строк файла зоны для домена example.com. 1) Сам домен ведёт на адрес 198.51.100.7. 2) Сам домен ведёт на адрес IPv6 2001:db8::7. 3) www — псевдоним домена example.com. 4) Почту домена принимает сервер mail.example.com с приоритетом 10. 5) Почту от имени домена могут слать только его серверы MX, остальным запрещено (SPF).\nСамому домену соответствует имя @. TTL и слово IN можно не писать.",
    "lang": "text",
    "starter": "@    IN  A  198.51.100.7",
    "solution": "@    IN  A      198.51.100.7\n@    IN  AAAA   2001:db8::7\nwww  IN  CNAME  example.com.\n@    IN  MX     10 mail.example.com.\n@    IN  TXT    \"v=spf1 mx -all\"",
    "method": "У имён в значениях стоит точка в конце, иначе к ним допишется домен. Вместо полного имени можно написать @ или короткое mail. Запись MX хранит имя, а не адрес, поэтому для mail понадобится ещё и своя запись A. Строку SPF берут в кавычки: в ней есть пробелы.",
    "tests": [
     {
      "check": "has(/^(@|example\\.com\\.)\\s+(\\d+[smhdw]?\\s+)?(IN\\s+)?(\\d+\\s+)?A\\s+198\\.51\\.100\\.7$/im) && has(/^(@|example\\.com\\.)\\s+(\\d+[smhdw]?\\s+)?(IN\\s+)?(\\d+\\s+)?AAAA\\s+2001:0?db8:(:|0:0:0:0:0:)0{0,3}7$/im)",
      "label": "Записи A и AAAA"
     },
     {
      "check": "has(/^(www|www\\.example\\.com\\.)\\s+(\\d+[smhdw]?\\s+)?(IN\\s+)?(\\d+\\s+)?CNAME\\s+(example\\.com\\.|@)$/im)",
      "label": "Псевдоним www с верным именем"
     },
     {
      "check": "has(/^(@|example\\.com\\.)\\s+(\\d+[smhdw]?\\s+)?(IN\\s+)?(\\d+\\s+)?MX\\s+10\\s+(mail|mail\\.example\\.com\\.)$/im) && has(/^(@|example\\.com\\.)\\s+(\\d+[smhdw]?\\s+)?(IN\\s+)?(\\d+\\s+)?TXT\\s+\"v=spf1\\s+\\+?mx\\s+-all\"$/im)",
      "label": "Почта: MX и SPF"
     }
    ]
   },
   {
    "q": "Почтовая служба несёт письмо: она перебирает серверы MX, пока один не ответит.\n\nВходные данные:\nПервая строка — число записей n (от 1 до 20). Дальше n строк: приоритет (целое от 0 до 65535) и имя сервера. Последняя строка — имена серверов, которые сейчас не отвечают, через пробел. Если отвечают все, там стоит слово «нет».\n\nВыходные данные:\nПо одной строке на каждую попытку, по порядку: «имя: не отвечает» или «имя: доставлено». После доставки попытки кончаются. Если не ответил никто, последняя строка — «письмо ждёт в очереди». Сначала пробуют меньший приоритет, при равном — имя раньше по алфавиту.",
    "lang": "python",
    "starter": "",
    "solution": "servers = []\nfor _ in range(int(input())):\n    priority, name = input().split()\n    servers.append((int(priority), name))\ndown = set(input().split())\n\nfor _, name in sorted(servers):\n    if name in down:\n        print(f\"{name}: не отвечает\")\n    else:\n        print(f\"{name}: доставлено\")\n        break\nelse:\n    print(\"письмо ждёт в очереди\")",
    "method": "Кортежи сортируются сначала по числу, затем по имени, и это как раз порядок из условия. Приоритет обязательно переводим в число: строка «5» больше строки «10». Ветка else у цикла выполняется, только если не было break. Настоящие службы при равном приоритете выбирают сервер случайно, чтобы разделить нагрузку.",
    "tests": [
     {
      "input": "3\n20 backup.example.com\n10 mail.example.com\n5 fast.example.com\nfast.example.com",
      "expected": "fast.example.com: не отвечает\nmail.example.com: доставлено"
     },
     {
      "input": "2\n10 b.ru\n10 a.ru\nнет",
      "expected": "a.ru: доставлено"
     },
     {
      "input": "2\n10 a.ru\n20 b.ru\na.ru b.ru",
      "expected": "a.ru: не отвечает\nb.ru: не отвечает\nписьмо ждёт в очереди"
     }
    ]
   },
   {
    "q": "Проверьте записи DNS из терминала.\n\nЧто нужно написать:\nТри команды dig в любом порядке. 1) Краткий ответ: почтовые серверы домена example.com. 2) Запись A для example.com у резолвера 1.1.1.1. 3) Краткий ответ: текстовая запись правил DMARC для example.com.",
    "lang": "bash",
    "starter": "",
    "solution": "dig example.com MX +short\ndig @1.1.1.1 example.com A\ndig _dmarc.example.com TXT +short",
    "method": "Порядок частей у dig свободный, но тип указывают явно: без него запрашивается A. Знак @ задаёт сервер, которому адресован вопрос. Правила DMARC лежат не на самом домене, а на имени _dmarc.",
    "tests": [
     {
      "check": "cmd(\"dig\", c => /\\smx(\\s|$)/i.test(c.text) && /\\sexample\\.com\\.?(\\s|$)/i.test(c.text) && /\\s\\+short(\\s|$)/.test(c.text))",
      "label": "MX домена, кратко"
     },
     {
      "check": "cmd(\"dig\", c => /\\s@1\\.1\\.1\\.1(\\s|$)/.test(c.text) && /\\sexample\\.com\\.?(\\s|$)/i.test(c.text) && !/\\s(mx|txt|aaaa|ns|cname|any|soa|caa)(\\s|$)/i.test(c.text))",
      "label": "Запись A у резолвера 1.1.1.1"
     },
     {
      "check": "cmd(\"dig\", c => /\\stxt(\\s|$)/i.test(c.text) && /\\s_dmarc\\.example\\.com\\.?(\\s|$)/i.test(c.text) && /\\s\\+short(\\s|$)/.test(c.text))",
      "label": "TXT имени _dmarc, кратко"
     }
    ]
   },
   {
    "q": "Проверьте, для каких сайтов подходит сертификат.\n\nВходные данные:\nПервая строка — имена из списка SAN через пробел, среди них могут быть имена со звёздочкой вида *.example.com. Вторая — число сайтов n (от 1 до 50). Дальше n строк, в каждой имя сайта.\n\nВыходные данные:\nn строк: «имя: подходит» или «имя: не подходит», имя как во входных данных. Регистр букв не важен. Звёздочка заменяет ровно одну непустую часть имени слева.",
    "lang": "python",
    "starter": "",
    "solution": "def matches(pattern, host):\n    if pattern == host:\n        return True\n    if not pattern.startswith(\"*.\"):\n        return False\n    left, dot, rest = host.partition(\".\")\n    return left != \"\" and dot == \".\" and rest == pattern[2:]\n\nnames = input().lower().split()\nfor _ in range(int(input())):\n    site = input().strip()\n    good = any(matches(name, site.lower()) for name in names)\n    print(f\"{site}: {'подходит' if good else 'не подходит'}\")",
    "method": "Отрезаем от имени сайта первую часть и сравниваем остаток с образцом после «*.». Так звёздочка не сможет заменить ни две части, ни ноль. Проверка через endswith была бы ошибкой: она пропустила бы a.b.example.com.",
    "tests": [
     {
      "input": "example.com *.example.com\n4\nexample.com\nshop.example.com\na.shop.example.com\nexample.org",
      "expected": "example.com: подходит\nshop.example.com: подходит\na.shop.example.com: не подходит\nexample.org: не подходит"
     },
     {
      "input": "*.shop.ru\n2\nshop.ru\nAPI.shop.ru",
      "expected": "shop.ru: не подходит\nAPI.shop.ru: подходит"
     },
     {
      "input": "www.a.ru\n1\nb.a.ru",
      "expected": "b.a.ru: не подходит"
     }
    ]
   },
   {
    "q": "Сайт example.com и www.example.com уже описан в Nginx и открывается по HTTP. Включите HTTPS.\n\nЧто нужно написать:\nТри команды по порядку. 1) Установить пакеты certbot и python3-certbot-nginx. 2) Получить сертификат на оба имени с помощью модуля nginx. 3) Сделать пробное продление, не меняя настоящие сертификаты.",
    "lang": "bash",
    "starter": "",
    "solution": "sudo apt install certbot python3-certbot-nginx\nsudo certbot --nginx -d example.com -d www.example.com\nsudo certbot renew --dry-run",
    "method": "Второй пакет учит certbot менять настройки Nginx. Каждое имя указывают отдельно: сертификат на example.com не действует для www. Пробное продление проходит весь путь на тестовом сервере и показывает, сработает ли таймер через два месяца.",
    "tests": [
     {
      "check": "cmds.some(c => /^(sudo )?apt(-get)? /.test(c.text) && /\\sinstall\\s/.test(c.text) && /\\scertbot(\\s|$)/.test(c.text) && /\\spython3-certbot-nginx(\\s|$)/.test(c.text))",
      "label": "Установлены оба пакета"
     },
     {
      "check": "cmd(\"certbot\", c => { const t = \" \" + c.text.replace(/(-d|--domains?)[ =]/g, \"-d \") + \" \", d = (t.match(/-d\\s+\\S+/g) || []).join(\",\").replace(/-d\\s+/g, \"\").split(\",\"); return /\\s--nginx\\s/.test(t) && !/\\srenew\\s/.test(t) && d.length === 2 && d.includes(\"example.com\") && d.includes(\"www.example.com\"); })",
      "label": "Сертификат через nginx на оба имени"
     },
     {
      "check": "order(cmds.findIndex(c => /\\sinstall\\s/.test(c.text)), at(\"certbot\", c => /\\s--nginx(\\s|$)/.test(c.text) && !/\\srenew(\\s|$)/.test(c.text)), at(\"certbot\", c => /\\srenew(\\s|$)/.test(c.text) && /\\s--dry-run(\\s|$)/.test(c.text)))",
      "label": "Пробное продление идёт последним"
     }
    ]
   },
   {
    "q": "Сертификат для example.com лежит в папке /etc/letsencrypt/live/example.com. Напишите настройку Nginx с HTTPS.\n\nЧто нужно написать:\nДва блока server для имени example.com. Первый слушает порт 80 и навсегда (код 301) отправляет на https с сохранением имени, пути и параметров. Второй слушает порт 443 с шифрованием, использует полную цепочку и закрытый ключ из этой папки, разрешает только TLS 1.2 и 1.3 и передаёт все запросы программе на http://127.0.0.1:8000.",
    "lang": "text",
    "starter": "",
    "solution": "server {\n    listen 80;\n    server_name example.com;\n    return 301 https://$host$request_uri;\n}\n\nserver {\n    listen 443 ssl;\n    server_name example.com;\n\n    ssl_certificate     /etc/letsencrypt/live/example.com/fullchain.pem;\n    ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;\n    ssl_protocols TLSv1.2 TLSv1.3;\n\n    location / {\n        proxy_pass http://127.0.0.1:8000;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}",
    "method": "Переменная $request_uri хранит путь вместе с параметрами, поэтому ссылка из письма приведёт туда же. Слово ssl в listen обязательно: без него Nginx ждал бы на 443 обычный HTTP. Заголовок X-Forwarded-Proto подскажет программе, что посетитель пришёл по HTTPS.",
    "tests": [
     {
      "check": "lines.join(\" \").split(/\\bserver\\s*\\{/).slice(1).some(b => /listen\\s+(\\S+:)?80\\b[^;]*;/.test(b) && /server_name\\s+[^;]*\\bexample\\.com\\b/.test(b) && /return\\s+301\\s+[\"']?https:\\/\\/(\\$host|\\$server_name|example\\.com)\\$request_uri[\"']?\\s*;/.test(b))",
      "label": "Порт 80 перенаправляет на https"
     },
     {
      "check": "lines.join(\" \").split(/\\bserver\\s*\\{/).slice(1).some(b => /listen\\s+(\\S+:)?443\\s+([^;]*\\s)?ssl\\b[^;]*;/.test(b) && /ssl_certificate\\s+[\"']?\\/etc\\/letsencrypt\\/live\\/example\\.com\\/fullchain\\.pem[\"']?\\s*;/.test(b) && /ssl_certificate_key\\s+[\"']?\\/etc\\/letsencrypt\\/live\\/example\\.com\\/privkey\\.pem[\"']?\\s*;/.test(b))",
      "label": "Порт 443 с сертификатом и ключом"
     },
     {
      "check": "has(/ssl_protocols\\s+(TLSv1\\.2\\s+TLSv1\\.3|TLSv1\\.3\\s+TLSv1\\.2)\\s*;/) && has(/location\\s+\\/\\s*\\{[^{}]*proxy_pass\\s+http:\\/\\/(127\\.0\\.0\\.1|localhost):8000\\/?\\s*;/)",
      "label": "Только TLS 1.2 и 1.3, запросы уходят программе"
     }
    ]
   },
   {
    "q": "Напишите проверку сроков сертификатов для ежедневного запуска.\n\nВходные данные:\nПервая строка — текущее время в виде «2027-03-01 12:00:00» (UTC). Вторая — число сайтов n (от 1 до 50). Дальше n строк: имя сайта, пробел и строка от openssl вида «notAfter=Mar 11 08:00:00 2027 GMT».\n\nВыходные данные:\nСайты от самого раннего срока к самому позднему (сроки не совпадают): «имя: истёк», если срок прошёл или наступил; «имя: N дн., продлить», если полных дней меньше 21; иначе «имя: N дн.».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import datetime\n\nnow = datetime.strptime(input().strip(), \"%Y-%m-%d %H:%M:%S\")\nsites = []\nfor _ in range(int(input())):\n    name, line = input().split(maxsplit=1)\n    end = datetime.strptime(line.split(\"=\")[1].strip(), \"%b %d %H:%M:%S %Y GMT\")\n    sites.append((end, name))\n\nfor end, name in sorted(sites):\n    days = (end - now).days\n    if end <= now:\n        print(f\"{name}: истёк\")\n    elif days < 21:\n        print(f\"{name}: {days} дн., продлить\")\n    else:\n        print(f\"{name}: {days} дн.\")",
    "method": "Разность двух дат — объект timedelta, его поле days даёт полные дни. Истёкший срок проверяем отдельно: у отрицательной разности days округляется вниз, и число только запутает. Автомат продлевает сертификат заранее, поэтому остаток меньше трёх недель значит, что продление сломалось.",
    "tests": [
     {
      "input": "2027-03-01 12:00:00\n3\nshop.ru notAfter=Mar 11 08:00:00 2027 GMT\napi.ru notAfter=Apr 20 12:00:00 2027 GMT\nold.ru notAfter=Feb 28 23:59:59 2027 GMT",
      "expected": "old.ru: истёк\nshop.ru: 9 дн., продлить\napi.ru: 50 дн."
     },
     {
      "input": "2027-01-01 00:00:00\n2\na.ru notAfter=Jan 22 00:00:00 2027 GMT\nb.ru notAfter=Jan 21 23:59:59 2027 GMT",
      "expected": "b.ru: 20 дн., продлить\na.ru: 21 дн."
     },
     {
      "input": "2027-01-01 00:00:00\n1\na.ru notAfter=Jan  1 00:00:00 2027 GMT",
      "expected": "a.ru: истёк"
     }
    ]
   },
   {
    "q": "Напишите проверку зоны: она ищет ошибки, из-за которых сайт или почта перестанут работать.\n\nВходные данные:\nПервая строка — число записей n (от 1 до 50). Дальше n строк: полное имя, тип и значение через пробел. Типы: A, AAAA, CNAME, MX (значение — приоритет и имя сервера), TXT. Точек в конце имён нет.\n\nВыходные данные:\nОшибки в таком порядке. Сначала для каждого имени, у которого есть CNAME и хотя бы одна другая запись, по алфавиту: «имя: CNAME рядом с другими записями». Затем для каждой записи MX в порядке ввода: «MX сервер: это псевдоним», если у сервера есть CNAME; «MX сервер: нет адреса», если нет ни CNAME, ни A, ни AAAA. Если ошибок нет, выведите «ok».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\ntypes = defaultdict(list)\nmail = []\nfor _ in range(int(input())):\n    name, kind, value = input().split(maxsplit=2)\n    types[name].append(kind)\n    if kind == \"MX\":\n        mail.append(value.split()[1])\n\nerrors = []\nfor name in sorted(types):\n    if \"CNAME\" in types[name] and len(types[name]) > 1:\n        errors.append(f\"{name}: CNAME рядом с другими записями\")\nfor server in mail:\n    kinds = types.get(server, [])\n    if \"CNAME\" in kinds:\n        errors.append(f\"MX {server}: это псевдоним\")\n    elif \"A\" not in kinds and \"AAAA\" not in kinds:\n        errors.append(f\"MX {server}: нет адреса\")\n\nprint(\"\\n\".join(errors) if errors else \"ok\")",
    "method": "Сначала собираем типы записей по именам, потом задаём вопросы готовому словарю. Метод get не создаёт новых ключей, а обращение types[server] в defaultdict создало бы. Такую проверку удобно запускать до публикации зоны: ошибку в DNS нельзя отменить быстрее, чем кончится TTL.",
    "tests": [
     {
      "input": "4\nexample.com A 203.0.113.5\nwww.example.com CNAME example.com\nwww.example.com TXT проверка домена\nexample.com MX 10 mail.example.com",
      "expected": "www.example.com: CNAME рядом с другими записями\nMX mail.example.com: нет адреса"
     },
     {
      "input": "3\nexample.com A 203.0.113.5\nmail.example.com AAAA 2001:db8::6\nexample.com MX 10 mail.example.com",
      "expected": "ok"
     },
     {
      "input": "4\nb.ru MX 20 m2.b.ru\nb.ru MX 10 m1.b.ru\nm1.b.ru CNAME x.ru\nm2.b.ru TXT привет",
      "expected": "MX m2.b.ru: нет адреса\nMX m1.b.ru: это псевдоним"
     }
    ]
   },
   {
    "q": "Проверьте отправителей писем по записи SPF.\n\nВходные данные:\nПервая строка — запись, она начинается с v=spf1. Дальше через пробел идут правила двух видов: ip4:адрес или ip4:сеть/маска и all. Перед правилом может стоять знак +, - или ~. Вторая строка — число писем n (от 1 до 50). Дальше n строк, в каждой адрес IPv4 отправителя.\n\nВыходные данные:\nn строк: «адрес: принять», «адрес: отклонить» или «адрес: подозрительно». Решает первое подошедшее правило: + или без знака — принять, - — отклонить, ~ — подозрительно. Если не подошло ни одно, выведите «адрес: нет ответа».",
    "lang": "python",
    "starter": "",
    "solution": "import ipaddress\n\nANSWERS = {\"+\": \"принять\", \"-\": \"отклонить\", \"~\": \"подозрительно\"}\n\nrules = []\nfor word in input().split()[1:]:\n    sign = \"+\"\n    if word[0] in ANSWERS:\n        sign, word = word[0], word[1:]\n    network = None\n    if word.startswith(\"ip4:\"):\n        network = ipaddress.ip_network(word[4:], strict=False)\n    rules.append((network, ANSWERS[sign]))\n\nfor _ in range(int(input())):\n    text = input().strip()\n    address = ipaddress.ip_address(text)\n    answer = \"нет ответа\"\n    for network, result in rules:\n        if network is None or address in network:\n            answer = result\n            break\n    print(f\"{text}: {answer}\")",
    "method": "Запись разбирают один раз, а проверяют много: правила становятся парами «сеть, ответ». Правило all хранится как None и подходит любому адресу. Порядок важен: если поставить -all первым, домен запретит все свои письма.",
    "tests": [
     {
      "input": "v=spf1 ip4:203.0.113.0/24 ip4:198.51.100.7 -all\n3\n203.0.113.50\n198.51.100.7\n192.0.2.1",
      "expected": "203.0.113.50: принять\n198.51.100.7: принять\n192.0.2.1: отклонить"
     },
     {
      "input": "v=spf1 -ip4:10.0.0.5 ip4:10.0.0.0/8 ~all\n3\n10.0.0.5\n10.1.2.3\n8.8.8.8",
      "expected": "10.0.0.5: отклонить\n10.1.2.3: принять\n8.8.8.8: подозрительно"
     },
     {
      "input": "v=spf1 ip4:192.0.2.0/25\n2\n192.0.2.127\n192.0.2.128",
      "expected": "192.0.2.127: принять\n192.0.2.128: нет ответа"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Вы изменили запись A у регистратора, но dig упорно показывает старый адрес даже через неделю. Какая причина вероятнее?",
    "o": [
     "Записи A обновляются во всём мире один раз в месяц",
     "После смены записи нужно заново купить домен",
     "NS домена ведут к другой компании, зона живёт там",
     "Команда dig показывает только записи из файла hosts"
    ],
    "a": 2,
    "e": "Кеш хранит ответ не дольше TTL. Если прошла неделя, правили не ту зону: проверьте dig example.com NS."
   },
   {
    "q": "В файле зоны example.com записано: www IN CNAME example.com (без точки в конце). Куда ведёт www?",
    "o": [
     "На example.com.example.com",
     "На example.com, точка ничего не меняет",
     "На www.example.com, то есть на себя",
     "Никуда: такая запись удаляется сама"
    ],
    "a": 0,
    "e": "Имя без точки считается коротким, и к нему дописывается домен зоны."
   },
   {
    "q": "Почему нельзя поставить CNAME на сам домен example.com?",
    "o": [
     "CNAME разрешён только для имён почтовых серверов",
     "Там уже есть SOA и NS, а CNAME не терпит соседей",
     "Домен второго уровня не может иметь записей вообще",
     "Браузеры не умеют открывать сайты через CNAME"
    ],
    "a": 1,
    "e": "У имени с CNAME не бывает других записей. Поэтому на сам домен ставят A и AAAA."
   },
   {
    "q": "Есть записи MX с приоритетами 10 и 20. Куда почту понесут сначала?",
    "o": [
     "На сервер с числом 20",
     "На оба сервера сразу",
     "На сервер с числом 10",
     "На тот, что записан выше"
    ],
    "a": 2,
    "e": "Меньшее число означает более важный сервер. К следующему обращаются, если первый не ответил."
   },
   {
    "q": "Сайт работает по IPv4, IPv6 на сервере не настроен, а в зоне осталась старая запись AAAA. Чем это грозит?",
    "o": [
     "Ничем: записи AAAA читают только почтовые серверы",
     "Запись A перестанет действовать для всех посетителей",
     "Часть посетителей и центр сертификатов пойдут не туда",
     "Nginx не запустится, пока запись AAAA не удалят"
    ],
    "a": 2,
    "e": "Устройства с IPv6 могут выбрать этот адрес. Let's Encrypt тоже начинает с IPv6."
   },
   {
    "q": "Нужен сертификат для *.example.com от Let's Encrypt. Какая проверка подойдёт?",
    "o": [
     "HTTP-01 с файлом на порту 80 сервера",
     "HTTP-01, если сайт уже работает по HTTPS",
     "DNS-01 с записью TXT для _acme-challenge",
     "Никакая, звёздочка бывает только платной"
    ],
    "a": 2,
    "e": "Сертификат со звёздочкой выдают только по проверке через DNS: она доказывает власть над всей зоной."
   },
   {
    "q": "Браузер открывает сайт, а curl пишет unable to get local issuer certificate. Что проверить?",
    "o": [
     "Есть ли у сайта запись MX с верным приоритетом",
     "Подключён ли fullchain.pem, а не один свой сертификат",
     "Не открыт ли случайно порт 80 рядом с портом 443",
     "Совпадает ли время жизни TTL у записей A и AAAA"
    ],
    "a": 1,
    "e": "Браузер иногда сам находит промежуточный сертификат, а curl нет. Сервер обязан прислать всю цепочку."
   },
   {
    "q": "Зачем запускать certbot renew --dry-run?",
    "o": [
     "Сразу заменить рабочий сертификат на новый",
     "Убедиться, что продление сработает, не тратя лимиты",
     "Удалить с сервера все старые сертификаты",
     "Показать закрытый ключ, не меняя его"
    ],
    "a": 1,
    "e": "Пробное продление проходит все шаги на тестовом сервере Let's Encrypt и не трогает настоящие файлы."
   },
   {
    "q": "Сертификат продлён, файл на диске новый, а посетители видят старый срок. Что забыли?",
    "o": [
     "Сменить серверы имён у регистратора",
     "Увеличить TTL для записи типа CAA",
     "Добавить имя сайта в файл /etc/hosts",
     "Перезагрузить настройки Nginx через reload"
    ],
    "a": 3,
    "e": "Nginx читает сертификат при запуске и при reload. Для этого и нужен --deploy-hook."
   },
   {
    "q": "Почему HSTS включают сначала с маленьким max-age?",
    "o": [
     "Большое число замедляет шифрование каждого запроса",
     "Браузеры запомнят правило, и быстро отменить его нельзя",
     "Let's Encrypt не выдаёт сертификат при большом числе",
     "Заголовок с большим числом не помещается в ответ"
    ],
    "a": 1,
    "e": "Если HTTPS сломается, браузер с запомненным правилом не откроет сайт по HTTP до конца срока."
   }
  ]
 },
 {
  "id": "do-3-1",
  "body": "## Зачем программе журнал\nНочью магазин перестал принимать заказы. Утром всё работает само, а в почте пять жалоб. Что случилось? Если программа ничего не записывала, ответа не будет никогда.\n\n**Журнал** (лог) — это записи о том, что делала программа: когда, что произошло и насколько это важно. На сервере нет экрана, за которым кто-то сидит, поэтому журнал — ваши глаза.\n\nС модулем `logging` вы уже встречались в курсе Python. Здесь мы научимся вести журнал так, чтобы по нему можно было **расследовать** аварию. В этом уроке — что и как записывать, в следующем — куда это отправлять.\n\nПочему не `print`:\n- у `print` нет времени, уровня и имени места в программе;\n- его нельзя приглушить одной настройкой;\n- он смешивается с полезным результатом программы.\n\n## Logging Basics\nЗапись в журнал состоит из двух шагов. Код сообщает о событии, а настройка решает, показать ли его и в каком виде:\n```python\nimport logging\nimport sys\n\nlogging.basicConfig(\n    level=logging.INFO,\n    format=\"%(levelname)s %(name)s: %(message)s\",\n    stream=sys.stdout,\n)\nlog = logging.getLogger(\"shop\")\n\nlog.debug(\"проверяю корзину\")\nlog.info(\"заказ %s принят\", 42)           # INFO shop: заказ 42 принят\nlog.warning(\"на складе осталось %d\", 2)   # WARNING shop: на складе осталось 2\n```\nСообщение `debug` не появилось: оно ниже порога `INFO`.\n\nКаждое событие превращается в объект **LogRecord**. В нём лежат уровень, имя логгера, текст, время, файл, номер строки и номер процесса. Формат выбирает, что из этого напечатать.\n\n### Сообщение и данные — отдельно\nДанные передают **аргументами**, а не вклеивают в строку сами:\n```python\nimport logging\n\nlog = logging.getLogger(\"shop\")\nlog.info(\"заказ %s принят\", 42)      # хорошо\nlog.info(f\"заказ {42} принят\")       # хуже\n```\nВ первом случае строка собирается, только если сообщение действительно пойдёт в журнал. А ещё сервисы ошибок видят одинаковый шаблон «заказ %s принят» и складывают тысячу таких событий в одну группу.\n\nЧисло меток должно совпадать с числом аргументов. При ошибке программа не упадёт, но `logging` напечатает в поток ошибок `--- Logging error ---`, а запись пропадёт.\n\n## Logger\n**Logger** (логгер) — объект, через который код пишет в журнал. У него есть имя, порог уровня и методы `debug`, `info`, `warning`, `error`, `critical`, `exception`.\n\nСоздавать его через `logging.Logger(...)` не нужно. Такой объект не связан с общими настройками.\n\n## getLogger()\nФункция `logging.getLogger(имя)` находит логгер или создаёт новый. Одно имя — всегда один объект, в каком бы файле его ни попросили:\n```python\nimport logging\n\nprint(logging.getLogger(\"shop\") is logging.getLogger(\"shop\"))    # True\nprint(logging.getLogger().name)                                  # root\n```\nВызов без имени возвращает **корневой** логгер.\n\nВ каждом файле проекта пишут одну и ту же строку:\n```python\nimport logging\n\nlog = logging.getLogger(__name__)\nprint(log.name)                   # __main__\n```\nВнутри файла `shop/cart.py` имя будет `shop.cart`. По журналу сразу видно, откуда запись.\n\n### Дерево имён\nТочка в имени создаёт родство: `shop.cart` — потомок `shop`, а `shop` — потомок корневого. Это даёт два правила:\n- **порог наследуется**. Если у логгера уровень не задан, берётся уровень ближайшего предка, у которого он задан;\n- **запись поднимается**. Её получают обработчики самого логгера и всех предков.\n\nПоэтому настройку делают один раз у корня, а отдельные части программы приглушают или раскрывают по имени:\n```python\nimport logging\nimport sys\n\nlogging.basicConfig(level=logging.INFO, format=\"%(name)s: %(message)s\", stream=sys.stdout)\nlogging.getLogger(\"shop.pay\").setLevel(logging.DEBUG)     # здесь ищем ошибку\nlogging.getLogger(\"urllib3\").setLevel(logging.WARNING)    # болтливая библиотека\n\nlogging.getLogger(\"shop.pay.card\").debug(\"ответ банка\")   # shop.pay.card: ответ банка\nlogging.getLogger(\"shop.cart\").debug(\"не видно\")\nlogging.getLogger(\"urllib3.pool\").info(\"не видно\")\n\nprint(logging.getLogger(\"shop.pay.card\").getEffectiveLevel())    # 10\n```\nМетод `getEffectiveLevel()` показывает порог, который действует на самом деле. Число 10 — это `DEBUG`.\n\n> Порог предка проверяется только при наследовании. Если запись создана, вверх по дереву она идёт, не обращая внимания на пороги логгеров-предков.\n\n## Log Levels\nУровень отвечает на вопрос «кому и как срочно это нужно». За каждым стоит число:\n```python\nimport logging\n\nfor level in (logging.DEBUG, logging.INFO, logging.WARNING, logging.ERROR, logging.CRITICAL):\n    print(level, logging.getLevelName(level))\n# 10 DEBUG\n# 20 INFO\n# 30 WARNING\n# 40 ERROR\n# 50 CRITICAL\n```\nЗапись проходит, если её число **не меньше** порога.\n\n### DEBUG\nПодробности для разработчика: значения переменных, какой запрос ушёл в базу, по какой ветке пошёл код. На рабочем сервере обычно выключен: записей слишком много, а диск не бесконечный.\n\n### INFO\nОбычные события, по которым видна жизнь программы: запуск, номер версии, принятый заказ, конец ночной задачи. Читая только `INFO`, вы должны понимать, что происходило.\n\n### WARNING\nЧто-то пошло не так, но программа справилась: ответ пришёл со второй попытки, место на диске кончается, используется устаревшая настройка. Просыпаться ночью не нужно, а посмотреть на неделе стоит.\n\n### ERROR\nОдно действие **не выполнено**: платёж не прошёл, письмо не отправлено. Программа жива, но кто-то не получил результат. За такими записями следят.\n\n### CRITICAL\nПрограмма не может работать дальше: нет базы данных, не читается настройка. Обычно это последняя запись перед остановкой.\n\nСомневаетесь? Спросите себя: «Нужно ли кому-то что-то сделать?» Нет — `INFO`. Когда-нибудь — `WARNING`. Сегодня — `ERROR`. Прямо сейчас — `CRITICAL`.\n\nОшибка **пользователя** — не ошибка программы. Человек ввёл неверный пароль или открыл страницу, которой нет: это `INFO` или `WARNING`. Если писать такое как `ERROR`, настоящие аварии утонут в шуме.\n\n## basicConfig()\nФункция `logging.basicConfig()` настраивает корневой логгер одним вызовом. Главные параметры:\n- `level` — порог, можно строкой: `\"INFO\"`;\n- `format` — вид строки;\n- `datefmt` — вид времени, например `\"%H:%M:%S\"`;\n- `stream` — поток вывода. По умолчанию это поток ошибок `sys.stderr`;\n- `filename` и `encoding` — писать в файл вместо потока;\n- `force=True` — убрать прежние настройки и настроить заново.\n\nПолезные поля формата: `%(asctime)s` — время, `%(levelname)s`, `%(name)s`, `%(message)s`, `%(lineno)d` — строка кода, `%(process)d` — номер процесса. Хороший формат для сервера:\n```python\nimport logging\n\nlogging.basicConfig(\n    level=\"INFO\",\n    format=\"%(asctime)s %(levelname)-8s %(name)s: %(message)s\",\n)\nlogging.getLogger(\"shop\").info(\"сервер запущен\")\n# 2027-01-15 10:30:00,123 INFO     shop: сервер запущен\n```\nЗапись `%(levelname)-8s` дополняет имя уровня пробелами до восьми знаков, и колонки стоят ровно.\n\n### Ловушка: второй вызов ничего не делает\nЕсли у корневого логгера уже есть настройка, `basicConfig` молча выходит. Настроить мог и не ваш код: функции `logging.info(...)` и другие, вызванные прямо из модуля, при первом вызове сами запускают `basicConfig()`. Отсюда правила:\n- вызывайте `basicConfig` один раз, в самом начале главного файла;\n- в остальных файлах пользуйтесь только своим `log`;\n- в **библиотеке** журнал не настраивают: это право программы, которая её использует.\n\n> В этом приложении все программы работают в одном интерпретаторе, и настройка прошлого запуска остаётся. Поэтому в задачах пишите basicConfig с stream=sys.stdout и force=True.\n\n### Уровень снаружи\nПорог удобно менять без правки кода, переменной окружения:\n```python\nimport logging\nimport os\n\nname = os.environ.get(\"LOG_LEVEL\", \"INFO\").upper()\nlevels = logging.getLevelNamesMapping()\nlevel = levels.get(name, logging.INFO)\nprint(name, level)        # INFO 20\n```\nФункция `getLevelNamesMapping()` появилась в Python 3.11 и возвращает словарь «имя — число». На сервере теперь достаточно поставить `LOG_LEVEL=DEBUG` и перезапустить службу.\n\n## Exception Logging\nСамое ценное в журнале — **трассировка**: путь по функциям до места ошибки. Метод `exception` пишет сообщение с уровнем `ERROR` и добавляет её сам:\n```python\nimport logging\n\nlogging.basicConfig(format=\"%(levelname)s %(name)s: %(message)s\")\nlog = logging.getLogger(\"shop\")\n\ndef total(order):\n    return order[\"price\"] * order[\"count\"]\n\ntry:\n    total({\"price\": 100})\nexcept KeyError:\n    log.exception(\"заказ %s не посчитан\", 42)\n# ERROR shop: заказ 42 не посчитан\n# Traceback (most recent call last):\n#   File \"shop.py\", line 10, in <module>\n#     total({\"price\": 100})\n#   File \"shop.py\", line 7, in total\n#     return order[\"price\"] * order[\"count\"]\n# KeyError: 'count'\n```\nЧитайте трассировку снизу вверх: последняя строка говорит, **что** случилось, строка над ней — **где**.\n\n- `log.exception(...)` вызывают только внутри `except`;\n- для другого уровня есть параметр: `log.warning(\"…\", exc_info=True)`;\n- `log.error(\"…: %s\", error)` запишет только текст ошибки, без пути. Этого хватает для ожидаемых сбоев.\n\n### Пиши один раз\nПлохой приём — записать ошибку и бросить её дальше. Каждый этаж программы запишет её снова, и одна беда превратится в четыре:\n```python\nimport logging\nimport sys\n\nlogging.basicConfig(format=\"%(levelname)s %(message)s\", stream=sys.stdout)\nlog = logging.getLogger(\"shop\")\n\ndef pay():\n    try:\n        raise TimeoutError(\"банк молчит\")\n    except TimeoutError as error:\n        log.error(\"оплата: %s\", error)\n        raise\n\ntry:\n    pay()\nexcept TimeoutError as error:\n    log.error(\"заказ: %s\", error)\n# ERROR оплата: банк молчит\n# ERROR заказ: банк молчит\n```\nПравило: **либо обработал и записал, либо пропустил выше**. Записывает тот, кто принимает решение.\n\nСовсем плохо `except Exception: pass`. Ошибка исчезает без следа, и искать её придётся неделями.\n\n### Ошибки, которые никто не поймал\nЕсли исключение уронило программу, Python печатает трассировку в поток ошибок. Службы systemd сохраняют этот поток, но без времени и уровня вашего формата. Можно подставить свою функцию в `sys.excepthook`:\n```python\nimport logging\nimport sys\n\nlogging.basicConfig(format=\"%(levelname)s %(name)s: %(message)s\", stream=sys.stdout)\nlog = logging.getLogger(\"shop\")\n\ndef report(kind, error, trace):\n    log.critical(\"программа остановлена: %s\", kind.__name__)\n    # в жизни добавьте exc_info=(kind, error, trace), чтобы увидеть путь\n\nsys.excepthook = report\nreport(ValueError, ValueError(\"пример\"), None)\n# CRITICAL shop: программа остановлена: ValueError\n```\n\n## Что писать, а что нельзя\nХорошая запись отвечает на вопросы «что», «с чем» и «чем кончилось»:\n```text\nплохо:   ошибка!\nплохо:   зашли в функцию pay\nхорошо:  оплата не прошла order=42 bank=alfa reason=timeout attempt=3\n```\nНикогда не записывайте пароли, токены, номера карт и ключи. Журнал читают многие, его копируют и хранят месяцами. Почту и телефон лучше заменить номером пользователя.\n\n## Типичные ошибки\n- Вызвали `basicConfig` второй раз и удивляются, что ничего не изменилось.\n- Поставили порог `DEBUG` на рабочем сервере и за ночь заполнили диск.\n- Пишут всё уровнем `ERROR` или всё уровнем `INFO`.\n- Забыли номер заказа или пользователя, и запись нельзя связать с жалобой.\n- Используют `log.warn()`: это устаревшее имя, нужно `warning`.\n\n## Итоги\n- `log = logging.getLogger(__name__)` в каждом файле, `basicConfig` один раз в главном.\n- Порог логгера наследуется по точкам в имени, запись поднимается к корню.\n- Уровень показывает, кому и как срочно нужно действовать.\n- Данные передают аргументами: `log.info(\"заказ %s\", number)`.\n- `log.exception` внутри `except` сохраняет путь до ошибки, и пишут её один раз.",
  "tasks": [
   {
    "q": "Запишите события магазина в журнал с нужным порогом.\n\nВходные данные:\nПервая строка — порог: DEBUG, INFO, WARNING, ERROR или CRITICAL. Вторая — число событий n (от 1 до 50). Дальше n строк: уровень большими буквами, пробел и текст до конца строки.\n\nВыходные данные:\nСобытия, которые проходят порог, в порядке ввода, каждое в виде «УРОВЕНЬ shop: текст». Используйте logging и логгер с именем shop.",
    "lang": "python",
    "starter": "import logging\nimport sys\n\nlevel = input().strip()\nlogging.basicConfig(level=level, format=\"\", stream=sys.stdout, force=True)\nlog = logging.getLogger(\"shop\")",
    "solution": "import logging\nimport sys\n\nlevel = input().strip()\nlogging.basicConfig(\n    level=level,\n    format=\"%(levelname)s %(name)s: %(message)s\",\n    stream=sys.stdout,\n    force=True,\n)\nlog = logging.getLogger(\"shop\")\nnumbers = logging.getLevelNamesMapping()\n\nfor _ in range(int(input())):\n    kind, text = input().split(maxsplit=1)\n    log.log(numbers[kind], \"%s\", text)",
    "method": "Метод log принимает уровень числом первым аргументом, поэтому не нужны пять веток if. Имя переводится в число словарём getLevelNamesMapping. Текст передан аргументом, а не шаблоном: если в нём встретится знак процента, ничего не сломается.",
    "tests": [
     {
      "input": "INFO\n3\nDEBUG проверяю корзину\nINFO заказ 42 принят\nERROR оплата не прошла",
      "expected": "INFO shop: заказ 42 принят\nERROR shop: оплата не прошла"
     },
     {
      "input": "WARNING\n4\nINFO старт\nWARNING занято 90% диска\nCRITICAL нет базы\nDEBUG ответ",
      "expected": "WARNING shop: занято 90% диска\nCRITICAL shop: нет базы"
     },
     {
      "input": "DEBUG\n1\nDEBUG всё видно",
      "expected": "DEBUG shop: всё видно"
     }
    ]
   },
   {
    "q": "Выберите уровень для каждого события.\n1) Сервер запущен, версия 2.4.\n2) Письмо покупателю отправить не удалось, все попытки исчерпаны. Магазин работает.\n3) Банк ответил только со второй попытки, платёж прошёл.\n4) Не удалось подключиться к базе при запуске, программа завершается.\n5) Точный текст запроса к базе, нужен только при поиске ошибки.\n\nЧто нужно написать:\nПять строк, в каждой одно имя уровня: DEBUG, INFO, WARNING, ERROR или CRITICAL. Порядок как у событий.",
    "lang": "text",
    "starter": "",
    "solution": "INFO\nERROR\nWARNING\nCRITICAL\nDEBUG",
    "method": "Спрашивайте: выполнено ли действие и нужен ли человек. Письмо не ушло — действие не выполнено, это ERROR. Платёж прошёл со второй попытки — действие выполнено, но есть тревожный признак, это WARNING. Программа не может работать вообще — CRITICAL.",
    "tests": [
     {
      "check": "lines.length === 5 && /^(1[.)]\\s*)?INFO$/i.test(lines[0]) && /^(5[.)]\\s*)?DEBUG$/i.test(lines[4])",
      "label": "Запуск и текст запроса"
     },
     {
      "check": "lines.length === 5 && /^(2[.)]\\s*)?ERROR$/i.test(lines[1]) && /^(3[.)]\\s*)?WARNING$/i.test(lines[2])",
      "label": "Письмо и вторая попытка"
     },
     {
      "check": "lines.length === 5 && /^(4[.)]\\s*)?CRITICAL$/i.test(lines[3])",
      "label": "Нет базы при запуске"
     }
    ]
   },
   {
    "q": "Напишите отправку с повторами и запишите её ход в журнал.\n\nВходные данные:\nДве строки. Первая — номер заказа (целое). Вторая — ответы банка по порядку через пробел: ok или короткое имя ошибки, например timeout. Ответов от 1 до 10. После первого ok остальные ответы не используются.\n\nВыходные данные:\nЗаписи журнала в виде «УРОВЕНЬ текст». На каждую ошибку, кроме последней возможной: «WARNING заказ N: попытка K, ошибка». Успех: «INFO заказ N: оплачен с попытки K». Если ответы кончились, а ok не было, вместо последнего предупреждения: «ERROR заказ N: не оплачен, ошибка».",
    "lang": "python",
    "starter": "",
    "solution": "import logging\nimport sys\n\nlogging.basicConfig(level=\"INFO\", format=\"%(levelname)s %(message)s\", stream=sys.stdout, force=True)\nlog = logging.getLogger(\"pay\")\n\norder = int(input())\nanswers = input().split()\nfor attempt, answer in enumerate(answers, start=1):\n    if answer == \"ok\":\n        log.info(\"заказ %d: оплачен с попытки %d\", order, attempt)\n        break\n    if attempt == len(answers):\n        log.error(\"заказ %d: не оплачен, %s\", order, answer)\n    else:\n        log.warning(\"заказ %d: попытка %d, %s\", order, attempt, answer)",
    "method": "Сбой, после которого будет ещё попытка, — предупреждение. Ошибкой становится только окончательная неудача, и по ней можно поднимать тревогу. Номер заказа стоит в каждой записи, поэтому всю историю одного платежа находят одним поиском.",
    "tests": [
     {
      "input": "42\ntimeout ok",
      "expected": "WARNING заказ 42: попытка 1, timeout\nINFO заказ 42: оплачен с попытки 2"
     },
     {
      "input": "7\ntimeout refused timeout",
      "expected": "WARNING заказ 7: попытка 1, timeout\nWARNING заказ 7: попытка 2, refused\nERROR заказ 7: не оплачен, timeout"
     },
     {
      "input": "100\nok timeout",
      "expected": "INFO заказ 100: оплачен с попытки 1"
     }
    ]
   },
   {
    "q": "Какой порог действует на самом деле? Посчитайте сами, без модуля logging.\n\nВходные данные:\nПервая строка — число настроек n (от 1 до 20). Дальше n строк: имя логгера и уровень через пробел. Среди них всегда есть root — корневой логгер. Затем число вопросов q (от 1 до 20) и q строк с именами логгеров.\n\nВыходные данные:\nq строк: «имя: УРОВЕНЬ». Если уровень у логгера не задан, берётся уровень ближайшего предка: для shop.pay.card это shop.pay, затем shop, затем root.",
    "lang": "python",
    "starter": "",
    "solution": "levels = {}\nfor _ in range(int(input())):\n    name, level = input().split()\n    levels[name] = level\n\ndef effective(name):\n    while name:\n        if name in levels:\n            return levels[name]\n        name = name.rpartition(\".\")[0]\n    return levels[\"root\"]\n\nfor _ in range(int(input())):\n    name = input().strip()\n    print(f\"{name}: {effective(name)}\")",
    "method": "Метод rpartition отрезает последнюю часть имени и поднимает нас на один этаж. Когда точек не осталось, он возвращает пустую строку, и цикл кончается у корня. Сравнивать начала строк через startswith нельзя: shopping не потомок shop.",
    "tests": [
     {
      "input": "3\nroot WARNING\nshop INFO\nshop.pay DEBUG\n4\nshop.pay.card\nshop.cart\nshopping\nshop",
      "expected": "shop.pay.card: DEBUG\nshop.cart: INFO\nshopping: WARNING\nshop: INFO"
     },
     {
      "input": "1\nroot ERROR\n1\na.b.c.d",
      "expected": "a.b.c.d: ERROR"
     },
     {
      "input": "2\na.b INFO\nroot DEBUG\n2\na\na.b.c",
      "expected": "a: DEBUG\na.b.c: INFO"
     }
    ]
   },
   {
    "q": "Программа читает цены из файла поставщика. Плохие строки не должны её останавливать, но должны попасть в журнал.\n\nВходные данные:\nПервая строка — число строк n (от 1 до 50). Дальше n строк вида «товар;цена;количество». Цена и количество должны быть целыми. Частей может оказаться больше или меньше трёх.\n\nВыходные данные:\nНа каждую плохую строку запись «ERROR строка K: ИмяИсключения», где K — номер строки с 1. Если частей не три, или цена либо количество не целое число, это ValueError. Если количество равно 0, это ZeroDivisionError: программа считает цену одной штуки как цена // количество. В конце запись «INFO обработано X из N».",
    "lang": "python",
    "starter": "",
    "solution": "import logging\nimport sys\n\nlogging.basicConfig(level=\"INFO\", format=\"%(levelname)s %(message)s\", stream=sys.stdout, force=True)\nlog = logging.getLogger(\"prices\")\n\ndef unit_price(line):\n    name, price, count = line.split(\";\")\n    return int(price) // int(count)\n\ntotal = int(input())\ndone = 0\nfor number in range(1, total + 1):\n    line = input()\n    try:\n        unit_price(line)\n    except (ValueError, ZeroDivisionError) as error:\n        log.error(\"строка %d: %s\", number, type(error).__name__)\n    else:\n        done += 1\nlog.info(\"обработано %d из %d\", done, total)",
    "method": "Распаковка в три переменные сама бросает ValueError, если частей другое число. Перечисляем только ожидаемые исключения: ошибка в нашем собственном коде не должна маскироваться под плохую строку. В жизни к записи добавьте exc_info=True, здесь трассировка помешала бы сравнить ответ.",
    "tests": [
     {
      "input": "4\nчай;100;2\nкофе;сто;2\nсахар;50;0\nсоль;20",
      "expected": "ERROR строка 2: ValueError\nERROR строка 3: ZeroDivisionError\nERROR строка 4: ValueError\nINFO обработано 1 из 4"
     },
     {
      "input": "2\na;1;1\nb;2;2",
      "expected": "INFO обработано 2 из 2"
     },
     {
      "input": "1\na;1;2;3",
      "expected": "ERROR строка 1: ValueError\nINFO обработано 0 из 1"
     }
    ]
   },
   {
    "q": "Уровень журнала выбирают переменной окружения или ключами запуска. Определите итоговый порог.\n\nВходные данные:\nДве строки. Первая — значение LOG_LEVEL: имя уровня в любом регистре или слово «нет», если переменная не задана. Вторая — ключи через пробел из набора -v и -q или слово «нет».\n\nВыходные данные:\nОдна строка — имя итогового уровня. Начальный уровень — из LOG_LEVEL. Если переменная не задана или такого уровня среди DEBUG, INFO, WARNING, ERROR, CRITICAL нет, берётся INFO. Каждый -v делает журнал подробнее на одну ступень, каждый -q — тише на одну. Дальше крайних уровней двигаться нельзя: лишние шаги в итоге просто отбрасываются.",
    "lang": "python",
    "starter": "",
    "solution": "LEVELS = [\"DEBUG\", \"INFO\", \"WARNING\", \"ERROR\", \"CRITICAL\"]\n\nname = input().strip().upper()\nkeys = input().split()\n\nposition = LEVELS.index(name) if name in LEVELS else LEVELS.index(\"INFO\")\nposition += keys.count(\"-q\") - keys.count(\"-v\")\nposition = max(0, min(position, len(LEVELS) - 1))\nprint(LEVELS[position])",
    "method": "Уровни стоят по порядку в списке, и ключи превращаются в сдвиг номера. Пара min и max удерживает номер в границах. Неверное значение LOG_LEVEL не должно ронять программу: из-за опечатки в настройке журнала магазин закрывать не стоит.",
    "tests": [
     {
      "input": "warning\n-v",
      "expected": "INFO"
     },
     {
      "input": "громко\n-q -q",
      "expected": "ERROR"
     },
     {
      "input": "debug\n-v -v -q",
      "expected": "DEBUG"
     }
    ]
   },
   {
    "q": "Одно событие записалось несколько раз. Посчитайте, сколько строк напечатает настройка.\n\nВходные данные:\nПервая строка — число обработчиков n (от 0 до 20). Дальше n строк: имя логгера, к которому добавлен обработчик (root — корневой). Имена могут повторяться. Затем строка с именами логгеров, у которых propagate = False, через пробел, или слово «нет». Последняя строка — имя логгера, в который пишут одно событие (не root).\n\nВыходные данные:\nОдно число — сколько раз событие будет напечатано. Запись получают все обработчики логгера, затем его предков по порядку. Если у логгера propagate = False, выше него запись не поднимается. Уровни не мешают.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nhandlers = Counter(input().strip() for _ in range(int(input())))\nclosed = set(input().split())\nname = input().strip()\n\nprinted = 0\nwhile True:\n    printed += handlers[name]\n    if name in closed or name == \"root\":\n        break\n    name = name.rpartition(\".\")[0] or \"root\"\nprint(printed)",
    "method": "Запись идёт вверх по дереву и отдаётся каждому встреченному обработчику. Поэтому обработчик и у shop, и у корня даёт две одинаковые строки. Лекарство из урока: один обработчик у корня, а не propagate = False в случайных местах. Счётчик Counter возвращает 0 для незнакомых имён.",
    "tests": [
     {
      "input": "3\nroot\nshop\nshop\nнет\nshop.cart",
      "expected": "3"
     },
     {
      "input": "2\nroot\nshop\nshop\nshop.cart",
      "expected": "1"
     },
     {
      "input": "1\nshop.pay\nнет\nshop.cart",
      "expected": "0"
     }
    ]
   },
   {
    "q": "Разберите журнал программы и составьте сводку.\n\nВходные данные:\nПервая строка — число строк n (от 1 до 200). Дальше n строк двух видов. Записи: «2027-01-15 10:30:00,123 УРОВЕНЬ имя: текст». Остальные строки относятся к предыдущей записи (например, трассировка) и не начинаются с даты. Первая строка журнала всегда запись.\n\nВыходные данные:\nПо строке на каждый встреченный уровень в порядке CRITICAL, ERROR, WARNING, INFO, DEBUG: «УРОВЕНЬ: количество». Затем строка «первая ошибка: ВРЕМЯ имя: текст» для первой записи уровня ERROR или CRITICAL, где ВРЕМЯ — часы:минуты:секунды. Если таких записей нет, выведите «ошибок нет».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom collections import Counter\n\nROW = re.compile(r\"\\d{4}-\\d\\d-\\d\\d (\\d\\d:\\d\\d:\\d\\d),\\d{3} +([A-Z]+) +(.*)\")\ncounts = Counter()\nfirst = None\nfor _ in range(int(input())):\n    found = ROW.match(input())\n    if not found:\n        continue\n    time, level, text = found.groups()\n    counts[level] += 1\n    if first is None and level in (\"ERROR\", \"CRITICAL\"):\n        first = f\"{time} {text}\"\n\nfor level in (\"CRITICAL\", \"ERROR\", \"WARNING\", \"INFO\", \"DEBUG\"):\n    if counts[level]:\n        print(f\"{level}: {counts[level]}\")\nprint(f\"первая ошибка: {first}\" if first else \"ошибок нет\")",
    "method": "Образец проверяет начало строки, поэтому строки трассировки не мешают, даже если в них есть слово ERROR. При аварии важна именно первая ошибка: следующие часто оказываются её последствиями. Пробел со знаком + между полями учитывает выравнивание уровней.",
    "tests": [
     {
      "input": "6\n2027-01-15 10:30:00,123 INFO     shop: старт\n2027-01-15 10:30:05,001 ERROR    shop.pay: заказ 42 не оплачен\nTraceback (most recent call last):\n  File \"pay.py\", line 7, in pay\nTimeoutError: ERROR банка\n2027-01-15 10:30:09,500 CRITICAL shop: остановка",
      "expected": "CRITICAL: 1\nERROR: 1\nINFO: 1\nпервая ошибка: 10:30:05 shop.pay: заказ 42 не оплачен"
     },
     {
      "input": "2\n2027-01-15 00:00:01,000 WARNING shop: мало места\n2027-01-15 00:00:02,000 INFO shop: готово",
      "expected": "WARNING: 1\nINFO: 1\nошибок нет"
     },
     {
      "input": "1\n2027-02-01 23:59:59,999 CRITICAL db: нет связи",
      "expected": "CRITICAL: 1\nпервая ошибка: 23:59:59 db: нет связи"
     }
    ]
   },
   {
    "q": "Прочитайте трассировки из журнала и найдите самые частые беды.\n\nВходные данные:\nПервая строка — число строк n (от 1 до 200). Дальше n строк журнала. Каждая трассировка начинается строкой «Traceback (most recent call last):», за ней идут строки с отступом, а первая строка без отступа — исключение вида «Имя: текст» или просто «Имя». Строки вида «  File \"путь\", line N, in функция» показывают вызовы. Прочие строки не относятся к трассировкам. В каждой трассировке есть хотя бы одна строка File.\n\nВыходные данные:\nПо строке на каждое сочетание исключения и места: «количество Имя файл:строка». Место — последний вызов перед исключением, файл без папок. Сортировка: по убыванию количества, при равенстве по алфавиту имени, затем файла с номером как строки «файл:строка». Если трассировок нет, выведите «чисто».",
    "lang": "python",
    "starter": "",
    "solution": "import re\nfrom collections import Counter\n\nCALL = re.compile(r'\\s+File \"([^\"]+)\", line (\\d+)')\nfound = Counter()\ninside = False\nplace = \"\"\nfor _ in range(int(input())):\n    line = input()\n    if line.startswith(\"Traceback \"):\n        inside = True\n    elif inside and line.startswith(\" \"):\n        call = CALL.match(line)\n        if call:\n            place = f\"{call[1].split('/')[-1]}:{call[2]}\"\n    elif inside:\n        found[line.split(\":\")[0].strip(), place] += 1\n        inside = False\n\nfor (name, place), count in sorted(found.items(), key=lambda item: (-item[1], item[0])):\n    print(count, name, place)\nif not found:\n    print(\"чисто\")",
    "method": "Это маленький автомат с двумя состояниями: внутри трассировки и снаружи. Каждый новый вызов File перезаписывает место, поэтому к концу остаётся последний, то есть точка ошибки. По такой паре «исключение и место» группируют ошибки и настоящие сервисы вроде Sentry.",
    "tests": [
     {
      "input": "10\nERROR shop: заказ 1\nTraceback (most recent call last):\n  File \"/app/main.py\", line 10, in run\n    pay()\n  File \"/app/pay.py\", line 7, in pay\nTimeoutError: банк молчит\nERROR shop: заказ 2\nTraceback (most recent call last):\n  File \"/app/pay.py\", line 7, in pay\nTimeoutError",
      "expected": "2 TimeoutError pay.py:7"
     },
     {
      "input": "7\nTraceback (most recent call last):\n  File \"b.py\", line 2, in f\nKeyError: 'x'\nTraceback (most recent call last):\n  File \"a.py\", line 5, in g\nKeyError: 'y'\nINFO конец",
      "expected": "1 KeyError a.py:5\n1 KeyError b.py:2"
     },
     {
      "input": "2\nINFO старт\nINFO конец",
      "expected": "чисто"
     }
    ]
   },
   {
    "q": "Напишите декоратор log_call, который записывает работу функции в журнал, и примените его к функции divide(a, b), которая возвращает a // b.\n\nВходные данные:\nПервая строка — число вызовов n (от 1 до 20). Дальше n строк по два целых числа a и b.\n\nВыходные данные:\nНа каждый вызов записи журнала в виде «УРОВЕНЬ текст». Сначала «DEBUG divide(a, b)» со значениями аргументов. При успехе «INFO divide = результат». При исключении «ERROR divide: ИмяИсключения», и декоратор пробрасывает исключение дальше. Программа ловит его снаружи и ничего больше не записывает. Последняя строка — обычный print: «ошибок: K».",
    "lang": "python",
    "starter": "",
    "solution": "import functools\nimport logging\nimport sys\n\nlogging.basicConfig(level=\"DEBUG\", format=\"%(levelname)s %(message)s\", stream=sys.stdout, force=True)\nlog = logging.getLogger(\"calls\")\n\ndef log_call(func):\n    @functools.wraps(func)\n    def wrapper(*args):\n        name = func.__name__\n        log.debug(\"%s(%s)\", name, \", \".join(map(repr, args)))\n        try:\n            result = func(*args)\n        except Exception as error:\n            log.error(\"%s: %s\", name, type(error).__name__)\n            raise\n        log.info(\"%s = %r\", name, result)\n        return result\n    return wrapper\n\n@log_call\ndef divide(a, b):\n    return a // b\n\nfailed = 0\nfor _ in range(int(input())):\n    a, b = map(int, input().split())\n    try:\n        divide(a, b)\n    except ZeroDivisionError:\n        failed += 1\nprint(\"ошибок:\", failed)",
    "method": "Декоратор отделяет журнал от расчёта: в самой функции нет ни одной лишней строки. Слово raise без аргументов бросает то же исключение с прежней трассировкой. Запись делает только декоратор, а внешний код лишь считает: так одна ошибка не превращается в две.",
    "tests": [
     {
      "input": "2\n10 3\n5 0",
      "expected": "DEBUG divide(10, 3)\nINFO divide = 3\nDEBUG divide(5, 0)\nERROR divide: ZeroDivisionError\nошибок: 1"
     },
     {
      "input": "1\n-7 2",
      "expected": "DEBUG divide(-7, 2)\nINFO divide = -4\nошибок: 0"
     },
     {
      "input": "2\n0 0\n0 1",
      "expected": "DEBUG divide(0, 0)\nERROR divide: ZeroDivisionError\nDEBUG divide(0, 1)\nINFO divide = 0\nошибок: 1"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Порог логгера — WARNING. Какие записи попадут в журнал?",
    "o": [
     "Только записи уровня WARNING",
     "WARNING, ERROR и CRITICAL",
     "DEBUG, INFO и WARNING",
     "Только ERROR и CRITICAL"
    ],
    "a": 1,
    "e": "Проходят записи, число уровня которых не меньше порога, то есть от 30 и выше."
   },
   {
    "q": "Вы вызвали basicConfig второй раз с другим форматом, а вид строк не изменился. Почему?",
    "o": [
     "Формат можно менять только для логгера уровня DEBUG",
     "Корневой логгер уже настроен, и вызов ничего не сделал",
     "Новый формат начнёт действовать со следующего дня",
     "Функция basicConfig меняет только запись в файл"
    ],
    "a": 1,
    "e": "Повторный вызов молча пропускается, если нет force=True. Настраивайте журнал один раз."
   },
   {
    "q": "Чем log.exception отличается от log.error внутри except?",
    "o": [
     "Останавливает программу после записи",
     "Добавляет в запись трассировку исключения",
     "Пишет запись с уровнем CRITICAL",
     "Сам повторяет действие, которое не удалось"
    ],
    "a": 1,
    "e": "Уровень у обоих ERROR. Метод exception ещё и сохраняет путь до ошибки, а программу не останавливает."
   },
   {
    "q": "Почему log.info(\"заказ %s\", n) лучше, чем log.info(f\"заказ {n}\")?",
    "o": [
     "Строка собирается только при записи, а шаблон остаётся общим",
     "Строки с буквой f запрещены внутри модуля logging",
     "Запись с %s печатается в журнал крупными буквами",
     "Запись с %s автоматически скрывает пароли и ключи"
    ],
    "a": 0,
    "e": "Если порог не пропускает INFO, строка не собирается вовсе. А по общему шаблону события группируют."
   },
   {
    "q": "Человек ввёл неверный пароль. Каким уровнем это записать?",
    "o": [
     "ERROR: действие человека закончилось неудачей",
     "CRITICAL: это всегда признак взлома сервера",
     "Никаким: неудачные входы записывать нельзя",
     "INFO или WARNING: программа сработала верно"
    ],
    "a": 3,
    "e": "Ошибка пользователя — не ошибка программы. Но для безопасности такие события записывают, только без самого пароля."
   },
   {
    "q": "Логгеру shop.pay уровень не задан, у shop стоит DEBUG, у корня WARNING. Какой порог действует для shop.pay?",
    "o": [
     "DEBUG, он взят у ближайшего предка",
     "WARNING, корневой логгер всегда важнее",
     "INFO, это уровень по умолчанию для всех",
     "Никакой, пока уровень не задан явно"
    ],
    "a": 0,
    "e": "Уровень ищут вверх по дереву до первого заданного. Корневой проверяют последним."
   },
   {
    "q": "Что писать в каждом файле проекта, кроме главного?",
    "o": [
     "logging.basicConfig(level=\"DEBUG\")",
     "log = logging.Logger(\"главный\")",
     "log = logging.getLogger(__name__)",
     "logging.basicConfig(force=True)"
    ],
    "a": 2,
    "e": "Имя файла покажет, откуда запись. Настройка — дело главного файла, её делают один раз."
   },
   {
    "q": "Функция записала ошибку в журнал и бросила её дальше, где её записали снова. Чем это плохо?",
    "o": [
     "Второе исключение сотрёт из журнала первую запись",
     "Одна беда выглядит в журнале как несколько разных",
     "Python запрещает записывать одно исключение дважды",
     "После второй записи программа всегда завершается"
    ],
    "a": 1,
    "e": "Дубли мешают считать ошибки и искать причину. Записывает тот, кто обрабатывает исключение."
   },
   {
    "q": "Какая запись полезнее при разборе жалобы?",
    "o": [
     "ошибка!!! что-то пошло совсем не так",
     "зашли в функцию pay, вышли из функции pay",
     "оплата не прошла order=42 reason=timeout",
     "оплата не прошла, карта 4111 1111 1111 1111"
    ],
    "a": 2,
    "e": "Запись должна говорить, что случилось и с чем. Номер карты в журнале — утечка данных."
   },
   {
    "q": "Куда basicConfig без параметров stream и filename отправляет записи?",
    "o": [
     "В поток ошибок stderr",
     "В стандартный вывод stdout",
     "В файл app.log рядом с программой",
     "В файл /var/log/python.log"
    ],
    "a": 0,
    "e": "По умолчанию используется sys.stderr. Поэтому журнал не смешивается с результатом программы."
   }
  ]
 },
 {
  "id": "do-3-2",
  "body": "## Путь записи\nВ прошлом уроке вы решали, **что** записывать. Теперь решим, **куда** и **в каком виде**. Каждая запись проходит такой путь:\n```text\nlog.info(...) → порог логгера → обработчик: порог → фильтры → формат → файл, экран, сеть\n                              → другой обработчик: свой порог, свой формат\n```\nУ одного логгера может быть несколько обработчиков. Например, подробности идут в файл, а на экран — только ошибки.\n\n## Handler\n**Handler** (обработчик) доставляет запись в одно место. У него свои настройки:\n- `setLevel(уровень)` — порог именно этого обработчика;\n- `setFormatter(формат)` — вид строки;\n- `addFilter(фильтр)` — дополнительная проверка или правка.\n\nК логгеру его подключает `addHandler`. Обычно обработчики вешают на **корневой** логгер: к нему поднимаются записи всей программы.\n\n## Formatter\n**Formatter** превращает запись в строку. Кроме шаблона, ему можно дать формат времени:\n```python\nimport logging\n\nrow = logging.LogRecord(\"shop\", logging.INFO, \"shop.py\", 12, \"заказ %s\", (42,), None)\nprint(logging.Formatter(\"%(levelname)s %(name)s:%(lineno)d %(message)s\").format(row))\n# INFO shop:12 заказ 42\nprint(logging.Formatter(\"{levelname:>8} | {message}\", style=\"{\").format(row))\n#     INFO | заказ 42\n```\nПараметр `style=\"{\"` разрешает шаблоны с фигурными скобками. Объект `LogRecord` мы создали руками только для показа, обычно это делает логгер.\n\n## Filter\n**Filter** решает судьбу отдельной записи. Это функция, которая получает запись и возвращает `True` (оставить) или `False` (выбросить). Она может и **изменить** запись по дороге. Так прячут секреты:\n```python\nimport logging\nimport re\nimport sys\n\ndef hide_secrets(record):\n    text = record.getMessage()\n    record.msg = re.sub(r\"(token|password)=\\S+\", r\"\\1=***\", text)\n    record.args = ()\n    return True\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.addFilter(hide_secrets)\nlogging.basicConfig(level=\"INFO\", handlers=[handler], format=\"%(message)s\")\n\nlogging.getLogger(\"api\").info(\"вход user=%s token=%s\", 7, \"abc123\")\n# вход user=7 token=***\n```\nМетод `getMessage()` собирает готовый текст. После замены аргументы очищаем, чтобы текст не собирали второй раз.\n\nСтавьте такой фильтр на **обработчик**, а не на логгер. Фильтр логгера видит только записи, созданные в нём самом, а записи потомков проходят мимо.\n\n## StreamHandler\n`StreamHandler` пишет в поток: `sys.stderr` по умолчанию или другой, который вы передали. На современном сервере это главный выбор. Программа пишет в поток, а о хранении заботятся systemd (команда `journalctl`) или Docker (`docker logs`).\n\nДва обработчика с разными порогами:\n```python\nimport logging\nimport sys\n\nlog = logging.getLogger()\nlog.setLevel(\"DEBUG\")\n\nfull = logging.StreamHandler(sys.stdout)\nfull.setFormatter(logging.Formatter(\"подробно: %(message)s\"))\nshort = logging.StreamHandler(sys.stdout)\nshort.setLevel(\"ERROR\")\nshort.setFormatter(logging.Formatter(\"ТРЕВОГА: %(message)s\"))\nlog.addHandler(full)\nlog.addHandler(short)\n\nlog.debug(\"запрос к базе\")       # подробно: запрос к базе\nlog.error(\"база молчит\")\n# подробно: база молчит\n# ТРЕВОГА: база молчит\n```\nПорог логгера стоит первым. Если у него `WARNING`, обработчик с порогом `DEBUG` ничего лишнего не получит.\n\n## FileHandler\n`FileHandler` дописывает записи в файл:\n```python\nimport logging\n\nhandler = logging.FileHandler(\"app.log\", encoding=\"utf-8\")\nhandler.setFormatter(logging.Formatter(\"%(levelname)s %(message)s\"))\nlog = logging.getLogger(\"files\")\nlog.addHandler(handler)\nlog.warning(\"мало места\")\nhandler.close()\n\nprint(open(\"app.log\", encoding=\"utf-8\").read().strip())    # WARNING мало места\n```\nУказывайте кодировку явно. Папка должна существовать, а у пользователя службы должно быть право писать в неё.\n\nПростой файл растёт бесконечно. Поэтому его **ротируют**: время от времени переименовывают и начинают новый, а самые старые удаляют.\n\n## RotatingFileHandler\nМеняет файл по **размеру**:\n```python\nimport logging\nimport os\nfrom logging.handlers import RotatingFileHandler\n\nhandler = RotatingFileHandler(\"app.log\", maxBytes=60, backupCount=2, encoding=\"utf-8\")\nlog = logging.getLogger(\"rotate\")\nlog.addHandler(handler)\nfor i in range(1, 11):\n    log.warning(\"message number %d\", i)\nhandler.close()\n\nfor name in sorted(os.listdir()):\n    print(name, open(name).read().split(\"\\n\")[0])\n# app.log message number 10\n# app.log.1 message number 7\n# app.log.2 message number 4\n```\nСвежие записи всегда в `app.log`, предыдущие — в `app.log.1`, ещё старее — в `app.log.2`. Первые три сообщения уже удалены: `backupCount=2` хранит только две старые части. В жизни берут, например, `maxBytes=20_000_000` и `backupCount=5`. Тогда журнал займёт не больше 120 МБ.\n\nЕсли `backupCount` не указать, ротации не будет совсем.\n\n## TimedRotatingFileHandler\nМеняет файл по **времени**:\n```python\nfrom logging.handlers import TimedRotatingFileHandler\n\nhandler = TimedRotatingFileHandler(\n    \"app.log\", when=\"midnight\", backupCount=14, encoding=\"utf-8\")\nhandler.close()\n```\nВ полночь файл получит имя вида `app.log.2027-01-15`, а хранятся последние 14. Удобно искать по дате, но в день аварии файл может стать огромным: размер здесь не ограничен.\n\n> Оба обработчика рассчитаны на один процесс. Если Gunicorn запустил четыре процесса, они будут переименовывать файл друг у друга и потеряют записи. Пишите в поток, а ротацию отдайте системе.\n\n### Ротация силами Linux\nПрограмма `logrotate` запускается каждый день и ротирует любые файлы по описанию из `/etc/logrotate.d/`:\n```text\n/var/log/shop/*.log {\n    daily\n    rotate 14\n    compress\n    missingok\n    notifempty\n    copytruncate\n}\n```\n- `daily` и `rotate 14` — каждый день, хранить 14 частей;\n- `compress` — сжимать старые;\n- `missingok` — не ругаться, если файла нет, `notifempty` — не трогать пустой;\n- `copytruncate` — скопировать и обрезать. Программа держит файл открытым, и после простого переименования продолжила бы писать в старый. Минус: несколько строк в момент копирования могут пропасть.\n\n## Logging Configuration\nВ большой программе настройку собирают в один словарь и передают в `logging.config.dictConfig`:\n```python\nimport logging\nimport logging.config\n\nlogging.config.dictConfig({\n    \"version\": 1,\n    \"disable_existing_loggers\": False,\n    \"formatters\": {\n        \"plain\": {\"format\": \"%(levelname)s %(name)s: %(message)s\"},\n    },\n    \"handlers\": {\n        \"console\": {\n            \"class\": \"logging.StreamHandler\",\n            \"formatter\": \"plain\",\n            \"stream\": \"ext://sys.stdout\",\n        },\n    },\n    \"loggers\": {\n        \"urllib3\": {\"level\": \"WARNING\"},\n    },\n    \"root\": {\"level\": \"INFO\", \"handlers\": [\"console\"]},\n})\nlogging.getLogger(\"shop\").info(\"готово\")     # INFO shop: готово\nlogging.getLogger(\"urllib3\").info(\"не видно\")\n```\n- `version` всегда 1;\n- обработчик ссылается на формат по имени, а логгер — на обработчики;\n- `ext://sys.stdout` означает «объект Python с таким именем»;\n- `disable_existing_loggers: False` обязателен. По умолчанию там `True`, и логгеры, созданные до настройки, замолчат.\n\nТот же словарь удобно держать в файле YAML: `dictConfig(yaml.safe_load(текст))`.\n\n## Structured Logging\nЗапись «заказ 42 от Анны не оплачен за 3 секунды» легко прочитать человеку и трудно программе. А вопросы к журналу обычно такие: «сколько ошибок оплаты за час?», «все события заказа 42».\n\n**Структурный журнал** хранит событие как набор полей: короткое постоянное имя и данные отдельно.\n```text\nбыло:   заказ 42 от Анны не оплачен за 3 секунды\nстало:  event=payment_failed order=42 user=7 duration_ms=3012\n```\nВид `ключ=значение` называют **logfmt**. Он читается и глазами, и программой. Если в значении есть пробел, его берут в кавычки.\n\nПоля передают через параметр `extra`: они становятся атрибутами записи.\n\n### Номер запроса\nНа сервере запросы идут вперемешку, и строки разных людей в журнале чередуются. Поэтому каждому запросу дают номер — **request id** — и пишут его в каждую запись. Чтобы не передавать номер через все функции, его кладут в `contextvars.ContextVar`. Это переменная, у которой в каждом потоке и в каждой задаче asyncio своё значение:\n```python\nimport contextvars\nimport logging\nimport sys\n\nrequest_id = contextvars.ContextVar(\"request_id\", default=\"-\")\n\ndef add_id(record):\n    record.request_id = request_id.get()\n    return True\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.addFilter(add_id)\nlogging.basicConfig(level=\"INFO\", handlers=[handler], format=\"[%(request_id)s] %(message)s\")\nlog = logging.getLogger(\"shop\")\n\nlog.info(\"старт\")                 # [-] старт\nrequest_id.set(\"a1f3\")            # это делает middleware в начале запроса\nlog.info(\"оплата началась\")       # [a1f3] оплата началась\n```\n\n## JSON Logging\nСамый удобный вид для программ — JSON: одно событие, одна строка. Форматтер пишется за минуту:\n```python\nimport json\nimport logging\nimport sys\n\nclass JsonFormatter(logging.Formatter):\n    def format(self, record):\n        row = {\"level\": record.levelname, \"logger\": record.name, \"event\": record.getMessage()}\n        row.update(getattr(record, \"data\", {}))\n        if record.exc_info:\n            row[\"error\"] = self.formatException(record.exc_info)\n        return json.dumps(row, ensure_ascii=False, default=str)\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(JsonFormatter())\nlogging.basicConfig(level=\"INFO\", handlers=[handler])\n\nlog = logging.getLogger(\"shop\")\nlog.info(\"payment_failed\", extra={\"data\": {\"order\": 42, \"duration_ms\": 3012}})\n# {\"level\": \"INFO\", \"logger\": \"shop\", \"event\": \"payment_failed\", \"order\": 42, \"duration_ms\": 3012}\n```\nОбратите внимание:\n- трассировка попадает в поле `error`. Переводы строк внутри JSON записаны как `\\n`, и событие остаётся одной строкой;\n- `default=str` спасает от даты и других типов, которых в JSON нет;\n- в рабочей версии добавьте время в UTC: `datetime.fromtimestamp(record.created, timezone.utc).isoformat()`;\n- перевод строки в данных посетителя не сможет подделать чужую запись.\n\nПисать форматтер самому необязательно: есть готовые библиотеки `python-json-logger` и `structlog`.\n\nДома удобнее обычный текст, поэтому вид журнала часто выбирают переменной окружения.\n\n## Centralized Logging\nКогда серверов три, искать запись по каждому через SSH неудобно. А если сервер сгорел, вместе с ним сгорел и журнал. **Централизованный журнал** собирает записи всех машин в одном месте:\n```text\nпрограмма → stdout → агент на сервере → хранилище → поиск и графики\n```\n- **агент** читает файлы или journald и отправляет записи: Grafana Alloy, Fluent Bit, Vector;\n- **хранилище**: Grafana Loki, Elasticsearch или OpenSearch;\n- **просмотр**: Grafana или Kibana.\n\nСвязку Elasticsearch, Logstash и Kibana называют **ELK**. Loki проще и дешевле: он индексирует только **метки** (сервер, служба, уровень), а сам текст просматривает при поиске. Поэтому номер заказа в метки Loki не кладут: каждое новое значение создаёт отдельный поток записей.\n\nПочему не отправлять записи по сети прямо из программы? Если хранилище зависнет, вместе с ним зависнет и программа. Агент умеет ждать и повторять. Если же медленный обработчик неизбежен, его прячут за `QueueHandler`: программа кладёт запись в очередь, а отправляет отдельный поток `QueueListener`.\n\nРешите заранее, сколько хранить. Часто берут 14–30 дней для обычных записей и дольше для журнала безопасности. Личные данные в журнале подчиняются закону, так что лучше их туда не писать.\n\n## Типичные ошибки\n- Добавляют обработчик внутри функции, которая вызывается много раз. Каждая запись печатается дважды, трижды и так далее.\n- Забывают `disable_existing_loggers: False`.\n- Ротируют файл из нескольких процессов.\n- Вставляют данные в имя события: `payment_42_failed`. Такие события не сгруппировать.\n- Пишут трассировку обычным текстом рядом с JSON, и сборщик видит двадцать сломанных записей.\n\n## Итоги\n- Обработчик отвечает за место, форматтер — за вид, фильтр — за проверку и правку.\n- На сервере пишите в поток, а хранение отдайте systemd, Docker или `logrotate`.\n- Если файл ведёт сама программа, ротация обязательна: по размеру или по времени.\n- Настройку держат в одном словаре и передают в `dictConfig`.\n- Событие — это постоянное имя и поля, номер запроса связывает записи.\n- JSON в одну строку и агент на сервере дают общий поиск по всем машинам.",
  "tasks": [
   {
    "q": "Настройте два обработчика: общий и тревожный.\n\nВходные данные:\nПервая строка — число событий n (от 1 до 30). Дальше n строк: уровень большими буквами (DEBUG, INFO, WARNING, ERROR или CRITICAL), пробел и текст до конца строки.\n\nВыходные данные:\nДля событий уровня INFO и выше — строка «УРОВЕНЬ: текст». Для событий уровня ERROR и выше сразу за ней ещё одна строка: «!!! текст». Событий DEBUG в выводе нет. Используйте два обработчика logging с разными форматами.",
    "lang": "python",
    "starter": "",
    "solution": "import logging\nimport sys\n\ncommon = logging.StreamHandler(sys.stdout)\ncommon.setFormatter(logging.Formatter(\"%(levelname)s: %(message)s\"))\nalarm = logging.StreamHandler(sys.stdout)\nalarm.setLevel(\"ERROR\")\nalarm.setFormatter(logging.Formatter(\"!!! %(message)s\"))\n\nlogging.basicConfig(level=\"INFO\", handlers=[common, alarm], force=True)\nlog = logging.getLogger(\"shop\")\nnumbers = logging.getLevelNamesMapping()\nfor _ in range(int(input())):\n    level, text = input().split(maxsplit=1)\n    log.log(numbers[level], \"%s\", text)",
    "method": "Порог корневого логгера отсекает DEBUG сразу для всех, а порог второго обработчика оставляет ему только ошибки. Если у обработчика уже есть формат, basicConfig его не меняет. Порядок строк задаёт порядок обработчиков в списке.",
    "tests": [
     {
      "input": "3\nINFO старт\nDEBUG детали\nERROR нет связи",
      "expected": "INFO: старт\nERROR: нет связи\n!!! нет связи"
     },
     {
      "input": "2\nWARNING мало места\nCRITICAL диск полон на 100%",
      "expected": "WARNING: мало места\nCRITICAL: диск полон на 100%\n!!! диск полон на 100%"
     },
     {
      "input": "1\nINFO всё хорошо",
      "expected": "INFO: всё хорошо"
     }
    ]
   },
   {
    "q": "Спрячьте секреты из журнала с помощью фильтра.\n\nВходные данные:\nПервая строка — число сообщений n (от 1 до 50). Дальше n строк — тексты сообщений.\n\nВыходные данные:\nn строк — те же сообщения, но секреты скрыты. Значение после password=, token= или secret= (регистр имени любой, значение идёт до пробела) заменяется на ***, имя остаётся как было. Отдельно стоящее число ровно из 16 цифр — это номер карты: оставьте последние 4 цифры, остальные замените на 12 звёздочек.",
    "lang": "python",
    "starter": "",
    "solution": "import logging\nimport re\nimport sys\n\ndef hide(record):\n    text = record.getMessage()\n    text = re.sub(r\"(?i)\\b(password|token|secret)=\\S+\", r\"\\1=***\", text)\n    record.msg = re.sub(r\"\\b\\d{12}(\\d{4})\\b\", \"*\" * 12 + r\"\\1\", text)\n    record.args = ()\n    return True\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.addFilter(hide)\nlogging.basicConfig(level=\"INFO\", handlers=[handler], format=\"%(message)s\", force=True)\nlog = logging.getLogger(\"shop\")\nfor _ in range(int(input())):\n    log.info(\"%s\", input())",
    "method": "Фильтр стоит на обработчике, поэтому через него проходят записи всех логгеров. Границы слова \\b не дают принять за карту длинный номер из 20 цифр. Фильтр — последняя защита: лучше вообще не передавать секреты в журнал.",
    "tests": [
     {
      "input": "2\nвход user=7 password=qwerty ip=10.0.0.1\nоплата картой 4111111111111111 прошла",
      "expected": "вход user=7 password=*** ip=10.0.0.1\nоплата картой ************1111 прошла"
     },
     {
      "input": "2\nToken=abc SECRET=x1,y2 готово\nпосылка 12345678901234567890 в пути",
      "expected": "Token=*** SECRET=*** готово\nпосылка 12345678901234567890 в пути"
     },
     {
      "input": "1\nобычное сообщение 100% готово",
      "expected": "обычное сообщение 100% готово"
     }
    ]
   },
   {
    "q": "Напишите форматтер, который превращает записи в JSON.\n\nВходные данные:\nПервая строка — число событий n (от 1 до 30). Дальше n строк: уровень, имя события (без пробелов) и от нуля до пяти полей вида ключ=значение через пробел. Значения без пробелов. Ключи не совпадают со словами level и event.\n\nВыходные данные:\nn строк JSON. Ключи в таком порядке: level, event, затем поля в порядке ввода. Значение, которое состоит только из цифр, выводится числом, остальные — строками. Русские буквы остаются буквами, разделители как у json.dumps по умолчанию. Порог журнала — DEBUG.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport logging\nimport sys\n\nclass JsonFormatter(logging.Formatter):\n    def format(self, record):\n        row = {\"level\": record.levelname, \"event\": record.getMessage()}\n        row.update(record.data)\n        return json.dumps(row, ensure_ascii=False)\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.setFormatter(JsonFormatter())\nlogging.basicConfig(level=\"DEBUG\", handlers=[handler], force=True)\nlog = logging.getLogger(\"shop\")\nnumbers = logging.getLevelNamesMapping()\n\nfor _ in range(int(input())):\n    level, event, *pairs = input().split()\n    data = {}\n    for pair in pairs:\n        key, value = pair.split(\"=\", 1)\n        data[key] = int(value) if value.isdecimal() else value\n    log.log(numbers[level], event, extra={\"data\": data})",
    "method": "Имя события постоянное, а данные едут рядом в extra, поэтому журнал можно группировать по event. Числа остаются числами: хранилище сможет искать duration_ms больше 1000. Все поля собраны под одним именем data, иначе поле name столкнулось бы с атрибутом самой записи и вызвало KeyError.",
    "tests": [
     {
      "input": "2\nINFO order_created order=42 user=анна\nERROR payment_failed order=42 ms=3012 reason=timeout",
      "expected": "{\"level\": \"INFO\", \"event\": \"order_created\", \"order\": 42, \"user\": \"анна\"}\n{\"level\": \"ERROR\", \"event\": \"payment_failed\", \"order\": 42, \"ms\": 3012, \"reason\": \"timeout\"}"
     },
     {
      "input": "1\nDEBUG start",
      "expected": "{\"level\": \"DEBUG\", \"event\": \"start\"}"
     },
     {
      "input": "1\nWARNING slow url=/a?b=1 name=db",
      "expected": "{\"level\": \"WARNING\", \"event\": \"slow\", \"url\": \"/a?b=1\", \"name\": \"db\"}"
     }
    ]
   },
   {
    "q": "Проследите, как RotatingFileHandler раскладывает записи по файлам. Посчитайте сами, без настоящих файлов.\n\nВходные данные:\nПервая строка — maxBytes и backupCount через пробел (целые, maxBytes от 1 до 10000, backupCount от 1 до 10). Вторая — размеры записей в байтах через пробел вместе с переводом строки, от 1 до 200 чисел.\n\nВыходные данные:\nПо строке на каждый существующий файл: app.log, app.log.1, app.log.2 и так далее: «имя: размеры записей через пробел». Правило: если файл не пустой и его размер вместе с новой записью больше или равен maxBytes, сначала происходит ротация, потом запись пишется в новый файл. Хранится не больше backupCount старых файлов.",
    "lang": "python",
    "starter": "",
    "solution": "limit, backups = map(int, input().split())\nfiles = [[]]\nfor size in map(int, input().split()):\n    if files[0] and sum(files[0]) + size >= limit:\n        files.insert(0, [])\n        files = files[:backups + 1]\n    files[0].append(size)\n\nfor number, content in enumerate(files):\n    name = f\"app.log.{number}\" if number else \"app.log\"\n    print(f\"{name}: {' '.join(map(str, content))}\")",
    "method": "Новый файл всегда встаёт в начало списка, и номера остальных сдвигаются сами, как и имена настоящих файлов. Срез удаляет самый старый. Запись больше maxBytes всё равно целиком попадает в пустой файл: обработчик не режет сообщения.",
    "tests": [
     {
      "input": "60 2\n17 17 17 17 17 17 17 17 17 18",
      "expected": "app.log: 18\napp.log.1: 17 17 17\napp.log.2: 17 17 17"
     },
     {
      "input": "100 3\n40 59 1 500 10",
      "expected": "app.log: 10\napp.log.1: 500\napp.log.2: 1\napp.log.3: 40 59"
     },
     {
      "input": "50 1\n10 20",
      "expected": "app.log: 10 20"
     }
    ]
   },
   {
    "q": "Составьте настройку журнала в YAML для logging.config.dictConfig.\n\nЧто нужно написать:\nКлюч version равен 1, существующие логгеры не отключаются. Формат с именем plain: уровень, имя логгера, двоеточие и текст, то есть %(levelname)s %(name)s: %(message)s. Обработчик file: класс logging.handlers.RotatingFileHandler, файл /var/log/shop/app.log, формат plain, размер части 10485760 байт, хранить 5 старых частей, кодировка utf-8. У корневого логгера уровень INFO и этот обработчик. У логгера urllib3 уровень WARNING.",
    "lang": "yaml",
    "starter": "version: 1\nformatters:\n  plain:\n    format: \"%(message)s\"",
    "solution": "version: 1\ndisable_existing_loggers: false\nformatters:\n  plain:\n    format: \"%(levelname)s %(name)s: %(message)s\"\nhandlers:\n  file:\n    class: logging.handlers.RotatingFileHandler\n    filename: /var/log/shop/app.log\n    formatter: plain\n    maxBytes: 10485760\n    backupCount: 5\n    encoding: utf-8\nloggers:\n  urllib3:\n    level: WARNING\nroot:\n  level: INFO\n  handlers: [file]",
    "method": "Части ссылаются друг на друга по именам: обработчик называет формат, корень называет обработчик. Остальные ключи обработчика передаются классу как параметры, поэтому пишутся точно как в Python: maxBytes, backupCount. Строку формата берут в кавычки: без них знак процента в начале и двоеточие с пробелом сломали бы YAML.",
    "tests": [
     {
      "check": "y.version === 1 && y.disable_existing_loggers === false && y.formatters.plain.format === \"%(levelname)s %(name)s: %(message)s\"",
      "label": "Версия, формат и старые логгеры"
     },
     {
      "check": "y.handlers.file.class === \"logging.handlers.RotatingFileHandler\" && y.handlers.file.filename === \"/var/log/shop/app.log\" && y.handlers.file.formatter === \"plain\" && Number(y.handlers.file.maxBytes) === 10485760 && Number(y.handlers.file.backupCount) === 5 && /^utf-?8$/i.test(y.handlers.file.encoding)",
      "label": "Обработчик с ротацией"
     },
     {
      "check": "((r) => (r.level === \"INFO\" || r.level === 20) && r.handlers.length === 1 && r.handlers[0] === \"file\")(y.root || y.loggers[\"\"]) && (y.loggers.urllib3.level === \"WARNING\" || y.loggers.urllib3.level === 30)",
      "label": "Корень и urllib3"
     }
    ]
   },
   {
    "q": "Добавьте номер запроса в каждую запись, не передавая его в функции.\n\nВходные данные:\nПервая строка — число шагов n (от 1 до 50). Дальше n строк трёх видов: «begin НОМЕР» — начался запрос, «log ТЕКСТ» — запись в журнал, «end» — запрос кончился. Запросы могут быть вложенными: внутри одного сервиса вызвали другой. После end снова действует номер внешнего запроса. Лишних end нет.\n\nВыходные данные:\nНа каждый шаг log строка «[НОМЕР] ТЕКСТ». Вне запросов номер — дефис. Используйте ContextVar и фильтр. Подсказка: метод set возвращает метку, а reset(метка) возвращает прежнее значение.",
    "lang": "python",
    "starter": "",
    "solution": "import contextvars\nimport logging\nimport sys\n\nrequest_id = contextvars.ContextVar(\"request_id\", default=\"-\")\n\ndef add_id(record):\n    record.request_id = request_id.get()\n    return True\n\nhandler = logging.StreamHandler(sys.stdout)\nhandler.addFilter(add_id)\nlogging.basicConfig(level=\"INFO\", handlers=[handler], format=\"[%(request_id)s] %(message)s\", force=True)\nlog = logging.getLogger(\"shop\")\n\nmarks = []\nfor _ in range(int(input())):\n    action, _, rest = input().partition(\" \")\n    if action == \"begin\":\n        marks.append(request_id.set(rest))\n    elif action == \"end\":\n        request_id.reset(marks.pop())\n    else:\n        log.info(\"%s\", rest)",
    "method": "Функция, которая пишет в журнал, ничего не знает о номере запроса: его подставляет фильтр. Метки от set лежат в стопке, и reset возвращает значения в обратном порядке. В веб-программе set и reset вызывает middleware, причём reset — в finally, чтобы номер не достался чужому запросу.",
    "tests": [
     {
      "input": "6\nlog старт\nbegin a1\nlog оплата\nbegin b2\nlog склад ответил\nend",
      "expected": "[-] старт\n[a1] оплата\n[b2] склад ответил"
     },
     {
      "input": "6\nbegin a1\nbegin b2\nend\nlog снова первый\nend\nlog конец",
      "expected": "[a1] снова первый\n[-] конец"
     },
     {
      "input": "2\nbegin x\nlog один",
      "expected": "[x] один"
     }
    ]
   },
   {
    "q": "Найдите в журнале JSON путь самого долгого запроса.\n\nВходные данные:\nПервая строка — число строк n (от 1 до 200). Дальше n строк журнала. Правильная строка — объект JSON, у которого есть поля request_id (строка), event (строка) и ms (целое, время от начала работы сервера). Остальные строки могут быть любыми: не JSON, не объект или без нужных полей. Есть хотя бы одна правильная строка.\n\nВыходные данные:\nПервая строка — «пропущено: K», число неправильных строк. Вторая — номер самого долгого запроса и его длительность: «номер: D мс», где D — разность наибольшего и наименьшего ms этого запроса. При равенстве — номер, который раньше встретился. Третья — его события через « > » по возрастанию ms.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nrequests = {}\nskipped = 0\nfor _ in range(int(input())):\n    try:\n        row = json.loads(input())\n        item = (row[\"ms\"], row[\"event\"])\n        requests.setdefault(row[\"request_id\"], []).append(item)\n    except (ValueError, KeyError, TypeError):\n        skipped += 1\n\ndef duration(key):\n    times = [ms for ms, _ in requests[key]]\n    return max(times) - min(times)\n\nslowest = max(requests, key=duration)\nevents = sorted(requests[slowest], key=lambda item: item[0])\nprint(\"пропущено:\", skipped)\nprint(f\"{slowest}: {duration(slowest)} мс\")\nprint(\" > \".join(event for _, event in events))",
    "method": "Одна сломанная строка не должна останавливать разбор, но и молчать о ней нельзя, поэтому ведём счёт. TypeError возникает, когда в строке правильный JSON, но не объект: например число. Сортируем по времени: записи с разных серверов приходят вперемешку.",
    "tests": [
     {
      "input": "6\n{\"request_id\": \"a1\", \"event\": \"start\", \"ms\": 100}\n{\"request_id\": \"b2\", \"event\": \"start\", \"ms\": 120}\nTraceback (most recent call last):\n{\"request_id\": \"a1\", \"event\": \"end\", \"ms\": 150}\n{\"request_id\": \"b2\", \"event\": \"end\", \"ms\": 920}\n{\"request_id\": \"b2\", \"event\": \"db\", \"ms\": 130}",
      "expected": "пропущено: 1\nb2: 800 мс\nstart > db > end"
     },
     {
      "input": "3\n{\"request_id\": \"x\", \"event\": \"one\", \"ms\": 5}\n{\"event\": \"two\", \"ms\": 9}\n42",
      "expected": "пропущено: 2\nx: 0 мс\none"
     },
     {
      "input": "4\n{\"request_id\": \"p\", \"event\": \"a\", \"ms\": 0}\n{\"request_id\": \"q\", \"event\": \"c\", \"ms\": 20}\n{\"request_id\": \"q\", \"event\": \"b\", \"ms\": 10}\n{\"request_id\": \"p\", \"event\": \"d\", \"ms\": 10}",
      "expected": "пропущено: 0\np: 10 мс\na > d"
     }
    ]
   },
   {
    "q": "Программа пишет файл /var/log/shop/app.log и держит его открытым. Настройте ротацию силами системы.\n\nЧто нужно написать:\nФайл для папки /etc/logrotate.d: ротация файла /var/log/shop/app.log каждую неделю, хранить 8 старых частей, старые части сжимать, не считать ошибкой отсутствие файла, не ротировать пустой файл. Файл копируется и обрезается, чтобы не перезапускать программу.",
    "lang": "text",
    "starter": "",
    "solution": "/var/log/shop/app.log {\n    weekly\n    rotate 8\n    compress\n    missingok\n    notifempty\n    copytruncate\n}",
    "method": "Каждое слово стоит на своей строке, точек с запятой нет. Без copytruncate программа продолжила бы писать в переименованный файл, а новый остался бы пустым. Проверить настройку без изменений можно командой logrotate -d и имя файла.",
    "tests": [
     {
      "check": "has(/^\"?\\/var\\/log\\/shop\\/app\\.log\"?\\s*\\{/m) && has(/\\}\\s*$/) && !/;/.test(lines.join(\"\"))",
      "label": "Нужный файл и скобки"
     },
     {
      "check": "hasLine(\"weekly\", \"compress\") && has(/^rotate\\s+8$/m) && !lines.some(l => /^(hourly|daily|monthly|yearly|nocompress)\\b/.test(l))",
      "label": "Раз в неделю, 8 частей, сжатие"
     },
     {
      "check": "hasLine(\"missingok\", \"notifempty\", \"copytruncate\") && !lines.some(l => /^(create|nocopytruncate|ifempty|nomissingok)\\b/.test(l))",
      "label": "Пустой, пропавший и открытый файл"
     }
    ]
   },
   {
    "q": "Превратите журнал в виде logfmt в JSON, чтобы его приняло хранилище.\n\nВходные данные:\nПервая строка — число записей n (от 1 до 50). Дальше n строк: пары ключ=значение через пробел. Значение с пробелами стоит в двойных кавычках, внутри кавычек других кавычек нет. Ключ без знака равенства — это признак, его значение — истина.\n\nВыходные данные:\nn строк JSON с ключами по алфавиту. Целые числа (возможно, с минусом) выводятся числами, признаки — true, остальное — строками, даже если это цифры в кавычках. Русские буквы не кодируются.",
    "lang": "python",
    "starter": "",
    "solution": "import json\nimport re\n\nPAIR = re.compile(r'([^\\s=]+)(?:=(?:\"([^\"]*)\"|(\\S*)))?')\n\nfor _ in range(int(input())):\n    row = {}\n    for key, quoted, plain in ((m[1], m[2], m[3]) for m in PAIR.finditer(input())):\n        if quoted is not None:\n            row[key] = quoted\n        elif plain is None:\n            row[key] = True\n        elif re.fullmatch(r\"-?\\d+\", plain):\n            row[key] = int(plain)\n        else:\n            row[key] = plain\n    print(json.dumps(row, ensure_ascii=False, sort_keys=True))",
    "method": "Обычный split по пробелам разрезал бы текст в кавычках. Образец по очереди пробует значение в кавычках, затем без кавычек, а если знака равенства нет, обе группы равны None. Кавычки сохраняют смысл «это строка», поэтому индекс с нулём впереди не превратится в число.",
    "tests": [
     {
      "input": "2\nlevel=error order=42 msg=\"банк не ответил\" retry\nlevel=info temp=-5 zip=\"0123\"",
      "expected": "{\"level\": \"error\", \"msg\": \"банк не ответил\", \"order\": 42, \"retry\": true}\n{\"level\": \"info\", \"temp\": -5, \"zip\": \"0123\"}"
     },
     {
      "input": "1\nurl=/a?b=1 empty=",
      "expected": "{\"empty\": \"\", \"url\": \"/a?b=1\"}"
     },
     {
      "input": "1\ndebug msg=\"a=b c=d\" n=7",
      "expected": "{\"debug\": true, \"msg\": \"a=b c=d\", \"n\": 7}"
     }
    ]
   },
   {
    "q": "TimedRotatingFileHandler хранит ограниченное число старых файлов. Решите, что удалить и сколько места освободится.\n\nВходные данные:\nПервая строка — backupCount (целое от 1 до 100). Вторая — число файлов в папке n (от 1 до 100). Дальше n строк: имя файла и размер в байтах. Старые части журнала называются app.log.ГГГГ-ММ-ДД.\n\nВыходные данные:\nИмена удаляемых файлов от самого старого к новому, по одному на строке, затем строка «освобождено: B». Удаляются самые старые части сверх backupCount. Текущий файл app.log и файлы с другими именами, например app.log.old или web.log.2027-01-01, не трогайте и не считайте.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nkeep = int(input())\nold = []\nfor _ in range(int(input())):\n    name, size = input().split()\n    if re.fullmatch(r\"app\\.log\\.\\d{4}-\\d\\d-\\d\\d\", name):\n        old.append((name, int(size)))\n\nold.sort()\nextra = old[:max(0, len(old) - keep)]\nfor name, _ in extra:\n    print(name)\nprint(\"освобождено:\", sum(size for _, size in extra))",
    "method": "Даты вида год-месяц-день правильно сортируются как обычные строки, разбирать их не нужно. Образец с fullmatch защищает чужие файлы: уборка, которая удаляет лишнее, опаснее полного диска. Функция max нужна, когда файлов меньше, чем разрешено хранить.",
    "tests": [
     {
      "input": "2\n5\napp.log 100\napp.log.2027-01-03 30\napp.log.2027-01-01 10\napp.log.old 999\napp.log.2027-01-02 20",
      "expected": "app.log.2027-01-01\nосвобождено: 10"
     },
     {
      "input": "1\n4\napp.log.2027-01-01 5\napp.log.2026-12-31 7\nweb.log.2020-01-01 50\napp.log.2026-11-30 8",
      "expected": "app.log.2026-11-30\napp.log.2026-12-31\nосвобождено: 15"
     },
     {
      "input": "7\n2\napp.log 1\napp.log.2027-01-01 2",
      "expected": "освобождено: 0"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Порог логгера INFO, порог обработчика DEBUG. Появится ли запись log.debug(...)?",
    "o": [
     "Да, обработчик разрешает уровень DEBUG",
     "Нет, её отбросит логгер ещё до обработчика",
     "Да, но только в первом из обработчиков",
     "Нет, обработчики не бывают с порогом DEBUG"
    ],
    "a": 1,
    "e": "Порог логгера проверяется первым. До обработчика такая запись не доходит."
   },
   {
    "q": "Фильтр, который прячет пароли, поставили на логгер shop. Запись из shop.pay прошла с паролем. Почему?",
    "o": [
     "Фильтры работают только с уровнем ERROR",
     "Фильтр нужно добавлять дважды для надёжности",
     "Фильтр логгера не видит записей от потомков",
     "Логгер shop.pay никак не связан с логгером shop"
    ],
    "a": 2,
    "e": "К обработчикам записи потомков поднимаются, а фильтры логгера-предка пропускают. Ставьте фильтр на обработчик."
   },
   {
    "q": "Задан RotatingFileHandler с maxBytes=20_000_000, но без backupCount. Что будет?",
    "o": [
     "Будет храниться ровно одна старая часть",
     "Старые части будут храниться вечно",
     "Программа остановится на 20 мегабайтах",
     "Ротации не будет, файл растёт без предела"
    ],
    "a": 3,
    "e": "При backupCount=0 файл никогда не меняется. Нужны оба параметра."
   },
   {
    "q": "Gunicorn запустил четыре процесса, и все пишут через RotatingFileHandler в один файл. Чем это грозит?",
    "o": [
     "Ничем: обработчик сам договаривается между процессами",
     "Процессы переименуют файл друг у друга, записи пропадут",
     "Журнал станет вчетверо короче, но останется полным",
     "Python запретит второму процессу открыть этот файл"
    ],
    "a": 1,
    "e": "Обработчик рассчитан на один процесс. Пишите в поток, а хранение поручите системе."
   },
   {
    "q": "Зачем в dictConfig пишут disable_existing_loggers: False?",
    "o": [
     "Чтобы не удалялись старые файлы журналов",
     "Чтобы корневой логгер не получал записей",
     "Чтобы логгеры, созданные раньше, не замолчали",
     "Чтобы настройку можно было задать лишь раз"
    ],
    "a": 2,
    "e": "По умолчанию там True. Логгеры из уже загруженных файлов отключились бы без предупреждения."
   },
   {
    "q": "Какое событие записано в структурном виде правильно?",
    "o": [
     "event=payment_42_failed_because_of_timeout",
     "оплата заказа номер 42 не прошла, банк молчал",
     "event=payment_failed order=42 reason=timeout",
     "event=заказ 42 не оплачен, потому что timeout"
    ],
    "a": 2,
    "e": "Имя события постоянное, данные — в отдельных полях. Иначе события нельзя ни сгруппировать, ни отфильтровать."
   },
   {
    "q": "Зачем каждой записи номер запроса?",
    "o": [
     "Чтобы записи сортировались быстрее на диске",
     "Чтобы собрать все события одного запроса вместе",
     "Чтобы посчитать, сколько памяти заняла программа",
     "Чтобы посетитель не мог повторить свой запрос"
    ],
    "a": 1,
    "e": "Запросы идут вперемешку. По общему номеру видно весь путь одного из них, даже через несколько сервисов."
   },
   {
    "q": "Почему в журнале JSON трассировку кладут в поле, а не печатают рядом текстом?",
    "o": [
     "В поле JSON трассировка занимает вдвое меньше места",
     "Иначе logging откажется записывать исключение",
     "Событие остаётся одной строкой, и сборщик его поймёт",
     "Поля JSON автоматически скрывают пароли из кода"
    ],
    "a": 2,
    "e": "Сборщик читает построчно. Двадцать строк обычного текста он примет за двадцать сломанных событий."
   },
   {
    "q": "Почему программе лучше писать в stdout, а не отправлять записи в хранилище по сети самой?",
    "o": [
     "Запись в stdout шифруется, а записи по сети нет",
     "Python не умеет отправлять журнал по сети",
     "Из stdout записи попадают к посетителю сайта",
     "Сбой хранилища не остановит программу, агент подождёт"
    ],
    "a": 3,
    "e": "Агент на сервере умеет ждать и повторять. Программа при этом не зависит от чужих неполадок."
   },
   {
    "q": "Что делает copytruncate в настройке logrotate?",
    "o": [
     "Копирует файл на другой сервер и удаляет здесь",
     "Копирует файл и обрезает его, не меняя открытый файл",
     "Удаляет из файла одинаковые строки перед сжатием",
     "Останавливает программу на время копирования"
    ],
    "a": 1,
    "e": "Программа продолжает писать в тот же открытый файл. Без этого пришлось бы просить её открыть файл заново."
   }
  ]
 },
 {
  "id": "do-3-3",
  "body": "## Почему журнала мало\nЖурнал рассказывает об отдельных событиях: «заказ 42 не оплачен». Но спросите его: «Сегодня сайт медленнее, чем вчера?» Придётся перечитать миллион строк.\n\nНа такие вопросы отвечает **мониторинг** — регулярный сбор чисел о работе системы. По числам видно, что происходит сейчас, с какого момента стало хуже и не пора ли будить человека.\n\n## Application Monitoring: что измерять\nМониторинг приложения отвечает на вопрос «хорошо ли посетителям?». Чаще всего хватает трёх чисел, их называют **RED**:\n- **Rate** — сколько запросов в секунду;\n- **Errors** — сколько из них закончилось ошибкой;\n- **Duration** — сколько длился ответ.\n\nК ним добавляют числа самого дела: сколько заказов оплачено за час. Сайт может отвечать быстро и без ошибок, а кнопка «Купить» — не работать. Это покажет только график заказов.\n\n## Performance Monitoring: скорость и ресурсы\nУ сервера смотрят на другое — метод **USE**:\n- **Utilization** — насколько занят ресурс: процессор на 70 %;\n- **Saturation** — есть ли очередь: задачи ждут процессор или диск;\n- **Errors** — ошибки диска и сети.\n\n### Почему среднее обманывает\nДевять ответов по 100 мс и один за 9 секунд дают в среднем почти секунду. Такого ответа не было ни разу! Поэтому скорость описывают **процентилями**. Запись **p95 = 300 мс** значит: 95 % ответов уложились в 300 мс, остальные были дольше.\n```python\nimport math\n\ndef percentile(values, p):\n    ordered = sorted(values)\n    rank = math.ceil(p * len(ordered) / 100)    # какой по счёту элемент взять\n    return ordered[rank - 1]\n\ntimes = [100, 110, 90, 105, 95, 100, 120, 98, 102, 9000]\nprint(sum(times) / len(times))    # 992.0\nprint(percentile(times, 50))      # 100\nprint(percentile(times, 90))      # 120\nprint(percentile(times, 99))      # 9000\n```\np50 (**медиана**) показывает обычного посетителя, p99 — самых невезучих. Складывать и усреднять готовые процентили разных серверов нельзя: получится бессмысленное число.\n\n## Metrics: имя, метки, число\n**Метрика** — это имя, набор меток и число, которое меняется со временем:\n```text\nhttp_requests_total{method=\"GET\", route=\"/orders\", status=\"200\"} 932\n```\nКаждое сочетание меток хранится отдельно и называется **временным рядом**. Отсюда главное правило: значений у метки должно быть немного. Номер заказа или адрес почты создадут миллион рядов и переполнят память.\n\nОсновные виды метрик:\n- **Counter** (счётчик) только растёт, а при перезапуске программы начинает с нуля. Имя заканчивают на `_total`;\n- **Gauge** (показатель) ходит вверх и вниз: свободная память, длина очереди;\n- **Histogram** (гистограмма) раскладывает измерения по корзинам: сколько ответов уложилось в 0,1 с, в 0,3 с и так далее.\n\nЕдиницы измерения — базовые и записаны в имени: `_seconds`, `_bytes`.\n\n### Метрики в программе на Python\nБиблиотека ставится командой `pip install prometheus-client`:\n```python\nfrom prometheus_client import CollectorRegistry, Counter, Gauge, Histogram, generate_latest\n\nregistry = CollectorRegistry()\nORDERS = Counter(\"orders_total\", \"Число заказов\", [\"status\"], registry=registry)\nQUEUE = Gauge(\"queue_size\", \"Длина очереди\", registry=registry)\nSECONDS = Histogram(\"pay_seconds\", \"Время оплаты\", buckets=[0.1, 0.3, 1], registry=registry)\n\nORDERS.labels(\"paid\").inc()\nORDERS.labels(\"paid\").inc()\nORDERS.labels(\"failed\").inc()\nQUEUE.set(4)\nfor value in (0.05, 0.2, 0.25, 2.5):\n    SECONDS.observe(value)\n\nfor line in generate_latest(registry).decode().splitlines():\n    if not line.startswith(\"#\") and \"_created\" not in line:\n        print(line)\n# orders_total{status=\"paid\"} 2.0\n# orders_total{status=\"failed\"} 1.0\n# queue_size 4.0\n# pay_seconds_bucket{le=\"0.1\"} 1.0\n# pay_seconds_bucket{le=\"0.3\"} 3.0\n# pay_seconds_bucket{le=\"1.0\"} 3.0\n# pay_seconds_bucket{le=\"+Inf\"} 4.0\n# pay_seconds_count 4.0\n# pay_seconds_sum 3.0\n```\nКорзины **накопительные**: `le=\"0.3\"` значит «не дольше 0,3 с» и включает ответы из корзины 0,1. В настоящей программе `registry` обычно не указывают: есть общий реестр. Его отдают по адресу `/metrics`, например функцией `start_http_server(9100)`.\n\nЕсли Gunicorn запускает несколько процессов, у каждого свои счётчики. Для них в библиотеке есть многопроцессный режим: переменная `PROMETHEUS_MULTIPROC_DIR`.\n\n## Prometheus\n**Prometheus** — программа, которая сама обходит приложения, читает `/metrics` и хранит числа. Такой способ называют **pull**: приложение ничего никому не посылает. Если оно не ответило, Prometheus сразу это знает.\n\nНастройка лежит в файле `prometheus.yml`:\n```yaml\nglobal:\n  scrape_interval: 15s\n  evaluation_interval: 15s\nrule_files:\n  - rules.yml\nscrape_configs:\n  - job_name: shop\n    static_configs:\n      - targets: [\"127.0.0.1:8001\", \"127.0.0.1:8002\"]\n  - job_name: node\n    static_configs:\n      - targets: [\"127.0.0.1:9100\"]\n```\n- `scrape_interval` — как часто собирать числа;\n- `job_name` — имя группы. Оно попадёт в метку `job`, а адрес — в метку `instance`;\n- `targets` — адреса без `http://` и без `/metrics`.\n\nЧисла о самом сервере отдаёт отдельная программа **node_exporter**, обычно на порту 9100. Такие переводчики есть и для PostgreSQL, Nginx, Redis.\n\nФайлы проверяют до перезапуска:\n```bash\npromtool check config prometheus.yml\npromtool check rules rules.yml\n```\nPrometheus слушает порт 9090, и входа по паролю по умолчанию нет. Не открывайте этот порт и `/metrics` в интернет. Действующая ветка — Prometheus 3; для спокойной жизни выбирают выпуск с пометкой **LTS**: его исправляют дольше обычных.\n\n## PromQL: вопросы к метрикам\n**PromQL** — язык запросов Prometheus. Ниже ответы настоящего сервера, который следил за маленькой программой: 20 запросов в секунду, часть с ошибкой.\n```text\nup\n  up{instance=\"127.0.0.1:18631\", job=\"shop\"}  1\n  up{instance=\"127.0.0.1:18699\", job=\"dead\"}  0\n```\nМетрику `up` Prometheus создаёт сам: 1 — цель ответила, 0 — нет.\n\nСам счётчик мало что говорит: 932 запроса — за день или за минуту? Функция `rate` считает рост в секунду за указанное окно:\n```text\nsum(rate(http_requests_total[30s]))\n  20\nsum by (status) (rate(http_requests_total[30s]))\n  {status=\"200\"}  18.52\n  {status=\"500\"}  1.48\n```\n- в фигурных скобках выбирают ряды: `{job=\"shop\"}` — точно, `{status=~\"5..\"}` — по регулярному выражению;\n- в квадратных скобках — окно времени. В нём должно быть хотя бы два измерения, поэтому берут не меньше четырёх интервалов сбора;\n- `sum` складывает ряды, `by (status)` оставляет указанную метку.\n\n`rate` понимает перезапуски: если счётчик уменьшился, значит, он начал с нуля. Поэтому сначала `rate`, потом `sum`, не наоборот: в сумме перезапуск одной копии уже не распознать.\n\nДоля ошибок и p95:\n```text\nsum(rate(http_requests_total{status=~\"5..\"}[30s])) / sum(rate(http_requests_total[30s]))\n  0.074\nhistogram_quantile(0.95, sum by (le) (rate(http_request_duration_seconds_bucket[30s])))\n  0.78\n```\nОшибок 7,4 %, а 95 % ответов уложились примерно в 0,78 с. «Примерно», потому что гистограмма знает только корзины. Внутри корзины функция считает измерения распределёнными равномерно. Поэтому границы корзин ставят рядом с важными для вас числами.\n\n## Grafana\n**Grafana** рисует графики по данным из Prometheus, Loki, PostgreSQL и десятков других источников. Сама она измерения не собирает. Порядок работы:\n- откройте порт 3000, войдите и смените начальный пароль;\n- добавьте источник данных Prometheus с адресом `http://localhost:9090`;\n- создайте **доску** (dashboard) и на ней панели, в каждой — запрос PromQL.\n\nВ запросах для Grafana вместо `[5m]` пишут `[$__rate_interval]`: она сама подберёт окно под масштаб графика.\n\nХорошая доска читается сверху вниз: сначала посетители (запросы, ошибки, p95), затем приложение (очередь, соединения с базой), потом сервер. Сорок графиков на одном экране не смотрит никто.\n\n## Health Checks: жив и готов\n**Проверка здоровья** — адрес, по которому приложение сообщает о себе. Вопросов два, и ответы на них разные:\n```python\nfrom flask import Flask\n\napp = Flask(__name__)\nstate = {\"db\": False}\n\n@app.get(\"/live\")\ndef live():\n    return {\"status\": \"ok\"}\n\n@app.get(\"/ready\")\ndef ready():\n    if not state[\"db\"]:\n        return {\"status\": \"нет базы\"}, 503\n    return {\"status\": \"ok\"}\n\nclient = app.test_client()\nprint(client.get(\"/live\").status_code, client.get(\"/ready\").status_code)   # 200 503\nstate[\"db\"] = True\nprint(client.get(\"/live\").status_code, client.get(\"/ready\").status_code)   # 200 200\n```\n- `/live` — «процесс жив?». Если нет, его **перезапускают**;\n- `/ready` — «можно присылать посетителей?». Если нет, на копию временно **не направляют** запросы.\n\nНе проверяйте базу в `/live`: когда она упадёт, система начнёт перезапускать здоровые приложения, и станет только хуже.\n\n## Uptime Monitoring: взгляд снаружи\nЕсли сервер отключился целиком, вместе с ним замолчит и установленный на нём Prometheus. Поэтому нужна проверка **из другого места**: раз в минуту открыть сайт так, как это делает посетитель, и проверить код, текст и срок сертификата. Подойдут готовый внешний сервис, программа Uptime Kuma на другом сервере или blackbox_exporter для Prometheus. Одна неудача бывает случайной, поэтому тревогу поднимают после двух-трёх подряд.\n\n## Alerting: когда звать человека\n**Оповещение** в Prometheus — это правило с запросом PromQL. Файл `rules.yml`:\n```yaml\ngroups:\n  - name: shop\n    rules:\n      - alert: ShopDown\n        expr: up{job=\"shop\"} == 0\n        for: 2m\n        labels:\n          severity: page\n        annotations:\n          summary: \"Не отвечает {{ $labels.instance }}\"\n      - alert: ManyErrors\n        expr: |\n          sum(rate(http_requests_total{status=~\"5..\"}[5m]))\n            / sum(rate(http_requests_total[5m])) > 0.05\n        for: 5m\n        labels:\n          severity: page\n        annotations:\n          summary: \"Ошибок {{ $value | humanizePercentage }}\"\n```\nПока условие верно меньше времени `for`, правило **ждёт** (pending). Дольше — **срабатывает** (firing). Если условие хоть раз нарушилось, отсчёт начинается заново.\n\nЛовушка: если у метрики нет ни одного ряда, запрос вернёт пустоту, и правило промолчит. На исчезновение данных ставят `absent(up{job=\"shop\"})`.\n\nPrometheus только находит проблему. Сообщения рассылает **Alertmanager**: он объединяет сто одинаковых тревог в одну, отправляет в Telegram или на почту и умеет молчать во время работ.\n\nХорошее оповещение требует действия прямо сейчас. «Процессор 80 %» само по себе никому не вредит, а «5 % покупателей видят ошибку» — вредит. Если люди привыкли смахивать тревоги, настоящую они тоже смахнут.\n\n## SLI и SLO\nСколько ошибок — уже много? Об этом договариваются заранее:\n- **SLI** — измерение: доля удачных запросов;\n- **SLO** — цель: 99,9 % удачных за 30 дней;\n- **SLA** — обещание клиенту с последствиями, обычно мягче SLO;\n- **бюджет ошибок** — то, что осталось до 100 %: здесь 0,1 %.\n```python\nminutes = 30 * 24 * 60\nfor slo in (99, 99.9, 99.99):\n    print(slo, \"%:\", round(minutes * (100 - slo) / 100, 1), \"мин простоя за 30 дней\")\n# 99 %: 432.0 мин простоя за 30 дней\n# 99.9 %: 43.2 мин простоя за 30 дней\n# 99.99 %: 4.3 мин простоя за 30 дней\n```\nБюджет помогает решать. Остался — выпускаем новое. Потрачен — останавливаемся и чиним надёжность. Цели 100 % не бывает: каждая девятка стоит дороже предыдущей.\n\n## Итоги\n- Для посетителей измеряйте запросы, ошибки и время, для сервера — загрузку, очередь и сбои.\n- Скорость описывают процентилями, а не средним.\n- Counter растёт, Gauge меняется, Histogram копит корзины; меток с миллионом значений не бывает.\n- Сначала `rate`, потом `sum`; доля ошибок — деление двух сумм.\n- `/live` решает вопрос о перезапуске, `/ready` — о посетителях.\n- Тревога нужна только там, где человек должен действовать.",
  "tasks": [
   {
    "q": "Посчитайте процентили времени ответа. Процентиль p — это элемент отсортированного списка с номером ceil(p * n / 100), если считать с единицы.\n\nВходные данные:\nОдна строка: времена ответа в миллисекундах — от 1 до 1000 целых чисел от 0 до 100000 через пробел.\n\nВыходные данные:\nТри строки: «p50: X», «p95: X», «p99: X».",
    "lang": "python",
    "starter": "",
    "solution": "import math\n\ntimes = sorted(map(int, input().split()))\nfor p in (50, 95, 99):\n    rank = math.ceil(p * len(times) / 100)\n    print(f\"p{p}: {times[rank - 1]}\")",
    "method": "Сортируем один раз и берём нужные места. Номер считается с единицы, а индексы списка — с нуля, поэтому вычитаем 1. Для маленького списка p95 и p99 часто совпадают с самым большим числом: десяти измерений для таких выводов мало.",
    "tests": [
     {
      "input": "100 110 90 105 95 100 120 98 102 9000",
      "expected": "p50: 100\np95: 9000\np99: 9000"
     },
     {
      "input": "7",
      "expected": "p50: 7\np95: 7\np99: 7"
     },
     {
      "input": "20 19 18 17 16 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1",
      "expected": "p50: 10\np95: 19\np99: 20"
     }
    ]
   },
   {
    "q": "Превратите журнал запросов в метрики. Для каждого сочетания метода и кода ответа посчитайте запросы и выведите их в текстовом формате Prometheus.\n\nВходные данные:\nПервая строка — число запросов n (от 1 до 1000). Далее n строк вида «МЕТОД ПУТЬ КОД», например «GET /orders 200».\n\nВыходные данные:\nСначала строка «# TYPE http_requests_total counter». Затем по строке на каждое сочетание: http_requests_total{method=\"GET\",status=\"200\"} 5. Сортировка по методу, затем по коду. Путь в метки не входит.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\ncounts = Counter()\nfor _ in range(int(input())):\n    method, path, status = input().split()\n    counts[method, status] += 1\n\nprint(\"# TYPE http_requests_total counter\")\nfor (method, status), number in sorted(counts.items()):\n    print(f'http_requests_total{{method=\"{method}\",status=\"{status}\"}} {number}')",
    "method": "Ключ счётчика — пара меток, и каждая пара даёт отдельный временной ряд. Путь намеренно отброшен: адреса вида /orders/17 создали бы по ряду на каждый заказ. В f-строке фигурные скобки удваивают, чтобы они напечатались как есть.",
    "tests": [
     {
      "input": "4\nGET /orders 200\nPOST /orders 201\nGET /orders/17 200\nGET /orders/99 404",
      "expected": "# TYPE http_requests_total counter\nhttp_requests_total{method=\"GET\",status=\"200\"} 2\nhttp_requests_total{method=\"GET\",status=\"404\"} 1\nhttp_requests_total{method=\"POST\",status=\"201\"} 1"
     },
     {
      "input": "1\nDELETE /cart 500",
      "expected": "# TYPE http_requests_total counter\nhttp_requests_total{method=\"DELETE\",status=\"500\"} 1"
     },
     {
      "input": "3\nGET / 500\nGET / 200\nGET /a 500",
      "expected": "# TYPE http_requests_total counter\nhttp_requests_total{method=\"GET\",status=\"200\"} 1\nhttp_requests_total{method=\"GET\",status=\"500\"} 2"
     }
    ]
   },
   {
    "q": "Посчитайте скорость роста счётчика с учётом перезапусков. Если новое значение меньше предыдущего, программа перезапустилась и счётчик начал с нуля: тогда прирост равен новому значению.\n\nВходные данные:\nПервая строка — число измерений n (от 2 до 500). Далее n строк: время в секундах и значение счётчика, целые числа через пробел. Время строго растёт.\n\nВыходные данные:\nПервая строка — «перезапусков: K». Вторая — «в секунду: X», где X — весь прирост, делённый на время между первым и последним измерением, с двумя знаками после точки.",
    "lang": "python",
    "starter": "",
    "solution": "points = [tuple(map(int, input().split())) for _ in range(int(input()))]\ngrowth = restarts = 0\nfor (_, old), (_, new) in zip(points, points[1:]):\n    if new < old:\n        restarts += 1\n        growth += new\n    else:\n        growth += new - old\nseconds = points[-1][0] - points[0][0]\nprint(\"перезапусков:\", restarts)\nprint(f\"в секунду: {growth / seconds:.2f}\")",
    "method": "Сравниваем соседние измерения. Просто вычесть первое из последнего нельзя: после перезапуска получилось бы отрицательное число. Так же рассуждает rate в PromQL, только она ещё немного достраивает края окна.",
    "tests": [
     {
      "input": "4\n0 100\n15 130\n30 10\n45 40",
      "expected": "перезапусков: 1\nв секунду: 1.56"
     },
     {
      "input": "2\n0 500\n60 500",
      "expected": "перезапусков: 0\nв секунду: 0.00"
     },
     {
      "input": "4\n10 5\n20 3\n30 8\n40 0",
      "expected": "перезапусков: 2\nв секунду: 0.27"
     }
    ]
   },
   {
    "q": "Настройте сбор метрик для двух копий приложения и сервера.\n\nЧто нужно написать:\nФайл prometheus.yml: сбор каждые 15 секунд; файл правил rules.yml; задание shop с адресами 127.0.0.1:8001 и 127.0.0.1:8002; задание node с адресом 127.0.0.1:9100.",
    "lang": "yaml",
    "starter": "global:\n  scrape_interval: 1m\nscrape_configs: []",
    "solution": "global:\n  scrape_interval: 15s\nrule_files:\n  - rules.yml\nscrape_configs:\n  - job_name: shop\n    static_configs:\n      - targets: [\"127.0.0.1:8001\", \"127.0.0.1:8002\"]\n  - job_name: node\n    static_configs:\n      - targets: [\"127.0.0.1:9100\"]",
    "method": "Обе копии приложения лежат в одном задании, потому что это одна программа: метка job у них общая, а instance разная. Адрес пишут без http:// и без /metrics, их Prometheus добавит сам. Готовый файл проверяет команда promtool check config.",
    "tests": [
     {
      "check": "y.global.scrape_interval === \"15s\" && y.rule_files.some(f => /(^|\\/)rules\\.ya?ml$/.test(f))",
      "label": "Сбор каждые 15 секунд, подключены правила"
     },
     {
      "check": "(() => { const t = y.scrape_configs.filter(j => j.job_name === \"shop\").flatMap(j => j.static_configs).flatMap(s => s.targets); return t.length === 2 && t.includes(\"127.0.0.1:8001\") && t.includes(\"127.0.0.1:8002\"); })()",
      "label": "Задание shop следит за двумя копиями"
     },
     {
      "check": "(() => { const t = y.scrape_configs.filter(j => j.job_name === \"node\").flatMap(j => j.static_configs).flatMap(s => s.targets); return t.length === 1 && t[0] === \"127.0.0.1:9100\"; })()",
      "label": "Задание node следит за сервером"
     }
    ]
   },
   {
    "q": "Напишите запрос PromQL: какая доля запросов закончилась ошибкой сервера.\n\nЧто нужно написать:\nОдно выражение. Счётчик называется http_requests_total, код ответа лежит в метке status. Окно — 5 минут. Сумма скоростей запросов с кодами 5xx делится на сумму скоростей всех запросов. Других меток и сравнений не добавляйте.",
    "lang": "text",
    "starter": "",
    "solution": "sum(rate(http_requests_total{status=~\"5..\"}[5m])) / sum(rate(http_requests_total[5m]))",
    "method": "Внутри стоит rate: он распознаёт перезапуски каждой копии. Снаружи — sum: он складывает копии, пути и методы. Если убрать обе суммы, Prometheus разделит каждый ряд сам на себя, и вместо доли получатся единицы. Знак =~ означает сравнение с регулярным выражением.",
    "tests": [
     {
      "check": "/\\{status=~[\"'](\\^)?5(\\.\\.|\\\\\\\\?d\\\\\\\\?d|\\.[+*]|\\[0-9\\](\\[0-9\\]|\\{2\\})|\\\\\\\\?d\\{2\\})\\$?[\"'],?\\}/.test(code.replace(/\\s/g, \"\"))",
      "label": "Ошибки выбраны по кодам 5xx"
     },
     {
      "check": "(code.replace(/\\s/g, \"\").match(/sum\\(rate\\(http_requests_total(\\{[^{}]*(\\{2\\}[^{}]*)?\\})?\\[(5m|300s)\\]\\)\\)/g) || []).length === 2",
      "label": "Сначала скорость за 5 минут, потом сумма"
     },
     {
      "check": "/^\\(?sum\\(rate\\(http_requests_total\\{.*\\}\\[(5m|300s)\\]\\)\\)\\/sum\\(rate\\(http_requests_total\\[(5m|300s)\\]\\)\\)\\)?$/.test(code.replace(/\\s/g, \"\"))",
      "label": "Доля: ошибки делятся на все запросы"
     }
    ]
   },
   {
    "q": "Оцените процентиль по гистограмме, как это делает histogram_quantile. Ранг равен q * всего. Найдите первую корзину, где накопленное число не меньше ранга. Ответ: нижняя граница + (верхняя − нижняя) * (ранг − накоплено до корзины) / (число в самой корзине). Нижняя граница первой корзины — 0. Если попали в корзину +Inf, ответ — последняя конечная граница.\n\nВходные данные:\nПервая строка — q (дробное число больше 0 и меньше 1). Вторая — число корзин k (от 2 до 20). Далее k строк: верхняя граница и накопленное число измерений через пробел, по возрастанию. Последняя граница — +Inf.\n\nВыходные данные:\nОдно число с тремя знаками после точки. Если измерений нет — «нет данных».",
    "lang": "python",
    "starter": "",
    "solution": "q = float(input())\nbuckets = []\nfor _ in range(int(input())):\n    bound, count = input().split()\n    buckets.append((float(bound), int(count)))\n\ntotal = buckets[-1][1]\nrank = q * total\nlow, before = 0.0, 0\nif total == 0:\n    print(\"нет данных\")\nelse:\n    for bound, count in buckets:\n        if count >= rank:\n            if bound == float(\"inf\"):\n                answer = low\n            else:\n                answer = low + (bound - low) * (rank - before) / (count - before)\n            print(f\"{answer:.3f}\")\n            break\n        low, before = bound, count",
    "method": "float понимает строку +Inf сам. Гистограмма не помнит точных времён, поэтому считаем, что внутри корзины они распределены равномерно. Чем шире корзина, тем грубее ответ. Последний случай показывает границу возможностей: если больше 5 % ответов дольше самой большой корзины, p95 останется на ней и не покажет настоящую беду.",
    "tests": [
     {
      "input": "0.95\n4\n0.1 50\n0.5 90\n1 100\n+Inf 100",
      "expected": "0.750"
     },
     {
      "input": "0.5\n3\n0.2 0\n0.4 0\n+Inf 0",
      "expected": "нет данных"
     },
     {
      "input": "0.95\n3\n0.1 10\n0.3 80\n+Inf 100",
      "expected": "0.300"
     }
    ]
   },
   {
    "q": "Напишите правило оповещения.\n\nЧто нужно написать:\nФайл правил Prometheus с группой shop и двумя правилами. ShopDown: метрика up задания shop равна 0 в течение 2 минут, метка severity со значением page. SlowAnswers: метрика route:latency:p95 больше 1 в течение 10 минут, метка severity со значением ticket. У каждого правила есть annotations с текстом summary.",
    "lang": "yaml",
    "starter": "",
    "solution": "groups:\n  - name: shop\n    rules:\n      - alert: ShopDown\n        expr: up{job=\"shop\"} == 0\n        for: 2m\n        labels:\n          severity: page\n        annotations:\n          summary: \"Магазин не отвечает: {{ $labels.instance }}\"\n      - alert: SlowAnswers\n        expr: route:latency:p95 > 1\n        for: 10m\n        labels:\n          severity: ticket\n        annotations:\n          summary: \"p95 больше секунды\"",
    "method": "Время for защищает от случайной секундной неудачи. Разные значения severity позволяют Alertmanager будить человека только ради page, а ticket отправлять в очередь задач на утро. Текст с двойными фигурными скобками берут в кавычки, иначе YAML попробует прочитать его как словарь.",
    "tests": [
     {
      "check": "(() => { const r = y.groups.find(g => g.name === \"shop\").rules.find(r => r.alert === \"ShopDown\"), e = r.expr.replace(/\\s/g, \"\"); return /^(up\\{job=[\"']shop[\"']\\}(==0|<1|!=1))$/.test(e) && /^(2m|120s)$/.test(r.for) && r.labels.severity === \"page\"; })()",
      "label": "Правило ShopDown"
     },
     {
      "check": "(() => { const r = y.groups.find(g => g.name === \"shop\").rules.find(r => r.alert === \"SlowAnswers\"), e = r.expr.replace(/\\s/g, \"\"); return /^route:latency:p95>1(\\.0)?$/.test(e) && /^(10m|600s)$/.test(r.for) && r.labels.severity === \"ticket\"; })()",
      "label": "Правило SlowAnswers"
     },
     {
      "check": "y.groups.flatMap(g => g.rules).length === 2 && y.groups.flatMap(g => g.rules).every(r => String((r.annotations || {}).summary || \"\").length > 3)",
      "label": "У каждого правила есть понятный текст"
     }
    ]
   },
   {
    "q": "Проследите состояние оповещения. Правило проверяется раз в минуту. Если условие верно k проверок подряд или дольше, правило срабатывает. Если верно меньше — ждёт. Если неверно — спокойно, и отсчёт начинается заново.\n\nВходные данные:\nПервая строка — порог доли ошибок в процентах (дробное число) и k (целое от 1 до 60) через пробел. Вторая — доли ошибок в процентах по минутам, от 1 до 500 дробных чисел через пробел. Условие верно, когда доля строго больше порога.\n\nВыходные данные:\nПо строке на каждую смену состояния: «минута N: состояние», где состояние — ждёт, тревога или спокойно. Минуты считаются с 1. До первой минуты правило спокойно. Последняя строка — «сообщений: M», где M — сколько раз началась тревога.",
    "lang": "python",
    "starter": "",
    "solution": "threshold, need = input().split()\nthreshold, need = float(threshold), int(need)\nstate, streak, messages = \"спокойно\", 0, 0\nfor minute, value in enumerate(map(float, input().split()), 1):\n    streak = streak + 1 if value > threshold else 0\n    new = \"спокойно\" if streak == 0 else \"ждёт\" if streak < need else \"тревога\"\n    if new != state:\n        print(f\"минута {minute}: {new}\")\n        messages += new == \"тревога\"\n        state = new\nprint(\"сообщений:\", messages)",
    "method": "Всё состояние — длина серии подряд идущих плохих минут. Один хороший замер обнуляет её. Печатаем только смену состояния: иначе человек получал бы одно и то же сообщение каждую минуту.",
    "tests": [
     {
      "input": "5 3\n1 7 8 2 6 9 7 8 1",
      "expected": "минута 2: ждёт\nминута 4: спокойно\nминута 5: ждёт\nминута 7: тревога\nминута 9: спокойно\nсообщений: 1"
     },
     {
      "input": "2.5 1\n2.5 2.6 3 0 9",
      "expected": "минута 2: тревога\nминута 4: спокойно\nминута 5: тревога\nсообщений: 2"
     },
     {
      "input": "5 2\n0 1 5 0",
      "expected": "сообщений: 0"
     }
    ]
   },
   {
    "q": "Посчитайте бюджет ошибок и решите, можно ли выпускать новую версию.\n\nВходные данные:\nОдна строка: цель SLO в процентах (дробное число меньше 100, не больше трёх знаков после точки), число всех запросов за период и число неудачных, целые. Всего запросов хотя бы один.\n\nВыходные данные:\nТри строки. «SLI: X%» — доля удачных запросов с тремя знаками. «бюджет: потрачено Y%» — неудачные запросы в процентах от разрешённого числа ошибок, с одним знаком. Затем решение: «выпускаем», если потрачено меньше 75 %; «осторожно», если от 75 % до 100 % не включая; «чиним», если 100 % и больше.",
    "lang": "python",
    "starter": "",
    "solution": "from fractions import Fraction\n\nslo, total, bad = input().split()\ntotal, bad = int(total), int(bad)\nallowed = total * (100 - Fraction(slo)) / 100\nspent = bad * 100 / allowed\nprint(f\"SLI: {float(Fraction(100 * (total - bad), total)):.3f}%\")\nprint(f\"бюджет: потрачено {float(spent):.1f}%\")\nif spent < 75:\n    print(\"выпускаем\")\nelif spent < 100:\n    print(\"осторожно\")\nelse:\n    print(\"чиним\")",
    "method": "При цели 99.9 % из миллиона запросов разрешена тысяча ошибок. Дроби Fraction нужны для точной границы: обычное выражение 100 - 99.9 даёт 0.09999999999999432, и ровно 100 % бюджета могли бы превратиться в 100.00000001 %. Decimal тоже подошёл бы.",
    "tests": [
     {
      "input": "99.9 1000000 250",
      "expected": "SLI: 99.975%\nбюджет: потрачено 25.0%\nвыпускаем"
     },
     {
      "input": "99.9 10000 10",
      "expected": "SLI: 99.900%\nбюджет: потрачено 100.0%\nчиним"
     },
     {
      "input": "99 2000 15",
      "expected": "SLI: 99.250%\nбюджет: потрачено 75.0%\nосторожно"
     }
    ]
   },
   {
    "q": "Поднимите наблюдение за своей программой.\n\nЧто сделать:\n1. Добавьте в любое своё приложение prometheus-client: счётчик запросов и гистограмму времени. Отдайте их по адресу /metrics.\n2. Напишите prometheus.yml с адресом приложения и проверьте его командой promtool check config.\n3. Запустите Prometheus и Grafana в контейнерах с сетью хоста и откройте порты 9090 и 3000.\n4. Создайте в Grafana три панели: запросы в секунду, доля ошибок, p95.\n5. Добавьте правило на up == 0 и остановите приложение.\n\nРезультат:\nНа доске видны три графика. Через заданное время после остановки правило на странице Alerts в Prometheus переходит из Pending в Firing.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run -d --name prom --network host -v \"$PWD/prometheus.yml:/etc/prometheus/prometheus.yml:ro\" -v \"$PWD/rules.yml:/etc/prometheus/rules.yml:ro\" prom/prometheus\ndocker run -d --name grafana --network host grafana/grafana\ndocker exec prom promtool check config /etc/prometheus/prometheus.yml\ncurl -s \"http://127.0.0.1:9090/api/v1/query?query=up\"",
    "method": "Сеть хоста нужна, чтобы контейнер видел приложение по адресу 127.0.0.1. На Docker Desktop её включают в настройках, либо обращаются к приложению по имени host.docker.internal. На учебной машине этого достаточно, а на сервере порты 9090 и 3000 закрывают фаервол и Nginx с паролем.",
    "check": false
   }
  ],
  "quiz": [
   {
    "q": "Почему время ответа описывают процентилями, а не средним?",
    "o": [
     "Несколько очень долгих ответов искажают среднее",
     "Среднее время невозможно посчитать для дробных чисел",
     "Процентили занимают меньше места на графике",
     "Среднее всегда больше самого долгого ответа"
    ],
    "a": 0,
    "e": "Девять ответов по 100 мс и один за 9 секунд дают среднее около секунды, хотя таких ответов не было."
   },
   {
    "q": "Какая метка опасна для Prometheus?",
    "o": [
     "Номер заказа: у неё будет слишком много значений",
     "Метод запроса: GET и POST слишком похожи",
     "Код ответа: он состоит из цифр, а не из букв",
     "Имя сервера: оно повторяется во всех рядах"
    ],
    "a": 0,
    "e": "Каждое сочетание меток — отдельный временной ряд, и миллион рядов переполнит память."
   },
   {
    "q": "Что показывает корзина le=\"0.3\" гистограммы?",
    "o": [
     "Сколько измерений было ровно 0,3",
     "Сколько измерений было больше 0,3",
     "Среднее всех измерений, округлённое до 0,3",
     "Сколько измерений было не больше 0,3"
    ],
    "a": 3,
    "e": "Корзины накопительные: в каждую входят и все меньшие значения."
   },
   {
    "q": "Зачем нужна функция rate?",
    "o": [
     "Она складывает значения метрики со всех серверов",
     "Она показывает самое большое значение за период",
     "Она превращает растущий счётчик в рост за секунду",
     "Она удаляет устаревшие измерения из хранилища"
    ],
    "a": 2,
    "e": "Само значение счётчика зависит от времени работы программы, а скорость роста можно сравнивать."
   },
   {
    "q": "Почему пишут sum(rate(…)), а не rate от суммы?",
    "o": [
     "Функция sum работает только с целыми числами",
     "В сумме уже не видно, что один счётчик начал с нуля",
     "Порядок не важен, так просто принято записывать",
     "Функция rate умеет работать только с одним рядом"
    ],
    "a": 1,
    "e": "rate распознаёт перезапуск по уменьшению ряда. После сложения это уменьшение исказит результат."
   },
   {
    "q": "База недоступна, а приложение работает. Что должны вернуть проверки?",
    "o": [
     "/live — успех, /ready — ошибку 503",
     "/live — ошибку 503, /ready — успех",
     "Обе проверки должны вернуть ошибку 503",
     "Обе проверки должны вернуть успех 200"
    ],
    "a": 0,
    "e": "Перезапуск приложения не починит базу, но и посетителей присылать пока не стоит."
   },
   {
    "q": "Зачем проверять сайт с другого сервера?",
    "o": [
     "Упавший сервер не сможет сообщить о себе сам",
     "Проверка с того же сервера слишком быстрая",
     "Другой сервер умеет чинить ошибки на первом",
     "Так посетителям быстрее открываются страницы"
    ],
    "a": 0,
    "e": "Если машина отключилась, вместе с ней замолчал и стоящий на ней мониторинг."
   },
   {
    "q": "Что делает ключ for: 5m в правиле оповещения?",
    "o": [
     "Требует, чтобы условие держалось пять минут подряд",
     "Повторяет сообщение о проблеме каждые пять минут",
     "Отключает правило на пять минут после запуска",
     "Проверяет условие только один раз в пять минут"
    ],
    "a": 0,
    "e": "До этого правило находится в состоянии pending. Короткий сбой не разбудит человека."
   },
   {
    "q": "Чем занимается Alertmanager?",
    "o": [
     "Собирает метрики с приложений и хранит их",
     "Рисует графики по запросам на языке PromQL",
     "Перезапускает службы, которые перестали отвечать",
     "Группирует тревоги и рассылает сообщения людям"
    ],
    "a": 3,
    "e": "Prometheus находит проблему по правилу, а доставкой занимается отдельная программа."
   },
   {
    "q": "SLO — 99,9 % удачных запросов. Каков бюджет ошибок на миллион запросов?",
    "o": [
     "1000 неудачных запросов",
     "100 неудачных запросов",
     "10 000 неудачных запросов",
     "Ни одного неудачного запроса"
    ],
    "a": 0,
    "e": "Разрешено 0,1 % ошибок: миллион умножить на 0,001."
   }
  ]
 }
]);
