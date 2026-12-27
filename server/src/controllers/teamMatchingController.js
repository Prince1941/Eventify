import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  createFormingTeam,
  finalizeTeamRegistration,
  getAdminTeamOverview,
  getMyTeamProfile,
  getTeammateSuggestions,
  leaveFormingTeam,
  listMyTeamsAndInvitations,
  removeOrDisableTeamProfile,
  respondToTeamInvitation,
  sendTeamInvitation,
  upsertMyTeamProfile,
} from '../services/teamMatchingService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchMyTeamProfile = asyncHandler(async (req, res) => {
  const profile = await getMyTeamProfile(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Team profile loaded.',
    data: profile,
  });
});

export const saveMyTeamProfile = asyncHandler(async (req, res) => {
  const profile = await upsertMyTeamProfile(req.user, req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Team matching profile saved.',
    data: profile,
  });
});

export const deleteMyTeamProfile = asyncHandler(async (req, res) => {
  const result = await removeOrDisableTeamProfile(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Team matching profile removed.',
    data: result,
  });
});

export const fetchSuggestionsForEvent = asyncHandler(async (req, res) => {
  const data = await getTeammateSuggestions(req.user, req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Teammate suggestions loaded.',
    data,
  });
});

export const createTeam = asyncHandler(async (req, res) => {
  const team = await createFormingTeam(req.user, req.body);
  return sendSuccess(res, {
    status: 201,
    message: `Team "${team.teamName}" created.`,
    data: team,
  });
});

export const inviteTeammate = asyncHandler(async (req, res) => {
  const invitation = await sendTeamInvitation(req.user, req.body);
  return sendSuccess(res, {
    status: 201,
    message: 'Team invitation sent.',
    data: invitation,
  });
});

export const respondInvitation = asyncHandler(async (req, res) => {
  const result = await respondToTeamInvitation(
    req.params.invitationId,
    req.user,
    req.body.decision
  );
  return sendSuccess(res, {
    status: 200,
    message: `Invitation ${result.invitation.status}.`,
    data: result,
  });
});

export const leaveTeam = asyncHandler(async (req, res) => {
  const result = await leaveFormingTeam(req.params.teamId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: result.disbanded
      ? 'Team disbanded cleanly.'
      : 'You have left the team.',
    data: result,
  });
});

export const finalizeTeam = asyncHandler(async (req, res) => {
  const result = await finalizeTeamRegistration(req.params.teamId, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Team registration finalized (${result.registration.registrationCode}).`,
    data: result,
  });
});

export const fetchMyTeamsAndInvites = asyncHandler(async (req, res) => {
  const data = await listMyTeamsAndInvitations(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Teams and invitations loaded.',
    data,
  });
});

export const fetchAdminTeamsOverview = asyncHandler(async (req, res) => {
  const data = await getAdminTeamOverview(req.query.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Admin team overview loaded.',
    data,
  });
});
