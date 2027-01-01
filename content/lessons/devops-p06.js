addLessons("devops", [
 {
  "id": "do-5-4",
  "body": "## Kubernetes: что мы уже знаем\nВ курсе Docker вы узнали главное: Deployment держит нужное число Pod, Service даёт им общий адрес, а `kubectl apply -f` отправляет файлы в кластер. Теперь соберём из этого систему, которую не страшно обновлять в рабочий день.\n\n### Как думает Kubernetes\nВы записываете **желаемое состояние**, а программы-**контроллеры** без остановки сравнивают его с действительностью и исправляют разницу:\n```python\ndef reconcile(want, pods):\n    \"\"\"Один шаг контроллера: что сделать, чтобы копий стало want.\"\"\"\n    if len(pods) < want:\n        return f\"создать {want - len(pods)}\"\n    if len(pods) > want:\n        return f\"удалить {len(pods) - want}\"\n    return \"ничего не делать\"\n\nprint(reconcile(3, [\"a\", \"b\", \"c\"]))\nprint(reconcile(3, [\"a\"]))        # сломался узел, две копии пропали\nprint(reconcile(2, [\"a\", \"b\", \"c\"]))\n# ничего не делать\n# создать 2\n# удалить 1\n```\nПоэтому удалять Pod руками безопасно: появится новый. И поэтому же бесполезно чинить что-то внутри Pod: исправление исчезнет вместе с ним. Меняют **описание**.\n\n### Из чего состоит кластер\n- **API-сервер** принимает все запросы, в том числе от `kubectl`;\n- **etcd** — база, где лежат описания;\n- **планировщик** выбирает узел для нового Pod;\n- **kubelet** на каждом узле запускает контейнеры и проверяет их.\n\nНовая версия Kubernetes выходит примерно раз в четыре месяца, поддерживают три последние. В декабре 2026 года вышла 1.38. В управляемом кластере (EKS, GKE, AKS) первые две части обслуживает провайдер.\n\n## Pod, Deployment, Service\nВот Deployment, близкий к настоящему:\n```yaml\napiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: shop\n  namespace: shop\nspec:\n  replicas: 3\n  strategy:\n    rollingUpdate:\n      maxUnavailable: 0\n      maxSurge: 1\n  selector:\n    matchLabels: { app: shop }\n  template:\n    metadata:\n      labels: { app: shop }\n    spec:\n      terminationGracePeriodSeconds: 40\n      securityContext:\n        runAsNonRoot: true\n        runAsUser: 10001\n      containers:\n        - name: web\n          image: ghcr.io/anna/shop:1.4.2\n          ports:\n            - containerPort: 8000\n          envFrom:\n            - configMapRef: { name: shop-config }\n            - secretRef: { name: shop-secret }\n          readinessProbe:\n            httpGet: { path: /ready, port: 8000 }\n            periodSeconds: 5\n          resources:\n            requests: { cpu: 200m, memory: 256Mi }\n            limits: { memory: 512Mi }\n          lifecycle:\n            preStop:\n              sleep: { seconds: 5 }\n```\n\n### Обновление без простоя\nПри смене образа Deployment создаёт новую группу Pod и постепенно переливает копии из старой:\n- `maxUnavailable: 0` — готовых копий никогда не меньше трёх;\n- `maxSurge: 1` — на время обновления можно держать одну лишнюю.\n\nНовый Pod готов — убирается один старый, и так по кругу. По умолчанию оба числа равны 25 %: лишние округляются вверх, недоступные — вниз. Если новая версия не становится готовой, обновление просто остановится, а старые копии продолжат работать.\n\nОстановка тоже продумана. Pod получает сигнал SIGTERM и время `terminationGracePeriodSeconds`, потом SIGKILL. Пауза в `preStop` нужна потому, что остальные узлы узнают об уходе Pod не мгновенно: 5 секунд он ещё принимает опоздавшие запросы.\n\nОбраз указывайте точной версией. С тегом `latest` Kubernetes не заметит новой сборки: текст описания не изменился.\n\n### Service и имена\nВиды Service:\n- **ClusterIP** — адрес внутри кластера, вид по умолчанию;\n- **NodePort** — порт на каждом узле;\n- **LoadBalancer** — просит у облака балансировщик с внешним адресом. Каждый стоит денег.\n\nИмя `shop` работает в том же пространстве имён, а из чужого пишут `shop.shop.svc.cluster.local`: служба, пространство. Service отправляет запросы только тем Pod, у которых совпали метки **и** прошла проверка готовности.\n\nБазы данных обычно запускают не через Deployment, а через **StatefulSet**: у его Pod постоянные имена и диски. Проще и надёжнее взять управляемую базу снаружи. Разовая работа, например миграция, — это **Job**, работа по расписанию — **CronJob**.\n\n## Ingress: вход снаружи\nОдин балансировщик может обслужить много сайтов. **Ingress** описывает правила: какой адрес какому Service.\n```yaml\napiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: shop\n  namespace: shop\nspec:\n  ingressClassName: traefik\n  tls:\n    - hosts: [shop.example.com]\n      secretName: shop-tls\n  rules:\n    - host: shop.example.com\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: shop\n                port: { number: 80 }\n```\nСам по себе Ingress — только запись. Выполняет её **контроллер**, который ставят отдельно: Traefik, контроллер облака и другие. Нет контроллера — правила есть, а сайт не открывается. Сертификат в Secret `shop-tls` обычно получает и продлевает программа **cert-manager**.\n\nВ старых статьях почти всегда ставят `ingress-nginx`. Этот контроллер **закрыт в марте 2026 года**, и исправлений безопасности больше нет. Сам вид Ingress поддерживается, но новых возможностей не получает.\n\nЗамена — **Gateway API**. В нём две роли: администратор создаёт `Gateway` (порт, сертификат), а разработчик — `HTTPRoute`:\n```yaml\napiVersion: gateway.networking.k8s.io/v1\nkind: HTTPRoute\nmetadata:\n  name: shop\nspec:\n  parentRefs:\n    - name: public\n  hostnames: [shop.example.com]\n  rules:\n    - backendRefs:\n        - name: shop\n          port: 80\n```\nДля нового кластера выбирайте его.\n\n## ConfigMap и Secret\nОбраз один для всех сред, а настройки разные. Обычные лежат в **ConfigMap**, тайные — в **Secret**:\n```yaml\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: shop-config\ndata:\n  LOG_LEVEL: info\n  WORKERS: \"4\"\n---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: shop-secret\nstringData:\n  DATABASE_URL: postgresql://shop:CHANGE_ME@db.example.com/shop\n```\n- Все значения — строки, поэтому `\"4\"` в кавычках.\n- `envFrom` превращает каждый ключ в переменную окружения. Ещё настройки подключают файлами, через `volumes`.\n- В `stringData` пишут обычный текст, а хранится он в поле `data` в виде base64. Это **не шифрование**: `echo czNjcmV0 | base64 -d` напечатает `s3cret`.\n\nИзменили ConfigMap — переменные в работающих Pod остались прежними: они читаются при запуске. Нужен перезапуск: `kubectl rollout restart deployment/shop`.\n\nНастоящие секреты держат во внешнем хранилище, а в кластер их переносит программа, например External Secrets Operator. В Git кладут только зашифрованное. Право читать Secret выдают немногим через **RBAC** — правила доступа Kubernetes.\n\n## Пробы\n- **startupProbe** — запустилась ли программа. Пока она не прошла, две другие не работают. Нужна тем, кто стартует долго.\n- **readinessProbe** — можно ли слать запросы. Не прошла — Pod убрали из Service, но **не тронули**.\n- **livenessProbe** — не завис ли процесс. Не прошла — контейнер **перезапустили**.\n\n```yaml\nstartupProbe:\n  httpGet: { path: /live, port: 8000 }\n  periodSeconds: 5\n  failureThreshold: 24\nlivenessProbe:\n  httpGet: { path: /live, port: 8000 }\n  periodSeconds: 10\n  failureThreshold: 3\n```\nЗдесь на запуск дано 24 × 5 = 120 секунд, а зависание заметят примерно за 30.\n\nГлавная ошибка — проверять базу в **liveness**. База моргнула на минуту, и Kubernetes перезапустил все копии разом: маленькая беда стала большой. В `/live` отвечайте просто «я жив», а подключения проверяйте в `/ready`.\n\n## Масштабирование\n**requests** — сколько ресурсов Pod забронировал. По ним планировщик ищет узел. **limits** — потолок: за память сверх предела контейнер убивают (`OOMKilled`), а процессор лишь притормаживают.\n\n**HorizontalPodAutoscaler** (HPA) меняет число копий по нагрузке:\n```yaml\napiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata:\n  name: shop\nspec:\n  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: shop }\n  minReplicas: 3\n  maxReplicas: 10\n  metrics:\n    - type: Resource\n      resource:\n        name: cpu\n        target: { type: Utilization, averageUtilization: 70 }\n```\nФормула простая: новое число = текущее × нагрузка / цель, с округлением вверх. Если 3 копии загружены на 140 % от requests при цели 70 %, станет 3 × 140 / 70 = 6. При отклонении в пределах 10 % ничего не меняется, а уменьшать число копий HPA по умолчанию решается только через 5 минут спокойствия. Ему нужны `metrics-server` и заданные `requests`. Поле `replicas` при этом из файла убирают: иначе каждый `apply` сбросит число копий.\n\nЕсли Pod не помещаются на узлы, **Cluster Autoscaler** или **Karpenter** добавит сами узлы. А **PodDisruptionBudget** с `minAvailable: 2` не даст при обслуживании узлов выселить слишком много копий сразу.\n\n## Helm\nДля тестовой и рабочей среды нужны почти одинаковые файлы. **Helm** превращает их в шаблоны. Пакет Helm называется **чарт** (chart):\n```text\nshop/\n  Chart.yaml            имя и версия чарта\n  values.yaml           значения по умолчанию\n  templates/            шаблоны манифестов\n```\n```text\n# templates/deployment.yaml (часть)\nspec:\n  replicas: {{ .Values.replicas }}\n  template:\n    spec:\n      containers:\n        - name: web\n          image: \"{{ .Values.image.repository }}:{{ .Values.image.tag }}\"\n```\n```yaml\n# values.yaml\nreplicas: 1\nimage:\n  repository: ghcr.io/anna/shop\n  tag: \"1.4.2\"\n```\n```bash\nhelm lint ./shop\nhelm template shop ./shop -f values-prod.yaml      # показать готовый YAML\nhelm upgrade --install shop ./shop -n shop --create-namespace \\\n  -f values-prod.yaml --set image.tag=1.5.0 --rollback-on-failure --timeout 5m\nhelm history shop -n shop\nhelm rollback shop 3 -n shop                       # вернуться к ревизии 3\n```\n`upgrade --install` подходит и для первой установки, и для обновления. `--rollback-on-failure` дождётся готовности и при неудаче вернёт прошлую версию; в Helm 3 этот ключ назывался `--atomic`. Поздние значения сильнее ранних: `values.yaml`, затем `-f`, затем `--set`. Берите Helm 4: третья версия получает исправления только до 10 февраля 2027 года.\n\nЧужие программы тоже ставят чартами, но перед установкой читают, что внутри.\n\n## Когда не работает\nИдите по цепочке снаружи внутрь:\n```bash\nkubectl get pods -n shop                        # состояние и число перезапусков\nkubectl describe pod ИМЯ -n shop                # события внизу\nkubectl logs ИМЯ -n shop --previous             # журнал упавшего контейнера\nkubectl get endpointslices -n shop              # кого видит Service\nkubectl get events -n shop --sort-by=.lastTimestamp\n```\nСписок адресов пуст — не совпали метки или Pod не готов.\n\n## Итоги\n- Вы описываете желаемое, контроллеры приводят к нему кластер.\n- Плавное обновление держится на readiness, `maxUnavailable` и мягкой остановке.\n- Внешние запросы принимает Gateway API или Ingress с контроллером.\n- Secret — это base64, а не шифр.\n- liveness не проверяет базу.\n- Helm собирает шаблоны, значения и историю выпусков.",
  "tasks": [
   {
    "q": "Опишите настройки программы для Kubernetes.\n\nЧто нужно написать:\nДва объекта в одном файле. ConfigMap с именем api-config: ключи LOG_LEVEL со значением info и MAX_ITEMS со значением 50 (строкой). Secret с именем api-secret: ключ API_TOKEN со значением CHANGE_ME, записанным обычным текстом (поле stringData).",
    "lang": "yaml",
    "starter": "",
    "solution": "apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: api-config\ndata:\n  LOG_LEVEL: info\n  MAX_ITEMS: \"50\"\n---\napiVersion: v1\nkind: Secret\nmetadata:\n  name: api-secret\nstringData:\n  API_TOKEN: CHANGE_ME",
    "method": "Значения ConfigMap — только строки: число 50 без кавычек кластер отклонит с ошибкой. Поле stringData избавляет от ручного кодирования в base64. Строка --- разделяет объекты. Настоящий токен в такой файл не пишут, если файл попадёт в Git.",
    "tests": [
     {
      "check": "kind(\"ConfigMap\", \"api-config\").apiVersion === \"v1\" && kind(\"ConfigMap\", \"api-config\").data.LOG_LEVEL === \"info\"",
      "label": "ConfigMap api-config с LOG_LEVEL"
     },
     {
      "check": "kind(\"ConfigMap\", \"api-config\").data.MAX_ITEMS === \"50\"",
      "label": "MAX_ITEMS записан строкой"
     },
     {
      "check": "kind(\"Secret\", \"api-secret\").apiVersion === \"v1\" && kind(\"Secret\", \"api-secret\").stringData.API_TOKEN === \"CHANGE_ME\" && !kind(\"ConfigMap\", \"api-config\").data.API_TOKEN",
      "label": "Secret api-secret с обычным текстом в stringData"
     }
    ]
   },
   {
    "q": "Помогите Service найти свои Pod. Pod получает запросы, если у него есть все метки из селектора с теми же значениями и он готов.\n\nВходные данные:\nПервая строка — селектор: метки ключ=значение через пробел (от 1 до 5).\nВторая строка — число Pod n (от 1 до 100).\nДалее n строк: имя Pod, слово ready или notready, затем его метки ключ=значение через пробел (меток может не быть).\n\nВыходные данные:\nИмена подходящих Pod в порядке ввода, каждое на своей строке. Если их нет, выведите «Нет адресов: не готовы», когда метки у кого-то совпали, или «Нет адресов: метки не совпали», когда не совпали ни у кого.",
    "lang": "python",
    "starter": "",
    "solution": "selector = set(input().split())\nmatched = 0\nready = []\nfor _ in range(int(input())):\n    name, state, *labels = input().split()\n    if selector <= set(labels):\n        matched += 1\n        if state == \"ready\":\n            ready.append(name)\nif ready:\n    print(\"\\n\".join(ready))\nelif matched:\n    print(\"Нет адресов: не готовы\")\nelse:\n    print(\"Нет адресов: метки не совпали\")",
    "method": "Селектор — подмножество меток Pod, поэтому подходит сравнение множеств <=. Лишние метки не мешают. Две причины пустого списка разные: в первом случае смотрят readinessProbe и журнал, во втором сверяют текст меток.",
    "tests": [
     {
      "input": "app=shop\n4\nshop-1 ready app=shop ver=1\nshop-2 notready app=shop\nmail-1 ready app=mail\nshop-3 ready app=shop",
      "expected": "shop-1\nshop-3"
     },
     {
      "input": "app=shop tier=web\n2\na ready app=shop\nb ready tier=web",
      "expected": "Нет адресов: метки не совпали"
     },
     {
      "input": "app=api\n1\napi-1 notready app=api",
      "expected": "Нет адресов: не готовы"
     }
    ]
   },
   {
    "q": "Посчитайте границы при плавном обновлении. maxSurge и maxUnavailable заданы числом или процентом от числа копий. Процент для maxSurge округляют вверх, для maxUnavailable — вниз. Если после этого оба числа равны нулю, maxUnavailable становится равным 1.\n\nВходные данные:\nОдна строка: число копий (от 1 до 1000), maxSurge и maxUnavailable через пробел, например 4 25% 1.\n\nВыходные данные:\nДве строки: «Всего не больше: N» — копии плюс maxSurge; «Готовых не меньше: M» — копии минус maxUnavailable.",
    "lang": "python",
    "starter": "",
    "solution": "replicas, surge, unavailable = input().split()\nreplicas = int(replicas)\n\ndef count(value, up):\n    if value.endswith(\"%\"):\n        part = replicas * int(value[:-1])\n        return (part + 99) // 100 if up else part // 100\n    return int(value)\n\ns = count(surge, True)\nu = count(unavailable, False)\nif s == 0 and u == 0:\n    u = 1\nprint(\"Всего не больше:\", replicas + s)\nprint(\"Готовых не меньше:\", replicas - u)",
    "method": "Округление вверх без дробей: прибавить 99 и разделить нацело на 100. Разные направления выбраны ради безопасности: лишних копий можно чуть больше, а недоступных — только меньше. Если оба числа нулевые, обновление не сдвинулось бы с места.",
    "tests": [
     {
      "input": "4 25% 25%",
      "expected": "Всего не больше: 5\nГотовых не меньше: 3"
     },
     {
      "input": "3 25% 25%",
      "expected": "Всего не больше: 4\nГотовых не меньше: 3"
     },
     {
      "input": "10 0 5%",
      "expected": "Всего не больше: 10\nГотовых не меньше: 9"
     }
    ]
   },
   {
    "q": "Допишите Deployment так, чтобы обновление проходило без простоя.\n\nЧто нужно написать:\nПолный Deployment: во время обновления готовых копий не меньше, чем replicas, и не больше одной лишней; readinessProbe — HTTP на путь /ready и порт 8000; livenessProbe — HTTP на путь /live и порт 8000; время на мягкую остановку — 60 секунд.",
    "lang": "yaml",
    "starter": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 3\n  selector:\n    matchLabels:\n      app: api\n  template:\n    metadata:\n      labels:\n        app: api\n    spec:\n      containers:\n        - name: api\n          image: ghcr.io/anna/api:2.1.0\n          ports:\n            - containerPort: 8000",
    "solution": "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: api\nspec:\n  replicas: 3\n  strategy:\n    type: RollingUpdate\n    rollingUpdate:\n      maxUnavailable: 0\n      maxSurge: 1\n  selector:\n    matchLabels:\n      app: api\n  template:\n    metadata:\n      labels:\n        app: api\n    spec:\n      terminationGracePeriodSeconds: 60\n      containers:\n        - name: api\n          image: ghcr.io/anna/api:2.1.0\n          ports:\n            - containerPort: 8000\n          readinessProbe:\n            httpGet:\n              path: /ready\n              port: 8000\n          livenessProbe:\n            httpGet:\n              path: /live\n              port: 8000",
    "method": "strategy относится к Deployment, поэтому стоит рядом с replicas. Время остановки и пробы относятся к Pod и контейнеру и лежат внутри template. Адреса проб разные: /ready может проверять базу, а /live отвечает только за сам процесс.",
    "tests": [
     {
      "check": "(s => (s.type === undefined || s.type === \"RollingUpdate\") && /^0%?$/.test(String(s.rollingUpdate.maxUnavailable)) && s.rollingUpdate.maxSurge === 1)(kind(\"Deployment\", \"api\").spec.strategy) && kind(\"Deployment\", \"api\").spec.replicas === 3",
      "label": "Стратегия: maxUnavailable 0, maxSurge 1"
     },
     {
      "check": "(c => c.readinessProbe.httpGet.path === \"/ready\" && c.livenessProbe.httpGet.path === \"/live\" && [c.readinessProbe, c.livenessProbe].every(p => p.httpGet.port === 8000 || (c.ports || []).some(x => x.name && x.name === p.httpGet.port)))(kind(\"Deployment\", \"api\").spec.template.spec.containers[0])",
      "label": "Пробы смотрят на разные адреса"
     },
     {
      "check": "kind(\"Deployment\", \"api\").spec.template.spec.terminationGracePeriodSeconds === 60",
      "label": "На остановку дано 60 секунд"
     }
    ]
   },
   {
    "q": "Откройте программу наружу.\n\nЧто нужно написать:\nIngress с именем api: класс traefik; сайт api.example.com; все пути, начиная с / (вид Prefix), ведут на Service api, порт 80; HTTPS для этого сайта с сертификатом из Secret api-tls.",
    "lang": "yaml",
    "starter": "",
    "solution": "apiVersion: networking.k8s.io/v1\nkind: Ingress\nmetadata:\n  name: api\nspec:\n  ingressClassName: traefik\n  tls:\n    - hosts:\n        - api.example.com\n      secretName: api-tls\n  rules:\n    - host: api.example.com\n      http:\n        paths:\n          - path: /\n            pathType: Prefix\n            backend:\n              service:\n                name: api\n                port:\n                  number: 80",
    "method": "ingressClassName выбирает контроллер: без него объект может остаться без внимания. Имя сайта пишут дважды: в rules для выбора правила и в tls для выбора сертификата. Порт здесь — порт Service, а не контейнера.",
    "tests": [
     {
      "check": "kind(\"Ingress\", \"api\").apiVersion === \"networking.k8s.io/v1\" && kind(\"Ingress\", \"api\").spec.ingressClassName === \"traefik\"",
      "label": "Ingress с классом traefik"
     },
     {
      "check": "kind(\"Ingress\", \"api\").spec.rules.some(r => r.host === \"api.example.com\" && r.http.paths.some(p => p.path === \"/\" && p.pathType === \"Prefix\" && p.backend.service.name === \"api\" && p.backend.service.port.number === 80))",
      "label": "Сайт ведёт на Service api, порт 80"
     },
     {
      "check": "kind(\"Ingress\", \"api\").spec.tls.some(t => t.secretName === \"api-tls\" && t.hosts.includes(\"api.example.com\"))",
      "label": "HTTPS с сертификатом api-tls"
     }
    ]
   },
   {
    "q": "Повторите расчёт HPA. Новое число копий = текущее × нагрузка / цель, с округлением вверх. Если отношение нагрузки к цели отличается от 1 не больше чем на 0.1, число копий не меняют. Результат всегда ограничен минимумом и максимумом.\n\nВходные данные:\nПервая строка — текущее число копий, цель в процентах, минимум и максимум через пробел (целые числа от 1).\nВторая строка — замеры средней нагрузки в процентах через пробел (целые числа от 0). Они применяются по очереди, каждый — к уже изменённому числу копий.\n\nВыходные данные:\nДля каждого замера — число копий после него, каждое на своей строке.",
    "lang": "python",
    "starter": "",
    "solution": "current, target, low, high = map(int, input().split())\nfor load in map(int, input().split()):\n    if abs(load - target) * 10 > target:\n        current = -(-current * load // target)\n    current = max(low, min(high, current))\n    print(current)",
    "method": "Чтобы не зависеть от точности дробей, сравнение умножено на 10 и на цель: получаются целые числа. Запись -(-a // b) делит с округлением вверх. Настоящий HPA ещё выжидает перед уменьшением, чтобы число копий не прыгало туда и обратно.",
    "tests": [
     {
      "input": "3 70 3 10\n140 75 20",
      "expected": "6\n6\n3"
     },
     {
      "input": "2 50 1 5\n300 0",
      "expected": "5\n1"
     },
     {
      "input": "4 80 2 20\n88 89 72",
      "expected": "4\n5\n5"
     }
    ]
   },
   {
    "q": "Включите автоматическое масштабирование.\n\nЧто нужно написать:\nHorizontalPodAutoscaler (autoscaling/v2) с именем api для Deployment api: от 2 до 8 копий, цель — средняя загрузка процессора 60 процентов от запрошенного.",
    "lang": "yaml",
    "starter": "",
    "solution": "apiVersion: autoscaling/v2\nkind: HorizontalPodAutoscaler\nmetadata:\n  name: api\nspec:\n  scaleTargetRef:\n    apiVersion: apps/v1\n    kind: Deployment\n    name: api\n  minReplicas: 2\n  maxReplicas: 8\n  metrics:\n    - type: Resource\n      resource:\n        name: cpu\n        target:\n          type: Utilization\n          averageUtilization: 60",
    "method": "scaleTargetRef указывает, чьим числом копий управлять. Проценты считаются от requests, поэтому у контейнера обязательно должен быть задан requests.cpu. Минимум 2 сохраняет работу, если один Pod перезапускается.",
    "tests": [
     {
      "check": "(h => h.apiVersion === \"autoscaling/v2\" && h.spec.scaleTargetRef.kind === \"Deployment\" && h.spec.scaleTargetRef.name === \"api\" && h.spec.scaleTargetRef.apiVersion === \"apps/v1\")(kind(\"HorizontalPodAutoscaler\", \"api\"))",
      "label": "HPA управляет Deployment api"
     },
     {
      "check": "kind(\"HorizontalPodAutoscaler\", \"api\").spec.minReplicas === 2 && kind(\"HorizontalPodAutoscaler\", \"api\").spec.maxReplicas === 8",
      "label": "От 2 до 8 копий"
     },
     {
      "check": "kind(\"HorizontalPodAutoscaler\", \"api\").spec.metrics.some(m => m.type === \"Resource\" && m.resource.name === \"cpu\" && m.resource.target.type === \"Utilization\" && m.resource.target.averageUtilization === 60)",
      "label": "Цель — процессор 60 процентов"
     }
    ]
   },
   {
    "q": "Разместите Pod на узлах. Планировщик смотрит на запрошенные ресурсы. Каждый Pod по очереди ставят на узел, где после этого останется больше всего свободной памяти; при равенстве берут узел, который раньше во вводе. Если Pod никуда не помещается по процессору или памяти, он остаётся в состоянии Pending.\n\nВходные данные:\nПервая строка — число узлов k (от 1 до 20).\nДалее k строк: имя узла, свободный процессор в тысячных долях ядра и свободная память в МиБ (целые числа).\nСледующая строка — число Pod n (от 1 до 100).\nДалее n строк: имя Pod, нужный процессор и нужная память в тех же единицах.\n\nВыходные данные:\nДля каждого Pod — строка «имя -> узел» или «имя -> Pending».",
    "lang": "python",
    "starter": "",
    "solution": "nodes = []\nfor _ in range(int(input())):\n    name, cpu, memory = input().split()\n    nodes.append([name, int(cpu), int(memory)])\nfor _ in range(int(input())):\n    pod, cpu, memory = input().split()\n    cpu, memory = int(cpu), int(memory)\n    best = None\n    for node in nodes:\n        if node[1] >= cpu and node[2] >= memory:\n            if best is None or node[2] > best[2]:\n                best = node\n    if best is None:\n        print(f\"{pod} -> Pending\")\n    else:\n        best[1] -= cpu\n        best[2] -= memory\n        print(f\"{pod} -> {best[0]}\")",
    "method": "Память Pod одинакова для всех узлов, поэтому достаточно выбрать узел с наибольшей свободной памятью. Строгое сравнение > сохраняет первый из равных. Планировщик считает requests, а не настоящую загрузку: завышенные requests дают Pending на почти пустых узлах.",
    "tests": [
     {
      "input": "2\nn1 1000 2048\nn2 1000 1024\n3\na 200 1024\nb 200 512\nc 200 2000",
      "expected": "a -> n1\nb -> n1\nc -> Pending"
     },
     {
      "input": "1\nsolo 500 4096\n2\nx 400 100\ny 200 100",
      "expected": "x -> solo\ny -> Pending"
     },
     {
      "input": "2\nn1 1000 1000\nn2 1000 1000\n3\na 100 100\nb 100 100\nc 100 100",
      "expected": "a -> n1\nb -> n2\nc -> n1"
     }
    ]
   },
   {
    "q": "Выпустите новую версию через Helm и подготовьте откат.\n\nЧто нужно написать:\nДве команды. Первая: установить или обновить выпуск api из папки ./chart в пространстве имён prod, взять значения из файла values-prod.yaml, задать image.tag=2.2.0 и автоматически вернуть прошлую версию при неудаче. Вторая: вернуть выпуск api в пространстве prod к ревизии 7.",
    "lang": "bash",
    "starter": "",
    "solution": "helm upgrade --install api ./chart -n prod -f values-prod.yaml --set image.tag=2.2.0 --rollback-on-failure\nhelm rollback api 7 -n prod",
    "method": "Одна команда upgrade --install годится и для первого раза, и для всех следующих, поэтому её удобно писать в конвейере. Ключ --rollback-on-failure появился в Helm 4, в Helm 3 он назывался --atomic. Ревизии смотрят командой helm history. Откат возвращает манифесты, но не данные в базе.",
    "tests": [
     {
      "check": "cmds.some(c => /^helm upgrade /.test(c.text) && /( -i| --install)( |$)/.test(c.text) && / api (\\.\\/)?chart\\/?( |$)/.test(c.text) && /( -n[ =]?| --namespace[ =])prod( |$)/.test(c.text))",
      "label": "Установка или обновление api в пространстве prod"
     },
     {
      "check": "cmds.some(c => /^helm upgrade /.test(c.text) && /( -f[ =]?| --values[ =])(\\.\\/)?values-prod\\.yaml( |$)/.test(c.text) && / --set(-string)?[ =]image\\.tag=2\\.2\\.0( |$)/.test(c.text) && / --(rollback-on-failure|atomic)( |$)/.test(c.text))",
      "label": "Значения, версия и возврат при неудаче"
     },
     {
      "check": "cmds.some(c => /^helm rollback /.test(c.text) && / api 7( |$)/.test(c.text) && /( -n[ =]?| --namespace[ =])prod( |$)/.test(c.text))",
      "label": "Откат к ревизии 7"
     }
    ]
   },
   {
    "q": "Разберитесь, что сломалось.\n\nА — контейнеру не хватило памяти, его убили\nБ — не совпали метки Service и Pod\nВ — ни на одном узле нет столько свободных ресурсов, сколько запрошено\nГ — liveness проверяет базу, а база ненадолго отключилась\nД — новая версия не проходит readinessProbe\n\nЧто видно:\n1. Pod в состоянии Pending, в событиях Insufficient memory.\n2. Все копии разом перезапустились, хотя сама программа работала.\n3. Последнее состояние контейнера — OOMKilled.\n4. Обновление остановилось, старые копии работают, новый Pod показывает READY 0/1.\n5. Pod здоровы и готовы, но у Service нет ни одного адреса.\n\nЧто нужно написать:\nПять букв подряд в порядке номеров, например ААААА.",
    "lang": "text",
    "starter": "",
    "solution": "ВГАДБ",
    "method": "Pending — это всегда о размещении. Одновременный перезапуск здоровых копий выдаёт общую зависимость в liveness. OOMKilled — превышен предел памяти. READY 0/1 говорит о готовности: плавное обновление ждёт и бережёт старые копии. Пустой список адресов при готовых Pod — ошибка в селекторе.",
    "tests": [
     {
      "check": "/^в.а..$/.test(code.toLowerCase().replace(/[^а-яё]/g, \"\"))",
      "label": "Размещение и память определены верно (1 и 3)"
     },
     {
      "check": "/^.г.д.$/.test(code.toLowerCase().replace(/[^а-яё]/g, \"\"))",
      "label": "Ошибки проб определены верно (2 и 4)"
     },
     {
      "check": "/^....б$/.test(code.toLowerCase().replace(/[^а-яё]/g, \"\"))",
      "label": "Ошибка Service определена верно (5)"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Вы удалили один Pod, которым управляет Deployment с replicas: 3. Что произойдёт?",
    "o": [
     "Число копий навсегда уменьшится до двух",
     "Deployment удалится вместе со своим Service",
     "Контроллер создаст новый Pod взамен удалённого",
     "Kubernetes запретит удаление работающего Pod"
    ],
    "a": 2,
    "e": "Контроллер сравнивает желаемое число копий с настоящим и создаёт недостающую."
   },
   {
    "q": "Что дают настройки maxUnavailable: 0 и maxSurge: 1?",
    "o": [
     "Сначала появляется готовая новая копия, потом убирается старая",
     "Все старые копии удаляются сразу, затем стартуют новые",
     "Обновление запрещено, пока работает хотя бы одна копия",
     "Одновременно обновляются все копии на одном узле"
    ],
    "a": 0,
    "e": "Готовых копий никогда не меньше заданного числа, а лишняя на время обновления только одна."
   },
   {
    "q": "Почему тег latest плох для Deployment?",
    "o": [
     "Kubernetes не умеет скачивать образы с таким тегом",
     "Описание не меняется, и новая сборка останется незамеченной",
     "Образы с тегом latest всегда занимают больше места",
     "С таким тегом нельзя указать порт контейнера"
    ],
    "a": 1,
    "e": "Обновление запускает изменение шаблона Pod. Точная версия делает выпуск и откат понятными."
   },
   {
    "q": "Объект Ingress создан, но сайт не открывается. Что проверить первым?",
    "o": [
     "Записан ли пароль базы в ConfigMap программы",
     "Собран ли образ программы с тегом latest",
     "Установлен ли в кластере контроллер Ingress",
     "Включён ли Docker Engine на ноутбуке разработчика"
    ],
    "a": 2,
    "e": "Ingress — только правила. Принимает запросы и выполняет эти правила контроллер."
   },
   {
    "q": "Что верно про ingress-nginx в начале 2027 года?",
    "o": [
     "Это единственный контроллер, который умеет HTTPS",
     "Он встроен в Kubernetes и ставится сам",
     "Он закрыт и не получает исправлений безопасности",
     "Он стал новым названием для Gateway API"
    ],
    "a": 2,
    "e": "Проект закрыт в марте 2026 года. Берут другой контроллер или Gateway API."
   },
   {
    "q": "Вы изменили значение в ConfigMap, подключённом через envFrom. Когда программа его увидит?",
    "o": [
     "Сразу: переменные окружения обновляются на лету",
     "Через минуту, когда kubelet обновит переменные",
     "После перезапуска Pod, например через rollout restart",
     "Никогда: нужно собрать новый образ программы"
    ],
    "a": 2,
    "e": "Переменные окружения читаются при запуске контейнера и потом не меняются."
   },
   {
    "q": "Что можно сказать о значениях в обычном Secret?",
    "o": [
     "Они зашифрованы паролем того, кто создал Secret",
     "Они лишь закодированы в base64, прочитать их легко",
     "Их не видит никто, даже администратор кластера",
     "Они хранятся только внутри образа контейнера"
    ],
    "a": 1,
    "e": "Base64 раскрывается одной командой. Защищают права доступа, шифрование хранилища и внешние хранилища секретов."
   },
   {
    "q": "Чем отличается неудача readinessProbe от неудачи livenessProbe?",
    "o": [
     "При первой контейнер удаляют, при второй убирают весь узел",
     "При первой Pod не получает запросов, при второй контейнер перезапускают",
     "Ничем: обе пробы всегда приводят к перезапуску контейнера",
     "При первой уменьшают память, при второй уменьшают процессор"
    ],
    "a": 1,
    "e": "Готовность решает, слать ли запросы. Живость решает, не пора ли перезапустить процесс."
   },
   {
    "q": "4 копии загружены на 90 % при цели 60 %. Сколько копий сделает HPA, если максимум 10?",
    "o": [
     "4",
     "9",
     "10",
     "6"
    ],
    "a": 3,
    "e": "4 × 90 / 60 = 6. Отклонение больше 10 %, поэтому число копий изменится."
   },
   {
    "q": "Что делает helm upgrade --install?",
    "o": [
     "Обновляет саму программу Helm до новой версии",
     "Обновляет выпуск, а если его ещё нет — устанавливает",
     "Устанавливает новые узлы и обновляет Kubernetes",
     "Скачивает чарт, но ничего не меняет в кластере"
    ],
    "a": 1,
    "e": "Одна команда для первого и всех следующих выпусков удобна в конвейере."
   }
  ]
 },
 {
  "id": "do-6-1",
  "body": "## Что мы построим\nЭто итоговый урок. Мы возьмём небольшое приложение «Заметки» на Flask с базой PostgreSQL и проведём его от пустого сервера до работы, которую можно спокойно оставить на ночь. Каждая часть вам знакома, новое здесь — как они соединяются.\n```text\nпосетитель → Nginx (HTTPS) → notes@8001, notes@8002 → PostgreSQL\n                                                        ↓\nGitHub Actions → новая версия          копия каждую ночь → чужое хранилище\nмонитор на другом сервере → проверяет сайт снаружи → пишет вам\n```\nНам хватит одного сервера с 2 ГБ памяти. Kubernetes здесь лишний: он добавит работы, но не решит ни одной нашей задачи.\n\n### Сначала обещания\nДо первой команды ответьте на три вопроса и запишите ответы в `README.md`:\n- **Доступность** (SLO): например, 99,5 % в месяц. За 30 дней это 3 часа 36 минут простоя.\n- **RPO**: сколько данных можно потерять. У нас — сутки.\n- **RTO**: за сколько нужно подняться. У нас — 2 часа.\n\nОт ответов зависит всё остальное. Если потеря суток недопустима, ночной копии мало, нужен журнал WAL. Если два часа простоя — катастрофа, нужен второй сервер.\n\n### Приложение готово к работе\nМинимум, который оно обязано уметь:\n- настройки берёт из переменных окружения, секретов в коде нет;\n- пишет журнал в стандартный вывод, а не в свой файл;\n- отвечает на `/live` и `/ready`;\n- зависимости закреплены в `requirements.txt` с точными версиями.\n\n```python\nimport os\nfrom flask import Flask, jsonify\n\napp = Flask(__name__)\n\ndef database_ok():\n    # в проекте здесь запрос SELECT 1 с коротким ожиданием\n    return os.environ.get(\"DEMO_DB\", \"up\") == \"up\"\n\n@app.get(\"/live\")\ndef live():\n    return jsonify(status=\"ok\")\n\n@app.get(\"/ready\")\ndef ready():\n    if database_ok():\n        return jsonify(status=\"ok\")\n    return jsonify(status=\"нет базы\"), 503\n\nclient = app.test_client()\nprint(client.get(\"/ready\").status_code)\nos.environ[\"DEMO_DB\"] = \"down\"\nprint(client.get(\"/ready\").status_code, client.get(\"/live\").status_code)\n# 200\n# 503 200\n```\nБез базы программа жива, но не готова. По `/ready` выпуск поймёт, что новая версия действительно работает.\n\n## Сервер\nUbuntu 24.04, вход под root по ключу. Создаём двух пользователей: `deploy` выкладывает код, `notes` запускает программу. Если взломают программу, изменить свой код она не сможет.\n```bash\nadduser --disabled-password --gecos \"\" deploy\nadduser --system --group --home /srv/notes --no-create-home notes\ninstall -d -m 700 -o deploy -g deploy /home/deploy/.ssh\ninstall -m 600 -o deploy -g deploy deploy_key.pub /home/deploy/.ssh/authorized_keys\n\napt update && apt install -y nginx postgresql python3-venv rsync certbot python3-certbot-nginx unattended-upgrades rclone\ninstall -d -o deploy -g deploy /srv/notes /srv/notes/releases /srv/notes/bin\ninstall -d -m 750 -g deploy /etc/notes\n\nufw allow 22/tcp\nufw allow 80/tcp\nufw allow 443/tcp\nufw --force enable\n```\nПорт 5432 наружу не открываем: база и программа на одной машине. Правило для 22 добавлено **до** включения экрана, иначе вы закроете дверь перед собой. В настройках SSH запретите вход по паролю и под root, но только после того, как проверите вход своим пользователем в соседнем окне.\n\nБаза и секреты:\n```bash\nsudo -u postgres createuser notes\nsudo -u postgres createdb -O notes notes\nsudo -u postgres psql -c \"\\password notes\"\n\ninstall -m 640 -g deploy /dev/null /etc/notes/env\nnano /etc/notes/env\n```\n```text\n# /etc/notes/env\nDATABASE_URL=postgresql://notes:CHANGE_ME@127.0.0.1/notes\nSECRET_KEY=CHANGE_ME\n```\nФайл читают только root и группа `deploy`: ей он нужен для миграций. Если в пароле есть `$`, `&` или пробел, возьмите значение в одинарные кавычки. Сохраните значения ещё и в менеджере паролей: сервер может исчезнуть вместе с этим файлом.\n\nВсе эти команды стоит сразу записать плейбуком Ansible. Он станет половиной вашего плана аварии.\n\n## Служба\nШаблон systemd запускает две копии на разных портах:\n```text\n# /etc/systemd/system/notes@.service\n[Unit]\nDescription=Notes, port %i\nWants=network-online.target\nAfter=network-online.target\n\n[Service]\nUser=notes\nWorkingDirectory=/srv/notes/current\nEnvironmentFile=/etc/notes/env\nExecStart=/srv/notes/current/venv/bin/gunicorn app:app --bind 127.0.0.1:%i --workers 2 --graceful-timeout 30 --no-control-socket\nRestart=always\nRestartSec=2\nTimeoutStopSec=40\nNoNewPrivileges=true\nProtectSystem=strict\nProtectHome=true\nPrivateTmp=true\n\n[Install]\nWantedBy=multi-user.target\n```\nПоследние строки раздела `[Service]` — защита: программа не получит новых прав, весь диск для неё только для чтения, чужие домашние папки не видны. Ключ `--no-control-socket` есть в новых версиях Gunicorn (25.1 и выше): он отключает служебный файл управления, который здесь всё равно некуда записать. Если она хранит загруженные файлы, её папку разрешают строкой `ReadWritePaths=`.\n\n`current` — ссылка на папку нужной версии:\n```text\n/srv/notes/\n  releases/3f2a…/      версия: код и своё окружение venv\n  releases/9c41…/\n  current → releases/9c41…\n  bin/deploy.sh\n```\n```bash\nsystemctl daemon-reload\nsystemctl enable notes@8001 notes@8002     # включить при загрузке\n```\nЗапустит их первый выпуск: пока папки `current` нет, запускать нечего.\n\n## Nginx и HTTPS\n```text\n# /etc/nginx/sites-available/notes\nupstream notes {\n    server 127.0.0.1:8001 max_fails=0;\n    server 127.0.0.1:8002 max_fails=0;\n}\n\nserver {\n    listen 80;\n    server_name notes.example.com;\n    client_max_body_size 10m;\n\n    location / {\n        proxy_pass http://notes;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-For $remote_addr;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}\n```\n```bash\nln -s /etc/nginx/sites-available/notes /etc/nginx/sites-enabled/notes\nnginx -t && systemctl reload nginx\ncertbot --nginx -d notes.example.com\ncertbot renew --dry-run\n```\nЗапись DNS должна указывать на сервер до запуска certbot. Он сам добавит порт 443 и перевод с HTTP. Программе сообщите, что она за одним прокси (в Flask это `ProxyFix`), иначе ссылки в ней начнутся с `http://`.\n\n## CI/CD\nВыпуск делает сценарий на сервере. Его можно запустить и руками, если GitHub недоступен:\n```bash\n#!/usr/bin/env bash\n# /srv/notes/bin/deploy.sh ВЕРСИЯ\nset -euo pipefail\n\nVERSION=\"${1:-}\"\n[[ \"$VERSION\" =~ ^[0-9a-f]{40}$ ]] || { echo \"нужен полный номер коммита\" >&2; exit 2; }\nBASE=/srv/notes\nNEW=\"$BASE/releases/$VERSION\"\nOLD=\"$(readlink \"$BASE/current\" || true)\"\n\nswitch() {\n  ln -sfn \"$1\" \"$BASE/current.new\" || return 1\n  mv -T \"$BASE/current.new\" \"$BASE/current\" || return 1\n  for port in 8001 8002; do\n    sudo systemctl restart \"notes@$port\" || return 1\n    curl -fsS --retry 20 --retry-delay 1 --retry-connrefused \\\n      \"http://127.0.0.1:$port/ready\" > /dev/null || return 1\n  done\n}\n\npython3 -m venv \"$NEW/venv\"\n\"$NEW/venv/bin/pip\" install -q -r \"$NEW/requirements.txt\"\n( cd \"$NEW\"; set -a; . /etc/notes/env; set +a; ./venv/bin/alembic upgrade head )\n\nif ! switch \"$NEW\"; then\n  echo \"новая версия не готова\" >&2\n  if [[ -n \"$OLD\" ]]; then switch \"$OLD\" && echo \"вернули $OLD\" >&2; fi\n  exit 1\nfi\necho \"работает $VERSION\"\n```\n- номер версии проверяется: сценарий не примет случайный текст;\n- `mv -T` заменяет ссылку за одно действие, момента без `current` не бывает;\n- копии перезапускаются **по очереди**: если первая не готова, вторая всё ещё работает на старом коде;\n- при неудаче возвращаемся к прошлой папке, она никуда не делась;\n- внутри `if` настройка `set -e` не действует, поэтому в функции стоят явные `|| return 1`.\n\nОткат кода не откатывает базу. Поэтому миграции делают совместимыми с прошлой версией: сначала добавить, потом перейти, и только в другом выпуске удалить.\n\nПользователю `deploy` разрешаем ровно две команды от root, через `visudo -f /etc/sudoers.d/notes`:\n```text\ndeploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart notes@8001, /usr/bin/systemctl restart notes@8002\n```\nКонвейер проверяет код, копирует его и вызывает сценарий:\n```yaml\nname: CI/CD\non:\n  push:\n    branches: [main]\n  pull_request:\npermissions:\n  contents: read\n\njobs:\n  test:\n    runs-on: ubuntu-latest\n    timeout-minutes: 10\n    steps:\n      - uses: actions/checkout@v7\n      - uses: actions/setup-python@v7\n        with: { python-version: \"3.12\", cache: pip }\n      - run: pip install -r requirements.txt -r requirements-dev.txt\n      - run: ruff check . && pytest -q\n\n  deploy:\n    needs: test\n    if: github.event_name == 'push'\n    runs-on: ubuntu-latest\n    timeout-minutes: 15\n    environment: production\n    concurrency:\n      group: production\n      cancel-in-progress: false\n    steps:\n      - uses: actions/checkout@v7\n      - name: Ключ и отпечаток сервера\n        env:\n          SSH_KEY: ${{ secrets.DEPLOY_KEY }}\n          KNOWN_HOSTS: ${{ secrets.KNOWN_HOSTS }}\n        run: |\n          install -m 700 -d ~/.ssh\n          (umask 077; printf '%s\\n' \"$SSH_KEY\" > ~/.ssh/id_ed25519)\n          printf '%s\\n' \"$KNOWN_HOSTS\" > ~/.ssh/known_hosts\n      - run: rsync -a --delete --exclude .git --exclude venv ./ \"deploy@notes.example.com:/srv/notes/releases/$GITHUB_SHA/\"\n      - run: ssh deploy@notes.example.com \"/srv/notes/bin/deploy.sh $GITHUB_SHA\"\n```\n`concurrency` без отмены пускает выпуски по одному: два сразу испортят друг друга. `--exclude venv` бережёт окружение, если ту же версию выкладывают повторно. В `KNOWN_HOSTS` лежит отпечаток сервера: так конвейер не отдаст код чужой машине. Python в проверке той же версии, что на сервере.\n\nСтарые версии занимают место, поэтому раз в месяц удаляйте всё, кроме последних пяти, но никогда — ту, на которую смотрит `current`.\n\n## Мониторинг\nСервер не может сообщить о собственной смерти, поэтому следим **снаружи**: Prometheus на другой машине или готовый сервис проверки сайтов. Начните с немногих сигналов, каждый из которых требует действия:\n```yaml\ngroups:\n  - name: notes\n    rules:\n      - alert: SiteDown\n        expr: probe_success{job=\"notes-site\"} == 0\n        for: 2m\n        labels: { severity: page }\n        annotations:\n          summary: Сайт не отвечает\n          runbook: \"RUNBOOK.md, раздел «Сайт не отвечает»\"\n      - alert: DiskAlmostFull\n        expr: node_filesystem_avail_bytes{mountpoint=\"/\"} / node_filesystem_size_bytes{mountpoint=\"/\"} < 0.15\n        for: 15m\n        labels: { severity: ticket }\n      - alert: CertificateExpiresSoon\n        expr: probe_ssl_earliest_cert_expiry - time() < 14 * 86400\n        labels: { severity: ticket }\n      - alert: BackupTooOld\n        expr: time() - notes_backup_last_success > 26 * 3600 or absent(notes_backup_last_success)\n        labels: { severity: ticket }\n```\nМетрики `probe_…` даёт **blackbox exporter**: он открывает сайт как посетитель. Метрики диска — **node exporter** на сервере, его порт открывают только для адреса монитора. `severity: page` будит ночью, `ticket` подождёт до утра. `absent` ловит случай, когда метрика не появлялась вовсе: копирование не запустилось ни разу.\n\nПроверьте и сам сигнал: остановите обе копии на три минуты. Пришло сообщение? Непроверенное оповещение не существует.\n\n## Копии\n```bash\n#!/usr/bin/env bash\n# /srv/notes/bin/backup.sh\nset -euo pipefail\nDIR=/var/backups/notes\nFILE=\"$DIR/notes-$(date +%F).dump\"\n\npg_dump -Fc -f \"$FILE.part\" notes\npg_restore --list \"$FILE.part\" > /dev/null\nmv \"$FILE.part\" \"$FILE\"\nrclone copyto \"$FILE\" \"backup:notes-db/$(basename \"$FILE\")\"\nfind \"$DIR\" -name 'notes-*.dump' -mtime +7 -delete\n\nMETRIC=/var/lib/node_exporter/notes_backup.prom\necho \"notes_backup_last_success $(date +%s)\" > \"$METRIC.tmp\"\nmv \"$METRIC.tmp\" \"$METRIC\"\n```\nМетка времени пишется **последней**: любая ошибка раньше остановит сценарий, и монитор заметит старую копию. Файл читает node exporter, которому эту папку указали в настройке `textfile`. Запускает сценарий таймер systemd:\n```text\n# /etc/systemd/system/notes-backup.service\n[Service]\nType=oneshot\nUser=postgres\nExecStart=/srv/notes/bin/backup.sh\n\n# /etc/systemd/system/notes-backup.timer\n[Timer]\nOnCalendar=*-*-* 03:00:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n```\n`Persistent=true` выполнит пропущенный запуск, если ночью сервер был выключен. Включают таймер, а не службу: `systemctl enable --now notes-backup.timer`. Папки копий и метрики заранее создают и отдают пользователю `postgres`.\n\nКлюч доступа к чужому хранилищу должен уметь добавлять файлы, но не удалять. Удалением старых пусть занимаются правила жизни самого хранилища.\n\n## План аварии\nВ три часа ночи думать трудно. Поэтому решения принимают заранее и записывают в `RUNBOOK.md`, копия которого лежит **не на этом сервере**.\n\nПорядок действий при любой беде:\n- **подтвердить** — открыть сайт с телефона, посмотреть на графики;\n- **сообщить** — одна строка пользователям: «видим, чиним, вернёмся с новостями через 30 минут»;\n- **остановить ущерб** — чаще всего откатить последний выпуск. Причину ищут потом;\n- **записывать время** каждого действия;\n- **проверить**, что всё вернулось, и сообщить об этом.\n\nКороткие карточки для частых случаев:\n```text\nСАЙТ НЕ ОТВЕЧАЕТ\n  502                → systemctl status 'notes@*'; journalctl -u notes@8001 -n 50\n  недавно был выпуск → deploy.sh ПРОШЛЫЙ_КОММИТ\n  /ready = 503       → systemctl status postgresql; df -h\n\nДИСК ПОЛОН\n  df -h; du -xh --max-depth=2 / | sort -h | tail\n  journalctl --vacuum-size=500M; удалить старые releases\n  файлы PostgreSQL не трогать!\n\nКЛЮЧ УТЁК\n  отозвать старый, выпустить новый, обновить /etc/notes/env, перезапустить\n  удалить из Git мало: считайте, что его уже скопировали\n```\n\n### Сервер исчез совсем\nСамый важный раздел плана:\n- создать новый сервер и выполнить плейбук;\n- вернуть `/etc/notes/env` из менеджера паролей;\n- скачать последнюю копию и восстановить: `pg_restore --no-owner --role=notes --exit-on-error -d notes ФАЙЛ`;\n- выложить последнюю рабочую версию;\n- сравнить числа: сколько заметок, какая последняя;\n- переключить DNS. Чтобы это было быстро, TTL заранее держат небольшим, например 300 секунд;\n- получить сертификат.\n\nПроведите учение на временном сервере и засеките время. Получилось больше RTO — сократите шаги или честно измените обещание. Повторяйте раз в квартал.\n\n### После аварии\nЧерез день-два пишут **разбор без поиска виноватых**: что случилось, по минутам; почему это стало возможно; что изменим, кто и до какого числа. Вопрос не «кто нажал», а «почему система позволила».\n\n## Перед открытием\n- Вход на сервер только по ключу, обновления безопасности ставятся сами.\n- `curl -I http://…` переводит на HTTPS, продление сертификата проверено.\n- После `reboot` сайт поднялся без вашей помощи.\n- Сломанная версия откатилась автоматически.\n- Оповещение пришло на телефон.\n- Копия восстановлена на другой машине, время записано.\n\nКаждый пункт — не «настроено», а «проверено».\n\n## Итоги\n- Начинают с обещаний: SLO, RPO и RTO.\n- Разные пользователи для выкладки и работы, минимум прав.\n- Выпуск: новая папка, переключение ссылки, проверка `/ready`, возврат.\n- Следят снаружи, и каждый сигнал ведёт к действию.\n- Копия считается копией после пробного восстановления.\n- План аварии пишут и репетируют, пока всё спокойно.",
  "tasks": [
   {
    "q": "Проверьте настройки программы до запуска. Обязательны переменные DATABASE_URL, SECRET_KEY и PORT. DATABASE_URL должна начинаться с postgresql://, SECRET_KEY — содержать не меньше 32 символов, PORT — быть целым числом от 1024 до 65535.\n\nВходные данные:\nПервая строка — число переменных n (от 0 до 50).\nДалее n строк вида ИМЯ=значение; значение может содержать знак = и может быть пустым.\n\nВыходные данные:\nОшибки в порядке DATABASE_URL, SECRET_KEY, PORT, по одной на строке: «ИМЯ: не задана», если переменной нет или она пустая, или «ИМЯ: неверное значение». Если ошибок нет — «Настройки в порядке».",
    "lang": "python",
    "starter": "",
    "solution": "env = {}\nfor _ in range(int(input())):\n    name, value = input().split(\"=\", 1)\n    env[name] = value\n\ndef port_ok(value):\n    return value.isascii() and value.isdigit() and 1024 <= int(value) <= 65535\n\nchecks = {\n    \"DATABASE_URL\": lambda v: v.startswith(\"postgresql://\"),\n    \"SECRET_KEY\": lambda v: len(v) >= 32,\n    \"PORT\": port_ok,\n}\nerrors = []\nfor name, check in checks.items():\n    value = env.get(name, \"\")\n    if not value:\n        errors.append(f\"{name}: не задана\")\n    elif not check(value):\n        errors.append(f\"{name}: неверное значение\")\nprint(\"\\n\".join(errors) if errors else \"Настройки в порядке\")",
    "method": "split с пределом 1 режет строку только по первому знаку =, ведь в адресе базы могут быть другие. Собираем все ошибки сразу, чтобы не исправлять их по одной. Сами значения не печатаем: журнал читают многие, а секрет в нём окажется навсегда.",
    "tests": [
     {
      "input": "3\nDATABASE_URL=postgresql://notes:x@127.0.0.1/notes?sslmode=disable\nSECRET_KEY=0123456789abcdef0123456789abcdef\nPORT=8001",
      "expected": "Настройки в порядке"
     },
     {
      "input": "2\nSECRET_KEY=short\nPORT=80",
      "expected": "DATABASE_URL: не задана\nSECRET_KEY: неверное значение\nPORT: неверное значение"
     },
     {
      "input": "3\nDATABASE_URL=sqlite:///notes.db\nSECRET_KEY=\nPORT=9000",
      "expected": "DATABASE_URL: неверное значение\nSECRET_KEY: не задана"
     }
    ]
   },
   {
    "q": "Опишите службу для программы «Склад».\n\nЧто нужно написать:\nФайл шаблона stock@.service: пользователь stock, рабочая папка /srv/stock/current, переменные из файла /etc/stock/env, запуск /srv/stock/current/venv/bin/gunicorn app:app на адресе 127.0.0.1 и порту, который стоит в имени службы после @. Служба всегда перезапускается после падения и включается вместе с сервером (multi-user.target).",
    "lang": "text",
    "starter": "",
    "solution": "[Unit]\nDescription=Stock, port %i\nAfter=network-online.target\nWants=network-online.target\n\n[Service]\nUser=stock\nWorkingDirectory=/srv/stock/current\nEnvironmentFile=/etc/stock/env\nExecStart=/srv/stock/current/venv/bin/gunicorn app:app --bind 127.0.0.1:%i\nRestart=always\nRestartSec=2\n\n[Install]\nWantedBy=multi-user.target",
    "method": "Метка %i превращается в текст после @: служба stock@8001 займёт порт 8001. Адрес 127.0.0.1 не даёт обойти Nginx снаружи. Секреты лежат в отдельном файле с ограниченным доступом, а не в самой службе, которую может прочитать любой пользователь.",
    "tests": [
     {
      "check": "hasLine(\"User=stock\", \"WorkingDirectory=/srv/stock/current\", \"EnvironmentFile=/etc/stock/env\", \"[Service]\")",
      "label": "Пользователь, папка и файл переменных"
     },
     {
      "check": "lines.some(l => /^ExecStart=\\/srv\\/stock\\/current\\/venv\\/bin\\/gunicorn /.test(l) && / app:app( |$)/.test(l) && / (--bind|-b)[ =]?127\\.0\\.0\\.1:%[iI]( |$)/.test(l))",
      "label": "Запуск на 127.0.0.1 и порту из имени"
     },
     {
      "check": "hasLine(\"Restart=always\", \"[Install]\", \"WantedBy=multi-user.target\") && lines.indexOf(\"WantedBy=multi-user.target\") > lines.indexOf(\"[Install]\")",
      "label": "Перезапуск и включение при загрузке"
     }
    ]
   },
   {
    "q": "Настройте Nginx перед двумя копиями программы.\n\nЧто нужно написать:\nБлок upstream с именем stock и серверами 127.0.0.1:8001 и 127.0.0.1:8002; блок server: порт 80, имя stock.example.com, все запросы передаются в upstream stock с заголовками Host (значение $host) и X-Forwarded-Proto (значение $scheme).",
    "lang": "text",
    "starter": "",
    "solution": "upstream stock {\n    server 127.0.0.1:8001 max_fails=0;\n    server 127.0.0.1:8002 max_fails=0;\n}\n\nserver {\n    listen 80;\n    server_name stock.example.com;\n\n    location / {\n        proxy_pass http://stock;\n        proxy_set_header Host $host;\n        proxy_set_header X-Forwarded-Proto $scheme;\n    }\n}",
    "method": "Имя после http:// в proxy_pass — это имя upstream, а не сайта. Пока одна копия перезапускается, Nginx передаёт запросы второй. Заголовок X-Forwarded-Proto нужен, чтобы программа знала об HTTPS. Порт 443 добавит certbot.",
    "tests": [
     {
      "check": "/upstream\\s+stock\\s*\\{[^}]*\\bserver\\s+127\\.0\\.0\\.1:8001\\b[^}]*\\}/.test(lines.join(\"\\n\")) && /upstream\\s+stock\\s*\\{[^}]*\\bserver\\s+127\\.0\\.0\\.1:8002\\b[^}]*\\}/.test(lines.join(\"\\n\"))",
      "label": "В upstream stock указаны обе копии"
     },
     {
      "check": "has(/(^|[\\s;{])listen\\s+(\\S+:)?80\\s*(default_server\\s*)?;/) && has(/server_name\\s+([^;]*\\s)?stock\\.example\\.com[\\s;]/)",
      "label": "Сайт слушает порт 80 под своим именем"
     },
     {
      "check": "has(/location\\s+\\/\\s*\\{[\\s\\S]*proxy_pass\\s+http:\\/\\/stock\\/?\\s*;/) && has(/proxy_set_header\\s+Host\\s+\\$host\\s*;/i) && has(/proxy_set_header\\s+X-Forwarded-Proto\\s+\\$scheme\\s*;/i)",
      "label": "Запросы передаются копиям с нужными заголовками"
     }
    ]
   },
   {
    "q": "Включите сайт и получите сертификат. Файл /etc/nginx/sites-available/stock уже написан.\n\nЧто нужно написать:\nКоманды по порядку: создать на этот файл ссылку в папке /etc/nginx/sites-enabled; проверить настройку Nginx и только при успехе перезагрузить её без остановки сервера; получить сертификат для stock.example.com через certbot с настройкой Nginx; проверить продление пробным запуском.",
    "lang": "bash",
    "starter": "",
    "solution": "sudo ln -s /etc/nginx/sites-available/stock /etc/nginx/sites-enabled/stock\nsudo nginx -t && sudo systemctl reload nginx\nsudo certbot --nginx -d stock.example.com\nsudo certbot renew --dry-run",
    "method": "Знаки && не дадут перезагрузить Nginx с ошибкой в файле. Команда reload, в отличие от restart, не обрывает соединения. Пробное продление важно не меньше самого сертификата: сертификаты живут недолго, и однажды ночью продлевать их будет только таймер.",
    "tests": [
     {
      "check": "cmd(\"ln\", c => /^(sudo )?ln -(s|sf|sfn|fs|snf|sn) \\/etc\\/nginx\\/sites-available\\/stock \\/etc\\/nginx\\/sites-enabled(\\/|\\/stock)?$/.test(c.text))",
      "label": "Ссылка на файл сайта создана"
     },
     {
      "check": "cmds.some((c, i) => /nginx -t$/.test(c.text) && c.sep === \"&&\" && cmds[i + 1] && /(systemctl reload nginx(\\.service)?|service nginx reload|nginx -s reload)$/.test(cmds[i + 1].text))",
      "label": "Nginx перезагружается только после успешной проверки"
     },
     {
      "check": "(() => { const a = at(\"certbot\", c => / --nginx( |$)/.test(c.text) && / (-d|--domain|--domains)[ =]stock\\.example\\.com( |$)/.test(c.text)), b = at(\"certbot\", c => / renew( |$)/.test(c.text) && / --dry-run( |$)/.test(c.text)); return a > at(\"ln\") && b > a; })()",
      "label": "Сертификат получен, затем проверено продление"
     }
    ]
   },
   {
    "q": "Добавьте выпуск в конвейер. Сценарий на сервере уже есть.\n\nЧто нужно написать:\nДопишите в файл Actions задачу deploy на ubuntu-latest: начинается после test; работает только для события push; использует среду (environment) production; выпуски идут по одному, и начатый не отменяется (concurrency с группой production); последний шаг выполняет ssh deploy@stock.example.com и сценарий /srv/stock/bin/deploy.sh с номером коммита. Подготовку ключа SSH и копирование кода можно не писать.",
    "lang": "yaml",
    "starter": "name: CI/CD\non:\n  push:\n    branches: [main]\n  pull_request:\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./scripts/test.sh",
    "solution": "name: CI/CD\non:\n  push:\n    branches: [main]\n  pull_request:\npermissions:\n  contents: read\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./scripts/test.sh\n  deploy:\n    needs: test\n    if: github.event_name == 'push'\n    runs-on: ubuntu-latest\n    environment: production\n    concurrency:\n      group: production\n      cancel-in-progress: false\n    steps:\n      - run: ssh deploy@stock.example.com \"/srv/stock/bin/deploy.sh $GITHUB_SHA\"",
    "method": "Событие push разрешено только для main, а условие if не даёт выложить код из чужого запроса на слияние. Оборванный посередине выпуск опаснее медленного, поэтому отмена выключена. Номер коммита однозначно называет версию: по нему же делают откат.",
    "tests": [
     {
      "check": "[].concat(y.jobs.deploy.needs).includes(\"test\") && /github\\.(event_name\\s*==\\s*'push'|ref\\s*==\\s*'refs\\/heads\\/main'|ref_name\\s*==\\s*'main')/.test(y.jobs.deploy.if || \"\") && !/event_name\\s*==\\s*'pull_request'/.test(y.jobs.deploy.if) && (/event_name\\s*==\\s*'push'/.test(y.jobs.deploy.if) || !(\"workflow_dispatch\" in y.on))",
      "label": "deploy ждёт test и работает только для push"
     },
     {
      "check": "(j => (j.environment.name || j.environment) === \"production\" && (j.concurrency === \"production\" || (j.concurrency.group === \"production\" && !j.concurrency[\"cancel-in-progress\"])))(y.jobs.deploy)",
      "label": "Среда production и очередь выпусков без отмены"
     },
     {
      "check": "y.jobs.deploy.steps.some(s => /ssh .*deploy@stock\\.example\\.com\\s+[\"']?(bash )?\\/srv\\/stock\\/bin\\/deploy\\.sh\\s+[\"']?(\\$GITHUB_SHA|\\$\\{GITHUB_SHA\\}|\\$\\{\\{\\s*github\\.sha\\s*\\}\\})/.test(s.run || \"\")) && !/GITHUB_SHA'/.test(code)",
      "label": "Сценарий получает номер коммита"
     }
    ]
   },
   {
    "q": "Смоделируйте выпуск с автоматическим возвратом. Копии обновляют по очереди, в порядке ввода. После обновления каждую проверяют. Если копия не готова, выпуск останавливается, и все уже тронутые копии, включая неготовую, возвращают на старую версию в том же порядке.\n\nВходные данные:\nПервая строка — старая и новая версии через пробел.\nВторая строка — копии в виде порт=ok или порт=fail через пробел (от 1 до 20): будет ли готова эта копия на новой версии.\n\nВыходные данные:\nДля каждой обновлённой копии — «порт: новая_версия готова» или «порт: новая_версия не готова». После неудачи — строки «порт: возврат на старая_версия». Последняя строка — «Работает ВЕРСИЯ».",
    "lang": "python",
    "starter": "",
    "solution": "old, new = input().split()\ntouched = []\nfailed = False\nfor item in input().split():\n    port, state = item.split(\"=\")\n    touched.append(port)\n    if state == \"ok\":\n        print(f\"{port}: {new} готова\")\n    else:\n        print(f\"{port}: {new} не готова\")\n        failed = True\n        break\nif failed:\n    for port in touched:\n        print(f\"{port}: возврат на {old}\")\nprint(\"Работает\", old if failed else new)",
    "method": "Список touched помнит, что успели изменить. До остальных копий очередь не дошла: они всё это время работали на старой версии, поэтому посетители ничего не заметили. Возвращать нужно и неготовую копию, иначе она останется выключенной.",
    "tests": [
     {
      "input": "1.4 1.5\n8001=ok 8002=ok",
      "expected": "8001: 1.5 готова\n8002: 1.5 готова\nРаботает 1.5"
     },
     {
      "input": "1.4 1.5\n8001=ok 8002=fail 8003=ok",
      "expected": "8001: 1.5 готова\n8002: 1.5 не готова\n8001: возврат на 1.4\n8002: возврат на 1.4\nРаботает 1.4"
     },
     {
      "input": "a1 b2\n8001=fail 8002=ok",
      "expected": "8001: b2 не готова\n8001: возврат на a1\nРаботает a1"
     }
    ]
   },
   {
    "q": "Решите, какие копии базы оставить. Сегодняшняя дата известна. Оставляют: копии за последние 7 дней (возраст от 0 до 6 дней) и копии, сделанные в воскресенье, если им не больше 28 дней. Остальные удаляют.\n\nВходные данные:\nПервая строка — сегодняшняя дата в виде ГГГГ-ММ-ДД.\nВторая строка — даты копий в том же виде через пробел, от старых к новым (от 1 до 100), не позже сегодняшней.\n\nВыходные данные:\nДве строки: «Оставить: …» и «Удалить: …» — даты через пробел в порядке ввода. Если список пуст, вместо дат напечатайте «нет».",
    "lang": "python",
    "starter": "",
    "solution": "from datetime import date\n\ntoday = date.fromisoformat(input().strip())\nkeep, drop = [], []\nfor text in input().split():\n    day = date.fromisoformat(text)\n    age = (today - day).days\n    if age <= 6 or (day.weekday() == 6 and age <= 28):\n        keep.append(text)\n    else:\n        drop.append(text)\nprint(\"Оставить:\", \" \".join(keep) if keep else \"нет\")\nprint(\"Удалить:\", \" \".join(drop) if drop else \"нет\")",
    "method": "Разность двух дат даёт timedelta с полем days. У weekday воскресенье имеет номер 6. Свежие копии нужны при обычных сбоях, а недельные спасают, когда порчу данных заметили поздно. Решение принимают по дате в имени: время изменения файла меняется при копировании.",
    "tests": [
     {
      "input": "2027-01-20\n2026-12-20 2027-01-03 2027-01-10 2027-01-13 2027-01-14 2027-01-20",
      "expected": "Оставить: 2027-01-03 2027-01-10 2027-01-14 2027-01-20\nУдалить: 2026-12-20 2027-01-13"
     },
     {
      "input": "2027-03-01\n2027-02-27 2027-02-28 2027-03-01",
      "expected": "Оставить: 2027-02-27 2027-02-28 2027-03-01\nУдалить: нет"
     },
     {
      "input": "2027-02-01\n2026-12-25 2027-01-02",
      "expected": "Оставить: нет\nУдалить: 2026-12-25 2027-01-02"
     }
    ]
   },
   {
    "q": "Напишите правила оповещения для Prometheus.\n\nЧто нужно написать:\nФайл с одной группой stock и двумя правилами. SiteDown: метрика probe_success с меткой job=\"stock-site\" равна 0 в течение 2 минут, метка severity: page. BackupTooOld: с момента stock_backup_last_success (время в секундах) прошло больше 26 часов, метка severity: ticket.",
    "lang": "yaml",
    "starter": "",
    "solution": "groups:\n  - name: stock\n    rules:\n      - alert: SiteDown\n        expr: probe_success{job=\"stock-site\"} == 0\n        for: 2m\n        labels:\n          severity: page\n        annotations:\n          summary: Сайт склада не отвечает\n      - alert: BackupTooOld\n        expr: time() - stock_backup_last_success > 26 * 3600\n        labels:\n          severity: ticket\n        annotations:\n          summary: Нет свежей копии базы склада",
    "method": "Поле for защищает от ложной тревоги из-за одной потерянной проверки. Для копии раз в сутки порог чуть больше суток: 24 часа плюс запас на само копирование. Если метрики нет совсем, сравнение молчит, поэтому в настоящем проекте добавляют ещё absent(stock_backup_last_success).",
    "tests": [
     {
      "check": "y.groups.some(g => g.name === \"stock\" && g.rules.some(r => r.alert === \"SiteDown\" && /^probe_success\\{\\s*job\\s*=\\s*[\"']stock-site[\"']\\s*,?\\s*\\}\\s*(==\\s*0|!=\\s*1|<\\s*1)$/.test(String(r.expr).trim()) && /^(2m|120s)$/.test(r.for)))",
      "label": "SiteDown срабатывает через 2 минуты"
     },
     {
      "check": "y.groups.some(g => g.rules.some(r => r.alert === \"BackupTooOld\" && /^\\(?\\s*time\\(\\)\\s*-\\s*stock_backup_last_success\\s*\\)?\\s*>\\s*\\(?\\s*(26\\s*\\*\\s*3600|3600\\s*\\*\\s*26|26\\s*\\*\\s*60\\s*\\*\\s*60|93600)\\s*\\)?(\\s+or\\s+absent\\(\\s*stock_backup_last_success\\s*\\))?$/.test(String(r.expr).replace(/\\s+/g, \" \").trim())))",
      "label": "BackupTooOld сравнивает возраст с 26 часами"
     },
     {
      "check": "y.groups.flatMap(g => g.rules).every(r => r.labels.severity === { SiteDown: \"page\", BackupTooOld: \"ticket\" }[r.alert]) && y.groups.flatMap(g => g.rules).length === 2",
      "label": "Важность указана верно"
     }
    ]
   },
   {
    "q": "Оцените аварию по журналу. Время обнаружения — от начала сбоя до оповещения. Время восстановления — от начала сбоя до конца. Потеря данных — от последней копии до начала сбоя: база восстановлена из неё.\n\nВходные данные:\nПервая строка — четыре момента в минутах от начала суток, целые числа через пробел по возрастанию: последняя копия, начало сбоя, оповещение, восстановление.\nВторая строка — обещанные RPO и RTO в минутах через пробел.\n\nВыходные данные:\nПять строк: «Обнаружили за: N мин», «Простой: N мин», «Потеряно данных: N мин», затем «RPO: выполнен» или «RPO: нарушен», «RTO: выполнен» или «RTO: нарушен». Ровно обещанное значение считается выполненным.",
    "lang": "python",
    "starter": "",
    "solution": "backup, start, alert, end = map(int, input().split())\nrpo, rto = map(int, input().split())\nlost = start - backup\ndown = end - start\nprint(f\"Обнаружили за: {alert - start} мин\")\nprint(f\"Простой: {down} мин\")\nprint(f\"Потеряно данных: {lost} мин\")\nprint(\"RPO:\", \"выполнен\" if lost <= rpo else \"нарушен\")\nprint(\"RTO:\", \"выполнен\" if down <= rto else \"нарушен\")",
    "method": "RPO смотрит назад, на последнюю копию, а RTO — вперёд, на возвращение работы. Они независимы: можно быстро подняться и потерять полдня данных. Если много времени ушло на обнаружение, улучшают мониторинг, а не ускоряют восстановление.",
    "tests": [
     {
      "input": "180 600 605 690\n1440 120",
      "expected": "Обнаружили за: 5 мин\nПростой: 90 мин\nПотеряно данных: 420 мин\nRPO: выполнен\nRTO: выполнен"
     },
     {
      "input": "100 400 520 700\n60 300",
      "expected": "Обнаружили за: 120 мин\nПростой: 300 мин\nПотеряно данных: 300 мин\nRPO: нарушен\nRTO: выполнен"
     },
     {
      "input": "0 30 30 300\n30 120",
      "expected": "Обнаружили за: 0 мин\nПростой: 270 мин\nПотеряно данных: 30 мин\nRPO: выполнен\nRTO: нарушен"
     }
    ]
   },
   {
    "q": "Разверните своё приложение и проведите учение. Подойдёт любой ваш проект на Flask, FastAPI или Django. Вместо платного сервера можно взять виртуальную машину с Ubuntu; тогда шаг с сертификатом пропустите.\n\nЧто сделать:\n1. Запишите в README.md значения SLO, RPO и RTO.\n2. Настройте сервер, службу с двумя копиями, Nginx и HTTPS.\n3. Подключите конвейер и выпустите изменение через pull request.\n4. Выпустите заведомо сломанную версию: пусть /ready отвечает 503.\n5. Настройте копирование базы и оповещение о недоступности сайта.\n6. Перезагрузите сервер командой reboot.\n7. Создайте вторую машину и восстановите на ней всё по своему RUNBOOK.md, засекая время.\n\nРезультат:\nСломанная версия вернулась назад сама, и сайт при этом отвечал. После перезагрузки всё поднялось без вас. На второй машине сайт работает с данными из копии, а записанное время не больше вашего RTO. В RUNBOOK.md исправлены шаги, на которых вы споткнулись.",
    "lang": "text",
    "starter": "",
    "check": false,
    "solution": "Проверка во время выпуска (в соседнем окне, пока идёт шаг 4):\nwhile true; do curl -s -o /dev/null -w \"%{http_code}\\n\" https://notes.example.com/live; sleep 0.5; done\n\nПроверка после перезагрузки:\nsystemctl --failed\nsystemctl status 'notes@*' --no-pager\nsystemctl list-timers notes-backup.timer\n\nПроверка данных на второй машине:\npsql -d notes -Atc \"SELECT count(*), max(created_at) FROM notes\"",
    "method": "Цикл с curl должен всё время печатать 200: если мелькнул 502, копии перезапускались одновременно или сервис принял запрос до готовности. Главный результат учения — не сам сайт, а исправленный план: забытый пароль, отсутствующий пакет, непонятная команда. Лучше найти их сегодня днём, чем в ночь настоящей аварии."
   }
  ],
  "quiz": [
   {
    "q": "С чего стоит начать подготовку к работе в продакшене?",
    "o": [
     "Купить самый большой сервер, который есть у провайдера",
     "Записать, какой простой и какая потеря данных допустимы",
     "Установить Kubernetes, даже если сервис всего один",
     "Включить журнал уровня DEBUG для всех программ"
    ],
    "a": 1,
    "e": "SLO, RPO и RTO определяют, сколько серверов, какие копии и какие сигналы нужны."
   },
   {
    "q": "Зачем код выкладывает пользователь deploy, а программу запускает notes?",
    "o": [
     "Так программа запускается в два раза быстрее",
     "Взломанная программа не сможет изменить свой код",
     "Без двух пользователей не работает Nginx",
     "Чтобы у каждого порта был свой пользователь"
    ],
    "a": 1,
    "e": "Права разделены: программа может читать код, но не записывать его."
   },
   {
    "q": "Почему после выпуска проверяют /ready, а не только статус службы?",
    "o": [
     "Команда systemctl status не показывает состояние процесса",
     "Процесс может работать, но не иметь связи с базой",
     "Адрес /ready сам исправляет ошибки в настройках",
     "Без запроса к /ready служба не начнёт запускаться"
    ],
    "a": 1,
    "e": "Статус active говорит лишь о живом процессе. Готовность отвечает, может ли он обслужить посетителя."
   },
   {
    "q": "Копии перезапускают по очереди, первая на новой версии не готова. Что видят посетители?",
    "o": [
     "Сайт работает: их обслуживает вторая, старая копия",
     "Ошибку 502 на всех страницах до конца выпуска",
     "Страницу новой версии, но без картинок и стилей",
     "Предложение подождать, пока выпуск закончится"
    ],
    "a": 0,
    "e": "Вторую копию не трогают, пока первая не готова. Затем первую возвращают на старую версию."
   },
   {
    "q": "Откат вернул старый код, но миграция уже удалила нужный ему столбец. Как избежать этого?",
    "o": [
     "Всегда запускать миграции вручную уже после выпуска новой версии",
     "Хранить миграции в другом репозитории, отдельно от кода программы",
     "Запретить откаты и исправлять ошибки только новыми выпусками",
     "Удалять столбец отдельным выпуском, когда он уже никому не нужен"
    ],
    "a": 3,
    "e": "База должна подходить и новой, и прошлой версии кода. Тогда откат безопасен."
   },
   {
    "q": "Почему за сайтом следят с другого сервера?",
    "o": [
     "Упавший сервер не сможет сообщить о себе",
     "На одном сервере нельзя открыть два порта",
     "Так страницы сайта загружаются быстрее",
     "Prometheus не работает рядом с Nginx"
    ],
    "a": 0,
    "e": "Если монитор стоит на той же машине, он выключится вместе с ней, и сообщение не придёт."
   },
   {
    "q": "Зачем метку времени копии пишут в самом конце сценария?",
    "o": [
     "Так файл с копией базы занимает меньше места на диске",
     "Команда date работает только после завершения pg_dump",
     "При любой ошибке она останется старой, и монитор это заметит",
     "Иначе node exporter удалит копию как незаконченный файл"
    ],
    "a": 2,
    "e": "Свежая метка означает, что выполнены все шаги, включая отправку в чужое хранилище."
   },
   {
    "q": "Сразу после выпуска сайт отвечает ошибками. Какое действие первое?",
    "o": [
     "Найти в журнале точную причину и исправить код",
     "Откатить выпуск, а причину искать потом",
     "Перезагрузить сервер и подождать до утра",
     "Удалить последнюю копию базы и сделать новую"
    ],
    "a": 1,
    "e": "Сначала останавливают ущерб. Разбираться спокойнее, когда посетители уже могут работать."
   },
   {
    "q": "Секретный ключ случайно попал в публичный репозиторий. Что делать?",
    "o": [
     "Удалить файл следующим коммитом",
     "Переименовать репозиторий на время",
     "Отозвать его и выпустить новый",
     "Сделать ключ на один символ длиннее"
    ],
    "a": 2,
    "e": "История и чужие копии сохранят ключ. Безопасным его делает только отзыв."
   },
   {
    "q": "Каким должен быть разбор после аварии?",
    "o": [
     "О том, почему система допустила сбой и что изменить",
     "О том, кто виноват и какое наказание он получит",
     "Устным и коротким, чтобы не осталось записей",
     "Таким, чтобы о нём не узнал никто из команды"
    ],
    "a": 0,
    "e": "Если искать виноватых, люди начнут скрывать ошибки. Полезный разбор заканчивается делами со сроками."
   }
  ]
 }
]);
