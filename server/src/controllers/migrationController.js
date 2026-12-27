import { asyncHandler } from '../middleware/errorMiddleware.js';
import { importLocalStorageData } from '../services/migrationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const migrateLocalStorage = asyncHandler(async (req, res) => {
  const summary = await importLocalStorageData(req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'LocalStorage data migration processed safely.',
    data: summary,
  });
});
