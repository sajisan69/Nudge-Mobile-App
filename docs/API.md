# Nudge backend API (v1)

The app talks to its backend only through the `Api` interface in [`src/api/types.ts`](../src/api/types.ts).
Today it runs on `LocalApi`, which stores data in the browser. To switch to a real server, implement the
endpoints below and set `VITE_API_URL` in `.env` (for example `https://api.nudge.app/v1`). `HttpApi` will
then be used automatically.

All request and response bodies are JSON. Shapes are the TypeScript types in [`src/types.ts`](../src/types.ts).

## Auth

Authenticated requests send `Authorization: Bearer <token>`.

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/auth/signup` | `{ name, email, password }` | `Session` `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | `Session` |
| POST | `/auth/logout` | | `204` |
| GET | `/me` | | `User` |
| DELETE | `/me` | | `204`, deletes the account and all its data |

Rules the client already enforces and the server must enforce too:
- `email` must be valid and is stored lowercased. A duplicate email returns `409`.
- `password` must be at least 8 characters. Store it with a slow hash (argon2id or bcrypt), never in plain text.
- Wrong email or password returns `401` with one generic message, so the response doesn't reveal which was wrong.

## User data

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/data` | | Returns everything for the user as `UserData`: `{ profile, settings, days, payments, loans, customFoods }`. `days` is keyed by `YYYY-MM-DD`. |
| PUT | `/profile` | `Profile` | Replaces the profile. |
| PUT | `/settings` | `Settings` | Goal overrides, reminders, theme, glass size. |
| PUT | `/days/:date` | `DayLog` | Upserts one day: food entries, activities, water, steps, sleep, mood, weight. |
| PUT | `/payments/:id` | `Payment` | Upsert. |
| DELETE | `/payments/:id` | | |
| PUT | `/loans/:id` | `Loan` | Upsert. |
| DELETE | `/loans/:id` | | |
| PUT | `/foods/:id` | `Food` | The user's custom food. Upsert. |
| DELETE | `/foods/:id` | | |

Ids are generated on the client, so upserts are idempotent and the app can work offline-first later.

`FoodEntry` stores its own `grams` and nutrients (`n`), so old diary days stay correct even if the food database changes.

## Errors

```json
{ "error": { "message": "An account with this email already exists.", "field": "email" } }
```

| Status | Meaning | Client behaviour |
|---|---|---|
| 400 / 422 | Invalid input | Shows `message` next to `field` if given |
| 401 | Not logged in / bad credentials | Clears the token, returns to login |
| 409 | Already exists | Shows `message` |
| 5xx | Server error | Shows a generic retry message |

## Suggested later endpoints

- `GET /foods?q=` for a server-side food database (USDA + Bangladesh FCT) once it outgrows the bundled list.
- `POST /push/subscribe` for Web Push, so reminders arrive when the app is closed. The reminder rules
  already live in `src/domain/reminders.ts` and can run on the server with the same inputs.
- `POST /meals/photo` for AI meal logging from a photo.
