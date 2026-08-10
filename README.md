# Phone Quotes Project

This project is a standalone module for managing phone quotations, extracted from a larger ERP system.

## How to Use

1.  **Copy the `phone-quotes` directory:**

    You can copy the entire `phone-quotes` directory to your desired location. It contains all the necessary files to run the quotations module as a separate Next.js project.

2.  **Install dependencies:**

    Navigate to the `phone-quotes` directory in your terminal and run the following command to install the required dependencies:

    ```bash
    npm install
    ```

3.  **Set up environment variables:**

    This project uses Supabase for database and authentication. Copy `.env.example` to `.env.local` and set your values:

    ```bash
    cp .env.example .env.local
    ```

    Then configure:

    ```
    NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
    ```

4.  **Set up the database:**

    Apply the migration in your Supabase project:

    -   `supabase/migrations/20260420_init_schema.sql`

5.  **Notas sobre la conexión actual:**

    - El proyecto ya soporta usar Supabase real cuando existen `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
    - Si no existen, cae a un mock local en memoria para desarrollo rápido.

6.  **Run the development server:**

    Once the dependencies are installed and the environment variables are set, you can run the development server:

    ```bash
    npm run dev
    ```

    This will start the Next.js development server, and you can access the quotations module at `http://localhost:3000/quotes`.

## Quality checks (no build)

```bash
npm run lint
npm run check-types
npm test
```

See `docs/agent-configuration.md` for setup/troubleshooting details.

## E2E smoke (Playwright + Supabase)

Prerequisitos de entorno:

```bash
PLAYWRIGHT_BASE_URL=
E2E_TARGET=staging
E2E_OPERATOR_EMAIL=
E2E_OPERATOR_PASSWORD=
E2E_EXPECTED_STORE_ID=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Comandos:

```bash
npm run e2e:staging
npm run e2e:local
# cleanup manual por run
E2E_QUOTE_TAG='[E2E:my-run-id]' npm run e2e:cleanup
```

El setup genera sesión autenticada runtime en `playwright/.auth/operator.json` y las pruebas namespanean registros con `[E2E:<runId>]`.

## Project Structure

-   `app/quotes/page.tsx`: The main page for the quotations module.
-   `app/api/quotations/`: Contains the API routes for calculating and parsing quotations.
-   `components/erp/`: Contains the React components used in the quotations module.
-   `lib/`: Contains the business logic, types, and utility functions for the quotations module.
-   `package.json`: Defines the project dependencies and scripts.
