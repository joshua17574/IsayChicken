# Contributing

Thanks for improving Isay Fried Chicken POS. Keep changes small, tested, and easy to review.

## Local setup

```bash
nvm use
npm ci
cp .env.example .env.local
npm run seed
npm run dev
```

The seed script prints generated one-time passwords for local users. Store them when they are printed; generated passwords are not recoverable.

## Quality checks

Run the same gates used by CI before opening a pull request:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=moderate
```

## Pull requests

- Keep PRs focused on one feature, fix, or refactor.
- Include tests for behavior changes.
- Update README or docs when setup, security posture, or user workflows change.
- Do not commit `.env`, production secrets, generated build output, or local database dumps.
