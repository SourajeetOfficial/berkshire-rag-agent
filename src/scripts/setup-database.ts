// src/scripts/setup-database.ts
import { vectorDB } from '../mastra/lib/vector-db.js';

async function main() {
  console.log('Setting up database...');
  
  try {
    // The database setup happens in the constructor
    const count = await vectorDB.getDocumentCount();
    console.log(`Database setup complete. Current document count: ${count}`);
    process.exit(0);
  } catch (error) {
    console.error('Database setup failed:', error);
    process.exit(1);
  }
}

main();