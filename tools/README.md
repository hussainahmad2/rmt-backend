# Development Tools

Utility scripts for building and analyzing the OMS project.

## Scripts

### `build.ts`

Production build orchestrator that:
- Builds the frontend with Vite → `dist/public/`
- Bundles the backend with esbuild → `dist/index.cjs`

```bash
npm run build
```

### `analyze-database.ts`

Comprehensive database analysis script that:
- Connects to the OMS MySQL database
- Introspects all tables, columns, indexes, and foreign keys
- Generates a detailed markdown report with:
  - Table purposes and descriptions
  - Column definitions with inferred purposes
  - Relationship diagrams (Mermaid ERD)
  - Index documentation
  - Summary statistics

## Usage

### Prerequisites

Make sure your `.env` file has the correct database credentials:
```env
DB_HOST=localhost
DB_USERNAME=root
DB_PASSWORD=your_password
DB_DATABASE=oms
DB_PORT=3306
```

### Running the Analysis

From the OMS root directory:

```bash
npm run analyze-db
```

Or directly with tsx:

```bash
npx tsx tools/analyze-database.ts
```

### Output

The script generates `database_analysis.md` in the root directory containing:

1. **Table of Contents** - Quick navigation to all tables
2. **Detailed Table Documentation** - For each table:
   - Purpose and description
   - Column definitions with types and constraints
   - Foreign key relationships
   - Index information
3. **ER Diagram** - Visual representation of relationships (Mermaid format)
4. **Summary Statistics** - Database metrics and insights
