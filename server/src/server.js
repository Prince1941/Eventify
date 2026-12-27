import createApp from './app.js';
import { connectDatabase } from './config/db.js';
import { validateRuntimeEnvironment } from './config/env.js';
import { validateEmailConfig } from './services/emailService.js';
import { startReminderScheduler } from './services/reminderService.js';
import { seedDatabaseIfEmpty } from './utils/seed.js';

async function startServer() {
  try {
    const env = validateRuntimeEnvironment();
    const emailStatus = validateEmailConfig();
    console.log(`[Eventify] ${emailStatus.message}`);
    await connectDatabase(env.mongoUri);

    if (env.seedDemoData) {
      await seedDatabaseIfEmpty();
    }

    const app = createApp();
    app.listen(env.port, () => {
      console.log(`Eventify API server listening on http://localhost:${env.port}`);
      startReminderScheduler();
    });
  } catch (err) {
    console.error('Failed to start Eventify server:', err.message);
    process.exit(1);
  }
}

startServer();
