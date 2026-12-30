# Supabase pack

- Local stack for development; remote or production schema changes only through the project's approved deploy.
- Authorization is decided in the database (row-level security), never only in the client. Every new table has RLS and a
  test that an outsider is refused.
- Migrations are forward-only; an applied one is never edited.
- No service-role key in clients, the repository or logs.
- Connecting a remote MCP server or filing a skill-feedback issue needs the user's consent.
