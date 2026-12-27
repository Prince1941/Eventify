import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  addToWishlist,
  listStudentWishlist,
  removeFromWishlist,
  updateWishlistPreferences,
} from '../services/wishlistService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchMyWishlist = asyncHandler(async (req, res) => {
  const items = await listStudentWishlist(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Wishlist loaded.',
    data: items,
  });
});

export const saveWishlistEvent = asyncHandler(async (req, res) => {
  const item = await addToWishlist(req.user, req.params.eventId, req.body);
  return sendSuccess(res, {
    status: 201,
    message: 'Event added to wishlist.',
    data: item,
  });
});

export const updateWishlistPrefs = asyncHandler(async (req, res) => {
  const item = await updateWishlistPreferences(
    req.user,
    req.params.eventId,
    req.body
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Wishlist reminder preferences updated.',
    data: item,
  });
});

export const deleteWishlistEvent = asyncHandler(async (req, res) => {
  const result = await removeFromWishlist(req.user, req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Event removed from wishlist.',
    data: result,
  });
});
