# Security Policy

## Supported versions

Security fixes target the `main` branch.

## Reporting a vulnerability

Please do not open a public issue for suspected vulnerabilities. Email the maintainer with:

- affected area and route, if known
- reproduction steps
- expected impact
- suggested fix, if you have one

The maintainer will acknowledge the report, validate severity, and publish a fix before discussing details publicly.

## Current security posture

- Passwords are hashed with bcrypt using 12 rounds.
- NextAuth uses JWT sessions with protected dashboard routes.
- Login attempts are throttled per email and client IP.
- Seeded passwords are generated locally by default and required through `SEED_*_PASSWORD` variables in production.
- CI runs lint, typecheck, tests, build, and `npm audit --audit-level=moderate`.

## Production checklist

- Set strong `NEXTAUTH_SECRET` and `NEXTAUTH_URL`.
- Use explicit `SEED_*_PASSWORD` values only for intentional bootstrap accounts.
- Rotate or deactivate seed users after initial setup.
- Restrict database network access to trusted hosts.
- Review audit findings before each deployment.
