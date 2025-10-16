import 'dotenv/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseMenu, importMenu } from '../src/lib/menu-import';

const run = async () => {
  const filePath = path.resolve(process.cwd(), 'data/menu.yaml');
  const contents = readFileSync(filePath, 'utf-8');
  const parsed = parseMenu(contents, 'yaml');
  const { diff } = await importMenu(parsed, 'yaml');
  console.log('Menu import diff:', diff);
};

run().catch((error) => {
  console.error('Seed failed', error);
  process.exit(1);
});
