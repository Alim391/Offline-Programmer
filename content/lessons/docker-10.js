addLessons("docker", [
 {
  "id": "dk-10-1",
  "body": "## Что такое CI/CD\nПока проект маленький, вы собираете образ руками: проверили, `docker build`, `docker push`, зашли на сервер. Однажды вы забудете запустить тесты или отправите не ту версию. **CI/CD** поручает это автоматике:\n- **CI** (непрерывная интеграция) — после каждой отправки кода робот запускает тесты и собирает образ;\n- **CD** (непрерывная доставка) — робот публикует образ и обновляет сервер.\n\nПуть кода выглядит так:\n```text\ngit push → тесты → сборка образа → проверка уязвимостей → реестр → сервер\n```\nЕсли любой шаг упал, дальше ничего не идёт. Сломанная версия не попадёт к пользователям.\n\nDocker здесь удобен вдвойне: он и продукт (образ), и инструмент (всё работает в одинаковой среде).\n\n## GitHub Actions\nЕсли код на GitHub, автоматику описывают файлом в папке `.github/workflows`. Называется он как угодно, например `docker.yml`. Язык — знакомый YAML.\n```yaml\nname: docker\n\non:\n  push:\n    branches: [main]\n\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build --target test .\n```\nРазберём слова:\n- `on` — когда запускать: здесь при отправке в ветку `main`;\n- `jobs` — **задачи**. Каждая работает на отдельном чистом компьютере;\n- `runs-on` — какой это компьютер. `ubuntu-latest` — Linux, где Docker уже установлен;\n- `steps` — шаги по порядку;\n- `uses` — готовое действие, написанное другими. `actions/checkout` скачивает ваш код;\n- `run` — обычная команда терминала.\n\n> Номер после @ — версия действия. Они обновляются, поэтому свежий номер смотрите на странице действия в GitHub.\n\n## Сборка и публикация образа\n```yaml\nname: docker\n\non:\n  push:\n    branches: [main]\n    tags: [\"v*\"]\n  pull_request:\n\npermissions:\n  contents: read\n  packages: write\n\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n\n      - uses: docker/setup-buildx-action@v4\n\n      - uses: docker/login-action@v4\n        if: github.event_name != 'pull_request'\n        with:\n          registry: ghcr.io\n          username: ${{ github.actor }}\n          password: ${{ secrets.GITHUB_TOKEN }}\n\n      - id: meta\n        uses: docker/metadata-action@v6\n        with:\n          images: ghcr.io/${{ github.repository }}\n          tags: |\n            type=sha\n            type=ref,event=branch\n            type=semver,pattern={{version}}\n\n      - uses: docker/build-push-action@v7\n        with:\n          context: .\n          push: ${{ github.event_name != 'pull_request' }}\n          tags: ${{ steps.meta.outputs.tags }}\n          labels: ${{ steps.meta.outputs.labels }}\n          cache-from: type=gha\n          cache-to: type=gha,mode=max\n```\nЧто здесь происходит:\n- запись `${{ ... }}` подставляет значения GitHub. Не путайте с `${...}` в Compose;\n- `secrets.GITHUB_TOKEN` — временный пароль, который GitHub выдаёт сам. Ему нужно право `packages: write`;\n- `metadata-action` придумывает теги: `main`, `sha-3f9a1c2`, а для Git-метки `v1.4.0` — тег `1.4.0`;\n- `build-push-action` собирает и отправляет;\n- `if` и условие в `push`: для pull request образ только собирается, но не публикуется;\n- `type=gha` хранит кеш сборки в GitHub, следующая сборка пройдёт быстрее.\n\nСобрать для двух процессоров: добавьте шаг `docker/setup-qemu-action@v4` и строку `platforms: linux/amd64,linux/arm64`.\n\n## Тесты в контейнере\nЕсть два подхода.\n\n**Этап в Dockerfile.** Тесты идут ровно в той среде, что и программа:\n```yaml\n- run: docker build --target test .\n```\n\n**Compose с базой.** Когда тестам нужны соседи:\n```yaml\n- run: docker compose -f compose.test.yaml up --build --abort-on-container-exit --exit-code-from tests\n```\n- `--abort-on-container-exit` — остановить всё, когда завершился любой контейнер;\n- `--exit-code-from tests` — вернуть код сервиса `tests`. Без этого упавшие тесты выглядели бы успешными.\n\nФайл `compose.test.yaml`:\n```yaml\nservices:\n  tests:\n    build:\n      context: .\n      target: test\n    command: [\"pytest\"]\n    environment:\n      DATABASE_URL: postgresql://postgres:test@db:5432/postgres\n    depends_on:\n      db:\n        condition: service_healthy\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_PASSWORD: test\n    tmpfs: /var/lib/postgresql/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U postgres\"]\n      interval: 2s\n      retries: 15\n```\nСтрока `tmpfs` держит учебную базу в памяти: быстро и ничего не остаётся.\n\n## Порядок задач: needs\n```yaml\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build --target test .\n  publish:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo \"сюда попадём только после успешных тестов\"\n```\nБез `needs` задачи идут одновременно, и образ опубликовался бы даже с упавшими тестами.\n\n## Проверка уязвимостей\n```yaml\n- uses: aquasecurity/trivy-action@v0.36.0\n  with:\n    image-ref: ghcr.io/anna/shop:${{ github.sha }}\n    severity: HIGH,CRITICAL\n    ignore-unfixed: true\n    exit-code: \"1\"\n```\n`ignore-unfixed` пропускает проблемы, для которых ещё нет исправления: остановка из-за них бесполезна.\n\nСторонние действия получают доступ к вашему коду. Важные проекты указывают вместо версии полный номер коммита действия: его, в отличие от тега, нельзя подменить.\n\n## Обновление сервера\nПоследняя задача заходит на сервер по SSH и запускает новую версию:\n```yaml\ndeploy:\n  needs: publish\n  runs-on: ubuntu-latest\n  environment: production\n  steps:\n    - env:\n        SSH_KEY: ${{ secrets.SSH_KEY }}\n      run: |\n        install -m 600 /dev/null key && echo \"$SSH_KEY\" > key\n        ssh -i key -o StrictHostKeyChecking=accept-new deploy@server \\\n          \"cd /srv/shop && TAG=${{ github.sha }} docker compose up -d --pull always --wait\"\n```\nКлюч хранится в **секретах** репозитория (Settings → Secrets and variables → Actions), в журнале вместо него будут звёздочки. Раздел `environment: production` позволяет требовать ручное подтверждение перед выпуском.\n\nЗаведите на сервере отдельного пользователя `deploy` с отдельным ключом: его можно отозвать, не трогая остальных.\n\n## GitLab CI\nИдея та же, файл называется `.gitlab-ci.yml`:\n```yaml\nstages: [test, build]\n\ntest:\n  stage: test\n  image: python:3.12-slim\n  script:\n    - pip install -r requirements.txt pytest\n    - pytest\n\nbuild:\n  stage: build\n  image: docker:28\n  services: [docker:28-dind]\n  script:\n    - echo \"$CI_REGISTRY_PASSWORD\" | docker login -u \"$CI_REGISTRY_USER\" --password-stdin \"$CI_REGISTRY\"\n    - docker build -t \"$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA\" .\n    - docker push \"$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA\"\n```\nКаждая задача GitLab сама работает в контейнере, поэтому у неё есть `image`. **dind** (Docker in Docker) — Docker внутри контейнера, он нужен, чтобы собирать образы. Для него требуется привилегированный режим, поэтому на общих серверах используют сборщики без демона, например `buildah`.\n\n## Хорошие привычки\n- Собирайте образ **один раз** и продвигайте его дальше: тест, затем рабочий сервер. Не пересобирайте.\n- Помечайте образ номером коммита.\n- Быстрые проверки ставьте первыми.\n- Держите полный прогон короче 10 минут, иначе его начнут обходить.\n\n## Итоги\n- CI проверяет каждое изменение, CD доставляет готовый образ.\n- В GitHub Actions всё описано в `.github/workflows/*.yml`: события, задачи, шаги.\n- `needs` не даст опубликовать образ с упавшими тестами.\n- Пароли — только в секретах, образ — один на все серверы.",
  "tasks": [
   {
    "q": "Запускайте тесты при каждой отправке в main.\n\nЧто нужно написать:\nФайл GitHub Actions: событие push в ветку main, задача test на ubuntu-latest, шаги: actions/checkout@v7 и команда docker build --target test .",
    "lang": "yaml",
    "starter": "",
    "solution": "name: test\non:\n  push:\n    branches: [main]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build --target test .",
    "method": "Без checkout на компьютере GitHub не будет вашего кода, и собирать станет нечего.",
    "tests": [
     {
      "check": "!!y.on && !!y.on.push && [].concat(y.on.push.branches || []).includes(\"main\")",
      "label": "Запуск при отправке в main"
     },
     {
      "check": "y.jobs.test[\"runs-on\"] === \"ubuntu-latest\" && y.jobs.test.steps.some(s => /^actions\\/checkout@/.test(s.uses || \"\"))",
      "label": "Задача test на ubuntu-latest скачивает код"
     },
     {
      "check": "(() => { const st = y.jobs.test.steps, i = st.findIndex(s => /docker (buildx )?build .*--target[= ]test/.test(s.run || \"\")); return i > st.findIndex(s => /checkout/.test(s.uses || \"\")); })()",
      "label": "Собирается этап test"
     }
    ]
   },
   {
    "q": "Образ публикуется, даже когда тесты упали. Исправьте.\n\nЧто нужно написать:\nТот же файл, где задача publish начинается только после успешной задачи test.",
    "lang": "yaml",
    "starter": "on: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build --target test .\n  publish:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./publish.sh",
    "solution": "on: push\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build --target test .\n  publish:\n    needs: test\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: ./publish.sh",
    "method": "Без needs задачи выполняются одновременно и не знают друг о друге.",
    "tests": [
     {
      "check": "!!y.jobs.test && !!y.jobs.publish && y.jobs.publish.steps.some(s => /publish\\.sh/.test(s.run || \"\"))",
      "label": "Обе задачи на месте"
     },
     {
      "check": "[].concat(y.jobs.publish.needs || []).includes(\"test\")",
      "label": "publish зависит от test"
     },
     {
      "check": "![].concat(y.jobs.test.needs || []).includes(\"publish\") && [].concat(y.jobs.publish.needs || []).length > 0",
      "label": "test не зависит от publish"
     }
    ]
   },
   {
    "q": "Войдите в реестр GitHub из автоматической задачи.\n\nЧто нужно написать:\nФайл Actions с событием push и задачей build на ubuntu-latest, где есть шаг: docker/login-action@v4 с реестром ghcr.io, именем ${{ github.actor }} и паролем из секрета GITHUB_TOKEN. Добавьте право packages: write.",
    "lang": "yaml",
    "starter": "",
    "solution": "on: push\npermissions:\n  contents: read\n  packages: write\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: docker/login-action@v4\n        with:\n          registry: ghcr.io\n          username: ${{ github.actor }}\n          password: ${{ secrets.GITHUB_TOKEN }}",
    "method": "GITHUB_TOKEN создаётся на время одного запуска, хранить свой пароль не нужно. Без packages: write отправка образа будет запрещена.",
    "tests": [
     {
      "check": "((y.permissions || {}).packages || ((y.jobs.build || {}).permissions || {}).packages) === \"write\"",
      "label": "Дано право писать в реестр"
     },
     {
      "check": "y.jobs.build.steps.some(s => /^docker\\/login-action@/.test(s.uses || \"\") && s.with.registry === \"ghcr.io\" && /github\\.(actor|repository_owner)/.test(s.with.username))",
      "label": "Вход выполняется в ghcr.io"
     },
     {
      "check": "y.jobs.build.steps.some(s => /^\\$\\{\\{\\s*secrets\\.GITHUB_TOKEN\\s*\\}\\}$/.test((s.with || {}).password || \"\"))",
      "label": "Пароль берётся из секрета"
     }
    ]
   },
   {
    "q": "Соберите и отправьте образ с кешем GitHub.\n\nЧто нужно написать:\nФайл Actions (событие push, задача build на ubuntu-latest) с шагами: checkout, docker/setup-buildx-action@v4, docker/build-push-action@v7. В последнем: context \".\", push: true, тег ghcr.io/anna/shop:${{ github.sha }}, кеш type=gha на чтение и запись (mode=max).",
    "lang": "yaml",
    "starter": "",
    "solution": "on: push\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - uses: docker/setup-buildx-action@v4\n      - uses: docker/build-push-action@v7\n        with:\n          context: .\n          push: true\n          tags: ghcr.io/anna/shop:${{ github.sha }}\n          cache-from: type=gha\n          cache-to: type=gha,mode=max",
    "method": "github.sha — полный номер коммита, по нему легко найти код. Для кеша type=gha нужен сборщик из setup-buildx-action.",
    "tests": [
     {
      "check": "y.jobs.build.steps.some(s => /^actions\\/checkout@/.test(s.uses || \"\")) && y.jobs.build.steps.some(s => /^docker\\/setup-buildx-action@/.test(s.uses || \"\"))",
      "label": "Подготовлены код и сборщик"
     },
     {
      "check": "y.jobs.build.steps.some(s => /^docker\\/build-push-action@/.test(s.uses || \"\") && s.with.push === true && /ghcr\\.io\\/anna\\/shop:\\$\\{\\{\\s*github\\.sha\\s*\\}\\}/.test(s.with.tags))",
      "label": "Образ помечен номером коммита и отправляется"
     },
     {
      "check": "y.jobs.build.steps.some(s => /type=gha/.test((s.with || {})[\"cache-from\"] || \"\") && /type=gha/.test(s.with[\"cache-to\"] || \"\") && /mode=max/.test(s.with[\"cache-to\"]))",
      "label": "Используется кеш GitHub"
     }
    ]
   },
   {
    "q": "Запустите тесты с базой через Compose в автоматической проверке.\n\nЧто нужно написать:\nКоманду Compose с файлом compose.test.yaml: собрать образы, запустить всё, остановиться при завершении контейнера и вернуть код выхода сервиса tests.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose -f compose.test.yaml up --build --abort-on-container-exit --exit-code-from tests",
    "method": "Без --exit-code-from команда могла бы вернуть 0 даже при упавших тестах, и робот решил бы, что всё хорошо.",
    "tests": [
     {
      "check": "cmd(\"docker compose up\", c => /^(\\.\\/)?compose\\.test\\.yaml$/.test(c.v(\"file\")))",
      "label": "Указан файл compose.test.yaml"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"build\") && !c.on(\"detach\"))",
      "label": "Образы пересобираются"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.is(\"exit-code-from\", \"tests\"))",
      "label": "Код выхода берётся у tests"
     }
    ]
   },
   {
    "q": "Напишите сборку образа для GitLab.\n\nЧто нужно написать:\nФайл .gitlab-ci.yml с задачей build: образ docker:28, служба docker:28-dind, сценарий (script) собирает и отправляет образ \"$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA\". Вход в реестр считайте уже настроенным.",
    "lang": "yaml",
    "starter": "",
    "solution": "build:\n  image: docker:28\n  services:\n    - docker:28-dind\n  script:\n    - docker build -t \"$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA\" .\n    - docker push \"$CI_REGISTRY_IMAGE:$CI_COMMIT_SHORT_SHA\"",
    "method": "Переменные CI_... GitLab заполняет сам. Служба dind — это демон Docker, к которому обращается команда docker из задачи.",
    "tests": [
     {
      "check": "/^docker:28/.test(y.build.image) && [].concat(y.build.services || []).some(s => /^docker:28.*dind/.test(s.name || s))",
      "label": "Задача использует Docker в Docker"
     },
     {
      "check": "[].concat(y.build.script).some(s => /docker build .*-t \"?\\$\\{?CI_REGISTRY_IMAGE\\}?:\\$\\{?CI_COMMIT_SHORT_SHA\\}?\"? \\./.test(s))",
      "label": "Образ собирается с номером коммита"
     },
     {
      "check": "(() => { const s = [].concat(y.build.script); const b = s.findIndex(x => /docker build/.test(x)), p = s.findIndex(x => /docker push \"?\\$\\{?CI_REGISTRY_IMAGE\\}?:\\$\\{?CI_COMMIT_SHORT_SHA\\}?/.test(x)); return b >= 0 && p > b; })()",
      "label": "Образ отправляется после сборки"
     }
    ]
   },
   {
    "q": "Расставьте шаги конвейера по порядку:\n1) отправка образа в реестр\n2) запуск тестов\n3) обновление сервера\n4) проверка уязвимостей собранного образа\n\nЧто нужно написать:\nЧетыре номера через пробел в правильном порядке.",
    "lang": "text",
    "starter": "",
    "solution": "2 4 1 3",
    "method": "Сначала дешёвые проверки, затем проверка образа, и лишь потом публикация и обновление сервера.",
    "tests": [
     {
      "check": "(code.match(/\\d/g) || []).slice().sort().join(\"\") === \"1234\"",
      "label": "Указаны все четыре шага"
     },
     {
      "check": "/^2\\D*4/.test(code.trim())",
      "label": "Первыми идут проверки"
     },
     {
      "check": "(code.match(/\\d/g) || []).join(\"\") === \"2413\"",
      "label": "Порядок полностью верный"
     }
    ]
   },
   {
    "q": "Проверяйте образ на уязвимости в GitHub Actions.\n\nЧто нужно написать:\nФайл Actions (событие push, задача scan на ubuntu-latest) с шагом aquasecurity/trivy-action@v0.36.0: образ (image-ref) shop:ci, уровни HIGH,CRITICAL, код выхода \"1\".",
    "lang": "yaml",
    "starter": "",
    "solution": "on: push\njobs:\n  scan:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v7\n      - run: docker build -t shop:ci .\n      - uses: aquasecurity/trivy-action@v0.36.0\n        with:\n          image-ref: shop:ci\n          severity: HIGH,CRITICAL\n          exit-code: \"1\"",
    "method": "Чтобы было что проверять, образ собирают на предыдущем шаге. Код 1 останавливает конвейер при серьёзной находке.",
    "tests": [
     {
      "check": "y.jobs.scan[\"runs-on\"] === \"ubuntu-latest\" && y.jobs.scan.steps.some(s => /^aquasecurity\\/trivy-action@/.test(s.uses || \"\") && s.with[\"image-ref\"] === \"shop:ci\")",
      "label": "Есть шаг Trivy для образа shop:ci"
     },
     {
      "check": "y.jobs.scan.steps.some(s => [\"CRITICAL,HIGH\", \"HIGH,CRITICAL\"].includes(((s.with || {}).severity || \"\").replace(/\\s/g, \"\")))",
      "label": "Выбраны серьёзные уровни"
     },
     {
      "check": "y.jobs.scan.steps.some(s => String((s.with || {})[\"exit-code\"]) === \"1\")",
      "label": "Находка останавливает конвейер"
     }
    ]
   },
   {
    "q": "Настройте автоматическую публикацию своего образа.\n\nЧто сделать:\n1. Возьмите проект с Dockerfile на GitHub.\n2. Создайте .github/workflows/docker.yml по полному примеру из урока.\n3. Отправьте изменения и откройте вкладку Actions.\n4. Дождитесь зелёной галочки и найдите образ в разделе Packages.\n5. Создайте метку v1.0.0 (git tag v1.0.0, git push origin v1.0.0) и посмотрите на новый тег образа.\n\nРезультат:\nВ Packages есть образ с тегами main, sha-... и 1.0.0.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "git add .github/workflows/docker.yml\ngit commit -m \"Сборка образа\"\ngit push\ngit tag v1.0.0\ngit push origin v1.0.0",
    "method": "Ошибка denied при отправке обычно означает, что забыли permissions: packages: write."
   },
   {
    "q": "Сломайте тест и убедитесь, что сборка останавливается.\n\nЧто сделать:\n1. В проект из прошлой задачи добавьте этап test в Dockerfile и задачу test в файл Actions.\n2. Добавьте needs: test к задаче сборки.\n3. Отправьте код с намеренно неверным тестом.\n4. Посмотрите результат, исправьте тест и отправьте снова.\n\nРезультат:\nВ первый раз задача build помечена как пропущенная, новый образ не появился. После исправления всё зелёное.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "git commit -am \"Неверный тест\"\ngit push\ngit commit -am \"Исправлен тест\"\ngit push",
    "method": "Именно ради этого и нужен CI: ошибка поймана роботом, а не пользователями."
   }
  ],
  "quiz": [
   {
    "q": "Что делает CI?",
    "o": [
     "Пишет код за вас",
     "Хранит базу данных",
     "Автоматически проверяет и собирает каждое изменение",
     "Ускоряет сайт"
    ],
    "a": 2,
    "e": "Ошибки находятся сразу после отправки кода."
   },
   {
    "q": "Где лежат файлы GitHub Actions?",
    "o": [
     "В папке .github/workflows",
     "В Dockerfile",
     "В папке /etc/github",
     "В compose.yaml"
    ],
    "a": 0,
    "e": "Каждый файл YAML описывает один процесс."
   },
   {
    "q": "Зачем нужен шаг actions/checkout?",
    "o": [
     "Оплатить сборку",
     "Скачать код репозитория на компьютер GitHub",
     "Проверить пароль",
     "Удалить старый образ"
    ],
    "a": 1,
    "e": "Каждая задача начинается на чистом компьютере."
   },
   {
    "q": "Что делает needs: test?",
    "o": [
     "Запускает задачи одновременно",
     "Повторяет тесты дважды",
     "Запускает задачу только после успеха test",
     "Устанавливает pytest"
    ],
    "a": 2,
    "e": "Без него образ опубликуется и с упавшими тестами."
   },
   {
    "q": "Где хранить пароли для CI?",
    "o": [
     "В файле YAML",
     "В Dockerfile",
     "В секретах репозитория",
     "В названии ветки"
    ],
    "a": 2,
    "e": "В журнале вместо секрета появятся звёздочки."
   },
   {
    "q": "Почему образ собирают один раз, а не отдельно для каждого сервера?",
    "o": [
     "Сборка платная",
     "Docker запрещает вторую сборку",
     "На рабочий сервер должен попасть ровно тот образ, который проверили",
     "Так меньше тегов"
    ],
    "a": 2,
    "e": "Повторная сборка может дать другой результат."
   },
   {
    "q": "Зачем нужен --exit-code-from tests?",
    "o": [
     "Чтобы пропустить тесты",
     "Чтобы команда вернула код завершения тестов",
     "Чтобы ускорить тесты",
     "Чтобы удалить контейнер"
    ],
    "a": 1,
    "e": "Иначе упавшие тесты останутся незамеченными."
   },
   {
    "q": "Почему для pull request ставят push: false?",
    "o": [
     "Pull request не содержит кода",
     "Непроверенный код не должен публиковаться как готовый образ",
     "GitHub не умеет собирать образы",
     "Это экономит место в Git"
    ],
    "a": 1,
    "e": "Образ собирают только для проверки."
   },
   {
    "q": "Что такое dind?",
    "o": [
     "Вид сети",
     "Формат образа",
     "Команда удаления",
     "Docker внутри контейнера"
    ],
    "a": 3,
    "e": "Используется в GitLab для сборки образов."
   },
   {
    "q": "Какой тег лучше всего связывает образ с кодом?",
    "o": [
     "latest",
     "Номер коммита",
     "Дата вашего рождения",
     "new"
    ],
    "a": 1,
    "e": "По нему всегда можно найти точную версию кода."
   }
  ]
 },
 {
  "id": "dk-10-2",
  "body": "## От образа к работающему сайту\nОбраз собран и лежит в реестре. Осталось запустить его на сервере так, чтобы он работал круглосуточно, обновлялся без боли и не терял данные. В этом уроке мы пройдём весь путь на одном сервере. Для большинства небольших проектов этого достаточно.\n\n**Сервер** — обычно виртуальный компьютер (VPS) с Linux, который вы арендуете. Управляют им через **SSH** — защищённый удалённый терминал.\n\n## Подготовка сервера\nВойдите и установите Docker:\n```bash\nssh root@203.0.113.10\ncurl -fsSL https://get.docker.com -o get-docker.sh && sh get-docker.sh\n```\nСоздайте отдельного пользователя, чтобы не работать от root:\n```bash\nadduser deploy\nusermod -aG docker deploy\n```\nМинимум безопасности:\n- вход по ключу SSH, а не по паролю;\n- в фаерволе открыты только порты 22, 80 и 443;\n- включены автоматические обновления системы;\n- в `daemon.json` настроена ротация журналов.\n\n## Что лежит на сервере\nИсходного кода на сервере **нет**. Нужна одна папка с описанием:\n```text\n/srv/shop/\n  compose.yaml\n  Caddyfile\n  .env          пароли и номер версии\n```\nФайл `.env` доступен только вам: `chmod 600 .env`.\n```yaml\nname: shop\nservices:\n  proxy:\n    image: caddy:2-alpine\n    ports: [\"80:80\", \"443:443\"]\n    volumes:\n      - ./Caddyfile:/etc/caddy/Caddyfile:ro\n      - caddy_data:/data\n    restart: unless-stopped\n\n  api:\n    image: ghcr.io/anna/shop:${TAG:?укажите версию}\n    environment:\n      DATABASE_URL: postgresql://shop:${DB_PASSWORD:?}@db:5432/shop\n    depends_on:\n      db: { condition: service_healthy }\n    restart: unless-stopped\n\n  db:\n    image: postgres:16-alpine\n    environment:\n      POSTGRES_USER: shop\n      POSTGRES_PASSWORD: ${DB_PASSWORD:?}\n      POSTGRES_DB: shop\n    volumes: [\"pgdata:/var/lib/postgresql/data\"]\n    healthcheck:\n      test: [\"CMD-SHELL\", \"pg_isready -U shop\"]\n      interval: 5s\n    restart: unless-stopped\n\nvolumes:\n  pgdata:\n  caddy_data:\n```\nОбратите внимание: `build` нет, есть только `image` с точной версией из `.env`.\n\nПервый запуск:\n```bash\ndocker login ghcr.io -u anna       # токен только для чтения\ndocker compose pull\ndocker compose up -d --wait\ndocker compose ps\n```\nПосле перезагрузки сервера всё поднимется само: Docker включён как служба, а у сервисов есть `restart`.\n\n## Обновление\n```bash\n# в .env: TAG=1.5.0\ndocker compose pull api          # заранее скачать новый образ\ndocker compose up -d --wait api  # пересоздать только api\n```\nПочему сначала `pull`? Скачивание может занять минуту. Если скачать заранее, пауза при замене контейнера составит секунды.\n\nС флагом `--wait` команда дождётся, пока контейнер станет здоровым, и вернёт ошибку, если этого не случилось. Для сценариев это важно.\n\n## Обновление без простоя\nОбычное обновление останавливает старый контейнер и запускает новый. Несколько секунд сайт недоступен. Если это неприемлемо, используют приём **сине-зелёного развёртывания** (blue-green):\n- работает версия «синяя»;\n- рядом запускаем «зелёную», новую, и проверяем её;\n- переключаем прокси на неё;\n- останавливаем синюю.\n\nВ Compose это два сервиса и перенастройка прокси:\n```bash\ndocker compose up -d --wait green\n# в Caddyfile: reverse_proxy green:8000\ndocker compose exec proxy caddy reload --config /etc/caddy/Caddyfile\ndocker compose stop blue\n```\nЕсли новая версия плохая, прокси возвращают на `blue` за секунду.\n\nЕсть готовые помощники для одного сервера: дополнение `docker rollout`, программы Kamal, Dokploy, Coolify. А Swarm и Kubernetes умеют это сами.\n\nЧтобы переключение было незаметным, программа должна корректно завершаться: получив TERM, дослужить текущие запросы. Время на это задаёт `stop_grace_period: 30s`.\n\n## Откат\nНовая версия сломалась? Верните прежний номер и повторите команду:\n```bash\n# в .env: TAG=1.4.2\ndocker compose up -d --wait api\n```\nЭто занимает секунды, потому что старый образ ещё на диске. Отсюда правила:\n- всегда точная версия, никогда `latest`: иначе непонятно, куда возвращаться;\n- не удаляйте старые образы сразу;\n- записывайте, какая версия когда работала.\n\n## Миграции базы и откат\nКод откатить легко, базу — нет. Представьте: новая версия удалила столбец, а старой он нужен. Откат сломает сайт.\n\nБезопасный приём — менять базу в **несколько выпусков**:\n- выпуск 1: добавить новый столбец, старый не трогать. Код пишет в оба;\n- выпуск 2: код читает только новый столбец;\n- выпуск 3: старый столбец удалить, когда откат к выпуску 1 уже не нужен.\n\nПеред каждой миграцией — свежая резервная копия.\n```bash\ndocker compose run --rm api python manage.py migrate\n```\n\n## Резервные копии по расписанию\nСценарий `/srv/shop/backup.sh`:\n```bash\n#!/bin/sh\nset -e\ncd /srv/shop\nFILE=\"/srv/backups/shop-$(date +%F).sql.gz\"\ndocker compose exec -T db pg_dump -U shop shop | gzip > \"$FILE\"\nfind /srv/backups -name \"shop-*.sql.gz\" -mtime +14 -delete\n```\n- `date +%F` подставляет дату: `2026-01-15`;\n- `-T` отключает терминал, без него сценарий по расписанию упадёт;\n- последняя строка удаляет копии старше 14 дней.\n\nРасписание в Linux ведёт **cron**. Команда `crontab -e` открывает список, где каждая строка — это время и команда:\n```text\n0 3 * * * /srv/shop/backup.sh >> /var/log/shop-backup.log 2>&1\n```\nПять полей: минута, час, день, месяц, день недели. Запись `0 3 * * *` значит «каждый день в 3:00».\n\nКопия на том же сервере погибнет вместе с ним. Отправляйте её в другое место: программы `rclone` или `restic` умеют работать с облачными хранилищами. И проверяйте восстановление.\n\n> Есть тонкость: если pg_dump упадёт посередине, gzip всё равно создаст файл. Поэтому проверяйте размер копии и настройте предупреждение, если он подозрительно мал.\n\n## Обновления самих образов\nБаза, прокси и система тоже требуют исправлений. Раз в неделю:\n```bash\ndocker compose pull\ndocker compose up -d --wait\ndocker image prune -af --filter \"until=336h\"\n```\nТег `postgres:16-alpine` принесёт исправления 16-й версии, но не перескочит на 17-ю.\n\nПрограммы, которые обновляют контейнеры сами (например, Watchtower), удобны дома. На рабочем сервере неожиданное обновление ночью — плохая идея.\n\n## Список перед запуском\n- точные версии образов;\n- `restart: unless-stopped` у всех сервисов;\n- наружу открыт только прокси;\n- HTTPS работает;\n- журналы с ротацией, у сервисов есть пределы памяти;\n- копии базы создаются, уходят на другой компьютер и проверены;\n- есть уведомление, если сайт недоступен;\n- вы попробовали откат, пока ничего не горит.\n\n## Итоги\n- На сервере лежат только `compose.yaml`, настройки и `.env`, а код приходит образом.\n- Обновление: сменить номер, `pull`, `up -d --wait`. Откат: вернуть прежний номер.\n- Базу меняют так, чтобы старая версия программы продолжала работать.\n- Копии делает cron, хранят их в другом месте.",
  "tasks": [
   {
    "q": "Выпустите новую версию, номер которой уже записан в .env.\n\nЧто нужно написать:\nДве команды Compose: заранее скачать образ сервиса api; пересоздать только api в фоне и дождаться, пока он станет здоровым.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose pull api\ndocker compose up -d --wait api",
    "method": "Пока образ скачивается, старая версия продолжает работать. Перерыв сокращается до замены контейнера.",
    "tests": [
     {
      "check": "cmd(\"docker compose pull\", c => c.pos.includes(\"api\"))",
      "label": "Образ скачивается заранее"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.pos.join() === \"api\")",
      "label": "Пересоздаётся только api"
     },
     {
      "check": "order(at(\"docker compose pull\"), at(\"docker compose up\", c => c.on(\"wait\")))",
      "label": "Команда ждёт готовности, порядок верный"
     }
    ]
   },
   {
    "q": "Перепишите сервис для сервера: сборки на сервере быть не должно.\n\nЧто нужно написать:\nФайл compose.yaml: сервис api с образом ghcr.io/anna/shop, версия берётся из переменной TAG (без неё запуск останавливается), перезапуск unless-stopped, без открытых портов.",
    "lang": "yaml",
    "starter": "services:\n  api:\n    build: .\n    ports:\n      - \"8000:8000\"",
    "solution": "services:\n  api:\n    image: ghcr.io/anna/shop:${TAG:?укажите версию}\n    restart: unless-stopped",
    "method": "Сервер получает проверенный образ из реестра. Порт не нужен: к программе обращается прокси по внутренней сети.",
    "tests": [
     {
      "check": "!svc(\"api\").build && /^ghcr\\.io\\/anna\\/shop:/.test(svc(\"api\").image || \"\")",
      "label": "Используется готовый образ, а не сборка"
     },
     {
      "check": "/:\\$\\{TAG:?\\?.*\\}$/.test(svc(\"api\").image || \"\")",
      "label": "Версия обязательна и берётся из TAG"
     },
     {
      "check": "svc(\"api\").raw.restart === \"unless-stopped\" && svc(\"api\").ports.length === 0",
      "label": "Задан перезапуск, порты закрыты"
     }
    ]
   },
   {
    "q": "Сделайте копию базы в сценарии по расписанию.\n\nЧто нужно написать:\nКоманду Compose, которая без терминала выполняет pg_dump в сервисе db (пользователь shop, база shop), сжимает вывод программой gzip и сохраняет в backup.sql.gz.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose exec -T db pg_dump -U shop shop | gzip > backup.sql.gz",
    "method": "exec в Compose по умолчанию выделяет терминал, а у задачи по расписанию его нет. Флаг -T отключает его.",
    "tests": [
     {
      "check": "cmd(\"docker compose exec\", c => c.pos[0] === \"db\" && /^pg_dump .*shop/.test(c.args))",
      "label": "pg_dump выполняется в сервисе db"
     },
     {
      "check": "cmd(\"docker compose exec\", c => c.on(\"no-tty\"))",
      "label": "Терминал отключён"
     },
     {
      "check": "has(/\\|\\s*gzip(\\s+-\\w+)*\\s*>\\s*(\\.\\/)?backup\\.sql\\.gz/)",
      "label": "Копия сжимается и сохраняется в файл"
     }
    ]
   },
   {
    "q": "Составьте расписание cron.\n\nЧто нужно написать:\nСтроку crontab, которая запускает /srv/shop/backup.sh каждый день в 3 часа 30 минут ночи.",
    "lang": "text",
    "starter": "",
    "solution": "30 3 * * * /srv/shop/backup.sh",
    "method": "Порядок полей: минута, час, день месяца, месяц, день недели. Звёздочка значит «любое значение».",
    "tests": [
     {
      "check": "/\\/srv\\/shop\\/backup\\.sh/.test(code)",
      "label": "Указан путь к сценарию"
     },
     {
      "check": "/^30\\s+0?3\\s/.test(code.trim())",
      "label": "Время — 3:30"
     },
     {
      "check": "/^30\\s+0?3\\s+\\*\\s+\\*\\s+\\*\\s+\\S*\\/srv\\/shop\\/backup\\.sh/.test(code.trim())",
      "label": "Запуск каждый день"
     }
    ]
   },
   {
    "q": "Версия 1.5.0 сломалась, предыдущая была 1.4.2. Файл compose.yaml берёт номер из переменной TAG.\n\nЧто нужно написать:\nОдну строку: запуск сервиса api с TAG=1.4.2, заданным прямо перед командой, в фоне и с ожиданием готовности.",
    "lang": "bash",
    "starter": "",
    "solution": "TAG=1.4.2 docker compose up -d --wait api",
    "method": "Переменная из терминала важнее файла .env. После отката исправьте номер и в .env, иначе следующий запуск вернёт сломанную версию.",
    "tests": [
     {
      "check": "cmd(\"docker compose up\", c => c.assign.TAG === \"1.4.2\")",
      "label": "Задана прежняя версия"
     },
     {
      "check": "cmd(\"docker compose up\", c => (c.on(\"detach\") || c.on(\"wait\")) && c.pos.join() === \"api\")",
      "label": "Обновляется сервис api в фоне"
     },
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"wait\"))",
      "label": "Команда ждёт готовности"
     }
    ]
   },
   {
    "q": "Нужно переименовать столбец в базе без простоя и с возможностью отката. Шаги:\n1) удалить старый столбец\n2) добавить новый столбец, программа пишет в оба\n3) программа читает только новый столбец\n\nЧто нужно написать:\nНомера шагов через пробел в безопасном порядке.",
    "lang": "text",
    "starter": "",
    "solution": "2 3 1",
    "method": "Старый столбец удаляют последним, когда ни одна работающая версия и ни один возможный откат его не используют.",
    "tests": [
     {
      "check": "(code.match(/\\d/g) || []).slice().sort().join(\"\") === \"123\"",
      "label": "Указаны все три шага"
     },
     {
      "check": "/1\\D*$/.test(code.trim())",
      "label": "Удаление стоит последним"
     },
     {
      "check": "(code.match(/\\d/g) || []).join(\"\") === \"231\"",
      "label": "Порядок верный"
     }
    ]
   },
   {
    "q": "Переключите сайт на новую версию без простоя. В Caddyfile уже вписан сервис green.\n\nЧто нужно написать:\nТри команды Compose: запустить green в фоне и дождаться готовности; применить настройку в сервисе proxy командой caddy reload --config /etc/caddy/Caddyfile; остановить сервис blue.",
    "lang": "bash",
    "starter": "",
    "solution": "docker compose up -d --wait green\ndocker compose exec proxy caddy reload --config /etc/caddy/Caddyfile\ndocker compose stop blue",
    "method": "Старая версия останавливается последней, когда прокси уже направляет посетителей на новую. Контейнер blue не удаляем: он пригодится для отката.",
    "tests": [
     {
      "check": "cmd(\"docker compose up\", c => c.on(\"wait\") && c.pos.join() === \"green\")",
      "label": "Новая версия запущена и готова"
     },
     {
      "check": "cmd(\"docker compose exec\", c => /^proxy caddy reload/.test(c.pos.join(\" \")))",
      "label": "Прокси переключён без перезапуска"
     },
     {
      "check": "order(at(\"docker compose up\"), at(\"docker compose exec\"), at(\"docker compose stop\", c => c.pos.includes(\"blue\")))",
      "label": "Старая версия остановлена последней"
     }
    ]
   },
   {
    "q": "Напишите сценарий резервного копирования.\n\nЧто нужно написать:\nСценарий sh: первая строка #!/bin/sh, set -e, переход в /srv/shop, копия базы через docker compose exec -T db pg_dump -U shop shop со сжатием gzip в файл /srv/backups/shop-ДАТА.sql.gz (дату подставляет date +%F).",
    "lang": "bash",
    "starter": "",
    "solution": "#!/bin/sh\nset -e\ncd /srv/shop\ndocker compose exec -T db pg_dump -U shop shop | gzip > \"/srv/backups/shop-$(date +%F).sql.gz\"",
    "method": "Переход в папку нужен, потому что cron запускает сценарий из другого места и Compose не нашёл бы свой файл.",
    "tests": [
     {
      "check": "/^#!\\s*\\/bin\\/(ba)?sh/.test(code.trim()) && has(/^set -\\w*e/m) && has(/^cd \\/srv\\/shop\\/?$/m)",
      "label": "Правильное начало и переход в папку проекта"
     },
     {
      "check": "cmd(\"docker compose exec\", c => c.on(\"no-tty\") && c.pos[0] === \"db\" && c.pos[1] === \"pg_dump\") && has(/\\|\\s*gzip/)",
      "label": "Копия создаётся без терминала и сжимается"
     },
     {
      "check": "has(/\\/srv\\/backups/) && has(/shop-\\$\\((date \\+(%F|%Y-%m-%d))\\)\\.sql\\.gz/)",
      "label": "В имени файла есть дата"
     }
    ]
   },
   {
    "q": "Проведите учебное обновление и откат на своём компьютере.\n\nЧто сделать:\n1. Соберите два образа сайта: demo:1.0 и demo:2.0 с разным текстом.\n2. В compose.yaml укажите image: demo:${TAG:?} и порт 8080:80.\n3. Запустите TAG=1.0, откройте страницу.\n4. Обновите до TAG=2.0, проверьте.\n5. Откатитесь на TAG=1.0.\n\nРезультат:\nКаждое переключение занимает секунды, без пересборки.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker build -t demo:1.0 .\n# изменили текст\ndocker build -t demo:2.0 .\nTAG=1.0 docker compose up -d\nTAG=2.0 docker compose up -d\nTAG=1.0 docker compose up -d",
    "method": "Откат — это просто запуск предыдущего номера. Поэтому номера должны быть точными, а старые образы — под рукой."
   },
   {
    "q": "Проверьте, что ваша резервная копия рабочая.\n\nЧто сделать:\n1. Сделайте копию учебной базы командой из урока.\n2. Запустите отдельный контейнер PostgreSQL с именем restore-test.\n3. Восстановите копию: gunzip -c файл | docker exec -i restore-test psql -U postgres.\n4. Посчитайте строки в главной таблице и сравните с исходной.\n5. Удалите проверочный контейнер.\n\nРезультат:\nЧисло строк совпадает. Вы знаете, сколько времени занимает восстановление.",
    "lang": "bash",
    "starter": "",
    "check": false,
    "solution": "docker run -d --name restore-test -e POSTGRES_PASSWORD=test postgres:16-alpine\ngunzip -c backup.sql.gz | docker exec -i restore-test psql -U postgres\ndocker exec restore-test psql -U postgres -c \"SELECT count(*) FROM orders;\"\ndocker rm -f restore-test",
    "method": "Ошибки вида role \"shop\" does not exist означают, что в проверочной базе нет такого пользователя. Создайте его или запустите контейнер с POSTGRES_USER=shop."
   }
  ],
  "quiz": [
   {
    "q": "Что должно лежать на сервере?",
    "o": [
     "Весь исходный код и Git",
     "compose.yaml, настройки и .env",
     "Только Dockerfile",
     "Файлы для разработки"
    ],
    "a": 1,
    "e": "Программа приходит готовым образом из реестра."
   },
   {
    "q": "Зачем выполнять docker compose pull до up?",
    "o": [
     "Чтобы удалить старый образ",
     "Чтобы сократить перерыв в работе",
     "Без этого up не работает",
     "Чтобы сделать копию базы"
    ],
    "a": 1,
    "e": "Образ скачивается, пока старая версия ещё работает."
   },
   {
    "q": "Как откатиться на предыдущую версию?",
    "o": [
     "Удалить том",
     "Вернуть прежний номер образа и выполнить up -d",
     "Переустановить Docker",
     "Пересобрать образ из старого кода на сервере"
    ],
    "a": 1,
    "e": "Поэтому на сервере используют точные номера."
   },
   {
    "q": "Что такое сине-зелёное развёртывание?",
    "o": [
     "Новая версия запускается рядом, затем прокси переключают на неё",
     "Два сервера разного цвета",
     "Обновление ночью",
     "Удаление старой версии до запуска новой"
    ],
    "a": 0,
    "e": "Возврат занимает секунду."
   },
   {
    "q": "Почему нельзя сразу удалить столбец, который не нужен новой версии?",
    "o": [
     "База запрещает удаление",
     "Это долго",
     "Столбец нужен Docker",
     "При откате старая версия без него сломается"
    ],
    "a": 3,
    "e": "Изменения базы разбивают на несколько выпусков."
   },
   {
    "q": "Что значит 0 3 * * * в cron?",
    "o": [
     "Каждый день в 3:00",
     "Каждые 3 минуты",
     "3 раза в день",
     "Третьего числа каждого месяца"
    ],
    "a": 0,
    "e": "Первое поле — минута, второе — час."
   },
   {
    "q": "Зачем нужен -T у docker compose exec в сценарии?",
    "o": [
     "Задаёт время",
     "Включает тестовый режим",
     "Отключает терминал, которого у cron нет",
     "Сжимает вывод"
    ],
    "a": 2,
    "e": "Без него сценарий по расписанию завершится ошибкой."
   },
   {
    "q": "Где хранить резервные копии?",
    "o": [
     "Рядом с базой в том же томе",
     "В другом месте, не на том же сервере",
     "В образе",
     "В репозитории с кодом"
    ],
    "a": 1,
    "e": "Поломка диска не должна уничтожить и данные, и копию."
   },
   {
    "q": "Что проверяет флаг --wait?",
    "o": [
     "Что есть интернет",
     "Что прошла минута",
     "Что сервисы запустились и стали здоровыми",
     "Что образ подписан"
    ],
    "a": 2,
    "e": "Если нет, команда вернёт ошибку, и сценарий остановится."
   },
   {
    "q": "Почему автоматическое обновление контейнеров опасно на рабочем сервере?",
    "o": [
     "Новая версия может сломать сайт, когда никто не смотрит",
     "Оно запрещено",
     "Оно стоит денег",
     "Оно удаляет Docker"
    ],
    "a": 0,
    "e": "Обновляйте осознанно и с готовым откатом."
   }
  ]
 }
]);
