# MindCards

Мінімалістичний застосунок для швидкого збереження відповідей з AI-чатів зі збереженою розміткою (HTML/Markdown), побудови **деревоподібного Canvas Graph**, ведення **To-Do списків усередині карточок** та відстеження прогресу виконання.

## Стек
- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** (`@tailwindcss/typography`)
- **@xyflow/react + dagre** — інтерактивний Canvas Graph із авто-розкладкою (на десктопі та на телефоні!)
- **DOMPurify + Turndown + react-markdown + remark-gfm** — збереження та безпечний рендер розмітки
- **Firebase (Auth Google + Firestore offline cache)** — синхронізація між усіма пристроями
- **Tauri v2** — десктопна оболонка (Windows / macOS / Linux)

## Що вже реалізовано
- **Десктоп:** верхня панель статистики (`виконано / всього / %`, перемикач *усе дерево / поточна гілка*), лівий сайдбар-дерево (згортається), центр із Canvas Graph, права панель деталей.
- **Телефон (адаптивна PWA):** перемикач `Список | Граф` — покрокова навігація з хлібними крихтами **або** повноцінний Canvas Graph на екрані смартфона.
- **Швидка вставка:** `Ctrl+V` (`Cmd+V`) прямо на сторінці або кнопка **«Вставити»** зберігає HTML/Markdown розмітку й автоматично фіксує дату й час.
- **Деталі карточки:** редагування заголовка й тексту, перегляд розмітки, внутрішній **To-Do чеклист**, посилання, завантаження зображень зі стисненням (для безкоштовного Firebase Spark), зміна батьківської гілки та видалення (із вибором: підняти дітей вище чи видалити всю гілку).
- **Локальний демо-режим:** якщо `.env` ще не заповнено, застосунок автоматично працює в `localStorage` із готовими прикладами карточок.

## Швидкий запуск
1. Встановіть Node.js (v20+), потім виконайте:
   ```bash
   npm install
   npm run dev
   ```
2. Відкрийте `http://localhost:5173`.

## Підключення Firebase (Google-вхід + синхронізація)
1. Створіть безкоштовний проєкт у [Firebase Console](https://console.firebase.google.com/) (план **Spark**).
2. Увімкніть **Authentication → Sign-in method → Google**.
3. Створіть **Firestore Database** і вставте правила з [`firestore.rules`](./firestore.rules).
4. Скопіюйте `.env.example` у `.env` і заповніть ключі `VITE_FIREBASE_*`.

### Вхід на main-cards.vercel.app

Перед публікацією перевірте обидва налаштування проєкту `main-cards`.

- У Firebase Authentication → Settings → Authorized domains має бути `main-cards.vercel.app`.
- У Google Cloud → Google Auth Platform → Clients відкрийте вебклієнт Firebase. До **Authorized redirect URIs** додайте `https://main-cards.vercel.app/__/auth/handler`. Збережіть також адресу `https://main-cards.firebaseapp.com/__/auth/handler` для локального входу.

На цьому домені Google відкривається в поточній вкладці. Vercel проксіює `/__/auth/` до Firebase, а сервіс-воркер пропускає ці запити. Для локальної розробки залиште `VITE_FIREBASE_AUTH_DOMAIN=main-cards.firebaseapp.com` у `.env`.

## Збірка десктопу (Tauri v2)
Після встановлення Rust та Tauri CLI (`npm i -D @tauri-apps/cli`):
```bash
npx tauri dev
npx tauri build
```


## Push-нагадування на Cloudflare Free

Біля задачі натисни дзвіночок, вибери дату й час. Дзвіночок у верхній панелі реєструє поточний пристрій. Firebase Authentication підтверджує особу, Cloudflare Worker зберігає нагадування в D1 та перевіряє чергу щохвилини. Потрібні Cloudflare Workers Free і D1 Free. Планувальник Firebase Functions не потрібен.

### Поточне розгортання

Worker доступний за адресою https://mindcards-push.mindcards-push-worker.workers.dev. D1 і секрет VAPID налаштовано. Production-сайт підключено до Worker. Для активації на пристрої натисни дзвіночок у верхній панелі та дозволь сповіщення.

### Повторне налаштування в іншому обліковому записі

1. Створи безкоштовний обліковий запис Cloudflare. У каталозі проєкту виконай

   ```bash
   cd push-worker
   npm ci
   npx wrangler login
   npx wrangler d1 create mindcards-push
   ```

2. Скопіюй database_id з результату в wrangler.jsonc замість REPLACE_WITH_D1_DATABASE_ID. У цьому ж файлі заміни VAPID_SUBJECT на mailto: із твоєю адресою. FIREBASE_PROJECT_ID має збігатися з Firebase. У ALLOWED_ORIGINS залиш адреси свого сайту.

3. Ключі вже створені локально. Приватний ключ лежить у push-worker/.vapid-private і виключений із Git. Не публікуй його. Якщо ключів немає, виконай npm run keys у push-worker. Потім

   ```bash
   npx wrangler secret put VAPID_PRIVATE_KEY < .vapid-private
   npx wrangler d1 migrations apply DB --remote
   npx wrangler deploy
   ```

4. Після deploy скопіюй адресу Worker (https://…workers.dev) у VITE_PUSH_API_URL у кореневому .env та в Vercel → Settings → Environment Variables. Публічний ключ із vars.VAPID_PUBLIC_KEY у wrangler.jsonc додай як VITE_WEB_PUSH_PUBLIC_KEY. Перезбери сайт на Vercel.

5. На кожному пристрої відкрий сайт, увійди й натисни дзвіночок у верхній панелі. Дозволь сповіщення. На iPhone додай сайт на головний екран і відкрий його звідти (iOS 16.4+). Заплануй тест на кілька хвилин уперед.

Не змінюй VAPID-ключі після реєстрації пристроїв без потреби. Після зміни потрібно повторно підписатися на кожному пристрої. Для розробки можна використати npx wrangler dev --test-scheduled і локальну D1 через npx wrangler d1 migrations apply DB --local.

### Обмеження

Cloudflare Free має добові ліміти запитів, CPU і D1. Доставка може затримуватися під час перевищення лімітів або через браузер. Планувальник обробляє до трьох нагадувань за хвилину. Звук у фоні залежить від ОС. При відкритому додатку відтворюється короткий сигнал після взаємодії користувача зі сторінкою.

Нагадування прив’язані до Firebase UID. Спільні простори й призначення іншим користувачам ще не реалізовані. Для них потрібні перевірка членства й окремі права на призначення та перегляд задач.
