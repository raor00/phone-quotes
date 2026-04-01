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

    This project uses Supabase for database and authentication. You will need to create a `.env.local` file in the root of the `phone-quotes` directory and add your Supabase project URL and anon key:

    ```
    NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
    ```

4.  **Set up the database:**

    The following SQL scripts are available in the `scripts` directory of the original project. You will need to run them in your Supabase project to create the necessary tables:

    -   `017_quotations.sql`
    -   `020_quotation_rules_engine.sql`

5.  **Run the development server:**

    Once the dependencies are installed and the environment variables are set, you can run the development server:

    ```bash
    npm run dev
    ```

    This will start the Next.js development server, and you can access the quotations module at `http://localhost:3000/quotes`.

## Project Structure

-   `app/quotes/page.tsx`: The main page for the quotations module.
-   `app/api/quotations/`: Contains the API routes for calculating and parsing quotations.
-   `components/erp/`: Contains the React components used in the quotations module.
-   `lib/`: Contains the business logic, types, and utility functions for the quotations module.
-   `package.json`: Defines the project dependencies and scripts.

