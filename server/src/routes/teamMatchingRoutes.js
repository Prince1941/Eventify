import { Router } from 'express';
import {
  createTeam,
  deleteMyTeamProfile,
  fetchAdminTeamsOverview,
  fetchMyTeamProfile,
  fetchMyTeamsAndInvites,
  fetchSuggestionsForEvent,
  finalizeTeam,
  inviteTeammate,
  leaveTeam,
  respondInvitation,
  saveMyTeamProfile,
} from '../controllers/teamMatchingController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

// Admin team monitoring
router.get(
  '/admin/teams',
  protect,
  authorizeRoles('admin'),
  fetchAdminTeamsOverview
);

// Student team matching & formation routes
router.use(protect, authorizeRoles('student'));
router.get('/profile', fetchMyTeamProfile);
router.put('/profile', saveMyTeamProfile);
router.delete('/profile', deleteMyTeamProfile);
router.get('/suggestions/:eventId', fetchSuggestionsForEvent);
router.get('/my-teams', fetchMyTeamsAndInvites);
router.post('/teams', createTeam);
router.post('/invitations', inviteTeammate);
router.patch('/invitations/:invitationId/respond', respondInvitation);
router.post('/teams/:teamId/leave', leaveTeam);
router.post('/teams/:teamId/finalize', finalizeTeam);

export default router;
