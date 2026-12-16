# Публикация AiqynAI в App Store

Код уже подготовлен: иконка и splash (`assets/`), `eas.json`, версия 1.0.0, флаг шифрования, разрешение на микрофон (en/ru/kk), согласие на отправку данных ИИ, раздел «Данные и конфиденциальность» в профиле, лимит запросов на AI-сервере, демо-рейтинг и отладочный режим маскота скрыты в релизе.

Осталось пройти шаги ниже. Команды выполняются в папке проекта.

---

## 1. Политика конфиденциальности

1. В `docs/privacy-policy.html` замени `Daniyar Chemerbayev` и `dchemerbayev@gmail.com`.
2. Выложи файл по публичной ссылке без логина: GitHub Pages, Netlify Drop, Notion (Publish to web), Google Sites.
3. Эта ссылка понадобится в шаге 3 (переменная `EXPO_PUBLIC_PRIVACY_URL`) и в App Store Connect.

## 2. AI-сервер (Supabase + Google Gemini)

Без него приложение работает в офлайн-режиме, а голосовой ввод недоступен — с таким состоянием ревью Apple лучше не проходить.

```bash
npm install -g supabase
supabase login
supabase link --project-ref <ref-проекта>        # Supabase → Project Settings → General
supabase secrets set GEMINI_API_KEY=<ключ из Google AI Studio>
# необязательно: другая модель без передеплоя кода
# supabase secrets set GEMINI_MODEL=gemini-3.8-flash
supabase functions deploy ai-chat
supabase functions deploy ai-transcribe
```

- Адрес функций: `https://<ref>.supabase.co/functions/v1`, anon key — Project Settings → API.
- **Включи платный уровень (billing) для проекта ключа** в Google AI Studio → Billing. На бесплатном уровне Google может использовать запросы для улучшения моделей, а пользователи — школьники; политика конфиденциальности написана под платный уровень.
- Поставь бюджет и оповещения: Google Cloud Console → Billing → Budgets & alerts.
- Лимиты запросов меняются без передеплоя: `supabase secrets set CHAT_LIMIT_PER_MINUTE=10 CHAT_LIMIT_PER_DAY=150 VOICE_LIMIT_PER_MINUTE=6 VOICE_LIMIT_PER_DAY=60`.

## 3. Сборка через EAS

```bash
npm install -g eas-cli
eas login                    # аккаунт expo.dev
eas init                     # привяжет проект, добавит projectId в app.json

eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_AI_ENDPOINT   --value https://<ref>.supabase.co/functions/v1
eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_AI_ANON_KEY   --value <anon key>
eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_PRIVACY_URL   --value <ссылка из шага 1>
eas env:create --environment production --visibility plaintext --name EXPO_PUBLIC_SUPPORT_EMAIL --value <почта поддержки>

eas build -p ios --profile production
```

При первой сборке EAS попросит войти в Apple ID (с кодом 2FA) и сам создаст сертификат и provisioning profile. Сборка идёт в облаке ~15–25 минут. Номер билда увеличивается автоматически.

## 4. Загрузка в App Store Connect

```bash
eas submit -p ios --latest
```

Если приложения ещё нет в App Store Connect, EAS создаст его (Bundle ID `kz.aiqyn.app`). Через 10–30 минут билд появится в App Store Connect → TestFlight. Поставь его на свой iPhone через TestFlight и проверь: чат с ИИ, голос, Матчер, профиль.

## 5. Карточка в App Store Connect

### Основное
| Поле | Значение |
|---|---|
| Название | AiqynAI |
| Подзаголовок (ru) | ИИ-ментор: ЕНТ и вузы мира |
| Подзаголовок (en) | AI mentor: UNT & universities |
| Категория | Образование (основная), Справочники (дополнительная) |
| Цена | Бесплатно |
| URL политики конфиденциальности | ссылка из шага 1 |
| URL поддержки | та же страница или любая страница с контактом |
| Copyright | 2026 Daniyar Chemerbayev |

