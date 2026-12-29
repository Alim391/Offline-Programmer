addLessons("html", [
 {
  "id": "html-3-2",
  "body": "## Почему одной картинки мало\nФотография шириной 3000 пикселей отлично выглядит на большом мониторе. Но на телефоне шириной 400 пикселей она займёт столько же места, сколько маленькая, а весить будет в десять раз больше. Посетитель ждёт и тратит трафик впустую. **Адаптивные изображения** решают задачу: вы готовите несколько файлов, а браузер выбирает подходящий.\n\nВ прошлом уроке мы познакомились с `srcset`, `sizes` и `<picture>`. Теперь разберём, как браузер принимает решение, и научимся ускорять загрузку.\n\n## Два вида пикселей\n- **CSS-пиксель** — единица, в которой мы пишем размеры: `width=\"300\"`.\n- **Физический пиксель** — реальная точка экрана.\n\nНа старом мониторе это одно и то же. На современном телефоне одному CSS-пикселю соответствуют 2 или 3 физических. Это число называется **плотностью** (DPR). Чтобы картинка шириной 300 CSS-пикселей была чёткой на экране с плотностью 2, нужен файл шириной 600 пикселей.\n\n## Вариант 1. srcset с плотностью: 1x, 2x\nПодходит, когда картинка на всех экранах **одного размера**: логотип, иконка, аватар.\n```html\n<img src=\"logo-200.png\"\n     srcset=\"logo-200.png 1x, logo-400.png 2x, logo-600.png 3x\"\n     width=\"200\" height=\"80\" alt=\"Чайная лавка\">\n```\n- В `srcset` через запятую перечислены файлы и плотность.\n- `src` остаётся запасным вариантом.\n- `width` и `height` — размер на странице, он не меняется.\n\n## Вариант 2. srcset с шириной: 400w, 800w\nПодходит, когда размер картинки **зависит от экрана**: фото в статье, большая обложка.\n```html\n<img src=\"sea-800.jpg\"\n     srcset=\"sea-400.jpg 400w, sea-800.jpg 800w, sea-1600.jpg 1600w\"\n     sizes=\"(max-width: 600px) 100vw, 50vw\"\n     width=\"1600\" height=\"900\" alt=\"Закат над морем\">\n```\n### Что значит 400w\n`400w` — это **ширина самого файла** в пикселях. Мы сообщаем факт о файле, а не команду. Обратите внимание: `w`, а не `px`.\n\n### Что значит sizes\nБраузер выбирает файл **до** того, как загрузит стили, поэтому ещё не знает, какого размера будет картинка. `sizes` подсказывает ему:\n- `(max-width: 600px) 100vw` — если окно не шире 600 пикселей, картинка займёт всю его ширину;\n- `50vw` — иначе половину ширины окна.\n\n`vw` — сотая часть ширины окна: `100vw` — всё окно, `50vw` — половина. Условия проверяются слева направо, берётся первое подходящее. Последнее значение пишут без условия.\n\n### Как браузер считает\nТелефон: окно 400 пикселей, плотность 2.\n- По `sizes` картинка займёт `100vw`, то есть 400 CSS-пикселей.\n- Нужно физических пикселей: 400 × 2 = 800.\n- Подходит файл `800w`.\n\nМонитор: окно 1400 пикселей, плотность 1.\n- По `sizes` — `50vw`, то есть 700 пикселей.\n- 700 × 1 = 700, ближайший не меньший — снова `800w`.\n\nБраузер вправе решить иначе: например, взять файл поменьше при медленном интернете или большой, если он уже есть в кэше. `srcset` — это **предложение**, а не приказ.\n\n> Нельзя смешивать x и w в одном srcset. Если есть w, обязательно напишите и sizes.\n\n## Вариант 3. picture: другой кадр или формат\n### Разный кадр\nИногда на телефоне нужна **другая** картинка: не весь пейзаж, а крупный план. Это называется «художественное решение» (art direction):\n```html\n<picture>\n  <source media=\"(max-width: 600px)\" srcset=\"team-portrait.jpg\" width=\"600\" height=\"800\">\n  <img src=\"team-wide.jpg\" width=\"1600\" height=\"700\" alt=\"Команда магазина\">\n</picture>\n```\nЗдесь условие `media` — приказ: если оно выполнено, браузер обязан взять этот источник.\n\n### Разный формат\n```html\n<picture>\n  <source type=\"image/avif\" srcset=\"tea.avif\">\n  <source type=\"image/webp\" srcset=\"tea.webp\">\n  <img src=\"tea.jpg\" width=\"800\" height=\"600\" alt=\"Чашка зелёного чая\">\n</picture>\n```\nБраузер идёт сверху вниз и берёт **первый** подходящий источник. Поэтому самый экономный формат ставят первым. `<img>` обязателен и всегда последний: он показывает картинку, хранит `alt` и служит запасным вариантом.\n\nБез `<img>` внутри `<picture>` на странице не появится ничего.\n\n## Какой формат выбрать\n- **JPEG** — фотографии. Прозрачности нет.\n- **PNG** — скриншоты и картинки с прозрачностью; фотографии в нём очень тяжёлые.\n- **WebP** — заменяет и JPEG, и PNG, обычно заметно легче.\n- **AVIF** — ещё сильнее сжимает фотографии, но дольше готовится.\n- **SVG** — логотипы, иконки, схемы: это вектор, он чёток при любом размере.\n- **GIF** — старый формат анимации, очень тяжёлый. Вместо него берут видео.\n\nWebP и AVIF поддерживают все современные браузеры. JPEG оставляют запасным для старых.\n\n## Управляем загрузкой\n### loading — ленивая загрузка\n```html\n<img src=\"photo-12.jpg\" loading=\"lazy\" width=\"600\" height=\"400\" alt=\"Веранда\">\n```\nКартинка загрузится, когда посетитель до неё почти докрутит. Подходит всему, что **ниже первого экрана**. А вот большую картинку вверху страницы «лениво» грузить нельзя: она появится позже, чем могла бы.\n\n### fetchpriority — приоритет\n```html\n<img src=\"hero.jpg\" fetchpriority=\"high\" width=\"1600\" height=\"700\" alt=\"Наш магазин\">\n```\n`high` просит загрузить картинку раньше других. Ставьте его **одной**, самой важной картинке на первом экране. Значения: `high`, `low`, `auto`.\n\n### decoding — распаковка\n`decoding=\"async\"` разрешает показывать текст, не дожидаясь распаковки картинки. Эффект небольшой, для первого экрана атрибут не нужен.\n\n## Сдвиг макета: почему прыгает страница\nВы читаете статью, и вдруг текст уезжает вниз: сверху загрузилась картинка, для которой браузер не оставил места. Это **сдвиг макета** (layout shift). Лечится просто — всегда указывайте `width` и `height`:\n```html\n<img src=\"cat.jpg\" width=\"800\" height=\"600\" alt=\"Рыжий кот\">\n```\nИз этих чисел браузер узнаёт **пропорции** (4:3) и резервирует место заранее. Если позже стиль сделает картинку уже, пропорции сохранятся. Поэтому в `width` и `height` пишут реальные размеры файла, без `px`.\n\n## Готовый рецепт\nДля большой картинки вверху страницы:\n```html\n<img src=\"hero-800.jpg\"\n     srcset=\"hero-400.jpg 400w, hero-800.jpg 800w, hero-1600.jpg 1600w\"\n     sizes=\"100vw\" width=\"1600\" height=\"700\"\n     fetchpriority=\"high\" alt=\"Витрина чайной лавки\">\n```\nДля картинок ниже: то же самое, но `loading=\"lazy\"` вместо `fetchpriority`.\n\n## Типичные ошибки\n- `srcset` с `w`, но без `sizes`: браузер посчитает картинку шириной во всё окно и скачает лишнее.\n- Обещание `800w`, когда файл на самом деле шириной 500 пикселей.\n- `loading=\"lazy\"` на главной картинке.\n- `alt` на `<source>` или `<picture>`: он нужен только на `<img>`.\n- Тяжёлый JPEG первым в списке, а AVIF последним: до AVIF очередь не дойдёт.",
  "tasks": [
   {
    "q": "Подготовьте логотип для чётких экранов.\n\nЧто должно быть на странице:\n- картинка <img> с src, равным logo-200.png;\n- в srcset два файла: logo-200.png для плотности 1x и logo-400.png для плотности 2x;\n- размеры на странице 200 на 80, непустой alt.",
    "lang": "html",
    "starter": "",
    "solution": "<img src=\"logo-200.png\" srcset=\"logo-200.png 1x, logo-400.png 2x\" width=\"200\" height=\"80\" alt=\"Чайная лавка\">",
    "method": "Логотип на всех экранах одного размера, поэтому хватает плотности x. Файл для 2x вдвое шире, но width остаётся 200: это размер на странице.",
    "tests": [
     {
      "check": "doc.querySelector('img')?.getAttribute('src') === 'logo-200.png' && doc.querySelector('img').getAttribute('width') === '200' && doc.querySelector('img').getAttribute('height') === '80' && doc.querySelector('img').alt.trim() !== ''",
      "label": "src, размеры и alt на месте"
     },
     {
      "check": "/logo-200\\.png(\\s+1x)?\\s*(,|$)/.test(doc.querySelector('img')?.getAttribute('srcset') || '')",
      "label": "В srcset есть logo-200.png 1x"
     },
     {
      "check": "/logo-400\\.png\\s+2x/.test(doc.querySelector('img')?.getAttribute('srcset') || '')",
      "label": "В srcset есть logo-400.png 2x"
     }
    ]
   },
   {
    "q": "Предложите браузеру три размера фотографии, которая всегда занимает всю ширину окна.\n\nЧто должно быть на странице:\n- картинка <img> с непустым alt и src, равным sea-800.jpg;\n- в srcset: sea-400.jpg шириной 400, sea-800.jpg шириной 800, sea-1600.jpg шириной 1600 (единица w);\n- sizes со значением 100vw.",
    "lang": "html",
    "starter": "",
    "solution": "<img src=\"sea-800.jpg\" srcset=\"sea-400.jpg 400w, sea-800.jpg 800w, sea-1600.jpg 1600w\" sizes=\"100vw\" width=\"1600\" height=\"900\" alt=\"Закат над морем\">",
    "method": "Число с w — реальная ширина файла. sizes=\"100vw\" говорит, что картинка займёт всю ширину окна. По этим данным и плотности экрана браузер выберет файл.",
    "tests": [
     {
      "check": "doc.querySelector('img')?.getAttribute('src') === 'sea-800.jpg' && doc.querySelector('img').alt.trim() !== ''",
      "label": "Есть src и alt"
     },
     {
      "check": "[400, 800, 1600].every(n => new RegExp('sea-' + n + '\\\\.jpg\\\\s+' + n + 'w').test(doc.querySelector('img')?.getAttribute('srcset') || ''))",
      "label": "Три файла с шириной в srcset"
     },
     {
      "check": "doc.querySelector('img')?.getAttribute('sizes')?.trim() === '100vw'",
      "label": "sizes равен 100vw"
     }
    ]
   },
   {
    "q": "Допишите к картинке из стартового кода атрибут sizes: на окне не шире 600px картинка занимает всю ширину, на остальных — половину.\n\nЧто должно быть на странице:\n- картинка с прежними src, srcset и alt;\n- в sizes два правила через запятую: для (max-width: 600px) — 100vw, иначе 50vw.",
    "lang": "html",
    "starter": "<img src=\"tea-800.jpg\" srcset=\"tea-400.jpg 400w, tea-800.jpg 800w\" width=\"800\" height=\"600\" alt=\"Чашка чая\">",
    "solution": "<img src=\"tea-800.jpg\" srcset=\"tea-400.jpg 400w, tea-800.jpg 800w\" sizes=\"(max-width: 600px) 100vw, 50vw\" width=\"800\" height=\"600\" alt=\"Чашка чая\">",
    "method": "Условия проверяются слева направо, поэтому правило без условия всегда последнее. Без sizes браузер решил бы, что картинка занимает всё окно, и скачал бы слишком большой файл.",
    "tests": [
     {
      "check": "doc.querySelector('img')?.getAttribute('src') === 'tea-800.jpg' && doc.querySelector('img').getAttribute('srcset').includes('400w') && doc.querySelector('img').alt === 'Чашка чая'",
      "label": "src, srcset и alt не потеряны"
     },
     {
      "check": "/^\\(max-width:600px\\)100vw,/.test((doc.querySelector('img')?.getAttribute('sizes') || '').replace(/\\s/g, ''))",
      "label": "Первое правило: до 600px — 100vw"
     },
     {
      "check": "/,50vw$/.test((doc.querySelector('img')?.getAttribute('sizes') || '').replace(/\\s/g, ''))",
      "label": "Второе правило: 50vw без условия"
     }
    ]
   },
   {
    "q": "Предложите фотографию в трёх форматах: сначала самый экономный.\n\nЧто должно быть на странице:\n- элемент <picture>;\n- первый <source>: тип image/avif, файл tea.avif;\n- второй <source>: тип image/webp, файл tea.webp;\n- последним <img> с src, равным tea.jpg, и непустым alt.",
    "lang": "html",
    "starter": "",
    "solution": "<picture>\n  <source type=\"image/avif\" srcset=\"tea.avif\">\n  <source type=\"image/webp\" srcset=\"tea.webp\">\n  <img src=\"tea.jpg\" width=\"800\" height=\"600\" alt=\"Чашка зелёного чая\">\n</picture>",
    "method": "Браузер берёт первый источник, формат которого понимает. Поэтому AVIF стоит раньше WebP, а JPEG остаётся запасным в <img>.",
    "tests": [
     {
      "check": "doc.querySelectorAll('picture > source')[0]?.type === 'image/avif' && doc.querySelectorAll('picture > source')[0].getAttribute('srcset') === 'tea.avif'",
      "label": "Первый источник — AVIF"
     },
     {
      "check": "doc.querySelectorAll('picture > source')[1]?.type === 'image/webp' && doc.querySelectorAll('picture > source')[1].getAttribute('srcset') === 'tea.webp'",
      "label": "Второй источник — WebP"
     },
     {
      "check": "doc.querySelector('picture > img:last-child')?.getAttribute('src') === 'tea.jpg' && doc.querySelector('picture > img').alt.trim() !== ''",
      "label": "Последним стоит img с JPEG и alt"
     }
    ]
   },
   {
    "q": "Покажите на телефоне другой кадр: вместо широкой фотографии — портретную.\n\nЧто должно быть на странице:\n- <picture> с одним <source>;\n- у источника условие media, равное (max-width: 600px), и файл team-tall.jpg;\n- внутри <img> с src, равным team-wide.jpg, и непустым alt;\n- у <source> и <picture> атрибута alt нет.",
    "lang": "html",
    "starter": "",
    "solution": "<picture>\n  <source media=\"(max-width: 600px)\" srcset=\"team-tall.jpg\">\n  <img src=\"team-wide.jpg\" width=\"1600\" height=\"700\" alt=\"Команда магазина у витрины\">\n</picture>",
    "method": "media — строгое условие: на узком окне браузер обязан взять team-tall.jpg. Описание alt пишут только у <img>, он общий для всех источников.",
    "tests": [
     {
      "check": "(doc.querySelector('picture > source')?.media || '').replace(/\\s/g, '') === '(max-width:600px)' && doc.querySelector('source').getAttribute('srcset') === 'team-tall.jpg'",
      "label": "Источник для узкого окна"
     },
     {
      "check": "doc.querySelector('picture > img')?.getAttribute('src') === 'team-wide.jpg' && doc.querySelector('picture > img').alt.trim() !== ''",
      "label": "Основная картинка с alt"
     },
     {
      "check": "doc.querySelectorAll('[alt]').length === 1",
      "label": "alt только у img"
     }
    ]
   },
   {
    "q": "Расставьте приоритеты загрузки: первая картинка стартового кода видна сразу, остальные две — далеко внизу.\n\nЧто должно быть на странице:\n- три картинки с прежними src и alt;\n- у первой высокий приоритет загрузки и нет ленивой загрузки;\n- у второй и третьей ленивая загрузка.",
    "lang": "html",
    "starter": "<img src=\"hero.jpg\" loading=\"lazy\" width=\"1600\" height=\"700\" alt=\"Витрина магазина\">\n<p>Длинный текст о магазине.</p>\n<img src=\"tea.jpg\" width=\"600\" height=\"400\" alt=\"Чай в чашке\">\n<img src=\"hall.jpg\" width=\"600\" height=\"400\" alt=\"Зал магазина\">",
    "solution": "<img src=\"hero.jpg\" fetchpriority=\"high\" width=\"1600\" height=\"700\" alt=\"Витрина магазина\">\n<p>Длинный текст о магазине.</p>\n<img src=\"tea.jpg\" loading=\"lazy\" width=\"600\" height=\"400\" alt=\"Чай в чашке\">\n<img src=\"hall.jpg\" loading=\"lazy\" width=\"600\" height=\"400\" alt=\"Зал магазина\">",
    "method": "Главную картинку нужно показать как можно раньше: fetchpriority=\"high\" и никакого lazy. Нижние картинки грузятся, когда до них докрутят.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('img')].map(i => i.getAttribute('src')).join() === 'hero.jpg,tea.jpg,hall.jpg'",
      "label": "Три картинки на месте"
     },
     {
      "check": "doc.querySelector('img')?.getAttribute('fetchpriority') === 'high' && doc.querySelector('img').getAttribute('loading') !== 'lazy'",
      "label": "Первая: высокий приоритет, без lazy"
     },
     {
      "check": "[...doc.querySelectorAll('img')].slice(1).length === 2 && [...doc.querySelectorAll('img')].slice(1).every(i => i.getAttribute('loading') === 'lazy')",
      "label": "Вторая и третья ленивые"
     }
    ]
   },
   {
    "q": "Страница «прыгает» при загрузке. Добавьте картинкам размеры, чтобы браузер заранее оставил место.\n\nЧто должно быть на странице:\n- cat.jpg: ширина 800, высота 600;\n- dog.jpg: ширина 1200, высота 800;\n- размеры записаны числами, без px.",
    "lang": "html",
    "starter": "<img src=\"cat.jpg\" alt=\"Рыжий кот\">\n<img src=\"dog.jpg\" alt=\"Чёрная собака\">",
    "solution": "<img src=\"cat.jpg\" width=\"800\" height=\"600\" alt=\"Рыжий кот\">\n<img src=\"dog.jpg\" width=\"1200\" height=\"800\" alt=\"Чёрная собака\">",
    "method": "По width и height браузер вычисляет пропорции картинки и резервирует место до её загрузки. Единицы в атрибутах не пишут.",
    "tests": [
     {
      "check": "doc.querySelector('img[src=\"cat.jpg\"]')?.getAttribute('width') === '800' && doc.querySelector('img[src=\"cat.jpg\"]').getAttribute('height') === '600'",
      "label": "У кота 800 на 600"
     },
     {
      "check": "doc.querySelector('img[src=\"dog.jpg\"]')?.getAttribute('width') === '1200' && doc.querySelector('img[src=\"dog.jpg\"]').getAttribute('height') === '800'",
      "label": "У собаки 1200 на 800"
     },
     {
      "check": "doc.querySelectorAll('img[alt]').length === 2 && [...doc.querySelectorAll('img')].every(i => /^\\d+$/.test(i.getAttribute('width') || ''))",
      "label": "Описания alt сохранены, единиц px нет"
     }
    ]
   },
   {
    "q": "Исправьте <picture>: автор поставил <img> первым, а источники после него, и браузер их не использует.\n\nЧто должно быть на странице:\n- <picture> с двумя источниками: map.avif (image/avif) и map.webp (image/webp), именно в этом порядке;\n- последним внутри стоит <img> с map.png и alt «Карта проезда».",
    "lang": "html",
    "starter": "<picture alt=\"Карта проезда\">\n  <img src=\"map.png\">\n  <source type=\"image/webp\" srcset=\"map.webp\">\n  <source type=\"image/avif\" srcset=\"map.avif\">\n</picture>",
    "solution": "<picture>\n  <source type=\"image/avif\" srcset=\"map.avif\">\n  <source type=\"image/webp\" srcset=\"map.webp\">\n  <img src=\"map.png\" width=\"800\" height=\"600\" alt=\"Карта проезда\">\n</picture>",
    "method": "Источники действуют, только если стоят до <img>. Порядок источников — от лучшего к худшему. Описание должно быть у самой картинки.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('picture > source')].map(s => s.getAttribute('srcset')).join() === 'map.avif,map.webp'",
      "label": "Сначала AVIF, потом WebP"
     },
     {
      "check": "doc.querySelector('picture')?.lastElementChild.tagName === 'IMG' && doc.querySelector('picture > img').getAttribute('src') === 'map.png'",
      "label": "img стоит последним"
     },
     {
      "check": "doc.querySelector('picture > img')?.alt === 'Карта проезда' && !doc.querySelector('picture').hasAttribute('alt')",
      "label": "alt у картинки, а не у picture"
     }
    ]
   },
   {
    "q": "Объедините формат и размеры: каждый источник предлагает по два файла.\n\nЧто должно быть на странице:\n- <picture> с одним <source> типа image/webp;\n- в srcset источника: city-400.webp 400w и city-800.webp 800w, а sizes равен 100vw;\n- <img> с src, равным city-800.jpg, своим srcset (city-400.jpg 400w и city-800.jpg 800w), sizes, равным 100vw, и непустым alt.",
    "lang": "html",
    "starter": "",
    "solution": "<picture>\n  <source type=\"image/webp\" srcset=\"city-400.webp 400w, city-800.webp 800w\" sizes=\"100vw\">\n  <img src=\"city-800.jpg\" srcset=\"city-400.jpg 400w, city-800.jpg 800w\" sizes=\"100vw\" width=\"800\" height=\"500\" alt=\"Вечерний город\">\n</picture>",
    "method": "Сначала браузер выбирает источник по формату, затем внутри него — файл по ширине. sizes повторяют в каждом месте, где есть srcset с w.",
    "tests": [
     {
      "check": "doc.querySelector('source')?.type === 'image/webp' && /city-400\\.webp\\s+400w/.test(doc.querySelector('source').srcset) && /city-800\\.webp\\s+800w/.test(doc.querySelector('source').srcset)",
      "label": "Источник WebP с двумя размерами"
     },
     {
      "check": "doc.querySelector('picture > img')?.getAttribute('src') === 'city-800.jpg' && /city-400\\.jpg\\s+400w/.test(doc.querySelector('img').srcset) && /city-800\\.jpg\\s+800w/.test(doc.querySelector('img').srcset) && doc.querySelector('img').alt.trim() !== ''",
      "label": "У img два размера JPEG и alt"
     },
     {
      "check": "doc.querySelector('source')?.sizes === '100vw' && doc.querySelector('img')?.sizes === '100vw'",
      "label": "sizes указан у обоих"
     }
    ]
   },
   {
    "q": "Сверстайте статью с правильно подготовленными изображениями.\n\nЧто должно быть на странице:\n- заголовок <h1>;\n- главная картинка: <img> с высоким приоритетом, srcset (не меньше двух файлов с w), sizes, width, height и непустым alt;\n- ниже <figure> с картинкой, у которой ленивая загрузка, width, height и непустой alt, и подписью <figcaption>.",
    "lang": "html",
    "starter": "",
    "solution": "<h1>День в горах</h1>\n<img src=\"hero-800.jpg\" srcset=\"hero-400.jpg 400w, hero-800.jpg 800w, hero-1600.jpg 1600w\" sizes=\"100vw\" width=\"1600\" height=\"700\" fetchpriority=\"high\" alt=\"Горная долина на рассвете\">\n<p>Мы вышли в пять утра.</p>\n<figure>\n  <img src=\"camp.jpg\" loading=\"lazy\" width=\"800\" height=\"600\" alt=\"Две палатки у ручья\">\n  <figcaption>Наш лагерь</figcaption>\n</figure>",
    "method": "Главная картинка появляется первой: приоритет и несколько размеров. Нижняя ждёт своей очереди. Размеры есть у обеих, поэтому текст не прыгает.",
    "tests": [
     {
      "check": "doc.querySelector('h1') !== null && doc.querySelector('img[fetchpriority=\"high\"]')?.srcset.split(',').filter(s => /\\d+w\\s*$/.test(s)).length >= 2 && doc.querySelector('img[fetchpriority=\"high\"]').hasAttribute('sizes')",
      "label": "Главная картинка: приоритет, srcset и sizes"
     },
     {
      "check": "doc.querySelector('figure img')?.getAttribute('loading') === 'lazy' && doc.querySelector('figure figcaption')?.textContent.trim().length > 0",
      "label": "Картинка в figure ленивая, есть подпись"
     },
     {
      "check": "doc.querySelectorAll('img').length >= 2 && [...doc.querySelectorAll('img')].every(i => i.hasAttribute('width') && i.hasAttribute('height') && i.alt.trim() !== '')",
      "label": "У всех картинок есть размеры и alt"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что означает 800w в srcset?",
    "o": [
     "Картинка будет показана шириной 800 пикселей",
     "Картинка для окон шире 800 пикселей",
     "Реальная ширина файла — 800 пикселей",
     "Файл весит 800 килобайт"
    ],
    "a": 2,
    "e": "w описывает сам файл, а размер на странице подсказывает sizes."
   },
   {
    "q": "Когда достаточно srcset с 1x и 2x?",
    "o": [
     "Когда картинка на всех экранах одного размера",
     "Когда картинка занимает всё окно",
     "Когда нужен другой кадр на телефоне",
     "Когда нужны разные форматы"
    ],
    "a": 0,
    "e": "Плотности хватает логотипам и иконкам. Для картинок переменного размера нужны w и sizes."
   },
   {
    "q": "Окно 400 пикселей, плотность экрана 2, картинка занимает 100vw. Какой ширины нужен файл?",
    "o": [
     "400",
     "800",
     "200",
     "1600"
    ],
    "a": 1,
    "e": "400 CSS-пикселей умножаем на плотность 2."
   },
   {
    "q": "Какую картинку нельзя загружать лениво?",
    "o": [
     "Последнюю в статье",
     "Картинку в подвале",
     "Главную на первом экране",
     "Двадцатую в галерее"
    ],
    "a": 2,
    "e": "Ленивая загрузка задержит то, что посетитель должен увидеть сразу."
   },
   {
    "q": "Что произойдёт, если в <picture> нет <img>?",
    "o": [
     "Покажется первый <source>",
     "Покажется последний <source>",
     "Картинка не появится",
     "Браузер добавит <img> сам"
    ],
    "a": 2,
    "e": "Картинку показывает именно <img>, а <source> лишь предлагает другие файлы."
   },
   {
    "q": "В каком порядке ставят источники AVIF и WebP?",
    "o": [
     "Сначала WebP, потом AVIF",
     "Порядок не важен",
     "Сначала AVIF, потом WebP",
     "Их нельзя использовать вместе"
    ],
    "a": 2,
    "e": "Берётся первый понятный формат, поэтому самый экономный ставят первым."
   },
   {
    "q": "Зачем указывать width и height у картинки?",
    "o": [
     "Картинка будет меньше весить",
     "Браузер заранее оставит место, и страница не будет прыгать",
     "Без них картинка не загрузится",
     "Они нужны поисковику для поиска по размеру"
    ],
    "a": 1,
    "e": "По этим числам вычисляются пропорции ещё до загрузки файла."
   },
   {
    "q": "Чем media в <source> отличается от srcset с w?",
    "o": [
     "media работает только на компьютере",
     "media — обязательное условие, а w — предложение, из которого браузер выбирает сам",
     "Ничем, это синонимы",
     "media указывает формат файла"
    ],
    "a": 1,
    "e": "Если условие media выполнено, браузер обязан взять этот источник."
   },
   {
    "q": "Какой формат лучше всего подходит для логотипа из простых фигур?",
    "o": [
     "JPEG",
     "GIF",
     "AVIF",
     "SVG"
    ],
    "a": 3,
    "e": "SVG — вектор: он чёток при любом размере и обычно мало весит."
   },
   {
    "q": "Что делает fetchpriority=\"high\"?",
    "o": [
     "Улучшает качество картинки",
     "Просит загрузить ресурс раньше других",
     "Сохраняет картинку в кэш навсегда",
     "Включает ленивую загрузку"
    ],
    "a": 1,
    "e": "Подсказку ставят самой важной картинке. Если поставить её всем, она потеряет смысл."
   }
  ]
 },
 {
  "id": "html-3-3",
  "body": "## Повторим: два элемента для мультимедиа\n`<audio>` проигрывает звук, `<video>` — видео. Атрибут `controls` показывает кнопки, `<source>` предлагает файлы в разных форматах, `<track>` добавляет субтитры. Теперь разберём каждый атрибут, научимся писать файлы субтитров и узнаем, почему видео иногда не запускается само.\n\n## Атрибуты плеера\n```html\n<video src=\"lesson.mp4\" controls width=\"640\" height=\"360\" poster=\"cover.jpg\"></video>\n```\nОбщие для `<audio>` и `<video>`:\n- `controls` — кнопки воспроизведения, громкости, перемотки. Без него плеер `<audio>` вообще не виден;\n- `loop` — начать заново после окончания;\n- `muted` — выключить звук при старте;\n- `autoplay` — начать самостоятельно;\n- `preload` — что загрузить заранее.\n\nТолько для `<video>`:\n- `width` и `height` — размер в пикселях;\n- `poster` — картинка до начала просмотра;\n- `playsinline` — на телефоне играть прямо на странице, а не на весь экран.\n\n`controls`, `loop`, `muted`, `autoplay` и `playsinline` — логические: достаточно написать имя.\n\n## Форматы и кодеки\nФайл видео — это **контейнер** (коробка, например `.mp4`), в котором лежат видео и звук, сжатые **кодеками** (способами упаковки).\n- **MP4** с кодеками H.264 и AAC понимают все браузеры — самый надёжный вариант;\n- **WebM** с VP9 или AV1 — легче при том же качестве;\n- звук: **MP3** — везде, **Opus** в `.webm` или `.ogg` — легче.\n\nСтавим экономный формат первым, надёжный последним:\n```html\n<video controls width=\"640\" height=\"360\">\n  <source src=\"lesson.webm\" type=\"video/webm\">\n  <source src=\"lesson.mp4\" type=\"video/mp4\">\n  <p>Ваш браузер не показывает видео. <a href=\"lesson.mp4\">Скачать файл</a>.</p>\n</video>\n```\nАтрибут `type` помогает браузеру не скачивать файл, который он не поймёт. Можно уточнить и кодек: `type='video/webm; codecs=\"av1\"'`. Текст в конце видят только очень старые браузеры.\n\nОбратите внимание: если есть `<source>`, атрибут `src` у самого `<video>` не пишут, иначе источники будут проигнорированы.\n\n## Автовоспроизведение: почему не работает\n```html\n<video src=\"promo.mp4\" autoplay></video>\n```\nСкорее всего, такое видео **не запустится**: браузеры запрещают звук без разрешения посетителя. Правило простое: само запускается только видео **без звука**.\n```html\n<video src=\"promo.mp4\" autoplay muted loop playsinline width=\"800\" height=\"450\"></video>\n```\nТакой набор атрибутов — рецепт для короткого фонового ролика, замены тяжёлому GIF.\n\nПрежде чем включать автозапуск, подумайте о людях: движение мешает читать, а некоторым становится от него плохо. Если ролик длиннее пяти секунд, у посетителя должна быть возможность его остановить, то есть нужен `controls`.\n\n## preload: что загрузить заранее\n- `preload=\"none\"` — ничего, пока не нажмут «Играть». Экономит трафик, если на странице много роликов;\n- `preload=\"metadata\"` — только длительность и размеры. Хороший выбор в большинстве случаев;\n- `preload=\"auto\"` — браузер может загрузить весь файл.\n\nЭто подсказка, а не приказ: в режиме экономии трафика браузер решит сам.\n\n## poster: обложка\nБез `poster` человек увидит первый кадр, а это часто чёрный экран. Обложка показывает, о чём видео:\n```html\n<video src=\"lesson.mp4\" poster=\"lesson-cover.jpg\" controls preload=\"none\" width=\"640\" height=\"360\"></video>\n```\nСочетание `poster` и `preload=\"none\"` — самое экономное: до нажатия загрузится только картинка.\n\n## Субтитры: элемент track\nСубтитры нужны глухим и слабослышащим людям, тем, кто смотрит без звука, и тем, кто учит язык.\n```html\n<video controls width=\"640\" height=\"360\">\n  <source src=\"lesson.mp4\" type=\"video/mp4\">\n  <track kind=\"captions\" src=\"lesson-ru.vtt\" srclang=\"ru\" label=\"Русские\" default>\n  <track kind=\"subtitles\" src=\"lesson-en.vtt\" srclang=\"en\" label=\"English\">\n</video>\n```\n- `src` — файл с текстом;\n- `kind` — вид дорожки;\n- `srclang` — код языка;\n- `label` — название в меню плеера;\n- `default` — включить сразу. Такая дорожка может быть только одна.\n\n### Виды дорожек kind\n- `subtitles` — **перевод** речи на другой язык. Для него `srclang` обязателен;\n- `captions` — речь **и важные звуки**: «[стук в дверь]», «[музыка]». Для тех, кто не слышит;\n- `chapters` — названия глав для перемотки;\n- `metadata` — данные для скриптов, посетителю не видны.\n\nЕсли `kind` не указан, это `subtitles`.\n\n## Файл субтитров WebVTT\nЭто обычный текстовый файл с расширением `.vtt` в кодировке UTF-8:\n```text\nWEBVTT\n\n1\n00:00:01.000 --> 00:00:04.000\nЗдравствуйте! Это урок по HTML.\n\n2\n00:00:04.500 --> 00:00:08.000\n[играет музыка]\n\n3\n00:00:08.200 --> 00:00:12.000\n<v Анна>Сегодня говорим о видео.\nИ о субтитрах.\n```\nПравила:\n- первая строка — слово `WEBVTT`;\n- между репликами — пустая строка;\n- время записывают как `часы:минуты:секунды.миллисекунды`, часы можно пропустить;\n- перед миллисекундами стоит **точка**, а не запятая (в старом формате SRT — запятая, из-за этого субтитры часто и не работают);\n- стрелка `-->` окружена пробелами;\n- номера реплик необязательны;\n- `<v Анна>` показывает, кто говорит.\n\n> Субтитры не загрузятся, если открыть страницу двойным щелчком как файл: из соображений безопасности браузер разрешает их только с сервера.\n\n## Расшифровка для звука\nУ `<audio>` нет экрана, поэтому субтитры обычно не видны. Рядом с подкастом размещают **текстовую расшифровку**: она поможет и глухим людям, и поисковику.\n```html\n<h2>Выпуск 1. Как заваривать чай</h2>\n<audio controls src=\"podcast-1.mp3\"></audio>\n<h3>Расшифровка</h3>\n<p>Анна: Добрый день! Сегодня поговорим о зелёном чае…</p>\n```\n\n## Фрагмент ролика\nК адресу файла можно добавить время в секундах, и плеер начнёт с этого места:\n```html\n<video src=\"lecture.mp4#t=60,90\" controls width=\"640\" height=\"360\"></video>\n```\n`#t=60` — начать с шестидесятой секунды, `#t=60,90` — показать кусок с 60-й по 90-ю, `#t=,30` — первые тридцать секунд.\n\n## Видео с YouTube и других сервисов\nБольшие ролики тяжело хранить на своём сервере: один файл весит сотни мегабайт, а нужны ещё и копии разного качества. Поэтому видео часто загружают на видеосервис и встраивают через `<iframe>`. Об этом следующий урок.\n\n## Типичные ошибки\n- `<audio>` без `controls`: на странице пусто.\n- `autoplay` без `muted`: видео стоит на месте.\n- `src` у `<video>` вместе с `<source>`.\n- Две дорожки с `default`.\n- Запятая вместо точки во времени WebVTT.\n- `width=\"100%\"` в атрибуте: разрешены только числа, проценты задают в CSS.\n- Неподходящий `type`: `video/mp3` не существует, для MP3 пишут `audio/mpeg`.",
  "tasks": [
   {
    "q": "Добавьте на страницу подкаст с видимым плеером.\n\nЧто должно быть на странице:\n- элемент <audio> с кнопками управления;\n- файл podcast.mp3 указан в атрибуте src;\n- заранее загружаются только сведения о файле (preload со значением metadata).",
    "lang": "html",
    "starter": "",
    "solution": "<audio src=\"podcast.mp3\" controls preload=\"metadata\"></audio>",
    "method": "Без controls плеер audio не виден. preload=\"metadata\" покажет длительность, но не станет скачивать весь выпуск.",
    "tests": [
     {
      "check": "doc.querySelector('audio')?.getAttribute('src') === 'podcast.mp3'",
      "label": "Есть audio с файлом podcast.mp3"
     },
     {
      "check": "doc.querySelector('audio')?.controls === true",
      "label": "Кнопки управления включены"
     },
     {
      "check": "doc.querySelector('audio')?.getAttribute('preload') === 'metadata'",
      "label": "preload равен metadata"
     }
    ]
   },
   {
    "q": "Видео стартового кода должно запускаться само, но браузер его блокирует. Исправьте.\n\nЧто должно быть на странице:\n- <video> с файлом promo.mp4 и автозапуском;\n- звук выключен;\n- ролик повторяется по кругу и на телефоне играет прямо на странице.",
    "lang": "html",
    "starter": "<video src=\"promo.mp4\" autoplay width=\"800\" height=\"450\"></video>",
    "solution": "<video src=\"promo.mp4\" autoplay muted loop playsinline width=\"800\" height=\"450\"></video>",
    "method": "Браузеры разрешают автозапуск только без звука, поэтому нужен muted. loop повторяет ролик, playsinline не даёт телефону развернуть его на весь экран.",
    "tests": [
     {
      "check": "doc.querySelector('video')?.hasAttribute('autoplay') === true && doc.querySelector('video').getAttribute('src') === 'promo.mp4'",
      "label": "Автозапуск и файл сохранены"
     },
     {
      "check": "doc.querySelector('video')?.hasAttribute('muted') === true",
      "label": "Звук выключен"
     },
     {
      "check": "doc.querySelector('video')?.hasAttribute('loop') === true && doc.querySelector('video').hasAttribute('playsinline')",
      "label": "Есть loop и playsinline"
     }
    ]
   },
   {
    "q": "Предложите видео в двух форматах с запасной ссылкой.\n\nЧто должно быть на странице:\n- <video> с кнопками, без собственного атрибута src;\n- первый источник: lesson.webm, тип video/webm;\n- второй источник: lesson.mp4, тип video/mp4;\n- внутри <video> после источников ссылка на lesson.mp4 для старых браузеров.",
    "lang": "html",
    "starter": "",
    "solution": "<video controls width=\"640\" height=\"360\">\n  <source src=\"lesson.webm\" type=\"video/webm\">\n  <source src=\"lesson.mp4\" type=\"video/mp4\">\n  <p>Видео не поддерживается. <a href=\"lesson.mp4\">Скачать файл</a></p>\n</video>",
    "method": "Экономный WebM стоит первым, надёжный MP4 — вторым. Если написать src у самого <video>, источники будут проигнорированы.",
    "tests": [
     {
      "check": "doc.querySelector('video')?.controls === true && !doc.querySelector('video').hasAttribute('src')",
      "label": "Плеер с кнопками, без src"
     },
     {
      "check": "[...doc.querySelectorAll('video > source')].map(s => s.getAttribute('src') + '|' + s.type).join() === 'lesson.webm|video/webm,lesson.mp4|video/mp4'",
      "label": "Источники в нужном порядке и с типами"
     },
     {
      "check": "doc.querySelector('video a[href=\"lesson.mp4\"]')?.textContent.trim().length > 0",
      "label": "Есть запасная ссылка"
     }
    ]
   },
   {
    "q": "Добавьте к видео обложку и не тратьте трафик до нажатия кнопки.\n\nЧто должно быть на странице:\n- <video> с файлом tour.mp4, кнопками, шириной 640 и высотой 360;\n- обложка tour.jpg;\n- до запуска ничего не загружается (preload со значением none).",
    "lang": "html",
    "starter": "",
    "solution": "<video src=\"tour.mp4\" poster=\"tour.jpg\" controls preload=\"none\" width=\"640\" height=\"360\"></video>",
    "method": "poster показывает картинку вместо первого кадра. С preload=\"none\" сам ролик начнёт загружаться только после нажатия.",
    "tests": [
     {
      "check": "doc.querySelector('video')?.controls === true && doc.querySelector('video').getAttribute('src') === 'tour.mp4' && doc.querySelector('video').width === 640 && doc.querySelector('video').height === 360",
      "label": "Видео с кнопками и размерами"
     },
     {
      "check": "doc.querySelector('video')?.getAttribute('poster') === 'tour.jpg'",
      "label": "Обложка tour.jpg"
     },
     {
      "check": "doc.querySelector('video')?.getAttribute('preload') === 'none'",
      "label": "Предзагрузка отключена"
     }
    ]
   },
   {
    "q": "Подключите к видео две дорожки: русскую для тех, кто не слышит, и английский перевод.\n\nЧто должно быть на странице:\n- <video> с двумя элементами <track>;\n- первая: вид captions, файл ru.vtt, язык ru, название «Русские», включена по умолчанию;\n- вторая: вид subtitles, файл en.vtt, язык en, название «English», без default.",
    "lang": "html",
    "starter": "<video controls width=\"640\" height=\"360\">\n  <source src=\"lesson.mp4\" type=\"video/mp4\">\n</video>",
    "solution": "<video controls width=\"640\" height=\"360\">\n  <source src=\"lesson.mp4\" type=\"video/mp4\">\n  <track kind=\"captions\" src=\"ru.vtt\" srclang=\"ru\" label=\"Русские\" default>\n  <track kind=\"subtitles\" src=\"en.vtt\" srclang=\"en\" label=\"English\">\n</video>",
    "method": "captions описывают и речь, и звуки, subtitles — перевод речи. Включить по умолчанию можно только одну дорожку.",
    "tests": [
     {
      "check": "doc.querySelectorAll('video > track')[0]?.kind === 'captions' && doc.querySelectorAll('track')[0].getAttribute('src') === 'ru.vtt' && doc.querySelectorAll('track')[0].srclang === 'ru' && doc.querySelectorAll('track')[0].label === 'Русские'",
      "label": "Русская дорожка: captions, файл, язык и название"
     },
     {
      "check": "doc.querySelectorAll('video > track')[1]?.kind === 'subtitles' && doc.querySelectorAll('track')[1].getAttribute('src') === 'en.vtt' && doc.querySelectorAll('track')[1].srclang === 'en' && doc.querySelectorAll('track')[1].label === 'English'",
      "label": "Английская дорожка: subtitles, файл, язык и название"
     },
     {
      "check": "doc.querySelectorAll('track[default]').length === 1 && doc.querySelector('track').default === true",
      "label": "По умолчанию включена только первая"
     }
    ]
   },
   {
    "q": "Покажите на странице текст правильного файла субтитров WebVTT. В стартовом коде две ошибки: нет первой строки и неверный знак перед миллисекундами.\n\nЧто должно быть на странице:\n- элемент <pre> с текстом файла;\n- первая строка — WEBVTT, после неё пустая строка;\n- время реплики: с 00:00:01.000 до 00:00:04.000, стрелка --> окружена пробелами;\n- под временем текст «Добрый день!».",
    "lang": "html",
    "starter": "<pre>00:00:01,000 --&gt; 00:00:04,000\nДобрый день!</pre>",
    "solution": "<pre>WEBVTT\n\n00:00:01.000 --&gt; 00:00:04.000\nДобрый день!</pre>",
    "method": "Файл .vtt начинается словом WEBVTT и пустой строкой. Перед миллисекундами стоит точка. Знак > в HTML записан мнемоникой, в самом файле .vtt его пишут как есть.",
    "tests": [
     {
      "check": "/^\\s*WEBVTT[ \\t]*\\n[ \\t]*\\n/.test(doc.querySelector('pre')?.textContent || '')",
      "label": "Первая строка — WEBVTT, вторая пустая"
     },
     {
      "check": "(doc.querySelector('pre')?.textContent || '').includes('00:00:01.000 --> 00:00:04.000')",
      "label": "Время записано через точку"
     },
     {
      "check": "/04\\.000[ \\t]*\\n[ \\t]*Добрый день!/.test(doc.querySelector('pre')?.textContent || '')",
      "label": "Под временем текст реплики"
     }
    ]
   },
   {
    "q": "Покажите из длинной лекции только кусок со второй по третью минуту (со 120-й по 180-ю секунду).\n\nЧто должно быть на странице:\n- <video> с кнопками;\n- адрес файла lecture.mp4 с указанием фрагмента времени 120,180.",
    "lang": "html",
    "starter": "",
    "solution": "<video src=\"lecture.mp4#t=120,180\" controls width=\"640\" height=\"360\"></video>",
    "method": "После решётки пишут t= и секунды начала и конца через запятую. Сам файл остаётся целым, плеер просто начнёт и остановится в нужных местах.",
    "tests": [
     {
      "check": "doc.querySelector('video')?.controls === true",
      "label": "Есть видео с кнопками"
     },
     {
      "check": "(doc.querySelector('video, video source')?.getAttribute('src') || doc.querySelector('video source')?.getAttribute('src') || '').startsWith('lecture.mp4')",
      "label": "Адрес начинается с lecture.mp4"
     },
     {
      "check": "[...doc.querySelectorAll('video, source')].some(e => (e.getAttribute('src') || '').endsWith('#t=120,180'))",
      "label": "Фрагмент со 120-й по 180-ю секунду"
     }
    ]
   },
   {
    "q": "Исправьте плеер подкаста: он не виден, а тип MP3 указан неверно.\n\nЧто должно быть на странице:\n- <audio> с кнопками управления;\n- первый источник podcast.ogg с типом audio/ogg;\n- второй источник podcast.mp3 с типом audio/mpeg.",
    "lang": "html",
    "starter": "<audio>\n  <source src=\"podcast.ogg\" type=\"audio/ogg\">\n  <source src=\"podcast.mp3\" type=\"video/mp3\">\n</audio>",
    "solution": "<audio controls>\n  <source src=\"podcast.ogg\" type=\"audio/ogg\">\n  <source src=\"podcast.mp3\" type=\"audio/mpeg\">\n</audio>",
    "method": "Официальный тип MP3 — audio/mpeg. С неизвестным типом браузер пропустит источник, даже если сам файл исправен.",
    "tests": [
     {
      "check": "doc.querySelector('audio')?.controls === true",
      "label": "Плеер виден"
     },
     {
      "check": "doc.querySelectorAll('audio > source')[0]?.getAttribute('src') === 'podcast.ogg' && doc.querySelectorAll('audio > source')[0].type === 'audio/ogg'",
      "label": "Первый источник — OGG"
     },
     {
      "check": "doc.querySelectorAll('audio > source')[1]?.getAttribute('src') === 'podcast.mp3' && doc.querySelectorAll('audio > source')[1].type === 'audio/mpeg'",
      "label": "Второй источник — MP3 с типом audio/mpeg"
     }
    ]
   },
   {
    "q": "Сделайте страницу выпуска подкаста, доступную и тем, кто не слышит.\n\nЧто должно быть на странице:\n- заголовок <h1> с названием выпуска;\n- плеер <audio> с кнопками и файлом;\n- заголовок <h2> «Расшифровка», после которого идут минимум два непустых абзаца.",
    "lang": "html",
    "starter": "",
    "solution": "<h1>Выпуск 1. Как заваривать чай</h1>\n<audio src=\"podcast-1.mp3\" controls></audio>\n<h2>Расшифровка</h2>\n<p>Анна: Добрый день! Сегодня говорим о зелёном чае.</p>\n<p>Борис: Главное — не заливать его кипятком.</p>",
    "method": "У звука нет экрана для субтитров, поэтому рядом дают полный текст. Он полезен и поисковику: слова из записи он услышать не может.",
    "tests": [
     {
      "check": "doc.querySelector('h1')?.textContent.trim().length > 0 && doc.querySelector('audio')?.controls === true && doc.querySelector('audio[src], audio source[src]') !== null",
      "label": "Заголовок и плеер с кнопками"
     },
     {
      "check": "doc.querySelector('h2')?.textContent.trim() === 'Расшифровка'",
      "label": "Есть раздел «Расшифровка»"
     },
     {
      "check": "[...doc.querySelectorAll('h2 ~ p')].filter(p => p.textContent.trim()).length >= 2",
      "label": "После заголовка минимум два непустых абзаца"
     }
    ]
   },
   {
    "q": "Соберите полноценный блок видеоурока.\n\nЧто должно быть на странице:\n- <figure> с видео внутри и непустой подписью <figcaption>;\n- у видео: controls, poster, width, height, preload со значением metadata;\n- два источника: WebM первым и MP4 вторым, с правильными типами;\n- дорожка captions на русском языке, включённая по умолчанию, с непустым label.",
    "lang": "html",
    "starter": "",
    "solution": "<figure>\n  <video controls poster=\"cover.jpg\" width=\"640\" height=\"360\" preload=\"metadata\">\n    <source src=\"lesson.webm\" type=\"video/webm\">\n    <source src=\"lesson.mp4\" type=\"video/mp4\">\n    <track kind=\"captions\" src=\"lesson-ru.vtt\" srclang=\"ru\" label=\"Русские\" default>\n  </video>\n  <figcaption>Урок 1. Первая страница</figcaption>\n</figure>",
    "method": "Сначала идут источники, затем дорожки. Обложка и размеры не дают странице прыгать, а подпись связана с видео через <figure>.",
    "tests": [
     {
      "check": "doc.querySelector('figure figcaption')?.textContent.trim().length > 0 && ['controls', 'poster', 'width', 'height'].every(a => doc.querySelector('figure video')?.hasAttribute(a)) && doc.querySelector('video').getAttribute('preload') === 'metadata'",
      "label": "Видео в figure с подписью и атрибутами плеера"
     },
     {
      "check": "[...doc.querySelectorAll('video > source')].map(s => s.type).join() === 'video/webm,video/mp4' && [...doc.querySelectorAll('video > source')].every(s => s.getAttribute('src'))",
      "label": "Источники WebM и MP4 по порядку"
     },
     {
      "check": "doc.querySelector('track[kind=\"captions\"][srclang=\"ru\"][default]')?.label.trim().length > 0",
      "label": "Русские субтитры включены"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "На странице есть <audio src=\"song.mp3\">, но ничего не видно. Почему?",
    "o": [
     "Нет атрибута poster",
     "Нет атрибута controls",
     "MP3 не поддерживается браузерами",
     "Не указаны width и height"
    ],
    "a": 1,
    "e": "Без controls плеер audio не показывается."
   },
   {
    "q": "Какое видео браузер разрешит запустить автоматически?",
    "o": [
     "Любое с атрибутом loop",
     "Без звука (muted)",
     "Только в формате WebM",
     "Только короче минуты"
    ],
    "a": 1,
    "e": "Звук без согласия посетителя браузеры блокируют."
   },
   {
    "q": "Чем captions отличаются от subtitles?",
    "o": [
     "captions всегда на английском",
     "captions описывают и речь, и важные звуки",
     "subtitles нельзя отключить",
     "Ничем, это одно и то же"
    ],
    "a": 1,
    "e": "captions предназначены для тех, кто не слышит, subtitles — перевод речи."
   },
   {
    "q": "С какой строки начинается файл субтитров .vtt?",
    "o": [
     "WEBVTT",
     "<!DOCTYPE vtt>",
     "00:00:00.000",
     "SUBTITLES"
    ],
    "a": 0,
    "e": "Без слова WEBVTT в первой строке браузер отвергнет файл."
   },
   {
    "q": "Какая запись времени верна для WebVTT?",
    "o": [
     "00:00:05,500",
     "5.5s",
     "00-00-05.500",
     "00:00:05.500"
    ],
    "a": 3,
    "e": "Перед миллисекундами точка. Запятая — признак старого формата SRT."
   },
   {
    "q": "Что загрузится до нажатия «Играть» при preload=\"none\" и poster=\"a.jpg\"?",
    "o": [
     "Только картинка-обложка",
     "Всё видео",
     "Первая минута видео",
     "Ничего, даже обложка"
    ],
    "a": 0,
    "e": "preload относится к самому ролику, а poster — обычная картинка."
   },
   {
    "q": "Как показать видео начиная с 30-й секунды?",
    "o": [
     "Добавить к адресу ?start=30",
     "Написать start=\"30\"",
     "Добавить к адресу #t=30",
     "Написать preload=\"30\""
    ],
    "a": 2,
    "e": "Фрагмент #t= задаёт время в секундах."
   },
   {
    "q": "Что будет, если у <video> есть и src, и <source> внутри?",
    "o": [
     "Видео проиграется дважды",
     "Источники будут проигнорированы",
     "Браузер выберет самый лёгкий файл",
     "Плеер исчезнет"
    ],
    "a": 1,
    "e": "Собственный src важнее, поэтому пишут что-то одно."
   },
   {
    "q": "Для чего нужен playsinline?",
    "o": [
     "Чтобы видео встало в строку с текстом",
     "Чтобы видео играло без интернета",
     "Чтобы на телефоне видео играло прямо на странице",
     "Чтобы включить субтитры"
    ],
    "a": 2,
    "e": "Иначе некоторые телефоны открывают ролик на весь экран."
   },
   {
    "q": "Какой type указывают для файла MP3?",
    "o": [
     "audio/mpeg",
     "audio/mp3file",
     "video/mp3",
     "sound/mp3"
    ],
    "a": 0,
    "e": "audio/mpeg — официальный тип для MP3."
   }
  ]
 },
 {
  "id": "html-3-4",
  "body": "## Страница внутри страницы\nКарта проезда, ролик с видеосервиса, форма оплаты банка — всё это чужие страницы, показанные внутри вашей. Такое окно создаёт элемент `<iframe>` (inline frame, «встроенная рамка»).\n```html\n<iframe src=\"https://example.com/map\" title=\"Карта проезда\" width=\"600\" height=\"400\"></iframe>\n```\nВнутри рамки — **отдельный документ** со своим `<html>`, стилями и скриптами. Ваши стили на него не действуют, и он почти ничего не знает о вашей странице.\n\nЗакрывающий тег `</iframe>` обязателен, хотя внутри ничего не пишут.\n\n## Основные атрибуты\n- `src` — адрес страницы;\n- `width` и `height` — размер рамки в пикселях, по умолчанию 300 на 150;\n- `title` — описание содержимого;\n- `loading=\"lazy\"` — загрузить, когда посетитель приблизится;\n- `name` — имя рамки, чтобы открывать в ней ссылки;\n- `allowfullscreen` — разрешить полноэкранный режим.\n\n### title обязателен для доступности\nЭкранный диктор объявляет: «фрейм, Карта проезда». Без `title` человек услышит только «фрейм» и не поймёт, стоит ли туда заходить. Пишите, **что внутри**: «Видео: как заварить чай», а не «iframe» или «видео».\n\n### Ленивая загрузка\nОдин ролик с видеосервиса может загрузить больше мегабайта скриптов ещё до нажатия. Поэтому рамкам ниже первого экрана всегда ставьте `loading=\"lazy\"`.\n\n### name и target\nСсылка может открыть страницу внутри рамки, если её `target` совпадает с `name`:\n```html\n<a href=\"tea.html\" target=\"viewer\">Чай</a>\n<a href=\"coffee.html\" target=\"viewer\">Кофе</a>\n<iframe name=\"viewer\" src=\"tea.html\" title=\"Описание напитка\" width=\"500\" height=\"300\"></iframe>\n```\n\n## Почему сайт не встраивается\nИногда вместо страницы видна серая рамка с сообщением, что сайт отказал в подключении. Это не ваша ошибка: сервер чужого сайта **запретил** показ в рамках. Он сообщает об этом браузеру специальными заголовками ответа (`X-Frame-Options` или `Content-Security-Policy` с правилом `frame-ancestors`).\n\nЗачем запрещать? Чтобы мошенник не вставил настоящую страницу банка в свой сайт и не заставил человека нажимать невидимые кнопки. Такая атака называется **кликджекинг**.\n\nОбойти запрет нельзя и не нужно. Ищите на сайте кнопку «Поделиться» и пункт «Встроить»: там дают адрес специальной страницы, которую встраивать разрешено.\n\n## sandbox: песочница\nЧужая страница может открывать окна, запускать скрипты, отправлять формы. Атрибут `sandbox` запрещает почти всё сразу:\n```html\n<iframe src=\"https://example.com/widget\" sandbox title=\"Погода\"></iframe>\n```\nНужные возможности включают по одной, через пробел:\n- `allow-scripts` — запускать скрипты;\n- `allow-forms` — отправлять формы;\n- `allow-popups` — открывать новые вкладки;\n- `allow-same-origin` — считать страницу «своей» для её сайта: доступ к её cookie и хранилищу;\n- `allow-downloads` — скачивать файлы.\n```html\n<iframe src=\"https://example.com/widget\" sandbox=\"allow-scripts allow-forms\" title=\"Погода\"></iframe>\n```\nПустой `sandbox` — самый строгий, а каждое слово добавляет одно разрешение.\n\n> Никогда не давайте вместе allow-scripts и allow-same-origin странице со своего же сайта: её скрипт сможет сам снять с себя песочницу.\n\n## allow: доступ к возможностям устройства\nКамера, микрофон, геолокация, полноэкранный режим для чужих рамок по умолчанию закрыты. Атрибут `allow` открывает нужное, значения разделяют **точкой с запятой**:\n```html\n<iframe src=\"https://example.com/player\"\n        allow=\"fullscreen; picture-in-picture\"\n        title=\"Видео: заваривание чая\" width=\"640\" height=\"360\"></iframe>\n```\nЧтобы запретить полный экран, но оставить остальное, просто не упоминайте его.\n\n`allow` и `sandbox` — разные вещи. `sandbox` ограничивает **действия страницы**, `allow` управляет **возможностями браузера и устройства**.\n\n## referrerpolicy: что узнает чужой сайт\nЗагружая рамку, браузер сообщает чужому серверу, с какой страницы пришёл запрос. `referrerpolicy=\"no-referrer\"` скрывает это. Но некоторые сервисы проверяют источник и без него не работают, например YouTube может показать ошибку плеера. Для них подходит значение `strict-origin-when-cross-origin`: чужой сайт узнает только ваш домен, без адреса страницы.\n\n## srcdoc: содержимое прямо в атрибуте\nВместо адреса можно передать готовую разметку:\n```html\n<iframe srcdoc=\"<p>Привет из <strong>рамки</strong>!</p>\" title=\"Пример\" sandbox></iframe>\n```\nТак показывают предпросмотр кода, который написал пользователь: вместе с `sandbox` это безопасно. Кавычки внутри значения заменяют на `&quot;`. Если указаны и `src`, и `srcdoc`, показывается `srcdoc`. Кстати, именно так это приложение проверяет ваши решения задач по HTML.\n\n## Рецепт: карта\nНа сайте карт найдите «Поделиться» и «Встроить карту». Вы получите готовый `<iframe>`. Доработайте его:\n- добавьте понятный `title`;\n- поставьте `loading=\"lazy\"`;\n- **рядом** напишите адрес обычным текстом и дайте ссылку: карта может не загрузиться, а человеку с диктором в ней трудно ориентироваться.\n```html\n<h2>Как нас найти</h2>\n<p>Ташкент, улица Навои, дом 10</p>\n<iframe src=\"https://maps.example/embed?id=15\" title=\"Карта: чайная лавка на улице Навои\"\n        width=\"600\" height=\"400\" loading=\"lazy\"></iframe>\n<p><a href=\"https://maps.example/place/15\">Открыть карту отдельно</a></p>\n```\n\n## Рецепт: видео с сервиса\n```html\n<iframe src=\"https://www.youtube-nocookie.com/embed/VIDEO_ID\"\n        title=\"Видео: как заварить зелёный чай\"\n        width=\"560\" height=\"315\" loading=\"lazy\"\n        allow=\"fullscreen; picture-in-picture\"></iframe>\n```\nОбратите внимание на адрес: это страница `/embed/`, а не обычная страница просмотра, которую встроить нельзя. Домен `youtube-nocookie.com` откладывает часть слежения до запуска ролика.\n\n## object и embed\nДва старых элемента для встраивания файлов. Сейчас они нужны редко, в основном для PDF:\n```html\n<object data=\"menu.pdf\" type=\"application/pdf\" width=\"600\" height=\"800\">\n  <p>Просмотр PDF недоступен. <a href=\"menu.pdf\">Скачать меню</a></p>\n</object>\n```\n- `<object>` умеет показывать **запасное содержимое**, если файл открыть не удалось;\n- `<embed>` — пустой элемент без запасного варианта: `<embed src=\"menu.pdf\" type=\"application/pdf\">`.\n\nНа многих телефонах PDF внутри страницы не показывается, поэтому ссылка для скачивания обязательна. А раньше через эти элементы встраивали Flash — технологию, которой больше нет.\n\n## Когда iframe не нужен\n- Чтобы повторить шапку на всех страницах: это делают на сервере или инструментами сборки.\n- Чтобы показать картинку, видео- или аудиофайл: для них есть свои элементы.\n- Чтобы вставить большой чужой текст: лучше процитировать и дать ссылку.\n\nКаждая рамка — это ещё одна полная страница: она расходует память и замедляет сайт.\n\n## Типичные ошибки\n- Нет `title`.\n- Адрес обычной страницы вместо адреса для встраивания.\n- `<iframe ... />` без закрывающего тега: остаток страницы исчезает внутри рамки.\n- `sandbox` со всеми разрешениями сразу: толку от него нет.\n- Запятые в `allow` или `sandbox`: в первом нужны точки с запятой, во втором пробелы.",
  "tasks": [
   {
    "q": "Встройте на страницу карту.\n\nЧто должно быть на странице:\n- <iframe> с адресом https://maps.example/embed?id=15;\n- title с текстом «Карта проезда»;\n- ширина 600, высота 400.",
    "lang": "html",
    "starter": "",
    "solution": "<iframe src=\"https://maps.example/embed?id=15\" title=\"Карта проезда\" width=\"600\" height=\"400\"></iframe>",
    "method": "title объясняет экранному диктору, что находится в рамке. Закрывающий тег </iframe> обязателен, даже если внутри пусто.",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'https://maps.example/embed?id=15'",
      "label": "Адрес рамки верный"
     },
     {
      "check": "doc.querySelector('iframe')?.title === 'Карта проезда'",
      "label": "title — «Карта проезда»"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('width') === '600' && doc.querySelector('iframe').getAttribute('height') === '400'",
      "label": "Размер 600 на 400"
     }
    ]
   },
   {
    "q": "В стартовом коде рамка закрыта косой чертой, и остальная страница пропала внутри неё. Исправьте.\n\nЧто должно быть на странице:\n- <iframe> с адресом map.html и непустым title;\n- после него видимый абзац «Ждём вас каждый день!».",
    "lang": "html",
    "starter": "<iframe src=\"map.html\"/>\n<p>Ждём вас каждый день!</p>",
    "solution": "<iframe src=\"map.html\" title=\"Карта проезда\"></iframe>\n<p>Ждём вас каждый день!</p>",
    "method": "<iframe> не пустой элемент, косую черту браузер не замечает. Без </iframe> весь дальнейший код считается текстом внутри рамки.",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'map.html'",
      "label": "Рамка с адресом map.html"
     },
     {
      "check": "doc.querySelector('iframe')?.title.trim().length > 0",
      "label": "У рамки непустой title"
     },
     {
      "check": "doc.querySelector('iframe ~ p')?.textContent.trim() === 'Ждём вас каждый день!'",
      "label": "Абзац стоит после рамки"
     }
    ]
   },
   {
    "q": "Встройте чужой виджет погоды так, чтобы он мог только запускать скрипты.\n\nЧто должно быть на странице:\n- <iframe> с адресом https://weather.example/widget и непустым title;\n- включена песочница;\n- разрешены только скрипты, других разрешений нет.",
    "lang": "html",
    "starter": "",
    "solution": "<iframe src=\"https://weather.example/widget\" title=\"Прогноз погоды\" sandbox=\"allow-scripts\"></iframe>",
    "method": "sandbox запрещает всё, а слово allow-scripts возвращает одну возможность. Давайте только то, без чего виджет не работает.",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'https://weather.example/widget' && doc.querySelector('iframe').title.trim() !== ''",
      "label": "Адрес и title на месте"
     },
     {
      "check": "doc.querySelector('iframe')?.hasAttribute('sandbox') === true",
      "label": "Песочница включена"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('sandbox')?.trim() === 'allow-scripts'",
      "label": "Разрешены только скрипты"
     }
    ]
   },
   {
    "q": "Настройте рамку с видеоплеером, которая стоит внизу длинной страницы.\n\nЧто должно быть на странице:\n- <iframe> с адресом https://video.example/embed/42 и непустым title;\n- ленивая загрузка;\n- в allow разрешены fullscreen и picture-in-picture (через точку с запятой).",
    "lang": "html",
    "starter": "",
    "solution": "<iframe src=\"https://video.example/embed/42\" title=\"Видео: как заварить чай\" width=\"640\" height=\"360\" loading=\"lazy\" allow=\"fullscreen; picture-in-picture\"></iframe>",
    "method": "loading=\"lazy\" не загружает плеер, пока до него не докрутят. allow открывает возможности браузера, значения разделяют точкой с запятой.",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'https://video.example/embed/42' && doc.querySelector('iframe').title.trim() !== ''",
      "label": "Адрес и title на месте"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('loading') === 'lazy'",
      "label": "Ленивая загрузка"
     },
     {
      "check": "['fullscreen', 'picture-in-picture'].every(v => (doc.querySelector('iframe')?.getAttribute('allow') || '').split(';').map(s => s.trim()).includes(v))",
      "label": "Разрешены fullscreen и picture-in-picture"
     }
    ]
   },
   {
    "q": "Сделайте просмотр описаний: ссылки открывают страницы внутри рамки.\n\nЧто должно быть на странице:\n- рамка с именем viewer, начальным адресом tea.html и непустым title;\n- ссылка «Чай» на tea.html и ссылка «Кофе» на coffee.html;\n- обе ссылки открываются в этой рамке.",
    "lang": "html",
    "starter": "",
    "solution": "<p><a href=\"tea.html\" target=\"viewer\">Чай</a> <a href=\"coffee.html\" target=\"viewer\">Кофе</a></p>\n<iframe name=\"viewer\" src=\"tea.html\" title=\"Описание напитка\" width=\"500\" height=\"300\"></iframe>",
    "method": "target ссылки должен совпасть с name рамки. Если рамки с таким именем нет, браузер откроет новую вкладку.",
    "tests": [
     {
      "check": "doc.querySelector('iframe[name=\"viewer\"]')?.getAttribute('src') === 'tea.html' && doc.querySelector('iframe').title.trim() !== ''",
      "label": "Рамка с именем viewer, адресом и title"
     },
     {
      "check": "[...doc.querySelectorAll('a')].some(a => a.textContent.trim() === 'Чай' && a.getAttribute('href') === 'tea.html' && a.target === 'viewer')",
      "label": "Ссылка «Чай» открывается в рамке"
     },
     {
      "check": "[...doc.querySelectorAll('a')].some(a => a.textContent.trim() === 'Кофе' && a.getAttribute('href') === 'coffee.html' && a.target === 'viewer')",
      "label": "Ссылка «Кофе» открывается в рамке"
     }
    ]
   },
   {
    "q": "Покажите в безопасной рамке готовую разметку без отдельного файла.\n\nЧто должно быть на странице:\n- <iframe> с пустой (самой строгой) песочницей и непустым title;\n- в атрибуте srcdoc разметка: абзац <p> с текстом «Привет из рамки!»;\n- атрибута src нет.",
    "lang": "html",
    "starter": "",
    "solution": "<iframe srcdoc=\"<p>Привет из рамки!</p>\" title=\"Предпросмотр\" sandbox></iframe>",
    "method": "srcdoc хранит разметку маленькой страницы прямо в атрибуте. Пустой sandbox запрещает скрипты и формы, поэтому так безопасно показывать чужой код.",
    "tests": [
     {
      "check": "/^\\s*<p>\\s*Привет из рамки!\\s*<\\/p>\\s*$/.test(doc.querySelector('iframe')?.getAttribute('srcdoc') || '')",
      "label": "В srcdoc абзац с нужным текстом"
     },
     {
      "check": "doc.querySelector('iframe')?.getAttribute('sandbox') === ''",
      "label": "Песочница включена и пуста"
     },
     {
      "check": "doc.querySelector('iframe')?.title.trim().length > 0 && !doc.querySelector('iframe').hasAttribute('src')",
      "label": "Есть title, нет src"
     }
    ]
   },
   {
    "q": "Покажите PDF-меню с запасным вариантом для телефонов.\n\nЧто должно быть на странице:\n- элемент <object> с файлом menu.pdf и типом application/pdf;\n- ширина 600, высота 800;\n- внутри него ссылка на menu.pdf с непустым текстом.",
    "lang": "html",
    "starter": "",
    "solution": "<object data=\"menu.pdf\" type=\"application/pdf\" width=\"600\" height=\"800\">\n  <p>Просмотр недоступен. <a href=\"menu.pdf\">Скачать меню (PDF)</a></p>\n</object>",
    "method": "Адрес файла у <object> пишут в data, а не в src. Содержимое между тегами видно, только если PDF показать не удалось.",
    "tests": [
     {
      "check": "doc.querySelector('object')?.getAttribute('data') === 'menu.pdf' && doc.querySelector('object').type === 'application/pdf'",
      "label": "Файл и тип указаны"
     },
     {
      "check": "doc.querySelector('object')?.getAttribute('width') === '600' && doc.querySelector('object').getAttribute('height') === '800'",
      "label": "Размер 600 на 800"
     },
     {
      "check": "doc.querySelector('object a[href=\"menu.pdf\"]')?.textContent.trim().length > 0",
      "label": "Внутри есть запасная ссылка"
     }
    ]
   },
   {
    "q": "Исправьте разделители в настройках рамки: из-за них разрешения не действуют.\n\nЧто должно быть на странице:\n- <iframe> с прежним адресом и title;\n- sandbox с двумя разрешениями: allow-scripts и allow-forms;\n- allow с двумя возможностями: camera и microphone.",
    "lang": "html",
    "starter": "<iframe src=\"https://call.example/room\" title=\"Видеозвонок\" sandbox=\"allow-scripts, allow-forms\" allow=\"camera microphone\"></iframe>",
    "solution": "<iframe src=\"https://call.example/room\" title=\"Видеозвонок\" sandbox=\"allow-scripts allow-forms\" allow=\"camera; microphone\"></iframe>",
    "method": "В sandbox слова разделяют пробелом, как классы. В allow — точкой с запятой. С запятой разрешение превратилось бы в неизвестное слово «allow-scripts,».",
    "tests": [
     {
      "check": "doc.querySelector('iframe')?.getAttribute('src') === 'https://call.example/room' && doc.querySelector('iframe').title === 'Видеозвонок'",
      "label": "Адрес и title сохранены"
     },
     {
      "check": "(doc.querySelector('iframe')?.getAttribute('sandbox') || '').trim().split(/\\s+/).sort().join() === 'allow-forms,allow-scripts'",
      "label": "sandbox: два разрешения через пробел"
     },
     {
      "check": "(doc.querySelector('iframe')?.getAttribute('allow') || '').split(';').map(s => s.trim()).filter(Boolean).sort().join() === 'camera,microphone'",
      "label": "allow: camera и microphone через точку с запятой"
     }
    ]
   },
   {
    "q": "Замените три неоднозначных описания рамок понятными и добавьте ленивую загрузку.\n\nЧто должно быть на странице:\n- две рамки с прежними адресами;\n- у карты в title есть слово «Карта», у видео — слово «Видео» и ещё хотя бы одно слово о содержании;\n- у обеих рамок loading со значением lazy.",
    "lang": "html",
    "starter": "<iframe src=\"https://maps.example/embed?id=15\" title=\"iframe\" width=\"600\" height=\"400\"></iframe>\n<iframe src=\"https://video.example/embed/42\" width=\"640\" height=\"360\"></iframe>",
    "solution": "<iframe src=\"https://maps.example/embed?id=15\" title=\"Карта: лавка на улице Навои\" width=\"600\" height=\"400\" loading=\"lazy\"></iframe>\n<iframe src=\"https://video.example/embed/42\" title=\"Видео: как заварить зелёный чай\" width=\"640\" height=\"360\" loading=\"lazy\"></iframe>",
    "method": "Хороший title отвечает на вопрос «что внутри?», чтобы человек мог решить, заходить ли в рамку. Слово iframe ничего не объясняет.",
    "tests": [
     {
      "check": "[...doc.querySelectorAll('iframe')].map(f => f.getAttribute('src')).join() === 'https://maps.example/embed?id=15,https://video.example/embed/42'",
      "label": "Адреса не изменились"
     },
     {
      "check": "/карта/i.test(doc.querySelectorAll('iframe')[0]?.title || '') && /видео\\S*\\s+\\S+/i.test(doc.querySelectorAll('iframe')[1]?.title || '')",
      "label": "Описания понятные"
     },
     {
      "check": "doc.querySelectorAll('iframe[loading=\"lazy\"]').length === 2",
      "label": "Обе рамки ленивые"
     }
    ]
   },
   {
    "q": "Сверстайте раздел «Как нас найти», который полезен, даже если карта не загрузилась.\n\nЧто должно быть на странице:\n- заголовок <h2> «Как нас найти»;\n- абзац с адресом обычным текстом;\n- рамка с картой: src, непустой title, width, height и ленивая загрузка;\n- после рамки ссылка с непустым текстом, открывающая карту отдельно (адрес начинается с https://).",
    "lang": "html",
    "starter": "",
    "solution": "<h2>Как нас найти</h2>\n<p>Ташкент, улица Навои, дом 10</p>\n<iframe src=\"https://maps.example/embed?id=15\" title=\"Карта: лавка на улице Навои\" width=\"600\" height=\"400\" loading=\"lazy\"></iframe>\n<p><a href=\"https://maps.example/place/15\">Открыть карту отдельно</a></p>",
    "method": "Адрес текстом можно скопировать и прочитать диктором, а ссылка откроет карту в приложении. Рамка — удобное дополнение, а не единственный источник.",
    "tests": [
     {
      "check": "doc.querySelector('h2')?.textContent.trim() === 'Как нас найти' && doc.querySelector('h2 ~ p')?.textContent.trim().length > 0",
      "label": "Заголовок и адрес текстом"
     },
     {
      "check": "['src', 'width', 'height'].every(a => doc.querySelector('iframe')?.hasAttribute(a)) && doc.querySelector('iframe').title.trim() !== '' && doc.querySelector('iframe').getAttribute('loading') === 'lazy'",
      "label": "Рамка со всеми атрибутами"
     },
     {
      "check": "doc.querySelector('iframe ~ p a[href^=\"https://\"], iframe ~ a[href^=\"https://\"]')?.textContent.trim().length > 0",
      "label": "После рамки есть ссылка https"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Что показывает <iframe>?",
    "o": [
     "Картинку с рамкой",
     "Отдельный документ внутри страницы",
     "Копию текущей страницы",
     "Только видео"
    ],
    "a": 1,
    "e": "У документа в рамке свои стили, скрипты и адрес."
   },
   {
    "q": "Зачем рамке title?",
    "o": [
     "Чтобы рамка загрузилась быстрее",
     "Чтобы показать заголовок над рамкой",
     "Чтобы экранный диктор сообщил, что внутри",
     "Чтобы разрешить полный экран"
    ],
    "a": 2,
    "e": "На экране title почти не заметен, но для диктора это единственное описание рамки."
   },
   {
    "q": "Чужой сайт не открывается в рамке. Самая вероятная причина?",
    "o": [
     "У рамки слишком маленькая ширина",
     "Не указан name",
     "Нужен атрибут controls",
     "Сайт запретил встраивание"
    ],
    "a": 3,
    "e": "Сервер запрещает показ в рамках специальным заголовком, чтобы защититься от подмены."
   },
   {
    "q": "Что разрешает пустой атрибут sandbox?",
    "o": [
     "Всё",
     "Почти ничего: это самый строгий режим",
     "Только скрипты",
     "Только формы"
    ],
    "a": 1,
    "e": "Каждое слово в значении добавляет одно разрешение, а пустое значение не даёт ни одного."
   },
   {
    "q": "Как разделяют разрешения в sandbox?",
    "o": [
     "Запятой",
     "Точкой с запятой",
     "Пробелом",
     "Косой чертой"
    ],
    "a": 2,
    "e": "Точка с запятой нужна в атрибуте allow, а не в sandbox."
   },
   {
    "q": "Что покажет рамка, если указаны и src, и srcdoc?",
    "o": [
     "Страницу из src",
     "Обе страницы по очереди",
     "Содержимое srcdoc",
     "Ничего"
    ],
    "a": 2,
    "e": "srcdoc важнее. src работает запасным в браузерах без поддержки srcdoc."
   },
   {
    "q": "Как открыть ссылку внутри рамки?",
    "o": [
     "id ссылки должен совпадать с id рамки",
     "target ссылки должен совпадать с name рамки",
     "Поместить ссылку внутрь <iframe>",
     "Указать rel=\"iframe\""
    ],
    "a": 1,
    "e": "Имя рамки работает как имя вкладки для target."
   },
   {
    "q": "Почему обычный адрес страницы YouTube нельзя встроить?",
    "o": [
     "Видео в рамках запрещены",
     "Нужен платный аккаунт",
     "Встраивать разрешено только специальную страницу /embed/",
     "Рамки не умеют проигрывать видео"
    ],
    "a": 2,
    "e": "Адрес для встраивания дают в меню «Поделиться»."
   },
   {
    "q": "Чем <object> удобнее <embed> для PDF?",
    "o": [
     "Загружает файл быстрее",
     "Не требует указывать файл",
     "Работает только на телефоне",
     "Может показать запасное содержимое"
    ],
    "a": 3,
    "e": "Между тегами <object> можно оставить ссылку для скачивания, а <embed> — пустой элемент."
   },
   {
    "q": "Зачем рядом с картой писать адрес текстом?",
    "o": [
     "Иначе карта покажет другое место",
     "Карта может не загрузиться, и с диктором ею трудно пользоваться",
     "Этого требует атрибут loading",
     "Чтобы рамка стала шире"
    ],
    "a": 1,
    "e": "Важные сведения не должны зависеть от чужого сервиса."
   }
  ]
 },
 {
  "id": "html-3-5",
  "body": "## Растр и вектор\nФотография — это **растр**: сетка из цветных точек. Увеличьте её, и станут видны квадратики. Логотип, стрелку или схему удобнее хранить как **вектор**: описание фигур — «круг с центром тут, радиус такой-то». Браузер рисует фигуры заново при любом размере, поэтому они всегда чёткие.\n\n**SVG** (Scalable Vector Graphics) — векторный формат для веба. Самое интересное: SVG — это тоже разметка с тегами, и его можно писать прямо в HTML.\n\n## Два способа вставить SVG\n### Как картинку\n```html\n<img src=\"logo.svg\" width=\"120\" height=\"40\" alt=\"Чайная лавка\">\n```\nПросто и удобно: файл кэшируется, `alt` описывает содержимое. Но изменить цвет такой картинки стилями страницы нельзя.\n\n### Прямо в разметке\n```html\n<svg width=\"100\" height=\"100\" viewBox=\"0 0 100 100\">\n  <circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"green\"/>\n</svg>\n```\nТакой SVG становится частью страницы: его фигуры можно красить стилями и оживлять скриптами. Обычно так вставляют иконки.\n\n> Внутри SVG действуют строгие правила: пустой элемент закрывают косой чертой — <circle ... />. Здесь она действительно работает, в отличие от обычных тегов HTML.\n\n## Координаты и viewBox\nТочка отсчёта — **левый верхний угол**. Ось `x` идёт вправо, ось `y` — **вниз**, а не вверх, как в школьной математике.\n\n- `width` и `height` — размер рисунка **на странице**;\n- `viewBox=\"0 0 100 100\"` — внутреннее поле, в котором мы рисуем: начало по `x`, начало по `y`, ширина, высота.\n\nПредставьте лист бумаги 100 на 100 клеток. `viewBox` — это лист, а `width` и `height` — размер рамки, в которую его вставили. Лист растянется по рамке:\n```html\n<svg width=\"50\" height=\"50\" viewBox=\"0 0 100 100\">...</svg>\n<svg width=\"400\" height=\"400\" viewBox=\"0 0 100 100\">...</svg>\n```\nРисунок внутри один и тот же, а размер на экране разный. Пишите `viewBox` всегда: без него рисунок не масштабируется, а обрезается.\n\n## Фигуры\n### Прямоугольник rect\n```html\n<rect x=\"10\" y=\"20\" width=\"80\" height=\"40\" rx=\"8\" fill=\"gold\"/>\n```\n`x` и `y` — левый верхний угол, `rx` — скругление углов.\n\n### Круг circle и эллипс ellipse\n```html\n<circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"tomato\"/>\n<ellipse cx=\"50\" cy=\"50\" rx=\"45\" ry=\"20\" fill=\"skyblue\"/>\n```\n`cx` и `cy` — центр, `r` — радиус, у эллипса два радиуса.\n\n### Линия line\n```html\n<line x1=\"10\" y1=\"10\" x2=\"90\" y2=\"90\" stroke=\"black\" stroke-width=\"4\"/>\n```\nНачало и конец. У линии нет площади, поэтому без `stroke` её не видно.\n\n### Ломаная polyline и многоугольник polygon\n```html\n<polyline points=\"10,80 40,30 60,60 90,10\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n<polygon points=\"50,10 90,90 10,90\" fill=\"orange\"/>\n```\nВ `points` перечислены точки `x,y`. `<polygon>` сам соединяет последнюю точку с первой, `<polyline>` — нет.\n\n## Цвет: fill и stroke\n- `fill` — заливка. По умолчанию **чёрная**. `fill=\"none\"` — без заливки;\n- `stroke` — контур, по умолчанию его нет;\n- `stroke-width` — толщина контура;\n- `opacity` — прозрачность от 0 до 1;\n- `stroke-linecap=\"round\"` — скруглённые концы линий.\n\nОсобое значение `currentColor` берёт цвет окружающего текста. Иконка с `fill=\"currentColor\"` сама перекрасится вместе с надписью на кнопке.\n\nФигуры рисуются по порядку: **следующая ложится поверх предыдущей**. Поэтому фон пишут первым.\n\n## path: любая линия\n`<path>` рисует фигуры любой сложности. Атрибут `d` — список команд для воображаемого карандаша:\n- `M x y` — поставить карандаш в точку (move);\n- `L x y` — провести прямую (line);\n- `H x` и `V y` — горизонталь и вертикаль;\n- `Q` и `C` — плавные кривые;\n- `A` — дуга;\n- `Z` — замкнуть фигуру.\n```html\n<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\">\n  <path d=\"M4 12 L10 18 L20 6\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>\n```\nЭто галочка: начали в (4, 12), провели линию вниз до (10, 18), потом вверх до (20, 6). Заглавные буквы — координаты от угла, строчные (`l`, `h`) — от текущей точки.\n\nСложные кривые руками не пишут: рисуют в редакторе (Inkscape, Figma) и сохраняют как SVG. Ваша задача — понимать, что внутри.\n\n## Текст и группы\n```html\n<svg width=\"200\" height=\"60\" viewBox=\"0 0 200 60\">\n  <rect width=\"200\" height=\"60\" fill=\"darkgreen\"/>\n  <text x=\"100\" y=\"38\" text-anchor=\"middle\" font-size=\"24\" fill=\"white\">Скидка</text>\n</svg>\n```\n`y` у текста — нижняя линия букв, `text-anchor=\"middle\"` ставит середину строки в точку `x`.\n\n`<g>` — группа. Общие атрибуты можно написать один раз, а `transform` сдвинет или повернёт всю группу:\n```html\n<g fill=\"none\" stroke=\"black\" stroke-width=\"2\" transform=\"translate(20 10)\">\n  <circle cx=\"20\" cy=\"20\" r=\"15\"/>\n  <line x1=\"20\" y1=\"35\" x2=\"20\" y2=\"70\"/>\n</g>\n```\n\n## Повторяем фигуры: defs, symbol и use\n`<symbol>` описывает рисунок, но не показывает его, а `<use>` вставляет копию по `id`:\n```html\n<svg width=\"0\" height=\"0\" aria-hidden=\"true\">\n  <symbol id=\"icon-star\" viewBox=\"0 0 24 24\">\n    <polygon points=\"12,2 15,9 22,9 16,14 18,21 12,17 6,21 8,14 2,9 9,9\"/>\n  </symbol>\n</svg>\n\n<svg width=\"24\" height=\"24\" aria-hidden=\"true\"><use href=\"#icon-star\"/></svg>\n<svg width=\"48\" height=\"48\" aria-hidden=\"true\"><use href=\"#icon-star\"/></svg>\n```\nЗвезда описана один раз, а показана дважды, в разных размерах. Так устроены наборы иконок. Рядом часто встречается `<defs>` — «склад» для заготовок: градиентов, узоров, фигур.\n\n## Доступность SVG\nЕсли рисунок несёт **смысл**, дайте ему роль и имя:\n```html\n<svg role=\"img\" aria-label=\"Продажи растут\" width=\"100\" height=\"60\" viewBox=\"0 0 100 60\">\n  <polyline points=\"5,55 40,35 60,40 95,5\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>\n```\n`role=\"img\"` говорит диктору: «это одна картинка», `aria-label` работает как `alt`. Внутри SVG можно также написать `<title>` — первым элементом; он станет всплывающей подсказкой.\n\nЕсли рисунок **украшает** и рядом есть текст, спрячьте его от диктора:\n```html\n<p><svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\"><circle cx=\"8\" cy=\"8\" r=\"6\"/></svg> В наличии</p>\n```\n\n## Карты изображений: map и area\nИногда на **одной** картинке нужно несколько ссылок: план этажа, карта города. Элемент `<map>` описывает зоны, а `usemap` связывает с ним картинку:\n```html\n<img src=\"floor.png\" width=\"400\" height=\"300\" alt=\"План этажа\" usemap=\"#floor\">\n<map name=\"floor\">\n  <area shape=\"rect\" coords=\"0,0,200,150\" href=\"cafe.html\" alt=\"Кафе\">\n  <area shape=\"circle\" coords=\"300,75,50\" href=\"shop.html\" alt=\"Магазин\">\n  <area shape=\"poly\" coords=\"0,300,200,300,100,180\" href=\"hall.html\" alt=\"Зал\">\n</map>\n```\n- `rect` — левый верхний и правый нижний углы;\n- `circle` — центр и радиус;\n- `poly` — список точек;\n- `alt` обязателен: это текст ссылки.\n\nМинус: координаты заданы в пикселях картинки и **не меняются** вместе с ней. На телефоне зоны съедут. Поэтому сегодня вместо карты изображений обычно берут SVG, где фигуры завёрнуты в ссылки `<a>`.\n\n## А canvas?\n`<canvas>` — ещё один элемент для графики: пустой холст, на котором рисует JavaScript. Без скрипта он ничего не покажет, поэтому мы встретимся с ним в курсе JavaScript.\n\n## Типичные ошибки\n- Нет `viewBox`: рисунок обрезан.\n- Линия или ломаная без `stroke`.\n- Забыли `fill=\"none\"` у ломаной: появилась чёрная заливка.\n- Фон нарисован последним и закрыл всё.\n- Смысловая иконка без `aria-label`.",
  "tasks": [
   {
    "q": "Нарисуйте зелёный круг.\n\nЧто должно быть на странице:\n- <svg> шириной и высотой 100, с viewBox, равным 0 0 100 100;\n- внутри <circle> с центром в точке (50, 50) и радиусом 40;\n- заливка круга — green.",
    "lang": "html",
    "starter": "",
    "solution": "<svg width=\"100\" height=\"100\" viewBox=\"0 0 100 100\">\n  <circle cx=\"50\" cy=\"50\" r=\"40\" fill=\"green\"/>\n</svg>",
    "method": "cx и cy задают центр, r — радиус. Круг радиусом 40 помещается в поле 100 на 100 с запасом по 10 с каждой стороны.",
    "tests": [
     {
      "check": "doc.querySelector('svg')?.getAttribute('width') === '100' && doc.querySelector('svg').getAttribute('height') === '100' && doc.querySelector('svg').getAttribute('viewBox') === '0 0 100 100'",
      "label": "SVG с размерами и viewBox"
     },
     {
      "check": "['cx:50', 'cy:50', 'r:40'].every(p => doc.querySelector('svg circle')?.getAttribute(p.split(':')[0]) === p.split(':')[1])",
      "label": "Круг с центром (50, 50) и радиусом 40"
     },
     {
      "check": "doc.querySelector('circle')?.getAttribute('fill') === 'green'",
      "label": "Заливка green"
     }
    ]
   },
   {
    "q": "Нарисуйте треугольник с контуром.\n\nЧто должно быть на странице:\n- <svg> с любым viewBox;\n- <polygon> ровно из трёх точек;\n- заливка orange, контур black толщиной 2.",
    "lang": "html",
    "starter": "",
    "solution": "<svg width=\"100\" height=\"100\" viewBox=\"0 0 100 100\">\n  <polygon points=\"50,10 90,90 10,90\" fill=\"orange\" stroke=\"black\" stroke-width=\"2\"/>\n</svg>",
    "method": "В points перечислены вершины. Последнюю точку с первой многоугольник соединяет сам, поэтому точек три, а не четыре.",
    "tests": [
     {
      "check": "doc.querySelector('svg[viewBox] polygon') !== null",
      "label": "Есть svg с viewBox и polygon внутри"
     },
     {
      "check": "doc.querySelector('polygon')?.points.numberOfItems === 3",
      "label": "Ровно три вершины"
     },
     {
      "check": "doc.querySelector('polygon')?.getAttribute('fill') === 'orange' && doc.querySelector('polygon').getAttribute('stroke') === 'black' && doc.querySelector('polygon').getAttribute('stroke-width') === '2'",
      "label": "Заливка и контур"
     }
    ]
   },
   {
    "q": "График из стартового кода выглядит как чёрное пятно. Сделайте из него линию.\n\nЧто должно быть на странице:\n- <polyline> с прежними точками;\n- заливки нет;\n- контур green толщиной 3.",
    "lang": "html",
    "starter": "<svg width=\"200\" height=\"100\" viewBox=\"0 0 200 100\">\n  <polyline points=\"10,90 60,40 110,60 190,10\"/>\n</svg>",
    "solution": "<svg width=\"200\" height=\"100\" viewBox=\"0 0 200 100\">\n  <polyline points=\"10,90 60,40 110,60 190,10\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>",
    "method": "По умолчанию фигуры залиты чёрным и не имеют контура. Для линии всё наоборот: fill=\"none\" и видимый stroke.",
    "tests": [
     {
      "check": "doc.querySelector('polyline')?.points.numberOfItems === 4 && doc.querySelector('polyline').points[3].x === 190",
      "label": "Точки не изменились"
     },
     {
      "check": "doc.querySelector('polyline')?.getAttribute('fill') === 'none'",
      "label": "Заливки нет"
     },
     {
      "check": "doc.querySelector('polyline')?.getAttribute('stroke') === 'green' && doc.querySelector('polyline').getAttribute('stroke-width') === '3'",
      "label": "Контур green толщиной 3"
     }
    ]
   },
   {
    "q": "Рисунок обрезан: видна только его часть. Добавьте внутреннее поле, чтобы круг поместился целиком.\n\nЧто должно быть на странице:\n- <svg> по-прежнему шириной 50 и высотой 50;\n- viewBox, равный 0 0 200 200;\n- круг с центром (100, 100) и радиусом 90 не изменён.",
    "lang": "html",
    "starter": "<svg width=\"50\" height=\"50\">\n  <circle cx=\"100\" cy=\"100\" r=\"90\" fill=\"tomato\"/>\n</svg>",
    "solution": "<svg width=\"50\" height=\"50\" viewBox=\"0 0 200 200\">\n  <circle cx=\"100\" cy=\"100\" r=\"90\" fill=\"tomato\"/>\n</svg>",
    "method": "viewBox описывает лист 200 на 200, а width и height — рамку 50 на 50. Браузер сожмёт весь лист до размера рамки.",
    "tests": [
     {
      "check": "doc.querySelector('svg')?.getAttribute('width') === '50' && doc.querySelector('svg').getAttribute('height') === '50'",
      "label": "Размер на странице 50 на 50"
     },
     {
      "check": "doc.querySelector('svg')?.getAttribute('viewBox')?.trim().split(/[\\s,]+/).join() === '0,0,200,200'",
      "label": "viewBox равен 0 0 200 200"
     },
     {
      "check": "doc.querySelector('circle')?.getAttribute('r') === '90' && doc.querySelector('circle').getAttribute('cx') === '100'",
      "label": "Круг не изменён"
     }
    ]
   },
   {
    "q": "Нарисуйте флажок «Скидка»: прямоугольник и текст поверх него.\n\nЧто должно быть на странице:\n- <svg> с viewBox, равным 0 0 200 60;\n- первым <rect> шириной 200 и высотой 60 с любой заливкой;\n- после него <text> «Скидка», выровненный по середине (text-anchor со значением middle, x равен 100).",
    "lang": "html",
    "starter": "",
    "solution": "<svg width=\"200\" height=\"60\" viewBox=\"0 0 200 60\">\n  <rect width=\"200\" height=\"60\" fill=\"darkgreen\"/>\n  <text x=\"100\" y=\"38\" text-anchor=\"middle\" font-size=\"24\" fill=\"white\">Скидка</text>\n</svg>",
    "method": "Фон рисуют первым: каждая следующая фигура ложится поверх предыдущей. text-anchor=\"middle\" ставит середину надписи в точку x.",
    "tests": [
     {
      "check": "doc.querySelector('svg')?.getAttribute('viewBox') === '0 0 200 60' && doc.querySelector('svg > rect')?.getAttribute('width') === '200' && doc.querySelector('rect').getAttribute('height') === '60' && doc.querySelector('rect').hasAttribute('fill')",
      "label": "Прямоугольник во всё поле с заливкой"
     },
     {
      "check": "doc.querySelector('rect ~ text')?.textContent.trim() === 'Скидка'",
      "label": "Текст «Скидка» стоит после прямоугольника"
     },
     {
      "check": "doc.querySelector('text')?.getAttribute('text-anchor') === 'middle' && doc.querySelector('text').getAttribute('x') === '100'",
      "label": "Текст выровнен по середине"
     }
    ]
   },
   {
    "q": "Нарисуйте галочку одной линией с помощью <path>.\n\nЧто должно быть на странице:\n- <svg> с viewBox, равным 0 0 24 24;\n- <path> без заливки, с контуром любого цвета;\n- линия начинается в точке (4, 12), идёт в (10, 18), затем в (20, 6).",
    "lang": "html",
    "starter": "",
    "solution": "<svg width=\"24\" height=\"24\" viewBox=\"0 0 24 24\">\n  <path d=\"M4 12 L10 18 L20 6\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>",
    "method": "M ставит карандаш в начальную точку, L проводит прямую до следующей. Z здесь не нужен: галочка — незамкнутая линия.",
    "tests": [
     {
      "check": "doc.querySelector('svg[viewBox=\"0 0 24 24\"] path') !== null",
      "label": "Есть path в поле 24 на 24"
     },
     {
      "check": "(doc.querySelector('path')?.getAttribute('d') || '').match(/-?\\d+(\\.\\d+)?/g)?.join() === '4,12,10,18,20,6' && /^\\s*M/.test(doc.querySelector('path').getAttribute('d')) && !/z/i.test(doc.querySelector('path').getAttribute('d'))",
      "label": "Линия проходит через точки 4,12 — 10,18 — 20,6"
     },
     {
      "check": "doc.querySelector('path')?.getAttribute('fill') === 'none' && doc.querySelector('path').hasAttribute('stroke')",
      "label": "Без заливки, с контуром"
     }
    ]
   },
   {
    "q": "Опишите иконку один раз и покажите её дважды.\n\nЧто должно быть на странице:\n- <symbol> с id, равным icon-dot, и viewBox; внутри него круг;\n- два отдельных <svg> разного размера, в каждом <use> со ссылкой #icon-dot.",
    "lang": "html",
    "starter": "",
    "solution": "<svg width=\"0\" height=\"0\" aria-hidden=\"true\">\n  <symbol id=\"icon-dot\" viewBox=\"0 0 10 10\">\n    <circle cx=\"5\" cy=\"5\" r=\"4\"/>\n  </symbol>\n</svg>\n<svg width=\"16\" height=\"16\" aria-hidden=\"true\"><use href=\"#icon-dot\"/></svg>\n<svg width=\"48\" height=\"48\" aria-hidden=\"true\"><use href=\"#icon-dot\"/></svg>",
    "method": "Содержимое <symbol> само не показывается. <use> вставляет его копию, а размер задаёт внешний <svg>. Изменив иконку в одном месте, вы измените все копии.",
    "tests": [
     {
      "check": "doc.querySelector('symbol#icon-dot[viewBox] circle') !== null",
      "label": "Есть symbol icon-dot с кругом"
     },
     {
      "check": "doc.querySelectorAll('svg > use[href=\"#icon-dot\"]').length === 2",
      "label": "Иконка использована дважды"
     },
     {
      "check": "new Set([...doc.querySelectorAll('use')].map(u => u.closest('svg').getAttribute('width'))).size === 2",
      "label": "Копии разного размера"
     }
    ]
   },
   {
    "q": "Сделайте доступными два рисунка: график со смыслом и декоративную точку.\n\nЧто должно быть на странице:\n- у первого <svg>: role, равная img, и aria-label «Продажи растут»;\n- у второго <svg>, который стоит рядом с текстом «В наличии»: aria-hidden, равный true;\n- фигуры не изменены.",
    "lang": "html",
    "starter": "<svg width=\"100\" height=\"60\" viewBox=\"0 0 100 60\">\n  <polyline points=\"5,55 40,35 95,5\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>\n<p><svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\"><circle cx=\"8\" cy=\"8\" r=\"6\"/></svg> В наличии</p>",
    "solution": "<svg role=\"img\" aria-label=\"Продажи растут\" width=\"100\" height=\"60\" viewBox=\"0 0 100 60\">\n  <polyline points=\"5,55 40,35 95,5\" fill=\"none\" stroke=\"green\" stroke-width=\"3\"/>\n</svg>\n<p><svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\"><circle cx=\"8\" cy=\"8\" r=\"6\"/></svg> В наличии</p>",
    "method": "График сообщает сведения, поэтому ему нужны роль и имя. Точка только украшает готовый текст, и диктор может её пропустить.",
    "tests": [
     {
      "check": "doc.querySelectorAll('svg')[0]?.getAttribute('role') === 'img' && doc.querySelectorAll('svg')[0].getAttribute('aria-label') === 'Продажи растут'",
      "label": "У графика роль и имя"
     },
     {
      "check": "doc.querySelector('p svg')?.getAttribute('aria-hidden') === 'true'",
      "label": "Точка скрыта от диктора"
     },
     {
      "check": "doc.querySelector('polyline') !== null && doc.querySelector('p svg circle') !== null && doc.querySelector('p').textContent.trim() === 'В наличии' && doc.querySelector('[aria-label], [aria-hidden]') !== null",
      "label": "Фигуры и текст на месте"
     }
    ]
   },
   {
    "q": "Сделайте план этажа с двумя кликабельными зонами.\n\nЧто должно быть на странице:\n- <img> с файлом floor.png, непустым alt и связью с картой floor;\n- <map> с именем floor;\n- прямоугольная зона от (0, 0) до (200, 150) со ссылкой cafe.html и alt «Кафе»;\n- круглая зона с центром (300, 75) и радиусом 50, ссылкой shop.html и alt «Магазин».",
    "lang": "html",
    "starter": "",
    "solution": "<img src=\"floor.png\" width=\"400\" height=\"300\" alt=\"План этажа\" usemap=\"#floor\">\n<map name=\"floor\">\n  <area shape=\"rect\" coords=\"0,0,200,150\" href=\"cafe.html\" alt=\"Кафе\">\n  <area shape=\"circle\" coords=\"300,75,50\" href=\"shop.html\" alt=\"Магазин\">\n</map>",
    "method": "В usemap пишут имя карты с решёткой, а в name у <map> — без неё. Для прямоугольника нужны два угла, для круга — центр и радиус.",
    "tests": [
     {
      "check": "doc.querySelector('img')?.getAttribute('usemap') === '#floor' && doc.querySelector('img').alt.trim() !== '' && doc.querySelector('map')?.name === 'floor'",
      "label": "Картинка связана с картой"
     },
     {
      "check": "((a) => a?.shape === 'rect' && a.coords.replace(/\\s/g, '') === '0,0,200,150' && a.getAttribute('href') === 'cafe.html')(doc.querySelector('map area[alt=\"Кафе\"]'))",
      "label": "Зона «Кафе»"
     },
     {
      "check": "((a) => a?.shape === 'circle' && a.coords.replace(/\\s/g, '') === '300,75,50' && a.getAttribute('href') === 'shop.html')(doc.querySelector('map area[alt=\"Магазин\"]'))",
      "label": "Зона «Магазин»"
     }
    ]
   },
   {
    "q": "Нарисуйте светофор.\n\nЧто должно быть на странице:\n- <svg> с role, равной img, непустым aria-label и viewBox;\n- первым — прямоугольник <rect> со скруглением rx (корпус);\n- затем группа <g> ровно с тремя кругами: red, gold и green (в этом порядке, сверху вниз).",
    "lang": "html",
    "starter": "",
    "solution": "<svg role=\"img\" aria-label=\"Светофор\" width=\"100\" height=\"220\" viewBox=\"0 0 100 220\">\n  <rect x=\"10\" y=\"5\" width=\"80\" height=\"210\" rx=\"12\" fill=\"dimgray\"/>\n  <g stroke=\"black\" stroke-width=\"2\">\n    <circle cx=\"50\" cy=\"45\" r=\"28\" fill=\"red\"/>\n    <circle cx=\"50\" cy=\"110\" r=\"28\" fill=\"gold\"/>\n    <circle cx=\"50\" cy=\"175\" r=\"28\" fill=\"green\"/>\n  </g>\n</svg>",
    "method": "Корпус стоит первым, иначе он закрыл бы огни. Общий контур записан один раз на группе. Чем больше cy, тем ниже круг: ось y направлена вниз.",
    "tests": [
     {
      "check": "doc.querySelector('svg[role=\"img\"][viewBox]')?.getAttribute('aria-label')?.trim().length > 0",
      "label": "SVG с ролью, именем и viewBox"
     },
     {
      "check": "doc.querySelector('svg > rect[rx] ~ g') !== null",
      "label": "Корпус со скруглением стоит до группы"
     },
     {
      "check": "[...doc.querySelectorAll('g > circle')].map(c => c.getAttribute('fill')).join() === 'red,gold,green' && [...doc.querySelectorAll('g > circle')].map(c => +c.getAttribute('cy')).every((y, i, a) => i === 0 || y > a[i - 1])",
      "label": "Три круга в нужном порядке сверху вниз"
     }
    ]
   }
  ],
  "quiz": [
   {
    "q": "Почему SVG-логотип остаётся чётким при увеличении?",
    "o": [
     "Браузер заново рисует фигуры по их описанию",
     "В файле хранится очень много пикселей",
     "Браузер скачивает файл большего размера",
     "SVG нельзя увеличить"
    ],
    "a": 0,
    "e": "SVG — вектор: в нём записаны фигуры, а не точки."
   },
   {
    "q": "Куда направлена ось y в SVG?",
    "o": [
     "Вниз",
     "Вверх",
     "Вправо",
     "Влево"
    ],
    "a": 0,
    "e": "Точка отсчёта — левый верхний угол, чем больше y, тем ниже."
   },
   {
    "q": "Что описывает viewBox?",
    "o": [
     "Размер рисунка на странице",
     "Цвет фона",
     "Название рисунка",
     "Внутреннее поле, в координатах которого рисуют"
    ],
    "a": 3,
    "e": "Размер на странице задают width и height, а поле растягивается под них."
   },
   {
    "q": "<line x1=\"0\" y1=\"0\" x2=\"50\" y2=\"50\"/> не видна. Чего не хватает?",
    "o": [
     "fill",
     "viewBox",
     "stroke",
     "rx"
    ],
    "a": 2,
    "e": "У линии нет площади для заливки, виден только контур."
   },
   {
    "q": "Какая фигура окажется сверху?",
    "o": [
     "Та, что написана первой",
     "Та, что написана последней",
     "Самая большая",
     "Та, у которой есть id"
    ],
    "a": 1,
    "e": "SVG рисует по порядку, каждая следующая фигура ложится поверх."
   },
   {
    "q": "Что означает M в атрибуте d?",
    "o": [
     "Поставить карандаш в точку, не рисуя",
     "Провести прямую",
     "Замкнуть фигуру",
     "Задать толщину линии"
    ],
    "a": 0,
    "e": "Дальше рисуют команды L, H, V, C и другие."
   },
   {
    "q": "Для чего нужен <use>?",
    "o": [
     "Вставить копию ранее описанной фигуры",
     "Подключить шрифт",
     "Задать размер рисунка",
     "Сделать рисунок ссылкой"
    ],
    "a": 0,
    "e": "<symbol> хранит рисунок, <use href=\"#id\"> показывает его."
   },
   {
    "q": "Как описать смысловой SVG для экранного диктора?",
    "o": [
     "role=\"img\" и aria-label",
     "Атрибут alt у <svg>",
     "aria-hidden=\"true\"",
     "Комментарий внутри <svg>"
    ],
    "a": 0,
    "e": "alt есть у <img>, а у <svg> такого атрибута нет."
   },
   {
    "q": "Что делает fill=\"currentColor\"?",
    "o": [
     "Делает фигуру прозрачной",
     "Выбирает случайный цвет",
     "Повторяет цвет предыдущей фигуры",
     "Берёт цвет окружающего текста"
    ],
    "a": 3,
    "e": "Удобно для иконок: они меняют цвет вместе с текстом."
   },
   {
    "q": "Главный недостаток карты изображений <map>?",
    "o": [
     "Координаты зон не меняются вместе с размером картинки",
     "Можно сделать только одну зону",
     "Зоны не могут быть ссылками",
     "Она работает только с SVG"
    ],
    "a": 0,
    "e": "На узком экране картинка сожмётся, а зоны останутся на прежних местах."
   }
  ]
 }
]);
