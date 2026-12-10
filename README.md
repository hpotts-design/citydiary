# City Diary

Backed by the Supabase project `txbtirxdxnciuuclwppg`
(https://txbtirxdxnciuuclwppg.supabase.co).

## Setup

1. Copy `.env.example` to `.env` and fill in the anon key and database password.
   `.env` is ignored by git; never commit it.
2. Link the Supabase CLI to the project (asks for the database password):

   ```sh
   npx supabase login
   npx supabase link --project-ref txbtirxdxnciuuclwppg
   ```

3. Database changes live in `supabase/migrations`. Create one with
   `npx supabase migration new <name>` and apply it with `npx supabase db push`.
