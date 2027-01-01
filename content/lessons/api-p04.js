addLessons("api", [
 {
  "id": "ap-4-2",
  "body": "## Из чего состоит сервер GraphQL\nВ прошлом уроке схема была текстом, а данные — готовым словарём. Настоящий сервер к каждому полю схемы привязывает функцию, которая добывает значение. Путь запроса такой:\n- веб-сервер принимает `POST /graphql` и узнаёт, кто пришёл;\n- библиотека разбирает и проверяет запрос по схеме;\n- для каждого поля вызывается его функция — **резолвер**;\n- значения собираются в ответ той же формы, что и запрос.\n\nВ Python есть три известные библиотеки: **Strawberry**, **Graphene** и **Ariadne**. Идея у них общая, отличается запись. Подробно разберём на Strawberry: она строит схему из подсказок типов, как FastAPI. Ставится она командой `pip install \"strawberry-graphql[fastapi]\"`.\n\n## Strawberry: схема из классов\n```python\nimport strawberry\n\n@strawberry.type\nclass Product:\n    id: strawberry.ID\n    name: str\n    price: int\n    cost: strawberry.Private[int]\n    note: str | None = None\n\n    @strawberry.field\n    def margin(self) -> int:\n        return self.price - self.cost\n\nSHOP = [Product(id=\"1\", name=\"Улун\", price=450, cost=300)]\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def product(self, id: strawberry.ID) -> Product | None:\n        return next((p for p in SHOP if p.id == id), None)\n\nschema = strawberry.Schema(query=Query)\nprint(schema.execute_sync('{ product(id: \"1\") { name margin } }').data)\n# {'product': {'name': 'Улун', 'margin': 150}}\nprint(schema.as_str())\n# type Product {\n#   id: ID!\n#   name: String!\n#   price: Int!\n#   note: String\n#   margin: Int!\n# }\n#\n# type Query {\n#   product(id: ID!): Product\n# }\n```\nЧто здесь произошло:\n- `str` превратился в `String!`, а `str | None` — в `String` без знака. По умолчанию всё обязательное;\n- имена вида `price_max` в схеме станут `priceMax`: так принято в GraphQL;\n- поле `cost` с пометкой `Private` осталось внутри сервера, спросить его нельзя;\n- метод `as_str()` печатает схему. Её сохраняют в репозиторий и видят, что изменилось.\n\n## Resolvers: кто добывает значение\n**Резолвер** — функция одного поля. Она получает родителя, аргументы и окружение запроса. Поле `margin` вычисляет метод, а для `name` функцию писать не нужно: **резолвер по умолчанию** просто берёт атрибут с таким именем.\n\nВызов идёт сверху вниз: сначала `product`, затем поля найденного товара. Резолвер вызывают, только если поле **спросили**. Поэтому дорогое вычисление в отдельном поле никому не мешает, пока его не просят.\n\n### Окружение запроса\nОбщие вещи — кто вошёл, соединение с базой — кладут в **контекст**. Он свой у каждого запроса и доступен через `info.context`:\n```python\nimport strawberry\nfrom fastapi import FastAPI, Request\nfrom fastapi.testclient import TestClient\nfrom strawberry.fastapi import GraphQLRouter\n\nUSERS = {\"Bearer t1\": \"anna\"}\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def me(self, info: strawberry.Info) -> str | None:\n        return info.context[\"user\"]\n\nasync def get_context(request: Request):\n    return {\"user\": USERS.get(request.headers.get(\"Authorization\"))}\n\napp = FastAPI()\napp.include_router(GraphQLRouter(strawberry.Schema(query=Query), context_getter=get_context), prefix=\"/graphql\")\n\nclient = TestClient(app)\nanswer = client.post(\"/graphql\", json={\"query\": \"{ me }\"}, headers={\"Authorization\": \"Bearer t1\"})\nprint(answer.status_code, answer.json())          # 200 {'data': {'me': 'anna'}}\nprint(client.post(\"/graphql\", json={\"query\": \"{ me }\"}).json())      # {'data': {'me': None}}\n```\nПрава проверяют в резолверах или, лучше, в функциях, которые ходят в базу. Проверить только верхнее поле мало: до чужого заказа можно дойти и через `product { orders { customer } }`. Путей в графе много, а объект один, поэтому проверка должна стоять рядом с ним.\n\n## Mutations: изменения\nИзменения собраны в типе `Mutation`. Снаружи они похожи на запросы, но есть два отличия:\n- операция начинается со слова `mutation`;\n- верхние поля выполняются **строго по очереди**. У `query` порядок не обещан, поля могут вычисляться одновременно.\n\nУдобная привычка: один аргумент `input` и свой тип результата, в котором есть и созданный объект, и **ожидаемые** ошибки.\n```python\nimport strawberry\n\n@strawberry.input\nclass AddReviewInput:\n    product_id: strawberry.ID\n    stars: int\n    text: str = \"\"\n\n@strawberry.type\nclass Review:\n    id: int\n    stars: int\n\n@strawberry.type\nclass UserError:\n    field: str\n    message: str\n\n@strawberry.type\nclass AddReviewPayload:\n    review: Review | None\n    errors: list[UserError]\n\nREVIEWS = []\n\n@strawberry.type\nclass Mutation:\n    @strawberry.mutation\n    def add_review(self, input: AddReviewInput) -> AddReviewPayload:\n        if not 1 <= input.stars <= 5:\n            return AddReviewPayload(review=None, errors=[UserError(field=\"stars\", message=\"От 1 до 5\")])\n        review = Review(id=len(REVIEWS) + 1, stars=input.stars)\n        REVIEWS.append(review)\n        return AddReviewPayload(review=review, errors=[])\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def reviews(self) -> list[Review]:\n        return REVIEWS\n\nschema = strawberry.Schema(query=Query, mutation=Mutation)\ntext = \"\"\"\nmutation Add($input: AddReviewInput!) {\n  addReview(input: $input) { review { id } errors { field message } }\n}\n\"\"\"\nfor stars in (5, 9):\n    result = schema.execute_sync(text, {\"input\": {\"productId\": \"1\", \"stars\": stars}})\n    print(result.data[\"addReview\"])\n# {'review': {'id': 1}, 'errors': []}\n# {'review': None, 'errors': [{'field': 'stars', 'message': 'От 1 до 5'}]}\n```\nПочему не бросить исключение? Общий список `errors` ответа подходит для неожиданного: упала база, нет входа. А «оценка от 1 до 5» — обычная ситуация, форма должна показать её рядом с полем. Такие ошибки описывают прямо в схеме, и клиент о них знает заранее.\n\nЕсли исключение всё-таки вылетело, его текст по умолчанию попадёт к клиенту. В рабочем сервере подробности прячут: в Strawberry для этого есть расширение `MaskErrors`, а полный текст пишут в журнал.\n\nПосле изменения клиент сразу перечисляет поля, которые нужно обновить на экране. Второй запрос не нужен.\n\n## Subscriptions: поток событий\n**Подписка** — операция, на которую приходит не один ответ, а много: по одному на каждое событие. Резолвер подписки — асинхронный генератор, функция с `yield`:\n```python\nimport asyncio\nfrom collections.abc import AsyncGenerator\nimport strawberry\n\n@strawberry.type\nclass Query:\n    ok: bool = True\n\n@strawberry.type\nclass Subscription:\n    @strawberry.subscription\n    async def order_status(self, order_id: int) -> AsyncGenerator[str, None]:\n        for status in (\"PAID\", \"PACKED\", \"SENT\"):\n            await asyncio.sleep(0.01)       # здесь ждут настоящее событие\n            yield status\n\nschema = strawberry.Schema(query=Query, subscription=Subscription)\n\nasync def main():\n    async for result in await schema.subscribe(\"subscription { orderStatus(orderId: 7) }\"):\n        print(result.data)\n\nasyncio.run(main())\n# {'orderStatus': 'PAID'}\n# {'orderStatus': 'PACKED'}\n# {'orderStatus': 'SENT'}\n```\nПо сети подписки обычно идут через WebSocket — постоянное соединение, которому посвящён следующий урок. Подписку берут, когда важна каждая секунда. Если событие случается раз в час, проще опрашивать сервер обычным запросом.\n\nКогда клиент уходит, генератор останавливают. Уборку — отписаться от очереди, закрыть файл — пишут в `finally`.\n\n## Проблема N+1\nСпросим двадцать книг и автора каждой:\n```graphql\n{ books { title author { name } } }\n```\nРезолвер `books` делает один запрос к базе. Затем резолвер `author` вызывается **для каждой книги отдельно** и каждый раз идёт в базу. Итого 1 + 20 запросов. Это и есть **N+1**. На трёх уровнях вложенности счёт идёт на сотни.\n\nЛекарство — **DataLoader**. Резолвер не идёт в базу, а говорит: «мне нужен автор 5». Загрузчик копит такие просьбы, пока все резолверы уровня не выскажутся, и делает **один** запрос на всех:\n```python\nimport asyncio\nimport strawberry\nfrom strawberry.dataloader import DataLoader\n\nAUTHORS = {1: \"Чехов\", 2: \"Бунин\"}\n\nasync def load_authors(ids: list[int]) -> list[str | None]:\n    print(\"SELECT ... WHERE id IN\", ids)\n    found = {number: AUTHORS[number] for number in ids if number in AUTHORS}\n    return [found.get(number) for number in ids]\n\n@strawberry.type\nclass Book:\n    title: str\n    author_id: strawberry.Private[int]\n\n    @strawberry.field\n    async def author(self, info: strawberry.Info) -> str | None:\n        return await info.context[\"authors\"].load(self.author_id)\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def books(self) -> list[Book]:\n        return [Book(title=\"Степь\", author_id=1), Book(title=\"Лика\", author_id=2), Book(title=\"Ионыч\", author_id=1)]\n\nasync def main():\n    context = {\"authors\": DataLoader(load_fn=load_authors)}\n    result = await strawberry.Schema(query=Query).execute(\"{ books { title author } }\", context_value=context)\n    print([book[\"author\"] for book in result.data[\"books\"]])\n\nasyncio.run(main())\n# SELECT ... WHERE id IN [1, 2]\n# ['Чехов', 'Бунин', 'Чехов']\n```\nПравила для функции загрузки:\n- вернуть **столько же** значений и **в том же порядке**, что и ключи. База отдаёт строки как ей удобно, поэтому их раскладывают через словарь;\n- для ненайденного ключа вернуть `None`, а не пропустить его;\n- повторные ключи загрузчик убирает сам и помнит ответы.\n\nИз-за этой памяти загрузчик создают **заново на каждый запрос**, в функции контекста. Общий на весь сервер показывал бы старые данные, а то и чужие.\n\n## Ограничение глубины и стоимости\nКлиент сам пишет запрос, а значит, может написать такой:\n```graphql\n{ author(id: 1) { books { author { books { author { books { title } } } } } } }\n```\nЕсли у автора сто книг, на третьем круге объектов уже миллион. Защит несколько, их ставят вместе:\n- **глубина**: запрос глубже, скажем, 8 уровней отклоняют до выполнения;\n- **размер списков**: у каждого списка есть `first` с верхней границей;\n- **псевдонимы**: сто раз `a1: login(...)`, `a2: login(...)` в одном запросе обходят лимит «пять запросов в минуту». Число псевдонимов тоже ограничивают;\n- **стоимость**: каждому полю дают цену, внутри списка она умножается на `first`. Слишком дорогой запрос отклоняют, а лимит считают в очках, а не в запросах;\n- **время**: у выполнения есть общий предел.\n\n```python\nimport logging\nimport strawberry\nfrom strawberry.extensions import MaxAliasesLimiter, QueryDepthLimiter\n\nlogging.disable()           # не печатать ошибки в журнал примера\n\n@strawberry.type\nclass Author:\n    name: str = \"Чехов\"\n\n    @strawberry.field\n    def friend(self) -> \"Author\":\n        return Author()\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def author(self) -> Author:\n        return Author()\n\nschema = strawberry.Schema(query=Query, extensions=[\n    lambda: QueryDepthLimiter(max_depth=2),\n    lambda: MaxAliasesLimiter(max_alias_count=5),\n])\nprint(schema.execute_sync(\"{ author { friend { name } } }\").data)\n# {'author': {'friend': {'name': 'Чехов'}}}\nprint(schema.execute_sync(\"{ author { friend { friend { name } } } }\").errors[0].message)\n# 'anonymous' exceeds maximum operation depth of 2\n```\nВерхнее поле здесь имеет глубину 0. Другие библиотеки считают с единицы, проверяйте на своей.\n\nЕсли API нужно только вашему сайту, надёжнее всего **сохранённые запросы**: сервер знает заранее одобренный список, а клиент присылает номер запроса. Произвольный текст не принимается вовсе.\n\n> Отключённая интроспекция прячет схему от случайных глаз, но не защищает данные. Права и ограничения нужны в любом случае.\n\n## Graphene: типы отдельными объектами\n**Graphene** старше, её часто встречают в проектах на Django (пакет `graphene-django` строит типы из моделей). Поля описывают объектами, а резолвер — это метод с именем `resolve_поле`:\n```python\nimport graphene\n\nclass Product(graphene.ObjectType):\n    name = graphene.String(required=True)\n    label = graphene.String()\n\n    def resolve_label(parent, info):\n        return parent[\"name\"].upper()\n\nclass Query(graphene.ObjectType):\n    product = graphene.Field(Product, id=graphene.ID(required=True))\n\n    def resolve_product(root, info, id):\n        return {\"name\": \"Улун\"}\n\nschema = graphene.Schema(query=Query)\nprint(schema.execute('{ product(id: 1) { name label } }').data)\n# {'product': {'name': 'Улун', 'label': 'УЛУН'}}\n```\nЗдесь всё наоборот: поле по умолчанию **может** быть пустым, а обязательное помечают `required=True`. Первый аргумент резолвера — родитель, а не `self`: метод вызывается как обычная функция. Изменения описывают классом `graphene.Mutation` с вложенным классом `Arguments` и методом `mutate`.\n\n## Ariadne: сначала схема\n**Ariadne** идёт от текста: вы пишете SDL, как в прошлом уроке, а потом привязываете функции:\n```python\nfrom ariadne import ObjectType, QueryType, gql, graphql_sync, make_executable_schema\n\ntype_defs = gql(\"\"\"\ntype Product { name: String!  label: String }\ntype Query { product(id: ID!): Product }\n\"\"\")\nquery = QueryType()\nproduct = ObjectType(\"Product\")\n\n@query.field(\"product\")\ndef resolve_product(obj, info, id):\n    return {\"name\": \"Улун\"}\n\n@product.field(\"label\")\ndef resolve_label(obj, info):\n    return obj[\"name\"].upper()\n\nschema = make_executable_schema(type_defs, query, product)\nok, result = graphql_sync(schema, {\"query\": '{ product(id: 1) { name label } }'})\nprint(result)      # {'data': {'product': {'name': 'Улун', 'label': 'УЛУН'}}}\n```\nСхему удобно обсуждать с теми, кто не знает Python. Плата за это — имя поля записано дважды, в тексте и в коде, и за совпадением нужно следить.\n\nЧто выбрать? Новый проект с подсказками типов и FastAPI — Strawberry. Готовая схема от другой команды — Ariadne. Graphene — если она уже есть в проекте.\n\n## Типичные ошибки\n- Поход в базу из резолвера вложенного поля без загрузчика.\n- Один DataLoader на весь сервер.\n- Функция загрузки возвращает меньше значений, чем ключей.\n- Права проверены только у верхнего поля.\n- Нет предела глубины, числа псевдонимов и размера списков.\n- Обычную ошибку ввода бросают исключением с текстом для разработчика.\n\n## Итоги\n- Резолвер добывает значение одного поля, простые поля берутся сами.\n- Контекст свой у каждого запроса: пользователь, база, загрузчики.\n- Изменения идут по очереди и возвращают объект вместе с ошибками ввода.\n- Подписка — асинхронный генератор событий.\n- DataLoader превращает N+1 запросов в два.\n- Глубину, стоимость и псевдонимы ограничивают до выполнения.",
  "tasks": [
   {
    "q": "Напишите операцию изменения, которая добавляет отзыв.\n\nСхема: в Mutation есть поле addReview(input: AddReviewInput!): AddReviewPayload!. У AddReviewPayload есть поля review (объект с полями id и stars) и errors (список объектов с полями field и message).\n\nЧто нужно написать:\nОперацию с именем Add и одной переменной input типа AddReviewInput! (с восклицательным знаком). Значение аргумента берётся из переменной. В ответе нужны id и stars отзыва, а также field и message ошибок.",
    "lang": "text",
    "starter": "query Add {\n  addReview { review { id } }\n}",
    "solution": "mutation Add($input: AddReviewInput!) {\n  addReview(input: $input) {\n    review {\n      id\n      stars\n    }\n    errors {\n      field\n      message\n    }\n  }\n}",
    "method": "Операция начинается со слова mutation: через query поле типа Mutation не вызвать. Ошибки ввода спрашиваем вместе с отзывом, потому что это обычная часть ответа.",
    "tests": [
     {
      "check": "(() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })().length === 1 && (() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].h === \"mutation Add ( $input : AddReviewInput ! )\"",
      "label": "Операция mutation Add с переменной input"
     },
     {
      "check": "(f => f.length === 1 && f[0].n === \"addReview\" && f[0].a === \"( input : $input )\")(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s))",
      "label": "Поле addReview берёт значение из переменной"
     },
     {
      "check": "(p => [\"review:id,stars\", \"errors:field,message\"].every(x => { const [n, l] = x.split(\":\"); const f = Object.values(p).find(y => y.n === n); return f && f.s && Object.values(f.s).map(y => y.n).sort().join() === l; }) && Object.keys(p).length === 2)(Object.values((() => { const t = code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []; let i = 0; const arg = () => { let a = \"\"; if (t[i] !== \"(\") return a; while (i < t.length && t[i] !== \")\") a += t[i++] + \" \"; i++; return a + \")\"; }; const sel = () => { const r = {}; i++; while (t[i] !== \"}\") { if (i >= t.length) throw new Error(\"скобки\"); let k = t[i++], n = k; if (k === \"...\") k = n = \"...\" + t[i++]; else if (t[i] === \":\") { i++; n = t[i++]; } if (!/^(\\.\\.\\.)?\\w+$/.test(n)) throw new Error(\"имя\"); r[k] = { n, a: arg(), s: t[i] === \"{\" ? sel() : null }; } i++; return r; }; const d = []; while (i < t.length) { const h = []; while (i < t.length && t[i] !== \"{\") h.push(t[i++]); d.push({ h: h.join(\" \"), s: sel() }); } return d; })()[0].s)[0].s)",
      "label": "Выбраны поля отзыва и ошибок"
     }
    ]
   },
   {
    "q": "Посчитайте, сколько запросов к базе сделает сервер.\n\nЗапрос клиента: заказы, у каждого заказа — товары, у каждого товара — производитель. Список заказов берётся одним запросом.\n\nВходные данные:\nПервая строка — целое число n, сколько заказов (от 0 до 1000). Вторая — n целых чисел через пробел: сколько товаров в каждом заказе (от 0 до 100). Если n равно 0, вторая строка пустая.\n\nВыходные данные:\nДве строки.\n«без загрузчика: A» — товары каждого заказа и производитель каждого товара берутся отдельными запросами.\n«с загрузчиком: B» — на каждый уровень, где есть хотя бы один ключ, уходит один запрос.",
    "lang": "python",
    "starter": "",
    "solution": "n = int(input())\ncounts = [int(x) for x in input().split()] if n else []\nitems = sum(counts)\nprint(\"без загрузчика:\", 1 + n + items)\nprint(\"с загрузчиком:\", 1 + (n > 0) + (items > 0))",
    "method": "Без загрузчика каждый объект верхнего уровня порождает свой запрос. С загрузчиком число запросов зависит только от числа уровней, а не от числа объектов. Логическое значение в сложении считается как 0 или 1.",
    "tests": [
     {
      "input": "3\n2 0 4",
      "expected": "без загрузчика: 10\nс загрузчиком: 3"
     },
     {
      "input": "0",
      "expected": "без загрузчика: 1\nс загрузчиком: 1"
     },
     {
      "input": "2\n0 0",
      "expected": "без загрузчика: 3\nс загрузчиком: 2"
     }
    ]
   },
   {
    "q": "Опишите в схеме изменение «отменить заказ».\n\nЧто нужно написать:\nВходной тип CancelOrderInput: orderId — обязательный ID, reason — необязательная строка.\nТип UserError: field и message — обязательные строки.\nТип CancelOrderPayload: order типа Order (может быть null) и errors — обязательный список обязательных UserError.\nТип Mutation с полем cancelOrder: один обязательный аргумент input типа CancelOrderInput, возвращает обязательный CancelOrderPayload.\nТип Subscription с полем orderStatus: обязательный аргумент orderId типа ID, возвращает обязательный OrderStatus.\nТипы Order и OrderStatus описывать не нужно.",
    "lang": "text",
    "starter": "type Mutation {\n  cancelOrder(orderId: ID): Boolean\n}",
    "solution": "input CancelOrderInput {\n  orderId: ID!\n  reason: String\n}\n\ntype UserError {\n  field: String!\n  message: String!\n}\n\ntype CancelOrderPayload {\n  order: Order\n  errors: [UserError!]!\n}\n\ntype Mutation {\n  cancelOrder(input: CancelOrderInput!): CancelOrderPayload!\n}\n\ntype Subscription {\n  orderStatus(orderId: ID!): OrderStatus!\n}",
    "method": "Поле order может быть пустым: при ошибке отменять нечего. Список errors есть всегда, при успехе он пустой. Если позже понадобится ещё один параметр, его добавят во входной тип, и старые клиенты не сломаются.",
    "tests": [
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"input CancelOrderInput\", \"orderId : ID !\", \"reason : String\")",
      "label": "Входной тип CancelOrderInput"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type UserError\", \"field : String !\", \"message : String !\") && ((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type CancelOrderPayload\", \"order : Order\", \"errors : [ UserError ! ] !\")",
      "label": "Результат с заказом и ошибками"
     },
     {
      "check": "((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Mutation\", \"cancelOrder ( input : CancelOrderInput ! ) : CancelOrderPayload !\") && ((h, ...f) => { const m = ((code.replace(/#.*/g, \"\").match(/\"[^\"]*\"|\\.\\.\\.|[$@]?\\w+|[^\\s,]/g) || []).join(\" \") + \" \").match(new RegExp(\"(?:^| )\" + h + \" \\\\{ ([^}]*)\\\\}\")); const b = m ? (\" \" + m[1].replace(/\"[^\"]*\" /g, \"\") + \"}\") : \"\"; return f.every(x => new RegExp(\" \" + x.replace(/[()[\\]{}!$|]/g, \"\\\\$&\") + \" (?=\\\\w|\\\\}$)\").test(b)); })(\"type Subscription\", \"orderStatus ( orderId : ID ! ) : OrderStatus !\")",
      "label": "Поля cancelOrder и orderStatus"
     }
    ]
   },
   {
    "q": "Выполните изменения одного запроса строго по очереди. Ожидаемая ошибка в одном изменении не отменяет остальные.\n\nВходные данные:\nПервая строка — JSON-объект «товар: сколько на складе». Вторая — целое число n (от 1 до 20). Дальше n строк вида «псевдоним: take товар количество» или «псевдоним: put товар количество», количество — целое число.\n\nВыходные данные:\nОдна строка — объект JSON (ensure_ascii=False) с псевдонимами в порядке запроса. Значение — объект {\"left\": остаток, \"errors\": [...]}. При успехе список ошибок пуст. При неудаче left равен null, а в списке одна строка, проверки по порядку: «нет товара», «количество от 1», «не хватает N», где N — сколько единиц недостаёт. Склад при неудаче не меняется.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nstock = json.loads(input())\n\ndef change(action, name, count):\n    if name not in stock:\n        raise ValueError(\"нет товара\")\n    if count < 1:\n        raise ValueError(\"количество от 1\")\n    if action == \"take\":\n        if count > stock[name]:\n            raise ValueError(f\"не хватает {count - stock[name]}\")\n        count = -count\n    stock[name] += count\n    return stock[name]\n\ndata = {}\nfor _ in range(int(input())):\n    alias, action, name, count = input().split()\n    try:\n        payload = {\"left\": change(action, name, int(count)), \"errors\": []}\n    except ValueError as error:\n        payload = {\"left\": None, \"errors\": [str(error)]}\n    data[alias.rstrip(\":\")] = payload\nprint(json.dumps(data, ensure_ascii=False))",
    "method": "Порядок важен: второе изменение видит склад уже после первого. Бизнес-функция бросает исключение, а верхний слой превращает его в часть обычного ответа. Общего отката здесь нет: каждое поле мутации живёт само по себе.",
    "tests": [
     {
      "input": "{\"улун\": 5}\n3\na: take улун 4\nb: take улун 3\nc: put улун 2",
      "expected": "{\"a\": {\"left\": 1, \"errors\": []}, \"b\": {\"left\": null, \"errors\": [\"не хватает 2\"]}, \"c\": {\"left\": 3, \"errors\": []}}"
     },
     {
      "input": "{\"улун\": 5, \"мята\": 0}\n3\nx: take ройбуш 0\ny: put мята 0\nz: take мята 1",
      "expected": "{\"x\": {\"left\": null, \"errors\": [\"нет товара\"]}, \"y\": {\"left\": null, \"errors\": [\"количество от 1\"]}, \"z\": {\"left\": null, \"errors\": [\"не хватает 1\"]}}"
     },
     {
      "input": "{\"чай\": 2}\n1\nlast: take чай 2",
      "expected": "{\"last\": {\"left\": 0, \"errors\": []}}"
     }
    ]
   },
   {
    "q": "Сделайте загрузчик данных: он собирает ключи одного уровня, убирает повторы и помнит прошлые ответы.\n\nВходные данные:\nПервая строка — JSON-объект «номер автора (строка): имя». Вторая — целое число n (от 1 до 10), сколько уровней. Дальше n строк: ключи, которые попросили резолверы уровня, через пробел.\n\nВыходные данные:\nДля каждого уровня две строки.\nПервая — «база: » и ключи, за которыми пришлось идти в базу, через пробел в порядке первого появления, или «база: не нужна».\nВторая — значения для всех попрошенных ключей через пробел в исходном порядке; для отсутствующего автора — null. За отсутствующим автором второй раз в базу не ходят.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nauthors = json.loads(input())\ncache = {}\nfor _ in range(int(input())):\n    keys = input().split()\n    missing = [key for key in dict.fromkeys(keys) if key not in cache]\n    for key in missing:\n        cache[key] = authors.get(key)\n    print(\"база:\", \" \".join(missing) or \"не нужна\")\n    print(\" \".join(cache[key] or \"null\" for key in keys))",
    "method": "Ответов всегда столько же, сколько просьб, и в том же порядке, хотя в базу ушли только новые ключи. Отсутствие автора тоже запоминаем: для этого проверяем наличие ключа в словаре, а не само значение.",
    "tests": [
     {
      "input": "{\"1\": \"Чехов\", \"2\": \"Бунин\"}\n2\n1 2 1\n2 3",
      "expected": "база: 1 2\nЧехов Бунин Чехов\nбаза: 3\nБунин null"
     },
     {
      "input": "{\"5\": \"Гоголь\"}\n3\n9 9\n9 5\n5 9",
      "expected": "база: 9\nnull null\nбаза: 5\nnull Гоголь\nбаза: не нужна\nГоголь null"
     },
     {
      "input": "{\"1\": \"А\", \"2\": \"Б\", \"3\": \"В\"}\n1\n3 1 2 3",
      "expected": "база: 3 1 2\nВ А Б В"
     }
    ]
   },
   {
    "q": "Посчитайте глубину запроса с фрагментами и решите, выполнять ли его.\n\nВходные данные:\nПервая строка — целое число limit, наибольшая разрешённая глубина. Вторая — целое число f, сколько фрагментов (от 0 до 10). Дальше f строк вида «Имя { поля }». Последняя строка — запрос «{ поля }». Все скобки и имена разделены пробелами. Поля — это имена, вложенные поля в фигурных скобках и вставки «...Имя». Верхние поля запроса имеют глубину 1. Вставка фрагмента глубину не добавляет: его поля стоят на месте вставки. Фрагменты могут ссылаться друг на друга.\n\nВыходные данные:\nЕсли фрагмент через вставки приходит сам к себе, выведите «круг: Имя» — имя, которое встретилось повторно первым при чтении слева направо с обходом в глубину. Иначе «глубина N: выполнять» или «глубина N: отказ».",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nfragments = {}\nfor _ in range(int(input())):\n    name, *tokens = input().split()\n    fragments[name] = tokens\nquery = input().split()\n\nclass Cycle(Exception):\n    pass\n\ndef depth(tokens, opened):\n    level = best = 0\n    for token in tokens:\n        if token == \"{\":\n            level += 1\n        elif token == \"}\":\n            level -= 1\n        elif token.startswith(\"...\"):\n            name = token[3:]\n            if name in opened:\n                raise Cycle(name)\n            best = max(best, level - 1 + depth(fragments[name], opened + [name]))\n        else:\n            best = max(best, level)\n    return best\n\ntry:\n    result = depth(query, [])\n    print(f\"глубина {result}:\", \"выполнять\" if result <= limit else \"отказ\")\nexcept Cycle as error:\n    print(\"круг:\", error)",
    "method": "Уровень меняют только скобки. Фрагмент начинается с собственной скобки, поэтому его глубину прибавляем к уровню на единицу меньше. Список opened хранит путь из вставок: имя на этом пути означает бесконечный круг, а тот же фрагмент в соседнем месте — обычное дело.",
    "tests": [
     {
      "input": "3\n0\n{ books { author { name } } count }",
      "expected": "глубина 3: выполнять"
     },
     {
      "input": "3\n2\nCard { name author { ...Person } }\nPerson { city { name } }\n{ books { ...Card } first { author { ...Person } } }",
      "expected": "глубина 4: отказ"
     },
     {
      "input": "5\n2\nA { x { ...B } }\nB { y { ...A } }\n{ a { ...A } }",
      "expected": "круг: A"
     }
    ]
   },
   {
    "q": "Посчитайте стоимость запроса до его выполнения.\n\nВходные данные:\nПервая строка — целое число budget, сколько очков осталось у клиента. Вторая — запрос. Скобки и имена разделены пробелами. Поле со списком записано как «имя(first:N)», N — целое число от 1, или «имя(first:-)», если клиент не указал размер; тогда берётся 20. Поле с фигурными скобками — объект или список объектов, поле без них — скаляр.\n\nВыходные данные:\nОдна строка. Если у какого-то списка N больше 100, выведите «отказ: имя first N» для первого такого. Иначе считаем: каждый полученный объект стоит 1 очко, скаляры бесплатны. Список из N элементов даёт N объектов, и всё внутри него повторяется N раз. Выведите «стоимость S, осталось R» или «стоимость S, не хватает M», если S больше budget.",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nbudget = int(input())\ntokens = input().split()\ncost, problem = 0, \"\"\nfactors = [1]\nfor i, token in enumerate(tokens):\n    if token == \"}\":\n        factors.pop()\n    elif token == \"{\" and i:\n        factors.append(factors[-1] * size)\n        cost += factors[-1]\n    elif token != \"{\":\n        name, size = re.fullmatch(r\"(\\w+)(?:\\(first:(\\d+|-)\\))?\", token).groups()\n        size = 1 if size is None else 20 if size == \"-\" else int(size)\n        if size > 100 and not problem:\n            problem = f\"отказ: {name} first {size}\"\n    else:\n        factors.append(1)\nif problem:\n    print(problem)\nelif cost <= budget:\n    print(f\"стоимость {cost}, осталось {budget - cost}\")\nelse:\n    print(f\"стоимость {cost}, не хватает {cost - budget}\")",
    "method": "Стек factors хранит, сколько раз повторится текущая часть запроса. При открытой скобке множитель растёт в size раз, и столько объектов мы и получим. Видно, как быстро дорожает вложенность: 20 заказов по 20 товаров — это уже 420 очков.",
    "tests": [
     {
      "input": "500\n{ orders(first:-) { id items(first:-) { name maker { city } } } }",
      "expected": "стоимость 820, не хватает 320"
     },
     {
      "input": "100\n{ shop { name } products(first:10) { name category { name } } }",
      "expected": "стоимость 21, осталось 79"
     },
     {
      "input": "1000\n{ products(first:5) { reviews(first:500) { text } } all(first:900) { id } }",
      "expected": "отказ: reviews first 500"
     }
    ]
   },
   {
    "q": "Смоделируйте сервер подписок: кому уйдёт каждое событие.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Дальше n команд:\n«subscribe клиент заказ» — клиент подписался на статус заказа (заказ — число или «*», то есть все заказы);\n«unsubscribe клиент» — все подписки клиента закрыты;\n«event заказ статус» — у заказа сменился статус.\n\nВыходные данные:\nДля каждой команды event одна строка: «заказ статус -> клиенты», клиенты через пробел в порядке их первой действующей подписки. Клиент получает событие один раз, даже если подходят две его подписки. Если получателей нет или статус заказа не изменился с прошлого события, выведите «заказ статус -> никому».",
    "lang": "python",
    "starter": "",
    "solution": "subscriptions = {}\nstatus = {}\nfor _ in range(int(input())):\n    command, *args = input().split()\n    if command == \"subscribe\":\n        client, order = args\n        subscriptions.setdefault(client, set()).add(order)\n    elif command == \"unsubscribe\":\n        subscriptions.pop(args[0], None)\n    else:\n        order, new = args\n        targets = []\n        if status.get(order) != new:\n            targets = [c for c, orders in subscriptions.items() if orders & {order, \"*\"}]\n        status[order] = new\n        print(order, new, \"->\", \" \".join(targets) or \"никому\")",
    "method": "Словарь сохраняет порядок добавления, поэтому клиенты идут в порядке подписки, а после отписки и новой подписки клиент встаёт в конец. Множество заказов у каждого клиента само убирает повторную доставку.",
    "tests": [
     {
      "input": "6\nsubscribe anna 7\nsubscribe boss *\nevent 7 PAID\nevent 8 PAID\nevent 7 PAID\nevent 7 SENT",
      "expected": "7 PAID -> anna boss\n8 PAID -> boss\n7 PAID -> никому\n7 SENT -> anna boss"
     },
     {
      "input": "7\nsubscribe anna 1\nsubscribe anna *\nsubscribe oleg 1\nevent 1 NEW\nunsubscribe anna\nsubscribe anna 1\nevent 1 PAID",
      "expected": "1 NEW -> anna oleg\n1 PAID -> oleg anna"
     },
     {
      "input": "3\nevent 5 NEW\nsubscribe anna 5\nevent 5 NEW",
      "expected": "5 NEW -> никому\n5 NEW -> никому"
     }
    ]
   },
   {
    "q": "Соберите ответ сервера, в котором часть полей закрыта правами, а часть резолверов сломалась. Внутренние подробности клиент видеть не должен.\n\nВходные данные:\nПервая строка — права клиента через пробел или слово none. Вторая — JSON-объект с полями объекта order. Значение каждого поля — объект: value (значение), need (нужное право или null) и, возможно, crash (текст внутренней ошибки). Третья — имена запрошенных полей через пробел, все они есть.\n\nВыходные данные:\nПервая строка — ответ в JSON (ensure_ascii=False): {\"data\": {\"order\": {поля}}, \"errors\": [...]}. Поле без прав или со сбоем равно null. Ошибка — объект {\"message\": текст, \"path\": [\"order\", имя]}, текст «Нет доступа» или «Внутренняя ошибка». Права проверяются раньше сбоя. Если ошибок нет, ключа errors нет.\nДальше строки журнала для каждого сбоя: «журнал: order.имя: текст внутренней ошибки».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nrights = set(input().split())\nfields = json.loads(input())\ndata, errors, log = {}, [], []\nfor name in input().split():\n    field = fields[name]\n    message = None\n    if field[\"need\"] is not None and field[\"need\"] not in rights:\n        message = \"Нет доступа\"\n    elif \"crash\" in field:\n        message = \"Внутренняя ошибка\"\n        log.append(f\"журнал: order.{name}: {field['crash']}\")\n    data[name] = None if message else field[\"value\"]\n    if message:\n        errors.append({\"message\": message, \"path\": [\"order\", name]})\nanswer = {\"data\": {\"order\": data}}\nif errors:\n    answer[\"errors\"] = errors\nprint(json.dumps(answer, ensure_ascii=False))\nfor line in log:\n    print(line)",
    "method": "Одно сломанное поле не портит остальные: клиент получает часть данных и путь к ошибке. Настоящий текст сбоя остаётся в журнале, ведь в нём бывают адреса и пароли. Права проверяем раньше, чтобы посторонний не запускал закрытый резолвер.",
    "tests": [
     {
      "input": "orders:read\n{\"id\": {\"value\": 7, \"need\": null}, \"cost\": {\"value\": 300, \"need\": \"admin\"}, \"rating\": {\"value\": null, \"need\": null, \"crash\": \"timeout 10.0.0.5\"}}\nid cost rating",
      "expected": "{\"data\": {\"order\": {\"id\": 7, \"cost\": null, \"rating\": null}}, \"errors\": [{\"message\": \"Нет доступа\", \"path\": [\"order\", \"cost\"]}, {\"message\": \"Внутренняя ошибка\", \"path\": [\"order\", \"rating\"]}]}\nжурнал: order.rating: timeout 10.0.0.5"
     },
     {
      "input": "admin\n{\"id\": {\"value\": 7, \"need\": null}, \"cost\": {\"value\": 300, \"need\": \"admin\"}}\ncost id",
      "expected": "{\"data\": {\"order\": {\"cost\": 300, \"id\": 7}}}"
     },
     {
      "input": "none\n{\"note\": {\"value\": \"тихо\", \"need\": \"admin\", \"crash\": \"db down\"}, \"sum\": {\"value\": 0, \"need\": null}}\nnote sum",
      "expected": "{\"data\": {\"order\": {\"note\": null, \"sum\": 0}}, \"errors\": [{\"message\": \"Нет доступа\", \"path\": [\"order\", \"note\"]}]}"
     }
    ]
   },
   {
    "q": "Напишите маленький исполнитель GraphQL с загрузчиком: он обходит запрос по уровням и на каждый вид связи внутри уровня делает один запрос к базе.\n\nВходные данные:\nПервая строка — база в JSON: имя таблицы, внутри «номер (строка): запись». Вторая — связи в JSON: «таблица.поле: другая таблица»; в такой записи поле хранит номер (целое число) или null. Третья — запрос вида «{ таблица { поля } }»: верхнее поле — имя таблицы, берутся все её записи по порядку. Имена и скобки разделены пробелами. Связанные поля всегда имеют фигурные скобки, остальные — нет.\n\nВыходные данные:\nСначала обращения к базе, каждое в своей строке: «таблица: все» для верхнего поля, затем «таблица: номера» — номера через пробел без повторов в порядке появления. Если номеров нет, обращения нет. Порядок: в глубину, поля — как в запросе: связь загружается для всех объектов сразу, затем разбираются её вложенные связи, потом следующая связь.\nПоследняя строка — ответ в JSON (ensure_ascii=False), порядок ключей как в запросе. Номера, которых в таблице нет, дают null.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\ndb = json.loads(input())\nlinks = json.loads(input())\ntokens = input().split()\n\ndef parse(i):\n    fields = {}\n    while tokens[i] != \"}\":\n        name = tokens[i]\n        fields[name] = None\n        i += 1\n        if tokens[i] == \"{\":\n            fields[name], i = parse(i + 1)\n    return fields, i + 1\n\ndef resolve(table, rows, fields):\n    result = [{} for _ in rows]\n    for name, inner in fields.items():\n        values = [row[name] for row in rows]\n        if inner is not None:\n            values = load(links[f\"{table}.{name}\"], values, inner)\n        for item, value in zip(result, values):\n            item[name] = value\n    return result\n\ndef load(table, keys, fields):\n    unique = [key for key in dict.fromkeys(keys) if key is not None]\n    if unique:\n        print(f\"{table}:\", *unique)\n    found = [key for key in unique if str(key) in db[table]]\n    ready = dict(zip(found, resolve(table, [db[table][str(key)] for key in found], fields)))\n    return [ready.get(key) for key in keys]\n\n(top, inner), = parse(1)[0].items()\nprint(f\"{top}: все\")\nprint(json.dumps({\"data\": {top: resolve(top, list(db[top].values()), inner)}}, ensure_ascii=False))",
    "method": "Обычный исполнитель идёт от объекта к объекту, а этот — от поля к полю: сначала собирает номера у всех объектов сразу, потом загружает их одним обращением. Так же ведёт себя сервер с DataLoader. Словарь ready раскладывает ответы обратно в порядке просьб и даёт null для ненайденных.",
    "tests": [
     {
      "input": "{\"books\": {\"1\": {\"title\": \"Степь\", \"author\": 5}, \"2\": {\"title\": \"Лика\", \"author\": 6}, \"3\": {\"title\": \"Ионыч\", \"author\": 5}}, \"authors\": {\"5\": {\"name\": \"Чехов\"}, \"6\": {\"name\": \"Бунин\"}}}\n{\"books.author\": \"authors\"}\n{ books { title author { name } } }",
      "expected": "books: все\nauthors: 5 6\n{\"data\": {\"books\": [{\"title\": \"Степь\", \"author\": {\"name\": \"Чехов\"}}, {\"title\": \"Лика\", \"author\": {\"name\": \"Бунин\"}}, {\"title\": \"Ионыч\", \"author\": {\"name\": \"Чехов\"}}]}}"
     },
     {
      "input": "{\"orders\": {\"1\": {\"client\": 1, \"city\": 9}, \"2\": {\"client\": 2, \"city\": null}}, \"clients\": {\"1\": {\"name\": \"Анна\", \"city\": 9}, \"2\": {\"name\": \"Олег\", \"city\": 8}}, \"cities\": {\"9\": {\"name\": \"Сочи\"}}}\n{\"orders.client\": \"clients\", \"orders.city\": \"cities\", \"clients.city\": \"cities\"}\n{ orders { client { city { name } name } city { name } } }",
      "expected": "orders: все\nclients: 1 2\ncities: 9 8\ncities: 9\n{\"data\": {\"orders\": [{\"client\": {\"city\": {\"name\": \"Сочи\"}, \"name\": \"Анна\"}, \"city\": {\"name\": \"Сочи\"}}, {\"client\": {\"city\": null, \"name\": \"Олег\"}, \"city\": null}]}}"
     },
     {
      "input": "{\"books\": {\"1\": {\"author\": null, \"title\": \"Сказка\"}}, \"authors\": {}}\n{\"books.author\": \"authors\"}\n{ books { author { name } title } }",
      "expected": "books: все\n{\"data\": {\"books\": [{\"author\": null, \"title\": \"Сказка\"}]}}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что такое резолвер?",
    "o": [
     "Программа, которая проверяет текст запроса",
     "Таблица со всеми типами схемы",
     "Функция, которая добывает значение поля",
     "Клиент, который отправляет запросы"
    ],
    "a": 2,
    "e": "У каждого поля есть резолвер. Для простых полей библиотека сама берёт атрибут объекта."
   },
   {
    "q": "В одном запросе две мутации верхнего уровня. Как они выполнятся?",
    "o": [
     "Строго по очереди, вторая после первой",
     "Одновременно, в случайном порядке",
     "Только первая, вторую сервер отклонит",
     "Вместе, с общим откатом при ошибке"
    ],
    "a": 0,
    "e": "Порядок для мутаций обещан стандартом. Общего отката нет, если вы не сделали его сами."
   },
   {
    "q": "Запрос: 50 книг и автор каждой, загрузчика нет. Сколько обращений к базе?",
    "o": [
     "2",
     "51",
     "50",
     "100"
    ],
    "a": 1,
    "e": "Одно за списком и по одному на каждую книгу. Это и есть проблема N+1."
   },
   {
    "q": "Функция загрузки получила ключи [3, 1, 2], записи 1 в базе нет. Что она вернёт?",
    "o": [
     "Два значения: для ключей 3 и 2",
     "Три значения в порядке возрастания ключей",
     "Три значения по порядку ключей, второе None",
     "Исключение, потому что ключ не найден"
    ],
    "a": 2,
    "e": "Ответов должно быть столько же, сколько ключей, и в том же порядке."
   },
   {
    "q": "Почему DataLoader создают заново для каждого запроса?",
    "o": [
     "Он закрывает соединение после первого вызова",
     "Иначе он не сможет собрать ключи вместе",
     "Он помнит ответы, в том числе чужие и старые",
     "Так требует язык описания схемы"
    ],
    "a": 2,
    "e": "Общий кэш показал бы одному человеку данные, загруженные для другого, или давно изменившиеся."
   },
   {
    "q": "Какой код описывает резолвер подписки?",
    "o": [
     "Обычная функция, которая вернёт список",
     "Бесконечный цикл с print",
     "Асинхронный генератор с yield",
     "Класс с методом mutate"
    ],
    "a": 2,
    "e": "Каждый yield отправляет клиенту очередное событие."
   },
   {
    "q": "Оценка в отзыве больше пяти. Как лучше сообщить об этом?",
    "o": [
     "Бросить исключение с текстом из базы",
     "Вернуть ошибку поля в результате мутации",
     "Ответить кодом HTTP 500",
     "Сохранить отзыв с оценкой 5"
    ],
    "a": 1,
    "e": "Ожидаемую ошибку описывают в схеме, и форма показывает её рядом с полем."
   },
   {
    "q": "Клиент прислал 200 псевдонимов одной мутации login. Чем это опасно?",
    "o": [
     "Ответ не поместится в один пакет сети",
     "Подбор пароля обходит лимит на число запросов",
     "Псевдонимы сотрут настоящие имена полей",
     "Сервер выполнит только первый из них"
    ],
    "a": 1,
    "e": "Для простого лимита это один запрос. Поэтому ограничивают псевдонимы или считают стоимость."
   },
   {
    "q": "Чем Ariadne отличается от Strawberry?",
    "o": [
     "Схему строят из подсказок типов Python",
     "Она работает только вместе с Django",
     "В ней нет поддержки мутаций",
     "Схему пишут текстом, а функции привязывают"
    ],
    "a": 3,
    "e": "Ariadne идёт от SDL, Strawberry — от классов с подсказками типов."
   },
   {
    "q": "Поле в Graphene объявлено как graphene.String(). Что это значит в схеме?",
    "o": [
     "String!, значение обязательно",
     "String, значение может быть null",
     "[String], список строк",
     "ID, строка с номером"
    ],
    "a": 1,
    "e": "В Graphene поля по умолчанию необязательные. Обязательность задаёт required=True."
   }
  ]
 },
 {
  "id": "ap-4-3",
  "body": "## Когда запроса и ответа мало\nВ HTTP разговор начинает клиент: спросил — получил ответ. Сервер не может сам сказать «вам пришло сообщение». Как же показать чат или курьера на карте?\n- **Опрос** (polling): спрашивать каждые пару секунд «есть новое?». Просто, но почти все ответы пустые, а новость опаздывает.\n- **Длинный опрос** (long polling): сервер держит запрос открытым, пока не появится новость. Быстрее, но после каждой новости запрос начинают заново.\n- **SSE** (Server-Sent Events): сервер отвечает одним бесконечным ответом и дописывает в него события. Хорошо, если говорит только сервер: лента, ход выполнения задачи.\n- **WebSocket**: постоянное соединение, по которому **обе стороны** пишут, когда захотят.\n\nWebSocket берут для чатов, игр, совместной работы и биржевых цен. Для страницы «мои заказы» он не нужен: постоянное соединение сложнее обычного запроса, и сейчас вы увидите почему.\n\n## WebSocket Protocol: рукопожатие\nСоединение начинается как обычный HTTP. Клиент просит сменить протокол:\n```text\nGET /chat HTTP/1.1\nHost: shop.example\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13\nOrigin: https://shop.example\n```\nСервер соглашается кодом **101** (Switching Protocols):\n```text\nHTTP/1.1 101 Switching Protocols\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\n```\nПосле этого HTTP заканчивается. То же самое сетевое соединение остаётся открытым, и по нему идут короткие кусочки данных — кадры.\n\nСхема адреса — `ws://` или, с шифрованием, `wss://`. В рабочем сервисе нужен только `wss://`.\n\nЕсли сервер не согласен, он отвечает обычным кодом: 401, 403, 404. Тогда соединения WebSocket просто не было.\n\n### Что такое Sec-WebSocket-Key\nЭто 16 случайных байтов в base64. Сервер дописывает к ключу постоянную строку из стандарта, берёт хеш SHA-1 и возвращает его. Так клиент убеждается, что на том конце действительно понимают WebSocket, а не отдали старый ответ из кэша.\n```python\nimport base64, hashlib\n\nGUID = \"258EAFA5-E914-47DA-95CA-C5AB0DC85B11\"\n\ndef accept(key):\n    return base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()\n\nprint(accept(\"dGhlIHNhbXBsZSBub25jZQ==\"))      # s3pPLMBiTxaQ9kYGzzhZRbK+xOo=\n```\nЭто **не защита**: постоянную строку знают все. Проверка входа делается отдельно, о ней — в следующем уроке.\n\n## Кадры: что бежит по соединению\nСообщение упаковано в один или несколько **кадров** (frames). У кадра короткий заголовок:\n- **FIN**, один бит: последний ли это кадр сообщения;\n- **код операции** (opcode), 4 бита: `1` — текст в UTF-8, `2` — двоичные данные, `0` — продолжение, `8` — закрытие, `9` — ping, `10` — pong;\n- **MASK**, один бит: замаскированы ли данные;\n- **длина**: до 125 записывается сразу в 7 бит. Число 126 означает «настоящая длина в следующих 2 байтах», а 127 — «в следующих 8 байтах»;\n- **маска**, 4 байта, если бит MASK включён;\n- сами данные.\n\nКлиент **обязан** маскировать свои кадры: каждый байт соединяется с байтом маски операцией `^` (исключающее «или»). Сервер, наоборот, маску не ставит. Это не шифрование, ведь маска едет рядом. Она нужна, чтобы старые посредники в сети не приняли данные за запросы HTTP.\n\nЗнак `^` в Python сравнивает числа побитно: одинаковые биты дают 0, разные — 1. Повторная операция возвращает исходное: `(5 ^ 3) ^ 3` — снова 5. Поэтому маску снимает та же функция, что и ставит.\n```python\ndef read_frame(data):\n    first, second = data[0], data[1]\n    opcode, final = first & 15, first >= 128\n    masked, length, at = second >= 128, second & 127, 2\n    if length == 126:\n        length, at = int.from_bytes(data[2:4], \"big\"), 4\n    elif length == 127:\n        length, at = int.from_bytes(data[2:10], \"big\"), 10\n    mask = bytes(4)\n    if masked:\n        mask, at = data[at:at + 4], at + 4\n    body = bytes(byte ^ mask[i % 4] for i, byte in enumerate(data[at:at + length]))\n    return final, opcode, body\n\nprint(read_frame(bytes.fromhex(\"818537fa213d7f9f4d5158\")))      # (True, 1, b'Hello')\nprint(read_frame(bytes.fromhex(\"810548656c6c6f\")))              # (True, 1, b'Hello')\n```\nВыражение `first & 15` оставляет четыре младших бита, а `second & 127` — семь.\n\nСамому писать разбор не придётся, это делает библиотека. Но знать устройство полезно: заголовок занимает 2–14 байтов вместо сотен байтов заголовков HTTP. И ещё: соединение передаёт **сообщения** целиком, склеивать куски вручную не нужно.\n\nДлинное сообщение можно отправить частями: первый кадр с кодом `1` или `2` и без FIN, дальше кадры с кодом `0`, последний — с FIN. Служебные кадры (закрытие, ping, pong) могут вклиниться между частями, но сами на части не делятся, и данных в них не больше 125 байтов.\n\n## WebSocket Client на Python\nВозьмём библиотеку `websockets` (`pip install websockets`). Чтобы пример работал без интернета, в нём есть и маленький сервер:\n```python\nimport asyncio, json\nfrom websockets.asyncio.client import connect\nfrom websockets.asyncio.server import serve\nfrom websockets.exceptions import ConnectionClosed\n\nasync def handler(ws):                       # сервер для примера\n    async for text in ws:\n        if json.loads(text)[\"type\"] == \"bye\":\n            await ws.close(1000, \"до встречи\")\n        else:\n            await ws.send(text)\n\nasync def main():\n    async with serve(handler, \"127.0.0.1\", 0) as server:\n        port = server.sockets[0].getsockname()[1]\n        async with connect(f\"ws://127.0.0.1:{port}/chat\") as ws:\n            print(ws.response.status_code)                                     # 101\n            await ws.send(json.dumps({\"type\": \"message\", \"text\": \"привет\"}))\n            print(json.loads(await ws.recv())[\"text\"])                         # привет\n            await ws.send(json.dumps({\"type\": \"bye\"}))\n            try:\n                await ws.recv()\n            except ConnectionClosed as error:\n                print(error.rcvd.code, error.rcvd.reason)                      # 1000 до встречи\n\nasyncio.run(main())\n```\n- `connect` проводит рукопожатие, а `async with` сам закроет соединение в конце;\n- `recv()` ждёт одно сообщение, `async for text in ws` — все подряд до закрытия;\n- строка `str` уходит текстовым кадром, `bytes` — двоичным.\n\nЧастая ошибка — чередовать «отправил, жду ответа». Сервер пишет, когда хочет, и следующее сообщение может оказаться вовсе не ответом. Поэтому чтение и отправку делают в разных задачах `asyncio`, а ответ узнают по номеру внутри сообщения.\n\n## Events: события и клиент в браузере\nВ браузере есть встроенный класс `WebSocket`. Он сообщает о происходящем четырьмя событиями:\n```javascript\nconst ws = new WebSocket(\"wss://shop.example/chat\");\n\nws.addEventListener(\"open\", () => ws.send(JSON.stringify({ type: \"join\", room: \"sales\" })));\nws.addEventListener(\"message\", (event) => {\n  const data = JSON.parse(event.data);\n  if (data.type === \"message\") console.log(data.text);\n});\nws.addEventListener(\"error\", () => console.log(\"что-то пошло не так\"));\nws.addEventListener(\"close\", (event) => console.log(event.code, event.reason));\n```\nСобытие `error` намеренно не говорит, что случилось. Решение принимают в `close`: там есть код.\n\nСмысл сообщений придумываете вы. Обычно это JSON с полем `type`, и клиент выбирает обработчик по нему. Незнакомый `type` **пропускают**, а не падают: сервер обновят раньше клиента, и он пришлёт что-то новое. Словарь обработчиков понятнее длинной цепочки `if`:\n```python\nimport json\n\nmessages = []\n\ndef on_message(data):\n    messages.append(data[\"text\"])\n\nHANDLERS = {\"message\": on_message, \"typing\": lambda data: print(data[\"user\"], \"печатает\")}\n\nfor raw in ['{\"type\": \"typing\", \"user\": \"Аня\"}', '{\"type\": \"message\", \"text\": \"Привет\"}', '{\"type\": \"confetti\"}']:\n    data = json.loads(raw)\n    handler = HANDLERS.get(data[\"type\"])\n    if handler:\n        handler(data)\nprint(messages)\n# Аня печатает\n# ['Привет']\n```\n\n## Connection Lifecycle: жизнь соединения\nУ соединения четыре состояния. В браузере их показывает `ws.readyState`:\n- **0, CONNECTING** — идёт рукопожатие. Вызов `send` сейчас бросит ошибку, поэтому сообщения копят до события `open`;\n- **1, OPEN** — можно писать и читать;\n- **2, CLOSING** — одна сторона прислала кадр закрытия и ждёт ответного;\n- **3, CLOSED** — всё. Открыть заново этот же объект нельзя, создают новый.\n\nЗакрываются вежливо: одна сторона шлёт кадр закрытия с кодом, вторая отвечает таким же, затем рвётся сетевое соединение. Коды полезно узнавать:\n- **1000** — обычное завершение;\n- **1001** — сторона уходит: страницу закрыли или сервер перезапускают;\n- **1002**, **1007** — нарушен протокол, в тексте не UTF-8;\n- **1006** — кадра закрытия **не было**, связь просто оборвалась. По сети этот код не передают, его подставляет ваша сторона;\n- **1008** — нарушены правила сервиса, например нет прав;\n- **1009** — слишком большое сообщение;\n- **1011** — ошибка на сервере;\n- **1012**, **1013** — сервер перезапускается, сервер перегружен;\n- **4000–4999** — ваши собственные коды.\n\n## Ping и pong: жив ли собеседник\nТелефон въехал в тоннель. Кадра закрытия нет, сеть молчит. Соединение выглядит открытым, хотя собеседника давно нет. Такое соединение называют **полуоткрытым**. А ещё посредники в сети закрывают соединения, по которым минуту ничего не шло.\n\nОт обеих бед помогает **пульс** (heartbeat): раз в несколько секунд одна сторона шлёт кадр ping, вторая обязана ответить кадром pong с теми же данными. Нет ответа за отведённое время — соединение считают мёртвым и закрывают.\n\nБиблиотека `websockets` делает это сама: по умолчанию ping каждые 20 секунд и 20 секунд на ответ. Настраивается параметрами `ping_interval` и `ping_timeout` у `connect`. Если обработчик надолго занял программу вычислением без `await`, ответить на ping некому, и соединение порвётся. Долгую работу уносят в отдельный поток или процесс.\n\nБраузер на ping отвечает сам, но из JavaScript отправить ping **нельзя**. Поэтому часто договариваются об обычных сообщениях `{\"type\": \"ping\"}` и `{\"type\": \"pong\"}`.\n\n## Reconnection: вернуться после обрыва\nСоединение обязательно порвётся: сменилась сеть, заснул ноутбук, обновили сервер. Браузерный `WebSocket` сам не переподключается. Хороший клиент делает четыре вещи.\n\n### Ждёт перед новой попыткой\nЕсли сервер упал, тысячи клиентов начнут стучаться одновременно и не дадут ему подняться. Поэтому пауза **растёт**: 1, 2, 4, 8 секунд, но не больше предела. И к ней добавляют **случайность** (jitter), чтобы клиенты разошлись по времени.\n```python\nimport random\n\ndef delay(attempt, cap=30):\n    limit = min(cap, 2 ** attempt)\n    return random.uniform(limit / 2, limit)\n\nprint([min(30, 2 ** n) for n in range(7)])      # [1, 2, 4, 8, 16, 30, 30]\nprint(all(4 <= delay(3) <= 8 for _ in range(100)))      # True\n```\nСчётчик попыток обнуляют не сразу после подключения, а когда соединение **продержалось** хотя бы несколько секунд. Иначе сервер, который принимает и тут же закрывает, получит бесконечный поток попыток без пауз.\n\n### Смотрит на причину\nПосле 1006, 1001, 1011, 1012, 1013 — пробовать снова. После 1008 или вашего кода «нет прав» повтор ничего не изменит: нужно обновить токен или показать вход. После 1000 возвращаться незачем.\n\n### Восстанавливает подписки\nНовое соединение для сервера — незнакомец. Нужно снова войти и снова подписаться на комнаты. Поэтому клиент хранит **желаемый** список подписок у себя и отправляет его после каждого `open`.\n\n### Догоняет пропущенное\nПока связи не было, события шли мимо. Сервер нумерует события, клиент помнит последний номер и при возвращении говорит: `{\"type\": \"resume\", \"last_seq\": 41}`. Сервер присылает 42 и дальше. Если история слишком старая, клиент загружает всё заново обычным запросом.\n\nПри этом одно событие может прийти **дважды**, и клиент отбрасывает номера, которые уже видел. А если после 41 сразу пришло 44, значит, что-то потерялось и нужно просить недостающее.\n\nВ `websockets` переподключение с растущей паузой уже есть: достаточно цикла.\n```python\nimport asyncio\nfrom websockets.asyncio.client import connect\nfrom websockets.exceptions import ConnectionClosed\n\nasync def listen(url, handle, state):\n    async for ws in connect(url):\n        try:\n            await ws.send(f'{{\"type\": \"resume\", \"last_seq\": {state[\"last_seq\"]}}}')\n            async for text in ws:\n                handle(text)\n            return                         # сервер закрыл нормально\n        except ConnectionClosed:\n            continue                       # обрыв: цикл подключится снова\n\nprint(asyncio.iscoroutinefunction(listen))      # True\n```\nОбычное закрытие с кодом 1000 или 1001 завершает внутренний цикл без исключения. Если после 1001 нужно вернуться, вместо `return` проверьте `ws.close_code`.\n\nА что с сообщениями, которые **вы** отправили перед самым обрывом? Дошли они или нет, неизвестно. Поэтому у каждого есть свой номер, сервер подтверждает получение, а неподтверждённые клиент посылает ещё раз. Сервер по номеру узнаёт повтор — это знакомая вам идемпотентность.\n\n## Типичные ошибки\n- Отправлять сообщение до события `open`.\n- Считать соединение живым без ping.\n- Переподключаться сразу и без конца.\n- Переподключаться после отказа в правах.\n- Забыть снова подписаться после обрыва.\n- Ждать, что следующее сообщение — это ответ на ваше.\n- Использовать `ws://` на рабочем сайте.\n\n## Итоги\n- WebSocket начинается как HTTP, получает код 101 и остаётся открытым.\n- Данные идут кадрами: текст, двоичные, закрытие, ping, pong.\n- Клиент маскирует кадры, но шифрует их только `wss://`.\n- Код закрытия подсказывает, что делать дальше; 1006 — обрыв.\n- Пульс находит мёртвые соединения.\n- Переподключение: растущая пауза со случайностью, вход, подписки, пропущенные события.",
  "tasks": [
   {
    "q": "Проверьте рукопожатие: вычислите значение заголовка Sec-WebSocket-Accept.\n\nВходные данные:\nПервая строка — ключ клиента из заголовка Sec-WebSocket-Key. Вторая — код ответа сервера (целое число). Третья — значение Sec-WebSocket-Accept из ответа или слово none, если заголовка нет.\n\nВыходные данные:\nЕсли код не 101, выведите «отказ N», где N — код. Если значение не совпало с правильным, выведите «неверный ответ, нужно X», где X — правильное значение. Иначе «соединение открыто».\nПравильное значение: к ключу дописывают строку 258EAFA5-E914-47DA-95CA-C5AB0DC85B11, берут хеш SHA-1 и записывают его байты в base64.",
    "lang": "python",
    "starter": "",
    "solution": "import base64\nimport hashlib\n\nkey = input()\ncode = int(input())\nanswer = input()\ndigest = hashlib.sha1((key + \"258EAFA5-E914-47DA-95CA-C5AB0DC85B11\").encode()).digest()\nright = base64.b64encode(digest).decode()\nif code != 101:\n    print(\"отказ\", code)\nelif answer != right:\n    print(\"неверный ответ, нужно\", right)\nelse:\n    print(\"соединение открыто\")",
    "method": "Ключ не раскодируем: строку дописывают прямо к его записи в base64. Берём digest, то есть байты, а не шестнадцатеричную запись. Код проверяем первым: при отказе остальные заголовки не имеют значения.",
    "tests": [
     {
      "input": "dGhlIHNhbXBsZSBub25jZQ==\n101\ns3pPLMBiTxaQ9kYGzzhZRbK+xOo=",
      "expected": "соединение открыто"
     },
     {
      "input": "dGhlIHNhbXBsZSBub25jZQ==\n101\nnone",
      "expected": "неверный ответ, нужно s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
     },
     {
      "input": "dGhlIHNhbXBsZSBub25jZQ==\n403\nnone",
      "expected": "отказ 403"
     }
    ]
   },
   {
    "q": "Напишите запрос рукопожатия WebSocket, каким его отправляет клиент.\n\nЧто нужно написать:\nСырой запрос HTTP/1.1 методом GET к пути /orders/live на сервере shop.example. Нужны заголовки Host, два заголовка со сменой протокола на websocket, ключ dGhlIHNhbXBsZSBub25jZQ== и версия протокола 13. Порядок заголовков любой.",
    "lang": "text",
    "starter": "POST /orders/live HTTP/1.1\nHost: shop.example",
    "solution": "GET /orders/live HTTP/1.1\nHost: shop.example\nUpgrade: websocket\nConnection: Upgrade\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\nSec-WebSocket-Version: 13",
    "method": "Upgrade называет новый протокол, а Connection предупреждает посредников, что заголовок Upgrade относится именно к этому соединению. Нужны оба. Тела у запроса нет.",
    "tests": [
     {
      "check": "lines[0] === \"GET /orders/live HTTP/1.1\" && lines.some(l => /^host:\\s*shop\\.example(:\\d+)?$/i.test(l))",
      "label": "Строка запроса и Host"
     },
     {
      "check": "lines.some(l => /^upgrade:\\s*websocket$/i.test(l)) && lines.some(l => /^connection:\\s*(keep-alive,\\s*)?upgrade$/i.test(l))",
      "label": "Смена протокола в двух заголовках"
     },
     {
      "check": "lines.some(l => /^sec-websocket-key:\\s*dGhlIHNhbXBsZSBub25jZQ==$/i.test(l) && l.endsWith(\"dGhlIHNhbXBsZSBub25jZQ==\")) && lines.some(l => /^sec-websocket-version:\\s*13$/i.test(l))",
      "label": "Ключ и версия"
     }
    ]
   },
   {
    "q": "Напишите обработчик сообщений чата на JavaScript.\n\nВходные данные:\nПервая строка — имя текущего пользователя. Дальше по одному сообщению в строке до конца ввода. Сообщение — JSON с полем type:\nmessage — поля user и text; join и leave — поле user; другие типы тоже встречаются.\n\nВыходные данные:\nДля message — «имя: текст», а если сообщение от текущего пользователя, то «вы: текст».\nДля join — «+ имя», для leave — «- имя».\nНезнакомый тип пропустите. Если строка не является правильным JSON, выведите «плохое сообщение» и продолжайте.\nПоследняя строка — «сообщений: N», сколько было сообщений типа message.",
    "lang": "javascript",
    "starter": "",
    "solution": "const me = prompt();\nlet count = 0;\nconst handlers = {\n  message(data) {\n    count++;\n    console.log(`${data.user === me ? \"вы\" : data.user}: ${data.text}`);\n  },\n  join: (data) => console.log(\"+ \" + data.user),\n  leave: (data) => console.log(\"- \" + data.user),\n};\nlet line;\nwhile ((line = prompt()) !== null) {\n  if (line === \"\") continue;\n  let data;\n  try {\n    data = JSON.parse(line);\n  } catch {\n    console.log(\"плохое сообщение\");\n    continue;\n  }\n  if (Object.hasOwn(handlers, data.type)) handlers[data.type](data);\n}\nconsole.log(\"сообщений: \" + count);",
    "method": "Обработчики лежат в объекте, имя типа служит ключом. Object.hasOwn защищает от имён вроде toString, которые есть у любого объекта. Ошибку разбора ловим для каждой строки отдельно: одно испорченное сообщение не должно останавливать чат.",
    "tests": [
     {
      "input": "Аня\n{\"type\": \"join\", \"user\": \"Олег\"}\n{\"type\": \"message\", \"user\": \"Олег\", \"text\": \"Привет\"}\n{\"type\": \"message\", \"user\": \"Аня\", \"text\": \"И тебе\"}",
      "expected": "+ Олег\nОлег: Привет\nвы: И тебе\nсообщений: 2"
     },
     {
      "input": "Олег\n{\"type\": \"message\", \"user\": \n{\"type\": \"toString\"}\n{\"type\": \"leave\", \"user\": \"Аня\"}",
      "expected": "плохое сообщение\n- Аня\nсообщений: 0"
     },
     {
      "input": "Ия\n{\"type\": \"message\", \"user\": \"Ян\", \"text\": \"1: 2\"}\n{\"type\": \"confetti\", \"user\": \"Ян\"}",
      "expected": "Ян: 1: 2\nсообщений: 1"
     }
    ]
   },
   {
    "q": "Смоделируйте жизнь соединения: сообщения до открытия ждут в очереди, после закрытия не отправляются.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 50). Дальше n событий:\n«send текст» — программа отправляет сообщение;\n«open» — рукопожатие завершено;\n«close код» — соединение закрылось;\n«connect» — программа создаёт новое соединение.\nСначала соединение в состоянии CONNECTING. События open и close приходят только тогда, когда возможны, connect — только после close.\n\nВыходные данные:\nДля send: «ушло: текст» в состоянии OPEN, «ждёт: текст» — в CONNECTING, «потеряно: текст» — в CLOSED.\nДля open: «OPEN», затем «ушло: текст» для каждого сообщения из очереди по порядку.\nДля close: «CLOSED код». Очередь при этом сохраняется для следующего соединения.\nДля connect: «CONNECTING».",
    "lang": "python",
    "starter": "",
    "solution": "state = \"CONNECTING\"\nqueue = []\nfor _ in range(int(input())):\n    event, _, value = input().partition(\" \")\n    if event == \"send\":\n        if state == \"OPEN\":\n            print(\"ушло:\", value)\n        elif state == \"CONNECTING\":\n            queue.append(value)\n            print(\"ждёт:\", value)\n        else:\n            print(\"потеряно:\", value)\n    elif event == \"open\":\n        state = \"OPEN\"\n        print(state)\n        for text in queue:\n            print(\"ушло:\", text)\n        queue.clear()\n    elif event == \"close\":\n        state = \"CLOSED\"\n        print(state, value)\n    else:\n        state = \"CONNECTING\"\n        print(state)",
    "method": "Переменная state хранит одно из состояний, а решение зависит от пары «состояние и событие». Очередь отправляем сразу после открытия и тут же очищаем, иначе при следующем соединении сообщения уйдут второй раз.",
    "tests": [
     {
      "input": "5\nsend раз\nsend два слова\nopen\nsend три\nclose 1000",
      "expected": "ждёт: раз\nждёт: два слова\nOPEN\nушло: раз\nушло: два слова\nушло: три\nCLOSED 1000"
     },
     {
      "input": "7\nsend привет\nclose 1006\nsend где вы\nconnect\nopen\nclose 1001\nconnect",
      "expected": "ждёт: привет\nCLOSED 1006\nпотеряно: где вы\nCONNECTING\nOPEN\nушло: привет\nCLOSED 1001\nCONNECTING"
     },
     {
      "input": "2\nopen\nsend ок",
      "expected": "OPEN\nушло: ок"
     }
    ]
   },
   {
    "q": "Рассчитайте паузы перед переподключением и решите, нужно ли оно вообще.\n\nВходные данные:\nПервая строка — целое число cap, наибольшая пауза в секундах. Вторая — целое число stable: сколько секунд должно продержаться соединение, чтобы счётчик попыток обнулился. Третья — целое число n (от 1 до 30). Дальше n строк «код секунд» — с каким кодом закрылось соединение и сколько оно продержалось.\n\nВыходные данные:\nДля каждого закрытия одна строка:\nкод 1000 — «готово», и программа завершается;\nкод 1008 или любой от 4000 до 4999 — «нужен вход», и программа завершается;\nиначе «пауза S», где S = min(cap, 2 в степени k), а k — номер неудачи подряд, начиная с 0. Если соединение продержалось не меньше stable секунд, счёт перед этим начинается заново с 0.",
    "lang": "python",
    "starter": "",
    "solution": "cap = int(input())\nstable = int(input())\nattempt = 0\nfor _ in range(int(input())):\n    code, seconds = map(int, input().split())\n    if code == 1000:\n        print(\"готово\")\n        break\n    if code == 1008 or 4000 <= code <= 4999:\n        print(\"нужен вход\")\n        break\n    if seconds >= stable:\n        attempt = 0\n    print(\"пауза\", min(cap, 2 ** attempt))\n    attempt += 1",
    "method": "Счётчик обнуляет не само подключение, а то, что оно продержалось. Поэтому сервер, который сразу закрывает соединение, получает всё более редкие попытки. В настоящем клиенте к паузе добавляют случайность.",
    "tests": [
     {
      "input": "10\n5\n6\n1006 0\n1006 0\n1012 1\n1013 4\n1006 2\n1006 5",
      "expected": "пауза 1\nпауза 2\nпауза 4\nпауза 8\nпауза 10\nпауза 1"
     },
     {
      "input": "30\n10\n3\n1001 100\n4001 50\n1006 0",
      "expected": "пауза 1\nнужен вход"
     },
     {
      "input": "30\n10\n4\n1006 3\n1011 10\n1006 9\n1000 60",
      "expected": "пауза 1\nпауза 1\nпауза 2\nготово"
     }
    ]
   },
   {
    "q": "Догоните события после обрывов: отбросьте повторы, заметьте пропуски и выдайте события строго по порядку.\n\nВходные данные:\nПервая строка — целое число last, номер последнего обработанного события. Вторая — целое число n (от 1 до 50). Дальше n строк «номер текст» — события в том порядке, в каком пришли.\n\nВыходные данные:\nДля каждого пришедшего события:\n«повтор N», если номер уже обработан или уже ждёт;\nесли номер — следующий по порядку, «N текст» для него и затем для всех ждущих событий, которые теперь идут подряд;\nиначе событие откладывается и выводится «ждём A-B», где A и B — первый и последний номера недостающего промежутка сразу после обработанных.\nВ конце строка «последнее: L», где L — номер последнего обработанного.",
    "lang": "python",
    "starter": "",
    "solution": "last = int(input())\nwaiting = {}\nfor _ in range(int(input())):\n    number, _, text = input().partition(\" \")\n    number = int(number)\n    if number <= last or number in waiting:\n        print(\"повтор\", number)\n        continue\n    waiting[number] = text\n    if number != last + 1:\n        print(f\"ждём {last + 1}-{min(waiting) - 1}\")\n    while last + 1 in waiting:\n        last += 1\n        print(last, waiting.pop(last))\nprint(\"последнее:\", last)",
    "method": "Ранние события лежат в словаре по номеру. Как только появляется недостающее, цикл while выдаёт всё, что встало в ряд. Недостающий промежуток заканчивается перед самым маленьким из ждущих номеров. По такому сообщению клиент просит у сервера только нужные события.",
    "tests": [
     {
      "input": "41\n5\n42 раз\n42 раз\n44 три\n45 четыре\n43 два",
      "expected": "42 раз\nповтор 42\nждём 43-43\nждём 43-43\n43 два\n44 три\n45 четыре\nпоследнее: 45"
     },
     {
      "input": "0\n4\n5 пять\n3 три\n5 пять\n1 один",
      "expected": "ждём 1-4\nждём 1-2\nповтор 5\n1 один\nпоследнее: 1"
     },
     {
      "input": "7\n2\n7 старое\n8 новое событие",
      "expected": "повтор 7\n8 новое событие\nпоследнее: 8"
     }
    ]
   },
   {
    "q": "Найдите мёртвые соединения по пульсу.\n\nВходные данные:\nПервая строка — два целых числа: interval и timeout в секундах (timeout меньше interval). Вторая — целое число end, время окончания наблюдения. Третья — целое число n (от 1 до 10), сколько соединений. Дальше n строк: имя, время подключения и времена, когда от клиента пришёл pong (по возрастанию, может не быть ни одного).\nСервер шлёт каждому клиенту ping через interval секунд после подключения, потом ещё через interval и так далее. Ответ засчитан, если pong пришёл в промежутке от времени ping до времени ping + timeout включительно. Остальные pong ничего не значат.\n\nВыходные данные:\nДля каждого соединения одна строка: «имя: закрыто T», где T — время первого ping без ответа плюс timeout, или «имя: живо, ответов K», где K — число ping с ответом. Учитываются только ping, для которых ping + timeout не больше end.",
    "lang": "python",
    "starter": "",
    "solution": "interval, timeout = map(int, input().split())\nend = int(input())\nfor _ in range(int(input())):\n    name, start, *pongs = input().split()\n    pongs = [int(x) for x in pongs]\n    ping = int(start) + interval\n    answers = 0\n    dead = None\n    while ping + timeout <= end:\n        if not any(ping <= t <= ping + timeout for t in pongs):\n            dead = ping + timeout\n            break\n        answers += 1\n        ping += interval\n    if dead is None:\n        print(f\"{name}: живо, ответов {answers}\")\n    else:\n        print(f\"{name}: закрыто {dead}\")",
    "method": "Для каждого ping ищем ответ в его окне. Окна не пересекаются, потому что timeout меньше interval. Мёртвое соединение обнаруживается не сразу, а в худшем случае через interval + timeout: это цена, которую выбирают настройками.",
    "tests": [
     {
      "input": "20 5\n70\n2\nanna 0 20 43 65\noleg 10 31",
      "expected": "anna: живо, ответов 3\noleg: закрыто 55"
     },
     {
      "input": "10 2\n30\n3\na 0\nb 25\nc 5 15 18 25",
      "expected": "a: закрыто 12\nb: живо, ответов 0\nc: живо, ответов 2"
     },
     {
      "input": "30 10\n100\n1\nx 0 41 60",
      "expected": "x: закрыто 40"
     }
    ]
   },
   {
    "q": "Соберите кадр WebSocket, каким его отправляет сервер: без маски, с битом FIN.\n\nВходные данные:\nПервая строка — вид: text, ping или close. Вторая строка:\nдля text — целое число k и через пробел непустой текст: сообщение состоит из текста, повторённого k раз (k от 1 до 100000);\nдля ping — текст (может быть пустым);\nдля close — код закрытия и, возможно, через пробел причина.\n\nВыходные данные:\nДве строки. Первая — заголовок кадра шестнадцатеричными цифрами (строчные, без пробелов). Вторая — длина данных в байтах.\nПервый байт — 128 плюс код операции: text 1, close 8, ping 9. Дальше длина: до 125 — один байт; до 65535 — байт 126 и 2 байта длины; больше — байт 127 и 8 байтов длины (старший байт первым). Данные close — 2 байта кода и причина в UTF-8.\nЕсли данные ping или close длиннее 125 байтов, выведите одну строку «слишком длинный служебный кадр».",
    "lang": "python",
    "starter": "",
    "solution": "kind = input()\nvalue = input()\nif kind == \"text\":\n    count, _, text = value.partition(\" \")\n    body, opcode = text.encode() * int(count), 1\nelif kind == \"close\":\n    code, _, reason = value.partition(\" \")\n    body, opcode = int(code).to_bytes(2, \"big\") + reason.encode(), 8\nelse:\n    body, opcode = value.encode(), 9\n\nsize = len(body)\nhead = bytes([128 + opcode])\nif size <= 125:\n    head += bytes([size])\nelif size <= 65535:\n    head += bytes([126]) + size.to_bytes(2, \"big\")\nelse:\n    head += bytes([127]) + size.to_bytes(8, \"big\")\nif opcode >= 8 and size > 125:\n    print(\"слишком длинный служебный кадр\")\nelse:\n    print(head.hex())\n    print(size)",
    "method": "Длину считаем в байтах: русская буква занимает в UTF-8 два. Метод to_bytes с порядком big ставит старший байт первым, как требует протокол. Маленькое сообщение получает заголовок всего в 2 байта.",
    "tests": [
     {
      "input": "text\n1 чай",
      "expected": "8106\n6"
     },
     {
      "input": "text\n63 чт",
      "expected": "817e00fc\n252"
     },
     {
      "input": "close\n1000 пока",
      "expected": "880a\n10"
     }
    ]
   },
   {
    "q": "Разберите поток кадров от клиента и соберите из них сообщения.\n\nВходные данные:\nОдна строка — байты шестнадцатеричными цифрами: один или несколько кадров подряд, все целые. Длина данных в каждом кадре не больше 125 байтов, текст всегда в правильном UTF-8.\n\nВыходные данные:\nПо строке на каждое готовое сообщение или служебный кадр, в порядке окончания:\n«текст: X» — собранный текст (код 1 и продолжения с кодом 0);\n«байты: X» — двоичное сообщение (код 2 и продолжения) шестнадцатеричными цифрами;\n«ping: X» — текст из кадра с кодом 9;\n«закрытие: код причина» — код 8; без причины — только код, а если данных нет, то 1005. После закрытия чтение прекращается.\nКлиент обязан маскировать кадры. Встретив кадр без маски, выведите «ошибка 1002» и остановитесь.",
    "lang": "python",
    "starter": "",
    "solution": "data = bytes.fromhex(input())\nat = 0\nparts, kind = b\"\", 0\nwhile at < len(data):\n    first, second = data[at], data[at + 1]\n    if second < 128:\n        print(\"ошибка 1002\")\n        break\n    size = second & 127\n    mask = data[at + 2:at + 6]\n    body = bytes(b ^ mask[i % 4] for i, b in enumerate(data[at + 6:at + 6 + size]))\n    at += 6 + size\n    opcode, final = first & 15, first >= 128\n    if opcode == 8:\n        code = int.from_bytes(body[:2], \"big\") if body else 1005\n        print(f\"закрытие: {code} {body[2:].decode()}\".rstrip())\n        break\n    if opcode == 9:\n        print(\"ping:\", body.decode())\n        continue\n    if opcode in (1, 2):\n        parts, kind = b\"\", opcode\n    parts += body\n    if final:\n        print(\"текст: \" + parts.decode() if kind == 1 else \"байты: \" + parts.hex())",
    "method": "Части копим байтами и превращаем в текст только в конце: граница кадра может разрезать русскую букву пополам. Ping обрабатываем отдельно и не трогаем накопленное, потому что он может прийти между частями. Повторная операция ^ с той же маской снимает её.",
    "tests": [
     {
      "input": "818537fa213d7f9f4d5158898137fa213d06888a37fa213d3412f182e744f187e74a818237fa213d5995",
      "expected": "текст: Hello\nping: 1\nзакрытие: 1000 пока"
     },
     {
      "input": "018337fa213de67df1898137fa213d06808337fa213d872a98028237fa213d3705808137fa213d27888037fa213d",
      "expected": "ping: 1\nтекст: чай\nбайты: 00ff10\nзакрытие: 1005"
     },
     {
      "input": "818237fa213d589181026869",
      "expected": "текст: ok\nошибка 1002"
     }
    ]
   },
   {
    "q": "Соберите надёжного клиента: он подтверждает доставку своих сообщений, а после обрыва восстанавливает подписки и досылает неподтверждённое.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 60). Дальше n событий:\n«join комната» и «leave комната» — программа меняет желаемые подписки;\n«say текст» — программа отправляет сообщение; оно получает номер 1, 2, 3…;\n«open» — соединение открыто; «close» — оборвалось;\n«ack номер» — сервер подтвердил сообщение.\nВначале соединения нет. Повторный join той же комнаты и leave комнаты, на которую нет подписки, ничего не делают.\n\nВыходные данные:\nВсё, что клиент отправляет в сеть, по строке на сообщение:\n«join комната», «leave комната», «say номер текст».\nЕсли соединения нет, ничего не отправляется, но подписки и сообщения запоминаются. После open клиент отправляет join для всех желаемых комнат в порядке подписки, затем все неподтверждённые сообщения по возрастанию номера.\nВ конце строка «не подтверждено: » и номера через пробел или «нет».",
    "lang": "python",
    "starter": "",
    "solution": "rooms = {}\npending = {}\nonline = False\nnumber = 0\n\ndef send(text):\n    if online:\n        print(text)\n\nfor _ in range(int(input())):\n    event, _, value = input().partition(\" \")\n    if event == \"join\" and value not in rooms:\n        rooms[value] = True\n        send(f\"join {value}\")\n    elif event == \"leave\" and value in rooms:\n        del rooms[value]\n        send(f\"leave {value}\")\n    elif event == \"say\":\n        number += 1\n        pending[number] = value\n        send(f\"say {number} {value}\")\n    elif event == \"ack\":\n        pending.pop(int(value), None)\n    elif event == \"close\":\n        online = False\n    elif event == \"open\":\n        online = True\n        for room in rooms:\n            send(f\"join {room}\")\n        for key, text in pending.items():\n            send(f\"say {key} {text}\")\nprint(\"не подтверждено:\", \" \".join(map(str, pending)) or \"нет\")",
    "method": "Клиент хранит не историю команд, а желаемое состояние: список комнат и неподтверждённые сообщения. После обрыва хватает отправить это состояние заново. Сообщение может дойти дважды, поэтому вместе с ним едет номер: по нему сервер отбросит повтор.",
    "tests": [
     {
      "input": "8\njoin sales\nsay привет\nopen\nsay как дела\nack 1\nclose\nopen\nack 2",
      "expected": "join sales\nsay 1 привет\nsay 2 как дела\njoin sales\nsay 2 как дела\nне подтверждено: нет"
     },
     {
      "input": "8\nopen\njoin a\njoin b\njoin a\nclose\nleave a\nsay ау\nopen",
      "expected": "join a\njoin b\njoin b\nsay 1 ау\nне подтверждено: 1"
     },
     {
      "input": "5\nopen\nleave x\njoin x\nleave x\nack 9",
      "expected": "join x\nleave x\nне подтверждено: нет"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Каким кодом сервер соглашается перейти на WebSocket?",
    "o": [
     "200",
     "101",
     "201",
     "302"
    ],
    "a": 1,
    "e": "101 Switching Protocols: дальше по этому же соединению идут кадры WebSocket."
   },
   {
    "q": "Зачем клиент посылает Sec-WebSocket-Key?",
    "o": [
     "Зашифровать все сообщения соединения",
     "Убедиться, что сервер понимает WebSocket",
     "Доказать серверу, кто именно вошёл",
     "Ограничить число сообщений в минуту"
    ],
    "a": 1,
    "e": "Сервер возвращает хеш от ключа и известной строки. Ни входа, ни шифрования это не даёт."
   },
   {
    "q": "Что означает код закрытия 1006?",
    "o": [
     "Клиент закрыл соединение как обычно",
     "Связь оборвалась без кадра закрытия",
     "Сервер отказал из-за нехватки прав",
     "Сообщение оказалось слишком большим"
    ],
    "a": 1,
    "e": "Этот код не передают по сети: его подставляет своя сторона, не дождавшись вежливого прощания."
   },
   {
    "q": "Почему нужен ping, если соединение и так открыто?",
    "o": [
     "Без него не заметить пропавшего собеседника",
     "Без него нельзя отправлять текст",
     "Он ускоряет доставку сообщений",
     "Он проверяет токен клиента"
    ],
    "a": 0,
    "e": "При обрыве сети кадр закрытия не приходит, и соединение выглядит живым."
   },
   {
    "q": "Как отправить кадр ping из JavaScript в браузере?",
    "o": [
     "Вызвать метод ws.ping()",
     "Передать в ws.send число 9",
     "Создать событие ping вручную",
     "Никак: договариваются об обычных сообщениях"
    ],
    "a": 3,
    "e": "Браузер сам отвечает на ping сервера, но собственного метода для отправки не даёт."
   },
   {
    "q": "Зачем к паузе перед переподключением добавляют случайность?",
    "o": [
     "Чтобы клиенты не пришли все одновременно",
     "Чтобы сервер не узнал клиента",
     "Чтобы пауза всегда была короче",
     "Чтобы обойти лимит запросов"
    ],
    "a": 0,
    "e": "После падения сервера тысячи клиентов с одинаковой паузой вернулись бы в одну секунду."
   },
   {
    "q": "Соединение закрыто с кодом 1008: нет прав. Что делать клиенту?",
    "o": [
     "Подключаться снова без паузы",
     "Подключаться снова с растущей паузой",
     "Обновить вход, а не повторять попытки",
     "Отправить последнее сообщение ещё раз"
    ],
    "a": 2,
    "e": "Причина не исчезнет сама. Нужен новый токен или вход пользователя."
   },
   {
    "q": "После события 41 пришло событие 44. Что это значит?",
    "o": [
     "Сервер прислал повтор старого события",
     "События 42 и 43 пропущены, их нужно запросить",
     "Так бывает всегда, номера ничего не значат",
     "Соединение закроется через три секунды"
    ],
    "a": 1,
    "e": "Номера идут подряд, поэтому дыра сразу видна."
   },
   {
    "q": "Клиент маскирует свои кадры. Защищает ли это от чтения?",
    "o": [
     "Да, маску знает только сервер",
     "Да, если маска случайная",
     "Нет, маска едет в том же кадре",
     "Нет, но мешает изменить текст"
    ],
    "a": 2,
    "e": "От чтения защищает wss://. Маска нужна из-за старых посредников в сети."
   },
   {
    "q": "Что произойдёт при вызове send в состоянии CONNECTING в браузере?",
    "o": [
     "Ошибка: соединение ещё не открыто",
     "Сообщение уйдёт после открытия само",
     "Сообщение уйдёт обычным запросом HTTP",
     "Браузер откроет второе соединение"
    ],
    "a": 0,
    "e": "Сообщения копят в своей очереди и отправляют в обработчике open."
   }
  ]
 },
 {
  "id": "ap-4-4",
  "body": "## Общение в реальном времени: чем живёт сервер\n**Real-Time Communication** — общение в реальном времени: событие доходит до человека за доли секунды, и ему не нужно обновлять страницу. Чат, совместное редактирование, курьер на карте, оповещение «заказ готов» — всё это оно.\n\nВ прошлом уроке вы смотрели на WebSocket глазами клиента. У сервера забот больше:\n- он держит тысячи открытых соединений одновременно и помнит, чьи они;\n- решает, кому отправить сообщение: всем, одной комнате или одному человеку;\n- проверяет, кто подключился и что ему можно;\n- не даёт одному медленному клиенту задержать остальных;\n- переживает собственную перезагрузку и работает в нескольких копиях.\n\nГлавное отличие от обычного REST: обычный обработчик ответил и всё забыл. Сервер WebSocket **хранит состояние** — открытое соединение живёт в памяти одного процесса. Почти все трудности урока растут отсюда.\n\n## WebSocket Server: цикл обработчика\nНа каждое соединение сервер запускает отдельную асинхронную функцию. Она живёт столько же, сколько соединение:\n- рукопожатие: принять или отказать;\n- вход: выяснить, кто это;\n- цикл: получить сообщение, проверить, обработать;\n- уборка: убрать соединение из всех списков, что бы ни случилось.\n\nНа FastAPI (**FastAPI WebSockets**) самый маленький сервер выглядит так:\n```python\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\n\n@app.websocket(\"/echo\")\nasync def echo(ws: WebSocket):\n    await ws.accept()\n    try:\n        while True:\n            data = await ws.receive_json()\n            await ws.send_json({\"type\": \"echo\", \"text\": data[\"text\"]})\n    except WebSocketDisconnect as error:\n        print(\"клиент ушёл, код\", error.code)\n\nwith TestClient(app).websocket_connect(\"/echo\") as ws:\n    ws.send_json({\"text\": \"привет\"})\n    print(ws.receive_json())\n# {'type': 'echo', 'text': 'привет'}\n# клиент ушёл, код 1000\n```\n`accept()` завершает рукопожатие ответом `101`. Уход клиента приходит не как сообщение, а как исключение `WebSocketDisconnect`. `TestClient` подключается к приложению прямо в программе, без сети, — так удобно писать тесты.\n\n### Договор о сообщениях\nУ WebSocket нет ни путей, ни методов, ни кодов ответа. Их придумываете вы. Обычно каждое сообщение — объект JSON с полем `type`:\n```text\nклиент → {\"type\": \"join\", \"room\": \"sales\"}\nсервер → {\"type\": \"joined\", \"room\": \"sales\", \"online\": 3}\nклиент → {\"type\": \"message\", \"room\": \"sales\", \"text\": \"Привет\", \"client_id\": \"a1\"}\nсервер → {\"type\": \"message\", \"seq\": 58, \"room\": \"sales\", \"user\": \"Аня\", \"text\": \"Привет\", \"client_id\": \"a1\"}\nсервер → {\"type\": \"error\", \"code\": \"bad_message\", \"detail\": \"Нет поля text\"}\n```\nПоле `seq` — номер события в комнате, по нему клиент замечает пропуски. Поле `client_id` придумывает клиент: так он узнаёт своё сообщение и не показывает его дважды.\n\nНа плохое сообщение отвечайте сообщением `error`, а не исключением: иначе одна опечатка клиента оборвёт соединение.\n\n## Broadcasting: рассылка всем\n**Broadcasting** (рассылка) — отправить одно сообщение всем подключённым. Нужен список соединений. Его держат в отдельном классе:\n```python\nimport asyncio\n\nclass Connection:\n    \"\"\"Замена настоящего соединения, чтобы пример работал без сети.\"\"\"\n    def __init__(self, name, broken=False):\n        self.name, self.broken = name, broken\n\n    async def send(self, text):\n        if self.broken:\n            raise ConnectionError(\"соединение закрыто\")\n        print(f\"{self.name} получил: {text}\")\n\nclass Hub:\n    def __init__(self):\n        self.connections = set()\n\n    async def broadcast(self, text):\n        targets = list(self.connections)\n        results = await asyncio.gather(*(c.send(text) for c in targets), return_exceptions=True)\n        for connection, result in zip(targets, results):\n            if isinstance(result, Exception):\n                self.connections.discard(connection)\n\nasync def main():\n    hub = Hub()\n    for connection in (Connection(\"Аня\"), Connection(\"Олег\", broken=True)):\n        hub.connections.add(connection)\n    await hub.broadcast(\"первое\")       # Аня получил: первое\n    await hub.broadcast(\"второе\")       # Аня получил: второе\n    print(len(hub.connections))         # 1\n\nasyncio.run(main())\n```\nТри важные мелочи:\n- `list(self.connections)` — копия. Пока идёт `await`, кто-то может подключиться, а менять множество во время обхода нельзя: будет `RuntimeError: Set changed size during iteration`;\n- `return_exceptions=True` — ошибка одного получателя не отменяет рассылку остальным;\n- сломанные соединения сразу убираем.\n\n### Медленный клиент\nПредставьте телефон в метро: он принимает по килобайту в секунду, а чат шлёт сто. Если ждать каждого по очереди, все получат сообщения со скоростью самого медленного. Если не ждать, неотправленное копится в памяти сервера.\n\nРешение — у каждого соединения своя **ограниченная** очередь и своя задача, которая её отправляет. Рассылка только кладёт сообщение в очередь и никого не ждёт:\n```python\nimport asyncio\n\nclass Client:\n    def __init__(self, name, limit):\n        self.name = name\n        self.queue = asyncio.Queue(maxsize=limit)\n\n    def push(self, text):\n        try:\n            self.queue.put_nowait(text)\n            return True\n        except asyncio.QueueFull:\n            return False\n\nclient = Client(\"телефон\", limit=2)\nprint([client.push(t) for t in (\"a\", \"b\", \"c\")])      # [True, True, False]\n```\nЧто делать, когда очередь полна, решает смысл данных:\n- чат: закрыть соединение. Клиент подключится заново и догонит пропущенное по номеру `seq`;\n- курс валют или место курьера: выбросить старое, важно только последнее значение.\n\n## Rooms: комнаты\n**Комната** (room) — именованная группа соединений. Сообщение уходит только её участникам. Комнатой бывает чат, документ, заказ, а ещё человек: комната `user:7` объединяет все вкладки и телефоны пользователя 7, и личное оповещение посылают в неё.\n\nХранят комнаты в словаре «имя → множество соединений»:\n```python\nfrom collections import defaultdict\n\nrooms = defaultdict(set)\n\ndef join(room, connection):\n    rooms[room].add(connection)\n\ndef leave_all(connection):\n    for room in list(rooms):\n        rooms[room].discard(connection)\n        if not rooms[room]:\n            del rooms[room]\n\njoin(\"sales\", \"c1\")\njoin(\"sales\", \"c2\")\njoin(\"help\", \"c1\")\nleave_all(\"c1\")\nprint(dict(rooms))      # {'sales': {'c2'}}\n```\nПустую комнату удаляйте. Иначе за месяц словарь заполнится миллионом пустых множеств — это утечка памяти.\n\nПраво войти в комнату проверяйте **при каждом** `join`. То, что человек вошёл в систему, не значит, что ему открыт чужой заказ.\n\n### Кто в сети\nСписок «кто онлайн» (presence) считают по людям, а не по соединениям. У Ани две вкладки: закрыв одну, она остаётся в сети. Событие «Аня вышла» посылают, только когда закрылось последнее её соединение. А чтобы имя не мигало при каждом обрыве связи, выход обычно объявляют с задержкой в несколько секунд.\n\n## WebSocket Authentication: кто подключился\nБраузерный `new WebSocket(url)` не умеет отправлять заголовок `Authorization`. Поэтому токен передают иначе.\n\n- **Cookie сессии.** Браузер пришлёт её сам. Но её пришлёт и страница чужого сайта, ведь CORS на WebSocket не действует. Поэтому обязательно сверяйте заголовок `Origin` со списком своих адресов.\n- **Первое сообщение.** Клиент подключается и первым делом шлёт `{\"type\": \"auth\", \"token\": \"…\"}`. До этого сервер ничего ему не отдаёт и ждёт не дольше 5–10 секунд.\n- **Одноразовый билет.** Обычным запросом `POST /ws-tickets` с заголовком `Authorization` клиент получает случайную строку, которая живёт около 30 секунд и годится один раз. Её кладут в адрес: `wss://example.com/ws?ticket=…`.\n\n> Сам токен доступа в адрес не кладите: адреса попадают в журналы сервера и прокси. Билет там безвреден, потому что уже использован.\n\nУ не-браузерных клиентов таких ограничений нет, они шлют обычный `Authorization`.\n\n### Коды закрытия\nОтказать можно в двух местах. **До** `accept()` — клиент получит обычный ответ HTTP `403`, а браузер покажет странице только общий код `1006`. **После** `accept()` — закрытие с кодом, который страница увидит:\n- `1000` — всё в порядке; `1001` — сервер выключается или вкладка ушла со страницы;\n- `1008` — нарушены правила (нет прав, слишком частые сообщения);\n- `1009` — сообщение слишком большое; `1011` — ошибка на сервере; `1012` — сервер перезапускается;\n- `4000`–`4999` — ваши собственные. Часто берут похожие на HTTP: `4401` — не вошёл, `4403` — нельзя.\n\nКод важен клиенту: после `1012` надо подключиться снова, а после `4401` бесполезно повторять со старым токеном.\n\n### Вход закончился, а соединение живёт\nREST проверяет токен в каждом запросе. WebSocket — один раз, а потом может жить сутки. Запомните срок токена и закройте соединение, когда он выйдет. Если пользователя заблокировали, найдите соединения в его комнате `user:7` и закройте их.\n\n## Всё вместе на FastAPI\n```python\nfrom collections import defaultdict\nfrom fastapi import FastAPI, WebSocket, WebSocketDisconnect\nfrom fastapi.testclient import TestClient\n\napp = FastAPI()\nUSERS = {\"token-anna\": \"Аня\", \"token-oleg\": \"Олег\"}     # вместо проверки JWT\nMEMBERS = {\"sales\": {\"Аня\", \"Олег\"}, \"boss\": {\"Аня\"}}\nrooms = defaultdict(set)\n\nasync def broadcast(room, event):\n    for ws in list(rooms[room]):\n        try:\n            await ws.send_json(event)\n        except (WebSocketDisconnect, RuntimeError):\n            rooms[room].discard(ws)\n\n@app.websocket(\"/ws/{room}\")\nasync def chat(ws: WebSocket, room: str):\n    await ws.accept()\n    try:\n        user = USERS.get((await ws.receive_json()).get(\"token\"))\n        if user is None:\n            await ws.close(code=4401, reason=\"Неверный токен\")\n            return\n        if user not in MEMBERS.get(room, ()):\n            await ws.close(code=4403, reason=\"Нет доступа\")\n            return\n        rooms[room].add(ws)\n        await ws.send_json({\"type\": \"joined\", \"online\": len(rooms[room])})\n        while True:\n            data = await ws.receive_json()\n            text = str(data.get(\"text\", \"\")).strip()\n            if not 1 <= len(text) <= 1000:\n                await ws.send_json({\"type\": \"error\", \"code\": \"bad_text\"})\n                continue\n            await broadcast(room, {\"type\": \"message\", \"user\": user, \"text\": text})\n    except WebSocketDisconnect:\n        pass\n    finally:\n        rooms[room].discard(ws)\n        if not rooms[room]:\n            del rooms[room]\n\nclient = TestClient(app)\nwith client.websocket_connect(\"/ws/sales\") as anna, client.websocket_connect(\"/ws/sales\") as oleg:\n    anna.send_json({\"token\": \"token-anna\"})\n    print(anna.receive_json())              # {'type': 'joined', 'online': 1}\n    oleg.send_json({\"token\": \"token-oleg\"})\n    print(oleg.receive_json())              # {'type': 'joined', 'online': 2}\n    oleg.send_json({\"text\": \"Привет!\"})\n    print(anna.receive_json())              # {'type': 'message', 'user': 'Олег', 'text': 'Привет!'}\n\ntry:\n    with client.websocket_connect(\"/ws/boss\") as oleg:\n        oleg.send_json({\"token\": \"token-oleg\"})\n        oleg.receive_json()\nexcept WebSocketDisconnect as error:\n    print(error.code)                       # 4403\n```\nИмя берётся из токена, а не из сообщения. Если верить полю `user` от клиента, любой напишет от имени директора.\n\nЗдесь рассылка идёт по очереди — для учебного примера годится. В рабочей программе добавьте очереди из раздела о медленном клиенте и срок ожидания первого сообщения.\n\n## Django Channels\nОбычный Django обслуживает запросы, но не WebSocket. Его дополняет **Django Channels** — отдельный пакет. Ставят его вместе с сервером Daphne: `python -m pip install \"channels[daphne]\" channels_redis`.\n\nСловарь у Channels свой:\n- **consumer** — класс, который обслуживает одно соединение, то есть «представление» для WebSocket;\n- **channel layer** — общая почта между процессами, в работе это Redis;\n- **group** — та же комната: `group_add`, `group_discard`, `group_send`.\n\n```python\nfrom channels.generic.websocket import AsyncJsonWebsocketConsumer\n\nclass ChatConsumer(AsyncJsonWebsocketConsumer):\n    async def connect(self):\n        if self.scope[\"user\"].is_anonymous:\n            await self.close()\n            return\n        room_id = self.scope[\"url_route\"][\"kwargs\"][\"room_id\"]\n        self.group = f\"room.{room_id}\"\n        await self.channel_layer.group_add(self.group, self.channel_name)\n        await self.accept()\n\n    async def disconnect(self, code):\n        if hasattr(self, \"group\"):\n            await self.channel_layer.group_discard(self.group, self.channel_name)\n\n    async def receive_json(self, content):\n        await self.channel_layer.group_send(\n            self.group, {\"type\": \"chat.message\", \"text\": content[\"text\"]})\n\n    async def chat_message(self, event):\n        await self.send_json({\"type\": \"message\", \"text\": event[\"text\"]})\n```\n`group_send` не пишет клиентам сам. Он передаёт событие каждому consumer группы, а тот вызывает у себя метод по полю `type`: точки заменяются подчёркиваниями, и `chat.message` попадает в `chat_message`. Забыли метод — получите ошибку `No handler for message type`.\n\nПодключение в `asgi.py`: обычные запросы идут в Django, а WebSocket — в consumer.\n```python\nfrom channels.auth import AuthMiddlewareStack\nfrom channels.routing import ProtocolTypeRouter, URLRouter\nfrom channels.security.websocket import AllowedHostsOriginValidator\nfrom django.core.asgi import get_asgi_application\nfrom django.urls import path\n\nhttp_app = get_asgi_application()\nfrom chat.consumers import ChatConsumer\n\napplication = ProtocolTypeRouter({\n    \"http\": http_app,\n    \"websocket\": AllowedHostsOriginValidator(AuthMiddlewareStack(URLRouter([\n        path(\"ws/rooms/<int:room_id>/\", ChatConsumer.as_asgi()),\n    ]))),\n})\n```\n`AllowedHostsOriginValidator` сверяет `Origin` с `ALLOWED_HOSTS`, `AuthMiddlewareStack` кладёт в `scope[\"user\"]` пользователя из сессии. Приложение импортируют после `get_asgi_application()`, иначе модели ещё не загружены.\n\n## Масштабирование: копий сервера несколько\nАня подключена к копии A, Олег — к копии B. Словарь `rooms` у каждой свой, и сообщение Ани до Олега не дойдёт. Это касается и одного компьютера: `uvicorn --workers 4` — четыре отдельных процесса.\n\nНужен посредник. Каждая копия публикует событие в общий канал (Redis Pub/Sub, NATS, Kafka), все копии его читают, и каждая рассылает **своим** соединениям:\n```python\nimport json\nimport redis.asyncio as redis\n\nasync def publish(connection, room, event):\n    await connection.publish(f\"room:{room}\", json.dumps(event, ensure_ascii=False))\n\nasync def listen(connection, broadcast):\n    async with connection.pubsub() as pubsub:\n        await pubsub.psubscribe(\"room:*\")\n        async for message in pubsub.listen():\n            if message[\"type\"] == \"pmessage\":\n                room = message[\"channel\"].split(\":\", 1)[1]\n                await broadcast(room, json.loads(message[\"data\"]))\n\n# connection = redis.from_url(\"redis://localhost\", decode_responses=True)\n```\nОтправитель тоже рассылает только то, что пришло из канала, иначе его комната увидит сообщение дважды. Channels делает всё это сам через `channels_redis`.\n\nRedis Pub/Sub ничего не хранит: копия отключилась на секунду — сообщения пропали. Поэтому порядок такой: **сначала записать в базу и получить номер, потом разослать**. Клиент после обрыва говорит «у меня последний номер 57», а сервер досылает 58 и дальше.\n\n### Прокси и выкладка\nNginx для WebSocket настраивают отдельно:\n```text\nlocation /ws/ {\n    proxy_pass http://app;\n    proxy_http_version 1.1;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection \"upgrade\";\n    proxy_read_timeout 120s;\n}\n```\nПо умолчанию Nginx закрывает соединение, в котором 60 секунд ничего не было. Поэтому ping шлют чаще, чем истекает этот срок, например раз в 20–30 секунд.\n\n- При выкладке новой версии рвутся **все** соединения сразу. Закрывайте их с кодом `1012` постепенно, а клиент пусть ждёт случайную паузу — иначе тысячи клиентов вернутся в одну секунду и уронят сервер.\n- Каждое соединение занимает файловый дескриптор, проверьте предел `ulimit -n`.\n- Следите за числом соединений, длиной очередей и частотой переподключений.\n\n## Частые ошибки\n- Нет `finally`: после обрыва соединение остаётся в списке навсегда.\n- В обработчике вызвана обычная блокирующая функция, например `time.sleep` или синхронный запрос к базе. Замирают все соединения процесса.\n- Размер и частота сообщений не ограничены.\n- Важные данные отправляют только через WebSocket и не хранят. Он сообщает новости, а правда лежит в базе.\n\n## Итоги\n- Обработчик живёт вместе с соединением: принять, проверить, слушать, убрать в `finally`.\n- Рассылка идёт по копии списка, ошибка одного не мешает другим, очередь каждого ограничена.\n- Комната — множество соединений; права проверяют при каждом входе.\n- В браузере вход — через cookie с проверкой `Origin`, первое сообщение или одноразовый билет.\n- В Channels событие `chat.message` обрабатывает метод `chat_message`.\n- Несколько копий связывает Redis или брокер, а пропущенное досылают из базы по номеру.",
  "tasks": [
   {
    "q": "Смоделируйте комнаты сервера WebSocket. Соединение может состоять в нескольких комнатах. Сообщение получают все участники комнаты, кроме отправителя.\n\nВходные данные:\nПервая строка — целое число n (от 1 до 100). Далее n команд: «join соединение комната», «leave соединение комната», «close соединение» (выйти из всех комнат) или «send соединение комната текст» (текст — одно слово). Имена без пробелов.\n\nВыходные данные:\nДля каждой команды send — одна строка: «получатели: » и имена по алфавиту через пробел. Если получать некому, «получатели: нет». Если отправитель сам не состоит в комнате, выведите «отказ».",
    "lang": "python",
    "starter": "",
    "solution": "from collections import defaultdict\n\nrooms = defaultdict(set)\nfor _ in range(int(input())):\n    parts = input().split()\n    action, who = parts[0], parts[1]\n    if action == \"join\":\n        rooms[parts[2]].add(who)\n    elif action == \"leave\":\n        rooms[parts[2]].discard(who)\n    elif action == \"close\":\n        for members in rooms.values():\n            members.discard(who)\n    elif who not in rooms[parts[2]]:\n        print(\"отказ\")\n    else:\n        print(\"получатели:\", \" \".join(sorted(rooms[parts[2]] - {who})) or \"нет\")",
    "method": "Комната — множество, поэтому повторный вход ничего не портит, а discard не падает, если соединения уже нет. Проверка отправителя обязательна: без неё в закрытую комнату мог бы писать кто угодно.",
    "tests": [
     {
      "input": "5\njoin c1 sales\njoin c3 sales\njoin c2 sales\nsend c1 sales привет\nsend c9 sales взлом",
      "expected": "получатели: c2 c3\nотказ"
     },
     {
      "input": "6\njoin a x\njoin b x\njoin b y\nclose b\nsend a x эй\nsend b y эй",
      "expected": "получатели: нет\nотказ"
     },
     {
      "input": "5\njoin a x\njoin a x\njoin b x\nleave a x\nsend b x ку",
      "expected": "получатели: нет"
     }
    ]
   },
   {
    "q": "Сервер ждёт первым сообщением вход в виде JSON: {\"type\": \"auth\", \"token\": \"…\"}. Решите, что сделать с соединением.\n\nВходные данные:\nПервая строка — пары «токен:имя» через пробел. Вторая — первое сообщение клиента (может оказаться не JSON или не объектом).\n\nВыходные данные:\n«1008 неверное сообщение», если это не объект JSON или его type не равен auth. «4401 неверный токен», если токен не найден или его нет. Иначе «вошёл: имя».",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nusers = dict(pair.split(\":\") for pair in input().split())\ntry:\n    data = json.loads(input())\nexcept json.JSONDecodeError:\n    data = None\nif not isinstance(data, dict) or data.get(\"type\") != \"auth\":\n    print(\"1008 неверное сообщение\")\nelif not isinstance(data.get(\"token\"), str) or data[\"token\"] not in users:\n    print(\"4401 неверный токен\")\nelse:\n    print(\"вошёл:\", users[data[\"token\"]])",
    "method": "Данным клиента нельзя доверять: там может быть и не JSON, и число вместо объекта, и список вместо строки токена. Список в роли ключа словаря вызвал бы TypeError, поэтому тип проверяется заранее. Разные коды помогают клиенту понять, надо ли получать новый токен.",
    "tests": [
     {
      "input": "t1:Аня t2:Олег\n{\"type\": \"auth\", \"token\": \"t2\"}",
      "expected": "вошёл: Олег"
     },
     {
      "input": "t1:Аня\n{\"type\": \"auth\", \"token\": [\"t1\"]}",
      "expected": "4401 неверный токен"
     },
     {
      "input": "t1:Аня\nпривет",
      "expected": "1008 неверное сообщение"
     }
    ]
   },
   {
    "q": "Проверьте заголовок Origin до рукопожатия. Сравнивать нужно схему, узел и порт целиком: похожий адрес чужого сайта не должен пройти.\n\nВходные данные:\nПервая строка — разрешённые источники через пробел, например «https://example.com https://app.example.com:8443». Вторая — число n (от 1 до 50). Далее n строк: Origin или «-», если заголовка нет.\n\nВыходные данные:\nn строк: «101», если источник разрешён, иначе «403». Регистр букв не важен. Порт 443 для https и 80 для http означает то же, что его отсутствие. Отсутствие заголовка — «403».",
    "lang": "python",
    "starter": "",
    "solution": "from urllib.parse import urlsplit\n\nDEFAULT = {\"https\": 443, \"http\": 80}\n\ndef parse(origin):\n    parts = urlsplit(origin.lower())\n    return parts.scheme, parts.hostname, parts.port or DEFAULT.get(parts.scheme)\n\nallowed = {parse(item) for item in input().split()}\nfor _ in range(int(input())):\n    origin = input()\n    print(\"101\" if origin != \"-\" and parse(origin) in allowed else \"403\")",
    "method": "Проверки через startswith или in опасны: адрес https://example.com.evil.test начинается с разрешённого. Поэтому адрес разбирают на части и сравнивают их целиком, а порт по умолчанию приводят к одному виду.",
    "tests": [
     {
      "input": "https://example.com\n4\nhttps://example.com\nhttps://example.com.evil.test\nhttp://example.com\n-",
      "expected": "101\n403\n403\n403"
     },
     {
      "input": "https://app.example.com:8443 http://localhost:3000\n3\nhttps://app.example.com\nhttp://LOCALHOST:3000\nhttps://app.example.com:8443",
      "expected": "403\n101\n101"
     },
     {
      "input": "https://Example.com\n2\nhttps://example.com:443\nhttps://example.com:80",
      "expected": "101\n403"
     }
    ]
   },
   {
    "q": "У каждого соединения есть очередь на отправку не длиннее k сообщений. Если при рассылке очередь клиента уже полна, сервер закрывает его соединение.\n\nВходные данные:\nПервая строка — число k (от 1 до 100). Вторая — имена клиентов через пробел. Третья — число n (от 1 до 200). Далее n строк: «send» — рассылка всем подключённым, или «ok имя число» — клиент принял столько сообщений из своей очереди (не больше, чем в ней есть; для закрытого клиента строка ничего не меняет).\n\nВыходные данные:\nДля каждого закрытого клиента в момент закрытия строка «закрыт имя на рассылке номер» (рассылки считаются с 1; если закрывается несколько, то в порядке второй строки). В конце строка «остались: » и имена через пробел с длиной очереди в виде имя=длина или «остались: никто».",
    "lang": "python",
    "starter": "",
    "solution": "limit = int(input())\nqueues = {name: 0 for name in input().split()}\nnumber = 0\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"send\":\n        number += 1\n        for name in list(queues):\n            if queues[name] == limit:\n                del queues[name]\n                print(\"закрыт\", name, \"на рассылке\", number)\n            else:\n                queues[name] += 1\n    elif parts[1] in queues:\n        queues[parts[1]] -= int(parts[2])\nprint(\"остались:\", \" \".join(f\"{name}={size}\" for name, size in queues.items()) or \"никто\")",
    "method": "Ограниченная очередь защищает память сервера и скорость остальных клиентов. Обход идёт по копии списка имён, потому что словарь меняется прямо в цикле. Закрытый клиент подключится снова и догонит пропущенное по номеру.",
    "tests": [
     {
      "input": "2\npc phone\n5\nsend\nok pc 1\nsend\nok pc 1\nsend",
      "expected": "закрыт phone на рассылке 3\nостались: pc=1"
     },
     {
      "input": "1\na b\n3\nsend\nsend\nok a 1",
      "expected": "закрыт a на рассылке 2\nзакрыт b на рассылке 2\nостались: никто"
     },
     {
      "input": "3\nx\n3\nsend\nsend\nok x 2",
      "expected": "остались: x=0"
     }
    ]
   },
   {
    "q": "Посчитайте, когда показывать «в сети» и «не в сети». У одного человека может быть несколько соединений сразу.\n\nВходные данные:\nПервая строка — число n (от 1 до 200). Далее n строк: «open соединение человек» или «close соединение». Номера соединений не повторяются, закрываются только открытые.\n\nВыходные данные:\nСтрока «+ человек», когда у человека появилось первое соединение, и «- человек», когда закрылось последнее. Последняя строка — «в сети: » и число людей.",
    "lang": "python",
    "starter": "",
    "solution": "owner = {}\ncounts = {}\nfor _ in range(int(input())):\n    parts = input().split()\n    if parts[0] == \"open\":\n        user = owner[parts[1]] = parts[2]\n        counts[user] = counts.get(user, 0) + 1\n        if counts[user] == 1:\n            print(\"+\", user)\n    else:\n        user = owner.pop(parts[1])\n        counts[user] -= 1\n        if counts[user] == 0:\n            del counts[user]\n            print(\"-\", user)\nprint(\"в сети:\", len(counts))",
    "method": "Считать нужно соединения каждого человека: событие возникает только при переходе с нуля на один и обратно. Если слать событие на каждое закрытие, человек с двумя вкладками «выйдет», закрыв одну из них.",
    "tests": [
     {
      "input": "4\nopen c1 Аня\nopen c2 Аня\nclose c1\nopen c3 Олег",
      "expected": "+ Аня\n+ Олег\nв сети: 2"
     },
     {
      "input": "4\nopen c1 Аня\nclose c1\nopen c2 Аня\nclose c2",
      "expected": "+ Аня\n- Аня\n+ Аня\n- Аня\nв сети: 0"
     },
     {
      "input": "3\nopen 1 A\nopen 2 B\nclose 1",
      "expected": "+ A\n+ B\n- A\nв сети: 1"
     }
    ]
   },
   {
    "q": "Клиент вернулся после обрыва и называет номер последнего полученного события. Сервер хранит только последние k событий комнаты. Решите, что ему ответить.\n\nВходные данные:\nПервая строка — число k (от 1 до 1000). Вторая — число событий в комнате за всё время, m (от 0 до 10000); события пронумерованы от 1 до m. Третья — число запросов n (от 1 до 50). Далее n строк — номер last, который назвал клиент (от 0 до 20000).\n\nВыходные данные:\nДля каждого запроса: «всё получено», если новых событий нет; «дослать a-b» — номера первого и последнего пропущенного, если все они ещё хранятся; «загрузить заново», если часть пропущенных уже удалена или клиент назвал номер больше m.",
    "lang": "python",
    "starter": "",
    "solution": "keep = int(input())\ntotal = int(input())\noldest = max(1, total - keep + 1)\nfor _ in range(int(input())):\n    last = int(input())\n    if last == total:\n        print(\"всё получено\")\n    elif last > total or last + 1 < oldest:\n        print(\"загрузить заново\")\n    else:\n        print(f\"дослать {last + 1}-{total}\")",
    "method": "Первое нужное событие — last + 1, его сравнивают с самым старым из хранимых. Номер больше m возможен, если комнату на сервере пересоздали: верить такому номеру нельзя, безопаснее загрузить всё обычным запросом.",
    "tests": [
     {
      "input": "10\n58\n4\n57\n58\n48\n47",
      "expected": "дослать 58-58\nвсё получено\nдослать 49-58\nзагрузить заново"
     },
     {
      "input": "100\n3\n2\n0\n7",
      "expected": "дослать 1-3\nзагрузить заново"
     },
     {
      "input": "5\n0\n1\n0",
      "expected": "всё получено"
     }
    ]
   },
   {
    "q": "Копий сервера несколько, их связывает общий канал. Копия, получившая сообщение от клиента, публикует его в канал, а каждая копия рассылает его своим участникам комнаты (отправителю тоже). Посчитайте работу.\n\nВходные данные:\nПервая строка — число соединений n (от 1 до 100). Далее n строк «соединение копия комната» (каждое соединение — в одной комнате). Затем число сообщений m (от 1 до 100) и m строк — имя соединения-отправителя.\n\nВыходные данные:\nДля каждого сообщения строка: копии, у которых есть участники этой комнаты, в виде «копия:число» по алфавиту через пробел. Последняя строка — «без канала потерялось бы: » и число доставок, которые пришлись на копии, отличные от копии отправителя.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import Counter\n\nplace = {}\nfor _ in range(int(input())):\n    name, server, room = input().split()\n    place[name] = (server, room)\nlost = 0\nfor _ in range(int(input())):\n    home, room = place[input()]\n    counts = Counter(server for server, r in place.values() if r == room)\n    print(\" \".join(f\"{server}:{counts[server]}\" for server in sorted(counts)))\n    lost += sum(counts.values()) - counts[home]\nprint(\"без канала потерялось бы:\", lost)",
    "method": "Соединение живёт в памяти одной копии, и только она может в него написать. Без общего канала сообщение увидели бы лишь соседи отправителя по копии. Итог показывает, сколько людей остались бы без сообщения.",
    "tests": [
     {
      "input": "4\nc1 A sales\nc2 B sales\nc3 B sales\nc4 B help\n1\nc1",
      "expected": "A:1 B:2\nбез канала потерялось бы: 2"
     },
     {
      "input": "2\nx A r\ny A r\n2\nx\ny",
      "expected": "A:2\nA:2\nбез канала потерялось бы: 0"
     },
     {
      "input": "3\np C r\nq A r\ns B r\n2\np\ns",
      "expected": "A:1 B:1 C:1\nA:1 B:1 C:1\nбез канала потерялось бы: 4"
     }
    ]
   },
   {
    "q": "Ограничьте частоту сообщений одного соединения: не больше k принятых сообщений за любые w секунд. За третье нарушение соединение закрывается.\n\nВходные данные:\nПервая строка — целые числа k и w через пробел (от 1 до 100). Вторая — время сообщений в секундах, целые неубывающие числа через пробел.\n\nВыходные данные:\nДля каждого сообщения строка «время ok» или «время лимит». Сообщение принимается, если за промежуток от время-w (не включая) до время (включая) принято меньше k. Отклонённые не считаются принятыми. После третьего «лимит» выведите «закрыто 1008» и больше ничего.",
    "lang": "python",
    "starter": "",
    "solution": "from collections import deque\n\nlimit, window = map(int, input().split())\naccepted = deque()\nstrikes = 0\nfor now in map(int, input().split()):\n    while accepted and accepted[0] <= now - window:\n        accepted.popleft()\n    if len(accepted) < limit:\n        accepted.append(now)\n        print(now, \"ok\")\n        continue\n    strikes += 1\n    print(now, \"лимит\")\n    if strikes == 3:\n        print(\"закрыто 1008\")\n        break",
    "method": "Ограничения прокси на число запросов здесь не помогают: соединение одно, а сообщений в нём сколько угодно. Поэтому частоту считает сам обработчик. Очередь deque хранит только принятые сообщения последнего промежутка.",
    "tests": [
     {
      "input": "2 10\n1 2 3 11 12",
      "expected": "1 ok\n2 ok\n3 лимит\n11 ok\n12 ok"
     },
     {
      "input": "1 5\n0 1 2 3 4",
      "expected": "0 ok\n1 лимит\n2 лимит\n3 лимит\nзакрыто 1008"
     },
     {
      "input": "3 1\n7 7 7 7 8",
      "expected": "7 ok\n7 ok\n7 ok\n7 лимит\n8 ok"
     }
    ]
   },
   {
    "q": "Nginx стоит перед приложением и не пропускает WebSocket. Напишите блок настройки для адресов, которые начинаются с /ws/.\n\nЧто нужно написать:\nБлок location /ws/ с четырьмя настройками: передавать запросы на http://app; говорить с приложением по HTTP версии 1.1; передавать заголовок Upgrade со значением из запроса клиента; передавать заголовок Connection со значением upgrade.",
    "lang": "text",
    "starter": "location /ws/ {\n    proxy_pass http://app;\n}",
    "solution": "location /ws/ {\n    proxy_pass http://app;\n    proxy_http_version 1.1;\n    proxy_set_header Upgrade $http_upgrade;\n    proxy_set_header Connection \"upgrade\";\n}",
    "method": "Upgrade и Connection — заголовки одного участка пути, прокси не передаёт их дальше сам. Поэтому их задают заново. Версия 1.1 нужна, потому что смены протокола через Upgrade в HTTP/1.0 нет.",
    "tests": [
     {
      "check": "has(/location\\s+(\\^~\\s+)?\\/ws\\/\\s*\\{[\\s\\S]*proxy_pass\\s+http:\\/\\/app(\\/ws)?\\/?\\s*;[\\s\\S]*\\}/)",
      "label": "Блок /ws/ передаёт запросы на http://app"
     },
     {
      "check": "has(/proxy_http_version\\s+1\\.1\\s*;/) && has(/proxy_set_header\\s+[\"']?Upgrade[\"']?\\s+[\"']?\\$http_upgrade[\"']?\\s*;/i)",
      "label": "Версия HTTP 1.1 и заголовок Upgrade"
     },
     {
      "check": "has(/proxy_set_header\\s+[\"']?Connection[\"']?\\s+([\"']?upgrade[\"']?|[\"']?\\$connection_upgrade[\"']?)\\s*;/i)",
      "label": "Заголовок Connection"
     }
    ]
   },
   {
    "q": "Напишите обработчик сообщений чата: он проверяет сообщение, даёт ему номер и готовит рассылку.\n\nВходные данные:\nПервая строка — имя пользователя, который вошёл. Вторая — число n (от 1 до 50). Далее n строк — сообщения клиента, каждое — объект JSON.\n\nВыходные данные:\nДля каждого сообщения одна строка JSON (json.dumps с ensure_ascii=False). Если type не равен message — {\"type\": \"error\", \"code\": \"unknown_type\"}. Если text не строка либо после удаления пробелов по краям пуст или длиннее 20 символов — {\"type\": \"error\", \"code\": \"bad_text\"}. Иначе {\"type\": \"message\", \"seq\": номер, \"user\": имя, \"text\": текст без пробелов по краям}. Номера идут с 1 и растут только на принятых сообщениях. Поле user от клиента не учитывается.",
    "lang": "python",
    "starter": "",
    "solution": "import json\n\nuser = input()\nseq = 0\nfor _ in range(int(input())):\n    data = json.loads(input())\n    text = data.get(\"text\")\n    if data.get(\"type\") != \"message\":\n        reply = {\"type\": \"error\", \"code\": \"unknown_type\"}\n    elif not isinstance(text, str) or not 1 <= len(text.strip()) <= 20:\n        reply = {\"type\": \"error\", \"code\": \"bad_text\"}\n    else:\n        seq += 1\n        reply = {\"type\": \"message\", \"seq\": seq, \"user\": user, \"text\": text.strip()}\n    print(json.dumps(reply, ensure_ascii=False))",
    "method": "Имя берётся из входа, а не из сообщения, иначе можно писать от чужого имени. Ошибка возвращается сообщением, соединение остаётся открытым. Номер получают только принятые сообщения, поэтому пропуск в номерах всегда означает потерю.",
    "tests": [
     {
      "input": "Олег\n3\n{\"type\": \"message\", \"text\": \" Привет \"}\n{\"type\": \"message\", \"text\": \"  \"}\n{\"type\": \"message\", \"text\": \"Ещё\", \"user\": \"Директор\"}",
      "expected": "{\"type\": \"message\", \"seq\": 1, \"user\": \"Олег\", \"text\": \"Привет\"}\n{\"type\": \"error\", \"code\": \"bad_text\"}\n{\"type\": \"message\", \"seq\": 2, \"user\": \"Олег\", \"text\": \"Ещё\"}"
     },
     {
      "input": "Аня\n2\n{\"type\": \"delete\", \"id\": 5}\n{\"type\": \"message\", \"text\": 42}",
      "expected": "{\"type\": \"error\", \"code\": \"unknown_type\"}\n{\"type\": \"error\", \"code\": \"bad_text\"}"
     },
     {
      "input": "bot\n2\n{\"type\": \"message\", \"text\": \"12345678901234567890\"}\n{\"type\": \"message\", \"text\": \"123456789012345678901\"}",
      "expected": "{\"type\": \"message\", \"seq\": 1, \"user\": \"bot\", \"text\": \"12345678901234567890\"}\n{\"type\": \"error\", \"code\": \"bad_text\"}"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Чем сервер WebSocket принципиально отличается от обычного обработчика REST?",
    "o": [
     "Он отвечает клиенту только в формате XML",
     "Он держит открытые соединения в памяти процесса",
     "Он может работать лишь с одним клиентом",
     "Он не нуждается в проверке входа клиентов"
    ],
    "a": 1,
    "e": "Соединение живёт долго и принадлежит одному процессу, поэтому у сервера появляется состояние."
   },
   {
    "q": "Зачем при рассылке обходят копию множества соединений?",
    "o": [
     "Копия множества быстрее отправляет данные",
     "Множество нельзя обойти циклом for",
     "Во время await множество может измениться",
     "Иначе сообщения придут в зашифрованном виде"
    ],
    "a": 2,
    "e": "Пока идёт отправка, кто-то подключается или уходит, и обход самого множества закончится ошибкой RuntimeError."
   },
   {
    "q": "Что делать, если очередь отправки клиента в чате переполнена?",
    "o": [
     "Остановить рассылку для всех участников",
     "Увеличивать очередь без ограничений",
     "Отправить клиенту те же данные ещё раз",
     "Закрыть соединение, клиент догонит по номеру"
    ],
    "a": 3,
    "e": "Ограниченная очередь защищает память, а пропущенное клиент получит после переподключения."
   },
   {
    "q": "Почему браузерный клиент не передаёт токен в заголовке Authorization?",
    "o": [
     "Этот заголовок запрещён в протоколе TLS",
     "Конструктор WebSocket не даёт задать заголовки",
     "Заголовок удаляет сервер при рукопожатии",
     "Токены нельзя использовать с WebSocket"
    ],
    "a": 1,
    "e": "В new WebSocket можно указать адрес и подпротоколы, но не свои заголовки. Отсюда билеты и вход первым сообщением."
   },
   {
    "q": "Для чего при входе по cookie сверяют заголовок Origin?",
    "o": [
     "Чтобы узнать язык и часовой пояс посетителя",
     "Чтобы выбрать подходящую версию протокола",
     "Чтобы чужой сайт не подключился от имени гостя",
     "Чтобы сжать сообщения перед отправкой"
    ],
    "a": 2,
    "e": "CORS на WebSocket не действует, а cookie браузер пришлёт и со страницы чужого сайта."
   },
   {
    "q": "Почему одноразовый билет в адресе безопаснее токена доступа?",
    "o": [
     "Он шифрует все сообщения соединения",
     "Его не видно в адресной строке сервера",
     "Попав в журнал, он уже не действует",
     "Он проверяется самим браузером"
    ],
    "a": 2,
    "e": "Адреса записываются в журналы. Билет живёт секунды и срабатывает один раз, а токен можно использовать повторно."
   },
   {
    "q": "Какой метод consumer вызовет событие с type, равным chat.message?",
    "o": [
     "chat.message",
     "chat_message",
     "on_chat_message",
     "receive_chat"
    ],
    "a": 1,
    "e": "Channels заменяет точки в типе события подчёркиваниями и вызывает метод с таким именем."
   },
   {
    "q": "Сервер запущен в четырёх процессах, и часть участников не видит сообщений. Почему?",
    "o": [
     "Протокол допускает лишь одно соединение",
     "Сообщения длиннее предела одного кадра",
     "У каждого процесса свой список соединений",
     "Процессы не могут слушать один порт"
    ],
    "a": 2,
    "e": "Процесс пишет только в свои соединения. Чтобы событие увидели все, его передают через Redis или брокер."
   },
   {
    "q": "Почему сообщение сначала пишут в базу, а потом рассылают?",
    "o": [
     "База рассылает сообщения быстрее Redis",
     "Без базы нельзя открыть соединение",
     "Так сообщение занимает меньше места",
     "Пропущенное можно будет дослать по номеру"
    ],
    "a": 3,
    "e": "Redis Pub/Sub ничего не хранит. Запись с номером в базе позволяет восстановить пропуски после обрыва."
   },
   {
    "q": "Что нужно сделать клиенту после закрытия с кодом 1012?",
    "o": [
     "Запросить у человека новый пароль",
     "Подключиться снова после случайной паузы",
     "Больше никогда не подключаться",
     "Уменьшить размер сообщений"
    ],
    "a": 1,
    "e": "Код 1012 означает перезапуск сервера. Случайная пауза нужна, чтобы клиенты не вернулись все сразу."
   }
  ]
 },
 {
  "id": "ap-4-5",
  "body": "## gRPC: вызвать функцию на другом компьютере\nВнутри большой программы сервисы зовут друг друга тысячи раз в секунду. Каждый раз собирать адрес, переводить числа в текст JSON, а потом обратно — лишняя работа. К тому же договор живёт в документации, и опечатка в имени поля обнаружится только во время работы.\n\n**gRPC** предлагает другой подход. Вы описываете в одном файле функции и их данные, программа-генератор создаёт готовый код клиента и сервера на нужных языках, а дальше вызов чужого сервиса выглядит как вызов обычной функции:\n```text\nproduct = stub.GetProduct(GetProductRequest(id=7), timeout=2)\n```\nТакой стиль называют **RPC** (remote procedure call) — удалённый вызов процедуры. В REST вы думаете о ресурсах и методах HTTP, в RPC — о действиях.\n\nПод капотом:\n- данные идут в двоичном формате **Protocol Buffers**;\n- перевозит их HTTP/2: много вызовов в одном соединении и потоки в обе стороны;\n- каждый вызов — запрос `POST` на адрес вида `/shop.v1.Catalog/GetProduct`.\n\n## Protocol Buffers: договор в файле .proto\n**Protocol Buffers** (protobuf) — это и язык описания данных, и двоичный формат. Договор записывают в файл `.proto`:\n```text\nsyntax = \"proto3\";\npackage shop.v1;\n\nservice Catalog {\n  rpc GetProduct (GetProductRequest) returns (Product);\n  rpc ListProducts (ListProductsRequest) returns (stream Product);\n}\n\nmessage GetProductRequest {\n  int64 id = 1;\n}\n\nmessage ListProductsRequest {\n  int64 max_price = 1;\n}\n\nmessage Product {\n  int64 id = 1;\n  string name = 2;\n  int64 price = 3;\n  repeated string tags = 4;\n}\n```\nЧто здесь написано:\n- `package` — пространство имён, в нём удобно держать версию `v1`;\n- `service` — набор функций, каждая строка `rpc` — одна функция: что принимает и что возвращает;\n- `message` — структура данных, похожая на dataclass;\n- `repeated` — список;\n- `= 1`, `= 2` — **номера полей**, а не значения.\n\nЧастые типы: `int32`, `int64`, `bool`, `string` (текст в UTF-8), `bytes`, `double`, `enum` и другие `message`. Деньги храните целым числом копеек: `double` теряет точность. Для дат есть готовый тип `google.protobuf.Timestamp`.\n\n### Зачем номера\nВ двоичных данных имён нет, есть только номера. Поэтому сообщение короткое:\n```python\nimport json\n\nproduct = {\"id\": 7, \"name\": \"Чай\", \"price\": 12000}\nas_json = json.dumps(product, ensure_ascii=False).encode()\nas_proto = bytes.fromhex(\"0807\" \"1206d0a7d0b0d0b9\" \"18e05d\")\nprint(len(as_json), len(as_proto))      # 43 13\n```\nРазберём эти 13 байт. Перед каждым полем стоит **тег**: `номер * 8 + вид`. Вид `0` — целое число, вид `2` — «сначала длина, потом байты» (строки, списки, вложенные сообщения).\n- `08` — поле 1, вид 0; `07` — значение 7;\n- `12` — поле 2, вид 2; `06` — длина 6 байт; дальше «Чай» в UTF-8;\n- `18` — поле 3, вид 0; `e0 5d` — число 12000.\n\nЦелые числа пишутся как **varint** — переменной длины. В каждом байте семь битов числа, начиная с младших, а старший бит равен 1, если будет ещё байт:\n```python\ndef varint(number):\n    out = bytearray()\n    while number > 127:\n        out.append(number % 128 + 128)\n        number //= 128\n    out.append(number)\n    return bytes(out)\n\nprint(varint(7).hex(), varint(300).hex(), varint(12000).hex())      # 07 ac02 e05d\n```\nМаленькие числа занимают один байт, большие — больше. Прочитать такое сообщение глазами нельзя, а без файла `.proto` не узнать, что поле 3 — цена. Это плата за скорость.\n\n### Поля без значения\nВ proto3 число 0, пустая строка и `false` не передаются вовсе. Получатель увидит значение по умолчанию и не поймёт, прислали ноль или ничего. Если разница важна (например, «поменять цену на 0»), пишут `optional int64 price = 3;` и проверяют `request.HasField(\"price\")`.\n\n### Как менять договор и ничего не сломать\nСтарые и новые программы работают одновременно, поэтому правила строгие:\n- новое поле получает новый номер; старая программа его просто пропустит;\n- номер и тип существующего поля не меняют;\n- номер удалённого поля больше не используют. Чтобы никто не взял его случайно, пишут `reserved 3; reserved \"price\";`\n- переименовать поле в двоичных данных можно свободно, но JSON и код сломаются.\n\n> Представьте: поле 3 было ценой, его удалили и отдали под скидку. Старый клиент прочитает скидку 50 как цену 50 копеек.\n\n## Сервер и клиент на Python\nКод создаёт пакет `grpcio-tools`:\n```bash\npython -m pip install grpcio grpcio-tools\npython -m grpc_tools.protoc -I. --python_out=. --pyi_out=. --grpc_python_out=. shop.proto\n```\nПоявятся `shop_pb2.py` (сообщения), `shop_pb2.pyi` (подсказки типов) и `shop_pb2_grpc.py` (клиент и основа сервера). Править их руками нельзя: следующий запуск всё перепишет.\n```python\nimport asyncio\nimport grpc\nimport shop_pb2 as pb\nimport shop_pb2_grpc as rpc\n\nPRODUCTS = {7: (\"Чай\", 12000), 8: (\"Кофе\", 45000)}\n\nclass Catalog(rpc.CatalogServicer):\n    async def GetProduct(self, request, context):\n        if request.id not in PRODUCTS:\n            await context.abort(grpc.StatusCode.NOT_FOUND, \"Нет такого товара\")\n        name, price = PRODUCTS[request.id]\n        return pb.Product(id=request.id, name=name, price=price)\n\n    async def ListProducts(self, request, context):\n        for number, (name, price) in PRODUCTS.items():\n            if not request.max_price or price <= request.max_price:\n                yield pb.Product(id=number, name=name, price=price)\n\nasync def main():\n    server = grpc.aio.server()\n    rpc.add_CatalogServicer_to_server(Catalog(), server)\n    server.add_insecure_port(\"127.0.0.1:50051\")\n    await server.start()\n\n    async with grpc.aio.insecure_channel(\"127.0.0.1:50051\") as channel:\n        stub = rpc.CatalogStub(channel)\n        product = await stub.GetProduct(pb.GetProductRequest(id=7), timeout=2)\n        print(product.name, product.price)                      # Чай 12000\n        async for item in stub.ListProducts(pb.ListProductsRequest(), timeout=5):\n            print(item.name)                                    # Чай, затем Кофе\n        try:\n            await stub.GetProduct(pb.GetProductRequest(id=9), timeout=2)\n        except grpc.aio.AioRpcError as error:\n            print(error.code().name, error.details())           # NOT_FOUND Нет такого товара\n    await server.stop(grace=1)\n\nasyncio.run(main())\n```\n**Stub** («заглушка») — объект клиента, у которого есть те же функции, что у сервера. **Channel** — канал, за ним стоит соединение HTTP/2. Канал создают один раз и используют повторно. `insecure` означает «без шифрования»: это годится для учёбы, в работе включают TLS.\n\n### Коды и срок\nУ gRPC свои коды ответа. Самые нужные: `OK`, `INVALID_ARGUMENT`, `NOT_FOUND`, `ALREADY_EXISTS`, `UNAUTHENTICATED` (кто вы?), `PERMISSION_DENIED` (вам нельзя), `RESOURCE_EXHAUSTED` (превышен предел), `UNAVAILABLE` (сервис недоступен, можно повторить), `DEADLINE_EXCEEDED` (вышел срок), `INTERNAL`.\n\n`timeout=2` задаёт **срок** (deadline) всего вызова. Без него клиент готов ждать вечно, поэтому указывайте его всегда. Срок передаётся серверу: тот узнаёт остаток через `context.time_remaining()` и отдаёт его следующему сервису. Незачем считать ответ, которого уже никто не ждёт.\n\nВместо заголовков в gRPC **metadata** — пары «ключ — значение»: там передают токен `authorization` и номер запроса.\n\n## Потоки\nСлово `stream` превращает одно сообщение в последовательность. Видов вызова четыре:\n- **обычный** (unary): один запрос — один ответ;\n- **поток от сервера**: один запрос — много ответов. Большая выгрузка, ход задачи, лента событий;\n- **поток от клиента**: много сообщений — один ответ. Загрузка файла кусками, показания датчиков;\n- **двусторонний**: оба пишут, когда хотят. Чат, распознавание речи на лету.\n\nВ файле `.proto` они отличаются только местом слова:\n```text\nrpc Get (Request) returns (Reply);\nrpc Watch (Request) returns (stream Reply);\nrpc Upload (stream Chunk) returns (Summary);\nrpc Talk (stream Phrase) returns (stream Phrase);\n```\nНа сервере поток ответов — это генератор с `yield`, а поток запросов обходят циклом `async for`. Если читатель медленный, HTTP/2 сам притормозит отправителя.\n\nОдно сообщение по умолчанию не может быть больше 4 МБ на приёме. Не поднимайте предел ради файла: режьте файл на куски по 64 КБ и шлите потоком.\n\n## Слабые места gRPC\n- Браузер не умеет вызывать gRPC напрямую. Нужны gRPC-Web и прокси, который его переводит, например Envoy.\n- Не открыть в адресной строке и не отправить обычным `curl`. Есть похожая программа `grpcurl`.\n- Одно долгое соединение HTTP/2 мешает простому балансировщику: все вызовы уходят на одну копию сервера. Балансировать надо отдельные вызовы, а не соединения.\n- Кеш HTTP не работает: каждый вызов — `POST`.\n\n## Сравнение REST, GraphQL, gRPC и WebSocket\n**REST** — публичный API и обычный сайт. Понятен всем, работает в браузере, кешируется, проверяется `curl`. Минусы: лишние поля, несколько запросов на один экран.\n\n**GraphQL** — много разных клиентов и экранов над одними данными. Клиент сам выбирает поля. Минусы: сложнее кеш, права и защита от тяжёлых запросов.\n\n**gRPC** — общение своих сервисов между собой. Быстрый, со строгим договором и потоками. Минусы: браузер и отладка.\n\n**WebSocket** — обе стороны пишут в любой момент: чат, игра, совместная работа. Минусы: состояние на сервере, свой договор о сообщениях. Если новости шлёт только сервер, проще Server-Sent Events.\n\nВопросы, которые помогают решить:\n- Кто клиент? Чужие разработчики — REST. Свой сервис — можно gRPC.\n- Нужны ли данные без запроса? Тогда WebSocket, SSE или вебхук.\n- Сильно ли отличаются экраны клиентов? Тогда GraphQL.\n- Есть ли измеренная проблема со скоростью? Нет — берите REST.\n\n> Стили смешивают. Обычное дело: наружу REST, между сервисами gRPC, для оповещений WebSocket.\n\n## API Gateway: одна дверь для всех\nСервисов стало десять. Если клиент ходит в каждый сам, ему нужно знать десять адресов, а каждому сервису — проверять токены и считать лимиты. **API Gateway** (шлюз) — сервер, который стоит перед всеми и принимает все запросы снаружи.\n\nЕго работа:\n- **маршрут**: `/orders/…` — в сервис заказов, `/products/…` — в каталог;\n- **вход**: проверить токен один раз и передать дальше, кто пришёл;\n- **лимиты**, предельный размер запроса, защита от повторов;\n- **перевод**: снаружи REST и JSON, внутри gRPC;\n- **наблюдение**: номер запроса, журнал, время ответа;\n- постепенный выпуск: 5 % запросов — на новую версию.\n\nГотовые шлюзы: Kong, Envoy, Traefik, Apache APISIX, Nginx, облачный Amazon API Gateway.\n\nПереводя ответ gRPC наружу, шлюз меняет код на HTTP:\n```python\nHTTP = {\"OK\": 200, \"INVALID_ARGUMENT\": 400, \"UNAUTHENTICATED\": 401, \"PERMISSION_DENIED\": 403,\n        \"NOT_FOUND\": 404, \"ALREADY_EXISTS\": 409, \"RESOURCE_EXHAUSTED\": 429,\n        \"INTERNAL\": 500, \"UNAVAILABLE\": 503, \"DEADLINE_EXCEEDED\": 504}\nprint(HTTP[\"NOT_FOUND\"], HTTP[\"DEADLINE_EXCEEDED\"])      # 404 504\n```\nЧего в шлюзе быть не должно:\n- правил самого дела («скидка 10 % постоянным»): они принадлежат сервису;\n- единственной проверки прав. Шлюз знает, кто пришёл, но только сервис заказов знает, чей это заказ;\n- единственной копии: упал шлюз — упало всё.\n\nСервисы за шлюзом не открывают в интернет, иначе его обойдут. А заголовок вроде `X-User-Id` шлюз сначала **удаляет** из запроса клиента и ставит свой — иначе любой представится кем угодно.\n\n> Для одного-двух сервисов шлюз не нужен, хватит обычного обратного прокси.\n\n## Итоги\n- gRPC — вызов функций чужого сервиса: договор в `.proto`, готовый код, двоичные данные поверх HTTP/2.\n- В данных только номера полей: номер и тип не меняют, номер удалённого поля резервируют.\n- У каждого вызова должен быть срок; ошибки передаются кодами gRPC.\n- Четыре вида вызова: обычный, поток от сервера, поток от клиента, двусторонний.\n- Наружу чаще REST, внутри — gRPC, разным экранам — GraphQL, живому общению — WebSocket.\n- Шлюз берёт на себя маршруты, вход, лимиты и перевод форматов, но не правила дела.",
  "tasks": [
   {
    "q": "Запишите числа в формате varint, как это делает Protocol Buffers.\n\nВходные данные:\nОдна строка — целые неотрицательные числа через пробел (каждое не больше 2^63-1).\n\nВыходные данные:\nДля каждого числа — отдельная строка с его байтами в шестнадцатеричном виде маленькими буквами без пробелов.",
    "lang": "python",
    "starter": "",
    "solution": "def varint(number):\n    out = bytearray()\n    while number > 127:\n        out.append(number % 128 + 128)\n        number //= 128\n    out.append(number)\n    return bytes(out)\n\nfor item in input().split():\n    print(varint(int(item)).hex())",
    "method": "От числа отрезают по семь битов, начиная с младших. Прибавка 128 ставит старший бит: «будет ещё байт». У последнего байта этого бита нет, и читатель знает, где остановиться.",
    "tests": [
     {
      "input": "7 300",
      "expected": "07\nac02"
     },
     {
      "input": "0 127 128",
      "expected": "00\n7f\n8001"
     },
     {
      "input": "12000 16384",
      "expected": "e05d\n808001"
     }
    ]
   },
   {
    "q": "Соберите двоичное сообщение Protocol Buffers из полей.\n\nВходные данные:\nПервая строка — число полей n (от 1 до 20). Далее n строк «номер тип значение»: номер поля (от 1 до 1000), тип int или string, значение — целое неотрицательное число или строка (может содержать пробелы).\n\nВыходные данные:\nОдна строка — байты сообщения в шестнадцатеричном виде. Тег поля — varint числа номер*8+вид, где вид 0 у int и 2 у string. После тега int идёт varint значения; после тега string — varint длины в байтах UTF-8 и сами байты. Поля со значением 0 не записываются, как и в proto3. Если байтов нет, выведите «пусто».",
    "lang": "python",
    "starter": "",
    "solution": "def varint(number):\n    out = bytearray()\n    while number > 127:\n        out.append(number % 128 + 128)\n        number //= 128\n    out.append(number)\n    return bytes(out)\n\nmessage = b\"\"\nfor _ in range(int(input())):\n    number, kind, value = input().split(\" \", 2)\n    tag = int(number) * 8\n    if kind == \"int\":\n        if int(value) != 0:\n            message += varint(tag) + varint(int(value))\n    else:\n        data = value.encode()\n        message += varint(tag + 2) + varint(len(data)) + data\nprint(message.hex() or \"пусто\")",
    "method": "Длина строки считается в байтах, а не в буквах: русская буква занимает два байта. Тег тоже varint, поэтому поля с номерами от 1 до 15 занимают один байт тега — их отдают самым частым полям.",
    "tests": [
     {
      "input": "3\n1 int 7\n2 string Чай\n3 int 12000",
      "expected": "08071206d0a7d0b0d0b918e05d"
     },
     {
      "input": "2\n1 int 0\n16 int 1",
      "expected": "800101"
     },
     {
      "input": "1\n5 int 0",
      "expected": "пусто"
     }
    ]
   },
   {
    "q": "Разберите двоичное сообщение Protocol Buffers с полями двух видов: 0 (varint) и 2 (длина и текст UTF-8).\n\nВходные данные:\nПервая строка — сообщение в шестнадцатеричном виде. Вторая — известные поля через пробел в виде номер=имя.\n\nВыходные данные:\nДля каждого поля по порядку строка «имя: значение». Для поля, номера которого нет в списке, — «пропущено поле номер».",
    "lang": "python",
    "starter": "",
    "solution": "data = bytes.fromhex(input())\nnames = dict(item.split(\"=\") for item in input().split())\npos = 0\n\ndef read_varint():\n    global pos\n    value, factor = 0, 1\n    while True:\n        byte = data[pos]\n        pos += 1\n        value += byte % 128 * factor\n        factor *= 128\n        if byte < 128:\n            return value\n\nwhile pos < len(data):\n    tag = read_varint()\n    number, kind = str(tag // 8), tag % 8\n    value = read_varint()\n    if kind == 2:\n        size = value\n        value = data[pos:pos + size].decode()\n        pos += size\n    if number in names:\n        print(f\"{names[number]}: {value}\")\n    else:\n        print(\"пропущено поле\", number)",
    "method": "Вид поля говорит, сколько байтов прочитать, даже если номер незнаком. Поэтому старая программа спокойно пропускает новые поля. На этом держится возможность дополнять договор.",
    "tests": [
     {
      "input": "08071206d0a7d0b0d0b918e05d\n1=id 2=name 3=price",
      "expected": "id: 7\nname: Чай\nprice: 12000"
     },
     {
      "input": "08072a02686918ac02\n1=id 3=price",
      "expected": "id: 7\nпропущено поле 5\nprice: 300"
     },
     {
      "input": "12026f6b\n2=status",
      "expected": "status: ok"
     }
    ]
   },
   {
    "q": "Опишите сообщение для заказа на языке Protocol Buffers.\n\nЧто нужно написать:\nФайл версии proto3 с сообщением Order. Поля: id — целое число int64 с номером 1; customer — строка с номером 2; items — список строк с номером 3. Номер 4 раньше занимало удалённое поле, зарезервируйте его.",
    "lang": "text",
    "starter": "syntax = \"proto3\";\n\nmessage Order {\n}",
    "solution": "syntax = \"proto3\";\n\nmessage Order {\n  reserved 4;\n  int64 id = 1;\n  string customer = 2;\n  repeated string items = 3;\n}",
    "method": "repeated означает список. Строка reserved не даст никому случайно взять номер 4: генератор кода остановится с ошибкой. Иначе старые программы прочитали бы новые данные как старое поле.",
    "tests": [
     {
      "check": "has(/syntax\\s*=\\s*[\"']proto3[\"']\\s*;/) && has(/message\\s+Order\\s*\\{[\\s\\S]*\\bint64\\s+id\\s*=\\s*1\\s*;/) && has(/message\\s+Order\\s*\\{[\\s\\S]*\\bstring\\s+customer\\s*=\\s*2\\s*;/)",
      "label": "Версия proto3, поля id и customer"
     },
     {
      "check": "has(/message\\s+Order\\s*\\{[\\s\\S]*\\brepeated\\s+string\\s+items\\s*=\\s*3\\s*;/)",
      "label": "Список строк items с номером 3"
     },
     {
      "check": "has(/message\\s+Order\\s*\\{[\\s\\S]*\\breserved\\s+4\\s*;/) && !has(/=\\s*4\\s*;/)",
      "label": "Номер 4 зарезервирован и больше не занят"
     }
    ]
   },
   {
    "q": "Проверьте, можно ли выпустить новую версию сообщения и не сломать старые программы.\n\nВходные данные:\nТри строки. Первая — поля старой версии через пробел в виде «номер:имя:тип». Вторая — поля новой версии в том же виде. Третья — зарезервированные номера новой версии через пробел или «-», если их нет.\n\nВыходные данные:\nНайденные проблемы по возрастанию номера поля, по одной в строке: «номер: сменился тип», если у поля другой тип; «номер: удалено без reserved», если номера нет в новой версии и он не зарезервирован; «номер: номер зарезервирован», если зарезервированный номер занят полем. Если проблем нет — «можно выпускать». Смена одного имени проблемой не считается.",
    "lang": "python",
    "starter": "",
    "solution": "def read(line):\n    fields = {}\n    for item in line.split():\n        number, name, kind = item.split(\":\")\n        fields[int(number)] = kind\n    return fields\n\nold, new = read(input()), read(input())\nline = input()\nreserved = set() if line == \"-\" else set(map(int, line.split()))\nproblems = []\nfor number in sorted(old.keys() | new.keys()):\n    if number in new and number in reserved:\n        problems.append(f\"{number}: номер зарезервирован\")\n    elif number in old and number in new and old[number] != new[number]:\n        problems.append(f\"{number}: сменился тип\")\n    elif number in old and number not in new and number not in reserved:\n        problems.append(f\"{number}: удалено без reserved\")\nprint(\"\\n\".join(problems) or \"можно выпускать\")",
    "method": "В двоичных данных есть только номер, поэтому сравнивать надо по номеру, а не по имени. Такую проверку в работе запускают автоматически перед каждым выпуском, например программой buf.",
    "tests": [
     {
      "input": "1:id:int64 2:name:string 3:price:int64\n1:id:int64 2:title:string 4:discount:int64\n3",
      "expected": "можно выпускать"
     },
     {
      "input": "1:id:int64 2:name:string 3:price:int64\n1:id:string 2:name:string\n-",
      "expected": "1: сменился тип\n3: удалено без reserved"
     },
     {
      "input": "1:id:int64\n1:id:int64 5:note:string\n5 6",
      "expected": "5: номер зарезервирован"
     }
    ]
   },
   {
    "q": "Определите вид каждого вызова по строке из файла .proto.\n\nВходные данные:\nПервая строка — число n (от 1 до 30). Далее n строк вида «rpc Имя (Запрос) returns (Ответ);». Перед типом запроса или ответа может стоять слово stream. Пробелы вокруг скобок могут быть или отсутствовать. Имена типов тоже могут содержать буквы stream.\n\nВыходные данные:\nДля каждой строки: имя, двоеточие с пробелом и вид: «обычный», «поток от сервера», «поток от клиента» или «двусторонний».",
    "lang": "python",
    "starter": "",
    "solution": "import re\n\nKINDS = {(False, False): \"обычный\", (False, True): \"поток от сервера\",\n         (True, False): \"поток от клиента\", (True, True): \"двусторонний\"}\nfor _ in range(int(input())):\n    match = re.search(r\"rpc\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*returns\\s*\\(([^)]*)\\)\", input())\n    name, request, reply = match.groups()\n    key = (request.split()[0] == \"stream\", reply.split()[0] == \"stream\")\n    print(f\"{name}: {KINDS[key]}\")",
    "method": "Нужно смотреть на отдельное слово stream внутри скобок, а не искать буквы где угодно: тип UpstreamList потоком не является. Слово в первых скобках — поток от клиента, во вторых — от сервера.",
    "tests": [
     {
      "input": "2\nrpc GetProduct (GetProductRequest) returns (Product);\nrpc ListProducts (ListRequest) returns (stream Product);",
      "expected": "GetProduct: обычный\nListProducts: поток от сервера"
     },
     {
      "input": "2\nrpc Talk(stream Phrase) returns(stream Phrase);\nrpc Get (streamId) returns (UpstreamList);",
      "expected": "Talk: двусторонний\nGet: обычный"
     },
     {
      "input": "1\n  rpc Upload ( stream Chunk ) returns ( Summary ) ;",
      "expected": "Upload: поток от клиента"
     }
    ]
   },
   {
    "q": "Запрос проходит по цепочке сервисов. Срок задан один на всю цепочку, каждый сервис тратит своё время и передаёт дальше остаток. Сервис начинает работу, только если остаток больше нуля, и прерывается, когда срок вышел.\n\nВходные данные:\nПервая строка — срок в миллисекундах (целое, от 1 до 100000). Вторая — число сервисов n (от 1 до 20). Далее n строк «имя время»: сколько миллисекунд (целое, не меньше 0) сервис работает, прежде чем вызвать следующий.\n\nВыходные данные:\nДля каждого начавшего работу сервиса строка «имя: остаток x» — сколько миллисекунд было в его начале. Последняя строка: «OK» и остаток, если все успели (остаток может быть равен 0), или «DEADLINE_EXCEEDED в сервисе имя», где имя — сервис, на котором срок вышел.",
    "lang": "python",
    "starter": "",
    "solution": "left = int(input())\nresult = None\nfor _ in range(int(input())):\n    name, spent = input().split()\n    if result:\n        continue\n    if left > 0:\n        print(f\"{name}: остаток {left}\")\n    if left <= 0 or int(spent) > left:\n        result = f\"DEADLINE_EXCEEDED в сервисе {name}\"\n    else:\n        left -= int(spent)\nprint(result or f\"OK {left}\")",
    "method": "Если бы каждый сервис брал полный срок заново, последний работал бы над ответом, которого клиент уже не ждёт. Поэтому передают остаток. Сервис с нулевым остатком даже не начинает.",
    "tests": [
     {
      "input": "1000\n3\ngateway 20\norders 300\npayments 400",
      "expected": "gateway: остаток 1000\norders: остаток 980\npayments: остаток 680\nOK 280"
     },
     {
      "input": "500\n3\ngateway 100\norders 600\npayments 10",
      "expected": "gateway: остаток 500\norders: остаток 400\nDEADLINE_EXCEEDED в сервисе orders"
     },
     {
      "input": "50\n2\na 50\nb 0",
      "expected": "a: остаток 50\nDEADLINE_EXCEEDED в сервисе b"
     }
    ]
   },
   {
    "q": "Шлюз выбирает сервис по началу пути. Подходит правило, чей путь совпадает с путём запроса целиком или является его началом перед знаком «/». Если подходит несколько, берётся самое длинное. Часть правил открыта без входа.\n\nВходные данные:\nПервая строка — число правил n (от 1 до 30). Далее n строк «путь сервис доступ», доступ — public или private. Затем число запросов m (от 1 до 50) и m строк «путь токен», где токен — ok, bad или «-» (нет).\n\nВыходные данные:\nДля каждого запроса строка: «404», если правила нет; «401», если правило private, а токен не ok; иначе имя сервиса.",
    "lang": "python",
    "starter": "",
    "solution": "rules = []\nfor _ in range(int(input())):\n    prefix, service, access = input().split()\n    rules.append((prefix, service, access))\nrules.sort(key=lambda rule: len(rule[0]), reverse=True)\nfor _ in range(int(input())):\n    path, token = input().split()\n    for prefix, service, access in rules:\n        if path == prefix or path.startswith(prefix + \"/\"):\n            print(\"401\" if access == \"private\" and token != \"ok\" else service)\n            break\n    else:\n        print(\"404\")",
    "method": "Сортировка по длине даёт самое точное правило первым. Простого startswith мало: путь /ordersarchive начинается с /orders, но это другой ресурс, поэтому дальше должен стоять знак «/» или конец пути.",
    "tests": [
     {
      "input": "3\n/products catalog public\n/orders orders private\n/orders/export reports private\n4\n/products/7 -\n/orders/5 ok\n/orders/export/2026 ok\n/orders/5 bad",
      "expected": "catalog\norders\nreports\n401"
     },
     {
      "input": "1\n/orders orders private\n3\n/ordersarchive ok\n/orders ok\n/ -",
      "expected": "404\norders\n404"
     },
     {
      "input": "2\n/api main private\n/api/health health public\n2\n/api/health -\n/api -",
      "expected": "health\n401"
     }
    ]
   },
   {
    "q": "Шлюз принимает ответ внутреннего сервиса gRPC и переводит его для клиента REST. Подробности внутренних ошибок наружу отдавать нельзя.\n\nВходные данные:\nПервая строка — код gRPC. Вторая — текст ошибки сервиса (может быть пустой).\n\nВыходные данные:\nПервая строка — код HTTP по таблице урока: OK 200, INVALID_ARGUMENT 400, UNAUTHENTICATED 401, PERMISSION_DENIED 403, NOT_FOUND 404, ALREADY_EXISTS 409, RESOURCE_EXHAUSTED 429, INTERNAL 500, UNAVAILABLE 503, DEADLINE_EXCEEDED 504; любой другой — 500. Вторая: для кода меньше 400 — «ответ сервиса»; от 400 до 499 — текст ошибки; от 500 — «Сервис временно недоступен». Третья — «повторить: да», если код 429, 503 или 504, иначе «повторить: нет».",
    "lang": "python",
    "starter": "",
    "solution": "HTTP = {\"OK\": 200, \"INVALID_ARGUMENT\": 400, \"UNAUTHENTICATED\": 401, \"PERMISSION_DENIED\": 403,\n        \"NOT_FOUND\": 404, \"ALREADY_EXISTS\": 409, \"RESOURCE_EXHAUSTED\": 429,\n        \"INTERNAL\": 500, \"UNAVAILABLE\": 503, \"DEADLINE_EXCEEDED\": 504}\nstatus = HTTP.get(input(), 500)\ndetail = input()\nprint(status)\nif status < 400:\n    print(\"ответ сервиса\")\nelif status < 500:\n    print(detail)\nelse:\n    print(\"Сервис временно недоступен\")\nprint(\"повторить:\", \"да\" if status in (429, 503, 504) else \"нет\")",
    "method": "Ошибки 4xx объясняют клиенту, что исправить, и текст ему нужен. Ошибки 5xx могут содержать адреса и имена таблиц, их пишут в журнал, а наружу дают общую фразу. Неизвестный код безопаснее считать внутренней ошибкой.",
    "tests": [
     {
      "input": "NOT_FOUND\nНет товара 9",
      "expected": "404\nНет товара 9\nповторить: нет"
     },
     {
      "input": "UNAVAILABLE\nconnect 10.0.3.7:5432 refused",
      "expected": "503\nСервис временно недоступен\nповторить: да"
     },
     {
      "input": "DATA_LOSS\npage 17 broken",
      "expected": "500\nСервис временно недоступен\nповторить: нет"
     }
    ]
   },
   {
    "q": "Выберите стиль API для четырёх случаев. Возможные ответы: REST, GraphQL, gRPC, WebSocket. Каждый подходит ровно один раз.\n\n1. Открытый справочник погоды: им пользуются сотни чужих разработчиков, ответы хорошо кешируются.\n2. Доска, на которой несколько человек рисуют одновременно и сразу видят движения друг друга.\n3. Сервис заказов тысячи раз в секунду спрашивает у сервиса склада остатки; оба написаны вашей командой.\n4. Сайт, часы, телевизор и телефон показывают один каталог, но каждому нужны свои наборы полей.\n\nЧто нужно написать:\nЧетыре строки вида «номер ответ», например «5 SOAP».",
    "lang": "text",
    "starter": "",
    "solution": "1 REST\n2 WebSocket\n3 gRPC\n4 GraphQL",
    "method": "Чужим разработчикам и кешу подходит REST. Когда пишут обе стороны без остановки, нужен WebSocket. Своим сервисам важны скорость и строгий договор — gRPC. Разным экранам удобнее выбирать поля самим — GraphQL.",
    "tests": [
     {
      "check": "has(/^1\\s*[-–—:.)]?\\s*REST\\s*(API)?\\.?$/im)",
      "label": "Случай 1"
     },
     {
      "check": "has(/^2\\s*[-–—:.)]?\\s*WebSockets?\\.?$/im) && has(/^3\\s*[-–—:.)]?\\s*gRPC\\.?$/im)",
      "label": "Случаи 2 и 3"
     },
     {
      "check": "has(/^4\\s*[-–—:.)]?\\s*GraphQL\\.?$/im)",
      "label": "Случай 4"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что описывает файл .proto?",
    "o": [
     "Функции сервиса и структуру его сообщений",
     "Список адресов и портов всех серверов",
     "Права пользователей на каждый ресурс",
     "Порядок установки библиотек на сервер"
    ],
    "a": 0,
    "e": "В .proto лежит договор: service с функциями и message с полями. По нему создаётся код клиента и сервера."
   },
   {
    "q": "Что означает число в записи string name = 2?",
    "o": [
     "Номер поля в двоичных данных",
     "Значение поля по умолчанию",
     "Наибольшую длину этой строки",
     "Порядок вывода поля на экран"
    ],
    "a": 0,
    "e": "Имён в двоичных данных нет, поле узнают по номеру. Поэтому номер нельзя менять."
   },
   {
    "q": "Поле с номером 3 удалили. Что сделать с его номером?",
    "o": [
     "Отдать следующему новому полю",
     "Сдвинуть номера всех полей за ним",
     "Присвоить номер 3 полю с другим типом",
     "Зарезервировать и больше не использовать"
    ],
    "a": 3,
    "e": "Старые программы ещё помнят прежнее значение номера и прочитают новые данные неправильно."
   },
   {
    "q": "Почему сообщение protobuf короче JSON?",
    "o": [
     "Оно передаёт только половину всех полей",
     "Оно хранит данные на стороне сервера",
     "В нём номера вместо имён и двоичные числа",
     "В нём запрещены строки длиннее 255 байт"
    ],
    "a": 2,
    "e": "Имена полей не повторяются, а небольшие числа занимают один-два байта."
   },
   {
    "q": "Что будет, если вызвать функцию gRPC без срока?",
    "o": [
     "Сервер сразу откажет в обслуживании",
     "Клиент может ждать ответа бесконечно",
     "Вызов станет потоком от сервера",
     "Срок будет равен одной секунде"
    ],
    "a": 1,
    "e": "По умолчанию срока нет. Один зависший сервис постепенно остановит всех, кто его ждёт."
   },
   {
    "q": "Какой вид вызова подойдёт для загрузки большого файла кусками?",
    "o": [
     "Поток от клиента",
     "Обычный вызов",
     "Поток от сервера",
     "Вызов без ответа"
    ],
    "a": 0,
    "e": "Клиент шлёт много сообщений с кусками файла, сервер в конце отвечает одним итогом."
   },
   {
    "q": "Почему gRPC редко используют прямо из браузера?",
    "o": [
     "Ему нужны gRPC-Web и прокси-переводчик",
     "Браузеры не поддерживают HTTP/2",
     "Он работает только внутри одной машины",
     "Он не умеет передавать текст на русском"
    ],
    "a": 0,
    "e": "Страница не управляет кадрами HTTP/2 напрямую, поэтому вызовы переводит прокси, например Envoy."
   },
   {
    "q": "Какой стиль разумно выбрать для открытого API чужим разработчикам?",
    "o": [
     "REST",
     "gRPC",
     "WebSocket",
     "Protocol Buffers"
    ],
    "a": 0,
    "e": "REST понятен всем, не требует генерации кода, работает в браузере и хорошо кешируется."
   },
   {
    "q": "Какую работу не стоит отдавать шлюзу?",
    "o": [
     "Проверку подписи токена доступа",
     "Выбор сервиса по началу пути",
     "Подсчёт запросов от одного клиента",
     "Проверку, чей именно это заказ"
    ],
    "a": 3,
    "e": "Шлюз знает, кто пришёл, но владельца заказа знает только сервис заказов, там и место проверке."
   },
   {
    "q": "Почему шлюз удаляет присланный клиентом заголовок X-User-Id?",
    "o": [
     "Иначе клиент представится другим человеком",
     "Такой заголовок запрещён в HTTP/2",
     "Он слишком велик для внутренней сети",
     "Без него ответы быстрее кешируются"
    ],
    "a": 0,
    "e": "Сервисы верят этому заголовку, поэтому ставить его должен только шлюз после проверки токена."
   }
  ]
 }
]);
