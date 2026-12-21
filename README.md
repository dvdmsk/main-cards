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
