/**
 * Catalog of the seed databases in public/seeds/<id>.sql (SQL cells: ```sql run setup="shop")
 * and the Python setup modules in public/seeds/python/<id>.py (```python run setup="…").
 * Adding a seed = add the file + an entry here; tests/unit/runners/seeds.test.ts loads every
 * entry into SQLite and checks the table list. Owner: runners.
 */

export interface SeedInfo {
  id: string;
  title: string;
  description: string;
  tables: string[];
}

export const SQL_SEEDS: SeedInfo[] = [
  {
    id: 'shop',
    title: 'Online shop',
    description: 'Customers, products, orders and order items. One customer has no orders; some cities are NULL.',
    tables: ['customers', 'products', 'orders', 'order_items'],
  },
  {
    id: 'school',
    title: 'School',
    description: 'Students, courses, teachers and enrollments with grades (NULL while in progress).',
    tables: ['teachers', 'courses', 'students', 'enrollments'],
  },
  {
    id: 'company',
    title: 'Company',
    description: 'Departments and an employee hierarchy (manager_id) for self-joins and recursive queries.',
    tables: ['departments', 'employees'],
  },
  {
    id: 'bank',
    title: 'Bank',
    description: 'Accounts and transfers in integer cents, for transactions and constraints.',
    tables: ['accounts', 'transfers'],
  },
];

export const PYTHON_SETUPS: { id: string; description: string }[] = [
  { id: 'sample_data', description: 'PEOPLE (dataclass records), SCORES (dict) and WORDS (list of str).' },
];

export function getSqlSeed(id: string | undefined): SeedInfo | undefined {
  return id ? SQL_SEEDS.find((s) => s.id === id) : undefined;
}