### Ключевые слова (≤ 100 символов)
- ru: `ЕНТ,ҰБТ,грант,вуз,университет,поступление,IELTS,SAT,TOEFL,абитуриент,Казахстан,подготовка,тест`
- en: `UNT,ENT,grant,university,college,admission,IELTS,SAT,TOEFL,Kazakhstan,study abroad,exam prep`

### Описание (ru)
AiqynAI — карманный ИИ-ментор для поступления в вузы Казахстана и всего мира.

• ИИ-ментор: решает задачи по шагам, объясняет темы ЕНТ, отвечает про гранты, квоты и поступление за рубеж. Можно спрашивать голосом.
• Smart Matcher в 4 режимах — ЕНТ, SAT, IELTS и TOEFL. Режим подстраивается под выбранный вуз: шанс поступления и 4 варианта для заявки (Reach / Target / Safety).
• База из 35 000+ университетов мира: рейтинги QS, THE, ARWU и стоимость обучения.
• Ежедневные мини-тесты и стрик: корми маскота знаниями каждый день.
• Арена: скоростные батлы с ИИ-ботом.
• Русский, казахский и английский языки.

Проходные баллы и требования — ориентир по данным прошлых лет и рейтингам; сверяйся с официальными источниками.

Подписка AiqynAI Premium: 3 499 ₸ в месяц, продлевается автоматически, пока не отменена минимум за 24 часа до конца периода. Управлять подпиской и отменить её можно в настройках Apple ID.

