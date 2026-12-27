import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { ensureActivePassForRegistration } from './passService.js';
import { syncEventParticipantCount } from './registrationService.js';

export async function importLocalStorageData(payload = {}, adminUser) {
  const rawEvents = Array.isArray(payload.events) ? payload.events : [];
  const rawRegistrations = Array.isArray(payload.registrations)
    ? payload.registrations
    : [];

  let importedEvents = 0;
  let skippedEvents = 0;
  let importedRegistrations = 0;
  let skippedRegistrations = 0;

  const eventIdMap = new Map();
  const touchedEventIds = new Set();

  for (const item of rawEvents) {
    const legacyId = String(item?.id || '').trim();
    const title = String(item?.title || '').trim();
    const date = String(item?.date || '').trim();
    if (!title || !date) {
      skippedEvents += 1;
      continue;
    }

    let existing = legacyId ? await Event.findOne({ legacyId }) : null;
    if (!existing) {
      existing = await Event.findOne({ title, date });
    }

    if (existing) {
      if (legacyId) eventIdMap.set(legacyId, existing._id);
      eventIdMap.set(existing._id.toString(), existing._id);
      skippedEvents += 1;
      continue;
    }

    const created = await Event.create({
      legacyId: legacyId || undefined,
      title,
      description: String(item.description || title),
      category: item.category || 'Technical',
      date,
      time: String(item.time || '10:00 AM'),
      venue: String(item.venue || 'Main Auditorium'),
      capacity: Number(item.capacity) || 100,
      registeredCount: 0,
      organizer: String(item.organizer || 'Eventify Campus Committee'),
      status: item.status || 'Open',
      image: String(item.image || ''),
      registrationType: item.registrationType || 'individual',
      minTeamSize: Number(item.minTeamSize) || 2,
      maxTeamSize: Number(item.maxTeamSize) || 4,
      requireTeamName: item.requireTeamName !== false,
      requireTeamLeader: item.requireTeamLeader !== false,
      registrationDeadline: item.registrationDeadline || date,
      allowMultipleTeams: Boolean(item.allowMultipleTeams),
      requiredFields: Array.isArray(item.requiredFields)
        ? item.requiredFields
        : ['name', 'email', 'phone', 'college', 'department', 'academicYear', 'usn'],
      registrationInstructions: String(item.registrationInstructions || ''),
      createdBy: adminUser?._id || null,
    });

    if (legacyId) eventIdMap.set(legacyId, created._id);
    eventIdMap.set(created._id.toString(), created._id);
    touchedEventIds.add(created._id.toString());
    importedEvents += 1;
  }

  for (const reg of rawRegistrations) {
    const legacyId = String(reg?.id || '').trim();
    if (!legacyId) {
      skippedRegistrations += 1;
      continue;
    }

    const exists = await Registration.exists({
      $or: [{ registrationCode: legacyId }, { legacyId }],
    });
    if (exists) {
      skippedRegistrations += 1;
      continue;
    }

    const sourceEventId = String(reg?.eventId || '').trim();
    let targetEventObjectId = eventIdMap.get(sourceEventId) || null;
    if (!targetEventObjectId && sourceEventId) {
      const matchedEvent = await Event.findOne({ legacyId: sourceEventId });
      if (matchedEvent) {
        targetEventObjectId = matchedEvent._id;
      }
    }

    if (!targetEventObjectId) {
      skippedRegistrations += 1;
      continue;
    }

    const regType = reg.registrationType === 'team' ? 'team' : 'individual';
    const rawLeader = reg.teamLeader || reg.participant || {
      name: reg.studentName || 'Imported Participant',
      email: reg.studentEmail || 'imported@eventify.com',
    };
    const leaderEmail = String(
      reg.submittedByEmail || rawLeader.email || reg.studentEmail || 'imported@eventify.com'
    )
      .trim()
      .toLowerCase();

    const matchedUser = await User.findOne({ email: leaderEmail }).select('_id');
    const submittedBy = matchedUser ? matchedUser._id : adminUser._id;

    const status = ['pending', 'approved', 'rejected', 'cancelled'].includes(
      String(reg.status || '').toLowerCase()
    )
      ? String(reg.status).toLowerCase()
      : 'approved';

    const members = Array.isArray(reg.members) ? reg.members : [];
    const participantCount =
      Number(reg.participantCount) ||
      (regType === 'team' ? 1 + members.length : 1);

    const createdReg = await Registration.create({
      registrationCode: legacyId,
      legacyId,
      eventId: targetEventObjectId,
      submittedBy,
      submittedByEmail: leaderEmail,
      registrationType: regType,
      teamName: reg.teamName || '',
      teamDescription: reg.teamDescription || '',
      teamLeader: regType === 'team' ? rawLeader : null,
      members: regType === 'team' ? members : [],
      participant: regType === 'individual' ? rawLeader : null,
      participantCount,
      status,
    });

    if (status === 'approved') {
      await ensureActivePassForRegistration(createdReg, adminUser?._id || null);
    }

    touchedEventIds.add(targetEventObjectId.toString());
    importedRegistrations += 1;
  }

  for (const evtId of touchedEventIds) {
    await syncEventParticipantCount(evtId);
  }

  return {
    importedEvents,
    skippedEvents,
    importedRegistrations,
    skippedRegistrations,
  };
}
