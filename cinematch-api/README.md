# CineMatch PHP API (Supabase PostgreSQL)

PHP 8+ REST API backed by **Supabase PostgreSQL** via PDO (`pdo_pgsql`).

## Database Configuration

Configure either a single `DATABASE_URL` connection URI (from Supabase Dashboard → **Connect** → **Session pooler** or **Transaction pooler**) or individual environment variables:

```env
DB_HOST=aws-X-ap-southeast-1.pooler.supabase.com
DB_PORT=5432
DB_NAME=postgres
DB_USER=cinematch_api.<project-ref>
DB_PASS=<password>
DB_SSLMODE=require
```

- Uses `pdo_pgsql` with SSL (`sslmode=require`).
- Automatically enables `PDO::ATTR_EMULATE_PREPARES` when using port `6543` (Supavisor transaction pooler).
- Uses PHP sessions, PDO prepared statements, `password_hash()` / `password_verify()`, JSON responses, and role-based authorization.
- Schema and seed dump: `cinematch_db_supabase.sql`.