Условия использования (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Политика конфиденциальности: https://claude.ai/artifact/Xr8LP5tHLs97DtALNqWqzJ

> ⚠️ Ссылка на EULA обязательна **в описании для каждого языка** карточки — без неё Apple отклоняет по 3.1.2 (автоматическая проверка). Цена в тексте должна совпадать с ценой подписки.

### Description (en)
AiqynAI is a pocket AI mentor for getting into universities in Kazakhstan and worldwide.

• AI mentor: solves problems step by step, explains UNT topics, answers questions about grants, quotas and studying abroad. Voice questions supported.
• Smart Matcher with 4 modes — UNT, SAT, IELTS and TOEFL. The mode follows your target university: admission chance plus 4 choices to apply to (Reach / Target / Safety).
• 35,000+ universities worldwide with QS, THE and ARWU rankings and tuition.
• Daily mini-tests and streaks: feed the mascot with knowledge every day.
• Arena: speed battles against an AI bot.
• Russian, Kazakh and English.

Cutoff scores and requirements are estimates based on past data and rankings — always check official sources.

AiqynAI Premium subscription: 3,499 ₸ per month, renews automatically unless cancelled at least 24 hours before the end of the period. You can manage or cancel your subscription in your Apple ID settings.

Terms of Use (EULA): https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://claude.ai/artifact/Xr8LP5tHLs97DtALNqWqzJ

### Скриншоты
Обязательно: iPhone 6.9" (1320 × 2868). Нужно 3–10 штук: главный экран с маскотом, чат с ИИ (решение задачи), Матчер ЕНТ, Матчер SAT/IELTS с результатами, поиск вуза, Арена.

## 6. App Privacy (раздел «Конфиденциальность приложения»)

- Отслеживание (tracking): **Нет**. У **каждого** типа данных на вопрос «Used for tracking purposes?» — **No**. Иначе Apple отклоняет по 5.1.2(i) и требует App Tracking Transparency.
- Purposes — **только App Functionality** (не отмечать Analytics: аналитики в приложении нет).
- После правок обязательно **Publish** — без этого Apple видит старые ответы.
- Собираемые данные:

| Категория | Тип | Linked to user? | Почему |
|---|---|---|---|
| Contact Info | Name | **Yes** | имя передаётся ИИ; если ученик вступил в Лидерборд — хранится на сервере под его ID |
| Identifiers | User ID | **Yes** | случайный ID игрока для Лидерборда (хранится хэш) |
| User Content | Audio Data | No | голосовой ввод → Google Gemini |
| User Content | Other User Content | No | сообщения чата → Google Gemini |
| User Content | Gameplay Content | **Yes** | XP и уровень в Лидерборде |

Геолокация, контакты, фото (фото профиля не покидает устройство), диагностика, данные об использовании — **не собираются**.

## 7. Возрастной рейтинг (App Information → Age Rating)

Шаг 1 «Features» (левая колонка — No, правая — Yes):

| Вопрос | Ответ |
|---|---|
| Unrestricted Web Access | No |
| User-Generated Content | **Yes** (имена в Лидерборде) |
| Social Media / Social Media Disabled for Users Under 13 | No |
| **Messaging and Chat** | **Yes** — чат с ИИ; с «No» Apple отклоняет по 2.3.6 |
| Shared Location | No |
| Advertising | No |

Шаги 2–7 (насилие, контент для взрослых, азартные игры, медицина и т.п.) — None / No; вопрос про ИИ-контент — Yes.

## 8. Заметки для ревьюера (App Review Information)

Вход не нужен — аккаунтов в приложении нет.

```
No login is required. To test the AI mentor, tap "Yes, I'm ready!" or the text field on the Mentor tab and send any question (e.g. "Solve x² − 5x + 6 = 0" or "Top universities in Germany"). On the first message the app asks for consent to send data to the AI provider (Google Gemini API, for chat and speech recognition); if declined, an on-device tutor answers instead and nothing is sent. Consent can be changed in Profile → Data & privacy. Smart Matcher (swipe left) switches between UNT, SAT, IELTS and TOEFL depending on the target university chosen in Profile. Interface language can be switched to English in Profile.
```

Контактные данные ревьюера: твоё имя, телефон, email.

## 9. Отправка (новый интерфейс App Store Connect, «Draft Submissions»)

На странице версии больше нет раздела «In-App Purchases and Subscriptions» — подписка отправляется через черновик заявки:

1. Версия 1.0 → Build → нужный билд → Notes и видео → **Save** → **Add for Review** (версия попадёт в черновик).
2. Subscriptions → группа → подписка → **Add for Review** (в тот же черновик). У группы должна быть своя локализация («Display Name and Description» группы), иначе — «You must add at least one subscription group localization».
3. **Draft Submissions** (внизу справа) → должно быть 3 пункта: версия, подписка, группа → **Submit for Review**.
4. Видео для ревьюера: запись экрана iPhone — в HEVC; перед загрузкой переведи в H.264 (`avconvert --preset Preset1920x1080 --source <файл> --output AiqynAI-review.mp4`).

Не отправляй версию повторно через старую отклонённую заявку («Update Review»), если в черновике ждёт первая подписка — тогда они уйдут раздельно. После того как подписка один раз одобрена, «Update Review» можно использовать для правок метаданных.

### Что уже было и как закрыто (декабрь 2026)
| Отказ | Причина | Исправление |
|---|---|---|
| 2.1 Information Needed | Apple попросила видео и описание | видео с телефона + Notes из 8 пунктов |
| 3.1.2 Subscriptions | нет ссылки на EULA в описании | EULA + политика в Description на всех языках |
| 5.1.2(i) Data Use | в App Privacy было «used for tracking» | tracking: No у всех типов, Publish |
| 2.3.6 Accurate Metadata | в Age Rating «Messaging and Chat» = No | Messaging and Chat = Yes, User-Generated Content = Yes |

Apple проверяет на iPad Air: приложение только для iPhone и запускается на iPad в режиме совместимости.

Сервер: бесплатный Supabase засыпает после ~7 дней без активности (статус INACTIVE) — тогда ИИ и Лидерборд не работают. Перед отправкой проверь, что проект Active; надёжнее тариф Pro.

## Обновления

Изменил код → `EAS_NO_VCS=1 npx eas-cli build -p ios --profile production --non-interactive --auto-submit` (собирает и сразу загружает в App Store Connect; номер билда растёт сам, ключ App Store Connect хранится в EAS) → новая версия в App Store Connect. Для новой версии в App Store подними `version` в `app.json` (например, 1.0.1).
