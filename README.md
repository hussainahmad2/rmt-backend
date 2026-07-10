# RMT Backend

Express API + MySQL for [RMT](https://github.com/hussainahmad2/rmt-frontend).

## Setup

```bash
cp .env.example .env
npm install
npm run db:push
```

## Run

```bash
npm start          # API on :5000
npm run start:all  # API + frontend together (frontend must be cloned alongside)
```

## Environment

See `.env.example` for database and session settings.
