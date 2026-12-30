addLessons("docker", [
 {
  "id": "dk-10-3",
  "body": "## Когда одного сервера мало\nCompose управляет контейнерами на **одном** компьютере. А если он сломается? Если посетителей стало в десять раз больше? Если обновляться нужно без единой секунды простоя?\n\n**Оркестратор** управляет контейнерами на многих серверах сразу. Вы говорите, **что** хотите («три копии магазина»), а он сам решает, где их запустить, и следит, чтобы их всегда было три:\n- упал контейнер — запустит новый;\n- сломался сервер — перенесёт копии на другие;\n- вышла новая версия — заменит копии по одной;\n- выросла нагрузка — добавит копий.\n\nГруппа серверов под общим управлением называется **кластер**, один сервер в ней — **узел** (node).\n\nГлавные оркестраторы — **Docker Swarm** и **Kubernetes**.\n\n## Docker Swarm\nSwarm уже встроен в Docker, ничего ставить не нужно.\n```bash\ndocker swarm init                 # превратить этот сервер в управляющий узел\ndocker swarm join-token worker    # показать команду для подключения других\ndocker node ls                    # список узлов\n```\nУправляющие узлы (**manager**) принимают решения, рабочие (**worker**) запускают контейнеры. Для надёжности управляющих делают три: решение принимается большинством голосов, и кластер переживёт потерю одного.\n\n### Сервис\n```bash\ndocker service create --name web --replicas 3 -p 80:80 nginx:1.27-alpine\ndocker service ls                 # сервисы и число копий\ndocker service ps web             # на каких узлах работают копии\ndocker service scale web=5        # стало пять\ndocker service logs web\n```\nПорт 80 откроется **на каждом** узле, даже там, где нет копии: Swarm сам передаст запрос дальше.\n\n### Стек: Compose для кластера\nОписывать всё командами неудобно, поэтому Swarm понимает файл Compose:\n```yaml\nservices:\n  web:\n    image: ghcr.io/anna/shop:1.4.2\n    ports: [\"80:8000\"]\n    networks: [app]\n    deploy:\n      replicas: 3\n      update_config:\n        parallelism: 1\n        delay: 10s\n        order: start-first\n        failure_action: rollback\n      restart_policy:\n        condition: on-failure\n      resources:\n        limits: { cpus: \"0.50\", memory: 256M }\n\nnetworks:\n  app:\n    driver: overlay\n```\n```bash\ndocker stack deploy -c compose.yaml shop\ndocker stack services shop\ndocker stack rm shop\n```\n- `parallelism: 1` — обновлять по одной копии;\n- `order: start-first` — сначала запустить новую, потом убрать старую;\n- `failure_action: rollback` — при неудаче вернуть всё как было.\n\nОтличия от Compose: `build` не работает, нужен готовый образ из реестра. `depends_on` не учитывается. Зато `HEALTHCHECK` имеет силу: больную копию Swarm заменит.\n\nОбновить и откатить сервис:\n```bash\ndocker service update --image ghcr.io/anna/shop:1.5.0 shop_web\ndocker service rollback shop_web\n```\n\n### Секреты в Swarm\n```bash\nprintf \"s3cret\" | docker secret create db_password -\n```\nСекрет хранится в зашифрованном виде и появляется файлом `/run/secrets/db_password` только у тех сервисов, которым вы его дали.\n\nSwarm прост, но развивается медленно, и вакансий с ним мало. Он хорош для нескольких серверов и небольшой команды.\n\n## Kubernetes\n**Kubernetes** (сокращённо **k8s**) — стандарт отрасли. Умеет почти всё, но и учить его дольше. Образы те же самые: всё, что вы знаете о Dockerfile, пригодится. Внутри он использует не Docker Engine, а `containerd` — ту же основу, на которой построен Docker.\n\nПопробовать на своём компьютере: включить Kubernetes в настройках Docker Desktop или поставить **kind** либо **minikube**. Управляет кластером команда `kubectl`.\n\n### Основные объекты\n- **Pod** — самая маленькая единица: один контейнер (иногда несколько неразлучных);\n- **Deployment** — следит, чтобы работало нужное число одинаковых Pod, и обновляет их;\n- **Service** — постоянное имя и адрес для группы Pod;\n- **ConfigMap** и **Secret** — настройки и пароли;\n- **Ingress** или более новый **Gateway API** — приём запросов снаружи по адресам сайтов;\n- **PersistentVolumeClaim** — заявка на диск для данных;\n- **Namespace** — папка для объектов: отдельно тест, отдельно работа.\n\n### Deployment\n```yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: shop\n  template:\n    metadata:\n      labels:\n        app: shop\n    spec:\n      containers:\n        - name: shop\n          image: ghcr.io/anna/shop:1.4.2\n          ports:\n            - containerPort: 8000\n```\nЧитается так: держи три Pod по этому шаблону. `labels` — метки на Pod, а `selector` говорит, какие Pod считать своими. Метки в двух местах **должны совпадать**.\n\n### Service\n```yaml\napiVersion: v1\nkind: Service\nmetadata:\n  name: shop\nspec:\n  selector:\n    app: shop\n  ports:\n    - port: 80\n      targetPort: 8000\n```\nТеперь внутри кластера программа доступна по адресу `http://shop`. Запросы распределяются между тремя Pod.\n\nНесколько объектов можно хранить в одном файле, разделяя их строкой `---`.\n\n### Команды kubectl\n```bash\nkubectl apply -f shop.yaml          # создать или обновить по файлу\nkubectl get pods                    # список Pod\nkubectl get pods -w                 # следить за изменениями\nkubectl describe pod ИМЯ            # подробности и события\nkubectl logs -f deployment/shop     # журнал\nkubectl exec -it ИМЯ -- sh          # войти внутрь\nkubectl port-forward service/shop 8080:80   # открыть у себя на компьютере\nkubectl scale deployment shop --replicas=5\nkubectl set image deployment/shop shop=ghcr.io/anna/shop:1.5.0\nkubectl rollout status deployment/shop      # как идёт обновление\nkubectl rollout undo deployment/shop        # откат\nkubectl delete -f shop.yaml\n```\n\n### Настройки и секреты\n```yaml\n          env:\n            - name: LOG_LEVEL\n              value: info\n            - name: DB_PASSWORD\n              valueFrom:\n                secretKeyRef:\n                  name: shop-secrets\n                  key: db-password\n```\n```bash\nkubectl create secret generic shop-secrets --from-literal=db-password=s3cret\n```\nПо умолчанию секреты Kubernetes лишь закодированы, а не зашифрованы. Не храните их файлы в Git.\n\n### Пробы и ресурсы\nВместо `HEALTHCHECK` Kubernetes использует свои проверки. Инструкцию из Dockerfile он не читает:\n```yaml\n          readinessProbe:\n            httpGet: { path: /health, port: 8000 }\n            periodSeconds: 5\n          livenessProbe:\n            httpGet: { path: /health, port: 8000 }\n            initialDelaySeconds: 15\n          resources:\n            requests: { cpu: 100m, memory: 128Mi }\n            limits: { memory: 256Mi }\n```\n- **readiness** — готов ли Pod принимать запросы. Если нет, ему их не посылают;\n- **liveness** — жив ли он. Если нет, контейнер перезапустят;\n- **requests** — сколько ресурсов гарантировать, по ним выбирается узел;\n- **limits** — предел. `100m` — это одна десятая ядра.\n\n### Частые состояния Pod\n- `ImagePullBackOff` — не удалось скачать образ: опечатка в имени или нет доступа;\n- `CrashLoopBackOff` — программа падает по кругу. Смотрите `kubectl logs --previous ИМЯ`;\n- `Pending` — нет узла с нужными ресурсами. Смотрите `kubectl describe pod`.\n\n**Helm** — менеджер пакетов для Kubernetes: ставит готовые наборы объектов одной командой.\n\n## Что выбрать\n- один сервер, небольшой проект — **Compose**. Не усложняйте;\n- два-пять серверов, маленькая команда — **Swarm**;\n- крупный проект, облако, карьера DevOps — **Kubernetes**, лучше управляемый провайдером;\n- нужен просто работающий контейнер без серверов — облачные сервисы вроде Google Cloud Run или AWS Fargate.\n\n## Итоги\n- Оркестратор поддерживает нужное состояние сам: копии, обновления, замена упавших.\n- Swarm: `docker stack deploy -c compose.yaml имя`.\n- Kubernetes: Deployment держит копии, Service даёт им общий адрес.\n- Метки `selector` и `labels` должны совпадать.",
  "tasks": [
   {
    "q": "Запустите сервис в Swarm.\n\nЧто нужно написать:\nДве команды: превратить сервер в управляющий узел; создать сервис web из образа nginx:1.27-alpine с тремя копиями и портом 80 на 80.",
    "lang": "bash",
    "starter": "",
    "solution": "docker swarm init\ndocker service create --name web --replicas 3 -p 80:80 nginx:1.27-alpine",
    "method": "Swarm распределит копии по узлам и будет поддерживать число три. На одном сервере все три запустятся на нём.",
    "tests": [
     {
      "check": "cmd(\"docker swarm init\")",
      "label": "Включён режим Swarm"
     },
     {
      "check": "cmd(\"docker service create\", c => c.is(\"name\", \"web\") && c.is(\"replicas\", 3) && c.pos[0] === \"nginx:1.27-alpine\")",
      "label": "Сервис web с тремя копиями"
     },
     {
      "check": "cmd(\"docker service create\", c => c.port(80, 80) || /published=80,target=80|target=80,published=80/.test(c.v(\"publish\") || \"\"))",
      "label": "Открыт порт 80"
     }
    ]
   },
   {
    "q": "Опишите стек с безопасным обновлением.\n\nЧто нужно написать:\nФайл Compose для Swarm: сервис web, образ shop:1.0, три копии; обновление по одной копии, сначала запускать новую (start-first), при неудаче откатываться.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  web:\n    image: shop:1.0\n    deploy:\n      replicas: 3\n      update_config:\n        parallelism: 1\n        order: start-first\n        failure_action: rollback",
    "method": "С start-first во время обновления всегда работает не меньше трёх копий, и посетители ничего не замечают.",
    "tests": [
     {
      "check": "svc(\"web\").image === \"shop:1.0\" && svc(\"web\").deploy.replicas === 3",
      "label": "Сервис web с тремя копиями"
     },
     {
      "check": "(svc(\"web\").deploy.update_config || {}).parallelism === 1 && svc(\"web\").deploy.update_config.order === \"start-first\"",
      "label": "Обновление по одной копии, новая запускается первой"
     },
     {
      "check": "(svc(\"web\").deploy.update_config || {}).failure_action === \"rollback\"",
      "label": "При неудаче выполняется откат"
     }
    ]
   },
   {
    "q": "Разверните стек, обновите и откатите сервис.\n\nЧто нужно написать:\nТри команды: развернуть стек shop из файла compose.yaml; обновить образ сервиса shop_web до shop:2.0; откатить сервис shop_web.",
    "lang": "bash",
    "starter": "",
    "solution": "docker stack deploy -c compose.yaml shop\ndocker service update --image shop:2.0 shop_web\ndocker service rollback shop_web",
    "method": "Имя сервиса в стеке складывается из имени стека и имени в файле: shop_web.",
    "tests": [
     {
      "check": "cmd(\"docker stack deploy\", c => /^(\\.\\/)?compose\\.yaml$/.test(c.v(\"compose-file\")) && c.pos[0] === \"shop\")",
      "label": "Стек развёрнут из файла"
     },
     {
      "check": "cmd(\"docker service update\", c => c.is(\"image\", \"shop:2.0\") && c.pos[0] === \"shop_web\")",
      "label": "Образ сервиса обновлён"
     },
     {
      "check": "cmd(\"docker service rollback\", c => c.pos[0] === \"shop_web\") || cmd(\"docker service update\", c => c.on(\"rollback\") && c.pos[0] === \"shop_web\")",
      "label": "Сервис возвращён к прежней версии"
     }
    ]
   },
   {
    "q": "Опишите программу для Kubernetes.\n\nЧто нужно написать:\nDeployment с именем shop: три копии, образ ghcr.io/anna/shop:1.4.2, порт контейнера 8000, метка app: shop в селекторе и в шаблоне.",
    "lang": "yaml",
    "starter": "",
    "solution": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: shop\n  template:\n    metadata:\n      labels:\n        app: shop\n    spec:\n      containers:\n        - name: shop\n          image: ghcr.io/anna/shop:1.4.2\n          ports:\n            - containerPort: 8000",
    "method": "Селектор ищет Pod по меткам. Если метки в шаблоне другие, Kubernetes откажется создавать Deployment.",
    "tests": [
     {
      "check": "kind(\"Deployment\", \"shop\").apiVersion === \"apps/v1\" && kind(\"Deployment\", \"shop\").spec.replicas === 3",
      "label": "Это Deployment shop с тремя копиями"
     },
     {
      "check": "kind(\"Deployment\", \"shop\").spec.selector.matchLabels.app === \"shop\" && kind(\"Deployment\", \"shop\").spec.template.metadata.labels.app === \"shop\"",
      "label": "Метки селектора и шаблона совпадают"
     },
     {
      "check": "kind(\"Deployment\", \"shop\").spec.template.spec.containers.some(c => !!c.name && c.image === \"ghcr.io/anna/shop:1.4.2\" && (c.ports || []).some(p => p.containerPort === 8000))",
      "label": "Указаны образ и порт контейнера"
     }
    ]
   },
   {
    "q": "Дайте программе постоянный адрес в кластере.\n\nЧто нужно написать:\nService с именем shop: выбирает Pod с меткой app: shop, принимает на порту 80 и передаёт на порт 8000.",
    "lang": "yaml",
    "starter": "",
    "solution": "apiVersion: v1\nkind: Service\nmetadata:\n  name: shop\nspec:\n  selector:\n    app: shop\n  ports:\n    - port: 80\n      targetPort: 8000",
    "method": "port — порт самого Service, targetPort — порт контейнера. Внутри кластера программа доступна по адресу http://shop.",
    "tests": [
     {
      "check": "kind(\"Service\", \"shop\").apiVersion === \"v1\"",
      "label": "Это Service с именем shop"
     },
     {
      "check": "kind(\"Service\", \"shop\").spec.selector.app === \"shop\"",
      "label": "Выбираются Pod с меткой app: shop"
     },
     {
      "check": "kind(\"Service\", \"shop\").spec.ports.some(p => p.port === 80 && p.targetPort === 8000)",
      "label": "Порт 80 ведёт на 8000"
     }
    ]
   },
   {
    "q": "Управляйте программой в Kubernetes.\n\nЧто нужно написать:\nТри команды kubectl: применить файл shop.yaml; увеличить Deployment shop до 5 копий; откатить последнее обновление Deployment shop.",
    "lang": "bash",
    "starter": "",
    "solution": "kubectl apply -f shop.yaml\nkubectl scale deployment shop --replicas=5\nkubectl rollout undo deployment/shop",
    "method": "Имя объекта пишут двумя способами: deployment shop или deployment/shop. Число копий лучше потом исправить и в файле, иначе apply вернёт прежнее.",
    "tests": [
     {
      "check": "cmd(\"kubectl\", c => c.pos[0] === \"apply\" && /^(\\.\\/)?shop\\.yaml$/.test(c.v(\"filename\")))",
      "label": "Файл применён"
     },
     {
      "check": "cmd(\"kubectl\", c => c.pos[0] === \"scale\" && /^deploy(ment)?(\\.apps)?[ /]shop$/.test(c.pos.slice(1).join(\" \")) && c.is(\"replicas\", 5))",
      "label": "Число копий увеличено до 5"
     },
     {
      "check": "cmd(\"kubectl\", c => c.pos.slice(0, 2).join(\" \") === \"rollout undo\" && /^deploy(ment)?(\\.apps)?[ /]shop$/.test(c.pos.slice(2).join(\" \")))",
      "label": "Обновление откатывается"
     }
    ]
   },
   {
    "q": "Добавьте контейнеру проверки и пределы.\n\nЧто нужно написать:\nДопишите Deployment: readinessProbe — запрос HTTP на путь /health и порт 8000; запрошенные ресурсы cpu 100m и memory 128Mi; предел памяти 256Mi.",
    "lang": "yaml",
    "starter": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\nspec:\n  replicas: 2\n  selector:\n    matchLabels: { app: shop }\n  template:\n    metadata:\n      labels: { app: shop }\n    spec:\n      containers:\n        - name: shop\n          image: shop:1.0",
    "solution": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\nspec:\n  replicas: 2\n  selector:\n    matchLabels: { app: shop }\n  template:\n    metadata:\n      labels: { app: shop }\n    spec:\n      containers:\n        - name: shop\n          image: shop:1.0\n          readinessProbe:\n            httpGet:\n              path: /health\n              port: 8000\n          resources:\n            requests:\n              cpu: 100m\n              memory: 128Mi\n            limits:\n              memory: 256Mi",
    "method": "Пока readiness не пройдена, Pod не получает запросов. Поэтому при обновлении посетители не попадут на неготовую копию.",
    "tests": [
     {
      "check": "kind(\"Deployment\", \"shop\").spec.template.spec.containers[0].readinessProbe.httpGet.path === \"/health\" && kind(\"Deployment\", \"shop\").spec.template.spec.containers[0].readinessProbe.httpGet.port === 8000",
      "label": "Проверка готовности обращается к /health на порту 8000"
     },
     {
      "check": "(() => { const r = kind(\"Deployment\", \"shop\").spec.template.spec.containers[0].resources.requests; return [\"100m\", \"0.1\"].includes(String(r.cpu)) && r.memory === \"128Mi\"; })()",
      "label": "Запрошены 100m процессора и 128Mi памяти"
     },
     {
      "check": "kind(\"Deployment\", \"shop\").spec.template.spec.containers[0].resources.limits.memory === \"256Mi\"",
      "label": "Задан предел памяти 256Mi"
     }
    ]
   },
   {
    "q": "Pod находится в состоянии ImagePullBackOff.\n\nЧто нужно написать:\nОдну букву с наиболее вероятной причиной:\nА — программа падает сразу после старта\nБ — неверное имя образа или нет доступа к реестру\nВ — не хватает памяти на узлах\nГ — не пройдена проверка readiness",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "ImagePull означает скачивание образа. Подробности показывает kubectl describe pod. Падающая программа дала бы CrashLoopBackOff, нехватка ресурсов — Pending.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"а\", \"в\")",
      "label": "Это не падение программы и не нехватка памяти"
     },
     {
      "check": "ans(\"б\")",
      "label": "Причина названа верно"
     }
    ]
   },
   {
    "q": "Посмотрите, как Swarm восстанавливает упавшие копии.\n\nЧто сделать:\n1. Выполните docker swarm init.\n2. Создайте сервис web с тремя копиями nginx и портом 8080 на 80.\n3. Удалите один из контейнеров: docker rm -f ИМЯ.\n4. Через несколько секунд выполните docker service ps web.\n5. Уберите всё: docker service rm web, docker swarm leave --force.\n\nРезультат:\nВместо удалённого контейнера появился новый, копий снова три.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker swarm init\ndocker service create --name web --replicas 3 -p 8080:80 nginx:1.27-alpine\ndocker ps\ndocker rm -f ИМЯ_ОДНОГО_КОНТЕЙНЕРА\ndocker service ps web\ndocker service rm web\ndocker swarm leave --force",
    "method": "В этом суть оркестрации: вы задали число три, а система сама возвращает его после любого сбоя."
   },
   {
    "q": "Запустите программу в своём Kubernetes.\n\nЧто сделать:\n1. Включите Kubernetes в Docker Desktop или установите kind.\n2. Создайте файл с Deployment (образ nginx:1.27-alpine, порт 80, две копии) и Service.\n3. Примените его и дождитесь состояния Running: kubectl get pods -w.\n4. Откройте доступ: kubectl port-forward service/ИМЯ 8080:80.\n5. Удалите один Pod и посмотрите, что произойдёт.\n\nРезультат:\nСтраница nginx открывается на localhost:8080, а вместо удалённого Pod появляется новый.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "kubectl apply -f web.yaml\nkubectl get pods -w\nkubectl port-forward service/web 8080:80\nkubectl delete pod ИМЯ\nkubectl get pods\nkubectl delete -f web.yaml",
    "method": "Для первой пробы достаточно Deployment и Service. Ingress и Gateway понадобятся, когда появятся настоящие адреса сайтов."
   }
  ],
  "quiz": [
   {
    "q": "Что делает оркестратор?",
    "o": [
     "Собирает образы",
     "Рисует графики",
     "Поддерживает нужное число копий программ на группе серверов",
     "Хранит исходный код"
    ],
    "a": 2,
    "e": "Вы описываете желаемое состояние, а он его поддерживает."
   },
   {
    "q": "Почему управляющих узлов Swarm делают три, а не два?",
    "o": [
     "Решения принимаются большинством, и потеря одного не страшна",
     "Так дешевле",
     "Docker не умеет считать до двух",
     "Третий нужен для базы"
    ],
    "a": 0,
    "e": "При двух узлах потеря одного лишает кластер большинства."
   },
   {
    "q": "Чего не умеет docker stack deploy, в отличие от Compose?",
    "o": [
     "Запускать несколько сервисов",
     "Собирать образы через build",
     "Читать YAML",
     "Открывать порты"
    ],
    "a": 1,
    "e": "Нужны готовые образы из реестра."
   },
   {
    "q": "Что такое Pod?",
    "o": [
     "Сервер кластера",
     "Образ",
     "Самая маленькая единица Kubernetes с одним или несколькими контейнерами",
     "Файл настроек"
    ],
    "a": 2,
    "e": "Pod создаёт и заменяет Deployment."
   },
   {
    "q": "За что отвечает Deployment?",
    "o": [
     "За постоянный адрес",
     "За хранение паролей",
     "За нужное число копий и их обновление",
     "За сборку образа"
    ],
    "a": 2,
    "e": "Адрес даёт Service, пароли хранит Secret."
   },
   {
    "q": "Зачем нужен Service?",
    "o": [
     "Запускает команды по расписанию",
     "Удаляет старые образы",
     "Даёт постоянное имя группе Pod и распределяет запросы",
     "Хранит данные"
    ],
    "a": 2,
    "e": "Адреса Pod меняются, имя Service постоянно."
   },
   {
    "q": "Чем readiness отличается от liveness?",
    "o": [
     "Ничем",
     "readiness решает, посылать ли запросы, liveness — перезапускать ли",
     "readiness удаляет Pod",
     "liveness проверяет только диск"
    ],
    "a": 1,
    "e": "Неготовый Pod не перезапускают, ему просто не дают запросов."
   },
   {
    "q": "Pod в состоянии CrashLoopBackOff. С чего начать?",
    "o": [
     "Удалить кластер",
     "kubectl logs --previous",
     "Увеличить число копий",
     "docker login"
    ],
    "a": 1,
    "e": "Программа падает по кругу, причина в журнале прошлого запуска."
   },
   {
    "q": "Что означает 100m процессора?",
    "o": [
     "Сто ядер",
     "Сто мегабайт",
     "Сто минут",
     "Одну десятую ядра"
    ],
    "a": 3,
    "e": "Буква m — тысячная доля, 1000m — одно ядро."
   },
   {
    "q": "Проект из трёх контейнеров на одном сервере. Что разумно выбрать?",
    "o": [
     "Kubernetes из десяти узлов",
     "Docker Compose",
     "Swarm из пяти узлов",
     "Ничего из этого"
    ],
    "a": 1,
    "e": "Не усложняйте без необходимости."
   }
  ]
 },
 {
  "id": "dk-10-4",
  "body": "## Контейнер — это обычный процесс\nСамое важное открытие этого урока: в ядре Linux **нет** такой вещи, как «контейнер». Есть обычный процесс, которому показали урезанную картину мира. Проверьте сами:\n```bash\ndocker run -d --name web nginx:1.27-alpine\nps aux | grep nginx          # на самом компьютере с Linux\n# root  29889 ... nginx: master process\n```\nПроцесс nginx виден прямо на компьютере! Просто внутри контейнера он считает, что его номер 1 и вокруг никого.\n\nЭту иллюзию создают три механизма ядра:\n- **пространства имён** — что процесс **видит**;\n- **cgroups** — сколько он может **потратить**;\n- **слоистая файловая система** — какие у него **файлы**.\n\n## Пространства имён (namespaces)\nКаждое пространство прячет от процесса часть системы:\n- `pid` — свои номера процессов, поэтому главный получает номер 1;\n- `net` — свои сетевые карты, адреса и порты;\n- `mnt` — своё дерево файлов;\n- `uts` — своё имя компьютера;\n- `ipc` — свои каналы обмена между программами;\n- `user` — свои номера пользователей (в обычном режиме не используется);\n- `cgroup` — своё дерево ограничений.\n\nФлаги Docker, которые вы знаете, управляют именно ими:\n```text\n--network host             не создавать отдельное net\n--network container:web    войти в net другого контейнера\n--pid host                 видеть все процессы компьютера\n--hostname api             имя в своём uts\n```\nА `docker exec` — это «запусти новый процесс и помести его в те же пространства».\n\nПопробовать без Docker можно командой `unshare`:\n```bash\nsudo unshare --pid --fork --mount-proc sh\nps aux        # видно только sh и ps\n```\nВы только что создали половину контейнера.\n\n## cgroups\n**Control groups** считают и ограничивают ресурсы. Флаг `--memory 100m` превращается в обычный файл с числом:\n```bash\ndocker run --rm --memory 100m alpine:3.20 cat /sys/fs/cgroup/memory.max\n# 104857600\n```\nЭто 100 × 1024 × 1024 байт. Команда `docker stats` просто читает соседние файлы этой папки. Так выглядит вторая версия, cgroups v2, во всех современных системах.\n\n## OverlayFS: как складываются слои\nВы помните, что образ — стопка слоёв. Складывает их файловая система **OverlayFS**. У неё четыре части:\n- **lower** — нижние слои образа, только для чтения;\n- **upper** — записываемый слой контейнера;\n- **merged** — общая картина, которую видит программа;\n- **work** — служебная папка.\n\nКак это работает:\n- **чтение** — файл ищут сверху вниз и берут первый найденный;\n- **запись** — при первом изменении файл **копируется** из нижнего слоя в верхний. Это называется **copy-on-write**;\n- **удаление** — в верхнем слое ставится особая пометка (**whiteout**), а файл внизу остаётся.\n\nТеперь понятны сразу несколько правил:\n- удаление в отдельном `RUN` не уменьшает образ;\n- запуск контейнера мгновенный: слои не копируются;\n- базу держат в томе: том не проходит через OverlayFS, и нет лишнего копирования больших файлов.\n\n## Из чего состоит образ\nОбраз — набор файлов, устроенных по открытому стандарту **OCI** (Open Container Initiative):\n- **слои** — архивы tar со сжатием;\n- **конфигурация** — JSON с командой, переменными, пользователем;\n- **манифест** — JSON со списком слоёв и их отпечатками;\n- **индекс** — список манифестов для разных процессоров.\n\nКаждая часть названа своим отпечатком `sha256`. Поэтому подменить слой незаметно нельзя: отпечаток не совпадёт. Посмотреть своими глазами:\n```bash\ndocker buildx imagetools inspect --raw nginx:1.27-alpine\ndocker save alpine:3.20 | tar -t\n# blobs/sha256/...\n# index.json\n# manifest.json\n```\nБлагодаря стандарту образ, собранный Docker, запустится в Kubernetes, Podman и любом облаке.\n\n## Кто что делает: цепочка программ\nЧто происходит после `docker run`? Работает целая цепочка:\n```text\ndocker (CLI)  →  dockerd  →  containerd  →  containerd-shim  →  runc  →  ваша программа\n```\n- **docker** — отправляет запрос;\n- **dockerd** — сети, тома, API, сборка;\n- **containerd** — хранит образы и следит за контейнерами;\n- **runc** — создаёт пространства имён и cgroups, запускает процесс и **сразу завершается**;\n- **containerd-shim** — остаётся рядом с программой, держит её вывод и код завершения.\n\nБлагодаря `shim` можно обновить dockerd, не останавливая контейнеры: включите в `daemon.json` настройку `\"live-restore\": true`.\n\n`runc` можно заменить. **gVisor** добавляет прослойку между программой и ядром, **Kata Containers** запускает каждый контейнер в маленькой виртуальной машине. Их берут, когда выполняют чужой код.\n\n## Docker API\nCLI общается с демоном по обычному HTTP, только через файл-сокет. То же самое может сделать `curl`:\n```bash\ncurl --unix-socket /var/run/docker.sock http://localhost/version\ncurl --unix-socket /var/run/docker.sock http://localhost/containers/json\n```\nНа этом построены все графические оболочки. Для языков есть готовые библиотеки, например `docker` для Python:\n```python\nimport docker\n\nclient = docker.from_env()\nfor c in client.containers.list():\n    print(c.name, c.status)\n```\nТеперь ясно, почему доступ к этому файлу равен правам администратора: через него можно всё.\n\n## Где что лежит на диске\nНа Linux данные Docker хранятся в `/var/lib/docker`:\n- `volumes/` — именованные тома;\n- `containers/` — настройки и журналы контейнеров;\n- `buildkit/` — кеш сборки.\n\nСлои образов лежат рядом: в новых установках ими управляет containerd (обычно `/var/lib/containerd`), в старых — папка `overlay2` внутри `/var/lib/docker`.\n\nНичего не меняйте там руками, только смотрите. Удаляют командами Docker.\n\n## Другие инструменты\nDocker не единственный. Стандарт OCI общий, поэтому образы подходят всем:\n- **Podman** — почти те же команды, но без постоянного демона и сразу без root;\n- **Buildah** — только сборка образов;\n- **nerdctl** — команды в стиле Docker прямо для containerd;\n- **CRI-O** — среда запуска для Kubernetes.\n\nМногие команды совпадают настолько, что пишут `alias docker=podman`.\n\n## Итоги\n- Контейнер — процесс с отдельными пространствами имён, пределами cgroups и слоистой файловой системой.\n- Copy-on-write объясняет быстрый запуск, размер слоёв и пользу томов.\n- Цепочка: CLI → dockerd → containerd → runc.\n- Образы устроены по открытому стандарту OCI и работают не только в Docker.",
  "tasks": [
   {
    "q": "Соотнесите флаги Docker с механизмами ядра:\n1) --memory 256m\n2) --network none\n3) --read-only\n\nЧто нужно написать:\nТри слова через пробел по порядку. Используйте слова: cgroups, namespaces, файлы.",
    "lang": "text",
    "starter": "",
    "solution": "cgroups namespaces файлы",
    "method": "Предел памяти — это cgroups, отдельная сеть — пространство имён net, запрет записи относится к файловой системе.",
    "tests": [
     {
      "check": "code.trim().split(/[\\s,]+/).length === 3",
      "label": "Использованы три слова"
     },
     {
      "check": "/^cgroups?\\b/i.test(code.trim())",
      "label": "Память ограничивает cgroups"
     },
     {
      "check": "ans(/^cgroups?,? namespaces?,? файлы$/)",
      "label": "Все три ответа верны"
     }
    ]
   },
   {
    "q": "Узнайте предел памяти изнутри контейнера.\n\nЧто нужно написать:\nКоманду: одноразовый контейнер alpine:3.20 с пределом памяти 64m, который печатает файл /sys/fs/cgroup/memory.max.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm --memory 64m alpine:3.20 cat /sys/fs/cgroup/memory.max",
    "method": "Напечатается 67108864, то есть 64 × 1024 × 1024. Флаг --memory лишь записывает число в этот файл.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\") && c.pos[0] === \"alpine:3.20\")",
      "label": "Контейнер одноразовый, образ alpine:3.20"
     },
     {
      "check": "cmd(\"docker run\", c => /^64(m|mb)$/i.test(c.v(\"memory\")))",
      "label": "Предел памяти 64 МБ"
     },
     {
      "check": "cmd(\"docker run\", c => c.args === \"cat /sys/fs/cgroup/memory.max\")",
      "label": "Читается файл cgroup"
     }
    ]
   },
   {
    "q": "Контейнер запущен с --memory 256m.\n\nЧто нужно написать:\nЧисло байтов, которое будет записано в memory.max.",
    "lang": "text",
    "starter": "",
    "solution": "268435456",
    "method": "256 × 1024 × 1024 = 268435456. Docker считает мегабайты по 1024, а не по 1000.",
    "tests": [
     {
      "check": "/^\\d[\\d\\s]*$/.test(code.trim())",
      "label": "Ответ — целое число"
     },
     {
      "check": "Number(code.replace(/\\s/g, \"\")) !== 256000000",
      "label": "Использован множитель 1024, а не 1000"
     },
     {
      "check": "Number(code.replace(/\\s/g, \"\")) === 268435456",
      "label": "Число верное"
     }
    ]
   },
   {
    "q": "Расставьте программы в порядке запуска контейнера: runc, dockerd, containerd, docker\n\nЧто нужно написать:\nЧетыре названия через пробел: от команды в терминале до программы, которая создаёт процесс.",
    "lang": "text",
    "starter": "runc dockerd containerd docker",
    "solution": "docker dockerd containerd runc",
    "method": "CLI отправляет запрос демону, демон передаёт его containerd, а runc создаёт пространства имён и запускает процесс.",
    "tests": [
     {
      "check": "(code.toLowerCase().match(/[a-z]+/g) || []).sort().join() === \"containerd,docker,dockerd,runc\"",
      "label": "Перечислены все четыре программы"
     },
     {
      "check": "/^docker\\b/.test(code.trim().toLowerCase())",
      "label": "Первой идёт команда docker"
     },
     {
      "check": "(code.toLowerCase().match(/[a-z]+/g) || []).join() === \"docker,dockerd,containerd,runc\"",
      "label": "Порядок полностью верный"
     }
    ]
   },
   {
    "q": "Запросите список контейнеров напрямую через Docker API.\n\nЧто нужно написать:\nКоманду curl, которая через сокет /var/run/docker.sock обращается по адресу http://localhost/containers/json.",
    "lang": "bash",
    "starter": "",
    "solution": "curl --unix-socket /var/run/docker.sock http://localhost/containers/json",
    "method": "То же самое делает docker ps, только печатает ответ в виде таблицы. Имя localhost здесь условное, соединение идёт через сокет.",
    "tests": [
     {
      "check": "cmds.length === 1 && cmds[0].name === \"curl\"",
      "label": "Используется curl"
     },
     {
      "check": "has(/--unix-socket[ =]\\/var\\/run\\/docker\\.sock/)",
      "label": "Соединение идёт через сокет Docker"
     },
     {
      "check": "has(/https?:\\/\\/[\\w.]+(\\/v[\\d.]+)?\\/containers\\/json/)",
      "label": "Запрошен список контейнеров"
     }
    ]
   },
   {
    "q": "Программа в контейнере дописала одну строку в файл на 500 МБ, который был в образе.\n\nЧто нужно написать:\nПримерно сколько мегабайт займёт записываемый слой контейнера (целое число).",
    "lang": "text",
    "starter": "",
    "solution": "500",
    "method": "При первой записи OverlayFS копирует весь файл в верхний слой, даже ради одного символа. Поэтому большие изменяемые файлы держат в томах.",
    "tests": [
     {
      "check": "/^\\d+(\\s*(мб|mb|мегабайт))?$/i.test(code.trim())",
      "label": "Ответ — число"
     },
     {
      "check": "parseInt(code, 10) > 1",
      "label": "Учтено копирование файла целиком"
     },
     {
      "check": "parseInt(code, 10) >= 500 && parseInt(code, 10) <= 501",
      "label": "Размер определён верно"
     }
    ]
   },
   {
    "q": "Разрешите обновлять Docker без остановки контейнеров.\n\nЧто нужно написать:\nСодержимое daemon.json с настройкой live-restore, равной true.",
    "lang": "text",
    "starter": "",
    "solution": "{\n  \"live-restore\": true\n}",
    "method": "Контейнеры держит программа containerd-shim, поэтому перезапуск dockerd им не мешает. В режиме Swarm эта настройка не работает.",
    "tests": [
     {
      "check": "typeof JSON.parse(code) === \"object\"",
      "label": "Файл является правильным JSON"
     },
     {
      "check": "\"live-restore\" in JSON.parse(code)",
      "label": "Указан ключ live-restore"
     },
     {
      "check": "JSON.parse(code)[\"live-restore\"] === true",
      "label": "Значение — true без кавычек"
     }
    ]
   },
   {
    "q": "Подключите инструменты отладки к процессам и сети контейнера api.\n\nЧто нужно написать:\nКоманду docker run: одноразовый интерактивный контейнер alpine:3.20 с оболочкой sh, который использует пространства pid и сети контейнера api.",
    "lang": "bash",
    "starter": "",
    "solution": "docker run --rm -it --pid container:api --network container:api alpine:3.20 sh",
    "method": "Флаги помещают новый процесс в уже существующие пространства имён. Команда ps покажет процессы api, а localhost станет общим.",
    "tests": [
     {
      "check": "cmd(\"docker run\", c => c.is(\"pid\", \"container:api\"))",
      "label": "Используются процессы контейнера api"
     },
     {
      "check": "cmd(\"docker run\", c => c.is(\"network\", \"container:api\"))",
      "label": "Используется сеть контейнера api"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\", \"interactive\", \"tty\") && c.pos[0] === \"alpine:3.20\" && /^(\\/bin\\/)?sh$/.test(c.args))",
      "label": "Открывается одноразовая оболочка"
     }
    ]
   },
   {
    "q": "Загляните внутрь образа.\n\nЧто сделать:\n1. Сохраните образ: docker save alpine:3.20 -o alpine.tar.\n2. Распакуйте: mkdir img, затем tar -xf alpine.tar -C img.\n3. Откройте img/manifest.json и найдите Config и Layers.\n4. Посмотрите файл конфигурации и найдите в нём Cmd и Env.\n5. Выведите список файлов слоя командой tar -tf.\n\nРезультат:\nВы видите, что образ — это JSON-файлы и архивы, и находите в слое обычные папки bin, etc, usr.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker save alpine:3.20 -o alpine.tar\nmkdir img\ntar -xf alpine.tar -C img\ncat img/manifest.json\ntar -tf img/blobs/sha256/ОТПЕЧАТОК_СЛОЯ | head",
    "method": "Имена файлов в blobs — это отпечатки содержимого. Измените один байт, и имя перестанет совпадать."
   },
   {
    "q": "Найдите процесс контейнера на своём компьютере (Linux или WSL).\n\nЧто сделать:\n1. Запустите docker run -d --name proc alpine:3.20 sleep 1234.\n2. Узнайте номер: docker inspect -f \"{{.State.Pid}}\" proc.\n3. Выполните ps -p НОМЕР -o pid,args на компьютере.\n4. Выполните docker exec proc ps и сравните номера.\n5. Удалите контейнер.\n\nРезультат:\nОдин и тот же процесс имеет большой номер на компьютере и номер 1 в контейнере.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name proc alpine:3.20 sleep 1234\ndocker inspect -f \"{{.State.Pid}}\" proc\nps -p НОМЕР -o pid,args\ndocker exec proc ps\ndocker rm -f proc",
    "method": "В Docker Desktop процесс живёт внутри виртуальной машины, поэтому на самом Mac или Windows вы его не увидите."
   }
  ],
  "quiz": [
   {
    "q": "Что такое контейнер с точки зрения ядра Linux?",
    "o": [
     "Виртуальная машина",
     "Обычный процесс с ограниченным обзором и ресурсами",
     "Файл образа",
     "Отдельное ядро"
    ],
    "a": 1,
    "e": "Отдельного понятия «контейнер» в ядре нет."
   },
   {
    "q": "Что делают пространства имён?",
    "o": [
     "Определяют, сколько памяти он тратит",
     "Определяют, что процесс видит",
     "Сжимают образ",
     "Дают имена образам"
    ],
    "a": 1,
    "e": "За расход ресурсов отвечают cgroups."
   },
   {
    "q": "Что такое copy-on-write?",
    "o": [
     "Файл копируется при каждом чтении",
     "Файл копируется в верхний слой при первом изменении",
     "Запись запрещена",
     "Резервная копия тома"
    ],
    "a": 1,
    "e": "Поэтому контейнер запускается мгновенно."
   },
   {
    "q": "Что остаётся в нижнем слое при удалении файла?",
    "o": [
     "Сам файл, сверху ставится пометка об удалении",
     "Ничего",
     "Пустая папка",
     "Копия в томе"
    ],
    "a": 0,
    "e": "Из-за этого удаление в отдельном RUN не уменьшает образ."
   },
   {
    "q": "Чем занимается runc?",
    "o": [
     "Скачивает образы",
     "Хранит журналы",
     "Управляет сетью между серверами",
     "Создаёт изоляцию, запускает процесс и завершается"
    ],
    "a": 3,
    "e": "Дальше за процессом следит containerd-shim."
   },
   {
    "q": "Что описывает стандарт OCI?",
    "o": [
     "Формат образов и правила запуска контейнеров",
     "Цены облаков",
     "Синтаксис compose.yaml",
     "Цвет логотипа"
    ],
    "a": 0,
    "e": "Поэтому образы Docker работают в Kubernetes и Podman."
   },
   {
    "q": "Почему база в томе работает быстрее, чем в слое контейнера?",
    "o": [
     "Том лежит в памяти",
     "Том сжат",
     "Том не проходит через OverlayFS",
     "Том не проверяет пароль"
    ],
    "a": 2,
    "e": "Нет копирования больших файлов при записи."
   },
   {
    "q": "Как CLI общается с демоном?",
    "o": [
     "По электронной почте",
     "По HTTP через файл-сокет",
     "Через Docker Hub",
     "Через файл .env"
    ],
    "a": 1,
    "e": "То же самое может делать curl или библиотека."
   },
   {
    "q": "Чем Podman отличается от Docker?",
    "o": [
     "Не умеет запускать контейнеры",
     "Использует другой формат образов",
     "Работает без постоянного демона и по умолчанию без root",
     "Работает только с Windows"
    ],
    "a": 2,
    "e": "Команды при этом почти одинаковые."
   },
   {
    "q": "Что даёт настройка live-restore?",
    "o": [
     "Контейнеры работают, пока dockerd перезапускается",
     "Восстанавливает удалённые тома",
     "Делает копии базы",
     "Обновляет образы"
    ],
    "a": 0,
    "e": "Полезна при обновлении Docker на сервере."
   }
  ]
 },
 {
  "id": "dk-10-5",
  "body": "## Порядок вместо паники\n«Не работает» — самое частое сообщение на свете. Новичок меняет всё подряд и надеется. Профессионал идёт по порядку, и каждый шаг вдвое сужает область поиска:\n- **Что именно не так?** Точный текст ошибки, с какого времени, у всех ли.\n- **Что менялось?** Новая версия, настройки, место на диске. Чаще всего причина здесь.\n- **Где ломается?** Сборка, запуск, сеть, данные, ресурсы.\n- **Одна гипотеза — одна проверка.** Меняйте одно, смотрите результат.\n- **Записать причину**, чтобы не искать её второй раз.\n\nПервые пять команд почти для любой беды:\n```bash\ndocker compose ps -a              # кто работает, кто упал, код выхода\ndocker compose logs --tail 50     # последние сообщения\ndocker inspect ИМЯ                # настройки и состояние\ndocker stats --no-stream          # память и процессор\ndocker system df                  # место на диске\n```\n\n## Не собирается образ\n- `failed to compute cache key ... not found` — файла из `COPY` нет в контексте. Проверьте путь и `.dockerignore`;\n- `apt-get` не находит пакет — забыт `apt-get update` в той же инструкции `RUN`;\n- собирается старый код — вы пересоздали контейнер, но не образ. Нужен `docker compose up -d --build`;\n- `exec format error` при `RUN` — образ для другого процессора;\n- непонятно, что происходит, — подробный вывод без сворачивания:\n```bash\ndocker build --progress=plain --no-cache .\n```\nЕсли падает этап посередине, соберите до него и войдите внутрь:\n```bash\ndocker build --target build -t debug .\ndocker run --rm -it debug sh\n```\n\n## Не запускается контейнер\nСмотрите на **код выхода**:\n- `0` — программа закончила работу. Возможно, ей нечего делать: фоновая служба вместо главного процесса;\n- `1` — ошибка самой программы, читайте журнал;\n- `125` — ошибка команды `docker run`: неверный флаг, занятый порт;\n- `126` — файл есть, но его нельзя запустить: нет права на выполнение;\n- `127` — команда не найдена;\n- `137` — убит сигналом KILL: не хватило памяти или не успел остановиться за 10 секунд;\n- `143` — остановлен сигналом TERM, обычно это нормально.\n\nПамять или нет, покажет одно поле:\n```bash\ndocker inspect -f '{{.State.OOMKilled}} {{.State.ExitCode}}' api\n```\n\n### Коварная ошибка: no such file or directory\nСкрипт точно лежит в образе, а Docker говорит, что его нет. Причины:\n- окончания строк Windows: система ищет программу `sh\\r`. Сохраните файл с окончаниями LF и добавьте в `.gitattributes` строку `*.sh text eol=lf`;\n- в первой строке `#!/bin/bash`, а в Alpine есть только `sh`;\n- программа собрана под glibc, а запущена в Alpine с musl.\n\n## Не отвечает по сети\nИдите от программы наружу:\n```bash\ndocker compose exec api wget -qO- http://127.0.0.1:8000/health   # 1. сама себе\ndocker compose exec proxy wget -qO- http://api:8000/health       # 2. сосед\ncurl -i http://localhost:8080/api/health                         # 3. снаружи\ndocker port notes-proxy-1                                        # 4. открыт ли порт\n```\nГде впервые сломалось, там и причина:\n- не прошёл шаг 1 — программа не работает или слушает другой порт;\n- прошёл 1, не прошёл 2 — программа слушает `127.0.0.1` вместо `0.0.0.0`, либо разные сети;\n- прошёл 2, не прошёл 3 — порт не опубликован, ошибка прокси или фаервола.\n\nПо тексту ошибки тоже видно многое:\n- `bad address`, `could not resolve host` — имя не найдено: опечатка или другая сеть;\n- `connection refused` — адрес найден, но на порту никто не слушает;\n- `timeout` — пакеты теряются: фаервол или другая сеть;\n- `502 Bad Gateway` — прокси работает, а программа за ним нет.\n\nЕсли в образе нет никаких инструментов, присоединитесь снаружи:\n```bash\ndocker run --rm -it --network container:notes-api-1 nicolaka/netshoot\n```\nОбраз `netshoot` содержит десятки сетевых утилит.\n\n## Данные и права\n- данные пропали после обновления — том не был подключён или путь неверный. Проверьте `Mounts` в `docker inspect`;\n- `docker compose down -v` удалил том — поможет только резервная копия;\n- `permission denied` в подключённой папке — номер пользователя внутри не совпадает с владельцем папки. Сравните `docker compose exec api id` и `ls -ln папка`;\n- `POSTGRES_PASSWORD` поменяли, а пароль старый — переменная действует только при **первом** запуске с пустым томом.\n\n## Закончилось место\n```bash\ndocker system df -v                          # что занимает место\nsudo du -sh /var/lib/docker/containers/*     # журналы контейнеров\ndocker image prune -a --filter \"until=168h\"  # образы старше недели\ndocker builder prune                         # кеш сборки\n```\nФлаг `--filter \"until=168h\"` выбирает только то, что создано больше 168 часов назад. Не начинайте с `docker system prune --volumes`: он удаляет неиспользуемые анонимные тома, а при полном диске легко удалить лишнее в спешке. Сначала смотрите, потом чистите.\n\n## Медленно работает\n- `docker stats`: процессор у потолка — смотрите `--cpus` и саму программу;\n- память у предела — программа тормозит перед тем, как её убьют;\n- на Mac и Windows медленная подключённая папка — держите `node_modules` и базы в именованном томе, а код в файловой системе WSL;\n- медленная сборка — неверный порядок `COPY` или нет `.dockerignore`.\n\n## Вопросы собеседований\nПопробуйте ответить вслух, прежде чем читать.\n\n**Чем контейнер отличается от виртуальной машины?** Контейнер — изолированный процесс на общем ядре. У машины своё ядро, она тяжелее, но изоляция сильнее.\n\n**Чем CMD отличается от ENTRYPOINT?** ENTRYPOINT — сама программа, CMD — аргументы по умолчанию, которые легко заменить при запуске.\n\n**Почему важна exec-форма?** Программа становится процессом 1 и получает сигнал TERM. В shell-форме его получает оболочка, и остановка длится 10 секунд.\n\n**COPY или ADD?** COPY для обычного копирования. ADD умеет распаковывать архивы и скачивать по адресу, берут его только ради этого.\n\n**Как уменьшить образ?** Многоэтапная сборка, маленькая основа, объединение и очистка в одном RUN, `.dockerignore`.\n\n**Как устроен кеш сборки?** Каждая инструкция — слой. Изменился один — пересобираются он и все следующие. Поэтому зависимости копируют раньше кода.\n\n**Том или bind mount?** Томом управляет Docker, он для данных. Bind mount — папка компьютера, для кода и настроек.\n\n**Как контейнеры находят друг друга?** В пользовательской сети работает встроенный DNS, имя контейнера или сервиса превращается в адрес.\n\n**Достаточно ли depends_on?** Нет, он ждёт только запуска. Нужны `healthcheck` и `condition: service_healthy`, а программа должна уметь переподключаться.\n\n**Как передать пароль?** Файлом-секретом при запуске и `--mount=type=secret` при сборке. Не через `ENV` и `ARG`: они видны в образе.\n\n**Почему latest — плохо?** Это обычный тег, который меняется. Непонятно, что запущено и куда откатываться.\n\n**Как обновить без простоя?** Две копии за прокси, проверка здоровья, переключение, корректное завершение по TERM.\n\n> Хороший ответ на собеседовании — это определение, причина и пример из практики. Итоговый проект в следующем уроке даст вам такие примеры.\n\n## Итоги\n- Сначала факты: статус, журнал, код выхода, последнее изменение.\n- 137 — память или KILL, 127 — нет команды, 126 — нет права, 125 — ошибка самого docker.\n- Сеть проверяйте изнутри наружу.\n- Перед уборкой диска смотрите, что именно удалите.",
  "tasks": [
   {
    "q": "Соотнесите коды выхода с причинами:\n1) 127\n2) 137\n3) 126\n\nа — команда не найдена\nб — нет права на выполнение\nв — процесс убит сигналом KILL\n\nЧто нужно написать:\nТри буквы через пробел: для кода 1, 2 и 3.",
    "lang": "text",
    "starter": "",
    "solution": "а в б",
    "method": "137 = 128 + 9, где 9 — номер сигнала KILL. Коды 126 и 127 возвращает система, когда команду нельзя запустить или найти.",
    "tests": [
     {
      "check": "new Set(code.toLowerCase().match(/[а-я]/g) || []).size === 3",
      "label": "Ответ — три разные буквы"
     },
     {
      "check": "/^а/.test(code.trim().toLowerCase())",
      "label": "Код 127 определён верно"
     },
     {
      "check": "(code.toLowerCase().match(/[а-я]/g) || []).join(\"\") === \"авб\"",
      "label": "Все соответствия верны"
     }
    ]
   },
   {
    "q": "Проверьте, не убит ли контейнер api из-за памяти.\n\nЧто нужно написать:\nКоманду docker inspect с флагом формата, которая печатает поле OOMKilled из раздела State.",
    "lang": "bash",
    "starter": "",
    "solution": "docker inspect -f '{{.State.OOMKilled}}' api",
    "method": "Значение true означает, что контейнер превысил предел памяти. Значение false при коде 137 — что процесс убили снаружи.",
    "tests": [
     {
      "check": "cmd(\"docker inspect\", c => c.pos[0] === \"api\") || cmd(\"docker container inspect\", c => c.pos[0] === \"api\")",
      "label": "Проверяется контейнер api"
     },
     {
      "check": "has(/\\s(-f|--format)[ =]?/)",
      "label": "Используется флаг формата"
     },
     {
      "check": "has(/\\{\\{\\s*\\.State\\.OOMKilled\\s*\\}\\}/)",
      "label": "Печатается поле State.OOMKilled"
     }
    ]
   },
   {
    "q": "Прокси nginx возвращает 502 Bad Gateway. Команда docker compose exec proxy wget -qO- http://api:8000/health отвечает connection refused, а та же проверка внутри api по адресу 127.0.0.1:8000 проходит.\n\nЧто нужно написать:\nОдну букву с причиной:\nА — контейнеры в разных сетях\nБ — программа слушает 127.0.0.1 вместо 0.0.0.0\nВ — порт 8080 закрыт фаерволом\nГ — закончилось место на диске",
    "lang": "text",
    "starter": "",
    "solution": "Б",
    "method": "Имя api найдено, значит сеть общая. Программа жива, но принимает запросы только от самой себя. Нужен запуск с --host 0.0.0.0.",
    "tests": [
     {
      "check": "/^[а-гa-d]$/.test(code.trim().toLowerCase())",
      "label": "Ответ — одна буква"
     },
     {
      "check": "!ans(\"а\", \"г\")",
      "label": "Имя api нашлось, значит сеть общая"
     },
     {
      "check": "ans(\"б\")",
      "label": "Причина названа верно"
     }
    ]
   },
   {
    "q": "Сборка падает, и непонятно почему.\n\nЧто нужно написать:\nКоманду сборки из текущей папки без кеша и с подробным выводом plain.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --progress=plain --no-cache .",
    "method": "Обычный вывод сворачивает готовые шаги. В режиме plain остаётся каждая строка, в том числе настоящая причина ошибки.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.pos[0] === \".\")",
      "label": "Собирается текущая папка"
     },
     {
      "check": "cmd(\"docker build\", c => c.is(\"progress\", \"plain\"))",
      "label": "Включён подробный вывод"
     },
     {
      "check": "cmd(\"docker build\", c => c.on(\"no-cache\"))",
      "label": "Кеш отключён"
     }
    ]
   },
   {
    "q": "Войдите в промежуточный этап сборки.\n\nЧто нужно написать:\nДве команды: собрать из текущей папки только этап build с именем debug; открыть sh в одноразовом контейнере из образа debug.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --target build -t debug .\ndocker run --rm -it debug sh",
    "method": "Внутри этапа видно, какие файлы скопировались и чего не хватает для следующего шага.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.is(\"target\", \"build\") && c.pos[0] === \".\")",
      "label": "Собран только этап build"
     },
     {
      "check": "cmd(\"docker build\", c => /^debug(:latest)?$/.test(c.v(\"tag\")))",
      "label": "Образ назван debug"
     },
     {
      "check": "cmd(\"docker run\", c => c.on(\"rm\", \"interactive\", \"tty\") && /^debug(:latest)?$/.test(c.pos[0]) && /^(\\/bin\\/)?sh$/.test(c.args))",
      "label": "Открыта одноразовая оболочка"
     }
    ]
   },
   {
    "q": "Освободите место на диске осторожно.\n\nЧто нужно написать:\nТри команды: подробно показать, что занимает место; удалить неиспользуемые образы (не только безымянные) старше 168 часов; удалить кеш сборки.",
    "lang": "bash",
    "starter": "",
    "solution": "docker system df -v\ndocker image prune -a --filter \"until=168h\"\ndocker builder prune",
    "method": "Сначала смотрим, потом удаляем. Тома эти команды не трогают.",
    "tests": [
     {
      "check": "at(\"docker system df\", c => c.on(\"verbose\")) === 0",
      "label": "Сначала показаны подробности"
     },
     {
      "check": "cmd(\"docker image prune\", c => c.on(\"all\") && c.is(\"filter\", \"until=168h\"))",
      "label": "Удаляются только старые образы"
     },
     {
      "check": "cmd(\"docker builder prune\") || cmd(\"docker buildx prune\")",
      "label": "Очищен кеш сборки"
     }
    ]
   },
   {
    "q": "Исправьте Dockerfile: остановка длится 10 секунд, образ пересобирается целиком при каждом изменении кода, программа работает от root.\n\nЧто нужно написать:\nИсправленный файл: сначала копируется requirements.txt и ставятся библиотеки, потом остальной код; CMD в exec-форме; работа от пользователя app (он уже создаётся).",
    "lang": "dockerfile",
    "starter": "FROM python:3.12-slim\nRUN useradd --uid 10001 app\nWORKDIR /srv\nCOPY . .\nRUN pip install --no-cache-dir -r requirements.txt\nCMD python main.py",
    "solution": "FROM python:3.12-slim\nRUN useradd --uid 10001 app\nWORKDIR /srv\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nUSER app\nCMD [\"python\", \"main.py\"]",
    "method": "Три частых замечания с собеседования в одном файле: порядок слоёв, сигналы и права.",
    "tests": [
     {
      "check": "((a, b, c) => a >= 0 && a < b && b < c)(D.copy(\"requirements.txt\", \".\"), D.at(\"RUN\", /pip3? install.*requirements\\.txt/), D.copy(\".\", \".\"))",
      "label": "Библиотеки ставятся до копирования кода"
     },
     {
      "check": "JSON.stringify(D.last.exec(\"CMD\")) === JSON.stringify([\"python\", \"main.py\"])",
      "label": "CMD записан в exec-форме"
     },
     {
      "check": "[\"app\", \"10001\"].includes(D.last.user)",
      "label": "Программа работает не от root"
     }
    ]
   },
   {
    "q": "Контейнер с базой создан с POSTGRES_PASSWORD=old. Вы поменяли значение на new в compose.yaml и выполнили docker compose up -d. Том остался прежним.\n\nЧто нужно написать:\nСлово-пароль, который теперь принимает база при подключении по сети: old или new.",
    "lang": "text",
    "starter": "",
    "solution": "old",
    "method": "Переменная читается только при создании пустой базы. Чтобы сменить пароль, выполните в psql: ALTER USER имя PASSWORD 'new'.",
    "tests": [
     {
      "check": "/^\\w+$/.test(code.trim())",
      "label": "Ответ — одно слово"
     },
     {
      "check": "ans(\"old\", \"new\")",
      "label": "Выбран один из двух паролей"
     },
     {
      "check": "ans(\"old\")",
      "label": "Учтено, что том не пустой"
     }
    ]
   },
   {
    "q": "Проведите учебную аварию: сломайте и почините сеть.\n\nЧто сделать:\n1. Создайте сети a и b: docker network create a, затем b.\n2. Запустите nginx с именем web в сети a.\n3. Из контейнера alpine:3.20 в сети b выполните wget -qO- http://web.\n4. Прочитайте ошибку и назовите причину.\n5. Исправьте командой docker network connect и повторите запрос.\n6. Удалите всё созданное.\n\nРезультат:\nСначала ошибка bad address, после подключения к сети — страница nginx.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker network create a\ndocker network create b\ndocker run -d --name web --network a nginx:1.27-alpine\ndocker run --rm --network b alpine:3.20 wget -qO- http://web\ndocker network connect b web\ndocker run --rm --network b alpine:3.20 wget -qO- http://web\ndocker rm -f web\ndocker network rm a b",
    "method": "Ошибка bad address говорит об имени, а не о порте. Значит, искать надо в сетях."
   },
   {
    "q": "Подготовьтесь к собеседованию.\n\nЧто сделать:\n1. Выберите пять вопросов из урока.\n2. Ответьте на каждый вслух за одну минуту, не подглядывая.\n3. К каждому ответу добавьте пример из своих задач курса.\n4. Сверьтесь с уроком и запишите, что упустили.\n5. Повторите ответы на следующий день.\n\nРезультат:\nВы отвечаете на все пять вопросов без подсказок и приводите примеры.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "Пример ответа на вопрос «Почему latest — плохо?»:\n\nlatest — обычный тег, который каждый раз указывает на новый образ.\nИз-за него на двух серверах могут работать разные версии,\nа при поломке непонятно, куда откатываться.\nПоэтому я ставлю точную версию, например shop:1.4.2,\nи для отката меняю TAG в файле .env.",
    "method": "Ответ состоит из определения, причины и примера. Так видно, что вы не заучили, а применяли."
   }
  ],
  "quiz": [
   {
    "q": "С чего начинать поиск причины?",
    "o": [
     "С переустановки Docker",
     "С точного текста ошибки, статуса и журнала",
     "С удаления томов",
     "С замены всех версий"
    ],
    "a": 1,
    "e": "Сначала факты, потом изменения."
   },
   {
    "q": "Что означает код 125?",
    "o": [
     "Нехватку памяти",
     "Успешное завершение",
     "Ошибку самой команды docker run",
     "Отсутствие команды в образе"
    ],
    "a": 2,
    "e": "Например, неверный флаг или занятый порт."
   },
   {
    "q": "Код 137, OOMKilled равно false. Что вероятно?",
    "o": [
     "Не хватило памяти",
     "Команда не найдена",
     "Программа завершилась успешно",
     "Контейнер не остановился за отведённое время, и его убили"
    ],
    "a": 3,
    "e": "При нехватке памяти было бы true."
   },
   {
    "q": "Скрипт есть в образе, но ошибка: no such file or directory. Частая причина?",
    "o": [
     "Слишком длинное имя",
     "Окончания строк Windows в скрипте",
     "Занят порт",
     "Нет интернета"
    ],
    "a": 1,
    "e": "Система ищет программу с лишним символом в имени."
   },
   {
    "q": "О чём говорит connection refused?",
    "o": [
     "Имя не найдено",
     "Нет места на диске",
     "Адрес найден, но на порту никто не слушает",
     "Неверный пароль"
    ],
    "a": 2,
    "e": "Ошибка имени выглядит как bad address."
   },
   {
    "q": "Как отлаживать сеть, если в образе нет утилит?",
    "o": [
     "Никак",
     "Переустановить систему",
     "Подключить контейнер с утилитами к той же сети",
     "Удалить образ"
    ],
    "a": 2,
    "e": "Помогает --network container:ИМЯ."
   },
   {
    "q": "Почему обновлённый код не появился после docker compose up -d?",
    "o": [
     "Compose не умеет обновлять",
     "Образ не пересобран, нужен --build",
     "Нужно удалить том",
     "Нужен новый порт"
    ],
    "a": 1,
    "e": "Compose берёт уже существующий образ."
   },
   {
    "q": "Что ответить на вопрос «CMD или ENTRYPOINT»?",
    "o": [
     "Это одно и то же",
     "CMD работает при сборке",
     "ENTRYPOINT — программа, CMD — аргументы по умолчанию",
     "ENTRYPOINT устарел"
    ],
    "a": 2,
    "e": "CMD заменяется тем, что написано после имени образа."
   },
   {
    "q": "Почему смена POSTGRES_PASSWORD не подействовала?",
    "o": [
     "Пароль слишком короткий",
     "Нужен порт 5433",
     "Docker запрещает смену",
     "Она читается только при создании пустой базы"
    ],
    "a": 3,
    "e": "Для готовой базы есть ALTER USER."
   },
   {
    "q": "Диск заполнен. Что сделать первым?",
    "o": [
     "docker system prune -a --volumes",
     "Посмотреть, что занимает место",
     "Удалить папку /var/lib/docker",
     "Переустановить систему"
    ],
    "a": 1,
    "e": "Сначала docker system df -v, потом точечная уборка."
   }
  ]
 },
 {
  "id": "dk-10-6",
  "body": "## Что мы построим\nЭто последний урок. Вы соберёте настоящий сервис целиком: сайт с заметками, программу, базу, прокси, секреты, резервные копии и файл для сервера. Всё, чему вы научились, встретится здесь на своём месте.\n\n### Техническое задание\n- посетитель открывает страницу, видит список заметок и добавляет новые;\n- заметки переживают перезапуск и обновление;\n- наружу открыт **только** прокси;\n- у базы нет доступа в интернет;\n- программа работает не от root, пароль не попадает в образ;\n- всё поднимается одной командой;\n- на сервере запускается точная версия, есть откат и резервная копия.\n\n### Схема\n```text\nбраузер → proxy (nginx) → api (Python) → db (PostgreSQL) → том pgdata\n          сеть front       front + back    сеть back\n```\n\n### Файлы проекта\n```text\nnotes/\n  app/main.py\n  app/requirements.txt\n  web/index.html\n  secrets/db_password.txt     не попадает в Git\n  init.sql\n  Dockerfile\n  .dockerignore\n  .gitignore\n  nginx.conf\n  compose.yaml\n  compose.prod.yaml\n  Caddyfile\n```\n\n## Шаг 1. Приложение\nПисать программу самому не нужно: скопируйте готовые файлы. Наша работа — Docker.\n\nФайл `app/requirements.txt`:\n```text\nfastapi==0.115.6\nuvicorn==0.34.0\npsycopg[binary]==3.2.3\n```\nФайл `app/main.py`:\n```python\nimport os\n\nimport psycopg\nfrom fastapi import FastAPI\nfrom pydantic import BaseModel\n\napp = FastAPI()\n\n\ndef connect():\n    with open(os.environ[\"DB_PASSWORD_FILE\"]) as f:\n        password = f.read().strip()\n    return psycopg.connect(\n        host=os.environ[\"DB_HOST\"],\n        user=os.environ[\"DB_USER\"],\n        dbname=os.environ[\"DB_NAME\"],\n        password=password,\n        connect_timeout=3,\n    )\n\n\nclass Note(BaseModel):\n    text: str\n\n\n@app.get(\"/health\")\ndef health():\n    with connect() as db:\n        db.execute(\"SELECT 1\")\n    return {\"status\": \"ok\"}\n\n\n@app.get(\"/notes\")\ndef list_notes():\n    with connect() as db:\n        rows = db.execute(\"SELECT id, text FROM notes ORDER BY id\").fetchall()\n    return [{\"id\": r[0], \"text\": r[1]} for r in rows]\n\n\n@app.post(\"/notes\", status_code=201)\ndef add_note(note: Note):\n    with connect() as db:\n        row = db.execute(\n            \"INSERT INTO notes (text) VALUES (%s) RETURNING id\", (note.text,)\n        ).fetchone()\n    return {\"id\": row[0], \"text\": note.text}\n```\nЧто важно для Docker:\n- все настройки приходят из **переменных окружения**;\n- пароль читается **из файла**, путь к нему — тоже в переменной;\n- адрес `/health` проверяет не только программу, но и связь с базой.\n\nФайл `init.sql` создаёт таблицу при первом запуске базы:\n```sql\nCREATE TABLE notes (\n  id serial PRIMARY KEY,\n  text text NOT NULL\n);\n```\nФайл `web/index.html` — страница:\n```html\n<!doctype html>\n<html lang=\"ru\">\n<meta charset=\"utf-8\">\n<title>Заметки</title>\n<h1>Заметки</h1>\n<form id=\"form\"><input id=\"text\" required> <button>Добавить</button></form>\n<ul id=\"list\"></ul>\n<script>\nasync function load() {\n  const notes = await (await fetch(\"/api/notes\")).json();\n  const list = document.getElementById(\"list\");\n  list.replaceChildren(...notes.map(n => {\n    const li = document.createElement(\"li\");\n    li.textContent = n.text;\n    return li;\n  }));\n}\ndocument.getElementById(\"form\").onsubmit = async e => {\n  e.preventDefault();\n  const input = document.getElementById(\"text\");\n  await fetch(\"/api/notes\", {\n    method: \"POST\",\n    headers: { \"Content-Type\": \"application/json\" },\n    body: JSON.stringify({ text: input.value }),\n  });\n  input.value = \"\";\n  load();\n};\nload();\n</script>\n</html>\n```\nСтраница обращается к `/api/notes` на том же адресе, поэтому браузеру не нужно знать, где стоит программа.\n\n## Шаг 2. Dockerfile\n```dockerfile\n# syntax=docker/dockerfile:1\nFROM python:3.12-slim AS build\nRUN python -m venv /venv\nCOPY app/requirements.txt .\nRUN /venv/bin/pip install --no-cache-dir -r requirements.txt\n\nFROM python:3.12-slim\nENV PATH=/venv/bin:$PATH PYTHONUNBUFFERED=1\nRUN useradd --uid 10001 app\nWORKDIR /srv\nCOPY --from=build /venv /venv\nCOPY app/main.py .\nUSER app\nEXPOSE 8000\nHEALTHCHECK --interval=5s --timeout=5s --start-period=10s --retries=5 \\\n  CMD [\"python\", \"-c\", \"import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health')\"]\nCMD [\"uvicorn\", \"main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8000\"]\n```\nПроверьте себя, зачем каждая строка:\n- два этапа: инструменты установки не попадают в итог;\n- сначала `requirements.txt`, потом код — кеш библиотек сохраняется;\n- `useradd` и `USER` — работа без прав root;\n- `HEALTHCHECK` использует сам Python: в образе `slim` нет `curl`;\n- `CMD` в exec-форме — быстрая остановка;\n- `0.0.0.0` — программа доступна соседям.\n\nФайл `.dockerignore`:\n```text\n.git\n.env\nsecrets\n**/__pycache__\nbackups\n```\nВ `.gitignore` запишите `.env`, `secrets/` и `backups/`.\n\n## Шаг 3. Прокси\nФайл `nginx.conf`:\n```nginx\nserver {\n    listen 80;\n\n    location / {\n        root /usr/share/nginx/html;\n    }\n\n    location /api/ {\n        proxy_pass http://api:8000/;\n        proxy_set_header Host $host;\n        proxy_set_header X-Real-IP $remote_addr;\n    }\n}\n```\nКосая черта в конце `proxy_pass` отрезает `/api`: запрос `/api/notes` придёт в программу как `/notes`.\n\n## Шаг 4. Compose\n```yaml\nname: notes\n\nservices:\n  proxy:\n    image: nginx:1.27-alpine\n    ports:\n      - \"${PORT:-8080}:80\"\n    volumes:\n      - ./nginx.conf:/etc/nginx/conf.d/default.conf:ro\n      - ./web:/usr/share/nginx/html:ro\n    networks: [front]\n    depends_on:\n      api:\n        condition: service_healthy\n    restart: unless-stopped\n\n  api:\n    image: ghcr.io/anna/notes:${TAG:-dev}\n    build: .\n    environment:\n      DB_HOST: db\n      DB_USER: notes\n      DB_NAME: notes\n      DB_PASSWORD_FILE: /run/secrets/db_password\n    secrets: [db_password]\n    networks: [front, back]\n    depends_on:\n      db:\n        condition: service_healthy\n    read_only: true\n    tmpfs: [/tmp]\n    cap_drop: [ALL]\n    security_opt: [\"no-new-privileges:true\"]\n    mem_limit: 256m\n    restart: unless-stopped\n\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: notes\n      POSTGRES_DB: notes\n      POSTGRES_PASSWORD_FILE: /run/secrets/db_password\n    secrets: [db_password]\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro\n    networks: [back]\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U notes -d notes\"]\n      interval: 3s\n      retries: 10\n    restart: unless-stopped\n\nnetworks:\n  front:\n  back:\n    internal: true\n\nvolumes:\n  pgdata:\n\nsecrets:\n  db_password:\n    file: ./secrets/db_password.txt\n```\nОбратите внимание:\n- `proxy` не видит базу: у них нет общей сети;\n- сеть `back` помечена `internal`, из неё нет выхода наружу;\n- порт опубликован только у `proxy`;\n- `api` не может писать на диск, кроме `/tmp`, и лишён привилегий;\n- порядок запуска: база здорова → программа здорова → прокси.\n\nСоздайте пароль и запустите:\n```bash\nmkdir -p secrets\nopenssl rand -hex 16 > secrets/db_password.txt\nchmod 700 secrets\ndocker compose up -d --build --wait\n```\n> Права ограничиваем у папки, а не у файла. Compose подключает файл как есть, и пользователь 10001 внутри контейнера должен иметь возможность его прочитать. С chmod 600 на файле программа ответит Permission denied.\n\nПроверьте:\n```bash\ncurl http://localhost:8080/api/health\n# {\"status\":\"ok\"}\ncurl -X POST http://localhost:8080/api/notes \\\n  -H \"Content-Type: application/json\" -d '{\"text\":\"Привет\"}'\ncurl http://localhost:8080/api/notes\n```\nИ откройте `http://localhost:8080` в браузере.\n\n## Шаг 5. Проверка требований\nНе верьте себе на слово, проверяйте:\n```bash\ndocker compose exec api id -u              # 10001, а не 0\ndocker compose exec api touch /srv/x       # Read-only file system\ndocker compose exec proxy ping -c1 db      # bad address: базы не видно\ndocker compose port proxy 80               # 0.0.0.0:8080\ndocker compose down && docker compose up -d --wait\ncurl http://localhost:8080/api/notes       # заметки на месте\n```\n\n## Шаг 6. Резервная копия\n```bash\nmkdir -p backups\ndocker compose exec -T db pg_dump -U notes -d notes --clean --if-exists > backups/notes.sql\n```\nВосстановление:\n```bash\ndocker compose exec -T db psql -U notes -d notes < backups/notes.sql\n```\nФлаги `--clean --if-exists` добавляют в файл удаление старых таблиц, поэтому его можно загружать в непустую базу. Проверьте восстановление хотя бы раз: удалите заметку и верните её.\n\n## Шаг 7. Публикация\nПроверить, собрать с точной версией и отправить в реестр:\n```bash\ndocker build --check .\ndocker build -t ghcr.io/anna/notes:1.0.0 .\ntrivy image ghcr.io/anna/notes:1.0.0\ndocker push ghcr.io/anna/notes:1.0.0\n```\nДальше поручите это GitHub Actions из урока о CI/CD: метка `v1.0.0` в Git станет тегом `1.0.0` образа.\n\n## Шаг 8. Сервер\nНа сервере другой прокси (Caddy сам получает сертификат), другие порты и нет сборки. Отличия описывает файл `compose.prod.yaml`:\n```yaml\nservices:\n  proxy:\n    image: caddy:2-alpine\n    ports: !override\n      - \"80:80\"\n      - \"443:443\"\n    volumes: !override\n      - ./Caddyfile:/etc/caddy/Caddyfile:ro\n      - ./web:/srv:ro\n      - caddy_data:/data\n\n  api:\n    image: ghcr.io/anna/notes:${TAG:?укажите версию}\n    build: !reset null\n\nvolumes:\n  caddy_data:\n```\n- `!override` заменяет список целиком, а не дополняет его;\n- `!reset null` убирает `build`: на сервере только готовый образ;\n- `${TAG:?...}` не даст запустить неизвестную версию.\n\nФайл `Caddyfile`, где вместо примера нужно указать свой адрес сайта:\n```text\nnotes.example.com {\n\thandle_path /api/* {\n\t\treverse_proxy api:8000\n\t}\n\thandle {\n\t\troot * /srv\n\t\tfile_server\n\t}\n}\n```\n`handle_path` отрезает `/api`, как косая черта в nginx.\n\nВ `.env` на сервере две строки. Первая избавляет от флагов `-f` в каждой команде:\n```text\nCOMPOSE_FILE=compose.yaml:compose.prod.yaml\nTAG=1.0.0\n```\nЗапуск и обновление:\n```bash\ndocker compose config -q           # проверка файлов\ndocker compose pull\ndocker compose up -d --wait\n```\nОткат — вернуть прежний `TAG` и повторить `docker compose up -d --wait`.\n\n## Что дальше\nКуда развивать проект:\n- вход пользователей и удаление заметок;\n- Redis для частых запросов;\n- Prometheus и Grafana;\n- запуск в Kubernetes: Deployment и Service вы уже умеете писать.\n\nПоложите проект на GitHub с понятным `README`: что это, как запустить одной командой, схема. Это готовая работа для портфолио.\n\n## Итоги курса\nВы прошли путь от первого `docker run hello-world` до сервиса, который можно показать работодателю. Вы умеете:\n- запускать и отлаживать контейнеры;\n- писать маленькие и безопасные образы;\n- хранить данные и делать копии;\n- связывать программы сетями и Compose;\n- публиковать, обновлять и откатывать версии.\n\nОсталось пройти задачи и тест. Поздравляем!",
  "tasks": [
   {
    "q": "Напишите Dockerfile для сервиса заметок.\n\nЧто нужно написать:\nДва этапа на python:3.12-slim. Этап build: создать окружение python -m venv /venv, скопировать app/requirements.txt и установить библиотеки через /venv/bin/pip. Итоговый этап: скопировать /venv из build и app/main.py, создать пользователя app с номером 10001 и работать от него.\nКоманда (exec-форма): /venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000",
    "lang": "dockerfile",
    "starter": "",
    "solution": "FROM python:3.12-slim AS build\nRUN python -m venv /venv\nCOPY app/requirements.txt .\nRUN /venv/bin/pip install --no-cache-dir -r requirements.txt\n\nFROM python:3.12-slim\nRUN useradd --uid 10001 app\nWORKDIR /srv\nCOPY --from=build /venv /venv\nCOPY app/main.py .\nUSER app\nEXPOSE 8000\nCMD [\"/venv/bin/uvicorn\", \"main:app\", \"--host\", \"0.0.0.0\", \"--port\", \"8000\"]",
    "method": "Библиотеки ставятся в отдельном этапе и копируются готовой папкой. Код копируется последним, чтобы его изменение не сбрасывало кеш.",
    "tests": [
     {
      "check": "has(/-m\\s+venv\\s+\\/venv/) && /AS\\s+build/i.test(code) && has(/venv\\/bin\\/pip\\d?\\s+install[^\\n]*requirements\\.txt/)",
      "label": "Библиотеки ставятся в этапе build"
     },
     {
      "check": "has(/COPY\\s+(--\\S+\\s+)*--from=build\\s+(--\\S+\\s+)*\\/venv\\/?\\s+\\/venv\\/?/i) && [\"app\", \"10001\"].includes(D.last.user) && D.last.at(\"COPY\", /app\\/main\\.py/) >= 0",
      "label": "Итоговый этап берёт готовую папку /venv и работает не от root"
     },
     {
      "check": "(() => { const c = (D.last.exec(\"CMD\") || []).join(\" \"); return /uvicorn main:app/.test(c) && /--host[ =]0\\.0\\.0\\.0/.test(c) && /--port[ =]8000/.test(c); })()",
      "label": "Команда в exec-форме слушает 0.0.0.0:8000"
     }
    ]
   },
   {
    "q": "Настройте прокси для сервиса.\n\nЧто нужно написать:\nБлок server для nginx: порт 80; адрес / отдаёт файлы из папки /usr/share/nginx/html; адрес /api/ передаётся в api:8000 так, чтобы /api отрезалось.",
    "lang": "text",
    "starter": "",
    "solution": "server {\n    listen 80;\n\n    location / {\n        root /usr/share/nginx/html;\n    }\n\n    location /api/ {\n        proxy_pass http://api:8000/;\n    }\n}",
    "method": "Косая черта после порта говорит nginx заменить /api/ на /. Без неё программа получила бы /api/notes и ответила бы 404.",
    "tests": [
     {
      "check": "has(/server\\s*\\{/) && has(/listen\\s+80\\s*;/)",
      "label": "Сервер слушает порт 80"
     },
     {
      "check": "has(/root\\s+\\/usr\\/share\\/nginx\\/html\\/?\\s*;/)",
      "label": "Страница отдаётся из папки html"
     },
     {
      "check": "has(/location\\s+(\\^~\\s+)?\\/api\\/\\s*\\{[^}]*proxy_pass\\s+http:\\/\\/api:8000\\/\\s*;/)",
      "label": "Запросы /api/ передаются в api без приставки"
     }
    ]
   },
   {
    "q": "Разделите сервисы по сетям.\n\nЧто нужно написать:\nДопишите сети: proxy — только front, api — front и back, db — только back. Обе сети объявите внизу, сеть back должна быть внутренней (internal).",
    "lang": "yaml",
    "starter": "services:\n  proxy:\n    image: nginx:1.27-alpine\n    ports: [\"8080:80\"]\n  api:\n    image: notes:dev\n  db:\n    image: postgres:16-alpine",
    "solution": "services:\n  proxy:\n    image: nginx:1.27-alpine\n    ports: [\"8080:80\"]\n    networks: [front]\n  api:\n    image: notes:dev\n    networks: [front, back]\n  db:\n    image: postgres:16-alpine\n    networks: [back]\n\nnetworks:\n  front:\n  back:\n    internal: true",
    "method": "Если взломают прокси, до базы он всё равно не дотянется. А база не сможет ничего отправить в интернет.",
    "tests": [
     {
      "check": "svc(\"proxy\").nets.join() === \"front\" && svc(\"db\").nets.join() === \"back\"",
      "label": "proxy только в front, db только в back"
     },
     {
      "check": "svc(\"api\").nets.slice().sort().join() === \"back,front\"",
      "label": "api соединяет обе сети"
     },
     {
      "check": "\"front\" in y.networks && y.networks.back.internal === true",
      "label": "Сети объявлены, back внутренняя"
     }
    ]
   },
   {
    "q": "Передайте пароль базы файлом.\n\nЧто нужно написать:\nФайл Compose: сервис db, образ postgres:16-alpine, пользователь notes; пароль читается через POSTGRES_PASSWORD_FILE из секрета db_password; секрет берётся из файла ./secrets/db_password.txt; данные в томе pgdata.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: notes\n      POSTGRES_PASSWORD_FILE: /run/secrets/db_password\n    secrets: [db_password]\n    volumes: [\"pgdata:/var/lib/postgresql/data\"]\n\nvolumes:\n  pgdata:\n\nsecrets:\n  db_password:\n    file: ./secrets/db_password.txt",
    "method": "Официальные образы баз понимают переменные с окончанием _FILE. Пароль не виден ни в docker inspect, ни в compose.yaml.",
    "tests": [
     {
      "check": "svc(\"db\").env(\"POSTGRES_PASSWORD_FILE\") === \"/run/secrets/db_password\" && svc(\"db\").env(\"POSTGRES_PASSWORD\") === undefined",
      "label": "Пароль читается из файла секрета"
     },
     {
      "check": "/^(\\.\\/)?secrets\\/db_password\\.txt$/.test(y.secrets.db_password.file) && JSON.stringify(svc(\"db\").raw.secrets).includes(\"db_password\")",
      "label": "Секрет объявлен и подключён"
     },
     {
      "check": "svc(\"db\").image === \"postgres:16-alpine\" && svc(\"db\").env(\"POSTGRES_USER\") === \"notes\" && svc(\"db\").vol(\"pgdata\", \"/var/lib/postgresql/data\") && \"pgdata\" in y.volumes",
      "label": "Данные лежат в томе pgdata, образ и пользователь верные"
     }
    ]
   },
   {
    "q": "Задайте порядок запуска и проверки.\n\nЧто нужно написать:\nДопишите файл: у db проверка здоровья командой pg_isready -U notes; api запускается, когда db здорова; proxy запускается, когда api здоров.",
    "lang": "yaml",
    "starter": "services:\n  proxy:\n    image: nginx:1.27-alpine\n  api:\n    image: notes:dev\n  db:\n    image: postgres:16-alpine",
    "solution": "services:\n  proxy:\n    image: nginx:1.27-alpine\n    depends_on:\n      api:\n        condition: service_healthy\n  api:\n    image: notes:dev\n    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:16-alpine\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U notes\"]\n      interval: 3s\n      retries: 10",
    "method": "Проверка для api описана в его Dockerfile, поэтому в Compose её повторять не нужно.",
    "tests": [
     {
      "check": "/pg_isready\\b.*(-U[ =]?|--username[ =])\"?,?\"?notes/.test(JSON.stringify(svc(\"db\").health.test).replace(/\\\\\"/g, \"\"))",
      "label": "База проверяется командой pg_isready"
     },
     {
      "check": "svc(\"api\").raw.depends_on.db.condition === \"service_healthy\"",
      "label": "api ждёт здоровую базу"
     },
     {
      "check": "svc(\"proxy\").raw.depends_on.api.condition === \"service_healthy\"",
      "label": "proxy ждёт здоровый api"
     }
    ]
   },
   {
    "q": "Напишите отличия для сервера.\n\nЧто нужно написать:\nФайл compose.prod.yaml: у сервиса api образ ghcr.io/anna/notes с тегом из переменной TAG, обязательной к заполнению (запись с :?), и сброшенный build (!reset null); у сервиса proxy порты заменены (!override) на 80:80 и 443:443.",
    "lang": "yaml",
    "starter": "",
    "solution": "services:\n  proxy:\n    ports: !override\n      - \"80:80\"\n      - \"443:443\"\n  api:\n    image: ghcr.io/anna/notes:${TAG:?укажите версию}\n    build: !reset null",
    "method": "Без !override порты сложились бы с теми, что в основном файле, и наружу остался бы открыт ещё и 8080.",
    "tests": [
     {
      "check": "/^ghcr\\.io\\/anna\\/notes:\\$\\{TAG:\\?[^}]*\\}$/.test(svc(\"api\").image)",
      "label": "Версия берётся из обязательной переменной"
     },
     {
      "check": "has(/build:\\s*!reset(\\s+(null|~|\\{\\}))?\\s*$/m)",
      "label": "Сборка на сервере отключена"
     },
     {
      "check": "has(/ports:\\s*!override/) && svc(\"proxy\").port(80, 80) && svc(\"proxy\").port(443, 443)",
      "label": "Порты заменены на 80 и 443"
     }
    ]
   },
   {
    "q": "Сделайте резервную копию и восстановите её.\n\nЧто нужно написать:\nДве команды через docker compose exec -T: сохранить базу notes (пользователь notes) командой pg_dump с флагами --clean --if-exists в файл backups/notes.sql; загрузить этот файл обратно командой psql.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose exec -T db pg_dump -U notes -d notes --clean --if-exists > backups/notes.sql\ndocker compose exec -T db psql -U notes -d notes < backups/notes.sql",
    "method": "Знак > пишет вывод в файл на компьютере, знак < подаёт файл на вход. Флаг -T отключает терминал, чтобы он не испортил данные.",
    "tests": [
     {
      "check": "has(/docker compose exec (-T db|db -T) pg_dump [^\\n]*>\\s*(\\.\\/)?backups\\/notes\\.sql/)",
      "label": "Копия сохраняется в файл"
     },
     {
      "check": "has(/pg_dump [^\\n<]*--clean/) && has(/pg_dump [^\\n<]*--if-exists/)",
      "label": "В копию добавлено удаление старых таблиц"
     },
     {
      "check": "has(/docker compose exec -T db psql [^\\n]*<\\s*(\\.\\/)?backups\\/notes\\.sql/)",
      "label": "Файл загружается обратно через psql"
     }
    ]
   },
   {
    "q": "Выпустите версию 1.0.0.\n\nЧто нужно написать:\nТри команды: проверить Dockerfile в текущей папке без сборки (--check); собрать образ ghcr.io/anna/notes:1.0.0; отправить его в реестр.",
    "lang": "bash",
    "starter": "",
    "solution": "docker build --check .\ndocker build -t ghcr.io/anna/notes:1.0.0 .\ndocker push ghcr.io/anna/notes:1.0.0",
    "method": "Эту последовательность потом повторит робот в GitHub Actions. Точная версия нужна для отката.",
    "tests": [
     {
      "check": "cmd(\"docker build\", c => c.on(\"check\") && c.pos[0] === \".\")",
      "label": "Dockerfile проверен до сборки"
     },
     {
      "check": "cmd(\"docker build\", c => c.is(\"tag\", \"ghcr.io/anna/notes:1.0.0\") && !c.on(\"check\") && c.pos[0] === \".\")",
      "label": "Собран образ с точной версией"
     },
     {
      "check": "cmd(\"docker push\", c => c.pos[0] === \"ghcr.io/anna/notes:1.0.0\")",
      "label": "Образ отправлен в реестр"
     }
    ]
   },
   {
    "q": "Соберите и запустите весь проект у себя.\n\nЧто сделать:\n1. Создайте все файлы из урока (Caddyfile и compose.prod.yaml пока не нужны).\n2. Создайте пароль и выполните docker compose up -d --build --wait.\n3. Откройте http://localhost:8080 и добавьте три заметки.\n4. Пройдите все проверки из шага 5.\n5. Выполните docker compose down, затем снова up и убедитесь, что заметки на месте.\n6. Сделайте резервную копию, удалите заметку в базе и восстановите её.\n\nРезультат:\nСайт работает, заметки переживают перезапуск, все требования технического задания подтверждены командами.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "mkdir -p secrets backups\nopenssl rand -hex 16 > secrets/db_password.txt\nchmod 700 secrets\ndocker compose up -d --build --wait\ncurl http://localhost:8080/api/health\ndocker compose exec api id -u\ndocker compose down\ndocker compose up -d --wait\ndocker compose exec -T db pg_dump -U notes -d notes --clean --if-exists > backups/notes.sql\ndocker compose exec db psql -U notes -d notes -c \"DELETE FROM notes WHERE id = 1\"\ndocker compose exec -T db psql -U notes -d notes < backups/notes.sql",
    "method": "Если что-то не запускается, идите по порядку из прошлого урока: docker compose ps, logs, код выхода, сеть."
   },
   {
    "q": "Добавьте в проект свою функцию и выпустите версию 1.1.0.\n\nЧто сделать:\n1. Выберите одно: удаление заметок, дата создания или счётчик заметок на странице.\n2. Измените код и проверьте в режиме разработки.\n3. Соберите образ с тегом 1.1.0.\n4. Запустите его: TAG=1.1.0 docker compose up -d --wait api.\n5. Потренируйте откат на прежнюю версию.\n6. Опубликуйте проект на GitHub с файлом README.\n\nРезультат:\nЕсть две версии образа, вы переключаетесь между ними одной командой, а проект открыт в вашем портфолио.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "Пример: счётчик заметок. В app/main.py добавьте\n\n@app.get(\"/count\")\ndef count():\n    with connect() as db:\n        row = db.execute(\"SELECT count(*) FROM notes\").fetchone()\n    return {\"count\": row[0]}\n\nЗатем в терминале:\ndocker build -t ghcr.io/anna/notes:1.0.0 .     (до изменения кода)\ndocker build -t ghcr.io/anna/notes:1.1.0 .     (после изменения)\nTAG=1.1.0 docker compose up -d --wait api\ncurl http://localhost:8080/api/count\nTAG=1.0.0 docker compose up -d --wait api",
    "method": "Если новая функция меняет таблицу, помните об откате базы: сначала добавляйте столбец, а старое удаляйте в одном из следующих выпусков."
   }
  ],
  "quiz": [
   {
    "q": "Почему порт опубликован только у proxy?",
    "o": [
     "Остальным достаточно внутренних сетей, а снаружи меньше точек атаки",
     "Docker разрешает только один порт",
     "База не умеет работать с портами",
     "Так быстрее сборка"
    ],
    "a": 0,
    "e": "Контейнеры общаются по именам без публикации портов."
   },
   {
    "q": "Зачем api состоит в двух сетях?",
    "o": [
     "Он единственный, кому нужны и прокси, и база",
     "Для скорости",
     "Одной сети не хватает адресов",
     "Этого требует Python"
    ],
    "a": 0,
    "e": "Прокси и база друг друга не видят."
   },
   {
    "q": "Почему HEALTHCHECK использует python, а не curl?",
    "o": [
     "curl платный",
     "Python быстрее",
     "curl не умеет HTTP",
     "В образе slim нет curl, а Python уже есть"
    ],
    "a": 3,
    "e": "Лишняя утилита увеличила бы образ."
   },
   {
    "q": "Что случится, если на файл пароля поставить chmod 600 и работать в контейнере от номера 10001?",
    "o": [
     "Ничего",
     "Файл удалится",
     "Программа не сможет прочитать секрет",
     "Пароль станет пустым"
    ],
    "a": 2,
    "e": "Файл подключается с правами компьютера."
   },
   {
    "q": "Что делает !reset null у build?",
    "o": [
     "Удаляет образ",
     "Убирает раздел build из итоговой конфигурации",
     "Пересобирает образ",
     "Очищает том"
    ],
    "a": 1,
    "e": "На сервере остаётся только готовый образ."
   },
   {
    "q": "Что будет, если на сервере не задать TAG?",
    "o": [
     "Compose остановится с ошибкой",
     "Запустится latest",
     "Запустится случайная версия",
     "Удалится база"
    ],
    "a": 0,
    "e": "Запись :? делает переменную обязательной."
   },
   {
    "q": "Зачем косая черта в proxy_pass http://api:8000/?",
    "o": [
     "Чтобы отрезать /api от адреса",
     "Для красоты",
     "Чтобы включить HTTPS",
     "Чтобы открыть порт"
    ],
    "a": 0,
    "e": "Программа получает /notes, а не /api/notes."
   },
   {
    "q": "Когда выполнится init.sql?",
    "o": [
     "Только при первом запуске с пустым томом",
     "При каждом запуске",
     "При сборке образа",
     "При остановке"
    ],
    "a": 0,
    "e": "В готовую базу изменения вносят миграциями."
   },
   {
    "q": "Как откатить сервис на прежнюю версию?",
    "o": [
     "Удалить том",
     "Переустановить Docker",
     "Переписать Dockerfile",
     "Вернуть старый TAG и выполнить docker compose up -d --wait"
    ],
    "a": 3,
    "e": "Старый образ ещё на диске или в реестре."
   },
   {
    "q": "Что проверить в первую очередь после создания резервной копии?",
    "o": [
     "Что из неё можно восстановиться",
     "Цвет файла",
     "Дату в имени",
     "Число строк в compose.yaml"
    ],
    "a": 0,
    "e": "Копия, которую не проверяли, может оказаться пустой."
   }
  ]
 }
]);
